/**
 * Fingerprint of a tour's own details, for the "Updated" date shown on tour pages,
 * tour cards and the HTML sitemap (src/data/tourContentDates.json).
 *
 * It covers what the tour is: title, copy, itinerary, inclusions, meeting point,
 * prices, group size, meals, the tour's own "good to know" guide and its travel advice. It leaves
 * out sections shared across tours or written about them (related tours,
 * journal links, comparison tables, meta descriptions, the Trip at a glance
 * summary), departure dates and photos, so a site-wide change does not move
 * every tour's date. sitemap.xml keeps the whole-page date from pageDates.json.
 */
import crypto from 'crypto';
import { DAY_TOUR_GUIDES } from '../src/data/dayTourGuides.ts';
import { tourTravelAdvice } from '../src/data/tourTravelAdvice.ts';
import { TOUR_CONTENT_DATES } from '../src/seo/pageDates.ts';

type TourLike = Record<string, any>;

const FIELDS = [
  'title',
  'summary',
  'description',
  'includes',
  'excludes',
  'meeting_point',
  'best_time',
  'days',
  'nights',
  'duration_hours',
  'price_cents',
  'original_price_cents',
  'deposit_cents',
  'currency',
  'min_pax',
  'max_pax',
  'difficulty',
  'activity_level',
  'travel_style',
  'meals_breakfasts',
  'meals_lunches',
  'meals_dinners',
  'countries',
] as const;

const norm = (v: unknown): unknown =>
  typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : Array.isArray(v) ? v.map(norm) : v ?? null;

export function tourContentFingerprint(tour: TourLike, guide?: unknown): string {
  const advice = tourTravelAdvice(tour.slug);
  const data = {
    ...Object.fromEntries(FIELDS.map((k) => [k, norm(tour[k])])),
    itinerary: (tour.daysList || []).map((d: TourLike) => [norm(d.day_number), norm(d.title), norm(d.body)]),
    guide: guide ?? null,
    ...(advice ? { advice } : {}),
  };
  return crypto.createHash('sha256').update(JSON.stringify(data)).digest('hex').slice(0, 16);
}

/** Fingerprint of a tour as it stands in the current source. */
export function currentTourFingerprint(tour: TourLike): string {
  return tourContentFingerprint(tour, DAY_TOUR_GUIDES[tour.slug]);
}

/** Slugs of tours whose details no longer match tourContentDates.json. */
export function staleTourSlugs(tours: TourLike[]): string[] {
  return tours.filter((t) => TOUR_CONTENT_DATES[t.slug]?.hash !== currentTourFingerprint(t)).map((t) => t.slug);
}
