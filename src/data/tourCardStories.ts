/**
 * The short version of a tour's story, for its card: the route with the nights
 * in each place, and the experiences travelers take part in. A tour listed
 * here gets the "route" card instead of the general facts; every other tour
 * keeps the standard card. Kept small: it is in the website's main download.
 * The tour page uses the same route, plus src/data/tourStories.ts.
 */
export type ExperienceIcon = 'samurai' | 'sushi' | 'mountain' | 'tea' | 'sumo';

export interface TourCardStory {
  /** The hero photo this entry was made for, and a lighter copy for the card. */
  hero: string;
  heroSmall: string;
  route: Array<{ place: string; nights: number }>;
  experiences: Array<{ icon: ExperienceIcon; label: string }>;
}

export const TOUR_CARD_STORIES: Record<string, TourCardStory> = {
  'immersive-japan': {
    hero: '/images/envato/japan-lake-ashi-fuji.webp',
    heroSmall: '/images/japan/lake-ashi-fuji-880.webp',
    route: [
      { place: 'Tokyo', nights: 3 },
      { place: 'Hakone', nights: 1 },
      { place: 'Kyoto', nights: 3 },
      { place: 'Hiroshima', nights: 1 },
      { place: 'Osaka', nights: 1 },
    ],
    experiences: [
      { icon: 'samurai', label: 'Samurai' },
      { icon: 'sushi', label: 'Sushi making' },
      { icon: 'mountain', label: 'Mount Fuji' },
      { icon: 'tea', label: 'Tea ceremony' },
      { icon: 'sumo', label: 'Sumo show' },
    ],
  },
};

export function tourCardStory(slug: string): TourCardStory | undefined {
  return TOUR_CARD_STORIES[slug];
}
