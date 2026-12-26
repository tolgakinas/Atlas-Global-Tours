/**
 * The photo-led tour page: the route, signature experiences, and a photo and
 * place for each day. Tours listed here get that page; the others keep the
 * standard one. The day texts stay in toursData.ts.
 */
export type ExperienceIcon = 'samurai' | 'sushi' | 'mountain' | 'tea' | 'sumo';

export interface TourExperience {
  icon: ExperienceIcon;
  title: string;
  place: string;
  day: number;
  image: string;
  alt: string;
  text: string;
}

export interface TourStory {
  route: Array<{ place: string; nights: number }>;
  experiencesTitle: string;
  experiencesIntro: string;
  experiences: TourExperience[];
  /** By day number. */
  days: Record<number, { place: string; image: string; alt: string }>;
}

const P = '/images/japan/';

const TOUR_STORIES: Record<string, TourStory> = {
  'immersive-japan': {
    route: [
      { place: 'Tokyo', nights: 3 },
      { place: 'Hakone', nights: 1 },
      { place: 'Kyoto', nights: 3 },
      { place: 'Hiroshima', nights: 1 },
      { place: 'Osaka', nights: 1 },
    ],
    experiencesTitle: 'Five experiences to take home',
    experiencesIntro: 'All five are part of the tour, led by local instructors, chefs and hosts.',
    experiences: [
      {
        icon: 'samurai',
        title: 'Authentic samurai experience',
        place: 'Tokyo',
        day: 2,
        image: `${P}samurai-880.webp`,
        alt: 'Swordsman in black hakama drawing a katana in a Tokyo dojo',
        text: 'Dress in hakama, learn how a katana is held and drawn, and practice the basic movements with an instructor.',
      },
      {
        icon: 'sushi',
        title: 'Market visit & sushi making',
        place: 'Tokyo',
        day: 2,
        image: `${P}sushi-making-880.webp`,
        alt: 'Hands placing fresh nigiri sushi on a wooden board',
        text: 'Walk the market lanes with your guide, then season the rice, slice the fish and press your own nigiri for lunch.',
      },
      {
        icon: 'mountain',
        title: 'Mount Fuji views',
        place: 'Hakone',
        day: 4,
        image: `${P}lake-ashi-fuji-880.webp`,
        alt: 'Red torii gate on Lake Ashi with Mount Fuji behind the hills',
        text: 'Look for the mountain from the ropeway and Lake Ashi. It shows itself on clear days.',
      },
      {
        icon: 'tea',
        title: 'Japanese tea ceremony',
        place: 'Kyoto',
        day: 6,
        image: `${P}tea-ceremony-880.webp`,
        alt: 'Two women in kimono preparing tea with a bamboo whisk',
        text: 'Watch matcha being prepared step by step, then taste it with a seasonal sweet.',
      },
      {
        icon: 'sumo',
        title: 'Shibuya sumo show',
        place: 'Tokyo',
        day: 3,
        image: `${P}sumo-880.webp`,
        alt: 'Two sumo wrestlers crouched face to face before a bout',
        text: 'Rituals and live bouts, close to the ring. A drink and a photo are included.',
      },
    ],
    days: {
      1: { place: 'Tokyo', image: `${P}akihabara-880.webp`, alt: 'Bright billboards above a Tokyo street at dusk' },
      2: { place: 'Tokyo', image: `${P}sensoji-880.webp`, alt: 'Senso-ji temple gate and pagoda lit up at night' },
      3: { place: 'Tokyo', image: `${P}shibuya-crossing-880.webp`, alt: 'Shibuya Crossing seen from above' },
      4: { place: 'Hakone', image: `${P}lake-ashi-fuji-880.webp`, alt: 'Lake Ashi with a red torii gate and Mount Fuji' },
      5: { place: 'Kyoto', image: `${P}kyoto-lane-880.webp`, alt: 'Woman in a kimono with a parasol in a Kyoto lane' },
      6: { place: 'Kyoto', image: `${P}fushimi-inari-880.webp`, alt: 'Red torii gates at Fushimi Inari Shrine' },
      7: { place: 'Kyoto', image: `${P}bamboo-grove-880.webp`, alt: 'Path through the bamboo of Arashiyama' },
      8: { place: 'Hiroshima', image: `${P}hiroshima-dome-880.webp`, alt: 'Atomic Bomb Dome beside the river in Hiroshima' },
      9: { place: 'Miyajima & Osaka', image: `${P}miyajima.webp`, alt: 'Great torii gate of Itsukushima Shrine, Miyajima' },
      10: { place: 'Osaka', image: `${P}osaka.webp`, alt: 'Osaka Castle above cherry trees in bloom' },
    },
  },
};

export function tourStory(slug: string): TourStory | undefined {
  return TOUR_STORIES[slug];
}

/** Splits the "Meals:" and "Overnight:" lines off a day's text, to show them apart. */
export function splitDayBody(body: string): { paragraphs: string[]; meals?: string; stay?: string } {
  let meals: string | undefined;
  let stay: string | undefined;
  const paragraphs = body.split('\n\n').filter((line) => {
    const m = /^(Meals|Overnight):\s*(.+)$/.exec(line.trim());
    if (!m) return true;
    if (m[1] === 'Meals') meals = m[2];
    else stay = m[2];
    return false;
  });
  return { paragraphs, meals, stay };
}
