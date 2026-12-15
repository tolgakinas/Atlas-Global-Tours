import type { Tour } from '../data/toursData';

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
/** Local photos of specific places, checked before the region and country fallbacks. */
const PLACE_FALLBACKS: Array<{ match: RegExp; images: string[] }> = [
  { match: /göbeklitepe|gobeklitepe|urfa/, images: ['/journal/gobeklitepe-eastern-turkey-aerial.webp'] },
  { match: /railway|\brail\b/, images: ['/journal/guide-to-overnight-train-travel.webp'] },
  { match: /cappadocia/, images: ['/journal/why-small-group-turkey-tours-work-better.webp'] },
  { match: /eastern türkiye|black sea/, images: ['/journal/turkey-cultural-tours-for-adults.webp'] },
  { match: /bosphorus/, images: ['/images/tours/topkapi/palace-from-bosphorus.webp'] },
  {
    match: /istanbul/,
    images: [
      '/images/tours/istanbul/blue-mosque-domes.webp',
      '/images/tours/istanbul/basilica-cistern.webp',
      '/images/tours/istanbul/grand-bazaar.webp',
      '/countries/turkiye-europe.webp',
    ],
  },
  // No local photos of the Aegean or Lycian coast yet: use general Turkish
  // culture shots rather than an Istanbul landmark.
  {
    match: /aegean|ephesus|lycian|kaş|kekova|gallipoli|western türkiye/,
    images: ['/journal/turkiye-cultural-etiquette-guide.webp', '/journal/five-unforgettable-turkiye-cultural-experiences.webp'],
  },
  { match: /grand .*türkiye|all-türkiye/, images: ['/journal/signature-turkey-tours.webp', '/journal/best-time-to-visit-turkey.webp'] },
];

/** Same tour, same photo; different tours spread across a place's photos. */
function pick(images: string[], key: string): string {
  let h = 0;
  for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return images[h % images.length];
}

export function getTourFallbackImage(
  tour: Pick<Tour, 'countries' | 'region' | 'place'> & Partial<Pick<Tour, 'slug' | 'id'>>
): string {
  const regionLower = `${tour.region || ''} ${tour.place || ''}`.toLowerCase();
  const placeLower = (tour.place || '').toLowerCase();
  for (const rule of PLACE_FALLBACKS) {
    if (rule.match.test(placeLower)) return pick(rule.images, tour.slug || tour.id || placeLower);
  }
  if (regionLower.includes('cappadocia') || regionLower.includes('anatolia') || regionLower.includes('mesopotamia')) {
    return '/countries/turkiye-asia.webp';
  }
  for (const country of tour.countries || []) {
    const mapped = COUNTRY_FALLBACK_MAP[country.toLowerCase().trim()];
    if (mapped) return mapped;
  }
  return '/countries/turkiye-europe.webp';
}
