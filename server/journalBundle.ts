/**
 * Journal articles shipped with the repository in content/journal/*.md.
 *
 * File format (as exported from Soro):
 *   # Title
 *
 *   > One-line summary (used as excerpt and meta description)
 *
 *   Body in Markdown. Internal links are site-relative (/blog/..., /tours/...).
 *
 * The file name (without .md) is the post slug. Articles are converted to
 * sanitized HTML once per process and seeded into the journal store by
 * applyBundledArticles() in journalStore.ts.
 *
 * Cover images come from content/journal-covers.json (slug -> image URL):
 * self-hosted /journal/<slug>.webp files built from Atlas Global Tours' own
 * tour photography.
 *
 * Publication and update dates come from content/journal-dates.json
 * (slug -> { publishedAt, updatedAt }); articles without an entry fall back to
 * BUNDLE_PUBLISHED_AT.
 */
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { marked } from 'marked';
import { addImageDimensions } from './imageSize.ts';
import {
  estimateReadingTimeMinutes,
  inferJournalTags,
  isSafeImageUrl,
  sanitizeJournalHtml,
  stripHtmlTags,
  type JournalPost,
} from '../src/utils/journalPosts.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CONTENT_DIR = path.resolve(__dirname, '..', 'content', 'journal');
const COVERS_FILE = path.resolve(__dirname, '..', 'content', 'journal-covers.json');
/** Optional hand-picked tags per article; they come before the ones inferred from the title and summary. */
const TAGS_FILE = path.resolve(__dirname, '..', 'content', 'journal-tags.json');
const DATES_FILE = path.resolve(__dirname, '..', 'content', 'journal-dates.json');
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function loadCovers(): Record<string, string> {
  try {
    const parsed = JSON.parse(fs.readFileSync(COVERS_FILE, 'utf8')) as Record<string, unknown>;
    const out: Record<string, string> = {};
    for (const [slug, value] of Object.entries(parsed)) {
      if (typeof value === 'string' && isSafeImageUrl(value)) out[slug] = value;
      else console.warn(`[Journal] Ignoring invalid cover image for ${slug}`);
    }
    return out;
  } catch (err) {
    if ((err as NodeJS.ErrnoException)?.code !== 'ENOENT') {
      console.warn('[Journal] Failed to read journal-covers.json:', err instanceof Error ? err.message : err);
    }
    return {};
  }
}

function loadTags(): Record<string, string[]> {
  try {
    const parsed = JSON.parse(fs.readFileSync(TAGS_FILE, 'utf8')) as Record<string, unknown>;
    const out: Record<string, string[]> = {};
    for (const [slug, value] of Object.entries(parsed)) {
      if (Array.isArray(value) && value.every((t) => typeof t === 'string')) out[slug] = value as string[];
      else console.warn(`[Journal] Ignoring invalid tags for ${slug}`);
    }
    return out;
  } catch (err) {
    if ((err as NodeJS.ErrnoException)?.code !== 'ENOENT') {
      console.warn('[Journal] Failed to read journal-tags.json:', err instanceof Error ? err.message : err);
    }
    return {};
  }
}

interface ArticleDates {
  publishedAt: string;
  updatedAt: string;
}

function isIsoDate(value: unknown): value is string {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value));
}

function loadDates(): Record<string, ArticleDates> {
  try {
    const parsed = JSON.parse(fs.readFileSync(DATES_FILE, 'utf8')) as Record<string, Partial<ArticleDates>>;
    const out: Record<string, ArticleDates> = {};
    for (const [slug, value] of Object.entries(parsed)) {
      if (value && isIsoDate(value.publishedAt)) {
        const publishedAt = new Date(value.publishedAt).toISOString();
        const updatedAt = isIsoDate(value.updatedAt) ? new Date(value.updatedAt).toISOString() : publishedAt;
        out[slug] = { publishedAt, updatedAt: updatedAt < publishedAt ? publishedAt : updatedAt };
      } else {
        console.warn(`[Journal] Ignoring invalid dates for ${slug}`);
      }
    }
    return out;
  } catch (err) {
    if ((err as NodeJS.ErrnoException)?.code !== 'ENOENT') {
      console.warn('[Journal] Failed to read journal-dates.json:', err instanceof Error ? err.message : err);
    }
    return {};
  }
}

/** Publication date for bundled articles that have no entry in journal-dates.json. */
export const BUNDLE_PUBLISHED_AT = '2026-12-13T09:00:00.000Z';

export interface BundledArticle {
  post: JournalPost;
  /** Content fingerprint: changes whenever the article file changes. */
  version: string;
  /** True when content/journal-dates.json sets this article's dates. */
  hasExplicitDates: boolean;
}

function inlineMarkdownToText(md: string): string {
  return stripHtmlTags(marked.parseInline(md) as string)
    .replace(/\s+/g, ' ')
    .trim();
}

function parseArticle(
  slug: string,
  raw: string,
  cover: string | null,
  dates: ArticleDates | undefined,
  tags: string[] = []
): BundledArticle | null {
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  const titleIdx = lines.findIndex((l) => /^#\s+/.test(l));
  if (titleIdx === -1) return null;
  const title = inlineMarkdownToText(lines[titleIdx].replace(/^#\s+/, ''));

  // The first blockquote after the title is the summary.
  let summary = '';
  let summaryIdx = -1;
  for (let i = titleIdx + 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue;
    if (lines[i].startsWith('>')) {
      summary = inlineMarkdownToText(lines[i].replace(/^>\s?/, ''));
      summaryIdx = i;
    }
    break;
  }

  const bodyMd = lines.filter((_, i) => i !== titleIdx && i !== summaryIdx).join('\n').trim();
  // Photos get their real width and height so the page does not shift while they load.
  const html = addImageDimensions(sanitizeJournalHtml(marked.parse(bodyMd, { gfm: true, async: false }) as string));
  if (!title || !html) return null;

  const excerpt = (summary || stripHtmlTags(html).slice(0, 220)).slice(0, 320);
  const focusMatch = bodyMd.match(/\*\*([^*]{3,80})\*\*/);

  const post: JournalPost = {
    id: `journal-${slug}`,
    slug,
    title: title.slice(0, 220),
    excerpt,
    body: html,
    cover_image: cover,
    tags: inferJournalTags(title, excerpt, tags),
    category: 'Travel Journal',
    metaDescription: excerpt,
    focusKeyword: focusMatch ? focusMatch[1].trim() : undefined,
    status: 'published',
    published_at: dates?.publishedAt ?? BUNDLE_PUBLISHED_AT,
    created_at: dates?.publishedAt ?? BUNDLE_PUBLISHED_AT,
    updated_at: dates?.updatedAt ?? BUNDLE_PUBLISHED_AT,
    source: 'soro',
    contentFormat: 'html',
    readingTimeMinutes: estimateReadingTimeMinutes(html),
    authorName: 'Atlas Global Tours Editorial',
  };
  const version = crypto
    .createHash('sha256')
    .update(`${post.title}\n${excerpt}\n${cover ?? ''}\n${post.published_at}\n${post.updated_at}\n${tags.length ? `${tags.join(',')}\n` : ''}${html}`)
    .digest('hex')
    .slice(0, 12);
  return { post, version, hasExplicitDates: Boolean(dates) };
}

let cache: BundledArticle[] | null = null;

/** All valid articles in content/journal, parsed once per process. */
export function getBundledArticles(): BundledArticle[] {
  if (cache) return cache;
  const out: BundledArticle[] = [];
  const covers = loadCovers();
  const dates = loadDates();
  const tags = loadTags();
  if (fs.existsSync(CONTENT_DIR)) {
    for (const file of fs.readdirSync(CONTENT_DIR).sort()) {
      if (!file.endsWith('.md')) continue;
      const slug = file.slice(0, -3);
      if (!SLUG_RE.test(slug)) {
        console.warn(`[Journal] Skipping bundled article with invalid slug: ${file}`);
        continue;
      }
      try {
        const raw = fs.readFileSync(path.join(CONTENT_DIR, file), 'utf8');
        const parsed = parseArticle(slug, raw, covers[slug] ?? null, dates[slug], tags[slug]);
        if (parsed) out.push(parsed);
        else console.warn(`[Journal] Skipping bundled article without title/body: ${file}`);
      } catch (err) {
        console.warn(`[Journal] Failed to parse ${file}:`, err instanceof Error ? err.message : err);
      }
    }
  }
  cache = out;
  return out;
}
