import galleryAlts from '../data/galleryAlts.json';
import type { Tour } from '../data/toursData';

const ALTS = galleryAlts as Record<string, string>;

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
  if (described) return clip(`${described} – ${title}`);
  const where = countriesLabel(tour);
  return clip(
    where
      ? `${where} small group tour photo ${index + 1} – ${title}`
      : `Small group tour photo ${index + 1} – ${title}`
  );
}
