import { Tour } from '../data/toursData';

const COUNTRY_FALLBACK_MAP: Record<string, string> = {
  'türkiye': '/countries/turkiye-europe.webp',
  'turkiye': '/countries/turkiye-europe.webp',
  'turkey': '/countries/turkiye-europe.webp',
  'egypt': '/countries/egypt.webp',
  'jordan': '/countries/jordan.webp',
  'morocco': '/countries/morocco.webp',
  'tunisia': '/countries/tunisia.webp',
  'kenya': '/countries/kenya.webp',
  'vietnam': '/countries/vietnam.webp',
  'sri lanka': '/countries/sri-lanka.webp',
  'oman': '/countries/oman.webp',
  'united arab emirates': '/countries/uae.webp',
  'uae': '/countries/uae.webp',
  'hungary': '/countries/hungary.webp',
  'romania': '/countries/romania.webp',
  'serbia': '/countries/serbia.webp',
  'bosnia': '/countries/bosnia.webp',
  'bosnia and herzegovina': '/countries/bosnia.webp',
  'montenegro': '/countries/montenegro.webp',
  'croatia': '/countries/croatia.webp',
  'georgia': '/countries/georgia.webp',
  'armenia': '/countries/armenia.webp',
  'azerbaijan': '/countries/azerbaijan.webp',
  'azarbaijan': '/countries/azerbaijan.webp',
};

/**
 * Returns a guaranteed local landmark photograph matching the tour's destination
 * in case a remote image fails to load.
 */
export function getTourFallbackImage(tour: Pick<Tour, 'countries' | 'region' | 'place'>): string {
  const regionLower = `${tour.region || ''} ${tour.place || ''}`.toLowerCase();
  if (regionLower.includes('cappadocia') || regionLower.includes('anatolia') || regionLower.includes('mesopotamia')) {
    return '/countries/turkiye-asia.webp';
  }
  for (const country of tour.countries || []) {
    const mapped = COUNTRY_FALLBACK_MAP[country.toLowerCase().trim()];
    if (mapped) return mapped;
  }
  return '/countries/turkiye-europe.webp';
}
