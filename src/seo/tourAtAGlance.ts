/**
 * "Trip at a glance": a 40 to 60 word summary at the top of each tour page,
 * written to be quoted whole (by readers, search snippets and AI answers).
 *
 * Each one says how long the trip is, where it goes, what stands out, what is
 * included and who it suits, using only facts from the tour's own data in
 * toursData.ts. No prices: they change with deals and departures. When a
 * tour's itinerary changes, update its entry here too.
 */
export const TOUR_AT_A_GLANCE: Record<string, string> = {
  // Istanbul day tours
  'istanbul-small-group-city-and-secret-streets-tour-with-guide':
    "A 5-hour guided walk through Istanbul's old city for up to 10 people. You pass Hagia Sophia, the Blue Mosque, the Hippodrome and Topkapı Palace, follow quiet back streets such as Soğukçeşme Sokak, and finish at the Spice Bazaar. The tour explains the sights from outside rather than going in. Easy pace, runs six days a week.",
  'istanbul-topkapi-palace-and-harem-guided-tour':
    'A 2-hour small-group tour of Topkapı Palace and its Harem with an English-speaking guide, for up to 10 people. The walk starts near Sultanahmet, passes Soğukçeşme Sokak, Gülhane Park and Hagia Irene, then covers the palace courtyards and the Harem. Entry tickets come with the all-inclusive option. Easy pace, runs six days a week.',
  'istanbul-kick-start-tour-first-time-visitor-essentials':
    "A 2-hour orientation walk in Sultanahmet for people who have just arrived in Istanbul. A local guide shows the key sights, explains how the city works and answers questions, and you get a city map. It ends at the Pudding Shop, where you can plan the rest of your stay over tea. Up to 10 people.",
  'topkapi-palace-with-harem-blue-mosque-guided-tour':
    'A 4-hour guided tour of two Sultanahmet landmarks: the Blue Mosque and Topkapı Palace, including the Harem. The route also passes Sultanahmet Square, Soğukçeşme Sokak and Hagia Sophia. A professional guide leads a small group of up to 10 and tells the stories behind each building. Easy pace, runs six days a week.',
  'multi-cultural-istanbul-galata-tower-fener-and-balat-golden-horn-by-ferry':
    "A 4-hour walk through multicultural Istanbul, starting at Galata Tower and the Jewish Museum. You see the Kamondo Stairs and Arap Mosque, take a ferry up the Golden Horn, then explore Fener and Balat, the Ecumenical Patriarchate, the Bulgarian St Stephen's Church and the old city walls. Ferry, tram and bus fares included. Up to 10 people.",
  'best-of-istanbul-basilica-cistern-blue-mosque-grand-bazaar':
    "A 3-hour guided walk through Sultanahmet, Istanbul's old town, for up to 10 people. You go down into the Basilica Cistern, visit the Blue Mosque, cross the Hippodrome, pass Hagia Sophia and end in the Grand Bazaar. The guide keeps you clear of touts and crowds. Cistern tickets come with the all-inclusive option.",
  'istanbul-modern-city-walking-taksim-to-galata-with-secret-passages':
    "A 3-hour walk from Taksim Square down İstiklal Street to Galata, through Beyoğlu's 19th-century arcades such as Çiçek Pasajı and Hazzopulo Passage. Stops include Hagia Triada Church, St Anthony of Padua, the Pera Museum area, Galata Tower and the Kamondo Stairs. A professional guide leads a small group of up to 10.",
  'byzantium-hagia-sophia-and-basilica-cistern-shared-tour':
    "A 2.5-hour small-group tour of Istanbul's two great Byzantine sites, Hagia Sophia and the Basilica Cistern, with a licensed English-speaking guide. The guide helps you buy tickets at the start, then explains how each was built and used over 1,500 years. Relaxed pace, easy walking, runs six days a week.",
  'sunrise-walking-tour-of-istanbul-with-traditional-breakfast':
    "A 6-hour early-morning walk through Istanbul's historic centre, starting in Sultanahmet Square before the crowds arrive. A local guide leads you to quiet viewpoints at sunrise, then you sit down to a traditional Turkish breakfast. Transport is included. Groups of up to 10, moderate walking, best in spring and autumn.",

  // Day tours elsewhere
  'cairo-old-town-walking-tour-with-local-guide':
    'A private 4-hour tour of the Giza plateau with hotel pickup and drop-off in Cairo or Giza. A local guide takes you to the Great Pyramids, the Great Sphinx and the Valley Temple, then a panoramic photo stop. There are no shopping stops and no hidden costs. Light walking, runs daily, year-round.',
  'pure-ephesus-shore-excursion-avoid-the-carpet-leather-factory-stops':
    "A 4-hour shore excursion from Kuşadası cruise port to ancient Ephesus, with a licensed local guide and private air-conditioned transport. You can add the House of the Virgin Mary or Şirince village. There are no carpet or leather factory stops, and the port return is guaranteed on time. Up to 10 people, light walking.",

  // Türkiye multi-day tours
  'immersive-eastern-turkiye':
    'A 10-day food and culture tour of eastern Türkiye for up to 10 people. From Istanbul you fly to Gaziantep, then travel through Adıyaman, Göbekli Tepe and Şanlıurfa to Mardin, Van and Kars, ending at the ruins of Ani. It includes 9 hotel nights, regional meals, a lunch with a local family and two domestic flights.',
  'hike-bike-kayak-in-kas-turkey':
    "A 7-day active holiday based in Kaş on Türkiye's Mediterranean coast, for up to 10 people. You sea kayak over the sunken city of Kekova, mountain bike, try diving, visit Xanthos, Letoon and Saklıkent Gorge, and hike from Apollonia to Aperlai. Six nights in a boutique hotel, daily breakfast and all equipment included.",
  'immersive-aegean-turkiye-culinary-cultural-tour':
    'A 7-day food and history tour of western Türkiye for up to 10 people. It runs from Istanbul to Gallipoli and Troy, then to Ephesus for a cooking class, Pamukkale and Antalya on the Mediterranean, with a flight back to Istanbul. Boutique hotels, local meals, a private air-conditioned minibus and an experienced guide are included.',
  'seven-churches-turkey':
    'A 10-day Christian heritage tour of Türkiye for up to 10 people. It visits Byzantine Istanbul and Nicaea, then all Seven Churches of Revelation: Pergamon, Thyatira, Sardis, Philadelphia, Laodicea, Ephesus and Smyrna (Izmir), plus Hierapolis at Pamukkale. A professional guide, private transport, site entry, hotels with breakfast and a domestic flight are included.',
  'shortbreak-eastern-turkiye':
    "A 6-day tour of southeast Türkiye for up to 10 people. After a day in Istanbul you fly to Gaziantep for baklava, lunch with a family in Adıyaman, see Göbekli Tepe, the world's oldest known temple, and spend an evening in Şanlıurfa's old town. Boutique hotels, local meals, domestic flights and a guide are included.",
  'immersive-western-turkiye':
    'A 10-day luxury tour of Türkiye for up to 10 people. It combines Istanbul and a private Bosphorus sunset yacht, Bodrum, Ephesus, Aphrodisias and Pamukkale, then Cappadocia with a valley hike and a hot air balloon flight. Premium hotels with butler service, Michelin-listed dining, spa treatments and first-class domestic flights are included.',
  'immersive-eastern-western-turkey':
    'A 14-day tour across Türkiye from west to east for up to 10 people. It covers Istanbul, Gallipoli, Troy, Ephesus with a cooking class, Antalya, Konya and Cappadocia, then Gaziantep, Göbekli Tepe and Şanlıurfa. Handpicked boutique hotels, a tour leader throughout, local guides at sites, local meals and the flight back to Istanbul are included.',
  'istanbul-short-break-tour':
    'A 3-day guided break in Istanbul for up to 10 people. Day one covers Topkapı Palace, the Blue Mosque and the Hippodrome, day two a Bosphorus boat trip and the Balat district, and day three Dolmabahçe Palace and modern Istanbul. A licensed guide, transport and entrance tickets are included. Suits a first visit.',
  'cappadocia-hiking-adventure':
    "A 7-day hiking holiday in Cappadocia for up to 10 people. Five guided day hikes of 6 to 14 km cover Red and Rose Valleys, Love Valley, Ihlara Valley, Pigeon Valley and Ortahisar's hidden valley, past cave churches and fairy chimneys. Six nights in a 3-star hotel, a private bus and a local guide are included.",
  'lycian-way-hike-in-turkey':
    "A 7-day hike on Türkiye's Lycian Way for up to 10 people. Starting from Fethiye, you walk four stages of 10 to 12 km from Ovacık to Faralya, Kabak, Alinca and Sidyma, with luggage carried for you, then spend a full day on a private boat in Kekova. Lodging, breakfasts, dinners and a hiking guide are included.",
  '6-day-istanbul-adventure-culture-nature-sea':
    "A 6-day active stay in Istanbul for up to 10 people. You follow architect Sinan's mosques including Süleymaniye, try a Turkish hamam, cycle on Büyükada in the Princes' Islands, sea kayak on the Bosphorus and hike in Belgrad Forest. A boutique hotel, arrival transfer, Ottoman welcome dinner, guides and all equipment are included.",
  'immersive-all-turkiye-culinary-cultural-tour':
    "An 18-day food and culture tour of the whole of Türkiye for up to 10 people. It runs from Istanbul, Gallipoli, Troy and Ephesus to Antalya, Konya and Cappadocia, then east to Gaziantep, Göbekli Tepe, Şanlıurfa, Mardin, Van and Kars. Hotels with breakfast, regional meals, a family lunch, a guide throughout and a domestic flight are included.",
  'immersive-western-turkiye-tour-gallipoli-dalyan-aphrodisias':
    'A 10-day food and history tour of western and central Türkiye for up to 10 people. It covers Istanbul, Gallipoli and Troy, Ephesus with a cooking class, Antalya, Konya and Çatalhöyük, then Cappadocia with dinner at a local family home. Boutique hotels, local meals, a private minibus and an experienced guide are included.',
  'turkiye-by-rail':
    'A 10-day rail journey across eastern Türkiye for up to 10 people. You take the high-speed train from Istanbul to Ankara, an overnight train to Divriği with its UNESCO-listed mosque, then travel to Trabzon and Sümela Monastery, Erzurum and Kars, with the train from Erzurum to Kars. Boutique hotels, breakfasts, some dinners and guides are included.',
  'western-turkiye-by-rail':
    'A 10-day rail tour of western Türkiye for 1 to 10 people. It runs from Istanbul by high-speed train to Ankara, then Cappadocia, Konya and an overnight train towards Ephesus, followed by Pamukkale, Troy and Gallipoli before returning to Istanbul. Hotels, breakfasts, some dinners, trains, a private bus, entrance fees and local guides are included.',

  // Multi-day tours beyond Türkiye
  'immersive-japan':
    'A 10-day small group tour of Japan for up to 10 people, from Tokyo to Hakone, Kyoto, Hiroshima, Miyajima and Osaka. It includes a samurai experience, a market visit with sushi making, a sumo show, a tea ceremony, a ryokan night, bullet train tickets and daily breakfast. It suits first-time visitors and departs every Sunday.',
  'immersive-classic-vietnam':
    'A 10-day tour of Vietnam from north to south for up to 10 people. It covers Hanoi, an overnight cruise in Lan Ha Bay with sea kayaking, imperial Hue, Da Nang, Hoi An, Ho Chi Minh City with the Cu Chi tunnels, and the Mekong Delta. 4-star hotels, two domestic flights, private transport and an English-speaking guide are included.',
  'immersive-kenya-safari':
    'An 8-day private safari in Kenya for up to 10 people. It starts in Nairobi at the Sheldrick elephant orphanage and the Giraffe Centre, then game drives in Amboseli, Lake Naivasha, Lake Nakuru and a full day in the Maasai Mara. A pop-up roof Land Cruiser, park fees, a safari guide, accommodation and meals as listed are included.',
  'immersive-sri-lanka-tour':
    "A 10-day tour of Sri Lanka for up to 10 people. It covers the ancient cities of the Cultural Triangle and Polonnaruwa, Kandy, the scenic train to Ella and the Nine Arches Bridge, a wildlife safari, then the south coast at Mirissa, Galle's Dutch fort and Bentota. A chauffeur guide, breakfasts and airport transfers are included.",
  'immersive-jordan':
    'A 7-day small-group tour of Jordan for up to 10 people. It runs from Amman to Roman Jerash and Ajloun Castle, with a cooking class, then a night in a Bedouin camp in Wadi Rum, a full day in Petra, Shobak Castle, a float in the Dead Sea and a free day in Amman. Hotels, transport, a licensed local guide and entry fees are included.',
  'immersive-egypt-jordan':
    "A 15-day tour of Egypt and Jordan for up to 10 people. In Egypt: Cairo and the Grand Egyptian Museum, a Nile cruise with Abu Simbel, Edfu and Karnak, the Valley of the Kings and a Red Sea boat day. In Jordan: Amman, Jerash, Wadi Rum, Petra and the Dead Sea. Hotels, the cruise and domestic flights are included.",
  'immersive-transylvania':
    "A 10-day tour from Budapest to Sofia for up to 10 people, centred on Romania's Transylvania. It covers Maramureș wooden churches, Bucovina's painted monasteries including Voroneț, Sighișoara, Biertan, Brașov and Bran Castle, then Bulgaria's rock-hewn churches of Ivanovo, Veliko Tarnovo and Sofia's Boyana Church. Best from May to October.",
  'immersive-tunisia':
    "An 8-day tour of Tunisia for up to 10 people. It takes in Carthage, Sidi Bou Said and the Bardo Museum, the Roman cities of Dougga and Bulla Regia, Matmata, a Sahara night at Ksar Ghilane, Douz and the Tozeur oases, then Kairouan, Sbeitla and El Jem's amphitheatre. Hotels, transport, a guide and entrance fees are included.",
  'immersive-morocco':
    "A 12-day tour of Morocco for up to 10 people. It runs from Casablanca and Rabat to blue Chefchaouen and two days in Fes, over the Atlas to a Sahara camel ride and desert camp at Merzouga, then Todra Gorge, the Dades Valley, Ait Benhaddou and Marrakech. Hotels with breakfast, private transport and a licensed local guide are included.",
  'immersive-balkans':
    'A 10-day tour through five Balkan countries for up to 10 people. It starts in Budapest and Pécs, then Belgrade, a hiking day in Tara National Park, Sarajevo and Mostar, and the Adriatic coast at Split, Dubrovnik and Kotor. Boutique hotels, all breakfasts, a private minibus, an experienced guide and listed entrance fees are included.',
  'immersive-georgia-armenia-azerbaijan':
    "A 10-day tour of Armenia, Georgia and Azerbaijan for up to 10 people. It covers Yerevan, Geghard and the Haghpat and Sanahin monasteries, wine country in Kakheti, Tbilisi, Kazbegi, Gori and the cave town of Uplistsikhe, and Baku's walled old city. Boutique hotels, all breakfasts, three dinners, a cooking class and a licensed local guide are included.",
  'immersive-egypt':
    'A 9-day tour of Egypt for up to 10 people. It starts in Cairo with the pyramids and the Grand Egyptian Museum, then a Nile cruise from Aswan takes in Abu Simbel, Kom Ombo, Edfu and Karnak, the Valley of the Kings, and a Red Sea boat day at Hurghada. Hotels, the cruise, two domestic flights and a licensed guide are included.',
  'immersive-oman-emirates':
    'A 10-day tour of Oman and the United Arab Emirates for up to 10 people. In Oman: Muscat, Jebel Akhdar, Nizwa, a Wahiba Sands desert stay, Wadi Bani Khalid, the coast at Ras al Jinz and the Bimmah Sinkhole. Then Dubai and Abu Dhabi. Hotels, breakfasts, a private minibus, a licensed local guide and an Omani family dinner are included.',
};

/** The tour's "Trip at a glance" summary, if one has been written. */
export function tourAtAGlance(slug: string): string | undefined {
  return TOUR_AT_A_GLANCE[slug];
}
