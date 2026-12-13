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
 */
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { marked } from 'marked';
import {
  estimateReadingTimeMinutes,
  inferJournalTags,
  sanitizeJournalHtml,
  stripHtmlTags,
  type JournalPost,
} from '../src/utils/journalPosts.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CONTENT_DIR = path.resolve(__dirname, '..', 'content', 'journal');
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Publication date for bundled articles that are new to the store. */
export const BUNDLE_PUBLISHED_AT = '2026-12-13T09:00:00.000Z';

export interface BundledArticle {
  post: JournalPost;
  /** Content fingerprint: changes whenever the article file changes. */
  version: string;
}

function inlineMarkdownToText(md: string): string {
  return stripHtmlTags(marked.parseInline(md) as string)
    .replace(/\s+/g, ' ')
    .trim();
}

function parseArticle(slug: string, raw: string): BundledArticle | null {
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
  const html = sanitizeJournalHtml(marked.parse(bodyMd, { gfm: true, async: false }) as string);
  if (!title || !html) return null;

  const excerpt = (summary || stripHtmlTags(html).slice(0, 220)).slice(0, 320);
  const focusMatch = bodyMd.match(/\*\*([^*]{3,80})\*\*/);

  const post: JournalPost = {
    id: `journal-${slug}`,
    slug,
    title: title.slice(0, 220),
    excerpt,
    body: html,
    cover_image: null,
    tags: inferJournalTags(title, excerpt, []),
    category: 'Travel Journal',
    metaDescription: excerpt,
    focusKeyword: focusMatch ? focusMatch[1].trim() : undefined,
    status: 'published',
    published_at: BUNDLE_PUBLISHED_AT,
    created_at: BUNDLE_PUBLISHED_AT,
    updated_at: BUNDLE_PUBLISHED_AT,
    source: 'soro',
    contentFormat: 'html',
    readingTimeMinutes: estimateReadingTimeMinutes(html),
    authorName: 'Atlas Global Tours Editorial',
  };
  const version = crypto.createHash('sha256').update(`${post.title}\n${excerpt}\n${html}`).digest('hex').slice(0, 12);
  return { post, version };
}

let cache: BundledArticle[] | null = null;

/** All valid articles in content/journal, parsed once per process. */
export function getBundledArticles(): BundledArticle[] {
  if (cache) return cache;
  const out: BundledArticle[] = [];
  if (fs.existsSync(CONTENT_DIR)) {
    for (const file of fs.readdirSync(CONTENT_DIR).sort()) {
      if (!file.endsWith('.md')) continue;
      const slug = file.slice(0, -3);
      if (!SLUG_RE.test(slug)) {
        console.warn(`[Journal] Skipping bundled article with invalid slug: ${file}`);
        continue;
      }
      try {
        const parsed = parseArticle(slug, fs.readFileSync(path.join(CONTENT_DIR, file), 'utf8'));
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
