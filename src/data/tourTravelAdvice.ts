/**
 * Government travel advice that affects a tour's published route or a country.
 * Shown above the itinerary on the tour page, above the tours on the
 * destination page, and in their prerendered HTML and Markdown.
 *
 * Say what the official pages say, with the month they were checked, and link
 * them. Update or remove an entry when the advice or the route changes.
 */
export interface TourTravelAdvice {
  title: string;
  paragraphs: string[];
  links: Array<{ label: string; href: string }>;
}

const JORDAN_LINKS: TourTravelAdvice['links'] = [
  { label: 'US travel advice for Jordan', href: 'https://travel.state.gov/en/international-travel/travel-advisories/jordan.html' },
  { label: 'UK travel advice for Jordan', href: 'https://www.gov.uk/foreign-travel-advice/jordan' },
  { label: 'Our Jordan safety guide', href: '/blog/is-jordan-safe-for-couples' },
];

const JORDAN_LEVEL =
  'As of December 2026, the US State Department rates Jordan Level 3, “Reconsider travel”, because of terrorism and armed conflict in the region.';

const OMAN_LINKS: TourTravelAdvice['links'] = [
  { label: 'US travel advice for Oman', href: 'https://travel.state.gov/en/international-travel/travel-advisories/oman.html' },
  { label: 'UK travel advice for Oman', href: 'https://www.gov.uk/foreign-travel-advice/oman' },
];

const UAE_LINKS: TourTravelAdvice['links'] = [
  { label: 'US travel advice for the UAE', href: 'https://travel.state.gov/en/international-travel/travel-advisories/united-arab-emirates.html' },
  { label: 'UK travel advice for the UAE', href: 'https://www.gov.uk/foreign-travel-advice/united-arab-emirates' },
];

const GEORGIA_LINKS: TourTravelAdvice['links'] = [
  { label: 'Georgia’s official entry rules', href: 'https://geoconsul.gov.ge/en/entering-georgia' },
  { label: 'UK entry advice for Georgia', href: 'https://www.gov.uk/foreign-travel-advice/georgia/entry-requirements' },
];

const GEORGIA_INSURANCE =
  'Since January 1, 2026, Georgia requires tourists to have health and accident insurance with cover of at least 30,000 lari (GEL). The policy must be in English or Georgian and cover every day of your stay in Georgia, including the days you arrive and leave.';

const KENYA_LINKS: TourTravelAdvice['links'] = [
  { label: 'US travel advice for Kenya', href: 'https://travel.state.gov/en/international-travel/travel-advisories/kenya.html' },
  { label: 'UK travel advice for Kenya', href: 'https://www.gov.uk/foreign-travel-advice/kenya' },
  { label: 'Our guide to the best time to visit Kenya', href: '/blog/best-time-to-visit-kenya' },
];

const KENYA_LEVEL =
  'As of December 2026, the US State Department rates Kenya Level 3, “Reconsider travel”, because of health, crime, kidnapping, terrorism, unrest and road safety. It advises against all travel to some areas, including Eastleigh and Kibera in Nairobi, several counties near Somalia and parts of the northern coast.';

const KENYA_ELECTION =
  'Kenya holds a general election on August 10, 2027, and demonstrations have often happened around past elections.';

const OMAN_AREAS =
  'In Oman, it advises against all travel to the Yemen border area, the city of Duqm and the Musandam province.';

const GULF_FLIGHTS =
  'The UK government warns that flights can be cancelled and airspace closed at short notice.';

const BEFORE_YOU_BOOK =
  'Before you book, and again before you fly, read your own government’s advice and check that your travel insurance covers the trip.';

const TOUR_TRAVEL_ADVICE: Record<string, TourTravelAdvice> = {
  'immersive-jordan': {
    title: 'Check travel advice for Jordan',
    paragraphs: [
      `${JORDAN_LEVEL} It also reports a higher risk along parts of the Desert Highway, the usual road between Amman, Wadi Rum and Petra.`,
      `${BEFORE_YOU_BOOK} Ask us about the current plan for your dates.`,
    ],
    links: [...JORDAN_LINKS, { label: 'Ask us about your dates', href: '/contact' }],
  },
  'immersive-egypt-jordan': {
    title: 'Check travel advice for Egypt and Jordan',
    paragraphs: [
      `${JORDAN_LEVEL} It also reports a higher risk along parts of the Desert Highway, the usual road between Amman, Wadi Rum and Petra. Egypt is Level 2, “Exercise increased caution”.`,
      `${BEFORE_YOU_BOOK} Ask us about the current plan for your dates.`,
    ],
    links: [
      ...JORDAN_LINKS,
      { label: 'US travel advice for Egypt', href: 'https://travel.state.gov/en/international-travel/travel-advisories/egypt.html' },
      { label: 'Ask us about your dates', href: '/contact' },
    ],
  },
  'immersive-georgia-armenia-azerbaijan': {
    title: 'You need insurance to enter Georgia',
    paragraphs: [
      `${GEORGIA_INSURANCE} On this tour you enter Georgia by road from Armenia on Day 4 and leave by air on Day 8.`,
      'Travel insurance is not included in the tour price, so buy it before you travel. Bring the policy on paper or on your phone, because you may be asked for it.',
    ],
    links: [...GEORGIA_LINKS, { label: 'Ask us a question', href: '/contact' }],
  },
  'immersive-kenya-safari': {
    title: 'Check travel advice for Kenya',
    paragraphs: [
      `${KENYA_LEVEL} The day-by-day itinerary below does not visit these areas.`,
      `${KENYA_ELECTION} ${BEFORE_YOU_BOOK} Ask us about the current plan for your dates.`,
    ],
    links: [...KENYA_LINKS, { label: 'Ask us about your dates', href: '/contact' }],
  },
  'immersive-oman-emirates': {
    title: 'Check travel advice for Oman and the Emirates',
    paragraphs: [
      `As of December 2026, the US State Department rates both Oman and the United Arab Emirates Level 3, “Reconsider travel”, because of terrorism and armed conflict in the region. ${OMAN_AREAS} The day-by-day itinerary below does not visit these places.`,
      `${GULF_FLIGHTS} ${BEFORE_YOU_BOOK} Ask us about the current plan for your dates.`,
    ],
    links: [...OMAN_LINKS, ...UAE_LINKS, { label: 'Ask us about your dates', href: '/contact' }],
  },
  'immersive-transylvania': {
    title: 'Peleș Castle is closed on some dates',
    paragraphs: [
      'Day 7 of this tour is a Saturday, when Peleș Castle is normally open. According to the museum, it is closed on Saturday, January 2, 2027, which is Day 7 of the December 27, 2026 departure.',
      'In 2026 the castle also closed from November 2 to December 1 for cleaning. The 2027 dates are not confirmed, but a similar closing would affect the departures from October 31 to November 21, 2027. If Peleș matters to you, ask us about your date before you book.',
    ],
    links: [{ label: 'Our guide to Bran and Peleș castles', href: '/blog/bran-castle-guide' }],
  },
  'immersive-tunisia': {
    title: 'Check travel advice for Day 6',
    paragraphs: [
      'Day 6 visits Chebika, Tamerza and Sbeitla. As of December 2026, the US State Department advises against all travel within 16 km of the Algerian border, apart from the towns of Tabarka and Ain Draham. By our map measurement, Chebika is about 13 km from the border and Tamerza about 8 km. The UK government advises against all but essential travel to Sbeitla and to places within 10 km of this part of the border, which includes Tamerza.',
      'Before you book, read your own government’s advice, check that your travel insurance covers these places, and ask us about the current plan for this day.',
    ],
    links: [
      {
        label: 'US travel advice for Tunisia',
        href: 'https://travel.state.gov/content/tsg_aem/us/en/home/international-travel/travel-advisories/destination.tun.html',
      },
      { label: 'UK travel advice for Tunisia', href: 'https://www.gov.uk/foreign-travel-advice/tunisia/regional-risks' },
      { label: 'Ask us about this day', href: '/contact' },
    ],
  },
};

/** By destination id (src/data/toursData.ts). */
const DESTINATION_TRAVEL_ADVICE: Record<string, TourTravelAdvice> = {
  jordan: {
    title: 'Check travel advice for Jordan',
    paragraphs: [`${JORDAN_LEVEL} ${BEFORE_YOU_BOOK}`],
    links: JORDAN_LINKS,
  },
  georgia: {
    title: 'You need insurance to enter Georgia',
    paragraphs: [
      `${GEORGIA_INSURANCE} Travel insurance is not included in our tour price. Bring the policy on paper or on your phone, because you may be asked for it.`,
    ],
    links: [...GEORGIA_LINKS, { label: 'Our guide to Georgian food and wine', href: '/blog/georgian-food-and-wine-guide' }],
  },
  kenya: {
    title: 'Check travel advice for Kenya',
    paragraphs: [`${KENYA_LEVEL} ${KENYA_ELECTION} ${BEFORE_YOU_BOOK}`],
    links: KENYA_LINKS,
  },
  oman: {
    title: 'Check travel advice for Oman',
    paragraphs: [
      `As of December 2026, the US State Department rates Oman Level 3, “Reconsider travel”, because of the risk of armed conflict and terrorism. ${OMAN_AREAS} ${GULF_FLIGHTS} ${BEFORE_YOU_BOOK}`,
    ],
    links: OMAN_LINKS,
  },
  uae: {
    title: 'Check travel advice for the Emirates',
    paragraphs: [
      `As of December 2026, the US State Department rates the United Arab Emirates Level 3, “Reconsider travel”, because of terrorism and armed conflict. ${GULF_FLIGHTS} ${BEFORE_YOU_BOOK}`,
    ],
    links: UAE_LINKS,
  },
};

export function destinationTravelAdvice(id: string): TourTravelAdvice | undefined {
  return DESTINATION_TRAVEL_ADVICE[id];
}

export function tourTravelAdvice(slug: string): TourTravelAdvice | undefined {
  return TOUR_TRAVEL_ADVICE[slug];
}
