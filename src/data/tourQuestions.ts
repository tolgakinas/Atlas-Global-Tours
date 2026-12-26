/**
 * Questions travelers ask when they choose a tour, answered for one tour. They
 * come first in the FAQ on that tour's page (src/utils/tourFaq.ts), and are in
 * its prerendered HTML, Markdown and FAQPage data.
 *
 * Destination pages (src/data/destinationGuides.ts) and hubs (src/data/hubFaqs.ts)
 * answer the general form of these questions. Every answer here must be about
 * this tour and match its itinerary and inclusions; never copy an answer.
 */
export interface TourQuestion {
  question: string;
  answer: string;
}

const LANDMARKS = 'Does this tour visit both major landmarks and lesser-known destinations?';
const FOOD = 'How does this tour combine history, culture and food?';
const FIRST_TURKIYE = 'Is this a good small group tour for first-time visitors to Türkiye?';
const FIRST_ISTANBUL = 'Is this a good Istanbul day tour for first-time visitors?';
const IMMERSIVE = 'What immersive cultural experiences does this tour offer?';
const BENEFITS = 'What are the benefits of doing this tour in a small group with a local guide?';
const COACH = 'How does this tour compare with a large coach tour?';
const UNESCO = 'Does this tour include UNESCO sites and authentic local experiences?';
const PACE = 'Does this tour have a relaxed pace?';
const GUIDE_DAY = 'Who leads this Istanbul day tour, and what will I learn?';
const BEYOND = 'Does this tour go beyond the standard tourist attractions?';
const CHOOSE = 'What should I consider before choosing this tour?';

export const TOUR_QUESTIONS: Record<string, TourQuestion[]> = {
  // Türkiye, multi-day
  'immersive-western-turkiye-tour-gallipoli-dalyan-aphrodisias': [
    { question: FIRST_TURKIYE, answer: 'Yes. In 10 days you see Istanbul, Ephesus, Pamukkale and Cappadocia, plus Gallipoli, Troy and Konya. It is a full route with several long drives, so choose it if you want to see a lot in one visit.' },
    { question: FOOD, answer: 'Most days pair a site with something to eat: a meyhane evening after Gallipoli, Ezine cheese near Troy, a cooking class at Ephesus, pottery kebab in Cappadocia and a home-cooked meal in a family house.' },
  ],
  'western-turkiye-by-rail': [
    { question: 'Does this small group tour visit Istanbul, Cappadocia and Ephesus with a local guide?', answer: 'Yes, all three, with a local tour guide and no more than 10 travelers. You take the high-speed train to Ankara on the way to Cappadocia, then an overnight train from Konya towards Ephesus.' },
    { question: IMMERSIVE, answer: 'You have dinner with a local family, try pottery and carpet weaving in Cappadocia, taste wine and take a cooking class near Ephesus. The night train is part of the experience too.' },
  ],
  'immersive-western-turkiye': [
    { question: 'How does this small group tour offer more personal attention?', answer: 'You have a private guide at the sites, VIP transfers and butler service at your hotels. The group never has more than 10 guests, and spa time, a balloon flight and a private Bosphorus yacht cruise are already in the price.' },
    { question: LANDMARKS, answer: 'Yes. Alongside Hagia Sophia, Ephesus, Pamukkale and Göreme, you visit the ancient city of Aphrodisias, known for its stadium and marble sculpture, and spend three nights in Bodrum on the Aegean.' },
  ],
  'immersive-aegean-turkiye-culinary-cultural-tour': [
    { question: FOOD, answer: 'It follows the west coast through both. You walk the battlefields of Gallipoli and the ruins of Troy and Ephesus, and in between you spend an evening in a meyhane, taste Ezine cheese and cook dinner with a local chef.' },
    { question: CHOOSE, answer: 'It fits a week, but it does not go to Cappadocia. Choose it if ancient cities, the Aegean and good food matter most to you. If Cappadocia is a must, look at our 10-day Western Türkiye tour instead.' },
  ],
  'immersive-eastern-turkiye': [
    { question: LANDMARKS, answer: 'Yes. Göbekli Tepe, Mount Nemrut and the ruins of Ani are the famous names. Around them you visit places many visitors never reach, including Dara, Deyrulzafaran Monastery, Akdamar Island and Kars.' },
    { question: IMMERSIVE, answer: 'You eat lunch with a Kurdish family in a village near Adıyaman and join a Sıra Gecesi, an evening of music and food in Şanlıurfa. You also try Mardin’s own dishes, such as stuffed lamb ribs, and taste cheese in Kars.' },
  ],
  'shortbreak-eastern-turkiye': [
    { question: FOOD, answer: 'Gaziantep is the food capital of the southeast, so you start there with baklava and kebabs. Lunch in a family home near Mount Nemrut follows, then Göbekli Tepe and a Sıra Gecesi music evening in Şanlıurfa.' },
    { question: CHOOSE, answer: 'It is a short trip of 6 days that concentrates on the southeast, with only one day in Istanbul. It suits people who are curious about early history or have already seen Cappadocia and Ephesus.' },
  ],
  'immersive-eastern-western-turkey': [
    { question: LANDMARKS, answer: 'Yes, and that is the reason to take 14 days. The first part covers Gallipoli, Ephesus, Pamukkale and Cappadocia. The second goes to Gaziantep, Mount Nemrut, Göbekli Tepe and the little-visited sites of Karahan Tepe and Soğmatar.' },
    { question: 'How does this itinerary compare with others for cultural experiences and group size?', answer: 'The limit is 10 travelers, as on all our tours. What sets this one apart is two meals with families, one in Cappadocia and one near Adıyaman, along with a cooking class at Ephesus and a music evening in Şanlıurfa.' },
  ],
  'immersive-all-turkiye-culinary-cultural-tour': [
    { question: CHOOSE, answer: 'Mainly time and energy. It is our most complete route, 18 days from Istanbul to Kars, and you change hotels often. If you have two weeks, the 14-day Western & Eastern tour leaves out Mardin, Van and Kars.' },
    { question: FOOD, answer: 'You taste how the cooking changes across the country: seafood in Antalya, pottery kebab in Cappadocia, baklava in Gaziantep, stuffed ribs in Mardin and aged cheese in Kars. Each comes with the history of the region it belongs to.' },
  ],
  'turkiye-by-rail': [
    { question: BEYOND, answer: 'Yes. After Istanbul and Ankara you head for Divriği and its 13th-century mosque and hospital, then Trabzon, Sümela Monastery, Erzurum and Ani. These places see far fewer foreign visitors than the west coast.' },
    { question: UNESCO, answer: 'Yes. Divriği’s Great Mosque and the ruins of Ani are both UNESCO World Heritage Sites. Local life comes in between: rice pudding in the mountain village of Hamsiköy and dinner in a historic house in Erzurum.' },
  ],
  'seven-churches-turkey': [
    { question: 'Why visit the Seven Churches in a small group with a knowledgeable local guide?', answer: 'Many of the sites have few signs, and some, such as Thyatira, are only small remains inside a modern town. A guide connects the ruins to the letters in Revelation, and a group of 10 or fewer has time to stop and reflect.' },
    { question: LANDMARKS, answer: 'Yes. You see Hagia Sophia, Ephesus and Pamukkale, but also İznik, the ancient Nicaea, along with Pergamon, Sardis, Philadelphia and Laodicea, which most general tours leave out.' },
  ],
  'istanbul-short-break-tour': [
    { question: 'Is this a good short tour of Istanbul for first-time visitors?', answer: 'Yes, if you have three days. You see Topkapı Palace, the Blue Mosque and the Grand Bazaar first, then the Bosphorus and Balat, and finish with Dolmabahçe Palace, Istiklal Street and Galata Tower.' },
    { question: BENEFITS, answer: 'Your licensed guide keeps the group moving through busy places and takes you to neighborhoods you might miss, such as Balat and Karaköy. With 10 people at most, you can use the public ferry and small cafés like locals do.' },
  ],
  '6-day-istanbul-adventure-culture-nature-sea': [
    { question: IMMERSIVE, answer: 'You experience the city by doing things: a scrub and foam massage in the historic Çemberlitaş bath, an Ottoman-style dinner, cycling on Büyükada and kayaking between Europe and Asia on the Bosphorus.' },
    { question: BEYOND, answer: 'Yes. Instead of only the Sultanahmet sights, you follow the works of the architect Sinan, take a ferry to the Princes’ Islands and hike in Belgrad Forest, where many Istanbul residents spend their weekends.' },
  ],
  'cappadocia-hiking-adventure': [
    { question: BENEFITS, answer: 'Valley paths are narrow and poorly marked in places, so a local guide saves time and finds cave churches you would walk past. A small group can also adjust the start time or the pace to the weather and the walkers.' },
    { question: LANDMARKS, answer: 'Yes. The Red, Rose, Love and Pigeon Valleys are the famous ones. Ihlara Valley and the hidden valleys near Ortahisar are quieter, with orchards, small farms and old cave dwellings.' },
  ],
  'lycian-way-hike-in-turkey': [
    { question: BEYOND, answer: 'Yes. You walk from village to village instead of driving between sights, through Faralya, Kabak and Alınca to the ruins of Sidyma, which lie inside a living village. Your luggage goes ahead by vehicle.' },
    { question: CHOOSE, answer: 'Your fitness for four days of hiking, each about 10 to 12 km. The section from Kabak to Alınca is steep. In summer the guide may start early to avoid the heat, so spring and autumn are more comfortable.' },
  ],
  'hike-bike-kayak-in-kas-turkey': [
    { question: PACE, answer: 'The days are active, but the trip is easy to settle into: you stay at the same boutique hotel in Kaş for all six nights, so you unpack once and can walk to the harbor in the evening.' },
    { question: UNESCO, answer: 'Yes. Xanthos and Letoon, the great sites of ancient Lycia, are on the UNESCO list. On the other days you kayak above the sunken city at Kekova and stop at a village tea house on the bike route.' },
  ],

  // Day tours and shore excursions
  'istanbul-small-group-city-and-secret-streets-tour-with-guide': [
    { question: GUIDE_DAY, answer: 'An officially licensed English-speaking guide. Over about five hours you hear how the Byzantines and Ottomans shaped the city, from the Hippodrome to the Spice Bazaar, and walk back streets most visitors miss.' },
    { question: FIRST_ISTANBUL, answer: 'Yes, for an overview. It passes the main landmarks and shows how they connect, but you see them from outside. Afterwards you will know which ones you want to return to and enter.' },
  ],
  'istanbul-topkapi-palace-and-harem-guided-tour': [
    { question: GUIDE_DAY, answer: 'An officially licensed guide takes you through the palace where the Ottoman sultans lived for almost four centuries. In about two hours you learn how the court worked, what the treasury holds and who lived in the Harem.' },
  ],
  'istanbul-kick-start-tour-first-time-visitor-essentials': [
    { question: FIRST_ISTANBUL, answer: 'It was made for them. In two hours a licensed local guide shows you Sultanahmet and explains public transport, customs, safety and food. Take it on your first day, before you start visiting museums.' },
  ],
  'topkapi-palace-with-harem-blue-mosque-guided-tour': [
    { question: GUIDE_DAY, answer: 'An officially licensed tour guide. You go inside both the Blue Mosque and Topkapı Palace with its Harem, and learn how religion, power and family life came together at the center of the Ottoman Empire.' },
  ],
  'multi-cultural-istanbul-galata-tower-fener-and-balat-golden-horn-by-ferry': [
    { question: BEYOND, answer: 'Yes. Apart from Galata Tower, it stays away from the busiest sights. You explore Fener, Balat and Ayvansaray, where Greek, Jewish and Ottoman communities lived side by side, and ride a ferry on the Golden Horn.' },
  ],
  'best-of-istanbul-basilica-cistern-blue-mosque-grand-bazaar': [
    { question: FIRST_ISTANBUL, answer: 'Yes, if you have half a day. With a licensed guide you visit the Basilica Cistern and the Blue Mosque, cross the Hippodrome, pass Hagia Sophia and finish among the lanes of the Grand Bazaar.' },
  ],
  'istanbul-modern-city-walking-taksim-to-galata-with-secret-passages': [
    { question: BEYOND, answer: 'Yes. It leaves the old city for Beyoğlu, the cosmopolitan side of Istanbul. A licensed guide leads you off Istiklal Street into historic arcades, past churches and the fish market, and points out where locals eat.' },
  ],
  'byzantium-hagia-sophia-and-basilica-cistern-shared-tour': [
    { question: GUIDE_DAY, answer: 'A licensed local guide leads it. In about 2.5 hours you go inside Hagia Sophia and the Basilica Cistern and learn how the emperor Justinian’s builders created both in the 6th century.' },
  ],
  'sunrise-walking-tour-of-istanbul-with-traditional-breakfast': [
    { question: 'Does this day tour show local food and daily life in Istanbul?', answer: 'Yes. You watch the old city wake up, cross the Bosphorus on a local ferry and sit down to a traditional Turkish breakfast on the Asian side. A licensed guide is with you all the way.' },
  ],
  'pure-ephesus-shore-excursion-avoid-the-carpet-leather-factory-stops': [
    { question: 'How does this Ephesus excursion compare with a large coach tour from the ship?', answer: 'You travel in a private air-conditioned vehicle with a licensed local guide, not on a full bus. There are no carpet or leather factory stops, so your time ashore goes to the ruins, and the return is planned around your ship.' },
  ],
  'cairo-old-town-walking-tour-with-local-guide': [
    { question: 'Is this Egypt tour a good choice for first-time visitors with little time?', answer: 'Yes. In about four hours a local guide shows you the three great pyramids, the Sphinx and the Valley Temple, with hotel pickup and return. Entrance fees are extra, so bring money for tickets.' },
    { question: 'How is this pyramids visit different from a standard bus tour?', answer: 'It is private, so you decide how long to stay at each stop, and there are no compulsory shopping visits. For meals with a family or a Nile cruise, look at our 9-day Egypt tour.' },
  ],

  // Egypt, Jordan, North Africa
  'immersive-egypt': [
    { question: 'Is this a good small group Egypt tour for first-time visitors?', answer: 'Yes. It joins the sights most people come for, the pyramids, Abu Simbel, Karnak and the Valley of the Kings, in one 9-day route, then gives you a day of snorkeling in the Red Sea before you fly back to Cairo.' },
    { question: 'Does this tour combine the pyramids with authentic local experiences?', answer: 'Yes, on the same day. After Giza and the Grand Egyptian Museum on day 2, you cook with a family in Cairo and eat together. Later you spend four nights on a dahabia, a traditional Nile sailing boat.' },
    { question: 'What is included in this Egypt tour?', answer: 'Hotels and nights on the Nile, a licensed guide, entrance fees, daily breakfast with some lunches and dinners, an arrival transfer and two domestic flights. International flights, visa, insurance, tips and the optional Luxor balloon ride are extra.' },
  ],
  'immersive-egypt-jordan': [
    { question: 'How do I compare this tour with a tour of Egypt only?', answer: 'The Egypt part is almost the same as our 9-day tour. You then fly to Amman and add Jerash, Wadi Rum, Petra and the Dead Sea. Choose it if you have 15 days and want both countries without planning the link yourself.' },
    { question: 'Will local guides lead this Egypt itinerary?', answer: 'Yes, a different one in each country. Your Egyptian guide says goodbye in Cairo on day 9, and a Jordanian guide meets you in Amman, so each part is led by someone who knows it well.' },
  ],
  'immersive-jordan': [
    { question: IMMERSIVE, answer: 'You try street food in Amman, learn to cook Jordanian dishes, cross Wadi Rum by jeep and sleep at a desert camp under the stars. A licensed local guide explains what you see along the way.' },
    { question: PACE, answer: 'It balances busy and quiet days. Petra means hours of walking, but day 5 ends at the Dead Sea and day 6 is free in Amman, so you can rest before you fly home.' },
  ],
  'immersive-morocco': [
    { question: 'Does this Morocco tour pair well-known sights with less-traveled places?', answer: 'Yes, almost day by day. Fes is followed by quiet Midelt, the Sahara by the palm groves of Tinghir, and Ait Benhaddou comes after a day in the villages of the Dades Valley.' },
    { question: 'How much local food and daily life is there on this tour?', answer: 'A lot. You eat with families in Rabat and near Tinghir, dine with Amazigh hosts in Midelt, take a cooking class in a Fes riad and finish with an evening food tour in Marrakech.' },
  ],
  'immersive-tunisia': [
    { question: 'How does this tour compare with other North Africa tours for variety and guiding?', answer: 'It fits a lot into 8 days: Carthage, Roman Dougga, the salt lake of Chott el Jerid, mountain oases, holy Kairouan and the amphitheater of El Jem. A licensed local guide is with you for six of those days.' },
    { question: UNESCO, answer: 'Yes. Carthage, Dougga, Kairouan and El Jem are all UNESCO sites. For local life, you visit an underground home in Matmata, stop at the markets of Douz and sleep at a desert camp in Ksar Ghilane.' },
  ],

  // Europe and the Caucasus
  'immersive-balkans': [
    { question: 'Is this small group Balkans tour led by local guides?', answer: 'Yes. A guide leads the tour, and you explore the old towns on foot with them, from Belgrade to Kotor. Ten travelers at most means you can hear every story, even in crowded Dubrovnik.' },
    { question: LANDMARKS, answer: 'Yes. Budapest, Mostar, Split and Dubrovnik are the big names. Between them you stop in the Hungarian town of Pécs, hike in Serbia’s Tara National Park and see the Ottoman bridge at Višegrad.' },
  ],
  'immersive-transylvania': [
    { question: BEYOND, answer: 'Yes. You see Bran and Peleș castles, but the route also reaches villages in the far north with wooden churches, the frescoes of Voroneț and, in Bulgaria, the rock-hewn churches of Ivanovo.' },
    { question: COACH, answer: 'The villages are the difference. Narrow lanes in Biertan, Sighișoara and Arbanassi are easy to enjoy with up to 10 people, and an air-conditioned vehicle for a small group makes the mountain days more comfortable.' },
  ],
  'immersive-georgia-armenia-azerbaijan': [
    { question: 'Does this itinerary include both well-known landmarks and lesser-known places in Georgia?', answer: 'Yes. You see old Tbilisi, Mtskheta and Gergeti Trinity Church below Mount Kazbek, and also the hill town of Sighnaghi, a winery that uses clay qvevri and the ancient cave town of Uplistsikhe.' },
    { question: 'How much local culture is there compared with sightseeing in Armenia?', answer: 'Both have a place on each of the three days. You visit Echmiadzin, Geghard and the monasteries of Haghpat and Sanahin, take a cooking class on day 2 and have dinner with two local families.' },
  ],

  // Oman, Asia and East Africa
  'immersive-oman-emirates': [
    { question: 'Is this Oman tour a good choice for travelers interested in local culture?', answer: 'Yes. Seven of the 10 days are in Oman, where you have dinner with a family in Nizwa, walk through mountain villages on Jebel Akhdar, watch a potter at work and spend a night in the Wahiba Sands.' },
    { question: LANDMARKS, answer: 'Yes. You see Muscat, Nizwa Fort, Dubai and Abu Dhabi, and also Qalhat, the ruins of a medieval port, the pools of Wadi Bani Khalid and the old fort at Sohar, which shorter trips often skip.' },
    { question: 'Does the tour go inside the Sultan Qaboos Grand Mosque in Muscat?', answer: 'No, you see it from outside only. We meet at 1 pm on day 1, and the mosque closes to visitors at 11 am. To see the interior, arrive in Muscat a day early and go on your own that morning. It is closed to visitors on Fridays, so check the hours first.' },
  ],
  'immersive-japan': [
    { question: 'Is 10 days enough for a first trip to Japan?', answer: 'Yes, for the classic route. This tour gives you three nights in Tokyo, one in Hakone, three in Kyoto, one in Hiroshima and one in Osaka. Bullet trains keep the travel between cities to about two hours or less a ride. The days are full, so add a night or two in Tokyo or Osaka if you want more free time.' },
    { question: 'Will I see Mount Fuji on this tour?', answer: 'On a clear day, yes, from the Hakone area on day 4. Nobody can promise it, because cloud often hides the mountain. Your chances are best from November to February: in Fuji City’s long-term records, the whole mountain shows on about 6 in 10 mornings in December and January, and about 1 in 10 in July.' },
    { question: 'Does this tour follow Japan’s Golden Route?', answer: 'Yes, and it goes further. The Golden Route usually means Tokyo, the Mount Fuji area, Kyoto and Osaka. This tour visits all four, with Hakone for Mount Fuji, and adds a night in Hiroshima and a visit to Miyajima Island.' },
    { question: 'Can I see Hiroshima as a day trip from Kyoto or Osaka?', answer: 'You can: the bullet train takes under two hours from Kyoto and about an hour and a half from Osaka. Adding Miyajima makes that a very long day. On this tour you sleep in Hiroshima, so the Peace Memorial Park and Museum have one day and Miyajima has the next morning.' },
    { question: 'What is the ryokan night in Hakone like?', answer: 'You sleep in a traditional Japanese inn, change into a yukata robe, bathe in hot spring water and eat a multi-course Japanese dinner. You wash before you get into a shared bath, and swimwear is normally not worn. Some baths in Japan do not allow visible tattoos, so tell us before you book if you have one and we will ask the inn.' },
    { question: 'How much walking is there?', answer: 'Plenty. The tour is rated moderate. Most days include several hours on your feet, with slopes at Kiyomizu-dera, steps at Fushimi Inari and stairs in some stations. You do not have to climb to the top of Fushimi Inari. If you have trouble with stairs or long walks, talk to us before you book.' },
    { question: 'Do I need a Japan Rail Pass for this tour?', answer: 'No. Your Shinkansen tickets from Odawara to Kyoto, Kyoto to Hiroshima and Hiroshima to Osaka are included. Bring some yen or a transit card for trains and taxis in your free time, and for the trip to the airport on the last day.' },
    { question: 'Do I need experience for the samurai and sushi sessions?', answer: 'No. Both are made for beginners and led by an instructor. Tell us before you travel if you do not eat raw fish, so we can ask for another filling.' },
    { question: 'Is the sumo show a real sumo tournament?', answer: 'No. It is a live show in Shibuya made for visitors, with rituals, training moves and short bouts between wrestlers. Official tournaments are held in Tokyo only in January, May and September. A drink and a photo with the wrestlers are included.' },
    { question: 'Can I join this Japan tour as a solo traveler?', answer: 'Yes. Every Sunday departure is guaranteed, even if you are the only person who has booked. You can ask to share a twin room with another traveler of the same gender, or choose a room of your own for the single supplement.' },
    { question: 'Which UNESCO World Heritage sites does this tour visit?', answer: 'Five: Kiyomizu-dera, Tenryu-ji and Kinkaku-ji, which are part of the Historic Monuments of Ancient Kyoto, the Atomic Bomb Dome in Hiroshima, and Itsukushima Shrine on Miyajima.' },
    { question: 'When is the best time to take this tour?', answer: 'March to May and October to November have mild weather, with cherry blossom usually around late March and early April and autumn color in November. They are also the busiest months. December to February is colder and quieter, and has the clearest views of Mount Fuji. June and July are rainy, and August is hot.' },
  ],
  'immersive-classic-vietnam': [
    { question: UNESCO, answer: 'Yes. You visit the Imperial Citadel of Hue and the old town of Hoi An, both UNESCO sites. In Hanoi you taste tea in a traditional tea house and eat your way through the Old Quarter on a street food tour.' },
    { question: 'Is this tour right for travelers who want knowledgeable local guides?', answer: 'Yes. An English-speaking local tour leader travels with the group, and licensed local guides join at the sights, from Hanoi’s Temple of Literature to the Cu Chi Tunnels.' },
  ],
  'immersive-sri-lanka-tour': [
    { question: PACE, answer: 'The second half does. The first days are full, with Sigiriya, Polonnaruwa, Kandy and the train to Ella. After that you have two nights in Mirissa, with most of a day free, and a last night by the beach in Bentota.' },
    { question: 'How will I experience local food, history and daily life on this tour?', answer: 'Near Sigiriya you ride in a bullock cart, watch a traditional cooking session in a village and stay for lunch. You also visit a spice garden, a tea factory and ancient royal cities.' },
  ],
  'immersive-kenya-safari': [
    { question: COACH, answer: 'You travel in a pop-up roof Land Cruiser instead of a bus, which matters on safari: it is easier to see and take photos, and the guide can wait when animals appear.' },
    { question: 'Is there a cultural side to this safari as well as wildlife?', answer: 'Yes. In the Maasai Mara you visit a traditional village to learn about Maasai customs and daily life. In Nairobi you see how the Sheldrick Wildlife Trust cares for orphaned elephants.' },
  ],
};

export function tourQuestions(slug: string): TourQuestion[] {
  return TOUR_QUESTIONS[slug] || [];
}
