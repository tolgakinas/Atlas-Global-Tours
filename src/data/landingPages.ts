/**
 * Topic landing pages (/gobekli-tepe-tours, /turkey-train-tours,
 * /seven-churches-tours): one page per search topic, listing the tours that
 * cover it with a practical guide and FAQ.
 *
 * Rendered by src/pages/LandingPage.tsx, in the no-JS HTML by
 * server/staticSite.ts, and described to search engines by
 * buildLandingMeta() in src/seo/routeMeta.ts.
 *
 * Keep the facts here stable and true for the tours listed. Do not promise
 * what a tour does not include.
 */

export interface LandingSection {
  heading: string;
  paragraphs?: string[];
  /** A list of named items, each with one line of text. */
  items?: Array<{ name: string; text: string }>;
}

export interface LandingFaq {
  question: string;
  answer: string;
}

/** One tour's practical details, compared side by side with the page's other tours. */
export interface LandingTourDetail {
  /** Tour slug; also in tourSlugs. Length and group size come from the tour itself. */
  slug: string;
  startEnd: string;
  route: string;
  transport: string;
  included: string;
}

export interface LandingPage {
  /** URL path segment: /<slug> */
  slug: string;
  /** Destination page (/destinations/<id>) that links to this page. */
  destination: string;
  eyebrow: string;
  heading: string;
  /** <title> without the site name; withSiteName() adds it when it fits. */
  seoTitle: string;
  /** Meta description, under about 158 characters. */
  description: string;
  intro: string[];
  /** Tours to list, best match first. Unpublished or missing slugs are skipped. */
  tourSlugs: string[];
  toursHeading: string;
  /** Comparison table under the tours: start, route, transport and inclusions. */
  compare?: { heading: string; intro: string; tours: LandingTourDetail[] };
  sections: LandingSection[];
  faqs: LandingFaq[];
  /** Internal links to related pages and journal articles. */
  related: Array<{ label: string; href: string }>;
}

export const LANDING_PAGES: LandingPage[] = [
  {
    slug: 'gobekli-tepe-tours',
    destination: 'turkiye',
    eyebrow: 'Southeastern Türkiye',
    heading: 'Göbekli Tepe Tours',
    seoTitle: 'Göbekli Tepe Tours: Small Group Trips',
    description:
      'Göbekli Tepe tours for up to 10 guests with licensed local guides. Compare 6 to 18-day trips from Istanbul by route, transport and what is included.',
    intro: [
      'Our Göbekli Tepe tours are guided small-group trips of 6 to 18 days that start in Istanbul and take up to 10 guests to the oldest known monumental site in the world, near Şanlıurfa in southeastern Türkiye. Its circles of carved T-shaped stone pillars were raised around 11,600 years ago, thousands of years before Stonehenge or the pyramids of Egypt, by people who had not yet invented farming or pottery.',
      'Every tour visits Göbekli Tepe with a licensed local guide, together with the nearby site of Karahan Tepe, the Şanlıurfa Archaeology Museum and the old town of Şanlıurfa. Choose a 6-day trip focused on southeastern Türkiye, or a longer journey that combines Göbekli Tepe with Istanbul, Cappadocia and the rest of the country.',
    ],
    tourSlugs: [
      'shortbreak-eastern-turkiye',
      'immersive-eastern-turkiye',
      'immersive-eastern-western-turkey',
      'immersive-all-turkiye-culinary-cultural-tour',
    ],
    toursHeading: 'Tours that visit Göbekli Tepe',
    compare: {
      heading: 'Compare our Göbekli Tepe tours',
      intro:
        'All four tours start in Istanbul, take 2 to 10 guests and include entrance fees and a guide. They differ in length, route and how you reach the southeast.',
      tours: [
        {
          slug: 'shortbreak-eastern-turkiye',
          startEnd: 'Starts in Istanbul; ends with the flight back from Şanlıurfa to Istanbul',
          route: 'Istanbul, Gaziantep, Adıyaman and Mount Nemrut, Göbekli Tepe, Şanlıurfa, Karahan Tepe',
          transport: 'Domestic flights to Gaziantep and back from Şanlıurfa; private air-conditioned minibus',
          included: 'Hotels, local meals, entrance fees, guide, lunch with a local family',
        },
        {
          slug: 'immersive-eastern-turkiye',
          startEnd: 'Starts in Istanbul; ends with the flight back from Kars to Istanbul',
          route: 'Istanbul, Gaziantep, Mount Nemrut, Göbekli Tepe, Şanlıurfa, Karahan Tepe, Mardin, Van, Kars and Ani',
          transport: 'Two domestic flights; private air-conditioned vehicle',
          included: 'Hotels with breakfast, local meals, entrance fees, guide, lunch with a local family',
        },
        {
          slug: 'immersive-eastern-western-turkey',
          startEnd: 'Starts in Istanbul; ends with the flight back from Şanlıurfa to Istanbul',
          route: 'Istanbul, Gallipoli, Troy, Ephesus, Antalya, Konya, Cappadocia, Gaziantep, Mount Nemrut, Göbekli Tepe, Şanlıurfa, Karahan Tepe',
          transport: 'Overland to the southeast by air-conditioned vehicle; one domestic flight back',
          included: 'Boutique hotels, local meals listed in the itinerary, entrance fees, tour leader and site guides',
        },
        {
          slug: 'immersive-all-turkiye-culinary-cultural-tour',
          startEnd: 'Starts in Istanbul; ends with the flight back from Kars to Istanbul',
          route: 'Istanbul, Gallipoli, Troy, Ephesus, Antalya, Konya, Cappadocia, Gaziantep, Mount Nemrut, Göbekli Tepe, Şanlıurfa, Karahan Tepe, Mardin, Van, Kars and Ani',
          transport: 'Overland to the southeast and east by private air-conditioned vehicle; one domestic flight back',
          included: 'Hotels with breakfast, local meals, entrance fees, guide, lunch with a local family',
        },
      ],
    },
    sections: [
      {
        heading: 'Why Göbekli Tepe matters',
        paragraphs: [
          'Before Göbekli Tepe was excavated, archaeologists believed that people built temples only after they had settled down to farm. Here, hunter-gatherers quarried, carved and raised pillars of up to about 5.5 meters, decorated with foxes, boars, snakes, scorpions and vultures. The site turned that idea upside down, and it was added to the UNESCO World Heritage List in 2018.',
          'Excavations led by the German Archaeological Institute and Turkish archaeologists began in 1995 and continue today. A protective roof and raised walkways let you see the main enclosures up close.',
        ],
      },
      {
        heading: 'What you see on the tour',
        items: [
          { name: 'Göbekli Tepe', text: 'The stone enclosures and carved pillars, with a visitor center that explains the excavations.' },
          { name: 'Karahan Tepe', text: 'A sister site of the same age with a rock-cut chamber of carved heads and pillars.' },
          { name: 'Şanlıurfa Archaeology Museum', text: 'Finds from the region, including the Urfa Man, one of the oldest known life-size human statues.' },
          { name: 'Şanlıurfa old town', text: 'Bazaars, mosques and the sacred fish pools linked by tradition to the prophet Abraham.' },
          { name: 'Mount Nemrut and Gaziantep', text: 'On the 6-day tour: the giant stone heads of Nemrut and the Roman mosaics and baklava of Gaziantep.' },
        ],
      },
      {
        heading: 'Planning your visit',
        paragraphs: [
          'Göbekli Tepe is about 15 km northeast of Şanlıurfa. Most travelers fly from Istanbul to Şanlıurfa or Gaziantep, about two hours, and continue by road. Our 6 and 10-day tours fly from Istanbul to Gaziantep; the 14 and 18-day tours reach the southeast overland. The domestic flights in each itinerary and all transport in the region are included.',
          'The best months are April to June and September to October. Summers in Şanlıurfa are very hot, often above 40°C, and the site has little shade outside the roofed area. Plan for one and a half to two hours at Göbekli Tepe itself.',
        ],
      },
    ],
    faqs: [
      {
        question: 'Where is Göbekli Tepe?',
        answer: 'Göbekli Tepe is in southeastern Türkiye, about 15 km northeast of the city of Şanlıurfa, close to the border with Syria.',
      },
      {
        question: 'How old is Göbekli Tepe?',
        answer: 'Its oldest enclosures date to around 9600 BC, about 11,600 years ago. That is roughly 6,000 years older than Stonehenge.',
      },
      {
        question: 'How do I get to Göbekli Tepe from Istanbul?',
        answer: 'Fly from Istanbul to Şanlıurfa (or Gaziantep), a flight of about two hours, then drive to the site. Our 6 and 10-day Göbekli Tepe tours include the flight from Istanbul to Gaziantep and the road transport from there.',
      },
      {
        question: 'What is included in a Göbekli Tepe tour?',
        answer: 'Our tours include hotels, a guide, entrance fees, transport in the region, the domestic flights in the itinerary and the local meals listed. International flights, travel insurance and tips are not included. Each tour page has the full list.',
      },
      {
        question: 'How many days do I need for Göbekli Tepe?',
        answer: 'Göbekli Tepe itself takes half a day. Two or three days in the region lets you add Karahan Tepe, the Şanlıurfa museums and old town. Our shortest tour is 6 days and also includes Istanbul, Gaziantep and Mount Nemrut.',
      },
      {
        question: 'When is the best time to visit Göbekli Tepe?',
        answer: 'April to June and September to October. July and August are very hot in Şanlıurfa.',
      },
    ],
    related: [
      { label: 'Göbekli Tepe guide: a practical plan for visiting', href: '/blog/gobeklitepe-tours-and-eastern-turkey-itinerary-guide' },
      { label: 'A food guide to Gaziantep and Urfa', href: '/blog/culinary-journey-gaziantep-urfa' },
      { label: 'The best time to visit Türkiye', href: '/blog/best-time-to-visit-turkey' },
      { label: 'Türkiye tours and travel guide', href: '/destinations/turkiye' },
    ],
  },

  {
    slug: 'turkey-train-tours',
    destination: 'turkiye',
    eyebrow: 'Rail journeys in Türkiye',
    heading: 'Turkey by Train: Rail Tours of Türkiye',
    seoTitle: 'Turkey by Train: Small Group Rail Tours',
    description:
      'See Türkiye by train on a 10-day small group rail tour: overnight trains to Kars and Divriği in the east, or high-speed rail to Cappadocia and Ephesus.',
    intro: [
      'Traveling Türkiye by train is a slower, more scenic way to cross a big country. High-speed trains link Istanbul with Ankara in a few hours, and overnight trains roll across the Anatolian plateau to the mountains and old Silk Road cities of the east.',
      'We run two 10-day rail tours, both starting in Istanbul with a licensed local guide and a small group. Eastern Türkiye by Rail follows the line east to Divriği, Erzurum and Kars, with a detour to the Black Sea and Sümela Monastery. Western Türkiye by Rail combines high-speed and overnight trains with Cappadocia, Konya, Ephesus, Pamukkale, Troy and Gallipoli.',
    ],
    tourSlugs: ['turkiye-by-rail', 'western-turkiye-by-rail'],
    toursHeading: 'Our Türkiye rail tours',
    sections: [
      {
        heading: 'Eastern or western: which rail tour?',
        items: [
          {
            name: 'Eastern Türkiye by Rail',
            text: 'Istanbul, high-speed train to Ankara, overnight train to Divriği and its UNESCO-listed mosque and hospital, Trabzon and Sümela Monastery, Erzurum, then the train to Kars and the medieval ruins of Ani.',
          },
          {
            name: 'Western Türkiye by Rail',
            text: 'Istanbul, high-speed train to Ankara, Cappadocia’s valleys and underground cities, Konya, an overnight train toward the Aegean, Ephesus, Pamukkale, Troy and Gallipoli.',
          },
        ],
      },
      {
        heading: 'The trains',
        paragraphs: [
          'Türkiye’s railways are run by TCDD. Modern high-speed trains (YHT) connect Istanbul, Ankara, Konya and other cities, and are the fastest way between Istanbul and the capital.',
          'The best-known long-distance train is the Eastern Express (Doğu Ekspresi), which runs from Ankara across central and eastern Anatolia to Kars. Its route through river valleys and snowy highlands has made it one of the most popular rail journeys in the country. Our eastern tour rides this line on the overnight leg to Divriği and again from Erzurum to Kars.',
        ],
      },
      {
        heading: 'Good to know',
        items: [
          { name: 'Tickets', text: 'Overnight train seats sell out quickly in high season. Your tour includes the train journeys listed in the itinerary, booked for you.' },
          { name: 'Luggage', text: 'Pack an overnight bag for the sleeper leg so you do not need to open your main suitcase on board.' },
          { name: 'Food on board', text: 'Bring snacks and drinks for the overnight trains; dining options on board are limited.' },
          { name: 'When to go', text: 'The eastern tour runs best from May to October; winter brings snowy views but cold nights in Erzurum and Kars. The western tour suits April to November.' },
        ],
      },
    ],
    faqs: [
      {
        question: 'Can you travel around Turkey by train?',
        answer: 'Yes. High-speed trains connect Istanbul, Ankara, Konya and several other cities, and long-distance trains such as the Eastern Express reach the east. Some regions, including Cappadocia and the Aegean coast, need road transfers between stations, which our rail tours include.',
      },
      {
        question: 'What is the Eastern Express?',
        answer: 'The Eastern Express (Doğu Ekspresi) is a long-distance train from Ankara to Kars in northeastern Türkiye, known for its scenery across eastern Anatolia.',
      },
      {
        question: 'How long is the train from Istanbul to Ankara?',
        answer: 'The high-speed train takes roughly four and a half hours, depending on the service and the Istanbul station.',
      },
      {
        question: 'How long are your Turkey train tours?',
        answer: 'Both rail tours are 10 days, starting in Istanbul with a welcome meeting on day 1, in small groups of up to 10 travelers.',
      },
      {
        question: 'Which is better, the eastern or the western rail tour?',
        answer: 'Choose the eastern tour for remote landscapes, the Black Sea and Silk Road history around Kars and Ani. Choose the western tour for Türkiye’s best-known sights: Cappadocia, Ephesus and Pamukkale.',
      },
    ],
    related: [
      { label: 'A practical guide to overnight train travel', href: '/blog/guide-to-overnight-train-travel' },
      { label: 'The best time to visit Türkiye', href: '/blog/best-time-to-visit-turkey' },
      { label: 'Türkiye tours and travel guide', href: '/destinations/turkiye' },
      { label: 'All multi-day tours', href: '/tours' },
    ],
  },

  {
    slug: 'seven-churches-tours',
    destination: 'turkiye',
    eyebrow: 'Christian heritage in Türkiye',
    heading: 'Seven Churches of Revelation Tours',
    seoTitle: 'Seven Churches of Revelation Tour, Türkiye',
    description:
      'Visit all Seven Churches of Revelation on a 10-day small group tour of Türkiye, with Ephesus, Nicaea, Hagia Sophia and Chora in Istanbul. Dates and prices.',
    intro: [
      'The Seven Churches of Revelation are the early Christian communities addressed in the Book of Revelation: Ephesus, Smyrna, Pergamum, Thyatira, Sardis, Philadelphia and Laodicea. All seven were cities of the Roman province of Asia, in what is now western Türkiye.',
      'Our 10-day Christian heritage tour visits all seven with a licensed local guide, together with Nicaea (İznik), where the Nicene Creed was agreed in AD 325, the Tomb of St. Philip at Hierapolis, the House of the Virgin Mary near Ephesus, and the great Byzantine churches of Istanbul.',
    ],
    tourSlugs: ['seven-churches-turkey'],
    toursHeading: 'Our Seven Churches tour',
    sections: [
      {
        heading: 'The seven churches and where they are today',
        items: [
          { name: 'Ephesus', text: 'Near Selçuk. One of the best-preserved Roman cities, with the Library of Celsus, the Great Theatre and the Basilica of St. John.' },
          { name: 'Smyrna', text: 'Today’s İzmir. The Roman agora and the Church of St. Polycarp, named for the city’s early bishop.' },
          { name: 'Pergamum', text: 'Today’s Bergama. A hilltop acropolis with a steep theater and the great Red Basilica below.' },
          { name: 'Thyatira', text: 'Today’s Akhisar. Excavated remains in the center of the modern town.' },
          { name: 'Sardis', text: 'Near Salihli. The capital of ancient Lydia, with the Temple of Artemis, a Roman gymnasium and a large ancient synagogue.' },
          { name: 'Philadelphia', text: 'Today’s Alaşehir. The massive pillars of a Byzantine church still stand in the town.' },
          { name: 'Laodicea', text: 'Near Denizli. One of the most actively excavated sites in Türkiye, with streets, theaters and churches.' },
        ],
      },
      {
        heading: 'Beyond the seven churches',
        items: [
          { name: 'Nicaea (İznik)', text: 'Site of the First and Seventh Ecumenical Councils, with its Hagia Sophia church and ancient walls.' },
          { name: 'Hierapolis', text: 'Above the travertines of Pamukkale, with the martyrium and tomb of St. Philip the Apostle.' },
          { name: 'House of the Virgin Mary', text: 'A pilgrimage chapel in the hills above Ephesus.' },
          { name: 'Byzantine Istanbul', text: 'Hagia Sophia, Chora Church and the Ecumenical Patriarchate at Fener.' },
        ],
      },
      {
        heading: 'Planning your pilgrimage',
        paragraphs: [
          'The seven sites lie in a loop of roughly 600 km through the Aegean region, so visiting all of them takes at least four or five days on the road. Our tour follows the order Pergamum, Thyatira, Sardis, Philadelphia, Laodicea, Ephesus and Smyrna, with comfortable hotels along the way and a flight back to Istanbul at the end.',
          'Spring (April to June) and autumn (September and October) are the most pleasant seasons; the Aegean interior is hot in July and August. Groups such as churches can also ask us about a private departure.',
        ],
      },
    ],
    faqs: [
      {
        question: 'What are the Seven Churches of Revelation?',
        answer: 'They are the seven early Christian communities addressed in chapters 2 and 3 of the Book of Revelation: Ephesus, Smyrna, Pergamum, Thyatira, Sardis, Philadelphia and Laodicea.',
      },
      {
        question: 'Where are the Seven Churches of Revelation?',
        answer: 'All seven are in western Türkiye, in the Aegean region between İzmir and Denizli.',
      },
      {
        question: 'Can you visit all seven churches on one trip?',
        answer: 'Yes. Our 10-day tour visits all seven, plus Nicaea, Hierapolis and Istanbul. Visiting only the seven sites needs at least four to five days.',
      },
      {
        question: 'Which of the seven churches has the most to see?',
        answer: 'Ephesus, Pergamum, Sardis and Laodicea have the largest excavated remains. Thyatira and Philadelphia are smaller sites inside modern towns.',
      },
      {
        question: 'Can our church group book a private Seven Churches tour?',
        answer: 'Yes. Contact us with your group size and preferred dates, and we will tell you what a private departure would involve.',
      },
    ],
    related: [
      { label: 'The best time to visit Türkiye', href: '/blog/best-time-to-visit-turkey' },
      { label: 'Türkiye tours and travel guide', href: '/destinations/turkiye' },
      { label: 'Contact us about a group trip', href: '/contact' },
      { label: 'All multi-day tours', href: '/tours' },
    ],
  },
];

export function findLandingPage(slug: string): LandingPage | undefined {
  const key = slug.toLowerCase().replace(/^\/+|\/+$/g, '');
  return LANDING_PAGES.find((p) => p.slug === key);
}

/** The published tours a landing page lists, in the page's order. */
export function landingTours<T extends { slug: string; is_published?: boolean }>(
  page: LandingPage,
  tours: T[],
): T[] {
  return page.tourSlugs
    .map((slug) => tours.find((t) => t.slug === slug))
    .filter((t): t is T => !!t && t.is_published !== false);
}

export interface LandingCompareRow extends LandingTourDetail {
  title: string;
  length: string;
  group: string;
}

/** Column labels of the comparison table, after the tour's name. */
export const LANDING_COMPARE_COLUMNS: Array<{ key: Exclude<keyof LandingCompareRow, 'slug' | 'title'>; label: string }> = [
  { key: 'length', label: 'Length' },
  { key: 'startEnd', label: 'Start and end' },
  { key: 'route', label: 'Route' },
  { key: 'transport', label: 'Transport' },
  { key: 'included', label: 'Included' },
  { key: 'group', label: 'Group size' },
];

/** Rows of the comparison table, for the published tours only. */
export function landingCompareRows(
  page: LandingPage,
  tours: Array<{ slug: string; title: string; days: number; max_pax: number; is_published?: boolean }>,
): LandingCompareRow[] {
  const listed = landingTours(page, tours);
  return (page.compare?.tours || []).flatMap((detail) => {
    const tour = listed.find((t) => t.slug === detail.slug);
    return tour ? [{ ...detail, title: tour.title, length: `${tour.days} days`, group: `Max ${tour.max_pax || 10} guests` }] : [];
  });
}

/** Landing pages that list a tour, for links from the tour's own page. */
export function landingPagesForTour(slug: string): LandingPage[] {
  return LANDING_PAGES.filter((p) => p.tourSlugs.includes(slug));
}

/** Landing pages linked from a destination page. */
export function landingPagesForDestination(id: string): LandingPage[] {
  return LANDING_PAGES.filter((p) => p.destination === id);
}
