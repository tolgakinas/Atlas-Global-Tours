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
 * Pure module: no DOM, no Node APIs. Used by TOURS_DATA and mergeTourCatalogue,
 * so the website, the prerendered pages and the MCP tools all agree.
 */
import type { Tour } from '../data/toursData';
import { getTourFallbackImage } from './tourImageFallback';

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
  const liveGallery = gallery.filter((src) => !isUnavailableImage(src));
  const heroDead = !tour.hero_image || isUnavailableImage(tour.hero_image);
  if (!heroDead && liveGallery.length === gallery.length) return tour;
  return {
    ...tour,
    hero_image: heroDead ? liveGallery[0] || getTourFallbackImage(tour) : tour.hero_image,
    gallery: liveGallery,
  };
}
