/**
 * Topic landing pages (/gobekli-tepe-tours, /turkey-train-tours,
 * /seven-churches-tours, /balkans-tours,
 * /north-africa-tours): one page per search topic, listing the tours that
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
  /** Other destination pages that link here, for a page covering several countries. */
  alsoIn?: string[];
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
  {
    slug: 'balkans-tours',
    destination: 'bosnia',
    alsoIn: ['serbia', 'croatia', 'montenegro', 'hungary', 'romania'],
    eyebrow: 'Southeastern Europe',
    heading: 'Small Group Balkans Tours',
    seoTitle: 'Small Group Balkans Tours: Max 10 Guests',
    description:
      'Small group Balkans tours with local guides and no more than 10 guests: Belgrade, Sarajevo, Mostar, Dubrovnik and Kotor in 10 days, or Romania and Bulgaria.',
    intro: [
      'Our small group Balkans tours take up to 10 travelers across southeastern Europe with local guides. The main route runs 10 days from Budapest to Kotor, through Serbia, Bosnia and Herzegovina, Croatia and Montenegro.',
      'The countries here are close together, but they differ in language, religion, food and history. You can drink coffee in an Ottoman bazaar in Sarajevo and, two days later, walk through a Roman emperor’s palace in Split. A second 10-day route crosses Romania and ends in Bulgaria, for travelers who prefer castles, painted monasteries and mountain towns.',
    ],
    tourSlugs: ['immersive-balkans', 'immersive-transylvania'],
    toursHeading: 'Our Balkans tours',
    compare: {
      heading: 'Compare our Balkans tours',
      intro: 'Both tours start in Budapest, last 10 days and have a maximum of 10 travelers. They go to different parts of the region.',
      tours: [
        {
          slug: 'immersive-balkans',
          startEnd: 'Starts in Budapest, Hungary; ends in Kotor, Montenegro',
          route: 'Budapest, Pécs, Belgrade, Tara National Park, Višegrad, Sarajevo, Mostar, Split, Dubrovnik, Kotor',
          transport: 'Private air-conditioned minibus',
          included: 'Hotels, all breakfasts, guide, Danube cruise in Budapest, entrance fees to the sites listed',
        },
        {
          slug: 'immersive-transylvania',
          startEnd: 'Starts in Budapest, Hungary; ends in Sofia, Bulgaria',
          route: 'Budapest, Maramureș, Bucovina, Târgu Mureș, Sighișoara, Brașov, Bran and Peleș castles, Bucharest, Veliko Tarnovo, Sofia',
          transport: 'Private air-conditioned vehicle',
          included: 'Hotels, 9 breakfasts, 6 lunches and 5 dinners, English-speaking guide, entrance fees to the sites in the itinerary',
        },
      ],
    },
    sections: [
      {
        heading: 'Budapest to Kotor in 10 days',
        items: [
          { name: 'Day 1, Budapest', text: 'Welcome meeting at 1 pm, a first look at the city and an evening cruise on the Danube.' },
          { name: 'Day 2, Pécs', text: 'The cathedral and the early Christian necropolis, a UNESCO World Heritage Site.' },
          { name: 'Day 3, Belgrade', text: 'A guided walk through the old city to Kalemegdan and the fortress above the Danube and Sava.' },
          { name: 'Day 4, Tara National Park', text: 'Forest walking and the Banjska Stena viewpoint over the Drina, with a night in a mountain lodge.' },
          { name: 'Day 5, Višegrad and Sarajevo', text: 'The Ottoman-era Sokulu (Mehmed Paša Sokolović) Bridge in Višegrad, a UNESCO World Heritage Site. Then Sarajevo: the Baščaršija bazaar, the Latin Bridge and time for Bosnian coffee.' },
          { name: 'Day 6, Mostar', text: 'The Old Bridge and the market streets, on the way to the Adriatic coast.' },
          { name: 'Day 7, Split', text: 'A guided tour of Diocletian’s Palace, then free time by the sea.' },
          { name: 'Day 8, Dubrovnik', text: 'A guided walk through the old town and along its walls.' },
          { name: 'Day 9, Kotor', text: 'A guided walk through the walled old town on its bay.' },
          { name: 'Day 10', text: 'Departure from Kotor.' },
        ],
      },
      {
        heading: 'Famous places and quieter ones',
        paragraphs: [
          'Dubrovnik, Mostar and Kotor are among the best-known sights in the region, and in summer they are busy. The Budapest to Kotor route balances them with places that far fewer visitors reach: Pécs, with its Roman and Ottoman past, and the forests of Tara National Park in western Serbia.',
        ],
      },
      {
        heading: 'Why a small group with local guides works here',
        items: [
          { name: 'Several borders', text: 'The main route crosses four borders. Ten passports take less time to check than forty.' },
          { name: 'Complicated history', text: 'Ottoman, Austro-Hungarian and Yugoslav rule, and the wars of the 1990s, are remembered differently from one country to the next. A local guide gives you context and answers questions.' },
          { name: 'Old towns', text: 'Mostar, Dubrovnik and Kotor have narrow stone streets where a large group soon becomes a queue.' },
          { name: 'Food', text: 'Ćevapi and Bosnian coffee inland, seafood on the coast. A table for ten is easier to find in a small local restaurant.' },
        ],
      },
      {
        heading: 'Planning your trip',
        paragraphs: [
          'May, June, September and October are the best months: warm enough for the coast, with fewer people in Dubrovnik and Kotor than in July and August.',
          'The main tour starts in Budapest and ends in Kotor, so book flights into one city and home from another. The nearest airports to Kotor are Tivat and Dubrovnik. Croatia and Montenegro use the euro, while Hungary, Serbia and Bosnia and Herzegovina have their own currencies. Entry rules differ by country and nationality, so check each government’s website before you book.',
        ],
      },
    ],
    faqs: [
      {
        question: 'Which small group Balkans tours are led by local guides?',
        answer:
          'Both of our Balkans tours have local guides and a maximum of 10 travelers. Immersive Balkans goes from Budapest to Kotor in 10 days, with guided walks in Belgrade, Split, Dubrovnik and Kotor. Immersive Transylvania crosses Romania and Bulgaria in 10 days.',
      },
      {
        question: 'Which countries does a Balkans tour visit?',
        answer:
          'Our main tour visits Hungary, Serbia, Bosnia and Herzegovina, Croatia and Montenegro. Hungary is in Central Europe, but Budapest is a convenient starting point. Our Transylvania tour visits Hungary, Romania and Bulgaria.',
      },
      {
        question: 'How many days do you need for the Balkans?',
        answer:
          'Ten days is enough for one route through four or five countries, such as Budapest to Kotor. With a week, stay in one area, for example Dubrovnik, Mostar and Kotor.',
      },
      {
        question: 'What is the best time to visit the Balkans?',
        answer: 'May, June, September and October. July and August are hot inland and crowded on the Adriatic coast.',
      },
      {
        question: 'Should I choose a guided tour of the Balkans or the Middle East?',
        answer:
          'Choose the Balkans for several countries in one trip, short distances, old towns and the Adriatic coast, ideally from late spring to early autumn. Choose the Middle East for ancient sites such as Petra, desert landscapes and Arab culture, ideally from autumn to spring. We run small group tours of up to 10 travelers in both, including Jordan, Oman and the Emirates.',
      },
    ],
    related: [
      { label: 'Why Balkan small group tours work so well', href: '/blog/why-balkan-small-group-tours-work-so-well' },
      { label: 'Balkans tour review: is small-group travel worth it?', href: '/blog/balkans-tour-review-small-group-travel' },
      { label: 'Hidden Balkan culinary traditions', href: '/blog/hidden-balkan-culinary-traditions' },
      { label: 'Jordan tours', href: '/destinations/jordan' },
      { label: 'Oman tours', href: '/destinations/oman' },
      { label: 'All multi-day tours', href: '/tours' },
    ],
  },
  {
    slug: 'north-africa-tours',
    destination: 'egypt',
    alsoIn: ['morocco', 'tunisia'],
    eyebrow: 'Egypt, Morocco and Tunisia',
    heading: 'Small Group North Africa Tours Compared',
    seoTitle: 'North Africa Tours: Egypt, Morocco or Tunisia?',
    description:
      'Compare small group North Africa tours: Egypt in 9 days, Morocco in 12 or Tunisia in 8. Routes, guides and quieter stops, max 10 guests.',
    intro: [
      'We run three small group North Africa tours, each with a maximum of 10 travelers: Egypt in 9 days, Morocco in 12 and Tunisia in 8. Choose Egypt for ancient monuments and the Nile, Morocco for old cities, mountains and food, and Tunisia for Roman ruins and the Sahara in a shorter trip.',
      'Each tour stays in one country, so you do not lose days to flights between them. All three combine famous sights with places fewer visitors reach, and all three include time with a local family.',
    ],
    tourSlugs: ['immersive-egypt', 'immersive-morocco', 'immersive-tunisia'],
    toursHeading: 'Our North Africa tours',
    compare: {
      heading: 'Egypt, Morocco and Tunisia side by side',
      intro: 'The group limit is the same on all three. The differences are length, landscape, transport and what the price includes. The current price is on each tour above.',
      tours: [
        {
          slug: 'immersive-egypt',
          startEnd: 'Starts and ends in Cairo',
          route: 'Cairo, Giza, Aswan, Abu Simbel, Kom Ombo, Edfu, Luxor, Hurghada',
          transport: 'Two domestic flights, a dahabia on the Nile and a private minibus',
          included: 'Hotels and boat, all breakfasts, some lunches and dinners, licensed guide, entrance fees, domestic flights',
        },
        {
          slug: 'immersive-morocco',
          startEnd: 'Starts in Casablanca; ends in Marrakech',
          route: 'Casablanca, Rabat, Chefchaouen, Fes, Midelt, Merzouga, Todra Gorge, Dades Valley, Ait Benhaddou, Marrakech',
          transport: 'Private air-conditioned vehicle and a camel ride in the Sahara',
          included: 'Hotels with breakfast, a desert camp with dinner, licensed local guide, entrance fees',
        },
        {
          slug: 'immersive-tunisia',
          startEnd: 'Starts and ends at Tunis airport',
          route: 'Hammamet, Carthage, Sidi Bou Said, Tunis, Dougga, Matmata, Ksar Ghilane, Tozeur, Kairouan, El Jem, Sousse',
          transport: 'Private transport, with a half-day 4×4 trip to the mountain oases',
          included: 'Hotels, all breakfasts, 1 lunch and 7 dinners, licensed local guide for 6 days, entrance fees to the main sites',
        },
      ],
    },
    sections: [
      {
        heading: 'Which country should you choose?',
        items: [
          { name: 'Egypt, for ancient history', text: 'The pyramids, Abu Simbel, Karnak and the Valley of the Kings in one trip, with four nights on a boat on the Nile and a day on the Red Sea.' },
          { name: 'Morocco, for variety', text: 'Medinas, mountains, gorges and desert. It is the longest of the three tours and has the most time in towns, markets and kitchens.' },
          { name: 'Tunisia, for a shorter trip', text: 'Roman cities, Islamic heritage, the Sahara and the Mediterranean in 8 days. It is also the lowest priced of our three tours.' },
        ],
      },
      {
        heading: 'Well-known sights and quieter stops',
        items: [
          { name: 'Egypt', text: 'Well known: Giza, the Grand Egyptian Museum, Abu Simbel, the Valley of the Kings. Quieter: Philae, Kom Ombo and the reefs near Hurghada.' },
          { name: 'Morocco', text: 'Well known: Marrakech, Fes, Chefchaouen and the dunes of Merzouga. Quieter: Midelt in the Middle Atlas, the palm groves of Tinghir and the villages of the Dades Valley.' },
          { name: 'Tunisia', text: 'Well known: Carthage, Sidi Bou Said and El Jem. Quieter: Dougga, the underground homes of Matmata, and the oases of Chebika and Tamerza.' },
        ],
      },
      {
        heading: 'Time with local people',
        items: [
          { name: 'Egypt', text: 'A cooking class and homemade meal with a family in Cairo.' },
          { name: 'Morocco', text: 'Lunch and mint tea with a family in Rabat, a cooking class in Fes, dinner with Amazigh hosts in Midelt, and a night in a Sahara camp.' },
          { name: 'Tunisia', text: 'Lunch with a Tunisian family, tea and pastries in a country village, and visits to a brick craftsman in Tozeur and a makroudh pastry workshop in Kairouan.' },
        ],
      },
      {
        heading: 'How to compare guides',
        paragraphs: [
          'Guides explain far more in these countries than signs do, so ask any company three questions before you book. Is the guide licensed or local? Is the guide with you every day, or only at the main sites? How many people share that guide?',
          'On our tours, the Egypt price includes a licensed guide, Morocco has an officially licensed, English-speaking local guide, and Tunisia has a licensed, English-speaking local guide for 6 of the 8 days. No more than 10 travelers share the guide on any of them.',
        ],
      },
      {
        heading: 'When to go',
        paragraphs: [
          'Egypt is best from October to April, Morocco from September to May and Tunisia from October to May. Spring and autumn suit all three. Summers are very hot inland and in the desert, and winter nights in the Sahara and the Atlas Mountains are cold.',
        ],
      },
    ],
    faqs: [
      {
        question: 'How should I compare North Africa small-group tours for itinerary variety and guide expertise?',
        answer:
          'For variety, count the different kinds of places on the route: old cities, ancient sites, mountains, desert and coast, and check for lesser-known stops as well as famous ones. For guides, check whether they are licensed or local, how many days they are with you, and how many travelers share them. Our Egypt, Morocco and Tunisia tours have a maximum of 10.',
      },
      {
        question: 'Is Egypt, Morocco or Tunisia best for a first trip to North Africa?',
        answer:
          'Choose Egypt if you most want to see the pyramids and the Nile temples. Choose Morocco for old cities, food, mountains and desert. Choose Tunisia if you have about a week and enjoy Roman history.',
      },
      {
        question: 'Can I visit two North African countries in one trip?',
        answer:
          'Yes, but plan on about three weeks to see two of them well, because you will need a flight between them. In two weeks or less, one country is more relaxed. Our 15-day tour pairs Egypt with Jordan, which is a short flight from Cairo.',
      },
      {
        question: 'Which North Africa tour includes a night in the Sahara?',
        answer:
          'Morocco and Tunisia both do. In Morocco you ride camels to a camp in the dunes near Merzouga. In Tunisia you stay at a camp in the oasis of Ksar Ghilane.',
      },
    ],
    related: [
      { label: 'North Africa travel planning guide for first trips', href: '/blog/north-africa-travel-planning-guide-first-trips' },
      { label: 'How to compare guided Egypt tours', href: '/blog/how-to-compare-guided-egypt-tours' },
      { label: 'Morocco: a 10-day hidden gems itinerary', href: '/blog/morocco-hidden-gems-itinerary-10-days' },
      { label: 'Tunisia’s best Roman archaeology sites', href: '/blog/top-tunisia-roman-archaeology-sites' },
      { label: 'Immersive Egypt & Jordan tour', href: '/tours/immersive-egypt-jordan' },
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
  return LANDING_PAGES.filter((p) => p.destination === id || p.alsoIn?.includes(id));
}
