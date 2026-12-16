/**
 * Keeps tours from pointing at images that no longer load.
 *
 * The old WordPress install at oldsite.atlasglobaltours.com is gone (every
 * /wp-content/uploads/ file returns 404), but many tours still list photos
 * there. Until those files are restored and self-hosted with
 * `npm run images:self-host` (which rewrites the URLs to /images/wp/...),
 * a tour's hero falls back to a local destination photo and dead gallery
 * photos are left out, so pages show no broken images.
 *
 * The source data keeps the original URLs, so self-hosting needs no other
 * change here. If the old host comes back, remove it from the list below.
 *
 * Tours sold on Bókun use the photos of their Bókun product instead, self-hosted
 * under /images/tours/<slug>/ (src/data/bokunTourPhotos.json; their alt text is
 * in src/data/galleryAlts.json). They fill in for a dead or placeholder hero
 * and for a gallery with no photos left; photos staff saved for a tour win.
 * Tours with no Bókun product get the same treatment from
 * src/data/stockTourPhotos.json: Bókun photos of the same sights reused, plus
 * Pixabay photos (credited in IMAGE_CREDITS.md).
 *
 * Pure module: no DOM, no Node APIs. Used by TOURS_DATA and mergeTourCatalogue,
 * so the website, the prerendered pages and the MCP tools all agree.
 */
import type { Tour } from '../data/toursData';
import bokunTourPhotos from '../data/bokunTourPhotos.json';
import stockTourPhotos from '../data/stockTourPhotos.json';
import { getTourFallbackImage } from './tourImageFallback';

interface TourPhotoSet {
  hero: string;
  gallery: string[];
}

const TOUR_PHOTOS: Record<string, TourPhotoSet> = {
  ...(stockTourPhotos as Record<string, TourPhotoSet>),
  ...(bokunTourPhotos as Record<string, TourPhotoSet>),
};

/** Generic destination photos used when a tour has none of its own. */
function isPlaceholderImage(url: string): boolean {
  return /^\/(countries|journal)\//.test(url);
}

const UNAVAILABLE_IMAGE_HOSTS = new Set(['oldsite.atlasglobaltours.com']);

export function isUnavailableImage(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    return UNAVAILABLE_IMAGE_HOSTS.has(new URL(url).hostname.toLowerCase());
  } catch {
    return false;
  }
}

export function withAvailableImages<T extends Tour>(tour: T): T {
  const gallery = Array.isArray(tour.gallery) ? tour.gallery : [];
  let liveGallery = gallery.filter((src) => !isUnavailableImage(src));
  const heroDead = !tour.hero_image || isUnavailableImage(tour.hero_image);
  const bokun = TOUR_PHOTOS[tour.slug];

  if (bokun) {
    const useBokunGallery = liveGallery.length === 0;
    const useBokunHero = heroDead || isPlaceholderImage(tour.hero_image);
    if (useBokunGallery) liveGallery = bokun.gallery;
    if (useBokunGallery || useBokunHero) {
      return {
        ...tour,
        hero_image: useBokunHero ? bokun.hero : tour.hero_image,
        gallery: liveGallery,
      };
    }
  }

  if (!heroDead && liveGallery.length === gallery.length) return tour;
  return {
    ...tour,
    hero_image: heroDead ? liveGallery[0] || getTourFallbackImage(tour) : tour.hero_image,
    gallery: liveGallery,
  };
}
