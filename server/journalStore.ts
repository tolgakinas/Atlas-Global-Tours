import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type { Express, NextFunction, Request, Response } from 'express';
import { POSTS_DATA } from '../src/data/postsData.ts';
import {
  decodeHtmlEntities,
  estimateReadingTimeMinutes,
  inferJournalTags,
  isSafeHttpUrl,
  isSafeImageUrl,
  sanitizeJournalHtml,
  slugifyTitle,
  stripHtmlTags,
  toJournalSummary,
  type JournalPost,
} from '../src/utils/journalPosts.ts';
import { isSqlConfigured } from '../src/db/index.ts';
import { getBundledArticles } from './journalBundle.ts';
import {
  deleteAppSettingDb,
  deleteJournalPostDb,
  getAppSettingDb,
  listJournalPostsDb,
  saveAppSettingDb,
  upsertJournalPostDb,
} from '../src/db/repository.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, '..', '.data');
const JOURNAL_STORE_FILE = path.join(DATA_DIR, 'journal-posts.json');
const INDEXNOW_STORE_FILE = path.join(DATA_DIR, 'soro-indexnow.json');
const SORO_CONFIG_FILE = path.join(DATA_DIR, 'soro-config.json');

// Legacy WordPress import. The old WordPress site (oldsite.atlasglobaltours.com)
// is offline, so the sync is off unless JOURNAL_WORDPRESS_URL names a WordPress
// site again. Only https origins on atlasglobaltours.com or its subdomains are
// accepted, so the server never fetches an arbitrary host.
const WORDPRESS_SYNC_DISABLED_MESSAGE =
  'WordPress sync is off: the old WordPress site is offline. Journal articles come from content/journal and the admin editor. Set JOURNAL_WORDPRESS_URL to turn the sync back on.';

function getWordPressPostsEndpoint(): string | null {
  const raw = (process.env.JOURNAL_WORDPRESS_URL || '').trim();
  if (!raw) return null;
  try {
    const url = new URL(raw);
    const host = url.hostname.toLowerCase();
    const allowedHost = host === 'atlasglobaltours.com' || host.endsWith('.atlasglobaltours.com');
    if (url.protocol !== 'https:' || !allowedHost) {
      console.warn('[Journal] Ignoring JOURNAL_WORDPRESS_URL: only https://*.atlasglobaltours.com is allowed.');
      return null;
    }
    return `${url.origin}/wp-json/wp/v2/posts`;
  } catch {
    console.warn('[Journal] Ignoring JOURNAL_WORDPRESS_URL: not a valid URL.');
    return null;
  }
}

export function isWordPressSyncEnabled(): boolean {
  return getWordPressPostsEndpoint() !== null;
}
const SORO_CONNECTOR_VERSION = '1.5.0';
const JOURNAL_AUTO_SYNC_INTERVAL_MS = 24 * 60 * 60 * 1000; // 24 hours
const INITIAL_BOOT_SYNC_DELAY_MS = 8_000;
const STALE_RETRY_COOLDOWN_MS = 15 * 60 * 1000; // 15 minutes retry cooldown on network errors

interface JournalStoreData {
  lastSyncedAt: string | null;
  posts: JournalPost[];
  seededCuratedIds?: string[];
}

interface IndexNowStoreData {
  key: string;
  createdAt: string;
}

interface StoredSoroConfig {
  saltHex: string;
  hashHex: string;
  maskedPreview: string;
  updatedAt: string;
}

interface WpRawPost {
  id: number;
  slug: string;
  date?: string;
  date_gmt?: string;
  modified?: string;
  status?: string;
  title?: { rendered?: string };
  excerpt?: { rendered?: string };
  content?: { rendered?: string };
  yoast_head_json?: { description?: string };
  _embedded?: {
    'wp:featuredmedia'?: Array<{ source_url?: string }>;
    'wp:term'?: Array<Array<{ taxonomy?: string; name?: string; slug?: string }>>;
    author?: Array<{ name?: string }>;
  };
}

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function localFallbackPosts(): JournalPost[] {
  return POSTS_DATA.map((p) => ({
    ...p,
    source: 'local',
    contentFormat: p.contentFormat === 'html' ? 'html' : 'plain',
    category: p.category || 'Travel Journal',
    metaDescription: p.metaDescription || p.excerpt,
    focusKeyword: p.focusKeyword,
    readingTimeMinutes: estimateReadingTimeMinutes(p.body),
    authorName: p.authorName || 'Atlas Global Tours Editorial',
    adminEdited: p.adminEdited,
  }));
}

function readJournalStore(): JournalStoreData {
  try {
    if (fs.existsSync(JOURNAL_STORE_FILE)) {
      const raw = fs.readFileSync(JOURNAL_STORE_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<JournalStoreData>;
      if (Array.isArray(parsed.posts)) {
        return {
          lastSyncedAt: typeof parsed.lastSyncedAt === 'string' ? parsed.lastSyncedAt : null,
          posts: parsed.posts,
          seededCuratedIds: Array.isArray(parsed.seededCuratedIds)
            ? parsed.seededCuratedIds.filter((id): id is string => typeof id === 'string')
            : [],
        };
      }
    }
  } catch (err) {
    console.warn('[Journal] Failed to read journal store:', err instanceof Error ? err.message : 'Unknown error');
  }
  return { lastSyncedAt: null, posts: [], seededCuratedIds: [] };
}

function writeJournalStore(store: JournalStoreData): void {
  ensureDataDir();
  const existing = readJournalStore();
  const seededCuratedIds = Array.from(
    new Set([...(existing.seededCuratedIds || []), ...(store.seededCuratedIds || [])])
  );
  const sorted = [...store.posts].sort((a, b) => {
    const tA = new Date(a.published_at || 0).getTime();
    const tB = new Date(b.published_at || 0).getTime();
    return tB - tA;
  });
  fs.writeFileSync(
    JOURNAL_STORE_FILE,
    JSON.stringify({ lastSyncedAt: store.lastSyncedAt, seededCuratedIds, posts: sorted }, null, 2),
    'utf8'
  );
  if (isSqlConfigured()) {
    void (async () => {
      try {
        for (const post of sorted.slice(0, 250)) {
          await upsertJournalPostDb(post);
        }
        await saveAppSettingDb('journal_sync_meta', {
          lastSyncedAt: store.lastSyncedAt || new Date().toISOString(),
          seededCuratedIds,
        });
      } catch (err) {
        console.warn('[Journal] DB sync skipped:', err instanceof Error ? err.message : 'Unknown error');
      }
    })();
  }
}

/**
 * Seed or refresh the articles bundled in content/journal (see server/journalBundle.ts).
 * Each article version is applied once (tracked in seededCuratedIds as
 * "bundle:<slug>:<version>"), so editing a file republishes it on the next boot,
 * while later Soro pushes or Admin edits are not reverted on every restart.
 * A post with the same slug is replaced (keeping its id and date; its old cover
 * image is kept only when content/journal-covers.json has none for the slug)
 * unless it was edited in the Admin.
 */
async function applyBundledArticles(store: JournalStoreData): Promise<JournalStoreData> {
  const bundled = getBundledArticles();
  if (bundled.length === 0) return store;

  const seeded = new Set<string>(store.seededCuratedIds || []);
  const bySlug = new Map(store.posts.map((p) => [p.slug.toLowerCase(), p]));
  const changedPosts: JournalPost[] = [];
  let changed = false;
  const nowIso = new Date().toISOString();

  for (const { post, version, hasExplicitDates } of bundled) {
    const key = `bundle:${post.slug}:${version}`;
    if (seeded.has(key)) continue;
    seeded.add(key);
    changed = true;
    const existing = bySlug.get(post.slug.toLowerCase());
    if (existing?.adminEdited) continue;
    const next: JournalPost = existing
      ? {
          ...post,
          id: existing.id,
          // Dates set in content/journal-dates.json are authoritative.
          published_at: hasExplicitDates ? post.published_at : existing.published_at || post.published_at,
          created_at: hasExplicitDates ? post.created_at : existing.created_at || post.created_at,
          updated_at: hasExplicitDates ? post.updated_at : nowIso,
          cover_image: post.cover_image ?? existing.cover_image ?? null,
        }
      : post;
    bySlug.set(post.slug.toLowerCase(), next);
    changedPosts.push(next);
  }

  if (!changed) return store;
  const updated: JournalStoreData = {
    lastSyncedAt: store.lastSyncedAt,
    seededCuratedIds: Array.from(seeded),
    posts: Array.from(bySlug.values()),
  };
  writeJournalStore(updated);
  if (isSqlConfigured()) {
    for (const post of changedPosts) {
      await upsertJournalPostDb(post).catch(() => {});
    }
  }
  if (changedPosts.length > 0) {
    console.log(`[Journal] Published ${changedPosts.length} bundled article(s) from content/journal.`);
  }
  return readJournalStore();
}

async function ensureCuratedEditorialPosts(input: JournalStoreData): Promise<JournalStoreData> {
  const store = await applyBundledArticles(input);
  const curatedPosts = POSTS_DATA.filter((p) => p.curatedSeed === true);
  if (curatedPosts.length === 0) return store;

  let seededIds = new Set<string>(store.seededCuratedIds || []);
  if (isSqlConfigured() && seededIds.size === 0) {
    try {
      const meta = await getAppSettingDb<{ seededCuratedIds?: string[] }>('journal_sync_meta');
      if (Array.isArray(meta?.seededCuratedIds)) {
        for (const id of meta.seededCuratedIds) {
          if (typeof id === 'string') seededIds.add(id);
        }
      }
    } catch {
      // ignore metadata lookup errors
    }
  }

  const existingIds = new Set(store.posts.map((p) => p.id));
  const existingSlugs = new Set(store.posts.map((p) => p.slug.toLowerCase()));
  const newlySeeded: JournalPost[] = [];
  let changed = false;

  for (const raw of curatedPosts) {
    if (seededIds.has(raw.id)) continue;
    seededIds.add(raw.id);
    changed = true;
    if (existingIds.has(raw.id) || existingSlugs.has(raw.slug.toLowerCase())) {
      continue;
    }
    const normalized: JournalPost = {
      ...raw,
      source: 'local',
      contentFormat: raw.contentFormat === 'html' ? 'html' : 'plain',
      category: raw.category || 'Travel Journal',
      metaDescription: raw.metaDescription || raw.excerpt,
      focusKeyword: raw.focusKeyword,
      readingTimeMinutes: estimateReadingTimeMinutes(raw.body),
      authorName: raw.authorName || 'Atlas Global Tours Editorial',
      adminEdited: true,
    };
    newlySeeded.push(normalized);
  }

  if (!changed) return store;

  const updatedStore: JournalStoreData = {
    lastSyncedAt: store.lastSyncedAt,
    seededCuratedIds: Array.from(seededIds),
    posts: [...newlySeeded, ...store.posts].sort(
      (a, b) => new Date(b.published_at || 0).getTime() - new Date(a.published_at || 0).getTime()
    ),
  };

  writeJournalStore(updatedStore);
  if (isSqlConfigured() && newlySeeded.length > 0) {
    for (const post of newlySeeded) {
      await upsertJournalPostDb(post).catch(() => {});
    }
  }
  return updatedStore;
}

function readIndexNowKey(): IndexNowStoreData | null {
  try {
    if (fs.existsSync(INDEXNOW_STORE_FILE)) {
      const raw = fs.readFileSync(INDEXNOW_STORE_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<IndexNowStoreData>;
      if (typeof parsed.key === 'string' && /^[a-f0-9]{32}$/.test(parsed.key)) {
        return { key: parsed.key, createdAt: parsed.createdAt || new Date().toISOString() };
      }
    }
  } catch {
    // ignore
  }
  return null;
}

function writeIndexNowKey(key: string): IndexNowStoreData {
  ensureDataDir();
  const record: IndexNowStoreData = { key, createdAt: new Date().toISOString() };
  fs.writeFileSync(INDEXNOW_STORE_FILE, JSON.stringify(record, null, 2), 'utf8');
  return record;
}

function mapWpPostToJournal(wp: WpRawPost): JournalPost {
  const title = decodeHtmlEntities(wp.title?.rendered || 'Untitled Article').trim();
  const rawHtml = wp.content?.rendered || '';
  const safeHtml = sanitizeJournalHtml(rawHtml);
  const rawExcerpt = stripHtmlTags(wp.excerpt?.rendered || '');
  const metaDesc = wp.yoast_head_json?.description
    ? decodeHtmlEntities(wp.yoast_head_json.description).trim()
    : undefined;
  const fallbackExcerpt = stripHtmlTags(safeHtml).slice(0, 200);
  const excerpt = (rawExcerpt || metaDesc || fallbackExcerpt).slice(0, 320);

  const featuredCandidate = wp._embedded?.['wp:featuredmedia']?.[0]?.source_url || null;
  const coverImage = isSafeHttpUrl(featuredCandidate) ? featuredCandidate : null;

  const termGroups = wp._embedded?.['wp:term'] || [];
  const rawCategoryNames: string[] = [];
  const rawTagNames: string[] = [];
  for (const group of termGroups) {
    if (!Array.isArray(group)) continue;
    for (const term of group) {
      if (!term?.name) continue;
      if (term.taxonomy === 'category') {
        rawCategoryNames.push(term.name);
      } else {
        rawTagNames.push(term.name);
      }
    }
  }

  const category =
    rawCategoryNames.find((c) => c.toLowerCase() !== 'uncategorized') || 'Travel Journal';
  const tags = inferJournalTags(title, excerpt, [...rawCategoryNames, ...rawTagNames]);
  const publishedIso = wp.date_gmt
    ? `${wp.date_gmt.replace(' ', 'T')}Z`
    : wp.date
    ? new Date(wp.date).toISOString()
    : new Date().toISOString();

  const slug = slugifyTitle(wp.slug || title) || `article-${wp.id}`;
  const authorName = wp._embedded?.author?.[0]?.name || 'Atlas Global Tours Editorial';

  return {
    id: `wp-${wp.id}`,
    wpId: wp.id,
    slug,
    title,
    excerpt,
    body: safeHtml,
    cover_image: coverImage,
    tags,
    category,
    metaDescription: metaDesc || excerpt,
    status: wp.status === 'publish' ? 'published' : wp.status || 'published',
    published_at: publishedIso,
    updated_at: wp.modified ? new Date(wp.modified).toISOString() : publishedIso,
    source: 'wordpress',
    contentFormat: 'html',
    readingTimeMinutes: estimateReadingTimeMinutes(safeHtml),
    authorName,
  };
}

let inFlightSync: Promise<{ imported: number; updated: number; total: number; syncedAt: string }> | null = null;
let autoSyncSchedulerStarted = false;
let nextScheduledSyncAt: string | null = null;
let lastAutoSyncError: string | null = null;
let lastAutoSyncAttemptMs = 0;
let autoSyncTimeout: NodeJS.Timeout | null = null;

export async function syncWordPressJournalPosts(): Promise<{
  imported: number;
  updated: number;
  total: number;
  syncedAt: string;
}> {
  if (inFlightSync) return inFlightSync;
  const endpoint = getWordPressPostsEndpoint();
  if (!endpoint) throw new Error(WORDPRESS_SYNC_DISABLED_MESSAGE);

  inFlightSync = (async () => {
    const fetchedWpPosts: WpRawPost[] = [];
    const perPage = 100;
    const maxPages = 10; // Safety ceiling: up to 1,000 posts

    for (let page = 1; page <= maxPages; page++) {
      const url = `${endpoint}?per_page=${perPage}&page=${page}&status=publish&_embed`;
      const res = await fetch(url, {
        headers: { Accept: 'application/json', 'User-Agent': 'AtlasGlobalTours-JournalSync/1.0' },
        signal: AbortSignal.timeout(15000),
      });

      if (res.status === 400 && page > 1) {
        // WordPress returns 400 rest_post_invalid_page_number past the last page
        break;
      }
      if (!res.ok) {
        throw new Error(`WordPress feed responded with HTTP ${res.status}`);
      }

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.toLowerCase().includes('application/json')) {
        throw new Error(`WordPress feed returned unexpected content-type: ${contentType || 'unknown'}`);
      }

      const batch = (await res.json()) as WpRawPost[];
      if (!Array.isArray(batch) || batch.length === 0) break;

      fetchedWpPosts.push(...batch);
      const totalPages = Number(res.headers.get('x-wp-totalpages') || '1');
      if (page >= totalPages || batch.length < perPage) break;
    }

    const existingStore = readJournalStore();
    const bySlug = new Map<string, JournalPost>();
    for (const post of existingStore.posts) {
      bySlug.set(post.slug, post);
    }

    let imported = 0;
    let updated = 0;

    for (const rawWp of fetchedWpPosts) {
      const mapped = mapWpPostToJournal(rawWp);
      const existing = bySlug.get(mapped.slug);
      if (!existing) {
        bySlug.set(mapped.slug, mapped);
        imported += 1;
      } else if (existing.source === 'wordpress' && !existing.adminEdited) {
        bySlug.set(mapped.slug, mapped);
        updated += 1;
      }
      // Keep direct Soro-pushed posts and any Admin-edited articles intact during sync
    }

    const syncedAt = new Date().toISOString();
    const mergedPosts = Array.from(bySlug.values());
    writeJournalStore({ lastSyncedAt: syncedAt, posts: mergedPosts });

    return { imported, updated, total: mergedPosts.length, syncedAt };
  })();

  try {
    return await inFlightSync;
  } finally {
    inFlightSync = null;
  }
}

/**
 * Published journal posts for SEO (meta tags, sitemap, legacy redirects).
 * Reads the local store only — never triggers a network sync — so HTML
 * responses stay fast.
 */
export function getPublishedJournalPostsForSeo(): JournalPost[] {
  const bySlug = new Map<string, JournalPost>();
  for (const p of [...seoPostsCache, ...readJournalStore().posts, ...localFallbackPosts()]) {
    const key = (p.slug || '').toLowerCase();
    if (key && !bySlug.has(key)) bySlug.set(key, p);
  }
  return [...bySlug.values()].filter((p) => p.status === 'published' || p.status === 'publish');
}

/**
 * Snapshot of the full published list (including posts hydrated from
 * PostgreSQL), refreshed in the background for the synchronous SEO accessor.
 */
let seoPostsCache: JournalPost[] = [];
export function startSeoPostsRefresh(intervalMs = 5 * 60 * 1000): void {
  const refresh = () => {
    getPublishedJournalPosts()
      .then((posts) => {
        seoPostsCache = posts;
      })
      .catch(() => {
        // Keep the previous snapshot; the sync accessor still reads the local store.
      });
  };
  refresh();
  setInterval(refresh, intervalMs).unref();
}

async function getPopulatedJournalStore(): Promise<JournalStoreData> {
  const current = readJournalStore();
  if (current.posts.length > 0) {
    return ensureCuratedEditorialPosts(current);
  }

  // Hydrate from PostgreSQL first if available (survives container redeploys)
  if (isSqlConfigured()) {
    try {
      const dbPosts = await listJournalPostsDb();
      if (dbPosts.length > 0) {
        const meta = await getAppSettingDb<{ lastSyncedAt?: string; seededCuratedIds?: string[] }>(
          'journal_sync_meta'
        );
        const hydrated: JournalStoreData = {
          lastSyncedAt: meta?.lastSyncedAt || null,
          seededCuratedIds: Array.isArray(meta?.seededCuratedIds) ? meta.seededCuratedIds : [],
          posts: dbPosts,
        };
        ensureDataDir();
        fs.writeFileSync(JOURNAL_STORE_FILE, JSON.stringify(hydrated, null, 2), 'utf8');
        return ensureCuratedEditorialPosts(hydrated);
      }
    } catch (err) {
      console.warn('[Journal] DB hydration skipped:', err instanceof Error ? err.message : 'Unknown error');
    }
  }

  if (!isWordPressSyncEnabled()) {
    return ensureCuratedEditorialPosts({ lastSyncedAt: null, posts: [], seededCuratedIds: [] });
  }

  // First-run automatic import of existing published articles from WordPress
  try {
    await syncWordPressJournalPosts();
    return ensureCuratedEditorialPosts(readJournalStore());
  } catch (err) {
    console.warn(
      '[Journal] Initial WordPress sync failed, falling back to local posts:',
      err instanceof Error ? err.message : 'Unknown error'
    );
    // Still publish the curated and bundled articles (content/journal) on a fresh install.
    return ensureCuratedEditorialPosts({ lastSyncedAt: null, posts: [], seededCuratedIds: [] });
  }
}

function scheduleNextAutoSyncCycle(delayMs: number): void {
  const safeDelay = Math.max(1_000, Math.min(delayMs, JOURNAL_AUTO_SYNC_INTERVAL_MS));
  nextScheduledSyncAt = new Date(Date.now() + safeDelay).toISOString();

  if (autoSyncTimeout) {
    clearTimeout(autoSyncTimeout);
    autoSyncTimeout = null;
  }

  autoSyncTimeout = setTimeout(() => {
    autoSyncTimeout = null;
    void runScheduledJournalSync();
  }, safeDelay);
  autoSyncTimeout.unref?.();
}

async function runScheduledJournalSync(): Promise<void> {
  if (inFlightSync) return;
  lastAutoSyncAttemptMs = Date.now();
  try {
    const result = await syncWordPressJournalPosts();
    lastAutoSyncError = null;
    console.log(
      `[Journal Auto-Sync] Synced ${result.total} published posts (${result.imported} new, ${result.updated} updated) at ${result.syncedAt}`
    );
  } catch (err) {
    lastAutoSyncError = err instanceof Error ? err.message : 'Scheduled sync failed.';
    console.warn('[Journal Auto-Sync] Scheduled sync failed:', lastAutoSyncError);
  } finally {
    scheduleNextAutoSyncCycle(JOURNAL_AUTO_SYNC_INTERVAL_MS);
  }
}

function maybeTriggerStaleBackgroundSync(lastSyncedAt: string | null): void {
  if (inFlightSync || !isWordPressSyncEnabled()) return;
  const now = Date.now();
  if (now - lastAutoSyncAttemptMs < STALE_RETRY_COOLDOWN_MS) return;

  const lastMs = lastSyncedAt ? Date.parse(lastSyncedAt) : NaN;
  if (!Number.isNaN(lastMs) && now - lastMs < JOURNAL_AUTO_SYNC_INTERVAL_MS) {
    return;
  }
  void runScheduledJournalSync();
}

function startJournalAutoSyncScheduler(): void {
  if (autoSyncSchedulerStarted) return;
  autoSyncSchedulerStarted = true;
  if (!isWordPressSyncEnabled()) {
    console.log('[Journal] WordPress sync is off (JOURNAL_WORDPRESS_URL not set); serving bundled and admin articles.');
    return;
  }

  const startupTimer = setTimeout(() => {
    void (async () => {
      try {
        const store = await getPopulatedJournalStore();
        const lastMs = store.lastSyncedAt ? Date.parse(store.lastSyncedAt) : NaN;
        const elapsed = Number.isNaN(lastMs) ? Infinity : Date.now() - lastMs;

        if (!Number.isFinite(elapsed) || elapsed >= JOURNAL_AUTO_SYNC_INTERVAL_MS) {
          await runScheduledJournalSync();
        } else {
          const remainingMs = JOURNAL_AUTO_SYNC_INTERVAL_MS - elapsed;
          scheduleNextAutoSyncCycle(remainingMs);
          console.log(
            `[Journal Auto-Sync] Active (24h interval). Next sync scheduled at ${nextScheduledSyncAt}`
          );
        }
      } catch (err) {
        lastAutoSyncError = err instanceof Error ? err.message : 'Auto-sync initialization error.';
        console.warn('[Journal Auto-Sync] Startup check failed:', lastAutoSyncError);
        scheduleNextAutoSyncCycle(JOURNAL_AUTO_SYNC_INTERVAL_MS);
      }
    })();
  }, INITIAL_BOOT_SYNC_DELAY_MS);
  startupTimer.unref?.();
}

export async function getPublishedJournalPosts(): Promise<JournalPost[]> {
  try {
    const store = await getPopulatedJournalStore();
    const bySlug = new Map<string, JournalPost>();
    for (const p of store.posts) {
      if (p.slug) bySlug.set(p.slug.toLowerCase(), p);
    }
    for (const p of localFallbackPosts()) {
      const key = p.slug.toLowerCase();
      if (!bySlug.has(key)) {
        bySlug.set(key, p);
      }
    }
    return Array.from(bySlug.values()).filter(
      (p) => p.status === 'published' || p.status === 'publish'
    );
  } catch {
    return localFallbackPosts();
  }
}

function getConfiguredSoroApiKey(): string {
  return (process.env.SORO_API_KEY || '').trim();
}

function maskSoroKey(key: string): string {
  const clean = key.trim();
  if (clean.length <= 12) return '••••••••';
  return `${clean.slice(0, 9)}••••••••${clean.slice(-4)}`;
}

function readStoredSoroConfig(): StoredSoroConfig | null {
  try {
    if (!fs.existsSync(SORO_CONFIG_FILE)) return null;
    const raw = JSON.parse(fs.readFileSync(SORO_CONFIG_FILE, 'utf8')) as Partial<StoredSoroConfig>;
    if (typeof raw.saltHex === 'string' && typeof raw.hashHex === 'string') {
      return {
        saltHex: raw.saltHex,
        hashHex: raw.hashHex,
        maskedPreview: typeof raw.maskedPreview === 'string' ? raw.maskedPreview : 'soro_••••••••',
        updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
      };
    }
  } catch {
    // ignore corrupt config file
  }
  return null;
}

function saveStoredSoroConfig(apiKey: string): StoredSoroConfig {
  ensureDataDir();
  const saltHex = crypto.randomBytes(16).toString('hex');
  const hashHex = crypto.scryptSync(apiKey, saltHex, 64).toString('hex');
  const record: StoredSoroConfig = {
    saltHex,
    hashHex,
    maskedPreview: maskSoroKey(apiKey),
    updatedAt: new Date().toISOString(),
  };
  fs.writeFileSync(SORO_CONFIG_FILE, JSON.stringify(record, null, 2), { mode: 0o600 });
  if (isSqlConfigured()) {
    void saveAppSettingDb('soro_config', record as unknown as Record<string, unknown>).catch(() => {});
  }
  return record;
}

function clearStoredSoroConfig(): void {
  try {
    if (fs.existsSync(SORO_CONFIG_FILE)) {
      fs.unlinkSync(SORO_CONFIG_FILE);
    }
  } catch {
    // ignore unlink error
  }
  if (isSqlConfigured()) {
    void deleteAppSettingDb('soro_config').catch(() => {});
  }
}

function getSoroKeySource(): 'env' | 'admin' | null {
  if (getConfiguredSoroApiKey()) return 'env';
  if (readStoredSoroConfig()) return 'admin';
  return null;
}

function hasSoroKeyConfigured(): boolean {
  return getSoroKeySource() !== null;
}

function getSoroKeyMaskedPreview(): string | null {
  const envKey = getConfiguredSoroApiKey();
  if (envKey) return maskSoroKey(envKey);
  const stored = readStoredSoroConfig();
  return stored ? stored.maskedPreview : null;
}

function verifySoroCandidate(candidate: string): boolean {
  const cleanCandidate = candidate.trim();
  if (!cleanCandidate) return false;

  const configuredKey = getConfiguredSoroApiKey();
  if (configuredKey) {
    const expectedHash = crypto.createHash('sha256').update(configuredKey, 'utf8').digest();
    const providedHash = crypto.createHash('sha256').update(cleanCandidate, 'utf8').digest();
    return crypto.timingSafeEqual(expectedHash, providedHash);
  }

  const stored = readStoredSoroConfig();
  if (!stored) return false;
  const derived = crypto.scryptSync(cleanCandidate, stored.saltHex, 64);
  const storedBuf = Buffer.from(stored.hashHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function verifySoroRequest(req: Request): boolean {
  if (!hasSoroKeyConfigured()) return false;

  const headerKey =
    (typeof req.headers['x-soro-key'] === 'string' ? req.headers['x-soro-key'].trim() : '') ||
    (typeof req.headers.authorization === 'string' && req.headers.authorization.startsWith('Bearer ')
      ? req.headers.authorization.slice(7).trim()
      : '');

  if (!headerKey) return false;
  return verifySoroCandidate(headerKey);
}

// Separate rate limiter for Soro webhook routes (60 requests / 15 min per IP)
const SORO_RATE_WINDOW_MS = 15 * 60 * 1000;
const SORO_RATE_MAX = 60;
const soroRateBuckets = new Map<string, { count: number; resetAt: number }>();

function isSoroRateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = soroRateBuckets.get(ip);
  if (!entry || now > entry.resetAt) {
    soroRateBuckets.set(ip, { count: 1, resetAt: now + SORO_RATE_WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > SORO_RATE_MAX;
}

function requireSoroAuth(req: Request, res: Response, next: NextFunction): void {
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  if (isSoroRateLimited(clientIp)) {
    res.status(429).json({ success: false, error: 'Too many requests.' });
    return;
  }

  if (!hasSoroKeyConfigured()) {
    res.status(503).json({
      success: false,
      error: 'Soro API key is not configured yet. Add SORO_API_KEY in Secrets or save it in Admin -> Journal.',
    });
    return;
  }

  if (!verifySoroRequest(req)) {
    res.status(401).json({ success: false, error: 'Invalid or missing Soro API key.' });
    return;
  }

  next();
}

export function registerJournalAndSoroRoutes(
  app: Express,
  requireAdminAuth: (req: Request, res: Response, next: NextFunction) => void,
  getSafeAppBaseUrl: (req: Request) => string
): void {
  startJournalAutoSyncScheduler();

  // ============================================================================
  // PUBLIC JOURNAL API (Listing summaries + full single article)
  // ============================================================================
  app.get('/api/journal/posts', async (req: Request, res: Response) => {
    try {
      const store = await getPopulatedJournalStore();
      maybeTriggerStaleBackgroundSync(store.lastSyncedAt);
      const publishedPosts = store.posts.filter((p) => p.status === 'published' || p.status === 'publish');

      const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
      const tag = typeof req.query.tag === 'string' ? req.query.tag.trim().toLowerCase() : '';

      let filtered = publishedPosts;
      if (tag && tag !== 'all') {
        filtered = filtered.filter((p) => p.tags.some((t) => t.toLowerCase() === tag));
      }
      if (search) {
        filtered = filtered.filter(
          (p) =>
            p.title.toLowerCase().includes(search) ||
            p.excerpt.toLowerCase().includes(search) ||
            p.tags.some((t) => t.toLowerCase().includes(search))
        );
      }

      // Compute tag frequency map from all published posts so filter pills stay stable
      const tagCounts: Record<string, number> = {};
      for (const p of publishedPosts) {
        for (const t of p.tags) {
          tagCounts[t] = (tagCounts[t] || 0) + 1;
        }
      }

      res.status(200).json({
        ok: true,
        total: filtered.length,
        totalPublished: publishedPosts.length,
        lastSyncedAt: store.lastSyncedAt,
        tagCounts,
        posts: filtered.map(toJournalSummary),
      });
    } catch (err) {
      console.error('[Journal] Failed to load posts:', err instanceof Error ? err.message : 'Unknown error');
      const fallback = localFallbackPosts();
      res.status(200).json({
        ok: true,
        total: fallback.length,
        totalPublished: fallback.length,
        lastSyncedAt: null,
        tagCounts: {},
        posts: fallback.map(toJournalSummary),
      });
    }
  });

  app.get('/api/journal/posts/:slug', async (req: Request, res: Response) => {
    try {
      const rawSlug = typeof req.params.slug === 'string' ? req.params.slug.trim().toLowerCase() : '';
      if (!rawSlug || rawSlug.length > 180) {
        res.status(400).json({ ok: false, error: 'Invalid article slug.' });
        return;
      }

      const store = await getPopulatedJournalStore();
      const post =
        store.posts.find((p) => p.slug.toLowerCase() === rawSlug) ||
        localFallbackPosts().find((p) => p.slug.toLowerCase() === rawSlug);

      if (!post) {
        res.status(404).json({ ok: false, error: 'Article not found.' });
        return;
      }

      // Pick up to 3 related articles sharing at least one tag
      const related = store.posts
        .filter((p) => p.slug !== post.slug && (p.status === 'published' || p.status === 'publish'))
        .map((candidate) => {
          const overlap = candidate.tags.filter((t) => post.tags.includes(t)).length;
          return { candidate, overlap };
        })
        .sort((a, b) => b.overlap - a.overlap)
        .slice(0, 3)
        .map((entry) => toJournalSummary(entry.candidate));

      res.status(200).json({ ok: true, post, related });
    } catch (err) {
      console.error('[Journal] Failed to load article:', err instanceof Error ? err.message : 'Unknown error');
      res.status(500).json({ ok: false, error: 'Unable to load article.' });
    }
  });

  // ============================================================================
  // ADMIN JOURNAL MANAGEMENT, RICH EDITOR CRUD & WORDPRESS SYNC (Master Admin Only)
  // ============================================================================
  app.get('/api/admin/journal/status', requireAdminAuth, async (req: Request, res: Response) => {
    const store = await getPopulatedJournalStore();
    maybeTriggerStaleBackgroundSync(store.lastSyncedAt);
    const baseUrl = getSafeAppBaseUrl(req);
    const soroCount = store.posts.filter((p) => p.source === 'soro').length;
    const wpCount = store.posts.filter((p) => p.source === 'wordpress').length;
    const draftCount = store.posts.filter((p) => p.status !== 'published' && p.status !== 'publish').length;
    const syncEnabled = isWordPressSyncEnabled();
    const computedNextSyncAt = !syncEnabled
      ? null
      : nextScheduledSyncAt ||
      (store.lastSyncedAt && !Number.isNaN(Date.parse(store.lastSyncedAt))
        ? new Date(Date.parse(store.lastSyncedAt) + JOURNAL_AUTO_SYNC_INTERVAL_MS).toISOString()
        : new Date(Date.now() + JOURNAL_AUTO_SYNC_INTERVAL_MS).toISOString());

    res.status(200).json({
      ok: true,
      soroConfigured: hasSoroKeyConfigured(),
      soroSource: getSoroKeySource(),
      soroKeyMasked: getSoroKeyMaskedPreview(),
      siteUrl: baseUrl,
      verifyEndpoint: `${baseUrl}/wp-json/soro/v1/verify`,
      publishEndpoint: `${baseUrl}/wp-json/soro/v1/publish`,
      totalPosts: store.posts.length,
      soroCount,
      wordpressCount: wpCount,
      draftCount,
      lastSyncedAt: store.lastSyncedAt,
      autoSyncEnabled: syncEnabled,
      autoSyncIntervalHours: 24,
      nextSyncAt: computedNextSyncAt,
      lastAutoSyncError: syncEnabled ? lastAutoSyncError : null,
      syncDisabledReason: syncEnabled ? null : WORDPRESS_SYNC_DISABLED_MESSAGE,
      posts: store.posts.map(toJournalSummary),
    });
  });

  app.get('/api/admin/journal/posts/:idOrSlug', requireAdminAuth, async (req: Request, res: Response) => {
    try {
      const target = typeof req.params.idOrSlug === 'string' ? req.params.idOrSlug.trim() : '';
      if (!target) {
        res.status(400).json({ ok: false, error: 'Article ID or slug is required.' });
        return;
      }
      const lower = target.toLowerCase();
      const store = await getPopulatedJournalStore();
      const match =
        store.posts.find((p) => p.id === target || p.slug.toLowerCase() === lower) ||
        localFallbackPosts().find((p) => p.id === target || p.slug.toLowerCase() === lower);

      if (!match) {
        res.status(404).json({ ok: false, error: 'Article not found.' });
        return;
      }

      res.status(200).json({ ok: true, post: match });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to fetch article for editing.',
      });
    }
  });

  app.post('/api/admin/journal/posts', requireAdminAuth, async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const rawTitle = typeof body.title === 'string' ? decodeHtmlEntities(body.title).trim() : '';
      const rawBody = typeof body.body === 'string' ? body.body.trim() : '';

      if (!rawTitle || rawTitle.length < 2) {
        res.status(400).json({ ok: false, error: 'Article title is required.' });
        return;
      }
      if (rawBody.length > 500_000) {
        res.status(413).json({ ok: false, error: 'Article content exceeds maximum allowed size.' });
        return;
      }

      const store = await getPopulatedJournalStore();
      const requestedSlug =
        typeof body.slug === 'string' && body.slug.trim()
          ? slugifyTitle(body.slug)
          : slugifyTitle(rawTitle);
      let finalSlug = requestedSlug || `dispatch-${Date.now().toString(36)}`;
      if (store.posts.some((p) => p.slug.toLowerCase() === finalSlug.toLowerCase())) {
        finalSlug = `${finalSlug}-${Date.now().toString(36).slice(-4)}`;
      }

      const sanitizedBody = sanitizeJournalHtml(rawBody || '<p></p>');
      const rawExcerpt =
        typeof body.excerpt === 'string' && body.excerpt.trim()
          ? stripHtmlTags(body.excerpt)
          : stripHtmlTags(sanitizedBody).slice(0, 220);

      const coverCandidate = typeof body.cover_image === 'string' ? body.cover_image.trim() : '';
      const coverImage = coverCandidate && isSafeImageUrl(coverCandidate) ? coverCandidate : null;

      const rawTags: string[] = Array.isArray(body.tags)
        ? body.tags.filter((t): t is string => typeof t === 'string' && Boolean(t.trim())).map((t) => t.trim().toLowerCase())
        : typeof body.tags === 'string'
        ? body.tags.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean)
        : [];

      const category =
        typeof body.category === 'string' && body.category.trim()
          ? body.category.trim().slice(0, 60)
          : 'Travel Journal';

      const statusRaw = typeof body.status === 'string' ? body.status.trim().toLowerCase() : 'published';
      const status = statusRaw === 'draft' ? 'draft' : 'published';

      const authorName =
        typeof body.authorName === 'string' && body.authorName.trim()
          ? body.authorName.trim().slice(0, 100)
          : 'Atlas Global Tours Editorial';

      const publishedAt =
        typeof body.published_at === 'string' && !Number.isNaN(Date.parse(body.published_at))
          ? new Date(body.published_at).toISOString()
          : new Date().toISOString();

      const metaDescription =
        typeof body.metaDescription === 'string' && body.metaDescription.trim()
          ? stripHtmlTags(body.metaDescription).slice(0, 320)
          : rawExcerpt.slice(0, 320);

      const focusKeyword =
        typeof body.focusKeyword === 'string' && body.focusKeyword.trim()
          ? body.focusKeyword.trim().slice(0, 120)
          : undefined;

      const nowIso = new Date().toISOString();
      const newPost: JournalPost = {
        id: `post-${crypto.randomBytes(6).toString('hex')}`,
        slug: finalSlug,
        title: rawTitle.slice(0, 220),
        excerpt: rawExcerpt.slice(0, 360),
        body: sanitizedBody,
        cover_image: coverImage,
        tags: rawTags.length > 0 ? Array.from(new Set(rawTags)).slice(0, 8) : inferJournalTags(rawTitle, rawExcerpt, [category]),
        category,
        metaDescription,
        focusKeyword,
        status,
        published_at: publishedAt,
        created_at: nowIso,
        updated_at: nowIso,
        source: 'local',
        contentFormat: 'html',
        readingTimeMinutes: estimateReadingTimeMinutes(sanitizedBody),
        authorName,
        adminEdited: true,
      };

      writeJournalStore({
        lastSyncedAt: store.lastSyncedAt || nowIso,
        posts: [newPost, ...store.posts],
      });

      if (isSqlConfigured()) {
        await upsertJournalPostDb(newPost);
      }

      res.status(201).json({ ok: true, post: newPost });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to create blog post.',
      });
    }
  });

  app.put('/api/admin/journal/posts/:idOrSlug', requireAdminAuth, async (req: Request, res: Response) => {
    try {
      const target = typeof req.params.idOrSlug === 'string' ? req.params.idOrSlug.trim() : '';
      if (!target) {
        res.status(400).json({ ok: false, error: 'Article ID or slug is required.' });
        return;
      }

      const body = (req.body ?? {}) as Record<string, unknown>;
      const rawTitle = typeof body.title === 'string' ? decodeHtmlEntities(body.title).trim() : '';
      const rawBody = typeof body.body === 'string' ? body.body.trim() : '';

      if (!rawTitle || rawTitle.length < 2) {
        res.status(400).json({ ok: false, error: 'Article title is required.' });
        return;
      }
      if (rawBody.length > 500_000) {
        res.status(413).json({ ok: false, error: 'Article content exceeds maximum allowed size.' });
        return;
      }

      const store = await getPopulatedJournalStore();
      const lower = target.toLowerCase();
      let existingIndex = store.posts.findIndex(
        (p) => p.id === target || p.slug.toLowerCase() === lower
      );

      let existing: JournalPost | undefined = existingIndex >= 0 ? store.posts[existingIndex] : undefined;
      if (!existing) {
        existing = localFallbackPosts().find(
          (p) => p.id === target || p.slug.toLowerCase() === lower
        );
      }

      if (!existing) {
        res.status(404).json({ ok: false, error: 'Article not found.' });
        return;
      }

      const requestedSlug =
        typeof body.slug === 'string' && body.slug.trim()
          ? slugifyTitle(body.slug)
          : existing.slug;
      const nextSlug = requestedSlug || existing.slug;

      const slugConflict = store.posts.some(
        (p) => p.id !== existing!.id && p.slug.toLowerCase() === nextSlug.toLowerCase()
      );
      if (slugConflict) {
        res.status(409).json({
          ok: false,
          error: `The URL slug "/blog/${nextSlug}" is already used by another article. Please choose a unique link.`,
        });
        return;
      }

      const sanitizedBody = sanitizeJournalHtml(rawBody || existing.body);
      const rawExcerpt =
        typeof body.excerpt === 'string' && body.excerpt.trim()
          ? stripHtmlTags(body.excerpt)
          : stripHtmlTags(sanitizedBody).slice(0, 220);

      let coverImage: string | null = existing.cover_image;
      if (body.cover_image === null || body.cover_image === '') {
        coverImage = null;
      } else if (typeof body.cover_image === 'string') {
        const candidate = body.cover_image.trim();
        if (!isSafeImageUrl(candidate)) {
          res.status(400).json({
            ok: false,
            error: 'Cover image must be a valid https:// URL or an uploaded Media Library asset.',
          });
          return;
        }
        coverImage = candidate;
      }

      const rawTags: string[] = Array.isArray(body.tags)
        ? body.tags.filter((t): t is string => typeof t === 'string' && Boolean(t.trim())).map((t) => t.trim().toLowerCase())
        : typeof body.tags === 'string'
        ? body.tags.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean)
        : existing.tags;

      const category =
        typeof body.category === 'string' && body.category.trim()
          ? body.category.trim().slice(0, 60)
          : existing.category || 'Travel Journal';

      const statusRaw = typeof body.status === 'string' ? body.status.trim().toLowerCase() : existing.status;
      const status = statusRaw === 'draft' ? 'draft' : 'published';

      const authorName =
        typeof body.authorName === 'string' && body.authorName.trim()
          ? body.authorName.trim().slice(0, 100)
          : existing.authorName || 'Atlas Global Tours Editorial';

      const publishedAt =
        typeof body.published_at === 'string' && !Number.isNaN(Date.parse(body.published_at))
          ? new Date(body.published_at).toISOString()
          : existing.published_at;

      const metaDescription =
        typeof body.metaDescription === 'string'
          ? stripHtmlTags(body.metaDescription).slice(0, 320) || rawExcerpt.slice(0, 320)
          : existing.metaDescription || rawExcerpt.slice(0, 320);

      const focusKeyword =
        typeof body.focusKeyword === 'string'
          ? body.focusKeyword.trim().slice(0, 120) || undefined
          : existing.focusKeyword;

      const nowIso = new Date().toISOString();
      const updatedPost: JournalPost = {
        ...existing,
        slug: nextSlug,
        title: rawTitle.slice(0, 220),
        excerpt: rawExcerpt.slice(0, 360),
        body: sanitizedBody,
        cover_image: coverImage,
        tags: rawTags.length > 0 ? Array.from(new Set(rawTags)).slice(0, 8) : existing.tags,
        category,
        metaDescription,
        focusKeyword,
        status,
        published_at: publishedAt,
        updated_at: nowIso,
        contentFormat: 'html',
        readingTimeMinutes: estimateReadingTimeMinutes(sanitizedBody),
        authorName,
        adminEdited: true,
      };

      const nextPosts = [...store.posts];
      if (existingIndex >= 0) {
        nextPosts[existingIndex] = updatedPost;
      } else {
        nextPosts.unshift(updatedPost);
      }

      writeJournalStore({
        lastSyncedAt: store.lastSyncedAt || nowIso,
        posts: nextPosts,
      });

      if (isSqlConfigured()) {
        await upsertJournalPostDb(updatedPost);
      }

      res.status(200).json({ ok: true, post: updatedPost });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to save article edits.',
      });
    }
  });

  app.post('/api/admin/journal/soro-key', requireAdminAuth, (req: Request, res: Response) => {
    const rawKey = typeof req.body?.apiKey === 'string' ? req.body.apiKey.trim() : '';
    if (rawKey.length < 16 || rawKey.length > 256 || /\s/.test(rawKey)) {
      res.status(400).json({
        ok: false,
        error: 'Enter a valid Soro API key (16–256 characters, no spaces).',
      });
      return;
    }

    const saved = saveStoredSoroConfig(rawKey);
    const overriddenByEnv = Boolean(getConfiguredSoroApiKey());
    res.status(200).json({
      ok: true,
      soroConfigured: true,
      soroSource: overriddenByEnv ? 'env' : 'admin',
      soroKeyMasked: overriddenByEnv ? getSoroKeyMaskedPreview() : saved.maskedPreview,
      overriddenByEnv,
    });
  });

  app.delete('/api/admin/journal/soro-key', requireAdminAuth, (_req: Request, res: Response) => {
    clearStoredSoroConfig();
    res.status(200).json({
      ok: true,
      soroConfigured: hasSoroKeyConfigured(),
      soroSource: getSoroKeySource(),
      soroKeyMasked: getSoroKeyMaskedPreview(),
    });
  });

  app.post('/api/admin/journal/soro-test', requireAdminAuth, (req: Request, res: Response) => {
    const baseUrl = getSafeAppBaseUrl(req);
    const configured = hasSoroKeyConfigured();
    const source = getSoroKeySource();
    const candidate = typeof req.body?.apiKey === 'string' ? req.body.apiKey.trim() : '';

    if (!configured) {
      res.status(200).json({
        ok: false,
        configured: false,
        matched: false,
        source: null,
        message: 'No Soro API key is configured on the server yet. Save your Soro key above or add SORO_API_KEY in Secrets.',
      });
      return;
    }

    if (candidate) {
      const matched = verifySoroCandidate(candidate);
      res.status(200).json({
        ok: matched,
        configured: true,
        matched,
        source,
        verifyEndpoint: `${baseUrl}/wp-json/soro/v1/verify`,
        publishEndpoint: `${baseUrl}/wp-json/soro/v1/publish`,
        version: SORO_CONNECTOR_VERSION,
        message: matched
          ? `Key verified! Soro requests with this key will authenticate and publish directly to ${baseUrl}.`
          : `That key does not match the active ${source === 'env' ? 'Secrets (SORO_API_KEY)' : 'Admin-saved'} key on the server.`,
      });
      return;
    }

    res.status(200).json({
      ok: true,
      configured: true,
      matched: true,
      source,
      verifyEndpoint: `${baseUrl}/wp-json/soro/v1/verify`,
      publishEndpoint: `${baseUrl}/wp-json/soro/v1/publish`,
      version: SORO_CONNECTOR_VERSION,
      message: `Soro connector (${SORO_CONNECTOR_VERSION}) is active via ${source === 'env' ? 'Environment Secrets' : 'Admin Config'} and ready for Soro webhooks.`,
    });
  });

  app.post('/api/admin/journal/sync', requireAdminAuth, async (_req: Request, res: Response) => {
    if (!isWordPressSyncEnabled()) {
      res.status(409).json({ ok: false, disabled: true, error: WORDPRESS_SYNC_DISABLED_MESSAGE });
      return;
    }
    try {
      const result = await syncWordPressJournalPosts();
      lastAutoSyncError = null;
      scheduleNextAutoSyncCycle(JOURNAL_AUTO_SYNC_INTERVAL_MS);
      res.status(200).json({ ok: true, ...result, nextSyncAt: nextScheduledSyncAt });
    } catch (err) {
      res.status(502).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to sync posts from WordPress.',
      });
    }
  });

  app.delete('/api/admin/journal/posts/:id', requireAdminAuth, async (req: Request, res: Response) => {
    const targetId = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    if (!targetId) {
      res.status(400).json({ ok: false, error: 'Article ID is required.' });
      return;
    }

    const store = readJournalStore();
    const nextPosts = store.posts.filter((p) => p.id !== targetId && p.slug !== targetId);
    if (nextPosts.length === store.posts.length) {
      res.status(404).json({ ok: false, error: 'Article not found.' });
      return;
    }

    writeJournalStore({ lastSyncedAt: store.lastSyncedAt, posts: nextPosts });
    if (isSqlConfigured()) {
      await deleteJournalPostDb(targetId).catch(() => {});
    }
    res.status(200).json({ ok: true, total: nextPosts.length });
  });

  // ============================================================================
  // SORO AUTO-PUBLISH CONNECTOR ENDPOINTS (100% compatible with Soro WordPress protocol)
  // ============================================================================
  const handleSoroVerify = (req: Request, res: Response) => {
    const baseUrl = getSafeAppBaseUrl(req);
    res.status(200).json({
      success: true,
      site_name: 'Atlas Global Tours',
      site_url: baseUrl,
      version: SORO_CONNECTOR_VERSION,
    });
  };

  const handleSoroPublish = (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const rawTitle = typeof body.title === 'string' ? decodeHtmlEntities(body.title).trim() : '';
    const rawContent = typeof body.content === 'string' ? body.content.trim() : '';

    if (!rawTitle || !rawContent) {
      res.status(400).json({
        success: false,
        error: 'Title and content are required',
      });
      return;
    }

    if (rawContent.length > 500_000) {
      res.status(413).json({
        success: false,
        error: 'Article content exceeds maximum allowed size.',
      });
      return;
    }

    const baseUrl = getSafeAppBaseUrl(req);
    const store = readJournalStore();
    const soroArticleId =
      typeof body.soro_article_id === 'string' ? body.soro_article_id.trim().slice(0, 120) : '';

    // Idempotency: if this exact soro_article_id was already published, return existing record
    if (soroArticleId) {
      const existingBySoroId = store.posts.find((p) => p.soroArticleId === soroArticleId);
      if (existingBySoroId) {
        res.status(200).json({
          success: true,
          post_id: existingBySoroId.id,
          post_url: `${baseUrl}/blog/${existingBySoroId.slug}`,
          edit_url: `${baseUrl}/admin`,
          duplicate: true,
        });
        return;
      }
    }

    const requestedSlug =
      typeof body.slug === 'string' && body.slug.trim()
        ? slugifyTitle(body.slug)
        : slugifyTitle(rawTitle);
    const baseSlug = requestedSlug || `dispatch-${Date.now()}`;

    let slug = baseSlug;
    let slugConflict = false;
    if (store.posts.some((p) => p.slug === slug)) {
      slugConflict = true;
      slug = `${baseSlug}-${Date.now().toString(36).slice(-4)}`;
    }

    const allowedStatuses = new Set(['draft', 'publish', 'published', 'pending', 'private']);
    const requestedStatus =
      typeof body.status === 'string' ? body.status.trim().toLowerCase() : 'publish';
    let normalizedStatus = allowedStatuses.has(requestedStatus)
      ? requestedStatus === 'publish'
        ? 'published'
        : requestedStatus
      : 'published';

    if (slugConflict) {
      normalizedStatus = 'draft';
    }

    const sanitizedHtml = sanitizeJournalHtml(rawContent);
    const rawExcerpt =
      typeof body.excerpt === 'string' && body.excerpt.trim()
        ? stripHtmlTags(body.excerpt)
        : typeof body.meta_description === 'string' && body.meta_description.trim()
        ? stripHtmlTags(body.meta_description)
        : stripHtmlTags(sanitizedHtml).slice(0, 220);

    const featuredUrlCandidate =
      body.featured_image_url ?? body.featured_image ?? body.image_url ?? body.cover_image;
    const coverImage = isSafeHttpUrl(featuredUrlCandidate) ? featuredUrlCandidate : null;

    const category =
      typeof body.category === 'string' && body.category.trim()
        ? decodeHtmlEntities(body.category).trim().slice(0, 60)
        : 'Travel Journal';

    const rawTags: string[] = [];
    if (Array.isArray(body.tags)) {
      for (const t of body.tags) {
        if (typeof t === 'string' && t.trim()) rawTags.push(t.trim());
      }
    } else if (typeof body.tags === 'string' && body.tags.trim()) {
      rawTags.push(...body.tags.split(',').map((s) => s.trim()).filter(Boolean));
    }
    if (category) rawTags.push(category);

    const focusKeyword =
      typeof body.focus_keyword === 'string' ? body.focus_keyword.trim().slice(0, 120) : undefined;
    const metaDescription =
      typeof body.meta_description === 'string'
        ? stripHtmlTags(body.meta_description).slice(0, 320)
        : rawExcerpt.slice(0, 320);

    const nowIso = new Date().toISOString();
    const postId = `soro-${crypto.randomBytes(6).toString('hex')}`;

    const newPost: JournalPost = {
      id: postId,
      slug,
      title: rawTitle.slice(0, 220),
      excerpt: rawExcerpt.slice(0, 320),
      body: sanitizedHtml,
      cover_image: coverImage,
      tags: inferJournalTags(rawTitle, rawExcerpt, rawTags),
      category,
      metaDescription,
      focusKeyword,
      soroArticleId: soroArticleId || undefined,
      status: normalizedStatus,
      published_at: nowIso,
      created_at: nowIso,
      updated_at: nowIso,
      source: 'soro',
      contentFormat: 'html',
      readingTimeMinutes: estimateReadingTimeMinutes(sanitizedHtml),
      authorName: 'Atlas Global Tours Editorial',
    };

    writeJournalStore({
      lastSyncedAt: store.lastSyncedAt || nowIso,
      posts: [newPost, ...store.posts],
    });

    const responseData: Record<string, unknown> = {
      success: true,
      post_id: postId,
      post_url: `${baseUrl}/blog/${slug}`,
      edit_url: `${baseUrl}/admin`,
      featured_image_id: coverImage ? postId : null,
    };
    if (slugConflict) {
      responseData.slug_conflict = true;
      responseData.saved_as_draft = true;
    }

    res.status(201).json(responseData);
  };

  const handleIndexNowStatus = (req: Request, res: Response) => {
    const baseUrl = getSafeAppBaseUrl(req);
    const existing = readIndexNowKey();
    if (!existing) {
      res.status(200).json({ success: true, configured: false });
      return;
    }
    res.status(200).json({
      success: true,
      configured: true,
      key: existing.key,
      key_location: `${baseUrl}/${existing.key}.txt`,
      host: new URL(baseUrl).host,
    });
  };

  const handleIndexNowSetup = (req: Request, res: Response) => {
    const baseUrl = getSafeAppBaseUrl(req);
    const key = crypto.randomBytes(16).toString('hex');
    writeIndexNowKey(key);
    res.status(200).json({
      success: true,
      key,
      key_location: `${baseUrl}/${key}.txt`,
      host: new URL(baseUrl).host,
    });
  };

  // Register official Soro WordPress REST namespace (/wp-json/soro/v1/*) + /api/soro/v1/* aliases
  app.get('/wp-json/soro/v1/verify', requireSoroAuth, handleSoroVerify);
  app.get('/api/soro/v1/verify', requireSoroAuth, handleSoroVerify);

  app.post('/wp-json/soro/v1/publish', requireSoroAuth, handleSoroPublish);
  app.post('/api/soro/v1/publish', requireSoroAuth, handleSoroPublish);

  app.get('/wp-json/soro/v1/indexnow-status', requireSoroAuth, handleIndexNowStatus);
  app.post('/wp-json/soro/v1/setup-indexnow', requireSoroAuth, handleIndexNowSetup);

  // Serve Soro IndexNow verification key file if configured (strict 32-char hex only)
  app.get('/:key.txt', (req: Request, res: Response, next: NextFunction) => {
    const requestedKey = typeof req.params.key === 'string' ? req.params.key : '';
    if (!/^[a-f0-9]{32}$/.test(requestedKey)) {
      next();
      return;
    }
    const existing = readIndexNowKey();
    if (!existing || existing.key !== requestedKey) {
      next();
      return;
    }
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.status(200).send(existing.key);
  });
}
