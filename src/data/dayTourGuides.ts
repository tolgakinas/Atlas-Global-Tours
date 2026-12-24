/**
 * "Good to know before you go": practical detail for day tours whose pages
 * were thin. Shown on the tour page (React and prerendered HTML) and in its
 * Markdown version.
 *
 * Tour facts come from the tour's own data in toursData.ts. Site rules
 * (Hagia Sophia's gallery route, Blue Mosque prayer closures, Topkapı's
 * Tuesday closing) were checked in December 2026 and can change: review them
 * each season. No prices: they change.
 *
 * Text may hold internal links as [label](/path); renderers turn them into
 * links (see guideSegments).
 */
export interface DayTourGuide {
  /** What you go inside and what you only see from outside. */
  insideOutside: string;
  /** Clothing and dress code. */
  whatToWear: string;
  /** Walking, terrain, steps and pace. */
  accessibility: string;
  /** How this tour differs from our other tours of the same sights, with links. */
  compared: string;
}

export const DAY_TOUR_GUIDES: Record<string, DayTourGuide> = {
  'sunrise-walking-tour-of-istanbul-with-traditional-breakfast': {
    insideOutside:
      'This is an outdoor walk: you see the Blue Mosque, Hagia Sophia and the Hippodrome from the outside, in early light and before the tour groups arrive. The quiet hour is the point of the tour, so expect squares, viewpoints and back streets rather than interiors. The ferry crossing to the Asian side and the traditional breakfast are both included.',
    whatToWear:
      'Wear comfortable walking shoes and bring a light layer: mornings by the Bosphorus are cool even in summer, and the ferry deck is breezy. You do not enter a mosque on this tour, so no head covering is needed, though modest clothing is always welcome in the old city.',
    accessibility:
      'Expect about six hours with plenty of walking on cobbled and uneven streets, with some slopes. The pace is relaxed, with stops for photos and a long sit-down breakfast. It is rated moderate and suits most people who are comfortable walking for an hour at a time. Groups have up to 10 people.',
    compared:
      'It covers the same Sultanahmet landmarks as our other old-city walks, but at sunrise and from the outside, and adds a ferry and breakfast. To go inside, choose [Topkapı Palace with Harem & Blue Mosque](/tours/topkapi-palace-with-harem-blue-mosque-guided-tour) or [Hagia Sophia and the Basilica Cistern](/tours/byzantium-hagia-sophia-and-basilica-cistern-shared-tour). If you have just arrived, the 2-hour [Istanbul Kick-Start Tour](/tours/istanbul-kick-start-tour-first-time-visitor-essentials) is a shorter introduction.',
  },
  'byzantium-hagia-sophia-and-basilica-cistern-shared-tour': {
    insideOutside:
      'You go inside both sites. Hagia Sophia is a working mosque again, and since January 2024 foreign visitors follow a separate route around the upper gallery, from where you see the dome, the calligraphy roundels and the surviving Byzantine mosaics; the ground floor is kept for prayer. In the Basilica Cistern you walk on raised walkways among the columns to the two Medusa heads. Tickets are not in the tour price unless you choose the all-inclusive option; your guide helps you buy them at the start.',
    whatToWear:
      'Hagia Sophia has a dress code: women cover their hair, shoulders and knees, and men wear long trousers rather than shorts. Bring a scarf; covers are usually available at the door. The cistern is cool and damp all year, so a light layer helps in summer.',
    accessibility:
      'About 2.5 hours, easy pace, mostly short walks between two neighbouring sites. Hagia Sophia’s gallery route involves a ramped climb, and the cistern is reached by stairs and is dimly lit, with wet floors in places. Hagia Sophia can close to visitors around Friday midday prayer. Small groups of up to 8.',
    compared:
      'This is our tour for Istanbul’s Byzantine side, with time inside both sites. For Ottoman Istanbul, take [Topkapı Palace with Harem & Blue Mosque](/tours/topkapi-palace-with-harem-blue-mosque-guided-tour). [Best of Istanbul](/tours/best-of-istanbul-basilica-cistern-blue-mosque-grand-bazaar) also visits the cistern, adds the Blue Mosque and Grand Bazaar, and passes Hagia Sophia from outside.',
  },
  'topkapi-palace-with-harem-blue-mosque-guided-tour': {
    insideOutside:
      'You go inside the Blue Mosque and Topkapı Palace, including the Harem, which has been part of the main palace ticket since 2024. Inside the palace you walk through the courtyards to the treasury, the imperial chambers and the Harem apartments. Hagia Sophia and Soğukçeşme Sokak, the lane of wooden houses along the palace wall, are seen from outside on the way.',
    whatToWear:
      'The Blue Mosque is a working mosque: cover shoulders and knees, women cover their hair, and everyone takes off their shoes (bags for them are provided). Bring a scarf. Topkapı has no dress code, but comfortable shoes matter: the palace grounds are large.',
    accessibility:
      'About four hours on foot with an easy pace, much of it on the palace’s cobbled courtyards and gravel paths, with some steps in the Harem. The Blue Mosque closes to visitors during the five daily prayers, longest around Friday midday, so the guide fits the visit around them. Topkapı Palace is closed on Tuesdays. Groups of up to 10.',
    compared:
      'This is our only tour that goes inside both the Blue Mosque and Topkapı. For the palace and Harem alone in two hours, see [Topkapı Palace and Harem](/tours/istanbul-topkapi-palace-and-harem-guided-tour). For Hagia Sophia and the Basilica Cistern inside, add the [Byzantium tour](/tours/byzantium-hagia-sophia-and-basilica-cistern-shared-tour); the two together cover Sultanahmet’s main interiors.',
  },
  'istanbul-kick-start-tour-first-time-visitor-essentials': {
    insideOutside:
      'Everything is seen from outside: the Hippodrome with its obelisks, the Blue Mosque and Hagia Sophia. No entrance tickets are needed. The focus is on how the city works, so the guide also shows you the Sultanahmet tram stop and explains public transport, local customs, safety, language and food, then answers your questions.',
    whatToWear:
      'Wear comfortable shoes and dress for the weather; there is no dress code because you do not go inside a mosque. If you plan to visit the Blue Mosque or Hagia Sophia afterwards, bring a scarf and wear clothing that covers shoulders and knees.',
    accessibility:
      'Two hours at an easy pace over a short distance in Sultanahmet, on pavements and some cobbles. It ends at the Pudding Shop (Lale Restaurant), the 1960s overland travellers’ café, where you can stay to eat at your own cost. Public transport tickets are not included. Groups of up to 10.',
    compared:
      'This is a briefing rather than a sightseeing tour, so it suits your first morning in Istanbul. Afterwards, go inside the sights with [Topkapı Palace with Harem & Blue Mosque](/tours/topkapi-palace-with-harem-blue-mosque-guided-tour) or [Hagia Sophia and the Basilica Cistern](/tours/byzantium-hagia-sophia-and-basilica-cistern-shared-tour). For a longer outdoor walk of the old city, take the 5-hour [City and Secret Streets Tour](/tours/istanbul-small-group-city-and-secret-streets-tour-with-guide).',
  },
  'cairo-old-town-walking-tour-with-local-guide': {
    insideOutside:
      'The tour covers the Giza plateau: the pyramids of Khufu, Khafre and Menkaure, the Great Sphinx and the Valley Temple of Khafre, which you walk through, then a panoramic viewpoint over all three pyramids. Site entrance fees are not included and are paid on the day; going inside a pyramid needs a separate ticket. There are no shopping stops.',
    whatToWear:
      'Wear closed shoes with grip for sand and loose stone, a hat and sunglasses, and bring water and sun cream: there is little shade on the plateau. Light, loose clothing that covers shoulders is practical and respectful.',
    accessibility:
      'About four hours with hotel pickup and drop-off in Cairo or Giza, and light walking on sand and uneven ground between stops; the vehicle moves you between the main sites. It is private, so the pace is yours. Expect vendors and camel touts near the pyramids; your guide will help you avoid them. Runs daily, year-round.',
    compared:
      'This is a half-day introduction to Giza. To see Egypt beyond Cairo, the [9-day Immersive Egypt tour](/tours/immersive-egypt) adds the Grand Egyptian Museum, a Nile cruise, Abu Simbel and the Valley of the Kings, and the [15-day Egypt and Jordan tour](/tours/immersive-egypt-jordan) continues to Petra and Wadi Rum.',
  },
  'pure-ephesus-shore-excursion-avoid-the-carpet-leather-factory-stops': {
    insideOutside:
      'You walk through ancient Ephesus along Curetes Street to the Library of Celsus, the Temple of Hadrian, the Trajan Fountain, the Roman Agora and the Great Theatre. Depending on your option and ship time, you also visit the House of the Virgin Mary or the village of Şirince. Entrance tickets are not included; the Terrace Houses inside Ephesus need their own ticket if you want to add them.',
    whatToWear:
      'Wear comfortable shoes with grip: the marble streets are polished smooth and can be slippery. Bring a hat, sunglasses and water, as there is little shade from May to October. For the House of the Virgin Mary, covered shoulders are appreciated.',
    accessibility:
      'About four hours door to door from Kuşadası cruise port, in a private air-conditioned vehicle. The walk through Ephesus is on uneven ancient paving and marble, with some slopes and steps. The return to the port is timed well ahead of your ship’s all-aboard time. Groups of up to 10.',
    compared:
      'This is a half-day visit built around a cruise call. To see Ephesus as part of a longer trip, the [7-day Aegean food and culture tour](/tours/immersive-aegean-turkiye-culinary-cultural-tour) adds a cooking class nearby, and the [Seven Churches tour](/tours/seven-churches-turkey) visits Ephesus among the churches of Revelation.',
  },
};

/** Splits text with [label](/path) links into plain and link parts. */
export function guideSegments(text: string): Array<{ text: string; href?: string }> {
  const out: Array<{ text: string; href?: string }> = [];
  const re = /\[([^\]]+)\]\((\/[^)\s]*)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push({ text: text.slice(last, m.index) });
    out.push({ text: m[1], href: m[2] });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}

export const DAY_TOUR_GUIDE_SECTIONS: Array<{ key: keyof DayTourGuide; heading: string }> = [
  { key: 'insideOutside', heading: 'What you see inside and outside' },
  { key: 'whatToWear', heading: 'What to wear' },
  { key: 'accessibility', heading: 'Walking, pace and accessibility' },
  { key: 'compared', heading: 'How this tour compares' },
];
