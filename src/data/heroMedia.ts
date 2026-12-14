/**
 * Homepage hero media. Shared by the app (HeroVideo, site content defaults)
 * and the build (server/staticSite.ts preloads the poster on the homepage).
 */
export const HERO_POSTER_URL =
  'https://images.unsplash.com/photo-1541432901042-2d8bd64b4a9b?auto=format&fit=crop&w=1600&q=80';

const HERO_WIDTHS = [640, 960, 1280, 1600, 2000];
export const HERO_SIZES = '100vw';

/** A srcset for Unsplash images (which resize on request); undefined for other hosts. */
export function heroSrcSet(url: string): string | undefined {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return undefined;
  }
  if (parsed.hostname !== 'images.unsplash.com') return undefined;
  return HERO_WIDTHS.map((w) => {
    parsed.searchParams.set('w', String(w));
    return `${parsed.toString()} ${w}w`;
  }).join(', ');
}
