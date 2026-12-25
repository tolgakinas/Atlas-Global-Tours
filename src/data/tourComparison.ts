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

export interface ComparisonSection {
  heading: string;
  intro: string;
  items: Array<{ name: string; text: string }>;
  /** Related page, linked under the list. */
  link?: { label: string; href: string };
}

export interface DestinationComparison {
  heading: string;
  intro: string;
  tours: TourCompareDetail[];
  /** Named suggestions, such as tours for first-time visitors. */
  picks?: { heading: string; intro: string; items: TourPick[] };
  /** Further sections, such as an itinerary outline or a checklist of what a tour should include. */
  sections?: ComparisonSection[];
  /** Longer guide to choosing between the tours. */
  guide?: { label: string; href: string };
}

export interface ComparableTour {
  slug: string;
  title: string;
  days: number;
  duration_hours?: number | null;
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

const length = (t: ComparableTour) =>
  t.tour_type === 'day' && t.duration_hours ? `${t.duration_hours} hours` : `${t.days} days`;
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
        cells: [length(t), price(t.price_cents, t.currency), groupLimit(t), d.landmarks, d.lesserKnown, d.experiences],
      },
    ];
  });
}

/** The suggested tours that are published. */
export function publishedPicks(
  comparison: DestinationComparison,
  tours: Array<{ slug: string; is_published?: boolean }>,
): TourPick[] {
  return (comparison.picks?.items || []).filter((p) => tours.some((t) => t.slug === p.slug && t.is_published !== false));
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

export const EGYPT_COMPARISON: DestinationComparison = {
  heading: 'Compare our Egypt tours',
  intro:
    'Each of these Egypt tours has a maximum of 10 travelers and is led by local guides. The table shows how they differ in length, price, main sights, quieter stops, and food and culture. Prices are per person; each tour page lists what is included.',
  tours: [
    {
      slug: 'immersive-egypt',
      landmarks: 'Pyramids of Giza, Sphinx, Grand Egyptian Museum, Abu Simbel, Karnak, Valley of the Kings, Hatshepsut’s temple',
      lesserKnown: 'Historic Cairo, Philae, Kom Ombo and Edfu temples, the Colossi of Memnon, Red Sea reefs near Hurghada',
      experiences: 'Cooking class and meal with a Cairo family, four nights on a dahabia on the Nile, snorkeling trip',
    },
    {
      slug: 'immersive-egypt-jordan',
      landmarks: 'Everything on the 9-day Egypt route, plus Petra, Wadi Rum and the Dead Sea',
      lesserKnown: 'Philae, Kom Ombo and Edfu in Egypt; Jerash, Ajloun and Shobak castles in Jordan',
      experiences: 'Cooking classes in Cairo and Amman, street food in Amman, dinner and a night in a desert camp',
    },
    {
      slug: 'cairo-old-town-walking-tour-with-local-guide',
      landmarks: 'Pyramids of Giza, Sphinx',
      lesserKnown: 'Valley Temple of Khafre',
      experiences: 'Private half-day visit with a local guide and no compulsory shopping stops',
    },
  ],
  picks: {
    heading: 'Best Egypt tours for first-time visitors',
    intro:
      'For a first trip, look for a route that joins Cairo, a Nile cruise and Luxor. Choose between our three tours by the time you have.',
    items: [
      {
        slug: 'immersive-egypt',
        label: 'Immersive Egypt',
        text: 'Our main suggestion for a first visit: Cairo, Aswan, Abu Simbel, a Nile cruise, Luxor and the Red Sea in 9 days.',
      },
      {
        slug: 'immersive-egypt-jordan',
        label: 'Immersive Egypt & Jordan',
        text: 'The same Egypt route followed by Petra, Wadi Rum and the Dead Sea, for travelers who have 15 days.',
      },
      {
        slug: 'cairo-old-town-walking-tour-with-local-guide',
        label: 'Giza Pyramids & Sphinx Half-Day',
        text: 'Four hours at the pyramids with a local guide, if you only have a short stay in Cairo.',
      },
    ],
  },
  sections: [
    {
      heading: 'A 9-day small group Egypt itinerary with local guides',
      intro:
        'This is the outline of our Immersive Egypt Tour. The price includes a licensed tour guide and the flights from Cairo to Aswan and from Hurghada back to Cairo. The group has no more than 10 travelers.',
      items: [
        { name: 'Day 1, Cairo', text: 'Airport pickup, welcome meeting, a short orientation walk and a welcome dinner.' },
        { name: 'Day 2, Giza', text: 'The pyramids, the Sphinx and the Grand Egyptian Museum, then a cooking class and meal with a local family.' },
        { name: 'Day 3, Aswan', text: 'Morning flight from Cairo, check-in on the Nile boat and a visit to Philae Temple.' },
        { name: 'Day 4, Abu Simbel', text: 'A 4:30 am start for the temples of Ramses II and Nefertari, back on the boat at about 2 pm.' },
        { name: 'Day 5, the Nile', text: 'Sailing between the temples of Kom Ombo and Edfu.' },
        { name: 'Day 6, Luxor', text: 'The temple complex of Karnak.' },
        { name: 'Day 7, Luxor to Hurghada', text: 'The Valley of the Kings, Hatshepsut’s temple and the Colossi of Memnon, then a 4-hour drive to the Red Sea. A sunrise balloon flight is an optional extra.' },
        { name: 'Day 8, Hurghada', text: 'A full-day boat trip with snorkeling.' },
        { name: 'Day 9, Cairo', text: 'Morning flight back to Cairo airport, where the tour ends.' },
      ],
    },
    {
      heading: 'What should a well-organized Egypt tour include?',
      intro: 'Use this list to check any Egypt tour, including ours, before you book.',
      items: [
        { name: 'A licensed guide', text: 'With the group at every site, not only an audio guide or a different host at each stop.' },
        { name: 'A stated maximum group size', text: 'A number, not just the words “small group”. Ours is 10.' },
        { name: 'Entrance fees', text: 'For every site in the itinerary, with any extra tickets named in advance.' },
        { name: 'Transport between cities', text: 'Clear details of which flights, drives and boat nights are in the price.' },
        { name: 'A named type of boat', text: 'A large cruise ship and a small dahabia are very different ways to travel the Nile.' },
        { name: 'Time with local people', text: 'A named activity on a named day, such as cooking and eating with a family.' },
        { name: 'A list of what is not included', text: 'Usually international flights, visa, travel insurance and tips.' },
      ],
    },
  ],
  guide: {
    label: 'How to compare guided Egypt tours',
    href: '/blog/how-to-compare-guided-egypt-tours',
  },
};

export const MOROCCO_COMPARISON: DestinationComparison = {
  heading: 'Our Morocco tour at a glance',
  intro:
    'We run one Morocco tour, with a maximum of 10 travelers and an officially licensed local guide. It is long enough to join the famous cities with mountain and valley stops that are hard to fit into a shorter trip. The price is per person.',
  tours: [
    {
      slug: 'immersive-morocco',
      landmarks: 'Hassan II Mosque, Chefchaouen, Fes medina, Sahara dunes at Merzouga, Ait Benhaddou, Marrakech',
      lesserKnown: 'Rabat’s Kasbah of the Udayas, Midelt, the palm groves of Tinghir, Dades Valley villages',
      experiences: 'Family lunch in Rabat, cooking class in Fes, dinner with Amazigh hosts, night in a desert camp, Marrakech food tour',
    },
  ],
  sections: [
    {
      heading: 'Well-known sights and less-traveled stops',
      intro: 'The route alternates between places you have probably heard of and quieter ones that get fewer visitors.',
      items: [
        { name: 'Fes, then Midelt', text: 'After two days in the busy medina of Fes, you cross the cedar forests of the Middle Atlas to Midelt, a small mountain town, for a farm-to-table dinner with Amazigh hosts.' },
        { name: 'Merzouga, then Tinghir', text: 'After a night in the Sahara dunes, you walk through the palm groves and mud-brick villages of Tinghir, below the walls of Todra Gorge.' },
        { name: 'Ait Benhaddou and the Dades Valley', text: 'Before the famous earthen village, you spend a day among the rose-growing villages, women’s cooperatives and red cliffs of the Dades Valley.' },
        { name: 'Casablanca and Rabat', text: 'Between the Hassan II Mosque and the Rif Mountains, the route stops in the capital for the Kasbah of the Udayas, the Hassan Tower and lunch with a local family.' },
      ],
    },
    {
      heading: 'A 12-day Morocco itinerary with a local guide',
      intro: 'This is the outline of our Immersive Morocco Tour. It starts in Casablanca and ends in Marrakech, so you do not have to travel back across the country.',
      items: [
        { name: 'Day 1, Casablanca', text: 'Welcome meeting at 1 pm, the Hassan II Mosque and a seafood dinner by the Atlantic.' },
        { name: 'Day 2, Rabat', text: 'The Kasbah of the Udayas and the Hassan Tower, then lunch and mint tea with a local family.' },
        { name: 'Day 3, Chefchaouen', text: 'The blue-washed town in the Rif Mountains, with sunset from the Spanish Mosque hill.' },
        { name: 'Days 4 and 5, Fes', text: 'Guided walks in the UNESCO-listed medina, the tanneries, a pottery and mosaic workshop, a cooking class in a riad and an evening of Andalusian music.' },
        { name: 'Day 6, Midelt', text: 'Cedar forests, wild Barbary macaques and dinner with Amazigh hosts.' },
        { name: 'Day 7, Merzouga', text: 'A sunset camel ride to a camp in the Sahara, with dinner, Gnawa drums and storytelling.' },
        { name: 'Day 8, Todra Gorge', text: 'A guided oasis walk at Tinghir, canyon walls up to 300 meters high and lunch with an Amazigh family.' },
        { name: 'Day 9, Dades Valley', text: 'Kasbahs, a short hike through the “Monkey Fingers” rocks and tea at a nomadic settlement.' },
        { name: 'Day 10, Ait Benhaddou', text: 'The UNESCO-listed earthen village on the old caravan road.' },
        { name: 'Day 11, Marrakech', text: 'Bahia Palace, the Majorelle Garden, the souks and an evening food tour through Jemaa el-Fnaa.' },
        { name: 'Day 12', text: 'Departure from Marrakech.' },
      ],
    },
  ],
  guide: {
    label: 'Egypt, Morocco and Tunisia compared',
    href: '/north-africa-tours',
  },
};

export const JORDAN_COMPARISON: DestinationComparison = {
  heading: 'Compare our Jordan tours',
  intro:
    'We run two tours that visit Jordan, both with a maximum of 10 travelers. They follow the same route in Jordan; the longer one begins with our Egypt route. Prices are per person.',
  tours: [
    {
      slug: 'immersive-jordan',
      landmarks: 'Petra, Wadi Rum, the Dead Sea, Jerash',
      lesserKnown: 'Ajloun and Shobak castles, desert rock carvings in Wadi Rum',
      experiences: 'Street food in Amman, Jordanian cooking class, dinner and a night in a desert camp',
    },
    {
      slug: 'immersive-egypt-jordan',
      landmarks: 'The same main sights in Jordan, plus the pyramids of Giza, Abu Simbel and the Valley of the Kings',
      lesserKnown: 'Ajloun and Shobak castles in Jordan; Philae, Kom Ombo and Edfu in Egypt',
      experiences: 'Cooking classes in Cairo and Amman, four nights on a dahabia on the Nile, a night in a desert camp',
    },
  ],
  picks: {
    heading: 'Which Jordan tour should you choose?',
    intro: 'The choice depends mostly on how much time you have.',
    items: [
      {
        slug: 'immersive-jordan',
        label: 'Immersive Jordan',
        text: 'For travelers with about a week. The main sights in Jordan in 7 days, with a free day in Amman, starting and ending in Amman.',
      },
      {
        slug: 'immersive-egypt-jordan',
        label: 'Immersive Egypt & Jordan',
        text: 'For travelers with 15 days who want the pyramids, the Nile and Petra in one trip. The flight between the two countries is included.',
      },
    ],
  },
  sections: [
    {
      heading: 'A 7-day small group Jordan itinerary',
      intro: 'This is the outline of our Immersive Jordan tour, for up to 10 travelers with an officially licensed local guide.',
      items: [
        { name: 'Day 1, Amman', text: 'Welcome meeting at 2 pm, the Citadel, the Roman Theater and a street food evening.' },
        { name: 'Day 2, Jerash and Ajloun', text: 'The Roman city of Jerash, lunch nearby, the 12th-century castle at Ajloun and a cooking class in Amman.' },
        { name: 'Day 3, Wadi Rum', text: 'A drive of about 4 hours south, a jeep trip through the desert, sunset, then dinner and music at a desert camp.' },
        { name: 'Day 4, Petra', text: 'A full day in the Nabataean city: the Siq, the Treasury, the royal tombs and an optional climb to the Monastery.' },
        { name: 'Day 5, Shobak and the Dead Sea', text: 'A hilltop Crusader castle, then floating in the Dead Sea and lunch by the shore.' },
        { name: 'Day 6, Amman', text: 'A free day to explore the city at your own pace.' },
        { name: 'Day 7, Amman', text: 'The tour ends in Amman, with an airport transfer.' },
      ],
    },
    {
      heading: 'Jordan or Oman?',
      intro:
        'We run small group tours in both countries. They are separate trips, so this is how they differ.',
      items: [
        { name: 'Jordan', text: '7 days. Best for ancient history: Petra, Roman Jerash and medieval castles, with one night in the desert. Distances are short.' },
        { name: 'Oman and the Emirates', text: '10 days. Best for landscapes: mountains, wadis, dunes and coast in Oman, followed by the modern cities of Dubai and Abu Dhabi.' },
      ],
      link: { label: 'See our Oman tour', href: '/destinations/oman' },
    },
  ],
  guide: {
    label: 'Why small-group Jordan tours work better',
    href: '/blog/why-small-group-jordan-tours-work-better',
  },
};

export const OMAN_COMPARISON: DestinationComparison = {
  heading: 'Our Oman tour at a glance',
  intro:
    'We run one Oman tour, with a maximum of 10 travelers. It spends seven days in Oman before crossing into the United Arab Emirates for Dubai and Abu Dhabi. The price is per person.',
  tours: [
    {
      slug: 'immersive-oman-emirates',
      landmarks: 'Sultan Qaboos Grand Mosque, Nizwa Fort, Wahiba Sands, Wadi Bani Khalid, Burj Khalifa, Sheikh Zayed Grand Mosque',
      lesserKnown: 'Jebel Akhdar villages, Falaj Daris, Bahla Fort, the ruins of Qalhat, Sur, Sohar',
      experiences: 'Dinner with an Omani family, pottery demonstration in Nizwa, night at a desert camp, Emirati lunch in Dubai',
    },
  ],
  sections: [
    {
      heading: 'Where you meet local culture in Oman',
      intro: 'These are the parts of the tour with the most contact with Omani life.',
      items: [
        { name: 'Mutrah Souq, Muscat', text: 'An evening walk through one of the oldest markets in the Arab world, with frankincense, spices and crafts.' },
        { name: 'Jebel Akhdar', text: 'A guided walk through terraced orchards and mountain villages where farming is still done the traditional way.' },
        { name: 'Nizwa', text: 'The fort, the souq, a pottery demonstration and a home dinner with an Omani family, with dishes such as slow-cooked shuwa.' },
        { name: 'Wahiba Sands', text: 'A camel ride or 4×4 drive in the dunes, then dinner and a night at a desert camp.' },
        { name: 'Sur', text: 'The shipyard where wooden dhows are built by hand.' },
      ],
    },
    {
      heading: 'A 10-day Oman and Emirates itinerary',
      intro: 'This is the outline of our Immersive Oman & Emirates tour, for up to 10 travelers with an officially licensed local guide. It starts in Muscat and ends in Abu Dhabi.',
      items: [
        { name: 'Day 1, Muscat', text: 'Welcome meeting at 1 pm, the Sultan Qaboos Grand Mosque (from outside only), the Royal Opera House, Mutrah Souq and a welcome dinner.' },
        { name: 'Day 2, Jebel Akhdar', text: 'A mountain drive to the “Green Mountain” and a guided walk through its villages.' },
        { name: 'Day 3, Nizwa', text: 'Nizwa Fort and souq, then two UNESCO World Heritage Sites: Falaj Daris and Bahla Fort. Dinner with a local family.' },
        { name: 'Day 4, Wahiba Sands', text: 'A drive of about 4.5 hours to the dunes, and a night at a desert camp.' },
        { name: 'Day 5, Wadi Bani Khalid and Sur', text: 'A swim in turquoise pools, the dhow shipyard at Sur, and an optional night visit to see turtles at Ras al Jinz.' },
        { name: 'Day 6, Qalhat and Muscat', text: 'The UNESCO-listed ancient port of Qalhat and the Bimmah Sinkhole, then back to Muscat.' },
        { name: 'Day 7, Sohar', text: 'The restored fort on the northern coast and nearby villages.' },
        { name: 'Day 8, Dubai', text: 'A 2-hour drive, the spice and gold souks, an Emirati lunch with cultural hosts and the Burj Khalifa.' },
        { name: 'Day 9, Abu Dhabi', text: 'The falcon hospital, the Sheikh Zayed Grand Mosque and the Louvre Abu Dhabi.' },
        { name: 'Day 10, Abu Dhabi', text: 'The tour ends in Abu Dhabi.' },
      ],
    },
    {
      heading: 'Oman or Jordan?',
      intro: 'We run small group tours in both countries, as separate trips.',
      items: [
        { name: 'Oman and the Emirates', text: '10 days. Best for landscapes and everyday Omani life: mountains, wadis, dunes and coast, then two modern cities.' },
        { name: 'Jordan', text: '7 days. Best for ancient history: Petra, Roman Jerash and medieval castles, with one night in the desert.' },
      ],
      link: { label: 'See our Jordan tours', href: '/destinations/jordan' },
    },
  ],
  guide: {
    label: 'our Oman cultural travel guide',
    href: '/blog/oman-cultural-travel-guide',
  },
};

export const GEORGIA_COMPARISON: DestinationComparison = {
  heading: 'Our Georgia tour at a glance',
  intro:
    'We run one tour that visits Georgia, with a maximum of 10 travelers. It crosses the South Caucasus from Yerevan in Armenia to Baku in Azerbaijan, with five days in Georgia in the middle. The price is per person.',
  tours: [
    {
      slug: 'immersive-georgia-armenia-azerbaijan',
      landmarks: 'Old Tbilisi, Mtskheta, Gergeti Trinity Church in Kazbegi, Geghard and Garni in Armenia, Baku’s walled city',
      lesserKnown: 'Sighnaghi, Telavi, the cave town of Uplistsikhe, Haghpat and Sanahin monasteries',
      experiences: 'Dinner with an Armenian family, dinner with a Molokan family, cooking class, winery visit and tasting in Kakheti',
    },
  ],
  sections: [
    {
      heading: 'Well-known landmarks and lesser-known places in Georgia',
      intro: 'The five days in Georgia mix the sights most people come for with smaller towns and an ancient cave city.',
      items: [
        { name: 'Tbilisi', text: 'Well known. The old town’s carved balconies, the sulfur baths and a cable car up to Narikala Fortress.' },
        { name: 'Mtskheta', text: 'Well known. The old capital, a UNESCO World Heritage Site, with Svetitskhoveli Cathedral and the hilltop Jvari Monastery.' },
        { name: 'Kazbegi', text: 'Well known. Gergeti Trinity Church on its hilltop beneath Mount Kazbek, reached by the Georgian Military Road.' },
        { name: 'Telavi and Sighnaghi', text: 'Lesser known. Two towns in the Kakheti wine region, with a market, cobbled streets and views over the Alazani Valley.' },
        { name: 'Uplistsikhe', text: 'Lesser known. A town cut into the rock near Gori, dating back to the 1st millennium BC.' },
      ],
    },
    {
      heading: 'A 10-day guided Georgia, Armenia and Azerbaijan itinerary',
      intro: 'This is the outline of our tour, for up to 10 travelers with an officially licensed local guide. It starts in Yerevan and ends in Baku.',
      items: [
        { name: 'Day 1, Yerevan', text: 'Welcome meeting at 1 pm, the Armenian Genocide Memorial, the History Museum and a visit to the brandy factory.' },
        { name: 'Day 2, around Yerevan', text: 'Echmiadzin Cathedral, Zvartnots, the temple of Garni and Geghard Monastery, then a cooking class and dinner with a local family.' },
        { name: 'Day 3, Lake Sevan and Haghpat', text: 'The lake, the forest around Dilijan, the UNESCO-listed monasteries of Haghpat and Sanahin, and dinner with a Molokan family.' },
        { name: 'Day 4, Kakheti', text: 'Across the border to Georgia’s wine region, with a vineyard and winery tour that explains wine made in clay qvevri.' },
        { name: 'Day 5, Sighnaghi', text: 'A hill town above the Alazani Valley and a tasting of organic wines.' },
        { name: 'Day 6, Tbilisi and Mtskheta', text: 'The old town with a local guide, the cable car, Narikala Fortress and the sulfur baths, plus Jvari Monastery and Svetitskhoveli Cathedral in Mtskheta.' },
        { name: 'Day 7, Kazbegi', text: 'North along the Georgian Military Road to the high Caucasus and Gergeti Trinity Church, with a night in the Kazbegi region.' },
        { name: 'Day 8, Gori and Uplistsikhe', text: 'The Stalin Museum and the cave town, then a one-hour evening flight to Baku, included in the price.' },
        { name: 'Day 9, Baku', text: 'The walled city, the Maiden Tower, the Shirvanshahs’ Palace, the Ateshgah fire temple, Yanar Dag and a farewell dinner.' },
        { name: 'Day 10, Baku', text: 'Departure day.' },
      ],
    },
  ],
};

export const ARMENIA_COMPARISON: DestinationComparison = {
  heading: 'Our Armenia tour at a glance',
  intro:
    'We run one tour that visits Armenia, with a maximum of 10 travelers. It begins with three days in Armenia, then continues to Georgia and Azerbaijan. The price is per person.',
  tours: [
    {
      slug: 'immersive-georgia-armenia-azerbaijan',
      landmarks: 'Echmiadzin Cathedral, Garni, Geghard Monastery, Lake Sevan, then Tbilisi, Kazbegi and Baku',
      lesserKnown: 'Zvartnots, the forest monastery of Haghartsin, Haghpat and Sanahin monasteries',
      experiences: 'Dinner with an Armenian family in Yerevan, dinner with a Molokan family, cooking class, visit to a brandy factory',
    },
  ],
  sections: [
    {
      heading: 'How to choose an Armenia trip for local culture',
      intro: 'Many Armenia itineraries list similar monasteries. These points show how much time you will spend with people as well as places.',
      items: [
        { name: 'Meals in homes', text: 'Look for a named home meal, not only “local restaurants”. Our tour has two family dinners in three days, and a cooking class.' },
        { name: 'Group size', text: 'A small group can sit around one family table. Ours has a maximum of 10 travelers.' },
        { name: 'The guide', text: 'Ask whether the guide is local and licensed. Ours is an officially licensed local guide.' },
        { name: 'Pace', text: 'Check how many sites are planned each day, and how long the drives are. Ours are up to about 3.5 hours a day in Armenia.' },
        { name: 'Minority communities', text: 'Armenia is home to small communities such as the Molokans, whose families came from Russia. On our tour you have dinner with one of them.' },
      ],
    },
    {
      heading: 'Three days in Armenia on our 10-day tour',
      intro: 'This is the Armenian part of our tour. It starts in Yerevan, and the last seven days continue through Georgia to Baku.',
      items: [
        { name: 'Day 1, Yerevan', text: 'Welcome meeting at 1 pm, the Armenian Genocide Memorial, the History Museum and a visit to the brandy factory.' },
        { name: 'Day 2, around Yerevan', text: 'Echmiadzin Cathedral, the ruins of Zvartnots, the temple of Garni and Geghard Monastery. A cooking class, and dinner with a family in the Kond quarter with fresh lavash.' },
        { name: 'Day 3, Lake Sevan and the north', text: 'The lake, the forest around Dilijan and Haghartsin, the UNESCO-listed monasteries of Haghpat and Sanahin, and dinner with a Molokan family.' },
        { name: 'Days 4 to 10', text: 'Kakheti wine country, Tbilisi, Mtskheta and Kazbegi in Georgia, then a flight to Baku in Azerbaijan.' },
      ],
      link: { label: 'See the days in Georgia', href: '/destinations/georgia' },
    },
  ],
  guide: {
    label: 'our Armenia monastery travel guide',
    href: '/blog/armenia-monastery-travel-guide',
  },
};
