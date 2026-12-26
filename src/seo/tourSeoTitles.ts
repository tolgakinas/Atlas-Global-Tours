/**
 * Search titles (<title>, og:title) for tour pages, by slug.
 *
 * The tour's own title stays the page heading. These are shorter so Google
 * shows them in full (about 60 characters with " | Atlas Global Tours"), and
 * they lead with what people search for: the place, the kind of trip and the
 * length. A tour without an entry uses its own title.
 */
export const TOUR_SEO_TITLES: Record<string, string> = {
  // Day tours
  'istanbul-small-group-city-and-secret-streets-tour-with-guide': 'Istanbul Old City & Secret Streets Tour',
  'istanbul-topkapi-palace-and-harem-guided-tour': 'Topkapı Palace & Harem Guided Tour',
  'istanbul-kick-start-tour-first-time-visitor-essentials': 'Istanbul Highlights Tour for First-Timers',
  'topkapi-palace-with-harem-blue-mosque-guided-tour': 'Topkapı Palace, Harem & Blue Mosque Tour',
  'multi-cultural-istanbul-galata-tower-fener-and-balat-golden-horn-by-ferry': 'Fener, Balat & Galata Tour by Ferry',
  'best-of-istanbul-basilica-cistern-blue-mosque-grand-bazaar': 'Blue Mosque, Cistern & Grand Bazaar Tour',
  'istanbul-modern-city-walking-taksim-to-galata-with-secret-passages': 'Taksim to Galata Walking Tour, Istanbul',
  'byzantium-hagia-sophia-and-basilica-cistern-shared-tour': 'Hagia Sophia & Basilica Cistern Tour',
  'sunrise-walking-tour-of-istanbul-with-traditional-breakfast': 'Istanbul Sunrise Walk with Breakfast',
  'cairo-old-town-walking-tour-with-local-guide': 'Giza Pyramids & Sphinx Half-Day Tour',
  'pure-ephesus-shore-excursion-avoid-the-carpet-leather-factory-stops': 'Ephesus Shore Excursion, No Shop Stops',

  // Türkiye multi-day tours
  'immersive-eastern-turkiye': '10-Day Eastern Türkiye Tour: Kars & Van',
  'hike-bike-kayak-in-kas-turkey': 'Kaş Adventure: Hike, Bike, Kayak & Dive',
  'immersive-aegean-turkiye-culinary-cultural-tour': '7-Day Aegean Türkiye Food & Culture Tour',
  'seven-churches-turkey': 'Seven Churches of Revelation Tour',
  'shortbreak-eastern-turkiye': 'Göbekli Tepe & Mount Nemrut Tour, 6 Days',
  'immersive-western-turkiye': '10-Day Türkiye Highlights Tour',
  'immersive-eastern-western-turkey': '14-Day East & West Türkiye Tour',
  'istanbul-short-break-tour': '3-Day Istanbul Short Break Tour',
  'cappadocia-hiking-adventure': 'Cappadocia Hiking Tour, 7 Days',
  'lycian-way-hike-in-turkey': 'Lycian Way Hike & Boat Trip, 7 Days',
  '6-day-istanbul-adventure-culture-nature-sea': 'Istanbul Adventure: Hike, Bike & Kayak',
  'immersive-all-turkiye-culinary-cultural-tour': '18-Day Türkiye Food & Culture Tour',
  'immersive-western-turkiye-tour-gallipoli-dalyan-aphrodisias': 'Gallipoli, Troy & Dalyan Tour, 10 Days',
  'turkiye-by-rail': 'Türkiye by Train: Eastern Express Tour',
  'western-turkiye-by-rail': 'Western Türkiye by Train, 10 Days',

  // Other countries
  'immersive-japan': '10-Day Japan Tour: Tokyo, Kyoto & Osaka',
  'immersive-classic-vietnam': '10-Day Vietnam Tour: Hanoi to the Mekong',
  'immersive-kenya-safari': '8-Day Kenya Safari: Masai Mara & Nakuru',
  'immersive-sri-lanka-tour': '10-Day Sri Lanka Culture & Wildlife Tour',
  'immersive-jordan': '7-Day Jordan Tour: Petra & Wadi Rum',
  'immersive-egypt-jordan': '15-Day Egypt & Jordan Tour: Nile & Petra',
  'immersive-transylvania': 'Transylvania Tour: Castles & Carpathians',
  'immersive-tunisia': '8-Day Tunisia Tour: Carthage to Sahara',
  'immersive-morocco': '12-Day Morocco Tour: Cities & Sahara',
  'immersive-balkans': 'Balkans Tour: Budapest to Kotor, 10 Days',
  'immersive-georgia-armenia-azerbaijan': 'Georgia, Armenia & Azerbaijan Tour',
  'immersive-egypt': '9-Day Egypt Tour: Pyramids & Nile Cruise',
  'immersive-oman-emirates': '10-Day Oman & UAE Tour: Muscat to Dubai',
};
