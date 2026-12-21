/**
 * When each page's content last changed, for sitemap.xml <lastmod>, the HTML
 * sitemap and the "Updated" labels on tour pages and tour cards.
 *
 * Dates live in src/data/pageDates.json with a fingerprint of each page's
 * content. `npm run seo:dates` (scripts/update-page-dates.ts) moves a page's
 * date to today only when its fingerprint changes, so a rebuild or an
 * unrelated edit does not make every page look new.
 */
import PAGE_DATES_JSON from '../data/pageDates.json';
import TOUR_CONTENT_DATES_JSON from '../data/tourContentDates.json';

export interface PageDateEntry {
  /** YYYY-MM-DD */
  updated: string;
  /** Fingerprint of the page content when `updated` was set. */
  hash: string;
}

export const PAGE_DATES = PAGE_DATES_JSON as Record<string, PageDateEntry>;

/**
 * When each tour's own details (copy, itinerary, inclusions, prices) last changed,
 * keyed by slug. Site-wide sections do not move it; see server/tourContentDates.ts.
 */
export const TOUR_CONTENT_DATES = TOUR_CONTENT_DATES_JSON as Record<string, PageDateEntry>;

/** YYYY-MM-DD from an ISO date or timestamp, or null when it is not a date. */
export function isoDay(value: string | null | undefined): string | null {
  if (!value) return null;
  const day = value.slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : null;
}

/** The newest of the given dates (YYYY-MM-DD), or null. */
export function newestDay(values: Array<string | null | undefined>): string | null {
  const days = values.map(isoDay).filter((d): d is string => !!d).sort();
  return days.length ? days[days.length - 1] : null;
}

/** Last-updated day of a page: its recorded date, or a newer one passed in (for example a database edit). */
export function pageUpdatedDay(path: string, newer: Array<string | null | undefined> = []): string | null {
  return newestDay([PAGE_DATES[path]?.updated, ...newer]);
}

/**
 * Last-updated day shown for a tour: when its own details last changed, or a newer
 * admin edit. Falls back to the whole-page date for a tour not yet recorded.
 */
export function tourUpdatedDay(tour: { slug: string; updated_at?: string | null }): string | null {
  const own = TOUR_CONTENT_DATES[tour.slug]?.updated;
  return own ? newestDay([own, tour.updated_at]) : pageUpdatedDay(`/tours/${tour.slug}`, [tour.updated_at]);
}

/** Whole-page last-modified day of a tour page, for sitemap.xml <lastmod>. */
export function tourPageUpdatedDay(tour: { slug: string; updated_at?: string | null }): string | null {
  return pageUpdatedDay(`/tours/${tour.slug}`, [tour.updated_at, tourUpdatedDay(tour)]);
}

/** "December 14, 2026" (or "Dec 14, 2026" when short). */
export function formatDay(day: string | null | undefined, short = false): string {
  const iso = isoDay(day);
  if (!iso) return '';
  const date = new Date(`${iso}T00:00:00Z`);
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: short ? 'short' : 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });
}
