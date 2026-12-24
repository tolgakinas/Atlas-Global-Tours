/**
 * Travel reads for /news, pulled daily from the publishers' RSS/Atom feeds (or
 * latest-articles page) by scripts/fetch-news.mjs
 * (.github/workflows/news-refresh.yml). Only the headline, short summary, date,
 * link and the address of the article's own share image are stored; every read
 * links back to the original article.
 */
import NEWS_JSON from './news.json';
import SOURCES_JSON from './newsSources.json';
import BRIEFS_JSON from './newsBriefs.json';

export interface NewsSource {
  id: string;
  name: string;
  homepage: string;
  /** Feed URL, or the latest-articles page when format is 'promo-listing' or 'section-listing'. */
  feed: string;
  format?: 'promo-listing' | 'section-listing' | 'google-news';
  /** Pattern of article paths on a 'section-listing' page. */
  articlePath?: string;
  /** Show headline, date and link only: the publisher's site turns automated readers away. */
  headlinesOnly?: boolean;
  /** Leave out stories where tour companies promote their own trips. */
  skipTourCompanies?: boolean;
  /** Several feeds read as one source (Google News searches in more than one edition). */
  feeds?: string[];
  /** Reads older than this many days are dropped (default: a year). */
  maxAgeDays?: number;
  /** Only reads about these destinations are kept. */
  destinations?: string[];
  /** Publisher hosts whose stories are left out. */
  excludePublishers?: string[];
  /** Feed categories whose posts are left out (e.g. coupon and shopping posts). */
  excludeCategories?: string[];
  timeZone?: string;
}

export interface NewsItem {
  id: string;
  sourceId: string;
  title: string;
  url: string;
  summary: string;
  author?: string;
  /** The article's own publisher, for reads found through an aggregator (Google News). */
  publisher?: string;
  publisherUrl?: string;
  /** The aggregator's id for the read, so it is not looked up again. */
  via?: string;
  /** When the publisher published it (ISO). */
  publishedAt: string | null;
  /** The article's cover/share image on the publisher's server. */
  image?: string;
  imageAlt?: string;
  /** When it was first pulled onto this site (ISO). */
  loadedAt: string;
  /** When its headline or summary last changed upstream (ISO). */
  updatedAt?: string;
  keywords: string[];
  /** Ids of the site's destinations the read is about (src/data/newsDestinations.json). */
  destinations?: string[];
  /** Cities and sights from those destinations that the read names. */
  places?: string[];
}

/**
 * A Türkiye travel brief written by our team (src/data/newsBriefs.json): our
 * own headline and short summary of a news story, crediting and linking the
 * original. Images are only the site's own or licensed photos, never the
 * publisher's. The daily fetcher does not touch this file.
 */
export interface NewsBrief {
  id: string;
  /** Our headline. */
  title: string;
  /** Our own summary (about 40-60 words), not the publisher's text. */
  summary: string;
  /** The original article's headline. */
  sourceTitle: string;
  publisher: string;
  publisherUrl: string;
  /** The original article. */
  url: string;
  publishedAt: string;
  /** When the brief was added to the site (ISO). */
  addedAt: string;
  /** A site-hosted photo (path under public/). */
  image: string;
  imageAlt: string;
  keywords: string[];
  destinations: string[];
  places: string[];
}

interface NewsData {
  updatedAt: string;
  items: NewsItem[];
}

const NEWS = NEWS_JSON as NewsData;

export const NEWS_SOURCES = SOURCES_JSON as NewsSource[];
export const NEWS_BRIEFS: NewsBrief[] = [...(BRIEFS_JSON as { items: NewsBrief[] }).items].sort((a, b) =>
  b.publishedAt.localeCompare(a.publishedAt)
);
const BRIEF_URLS = new Set(NEWS_BRIEFS.map((b) => b.url));
/** Feed reads, minus any story we already cover with our own brief. */
export const NEWS_ITEMS: NewsItem[] = NEWS.items.filter((item) => !BRIEF_URLS.has(item.url));
/** When the list of reads last changed. */
export const NEWS_UPDATED_AT: string = NEWS.updatedAt;

export function newsSource(id: string): NewsSource | undefined {
  return NEWS_SOURCES.find((s) => s.id === id);
}

/** Who to credit for a read: its own publisher, else the source it came from. */
export function newsCredit(item: NewsItem): { name: string; homepage?: string } {
  if (item.publisher) return { name: item.publisher, homepage: item.publisherUrl };
  const source = newsSource(item.sourceId);
  return { name: source?.name ?? 'Source', homepage: source?.homepage };
}

/** Keywords with how many reads carry each, most common first. */
export function newsKeywordCounts(items: NewsItem[] = NEWS_ITEMS): Array<{ keyword: string; count: number }> {
  const counts = new Map<string, number>();
  for (const item of items) for (const k of item.keywords) counts.set(k, (counts.get(k) ?? 0) + 1);
  return [...counts.entries()]
    .map(([keyword, count]) => ({ keyword, count }))
    .sort((a, b) => b.count - a.count || a.keyword.localeCompare(b.keyword));
}

/** "Dec 14, 2026" in UTC, or '' for a missing date. */
export function newsDate(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });
}
