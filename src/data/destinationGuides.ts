/**
 * Travel guide content for the destination pages (/destinations/:id).
 *
 * Shown on the page (src/components/DestinationGuide.tsx), in the no-JS HTML
 * (server/staticSite.ts) and as FAQPage data (src/seo/routeMeta.ts).
 *
 * Keep to facts that rarely change. Do not state visa rules, prices or
 * exchange rates here: they change and differ by nationality.
 */

import { ARMENIA_COMPARISON, EGYPT_COMPARISON, GEORGIA_COMPARISON, JORDAN_COMPARISON, MOROCCO_COMPARISON, OMAN_COMPARISON, TURKIYE_COMPARISON, type DestinationComparison } from './tourComparison.ts';

export interface DestinationTourLink {
  slug: string;
  /** The tour's title, as shown on its page. */
  label: string;
}

export interface DestinationHighlight {
  name: string;
  text: string;
  /** Optional photo (self-hosted path) and its alt text. */
  image?: { src: string; alt: string };
  /** Atlas tours that visit this place, linked from the highlight. */
  tours?: DestinationTourLink[];
}

export interface DestinationGuide {
  /** Search title in place of the default "<Name> Small Group Tours (Max 10)". At most 60 characters. */
  seoTitle?: string;
  /** Page heading (H1) in place of the default "<Name> small group tours". */
  heading?: string;
  /** Opening paragraphs under the heading, in place of the country description. */
  intro?: string[];
  /** What a small-group tour here includes, as a short list under its own heading. */
  offer?: { heading: string; points: string[] };
  /** Tours side by side, with suggestions, between the tour list and the travel guide. */
  comparison?: DestinationComparison;
  /** Questions about choosing a tour here, before the travel questions every destination has. */
  faqs?: DestinationFaq[];
  /** 2 to 3 short paragraphs. */
  overview: string[];
  capital: string;
  currency: string;
  languages: string;
  timeZone: string;
  bestTime: string;
  /** Why the best time is best, one or two sentences. */
  bestTimeDetail: string;
  highlights: DestinationHighlight[];
  food: string[];
  tips: string[];
}

export const DESTINATION_GUIDES: Record<string, DestinationGuide> = {
  turkiye: {
    seoTitle: 'Turkey Tours: Small-Group Cultural Trips for Up to 10 Guests',
    heading: 'Turkey tours in small groups',
    intro: [
      'Our Turkey tours are small-group cultural trips led by licensed local guides, from Istanbul and Cappadocia to Ephesus, the Lycian coast and the southeast around Göbekli Tepe. Every multi-day tour includes your guide and transport between stops, and almost all include hotels and entrance fees to the sites on the itinerary. Each tour page lists exactly what is included.',
      'Every departure is capped at 10 travelers, with an average of 6 to 8. The cap holds on every date we run, so you travel with a small group and one guide rather than a coach load.',
    ],
    offer: {
      heading: 'Small-group Turkey tours with Atlas',
      points: [
        'Groups of up to 10 travelers on every departure, with an average of 6 to 8.',
        'Licensed local guides on every tour.',
        'Hotels, transport between stops and entrance fees on almost every itinerary; each tour page lists its inclusions.',
        'Trips from 3 days in Istanbul to 18 days across the whole country.',
        'Themes from food and culture to hiking, sea kayaking, rail journeys and Christian heritage.',
      ],
    },
    comparison: TURKIYE_COMPARISON,
    faqs: [
      {
        question: 'Which Turkey tours have a maximum group size of 10 or fewer?',
        answer:
          'All of our multi-day Turkey tours do. Every departure is capped at 10 travelers, with an average of 6 to 8, from the 3-day Istanbul Short Break to the 18-day tour of the whole country.',
      },
      {
        question: 'Which small group tours visit Istanbul, Cappadocia and Ephesus?',
        answer:
          'Five of our tours visit all three: Immersive Western Türkiye, Western Türkiye by Rail and The Premium Journey Across Türkiye (10 days each), Immersive Western & Eastern Türkiye (14 days) and Immersive All Türkiye (18 days). Each is led by licensed local guides, with no more than 10 travelers.',
      },
      {
        question: 'What should I consider when choosing a guided tour of Türkiye?',
        answer:
          'Start with the route and the number of days, because distances between regions are long. Then compare the maximum group size, the guide, how much time is spent on the road, which meals and entrance fees are included, and what you will do besides sightseeing, such as cooking classes or meals with local families.',
      },
      {
        question: 'What are the best small group tours of Turkey for first-time visitors?',
        answer:
          'Start with a route of about 10 days that joins Istanbul, Cappadocia and Ephesus. Immersive Western Türkiye does this by road and Western Türkiye by Rail partly by train. With only a few days, stay in Istanbul.',
      },
      {
        question: 'How do I compare guided Turkey tours for history, culture and food?',
        answer:
          'Give each itinerary three quick scores: ancient sites, time with local people, and meals or tastings that are actually named. In general, the southeast is strongest for food, the Aegean for ancient cities and Istanbul for Ottoman history.',
      },
      {
        question: 'What are the best Istanbul day tours led by a local historian guide?',
        answer:
          'It depends on your interest. For Byzantine history, take our Hagia Sophia and Basilica Cistern tour; for the Ottomans, Topkapı Palace with the Harem and Blue Mosque; for the city’s Greek and Jewish past, Fener and Balat. Officially licensed local guides lead them all.',
      },
      {
        question: 'What are the benefits of a small-group cultural tour in Türkiye with knowledgeable local guides?',
        answer:
          'You spend less time waiting and more time inside the sites, and someone can explain the many layers of history in one place. Small groups are also welcome in family homes and village kitchens that cannot host a coach party.',
      },
      {
        question: 'Where can I find guided trips in Türkiye that offer immersive cultural experiences?',
        answer:
          'Look at trips built around regional culture. Our eastern tours include lunch with a Kurdish family and a music evening in Şanlıurfa. Our western tours add a cooking class near Ephesus, and most of the longer ones a meal in a family home.',
      },
      {
        question: 'Which Türkiye tours visit both major landmarks and lesser-known destinations?',
        answer:
          'Our 14-day and 18-day tours have the widest mix, from Ephesus and Cappadocia to Göbekli Tepe and Gaziantep. For quieter places in 10 days, choose Eastern Türkiye by Rail, which goes to Divriği, Trabzon and Ani.',
      },
      {
        question: 'How can I compare Türkiye itineraries by cultural experiences and group size?',
        answer:
          'Use the comparison table on this page: it lists the group limit, lesser-known stops and food and culture for each tour. The limit is 10 on all of them, so the real differences are route, length and activities.',
      },
    ],
    overview: [
      'Türkiye sits where Europe meets Asia, and almost every great civilization of the ancient world left something behind here: Neolithic temples at Göbekli Tepe, Hittite capitals, Greek and Roman cities like Ephesus, Byzantine churches and Ottoman mosques and palaces.',
      'It is also a country of big landscapes. You can watch hot air balloons rise over the rock valleys of Cappadocia, walk the Lycian Way above the Mediterranean, soak in the white travertine terraces of Pamukkale and cruise the Bosphorus in Istanbul, all in one trip.',
      'Turkish food is one of the great cuisines of the world, and it changes from region to region: meze and fish on the Aegean, kebabs and pistachio sweets in the southeast, and long breakfasts everywhere.',
    ],
    capital: 'Ankara (Istanbul is the largest city)',
    currency: 'Turkish lira (TRY)',
    languages: 'Turkish; English is common in tourist areas',
    timeZone: 'UTC+3 all year',
    bestTime: 'April to June and September to October',
    bestTimeDetail:
      'Spring and autumn are warm without the summer heat, which suits sightseeing and hiking. July and August are best for the coast; winter is quieter and good for Istanbul and Cappadocia.',
    highlights: [
      { name: 'Istanbul', text: 'Hagia Sophia, the Blue Mosque, Topkapı Palace, the Grand Bazaar and a cruise on the Bosphorus.',
        tours: [{ slug: 'istanbul-short-break-tour', label: 'Istanbul Short Break Tour' }, { slug: '6-day-istanbul-adventure-culture-nature-sea', label: 'Istanbul Adventure: Hike, Bike & Kayak' }],
      },
      { name: 'Cappadocia', text: 'Fairy chimneys, cave churches, underground cities and sunrise balloon flights.',
        tours: [{ slug: 'cappadocia-hiking-adventure', label: 'Cappadocia 7-Day Hiking Adventure' }, { slug: 'western-turkiye-by-rail', label: 'Western Türkiye by Rail' }],
      },
      { name: 'Ephesus and Pamukkale', text: 'One of the best-preserved Roman cities, and the travertine terraces and ruins of Hierapolis.',
        tours: [{ slug: 'immersive-aegean-turkiye-culinary-cultural-tour', label: 'Immersive Aegean Türkiye: Culinary & Cultural Tour' }, { slug: 'seven-churches-turkey', label: 'Christian Heritage Tour: Seven Churches of Revelation, Hagia Sophia, Chora & Nicaea' }],
      },
      { name: 'Kaş and the Lycian Way', text: 'A long-distance coastal trail, sea kayaking over the sunken city at Kekova, and quiet coves.',
        tours: [{ slug: 'hike-bike-kayak-in-kas-turkey', label: 'Kaş: Hike, Bike, Kayak & Dive' }, { slug: 'lycian-way-hike-in-turkey', label: 'Lycian Way Hike with Boat Trip' }],
      },
      { name: 'Göbekli Tepe and Mount Nemrut', text: 'The world’s oldest known temple and the giant stone heads on a mountain summit.',
        tours: [{ slug: 'immersive-eastern-turkiye', label: 'Immersive Eastern Türkiye: Culinary & Cultural Tour' }, { slug: 'shortbreak-eastern-turkiye', label: 'Immersive Southeastern Türkiye: Culinary & Cultural Tour' }],
      },
    ],
    food: ['Meze and rakı', 'Turkish breakfast (kahvaltı)', 'Kebabs and lahmacun', 'Baklava and künefe', 'Turkish coffee and tea'],
    tips: [
      'Cover shoulders and knees in mosques; women also cover their hair. Scarves are usually available at the entrance.',
      'Tea is offered as a sign of hospitality, including in shops. It is fine to accept without buying.',
      'Bargaining is normal in bazaars but not in shops with fixed prices or in restaurants.',
      'Rounding up or leaving about 10% in restaurants is customary.',
    ],
  },

  hungary: {
    faqs: [
      {
        question: 'Are there small-group tours that include Hungary and the Balkans?',
        answer:
          'Yes. Two of ours begin in Budapest with an afternoon walk in the city. One continues south through Pécs to Serbia, Bosnia and the Adriatic; the other goes east to Romania and Bulgaria.',
      },
    ],
    overview: [
      'Hungary is best known for Budapest, a grand city split by the Danube into hilly Buda and flat Pest. Its riverfront, with the Parliament and Buda Castle, is a UNESCO World Heritage Site.',
      'Budapest is also a spa city: it sits on more than a hundred thermal springs, and bathing in historic baths like Széchenyi or Gellért is part of daily life.',
    ],
    capital: 'Budapest',
    currency: 'Hungarian forint (HUF)',
    languages: 'Hungarian; English is common in Budapest',
    timeZone: 'UTC+1 (UTC+2 in summer)',
    bestTime: 'April to June and September to October',
    bestTimeDetail: 'Mild weather and fewer crowds than midsummer. December brings Christmas markets.',
    highlights: [
      { name: 'Hungarian Parliament', text: 'The Gothic Revival landmark on the Danube.' },
      { name: 'Buda Castle and Fisherman’s Bastion', text: 'Royal palace, Matthias Church and the best views over Pest.' },
      { name: 'Thermal baths', text: 'Széchenyi and Gellért are the most famous of the city’s historic baths.' },
      { name: 'Danube at night', text: 'The bridges and riverfront lit up after dark.' },
    ],
    food: ['Goulash (gulyás)', 'Chicken paprikash', 'Lángos', 'Chimney cake (kürtőskalács)', 'Tokaji wine'],
    tips: [
      'Bring a swimsuit and flip-flops for the baths.',
      'Many restaurants add a service charge to the bill; check before tipping.',
    ],
  },

  romania: {
    faqs: [
      {
        question: 'Which guided tours of Romania go beyond Dracula’s castle?',
        answer:
          'Look for a route that includes the north. Our Transylvania tour visits Bran Castle, but gives as much time to Maramureș, the painted monasteries of Bucovina and the Saxon towns of Sighișoara and Biertan.',
      },
    ],
    overview: [
      'Romania’s heartland is Transylvania, a region of medieval Saxon towns, fortified churches and castles ringed by the Carpathian Mountains.',
      'Beyond the Dracula legend around Bran Castle, it offers some of Europe’s best-preserved rural life, painted monasteries in Bucovina and wild mountain scenery.',
    ],
    capital: 'Bucharest',
    currency: 'Romanian leu (RON)',
    languages: 'Romanian; English is widely spoken by younger people',
    timeZone: 'UTC+2 (UTC+3 in summer)',
    bestTime: 'May to October',
    bestTimeDetail: 'Warm days for walking old towns and the mountains; September and October add autumn colors in the Carpathians.',
    highlights: [
      { name: 'Bran Castle', text: 'The hilltop castle linked to the Dracula legend.' },
      { name: 'Brașov', text: 'Council Square, the Black Church and views from Mount Tâmpa.' },
      { name: 'Sighișoara', text: 'A lived-in medieval citadel and UNESCO site.' },
      { name: 'Painted monasteries of Bucovina', text: 'Churches covered inside and out in medieval frescoes.' },
      { name: 'Saxon fortified churches', text: 'Villages built around fortified churches, such as Biertan.' },
    ],
    food: ['Sarmale (stuffed cabbage rolls)', 'Mămăligă (polenta)', 'Ciorbă (sour soup)', 'Papanași (doughnuts with cream and jam)'],
    tips: [
      'Cards are widely accepted, but carry some cash for villages and markets.',
      'Dress modestly in Orthodox churches and monasteries.',
    ],
  },

  bosnia: {
    faqs: [
      {
        question: 'Are there small-group tours of Bosnia and Herzegovina led by local guides?',
        answer:
          'Our Balkans tour spends a night in Sarajevo and stops in Višegrad and Mostar, with a maximum of 10 travelers. A guide helps here more than in most places, because the Ottoman, Austrian and recent history are closely linked.',
      },
    ],
    overview: [
      'Bosnia and Herzegovina is where Ottoman and Austro-Hungarian Europe meet. Sarajevo’s old bazaar, Baščaršija, sits a few streets from Viennese-style avenues.',
      'In Herzegovina, the rebuilt Old Bridge of Mostar arches over the emerald Neretva River, and divers still leap from it in summer.',
    ],
    capital: 'Sarajevo',
    currency: 'Convertible mark (BAM)',
    languages: 'Bosnian, Croatian and Serbian',
    timeZone: 'UTC+1 (UTC+2 in summer)',
    bestTime: 'May to June and September to October',
    bestTimeDetail: 'Pleasant temperatures; Mostar can be very hot in July and August.',
    highlights: [
      { name: 'Mostar Old Bridge (Stari Most)', text: 'The 16th-century Ottoman bridge, rebuilt after the war and listed by UNESCO.' },
      { name: 'Sarajevo Baščaršija', text: 'The old bazaar with coppersmiths, mosques and coffee houses.' },
      { name: 'Neretva valley', text: 'Green gorges and riverside villages between Sarajevo and Mostar.' },
    ],
    food: ['Ćevapi', 'Burek', 'Bosnian coffee', 'Baklava and tufahija'],
    tips: [
      'Bosnian coffee is served with ceremony; take your time over it.',
      'Museums in Sarajevo and Mostar tell the story of the 1990s war, and local guides often share their own experiences.',
    ],
  },

  montenegro: {
    faqs: [
      {
        question: 'Is Montenegro part of any small-group Balkans tour?',
        answer:
          'Yes. Kotor is the last stop on our 10-day Balkans route, with a guided walk through the walled old town. You can easily add a few days on the bay after the tour ends.',
      },
    ],
    overview: [
      'Montenegro packs mountains, fjord-like bays and Venetian towns into a small country on the Adriatic.',
      'The Bay of Kotor, with its walled old town and the island churches off Perast, is one of the most striking coastlines in Europe.',
    ],
    capital: 'Podgorica',
    currency: 'Euro (EUR)',
    languages: 'Montenegrin; Serbian is also widely spoken',
    timeZone: 'UTC+1 (UTC+2 in summer)',
    bestTime: 'May to June and September to October',
    bestTimeDetail: 'Warm sea and fewer cruise crowds than in midsummer.',
    highlights: [
      { name: 'Kotor Old Town', text: 'Venetian walls climbing the mountain behind a UNESCO-listed old town.' },
      { name: 'Perast and Our Lady of the Rocks', text: 'A baroque village and an island church in the bay.' },
      { name: 'Bay of Kotor', text: 'Steep mountains dropping straight into the sea.' },
    ],
    food: ['Fresh Adriatic seafood', 'Njeguši ham and cheese', 'Black risotto'],
    tips: ['The climb to Kotor’s fortress is steep; go early in the morning with water.'],
  },

  croatia: {
    faqs: [
      {
        question: 'What is the advantage of visiting Croatia on a small-group Balkans tour?',
        answer:
          'You see Split and Dubrovnik with a guide and also understand the region around them, because you arrive through Bosnia and leave through Montenegro. Small groups move more easily through Dubrovnik’s narrow, crowded streets.',
      },
    ],
    overview: [
      'Croatia’s Dalmatian coast is a string of stone towns, islands and clear Adriatic water.',
      'Dubrovnik, enclosed by its medieval walls, is the jewel of the south coast, and Roman Split grew up inside the palace of Emperor Diocletian.',
    ],
    capital: 'Zagreb',
    currency: 'Euro (EUR)',
    languages: 'Croatian; English is widely spoken',
    timeZone: 'UTC+1 (UTC+2 in summer)',
    bestTime: 'May to June and September to October',
    bestTimeDetail: 'Swimming weather with fewer crowds than July and August.',
    highlights: [
      { name: 'Dubrovnik city walls', text: 'A walk around the walls of the old town above the sea.' },
      { name: 'Dalmatian coast', text: 'Islands, beaches and stone fishing villages.' },
      { name: 'Pelješac peninsula', text: 'Vineyards, oysters at Ston and the long Ston walls.' },
    ],
    food: ['Black risotto', 'Ston oysters', 'Peka (meat or octopus slow-cooked under a bell)', 'Dalmatian wines'],
    tips: ['Walk Dubrovnik’s walls early or late in the day to avoid heat and crowds.'],
  },

  serbia: {
    faqs: [
      {
        question: 'Which small-group Balkans tours visit Serbia beyond Belgrade?',
        answer:
          'Ours does. After a guided walk through Belgrade, you head west to Tara National Park for forest trails and the viewpoint of Banjska Stena above the Drina valley.',
      },
    ],
    overview: [
      'Serbia’s capital, Belgrade, sits where the Sava flows into the Danube, watched over by the Kalemegdan fortress.',
      'It is a lively, informal city known for its cafés, bohemian Skadarlija quarter and riverside nightlife.',
    ],
    capital: 'Belgrade',
    currency: 'Serbian dinar (RSD)',
    languages: 'Serbian (Cyrillic and Latin scripts)',
    timeZone: 'UTC+1 (UTC+2 in summer)',
    bestTime: 'April to June and September to October',
    bestTimeDetail: 'Warm, pleasant weather for walking the fortress and riverbanks.',
    highlights: [
      { name: 'Kalemegdan fortress', text: 'Parkland and walls above the meeting of the Sava and Danube.' },
      { name: 'Skadarlija', text: 'A cobbled street of traditional restaurants and live music.' },
      { name: 'Danube riverbanks', text: 'Promenades and floating river bars and restaurants.' },
    ],
    food: ['Ćevapi and pljeskavica', 'Ajvar (pepper relish)', 'Kajmak', 'Rakija'],
    tips: ['Signs use both Cyrillic and Latin letters.'],
  },

  jordan: {
    seoTitle: 'Small Group Jordan Tours: Petra, Max 10 Guests',
    heading: 'Small group Jordan tours',
    intro: [
      'Our small group Jordan tours take up to 10 travelers to Petra, Wadi Rum, Jerash and the Dead Sea. Along the way you learn to cook Jordanian dishes in Amman and spend a night at a desert camp.',
      'Choose a 7-day tour of Jordan, or a 15-day journey through Egypt and Jordan. We also run a separate tour of Oman and the Emirates.',
    ],
    comparison: JORDAN_COMPARISON,
    faqs: [
      {
        question: 'What tour operators offer small-group guided trips through Jordan and Oman?',
        answer:
          'Atlas Global Tours offers both, as separate trips with a maximum of 10 travelers. Immersive Jordan is a 7-day tour of Amman, Jerash, Wadi Rum, Petra and the Dead Sea with a licensed local guide. Our Oman and Emirates tour takes 10 days and visits Muscat, Nizwa, the Wahiba Sands, Dubai and Abu Dhabi, also with a licensed local guide.',
      },
      {
        question: 'How many days do you need in Jordan?',
        answer:
          'A week is enough for Amman, Jerash, Wadi Rum, a full day in Petra and the Dead Sea, with some free time. Our Jordan tour takes 7 days. Add two or three days if you want a second day in Petra or time in Aqaba on the Red Sea.',
      },
      {
        question: 'How much walking is there in Petra?',
        answer:
          'Expect several hours on your feet; a full day can mean 15 km or more. The path through the Siq to the Treasury is mostly level. The climb to the Monastery takes about an hour and a half and is optional on our tour.',
      },
      {
        question: 'Can I combine Jordan and Egypt in one trip?',
        answer:
          'Yes. Our 15-day Immersive Egypt & Jordan tour visits the pyramids, sails the Nile and then flies to Jordan for Jerash, Wadi Rum, Petra and the Dead Sea. The flight from Cairo to Amman is included.',
      },
      {
        question: 'How do guided tours in the Middle East compare with the Balkans for cultural depth?',
        answer:
          'A Middle East trip usually goes deeper into one country, and Jordan is a good example: Nabataean, Roman and Bedouin heritage in a week. A Balkans route gives you more borders, cities and contrasts, with less time in each.',
      },
    ],
    overview: [
      'Jordan is small but holds some of the Middle East’s greatest sights. The Nabataean city of Petra, carved into rose-red cliffs, is reached on foot through a narrow gorge called the Siq.',
      'In the south, the desert valley of Wadi Rum has red dunes and sandstone mountains, and you can sleep in a Bedouin camp. The Dead Sea, the lowest point on land, lets you float without effort.',
      'In the north, Jerash is one of the best-preserved Roman provincial cities anywhere, and Amman mixes a Roman theater with a modern café scene.',
    ],
    capital: 'Amman',
    currency: 'Jordanian dinar (JOD)',
    languages: 'Arabic; English is widely spoken',
    timeZone: 'UTC+3 all year',
    bestTime: 'March to May and September to November',
    bestTimeDetail: 'Comfortable temperatures for walking Petra and the desert. Summers are very hot; winter nights in Wadi Rum and Petra are cold.',
    highlights: [
      { name: 'Petra', text: 'The Treasury, the Monastery and royal tombs carved into the cliffs.' },
      { name: 'Wadi Rum', text: 'Jeep tours, rock arches and starry nights at a desert camp.' },
      { name: 'Dead Sea', text: 'Floating in the salt water and mud on the shore.' },
      { name: 'Jerash', text: 'Colonnaded streets, temples and theaters of a Roman city.' },
      { name: 'Amman Citadel', text: 'Roman, Byzantine and Umayyad ruins on the city’s highest hill.' },
    ],
    food: ['Mansaf (lamb with yogurt sauce and rice)', 'Falafel and hummus', 'Maqluba', 'Knafeh', 'Sweet mint tea and cardamom coffee'],
    tips: [
      'Wear good shoes for Petra: a full day there can mean 15 km or more of walking.',
      'Dress modestly outside resorts, covering shoulders and knees.',
      'Many visitors buy the Jordan Pass, which covers entry to Petra and other sites; check its current terms before you travel.',
    ],
  },

  georgia: {
    seoTitle: 'Small Group Georgia Tours: Tbilisi & Wine Country',
    heading: 'Small group Georgia tours',
    intro: [
      'Our small group Georgia tour takes up to 10 travelers and a licensed local guide to Tbilisi, the wine region of Kakheti and the high mountains of Kazbegi, as part of a 10-day journey through Georgia, Armenia and Azerbaijan.',
      'It joins famous landmarks with places fewer visitors reach, such as the hill town of Sighnaghi and the cave town of Uplistsikhe. In Armenia, before you reach Georgia, you have dinner in two family homes.',
    ],
    comparison: GEORGIA_COMPARISON,
    faqs: [
      {
        question: 'Are there guided cultural itineraries in Georgia that include both well-known landmarks and lesser-known destinations?',
        answer:
          'Yes. Our 10-day tour of Georgia, Armenia and Azerbaijan spends five days in Georgia, with a maximum of 10 travelers. It visits well-known places such as old Tbilisi, Mtskheta and Kazbegi, and lesser-known ones such as Telavi, Sighnaghi and the cave town of Uplistsikhe.',
      },
      {
        question: 'How many days do you need in Georgia?',
        answer:
          'Five days cover Tbilisi, Mtskheta, the Kakheti wine region and Kazbegi, which is what our tour does. Allow a week or more if you also want to see Svaneti in the northwest.',
      },
      {
        question: 'Can you visit Georgia, Armenia and Azerbaijan in one trip?',
        answer:
          'Yes, but the land border between Armenia and Azerbaijan is closed, so routes pass through Georgia. Our tour goes from Armenia to Georgia by road and then flies from Tbilisi to Baku. That flight is included in the price.',
      },
      {
        question: 'When is the best time to visit Georgia?',
        answer:
          'May, June, September and October have mild weather. The wine harvest in Kakheti is in September and October. July and August are hot in Tbilisi.',
      },
    ],
    overview: [
      'Georgia, between the Black Sea and the Caucasus Mountains, has one of the oldest wine traditions in the world, with wine still fermented in clay qvevri buried in the ground.',
      'Tbilisi’s old town of carved wooden balconies and sulfur baths leads to mountain roads, where Gergeti Trinity Church stands beneath Mount Kazbek.',
    ],
    capital: 'Tbilisi',
    currency: 'Georgian lari (GEL)',
    languages: 'Georgian; Russian and English are also spoken',
    timeZone: 'UTC+4 all year',
    bestTime: 'May to October',
    bestTimeDetail: 'Mountain roads are open and the wine harvest (rtveli) falls in September and October.',
    highlights: [
      { name: 'Tbilisi Old Town', text: 'Balconied houses, sulfur baths and Narikala fortress.' },
      { name: 'Kazbegi and Gergeti Trinity Church', text: 'A hilltop church below the glaciers of Mount Kazbek.' },
      { name: 'Kakheti', text: 'The main wine region, with family cellars and monasteries.' },
      { name: 'Georgian Military Road', text: 'A scenic mountain road through the Gudauri pass.' },
    ],
    food: ['Khachapuri (cheese bread)', 'Khinkali (dumplings)', 'Qvevri wine', 'Churchkhela (walnut sweets)'],
    tips: [
      'A Georgian feast (supra) is led by a toastmaster, the tamada; toasts are part of the meal.',
      'Women cover their hair in many churches; scarves are usually provided.',
    ],
  },

  armenia: {
    seoTitle: 'Small Group Armenia Tours: Culture & Monasteries',
    heading: 'Small group Armenia tours',
    intro: [
      'Our small group Armenia tour takes up to 10 travelers and a licensed local guide to Yerevan, Geghard Monastery, Lake Sevan and the UNESCO-listed monasteries of the north. It is the first part of a 10-day journey through Armenia, Georgia and Azerbaijan.',
      'Local life matters as much as the sights: on two of the three evenings in Armenia, you have dinner with a local family.',
    ],
    comparison: ARMENIA_COMPARISON,
    faqs: [
      {
        question: 'How should I choose an immersive trip to Armenia if local cultural experiences matter as much as sightseeing?',
        answer:
          'Check the itinerary for named experiences with local people, such as a dinner in a family home, and not only a list of monasteries. Then compare group size, whether the guide is local, and how much is planned each day. Our tour has two family dinners and a cooking class during its three days in Armenia, a licensed local guide and a maximum of 10 travelers.',
      },
      {
        question: 'How many days do you need in Armenia?',
        answer:
          'Three days cover Yerevan, Echmiadzin, Garni, Geghard, Lake Sevan and the northern monasteries, which is what our tour does. Allow a week if you also want to see the south, including Tatev Monastery.',
      },
      {
        question: 'Can you combine Armenia with Georgia?',
        answer:
          'Yes. The two countries share an open land border, and Tbilisi is about five to six hours by road from Yerevan. Our tour crosses from northern Armenia into Georgia on day 4 and continues to Azerbaijan by air from Tbilisi.',
      },
      {
        question: 'Can you see Mount Ararat from Armenia?',
        answer:
          'Yes. On clear days it is visible from Yerevan, although the mountain itself is in Türkiye. The best-known view is from Khor Virap Monastery, which is not on our itinerary.',
      },
    ],
    overview: [
      'Armenia was the first country to adopt Christianity as its state religion, in the early 4th century, and its landscape is dotted with ancient stone monasteries.',
      'Khor Virap monastery faces Mount Ararat across the border, and Yerevan, the capital, is a city of pink tufa stone, cafés and museums.',
    ],
    capital: 'Yerevan',
    currency: 'Armenian dram (AMD)',
    languages: 'Armenian; Russian is widely spoken',
    timeZone: 'UTC+4 all year',
    bestTime: 'May to October',
    bestTimeDetail: 'Warm, dry weather; summer can be hot in Yerevan.',
    highlights: [
      { name: 'Khor Virap', text: 'A monastery with the classic view of Mount Ararat.' },
      { name: 'Geghard and Garni', text: 'A monastery carved into rock and a Greco-Roman temple.' },
      { name: 'Haghpat and Sanahin', text: 'Medieval monasteries in the north, listed by UNESCO.' },
      { name: 'Lake Sevan', text: 'A high mountain lake with a peninsula monastery.' },
    ],
    food: ['Lavash flatbread', 'Khorovats (barbecue)', 'Dolma', 'Armenian brandy'],
    tips: ['Dress modestly in churches and monasteries.'],
  },

  azerbaijan: {
    faqs: [
      {
        question: 'Are there guided cultural tours that combine Azerbaijan with Georgia?',
        answer:
          'Yes. Our 10-day Caucasus tour flies from Tbilisi to Baku for its last part. You explore the walled old city, the Ateshgah fire temple and Yanar Dagh, where natural gas burns on a hillside.',
      },
    ],
    overview: [
      'Azerbaijan, on the Caspian Sea, pairs Baku’s walled old city with modern landmarks such as the Flame Towers.',
      'Outside the capital you find mud volcanoes, rock art at Gobustan and the silk-route town of Sheki in the Caucasus foothills.',
    ],
    capital: 'Baku',
    currency: 'Azerbaijani manat (AZN)',
    languages: 'Azerbaijani; Russian is widely spoken',
    timeZone: 'UTC+4 all year',
    bestTime: 'April to June and September to October',
    bestTimeDetail: 'Mild temperatures; Baku is known for strong winds year-round.',
    highlights: [
      { name: 'Baku Old City', text: 'The Maiden Tower and the Palace of the Shirvanshahs.' },
      { name: 'Gobustan', text: 'Thousands of ancient rock carvings and nearby mud volcanoes.' },
      { name: 'Sheki', text: 'The Khan’s Palace and an old caravanserai.' },
    ],
    food: ['Plov', 'Dolma', 'Qutab (stuffed flatbreads)', 'Black tea with jam'],
    tips: ['Tea is served with jam or sweets; accepting is polite.'],
  },

  oman: {
    seoTitle: 'Small Group Oman Tours: Culture, Max 10 Guests',
    heading: 'Small group Oman tours',
    intro: [
      'Our small group Oman tour takes up to 10 travelers and a licensed local guide from Muscat to the mountains, the desert and the coast, and then on to Dubai and Abu Dhabi. It lasts 10 days, seven of them in Oman.',
      'Local culture is a large part of it: dinner with an Omani family in Nizwa, a pottery demonstration, a walk through mountain villages and a night at a desert camp.',
    ],
    comparison: OMAN_COMPARISON,
    faqs: [
      {
        question: 'What guided tour options in Oman are worth comparing for travelers interested in local culture?',
        answer:
          'Compare three kinds: guided day trips from Muscat, private tours with a driver-guide, and small group tours of a week or more. Day trips suit a short stay but see little beyond the main sights. For culture, look for home meals, village walks and craft visits named in the itinerary. Our 10-day tour has dinner with a family, a village walk and a pottery demonstration, with a maximum of 10 travelers.',
      },
      {
        question: 'How many days do you need in Oman?',
        answer:
          'Allow about a week for Muscat, Jebel Akhdar, Nizwa, the Wahiba Sands and the coast around Sur. Our tour spends seven days in Oman and three in the Emirates.',
      },
      {
        question: 'Does the tour include a night in the desert?',
        answer:
          'Yes. On day 4 you stay at a camp in the Wahiba Sands, with a camel ride or 4×4 drive and a traditional Omani dinner.',
      },
      {
        question: 'What should I wear in Oman?',
        answer:
          'Wear light clothing that covers your shoulders and knees. Our tour sees the Sultan Qaboos Grand Mosque from outside only. If you go inside on your own, cover your arms and legs; women also need a headscarf. Swimwear is fine at hotel pools, but bring a T-shirt and shorts for swimming in the wadis.',
      },
      {
        question: 'Which tour operators offer small-group trips to Oman and Jordan?',
        answer:
          'We run one tour in each country, so you can take them separately or one after the other. In Oman you travel from Muscat to the desert and the Emirates in 10 days, in a group of no more than 10.',
      },
    ],
    overview: [
      'Oman offers Arabia at a gentler pace: mud-brick forts, mountain villages, wadis with turquoise pools and the dunes of the Wahiba Sands.',
      'Muscat, the capital, is low-rise and set between mountains and the sea, with the Sultan Qaboos Grand Mosque and Mutrah souq.',
    ],
    capital: 'Muscat',
    currency: 'Omani rial (OMR)',
    languages: 'Arabic; English is widely spoken',
    timeZone: 'UTC+4 all year',
    bestTime: 'October to April',
    bestTimeDetail: 'Warm, dry days. Summer is extremely hot.',
    highlights: [
      { name: 'Sultan Qaboos Grand Mosque', text: 'Muscat’s great mosque, open to visitors in the morning. Our tour sees it from outside.' },
      { name: 'Nizwa', text: 'A historic fort and a traditional souq.' },
      { name: 'Wadi Shab', text: 'Hiking and swimming through a canyon of pools.' },
      { name: 'Wahiba Sands', text: 'Desert dunes and Bedouin camps.' },
    ],
    food: ['Shuwa (slow-cooked lamb)', 'Omani halwa', 'Dates and kahwa (cardamom coffee)'],
    tips: ['Cover arms and legs in public; women cover their hair in mosques.'],
  },

  uae: {
    faqs: [
      {
        question: 'Can I see the cultural side of the Emirates on a guided tour?',
        answer:
          'Yes. Look past the skyscrapers to old Dubai, with its spice and gold souks, and to Abu Dhabi’s Sheikh Zayed Grand Mosque. Our tour visits the Emirates after a week in Oman, which adds useful contrast.',
      },
    ],
    overview: [
      'The United Arab Emirates combines desert and coast with some of the world’s most ambitious modern architecture.',
      'Dubai has the Burj Khalifa and its old creek-side souqs; Abu Dhabi has the Sheikh Zayed Grand Mosque and the Louvre Abu Dhabi.',
    ],
    capital: 'Abu Dhabi (Dubai is the largest city)',
    currency: 'UAE dirham (AED)',
    languages: 'Arabic; English is used everywhere',
    timeZone: 'UTC+4 all year',
    bestTime: 'November to March',
    bestTimeDetail: 'Pleasant winter weather. Summers are extremely hot and humid.',
    highlights: [
      { name: 'Burj Khalifa', text: 'The world’s tallest building, with viewing decks.' },
      { name: 'Old Dubai', text: 'Abra boat rides across the creek and the gold and spice souqs.' },
      { name: 'Sheikh Zayed Grand Mosque', text: 'Abu Dhabi’s white marble mosque.' },
      { name: 'Desert', text: 'Dune drives and evening camps outside the cities.' },
    ],
    food: ['Shawarma', 'Luqaimat (sweet dumplings)', 'Arabic coffee and dates'],
    tips: ['Dress modestly in malls and old districts, and fully cover up for mosque visits.'],
  },

  vietnam: {
    faqs: [
      {
        question: 'What should I look for in a small-group cultural tour of Vietnam?',
        answer:
          'Check that it covers the north, center and south, and that the long distances are flown. For culture, look for street food with a guide, time in Hoi An and a day in the Mekong Delta, not only a bay cruise.',
      },
    ],
    overview: [
      'Vietnam stretches more than 1,600 km from the mountains of the north to the Mekong Delta in the south, with very different landscapes and food along the way.',
      'Highlights include Ha Long Bay’s limestone islands, the lantern-lit old town of Hoi An, the imperial city of Hue and the energy of Hanoi and Ho Chi Minh City.',
    ],
    capital: 'Hanoi',
    currency: 'Vietnamese đồng (VND)',
    languages: 'Vietnamese; English is common in tourist areas',
    timeZone: 'UTC+7 all year',
    bestTime: 'February to April',
    bestTimeDetail: 'These are the driest months across the whole country. October and November also suit Hanoi and the north, but Hue, Da Nang and Hoi An get heavy rain from about mid-September to December.',
    highlights: [
      { name: 'Ha Long Bay', text: 'An overnight cruise among thousands of limestone islands.' },
      { name: 'Hanoi', text: 'The Old Quarter, Hoan Kiem Lake and street food.' },
      { name: 'Hoi An', text: 'A UNESCO-listed trading port with lanterns and tailors.' },
      { name: 'Mekong Delta', text: 'Floating markets and life on the river.' },
    ],
    food: ['Phở', 'Bánh mì', 'Bún chả', 'Fresh spring rolls', 'Vietnamese coffee'],
    tips: [
      'Cross busy streets slowly and steadily; traffic flows around you.',
      'Cover shoulders and knees in temples and pagodas.',
    ],
  },

  'sri-lanka': {
    faqs: [
      {
        question: 'How do I choose an immersive tour of Sri Lanka?',
        answer:
          'Compare the balance of ancient sites, hill country, wildlife and beach. Check which entrance tickets and safaris are in the price, because these are often extra, and look for time in a village as well as at monuments.',
      },
    ],
    overview: [
      'Sri Lanka is a compact island with eight UNESCO World Heritage Sites, from the rock fortress of Sigiriya to the colonial fort town of Galle.',
      'In a short trip you can see ancient Buddhist cities, ride a train through the tea hills and watch elephants and leopards on safari.',
    ],
    capital: 'Sri Jayawardenepura Kotte (Colombo is the commercial capital)',
    currency: 'Sri Lankan rupee (LKR)',
    languages: 'Sinhala and Tamil; English is widely spoken',
    timeZone: 'UTC+5:30 all year',
    bestTime: 'December to April for the west and south; May to September for the east',
    bestTimeDetail: 'Two monsoons hit different coasts at different times, so somewhere is usually dry.',
    highlights: [
      { name: 'Sigiriya', text: 'A 5th-century palace on top of a giant rock.' },
      { name: 'Kandy', text: 'The Temple of the Tooth Relic and the hill country.' },
      { name: 'Tea country', text: 'The scenic train ride through Nuwara Eliya and Ella.' },
      { name: 'Yala and other national parks', text: 'Elephants, leopards and birdlife.' },
      { name: 'Galle Fort', text: 'A walled colonial town on the south coast.' },
    ],
    food: ['Rice and curry', 'Hoppers (appam)', 'Kottu roti', 'Ceylon tea'],
    tips: [
      'Remove shoes and hats in temples and cover shoulders and knees.',
      'Never pose with your back to a Buddha statue for photos.',
    ],
  },

  japan: {
    seoTitle: 'Small Group Japan Tours: 10 Days, Max 10 Guests',
    heading: 'Small group Japan tours',
    intro: [
      'Our small group Japan tour takes up to 10 travelers from Tokyo to Osaka in 10 days, with local guides and bullet train tickets included. You learn to handle a katana, make your own sushi, watch a sumo show and join a tea ceremony.',
      'The route visits Tokyo, Hakone, Kyoto, Hiroshima, Miyajima and Osaka, with one night in a ryokan with hot spring baths. It leaves every Sunday, and every departure is guaranteed.',
    ],
    faqs: [
      {
        question: 'How many days do you need for a first trip to Japan?',
        answer:
          'Ten days is enough for the classic route: three nights in Tokyo, one in Hakone, three in Kyoto, one in Hiroshima and one in Osaka. That is how our Immersive Japan tour is planned. With two weeks you could add Nara, Kanazawa or the Japanese Alps.',
      },
      {
        question: 'Is a guided tour of Japan worth it?',
        answer:
          'It depends on how you like to travel. Japan is safe and easy to get around alone if you enjoy planning trains, hotels and reservations. A guided small-group tour suits you better if you want that arranged, and someone to explain the temples, food and customs as you go.',
      },
      {
        question: 'How can I choose a guided small-group trip to Japan with cultural experiences beyond the main tourist hubs?',
        answer:
          'Look for nights outside Tokyo, Kyoto and Osaka, a stay in a ryokan, and named activities such as a craft workshop or a tea ceremony. Then check the group size. Our 10-day Immersive Japan tour takes no more than 10 travelers and includes a ryokan night, a samurai experience, sushi making, a sumo show and a tea ceremony, with stops in Hakone, Hiroshima and Miyajima.',
      },
    ],
    overview: [
      'Japan packs an extraordinary amount into a small set of islands: neon-lit Tokyo, the temples and gardens of Kyoto, the deer park and giant Buddha of Nara, and Mount Fuji rising above lakes and tea fields.',
      'Old and new sit side by side. You can sleep in a ryokan with tatami floors and hot spring baths, ride the shinkansen bullet train between cities, and walk through the torii gates of a Shinto shrine a few minutes from a skyscraper district.',
      'Japanese food is famous well beyond sushi and ramen. Each region has its own specialties, from Osaka street food to Kyoto’s kaiseki dinners, and the trains, streets and convenience stores make it one of the easiest countries in Asia to travel in.',
    ],
    capital: 'Tokyo',
    currency: 'Japanese yen (JPY)',
    languages: 'Japanese; English signs are common on trains and in big cities',
    timeZone: 'UTC+9 all year (no daylight saving)',
    bestTime: 'March to May and October to November',
    bestTimeDetail: 'Spring brings cherry blossoms and autumn brings red maple leaves, with mild weather in both. Summer is hot and humid, and June is the rainy season in most of the country.',
    highlights: [
      { name: 'Tokyo', text: 'Shrines, markets, gardens and modern districts like Shibuya and Shinjuku.', image: { src: '/images/japan/tokyo.webp', alt: 'Tokyo Tower rising above the Tokyo skyline' } },
      { name: 'Kyoto', text: 'Over a thousand temples and shrines, including Fushimi Inari and Kinkaku-ji.', image: { src: '/images/japan/kyoto.webp', alt: 'Red gate and pagoda of Kiyomizu-dera temple in Kyoto' } },
      { name: 'Nara', text: 'Tōdai-ji’s giant bronze Buddha and the deer of Nara Park.', image: { src: '/images/japan/nara.webp', alt: 'Sika deer among stone lanterns in Nara Park' } },
      { name: 'Mount Fuji and Hakone', text: 'Lake views of Fuji, hot spring towns and mountain railways.', image: { src: '/images/japan/mount-fuji.webp', alt: 'Snow-capped Mount Fuji above a lake and forested hills' } },
      { name: 'Hiroshima and Miyajima', text: 'The Peace Memorial and the floating torii gate of Itsukushima Shrine.', image: { src: '/images/japan/miyajima.webp', alt: 'The floating torii gate of Itsukushima Shrine on Miyajima' } },
      { name: 'Osaka', text: 'Osaka Castle and the street food of Dōtonbori.', image: { src: '/images/japan/osaka.webp', alt: 'Osaka Castle among cherry blossoms' } },
    ],
    food: ['Sushi and sashimi', 'Ramen', 'Tempura', 'Okonomiyaki and takoyaki', 'Kaiseki dinner', 'Matcha and wagashi sweets'],
    tips: [
      'Tipping is not customary and can cause confusion; good service is included.',
      'Take your shoes off where you see a step up or slippers at the entrance: homes, ryokan, some temples and restaurants.',
      'Wash and rinse before getting into a shared onsen bath; some baths do not allow visible tattoos.',
      'Carry some cash: many small shops, temples and rural restaurants do not take cards.',
      'Keep your voice down and avoid phone calls on trains.',
    ],
  },

  egypt: {
    seoTitle: 'Small Group Egypt Tours: Up to 10 Guests, Local Guides',
    heading: 'Small group Egypt tours',
    intro: [
      'Our small group Egypt tours take up to 10 travelers from the pyramids of Giza to the temples of the Nile, led by licensed local guides. Alongside the famous sights, you cook and eat with a family in Cairo and sleep on a boat on the Nile.',
      'Choose a 9-day tour of Egypt, a 15-day journey through Egypt and Jordan, or a half-day visit to the pyramids. Groups average 6 to 8 travelers on our multi-day tours.',
    ],
    comparison: EGYPT_COMPARISON,
    faqs: [
      {
        question: 'Which Egypt tours combine the pyramids with authentic local experiences?',
        answer:
          'Our 9-day Immersive Egypt Tour and our 15-day Immersive Egypt & Jordan Premium Journey both visit the pyramids of Giza and the Grand Egyptian Museum, then spend time with a local family in Cairo for a cooking class and a homemade meal. Both also travel the Nile on a dahabia, with no more than 10 travelers.',
      },
      {
        question: 'How many days do you need for a first trip to Egypt?',
        answer:
          'Allow 8 to 10 days to see Cairo, Aswan, Abu Simbel, the Nile temples and Luxor. Our main Egypt tour takes 9 days and adds a day on the Red Sea. With 15 days you can also visit Jordan.',
      },
      {
        question: 'How do I compare guided Egypt tours?',
        answer:
          'Compare the route, the number of nights on the Nile and the type of boat, the maximum group size, the guide, the local experiences, and what the price includes. Check entrance fees and domestic flights in particular, because these are common extras.',
      },
      {
        question: 'What are the best small group Egypt tours for first-time visitors?',
        answer:
          'A first trip should include Cairo, a few nights on the Nile and Luxor. Our 9-day Egypt tour covers these and Abu Simbel. If you are only passing through Cairo, the half-day pyramids visit is enough for the highlights of Giza.',
      },
      {
        question: 'Where can I find a small group Egypt itinerary with expert local guides?',
        answer:
          'This page has one: a 9-day outline from Cairo to Aswan, Luxor and the Red Sea, led by a licensed guide. In Egypt, ask any company whether the guide is a licensed Egyptologist or tour guide, and whether they stay with you between cities.',
      },
      {
        question: 'What should be included in a well-organized immersive Egypt tour?',
        answer:
          'At least a licensed guide, site tickets, transport between cities and a clearly described Nile boat. For a trip to be immersive, it should also name real contact with local people, such as a shared meal or a cooking class.',
      },
    ],
    overview: [
      'Egypt’s history runs for more than 5,000 years along the Nile. The Pyramids of Giza and the Sphinx stand at the edge of Cairo, and the Grand Egyptian Museum holds the treasures of Tutankhamun.',
      'Upriver, Luxor has the temples of Karnak and the Valley of the Kings, and a Nile cruise links them to the temples of Edfu, Kom Ombo and Aswan. Abu Simbel sits far to the south near the border with Sudan.',
    ],
    capital: 'Cairo',
    currency: 'Egyptian pound (EGP)',
    languages: 'Arabic; English is common in tourist areas',
    timeZone: 'UTC+2 (UTC+3 in summer)',
    bestTime: 'October to April',
    bestTimeDetail: 'Warm days and cool nights. Summer is extremely hot, especially in Luxor and Aswan.',
    highlights: [
      { name: 'Pyramids of Giza', text: 'The Great Pyramid, the Sphinx and the Giza plateau.',
        tours: [{ slug: 'immersive-egypt', label: 'Immersive Egypt Tour' }, { slug: 'cairo-old-town-walking-tour-with-local-guide', label: 'Giza Pyramids & Sphinx Half-Day Tour' }],
      },
      { name: 'Grand Egyptian Museum', text: 'The new museum near the pyramids, home to Tutankhamun’s treasures.' },
      { name: 'Luxor', text: 'Karnak, Luxor Temple and the tombs of the Valley of the Kings.' },
      { name: 'Nile cruise', text: 'Temples at Edfu and Kom Ombo between Luxor and Aswan.' },
      { name: 'Abu Simbel', text: 'Ramses II’s colossal rock temples.',
        tours: [{ slug: 'immersive-egypt', label: 'Immersive Egypt Tour' }, { slug: 'immersive-egypt-jordan', label: 'Immersive Egypt & Jordan' }],
      },
    ],
    food: ['Koshari', 'Ful medames', 'Ta’ameya (Egyptian falafel)', 'Molokhia'],
    tips: [
      'Tipping (baksheesh) is expected for many small services; carry small notes.',
      'Dress modestly, especially outside resorts and when visiting mosques.',
    ],
  },

  morocco: {
    seoTitle: 'Small Group Morocco Tours: Up to 10 Guests',
    heading: 'Small group Morocco tours',
    intro: [
      'Our small group Morocco tour takes up to 10 travelers from Casablanca to Marrakech in 12 days with a licensed local guide. It pairs well-known places such as Fes, Chefchaouen and the Sahara with quieter ones: the mountain town of Midelt, the oasis of Tinghir and the villages of the Dades Valley.',
      'You also spend time with local people: lunch with a family in Rabat, a cooking class in a riad in Fes and dinner with Amazigh hosts in the Middle Atlas.',
    ],
    comparison: MOROCCO_COMPARISON,
    faqs: [
      {
        question: 'Which small-group tours in Morocco pair well-known sights with visits to less-traveled destinations?',
        answer:
          'Our 12-day Immersive Morocco Tour does, with a maximum of 10 travelers. It visits Casablanca, Chefchaouen, Fes, the Sahara at Merzouga, Ait Benhaddou and Marrakech, and also stops in less-traveled places such as Midelt, Tinghir and the Dades Valley.',
      },
      {
        question: 'How many days do you need in Morocco?',
        answer:
          'Allow 10 to 12 days to see the northern cities, the Sahara and Marrakech without rushing, because the drives across the Atlas Mountains are long. With a week, choose either the north or Marrakech and the south.',
      },
      {
        question: 'Does the Morocco tour include a night in the Sahara?',
        answer:
          'Yes. On day 7 you ride camels at sunset to a camp in the dunes near Merzouga, with dinner and live music. The camel ride, the camp and dinner are included in the price.',
      },
      {
        question: 'What is included in the Morocco tour?',
        answer:
          'Hotels with daily breakfast, a night in a desert camp, private transport, an officially licensed, English-speaking local guide, entrance fees and an airport transfer on arrival in Casablanca. International flights, travel insurance, visa fees and tips are not included.',
      },
      {
        question: 'How should I compare Morocco with other North Africa small-group tours?',
        answer:
          'Morocco has the widest mix of cities, mountains and desert, but needs more days on the road. Egypt is stronger for ancient monuments, and Tunisia is easier to fit into a week. Compare driving hours as well as sights.',
      },
    ],
    overview: [
      'Morocco brings together the Atlas Mountains, the Sahara and centuries-old medinas full of craftsmen, spice stalls and riads.',
      'Marrakech, Fes and Chefchaouen each have a distinct character, and a night in a Saharan camp is a highlight of many trips.',
    ],
    capital: 'Rabat',
    currency: 'Moroccan dirham (MAD)',
    languages: 'Arabic and Tamazight (Berber); French is widely spoken',
    timeZone: 'UTC+0 all year',
    bestTime: 'March to May and September to November',
    bestTimeDetail: 'Comfortable temperatures in the cities and desert. Summer is very hot inland; winter nights in the desert and mountains are cold.',
    highlights: [
      { name: 'Marrakech', text: 'Jemaa el-Fnaa square, the souqs and palace gardens.' },
      { name: 'Fes', text: 'One of the largest car-free medinas in the world, with its tanneries.' },
      { name: 'Sahara at Merzouga', text: 'Camel rides and a night under the stars in the dunes.' },
      { name: 'Chefchaouen', text: 'The blue-washed town in the Rif Mountains.' },
    ],
    food: ['Tagine', 'Couscous', 'Pastilla', 'Mint tea'],
    tips: [
      'Bargaining is expected in the souqs.',
      'Ask before photographing people.',
    ],
  },

  tunisia: {
    faqs: [
      {
        question: 'What makes Tunisia a good choice among North Africa small-group tours?',
        answer:
          'Distances are short, so in about a week you can see Roman cities, Islamic heritage and the edge of the Sahara. It is also less crowded than Egypt or Morocco. Our tour takes 8 days with a licensed local guide.',
      },
    ],
    overview: [
      'Tunisia is a small country with a lot of history: the ruins of Carthage, the great Roman amphitheater of El Jem and the holy city of Kairouan.',
      'It also has white-and-blue Sidi Bou Said, Mediterranean beaches and the edge of the Sahara.',
    ],
    capital: 'Tunis',
    currency: 'Tunisian dinar (TND)',
    languages: 'Arabic; French is widely spoken',
    timeZone: 'UTC+1 all year',
    bestTime: 'March to May and September to November',
    bestTimeDetail: 'Warm and comfortable for touring ruins and the desert.',
    highlights: [
      { name: 'Carthage', text: 'The remains of Hannibal’s city and Roman Carthage.' },
      { name: 'El Jem', text: 'One of the largest Roman amphitheaters ever built.' },
      { name: 'Sidi Bou Said', text: 'A clifftop village of blue doors above the sea.' },
      { name: 'Medina of Tunis', text: 'Souqs and mosques in a UNESCO-listed old city.' },
    ],
    food: ['Couscous', 'Brik (crisp filled pastry)', 'Harissa', 'Mint tea with pine nuts'],
    tips: ['Dress modestly away from beach resorts.'],
  },

  kenya: {
    faqs: [
      {
        question: 'Which Kenya tours combine wildlife with local culture?',
        answer:
          'Choose one that names a community visit in the itinerary. Our 8-day safari goes to a Maasai village as well as Amboseli, Lake Naivasha, Lake Nakuru and the Maasai Mara.',
      },
    ],
    overview: [
      'Kenya is one of Africa’s classic safari countries. The Masai Mara is famous for big cats and, from about July to October, the Great Migration of wildebeest and zebra.',
      'Other parks such as Lake Nakuru and Amboseli add rhinos, flamingos and herds of elephants beneath Kilimanjaro.',
    ],
    capital: 'Nairobi',
    currency: 'Kenyan shilling (KES)',
    languages: 'Swahili and English',
    timeZone: 'UTC+3 all year',
    bestTime: 'July to October, or January and February',
    bestTimeDetail: 'The dry seasons are best for game viewing; the Great Migration is usually in the Masai Mara from July to October.',
    highlights: [
      { name: 'Masai Mara', text: 'Lions, cheetahs, leopards and the Great Migration.' },
      { name: 'Lake Nakuru', text: 'Rhinos, flamingos and Rothschild’s giraffes.' },
      { name: 'Great Rift Valley', text: 'Escarpment views and lakes.' },
      { name: 'Nairobi', text: 'The elephant orphanage and the Giraffe Centre.' },
    ],
    food: ['Nyama choma (grilled meat)', 'Ugali', 'Sukuma wiki (greens)', 'Kenyan tea and coffee'],
    tips: [
      'Pack neutral-colored clothing for game drives and a warm layer for early mornings.',
      'Check vaccination and malaria advice with a travel clinic before you go.',
    ],
  },
};

export function destinationGuide(id: string): DestinationGuide | undefined {
  return DESTINATION_GUIDES[id];
}

export interface DestinationFaq {
  question: string;
  answer: string;
}

/** Short FAQ built from the guide; the same text is on the page and in FAQPage schema. */
export function destinationFaqs(name: string, guide: DestinationGuide): DestinationFaq[] {
  return [
    ...(guide.faqs || []),
    {
      question: `How big are the groups on your ${name} tours?`,
      answer: `Every ${name} tour is capped at 10 travelers, with an average of 6 to 8. Each tour is led by licensed local guides, and the inclusions list on every tour page shows how guiding works day by day.`,
    },
    {
      question: `When is the best time to visit ${name}?`,
      answer: `${guide.bestTime}. ${guide.bestTimeDetail}`,
    },
    {
      question: `What currency is used in ${name}?`,
      answer: `The currency is the ${guide.currency.replace(/^(?:the )?/i, '')}. Cards are accepted in cities and hotels; carry some cash for markets, small shops and tips.`,
    },
    {
      question: `What language is spoken in ${name}?`,
      answer: `${guide.languages}.`,
    },
    {
      question: `What are the top places to visit in ${name}?`,
      answer: `${guide.highlights.map((h) => h.name).join(', ')}.`,
    },
    {
      question: `Do I need a visa to visit ${name}?`,
      answer: `It depends on your nationality, and the rules change. Check the official government or embassy website for ${name} before you book flights. Your passport should be valid for at least six months beyond your travel dates.`,
    },
  ];
}

/** Journal tags that mean a country, besides its id and lowercase name. */
const COUNTRY_TAG_ALIASES: Record<string, string[]> = {
  turkiye: ['turkey', 'türkiye'],
  uae: ['united arab emirates', 'emirates', 'dubai'],
  bosnia: ['bosnia and herzegovina'],
};

/** Lowercase journal tags that point a post at this destination. */
export function destinationTags(id: string, name: string): string[] {
  return [id, name.toLowerCase(), ...(COUNTRY_TAG_ALIASES[id] || [])];
}

interface TaggedPost {
  title: string;
  tags?: string[] | null;
  status?: string | null;
  published_at?: string | null;
}

/**
 * Published journal articles tagged with a destination: articles that name
 * the country in their title first, then the rest, newest first in each.
 */
export function destinationArticles<T extends TaggedPost>(id: string, name: string, posts: T[]): T[] {
  const tags = new Set(destinationTags(id, name));
  const nameLower = name.toLowerCase();
  const published = (p: T) => !p.status || p.status === 'published' || p.status === 'publish';
  return posts
    .filter((p) => published(p) && (p.tags || []).some((t) => tags.has(t.toLowerCase().trim())))
    .sort((a, b) => {
      const aNamed = a.title.toLowerCase().includes(nameLower) ? 0 : 1;
      const bNamed = b.title.toLowerCase().includes(nameLower) ? 0 : 1;
      return aNamed - bNamed || (b.published_at || '').localeCompare(a.published_at || '');
    });
}

/** Destination ids an article is tagged with, for the link back from the article. */
export function articleDestinationIds(tags: string[] | null | undefined, countries: Array<{ id: string; name: string }>): string[] {
  const lower = new Set((tags || []).map((t) => t.toLowerCase().trim()));
  return countries.filter((c) => destinationTags(c.id, c.name).some((t) => lower.has(t))).map((c) => c.id);
}
