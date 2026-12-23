/**
 * What the website's main download leaves out of the bundled data, so that a
 * page loads only the tour details and article texts it shows.
 *
 * The data files stay whole and are edited as before. At build time
 * clientDataPlugin (vite.config.ts) gives the browser light versions, and puts
 * the tour details in a separate file (src/data/tourDetails.ts loads it).
 */
import { RAW_TOURS_DATA, TOURS_DATA } from '../src/data/toursData.ts';
import { POSTS_DATA } from '../src/data/postsData.ts';
import type { TourDetailsData } from '../src/data/tourDetailsData.ts';
import galleryAlts from '../src/data/galleryAlts.json' with { type: 'json' };
import bokunTourPhotos from '../src/data/bokunTourPhotos.json' with { type: 'json' };
import stockTourPhotos from '../src/data/stockTourPhotos.json' with { type: 'json' };
import envatoTourPhotos from '../src/data/envatoTourPhotos.json' with { type: 'json' };
import { estimateReadingTimeMinutes } from '../src/utils/journalPosts.ts';

type PhotoSets = Record<string, { gallery: string[] }>;
const ALTS = galleryAlts as Record<string, string>;
const NO_DETAILS = { description: '', gallery: [], includes: [], excludes: [], daysList: [] };

const galleries = (sets: PhotoSets) => Object.fromEntries(Object.entries(sets).map(([slug, set]) => [slug, set.gallery]));
export const withoutGalleries = (sets: PhotoSets) =>
  Object.fromEntries(Object.entries(sets).map(([slug, set]) => [slug, { ...set, gallery: [] }]));

/** The tours as stored, with their final main photo and without their details. */
export function lightRawTours(): unknown[] {
  const heroById = new Map(TOURS_DATA.map((t) => [t.id, t.hero_image]));
  return RAW_TOURS_DATA.map((t) => ({ ...t, ...NO_DETAILS, hero_image: heroById.get(t.id) }));
}

/** Alt text of the tours' main photos, which every tour card shows. */
export function heroAlts(): Record<string, string> {
  const heroes = TOURS_DATA.map((t) => t.hero_image).filter((src) => ALTS[src]);
  return Object.fromEntries(heroes.map((src) => [src, ALTS[src]]));
}

export function tourDetailsData(): TourDetailsData {
  const shown = new Set(TOURS_DATA.flatMap((t) => t.gallery || []));
  return {
    tours: Object.fromEntries(
      TOURS_DATA.map((t) => [
        t.id,
        { description: t.description, gallery: t.gallery, includes: t.includes, excludes: t.excludes, daysList: t.daysList },
      ])
    ),
    photos: galleries({ ...stockTourPhotos, ...bokunTourPhotos } as PhotoSets),
    envatoPhotos: galleries(envatoTourPhotos as unknown as PhotoSets),
    alts: Object.fromEntries(Object.entries(ALTS).filter(([src]) => shown.has(src))),
  };
}

/** The bundled articles without their text, which the article page fetches (src/utils/journalData.ts). */
export function lightPosts(): unknown[] {
  return POSTS_DATA.map((p) => ({ ...p, body: '', readingTimeMinutes: estimateReadingTimeMinutes(p.body) }));
}

/** Replaces the array literal of `export const <name>: ...[] = [ ... ];` in a data file's source. */
export function replaceDataArray(source: string, name: string, data: unknown[]): string {
  const head = source.match(new RegExp(`^export const ${name}: [^=\\n]*= \\[$`, 'm'));
  const start = head ? head.index! + head[0].length - 1 : -1;
  const end = source.indexOf('\n];\n', start);
  if (start < 0 || end < 0) throw new Error(`[client-data] ${name} was not found; see server/clientData.ts`);
  return source.slice(0, start) + JSON.stringify(data) + source.slice(end + 2);
}
