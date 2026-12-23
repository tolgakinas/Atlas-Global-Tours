import galleryAlts from '../data/galleryAlts.json';
import type { Tour } from '../data/toursData';

const ALTS = galleryAlts as Record<string, string>;

/** Adds the gallery descriptions the website's main download leaves out (src/data/tourDetails.ts). */
export function addImageAlts(alts: Record<string, string>): void {
  Object.assign(ALTS, alts);
}

/** Keep alt text short enough for screen readers and image search. */
const MAX_ALT = 125;

function countriesLabel(tour: Pick<Tour, 'countries'>): string {
  const list = (tour.countries || []).filter(Boolean);
  if (list.length === 0) return '';
  if (list.length === 1) return list[0];
  return `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`;
}

function clip(text: string): string {
  if (text.length <= MAX_ALT) return text;
  const cut = text.slice(0, MAX_ALT);
  return cut.slice(0, cut.lastIndexOf(' ')).replace(/[,:;–-]\s*$/, '').trim();
}

/** "<what the photo shows> – <tour>", or the description alone when both don't fit. */
function withTitle(described: string, title: string): string {
  const full = `${described} – ${title}`;
  return full.length <= MAX_ALT ? full : clip(described);
}

/**
 * Alt text for a tour's hero photo: what it shows and the tour, when the
 * photo has a description; otherwise the tour title.
 */
export function tourHeroAlt(tour: Pick<Tour, 'title' | 'hero_image'>): string {
  const described = tour.hero_image ? ALTS[tour.hero_image] : undefined;
  const title = tour.title.trim();
  return described ? withTitle(described, title) : title;
}

/**
 * Descriptive alt text for a tour gallery photo: what the photo shows (from
 * src/data/galleryAlts.json, built by scripts/generate-gallery-alts.mjs)
 * followed by the tour it belongs to. Photos without a description get a
 * tour- and country-based alt instead of a bare "photo 3".
 */
export function tourGalleryAlt(
  tour: Pick<Tour, 'title' | 'countries'>,
  imageUrl: string,
  index: number
): string {
  const described = ALTS[imageUrl];
  const title = tour.title.trim();
  if (described) return withTitle(described, title);
  const where = countriesLabel(tour);
  return clip(
    where
      ? `${where} small group tour photo ${index + 1} – ${title}`
      : `Small group tour photo ${index + 1} – ${title}`
  );
}
