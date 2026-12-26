/**
 * Meta descriptions (and og/twitter descriptions, schema and Markdown summaries)
 * for tour pages, by slug.
 *
 * Written so search results show them whole: one or two complete sentences of
 * about 140 to 155 characters, naming the places, the length and the group
 * size. No prices: they change with deals and departures. Keep them true to the
 * tour's itinerary in toursData.ts. A tour without an entry falls back to its
 * own summary, shortened (see tourDescription in routeMeta.ts).
 */
export const TOUR_SEO_DESCRIPTIONS: Record<string, string> = {
  // Day tours
  'istanbul-small-group-city-and-secret-streets-tour-with-guide':
    "5-hour walk through Istanbul's old city: Hagia Sophia, the Blue Mosque, the Hippodrome, back streets and the Spice Bazaar, with a local guide. Max 10.",
  'istanbul-kick-start-tour-first-time-visitor-essentials':
    'A 2-hour Sultanahmet walk for first-time visitors: key sights, local tips and how the city works, ending at the Pudding Shop. Small group, max 10.',
  'best-of-istanbul-basilica-cistern-blue-mosque-grand-bazaar':
    "3-hour guided walk of Istanbul's old town: the Basilica Cistern, Blue Mosque, Hippodrome and Grand Bazaar, without the touts. Small group, max 10.",
  'istanbul-modern-city-walking-taksim-to-galata-with-secret-passages':
    "3-hour walk from Taksim Square down İstiklal Street to Galata, through Beyoğlu's hidden arcades, churches and passages with a local guide. Max 10.",
  'byzantium-hagia-sophia-and-basilica-cistern-shared-tour':
    'A 2.5-hour small-group tour of Hagia Sophia and the Basilica Cistern with a licensed local guide, at a relaxed pace with help on tickets. Max 10.',
  'multi-cultural-istanbul-galata-tower-fener-and-balat-golden-horn-by-ferry':
    "4-hour walk from Galata Tower and the Kamondo Stairs, then a Golden Horn ferry to Fener and Balat's churches and old city walls. Fares included. Max 10.",
  'cairo-old-town-walking-tour-with-local-guide':
    'A 4-hour tour of the Giza Pyramids, the Great Sphinx and the Valley Temple with a local guide, hotel pickup and drop-off, and no shopping stops.',

  // Türkiye multi-day tours
  'immersive-eastern-turkiye':
    '10-day food and culture tour of eastern Türkiye: Gaziantep, Göbekli Tepe, Şanlıurfa, Mardin, Van, Kars and the ruins of Ani. Small group, max 10.',
  'hike-bike-kayak-in-kas-turkey':
    '7-day active trip in Kaş: kayak over sunken Kekova, mountain bike, dive, hike to Aperlai and see Xanthos and Saklıkent Gorge. Small group, max 10.',
  'immersive-aegean-turkiye-culinary-cultural-tour':
    '7-day food and history tour of western Türkiye: Istanbul, Gallipoli, Troy, Ephesus with a cooking class, Pamukkale and Antalya. Small group, max 10.',
  'seven-churches-turkey':
    '10-day tour of the Seven Churches of Revelation: Pergamon, Thyatira, Sardis, Philadelphia, Laodicea, Ephesus and Smyrna, plus Nicaea. Max 10.',
  'shortbreak-eastern-turkiye':
    '6-day tour of southeast Türkiye: Göbekli Tepe, Mount Nemrut, Gaziantep baklava and Şanlıurfa old town, starting in Istanbul. Small group, max 10.',
  'immersive-western-turkiye':
    'A 10-day luxury Türkiye tour: Istanbul, a Bosphorus cruise, Bodrum, Ephesus, Pamukkale and a Cappadocia balloon flight. Small group, max 10.',
  'immersive-eastern-western-turkey':
    '14-day tour of east and west Türkiye: Istanbul, Gallipoli, Troy, Ephesus, Antalya, Konya, Cappadocia, Göbekli Tepe and Şanlıurfa. Max 10 guests.',
  'istanbul-short-break-tour':
    "3 days in Istanbul with a licensed guide: Topkapı Palace, the Blue Mosque, a Bosphorus boat trip, Balat and Dolmabahçe Palace. Small group, max 10.",
  'cappadocia-hiking-adventure':
    "7-day Cappadocia hiking tour: Red, Rose, Love, Pigeon and Ihlara valleys on 6 to 14 km day hikes past cave churches and villages. Max 10 guests.",
  'lycian-way-hike-in-turkey':
    "7-day Lycian Way hike from Ovacık to Faralya, Kabak and Sidyma on 10 to 12 km days, ending with a private boat trip in Kekova. Max 10 guests.",
  '6-day-istanbul-adventure-culture-nature-sea':
    "6 active days in Istanbul: Sinan's mosques and a hamam, cycling the Princes' Islands, kayaking the Bosphorus and hiking Belgrad Forest. Max 10.",
  'immersive-all-turkiye-culinary-cultural-tour':
    "18-day food and culture tour of all Türkiye, from Istanbul, Ephesus and Cappadocia to Göbekli Tepe, Mardin and Kars, with local tastings. Max 10.",
  'immersive-western-turkiye-tour-gallipoli-dalyan-aphrodisias':
    '10-day tour of western and central Türkiye: Istanbul, Gallipoli, Troy, Ephesus, Antalya, Konya and Cappadocia, with food tastings. Max 10 guests.',
  'turkiye-by-rail':
    'A 10-day rail journey across Türkiye: high-speed train to Ankara, an overnight train to Divriği, Trabzon and Sümela, Erzurum and Kars. Max 10.',
  'western-turkiye-by-rail':
    'A 10-day rail tour of western Türkiye: Istanbul, high-speed train to Ankara, Cappadocia, an overnight train, Ephesus, Pamukkale and Gallipoli.',

  // Multi-day tours beyond Türkiye
  'immersive-japan':
    'A 10-day small group Japan tour: samurai and sushi experiences in Tokyo, Mount Fuji views, a ryokan night, Kyoto, Hiroshima and Osaka. Max 10.',
  'immersive-classic-vietnam':
    'A 10-day Vietnam tour from Hanoi to the Mekong Delta: a Lan Ha Bay cruise, imperial Hue, Hoi An, the Cu Chi tunnels and Ho Chi Minh City. Max 10.',
  'immersive-kenya-safari':
    '8-day Kenya safari: Nairobi, game drives in Amboseli, Lake Naivasha, Lake Nakuru and a full day in the Masai Mara. Small group of up to 10 guests.',
  'immersive-sri-lanka-tour':
    "10-day Sri Lanka tour: ancient cities of the Cultural Triangle, Kandy, the train through tea country to Ella, a wildlife safari and the south coast.",
  'immersive-jordan':
    '7-day Jordan tour from Amman to Jerash, Wadi Rum and Petra, with a night in a Bedouin desert camp and a float in the Dead Sea. Small group, max 10.',
  'immersive-egypt-jordan':
    '15-day Egypt and Jordan tour: Cairo and the pyramids, a Nile cruise to Abu Simbel and Karnak, the Red Sea, Wadi Rum, Petra and the Dead Sea. Max 10.',
  'immersive-transylvania':
    "10-day tour from Budapest to Sofia: Maramureș, Bucovina's painted monasteries, Sighișoara, Brașov, Bran Castle and Veliko Tarnovo. Max 10 guests.",
  'immersive-tunisia':
    '8-day Tunisia tour: Carthage, Sidi Bou Said, Roman Dougga, the Sahara at Ksar Ghilane and Douz, the Tozeur oases and Kairouan. Small group, max 10.',
  'immersive-morocco':
    "12-day Morocco tour: Casablanca, Rabat, Chefchaouen, Fes, a Sahara night in Merzouga, Todra Gorge, Ait Benhaddou and Marrakech. Max 10 guests.",
  'immersive-balkans':
    '10-day Balkans tour from Budapest to Kotor: Belgrade, Tara National Park, Sarajevo, Mostar, Split and Dubrovnik. Small group of up to 10 guests.',
  'immersive-georgia-armenia-azerbaijan':
    "10-day Caucasus tour from Yerevan to Baku: Geghard and Haghpat monasteries, Kakheti wine country, Tbilisi and Baku's walled old city. Max 10.",
  'immersive-egypt':
    "9-day Egypt tour: the Giza Pyramids and the Grand Egyptian Museum, a Nile cruise with Abu Simbel and Karnak, and the Valley of the Kings. Max 10.",
  'immersive-oman-emirates':
    '10-day Oman and UAE tour: Muscat, Jebel Akhdar, Nizwa, a Wahiba Sands desert night, Wadi Bani Khalid, then Dubai and Abu Dhabi. Max 10 guests.',
};
