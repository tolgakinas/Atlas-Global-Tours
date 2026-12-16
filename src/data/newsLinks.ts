/**
 * Internal links for a /news read: the destination pages it is about, and
 * the tours that visit the places it names. The daily fetcher records which
 * destinations and places a read mentions (src/data/newsDestinations.json);
 * this turns them into links against the live tour list.
 */
import { destinationCountriesWithTours } from '../seo/routeMeta.ts';
import type { Tour } from './toursData.ts';
import type { NewsItem } from './news.ts';

export interface NewsLink {
  kind: 'destination' | 'tour';
  label: string;
  path: string;
}

const MAX_TOURS = 2;

/** Lowercase, accents removed, punctuation to spaces: "Göbekli Tepe" ~ "Göbeklitepe" via the compact form. */
function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ı/g, 'i')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function mentions(haystack: string, place: string): boolean {
  const p = fold(place);
  if (!p) return false;
  const words = ` ${haystack} `;
  // Whole words, or (for longer names) the same letters without spaces: "Göbekli Tepe" ~ "Göbeklitepe".
  return words.includes(` ${p} `) || (p.length >= 8 && words.replace(/ /g, '').includes(p.replace(/ /g, '')));
}

export function newsLinks(item: Pick<NewsItem, 'destinations' | 'places'>, tours: Tour[]): NewsLink[] {
  const live = tours.filter((t) => t.is_published !== false);
  const countries = destinationCountriesWithTours(live);
  const links: NewsLink[] = [];

  for (const id of item.destinations ?? []) {
    const country = countries.find((c) => c.id === id);
    if (!country) continue;
    const hasTours = live.some((t) => t.countries.some((c) => fold(c) === fold(country.name)) || fold(t.place ?? '').startsWith(fold(country.name)));
    links.push({
      kind: 'destination',
      label: hasTours ? `${country.name} tours` : `${country.name}: tours coming soon`,
      path: `/destinations/${country.id}`,
    });
  }

  const places = item.places ?? [];
  if (places.length) {
    const scored = live
      .map((t) => {
        const text = fold(`${t.title} ${t.place ?? ''} ${t.region ?? ''}`);
        const hits = places.filter((p) => mentions(text, p)).length;
        return { t, hits };
      })
      .filter((x) => x.hits > 0)
      .sort(
        (a, b) =>
          b.hits - a.hits ||
          Number(b.t.tour_type !== 'day') - Number(a.t.tour_type !== 'day') ||
          Number(b.t.is_featured) - Number(a.t.is_featured) ||
          a.t.title.localeCompare(b.t.title)
      );
    for (const { t } of scored.slice(0, MAX_TOURS)) links.push({ kind: 'tour', label: t.title, path: `/tours/${t.slug}` });
  }
  return links;
}
