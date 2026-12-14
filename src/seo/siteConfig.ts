/**
 * Single source of truth for the public site identity used in canonical URLs,
 * sitemaps, Open Graph tags and structured data.
 *
 * The canonical host is the bare domain (no `www.`) because that is the host
 * Google has indexed for atlasglobaltours.com. The server 301-redirects
 * `www.` traffic here. Override with SITE_URL / VITE_SITE_URL for staging.
 */
const envOrigin =
  (typeof process !== 'undefined' && process.env && process.env.SITE_URL) ||
  (typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_SITE_URL) ||
  '';

export const SITE_ORIGIN = (envOrigin || 'https://atlasglobaltours.com').replace(/\/+$/, '');
export const SITE_NAME = 'Atlas Global Tours';
export const TWITTER_HANDLE = '@atlasglobaltours';
export const DEFAULT_OG_IMAGE =
  'https://images.unsplash.com/photo-1541432901042-2d8bd64b4a9b?auto=format&fit=crop&w=1200&q=80';
/**
 * Default link-preview image (og:image / twitter:image): the Atlas logo on a
 * white 1200x630 card. Tour and blog post pages use their own photo instead
 * (RouteMeta.shareImage); every other page shows this brand card.
 */
export const SHARE_IMAGE_PATH = '/og-image.png';
export const SHARE_IMAGE_WIDTH = 1200;
export const SHARE_IMAGE_HEIGHT = 630;
export const SHARE_IMAGE_ALT = 'Atlas Global Tours logo';
export const CONTACT_PHONE = '+1-505-581-6707';
export const CONTACT_EMAIL = 'bookings@atlasglobaltours.com';
export const POSTAL_ADDRESS = {
  streetAddress: '1209 Mountain Road Pl NE Ste N',
  addressLocality: 'Albuquerque',
  addressRegion: 'NM',
  postalCode: '87110',
  addressCountry: 'US',
};
export const SOCIAL_PROFILES = [
  'https://facebook.com/atlasglobaltours',
  'https://instagram.com/atlasglobaltours',
  'https://www.tiktok.com/@atlasglobaltours',
  'https://www.linkedin.com/company/atlas-global-tours',
  'https://www.pinterest.com/atlasglobaltours',
  'https://x.com/atlasglobaltours',
  'https://youtube.com/@atlasglobaltours',
  'https://www.trustpilot.com/review/atlasglobaltours.com',
  'https://www.tripadvisor.com/Attraction_Review-g293974-d33351920-Reviews-Atlas_Global_Tours-Istanbul.html',
];

export function absoluteUrl(pathOrUrl: string): string {
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  const path = pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`;
  return `${SITE_ORIGIN}${path === '/' ? '/' : path}`;
}
