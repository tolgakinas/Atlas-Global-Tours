/**
 * Side-by-side tour tables on destination pages (/destinations/turkiye) and the
 * multi-day hub (/tours). Shared by the pages (src/components/TourCompareTable.tsx),
 * their prerendered HTML (server/staticSite.ts) and Markdown (server/pageMarkdown.ts).
 *
 * Length, price and group limit always come from the tour itself. Only the stops
 * and activities are written here; keep them in step with each tour's itinerary.
 */

/** One tour's row: what its itinerary visits, in the order travelers get there. */
export interface TourCompareDetail {
  slug: string;
  landmarks: string;
  lesserKnown: string;
  experiences: string;
}

export interface TourPick {
  slug: string;
  /** Link text: the tour's name, shortened if needed. */
  label: string;
  text: string;
}

export interface DestinationComparison {
  heading: string;
  intro: string;
  tours: TourCompareDetail[];
  /** Named suggestions, such as tours for first-time visitors. */
  picks: { heading: string; intro: string; items: TourPick[] };
  /** Longer guide to choosing between the tours. */
  guide?: { label: string; href: string };
}

export interface ComparableTour {
  slug: string;
  title: string;
  days: number;
  max_pax?: number;
  price_cents: number;
  currency: string;
  countries?: string[];
  tour_type?: string;
  is_published?: boolean;
}

export interface TourCompareRow {
  slug: string;
  title: string;
  /** Cell texts, in the order of the table's columns. */
  cells: string[];
}

export const DESTINATION_COMPARE_COLUMNS = [
  'Length',
  'Price from',
  'Group size',
  'Main sights',
  'Lesser-known stops',
  'Food and culture',
];

export const HUB_COMPARE_COLUMNS = ['Destination', 'Length', 'Price from', 'Group size'];

type PriceFormatter = (cents: number, currency: string) => string;

const groupLimit = (t: ComparableTour) => `Max ${t.max_pax || 10}`;

/** Rows for a destination's table. Unpublished or missing tours are skipped. */
export function destinationCompareRows(
  comparison: DestinationComparison,
  tours: ComparableTour[],
  price: PriceFormatter,
): TourCompareRow[] {
  return comparison.tours.flatMap((d) => {
    const t = tours.find((x) => x.slug === d.slug && x.is_published !== false);
    if (!t) return [];
    return [
      {
        slug: t.slug,
        title: t.title,
        cells: [`${t.days} days`, price(t.price_cents, t.currency), groupLimit(t), d.landmarks, d.lesserKnown, d.experiences],
      },
    ];
  });
}

/** The suggested tours that are published. */
export function publishedPicks(
  comparison: DestinationComparison,
  tours: Array<{ slug: string; is_published?: boolean }>,
): TourPick[] {
  return comparison.picks.items.filter((p) => tours.some((t) => t.slug === p.slug && t.is_published !== false));
}

/** Rows for the hub's table: every published multi-day tour, by destination and then length. */
export function hubCompareRows(tours: ComparableTour[], price: PriceFormatter): TourCompareRow[] {
  return tours
    .filter((t) => t.is_published !== false && t.tour_type !== 'day')
    .map((t) => ({ t, place: (t.countries || []).join(', ') }))
    .sort((a, b) => a.place.localeCompare(b.place, 'en') || a.t.days - b.t.days)
    .map(({ t, place }) => ({
      slug: t.slug,
      title: t.title,
      cells: [place, `${t.days} days`, price(t.price_cents, t.currency), groupLimit(t)],
    }));
}

export const TURKIYE_COMPARISON: DestinationComparison = {
  heading: 'Compare our Turkey tours',
  intro:
    'Every multi-day Turkey tour we run has a maximum of 10 travelers. This table shows how they differ in length, price, famous sights, lesser-known stops, and food and culture. Prices are per person, and some activities, such as balloon flights, are optional extras; each tour page lists what is included.',
  tours: [
    {
      slug: 'istanbul-short-break-tour',
      landmarks: 'Topkapı Palace, Blue Mosque, Grand Bazaar, Bosphorus, Dolmabahçe Palace, Galata Tower',
      lesserKnown: 'Balat and Karaköy neighborhoods',
      experiences: 'Public ferry on the Bosphorus with your guide',
    },
    {
      slug: '6-day-istanbul-adventure-culture-nature-sea',
      landmarks: 'Süleymaniye Mosque, Bosphorus, Princes’ Islands',
      lesserKnown: 'Works of the architect Sinan, Belgrad Forest',
      experiences: 'Turkish bath, Ottoman welcome dinner, cycling, sea kayaking and a forest hike',
    },
    {
      slug: 'shortbreak-eastern-turkiye',
      landmarks: 'Istanbul, Göbekli Tepe, Mount Nemrut',
      lesserKnown: 'Gaziantep, Karahan Tepe, Soğmatar, Şanlıurfa old town',
      experiences: 'Lunch with a Kurdish family, baklava in Gaziantep, Sıra Gecesi music evening',
    },
    {
      slug: 'immersive-aegean-turkiye-culinary-cultural-tour',
      landmarks: 'Istanbul, Gallipoli, Troy, Ephesus, Pamukkale',
      lesserKnown: 'Antalya old town and its Roman necropolis museum',
      experiences: 'Cooking class, meyhane evening, Ezine cheese tasting',
    },
    {
      slug: 'cappadocia-hiking-adventure',
      landmarks: 'Göreme, Red and Rose Valleys, Love Valley, Pigeon Valley',
      lesserKnown: 'Ihlara Valley, Ortahisar and its hidden valleys',
      experiences: 'Five days of guided valley hikes past cave churches and vineyards',
    },
    {
      slug: 'lycian-way-hike-in-turkey',
      landmarks: 'Lycian Way, Butterfly Valley, Kekova',
      lesserKnown: 'Faralya, Kabak, Alınca and Sidyma',
      experiences: 'Village-to-village hiking and a private boat trip with lunch on board',
    },
    {
      slug: 'hike-bike-kayak-in-kas-turkey',
      landmarks: 'Kaş, Kekova sunken city, Xanthos and Letoon',
      lesserKnown: 'Saklıkent Gorge, Apollonia and Aperlai',
      experiences: 'Sea kayaking, mountain biking, scuba diving, hiking and a boat trip',
    },
    {
      slug: 'immersive-western-turkiye-tour-gallipoli-dalyan-aphrodisias',
      landmarks: 'Istanbul, Gallipoli, Troy, Ephesus, Pamukkale, Cappadocia',
      lesserKnown: 'Antalya old town, Konya, Çatalhöyük, Derinkuyu underground city',
      experiences: 'Cooking class, meyhane evening, home-cooked meal in a family house',
    },
    {
      slug: 'western-turkiye-by-rail',
      landmarks: 'Istanbul, Cappadocia, Ephesus, Pamukkale, Troy, Gallipoli',
      lesserKnown: 'Ankara, Konya',
      experiences: 'High-speed and overnight trains, dinner with a local family, pottery, weaving and cooking',
    },
    {
      slug: 'immersive-western-turkiye',
      landmarks: 'Istanbul, Ephesus, Pamukkale, Cappadocia',
      lesserKnown: 'Bodrum, Aphrodisias',
      experiences: 'Premium trip: private Bosphorus yacht, balloon flight, hammam, wine tasting, whirling dervishes',
    },
    {
      slug: 'seven-churches-turkey',
      landmarks: 'Istanbul, Ephesus, Pamukkale',
      lesserKnown: 'İznik (Nicaea), Pergamon, Thyatira, Sardis, Philadelphia, Laodicea',
      experiences: 'Christian heritage: the Seven Churches of Revelation, Chora and the Ecumenical Patriarchate',
    },
    {
      slug: 'immersive-eastern-turkiye',
      landmarks: 'Istanbul, Göbekli Tepe, Mount Nemrut, Ani',
      lesserKnown: 'Gaziantep, Şanlıurfa, Mardin, Dara, Van, Kars',
      experiences: 'Family lunch in a village, Sıra Gecesi music evening, Kars cheese shop',
    },
    {
      slug: 'turkiye-by-rail',
      landmarks: 'Istanbul, Ankara, Sümela Monastery, Ani',
      lesserKnown: 'Divriği, Trabzon, Hamsiköy, Erzurum, Kars',
      experiences: 'High-speed, overnight and highland trains, Black Sea village stop',
    },
    {
      slug: 'immersive-eastern-western-turkey',
      landmarks: 'Istanbul, Gallipoli, Troy, Ephesus, Pamukkale, Cappadocia, Göbekli Tepe',
      lesserKnown: 'Antalya, Konya, Çatalhöyük, Gaziantep, Mount Nemrut, Karahan Tepe',
      experiences: 'Cooking class, two meals with local families, Sıra Gecesi music evening',
    },
    {
      slug: 'immersive-all-turkiye-culinary-cultural-tour',
      landmarks: 'Istanbul, Gallipoli, Troy, Ephesus, Pamukkale, Cappadocia, Göbekli Tepe, Ani',
      lesserKnown: 'Konya, Gaziantep, Mount Nemrut, Mardin, Van, Kars',
      experiences: 'Cooking class, two meals with local families, regional dishes from the Aegean to Kars',
    },
  ],
  picks: {
    heading: 'Best Turkey tours for first-time visitors',
    intro:
      'For a first trip of about 10 days, choose a route that joins Istanbul, Ephesus and Cappadocia. If you only have a few days, stay in Istanbul. We suggest starting with these three tours.',
    items: [
      {
        slug: 'immersive-western-turkiye-tour-gallipoli-dalyan-aphrodisias',
        label: 'Immersive Western Türkiye',
        text: 'The most complete first trip in 10 days: Istanbul, Gallipoli, Troy, Ephesus, Pamukkale, Konya and Cappadocia, with a cooking class and a family meal.',
      },
      {
        slug: 'western-turkiye-by-rail',
        label: 'Western Türkiye by Rail',
        text: 'The same main sights in 10 days, but with a high-speed train and an overnight train for part of the way, and more hands-on craft workshops.',
      },
      {
        slug: 'istanbul-short-break-tour',
        label: 'Istanbul Short Break',
        text: 'Three days in one city, for a short stay or before a cruise or a longer trip.',
      },
    ],
  },
  guide: {
    label: 'How to compare guided Turkey tours',
    href: '/blog/how-to-compare-guided-turkey-tours',
  },
};
