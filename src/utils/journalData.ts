/**
 * Journal data for the client.
 *
 * The Express server answers /api/journal/*. The live site is a static
 * deployment with no API, so the build also writes the same responses to
 * /journal-data/ (see vite.config.ts). Each call tries the API first and falls
 * back to the static file, so the Journal works on both.
 */

const STATIC_BASE = '/journal-data';

async function fetchJson<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    // A static host answers unknown paths with the HTML 404 page.
    if (!(res.headers.get('content-type') || '').includes('json')) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

async function fetchJournal<T>(apiPath: string, staticPath: string): Promise<T | null> {
  return (await fetchJson<T>(apiPath)) ?? (await fetchJson<T>(staticPath));
}

/** The article the visitor landed on, fetched before the first render (main.tsx). */
let landingPost: { slug: string; data: unknown } | null = null;

/**
 * Fetches the landing article so the app's first render already has it. Asks
 * the API and the static file together, and prefers the API (it has admin edits).
 */
export async function preloadJournalPost(slug: string): Promise<void> {
  const safe = encodeURIComponent(slug);
  const file = fetchJson<unknown>(`${STATIC_BASE}/posts/${safe}.json`);
  const data = (await fetchJson<unknown>(`/api/journal/posts/${safe}`)) ?? (await file);
  if (data) landingPost = { slug, data };
}

/** The preloaded landing article, if `slug` is the page the visitor landed on. */
export function preloadedJournalPost<T>(slug: string): T | null {
  return landingPost?.slug === slug ? (landingPost.data as T) : null;
}

/** The published post list: `{ posts, tagCounts, ... }`. */
export function fetchJournalPosts<T>(): Promise<T | null> {
  return fetchJournal<T>('/api/journal/posts', `${STATIC_BASE}/posts.json`);
}

/** One article and its related posts: `{ post, related }`. */
export function fetchJournalPost<T>(slug: string): Promise<T | null> {
  const safe = encodeURIComponent(slug);
  return fetchJournal<T>(`/api/journal/posts/${safe}`, `${STATIC_BASE}/posts/${safe}.json`);
}

/** Journal posts to link from each tour page, keyed by tour slug (written at build time). */
export function fetchTourJournalLinks<T>(): Promise<T | null> {
  return fetchJson<T>(`${STATIC_BASE}/tour-posts.json`);
}
