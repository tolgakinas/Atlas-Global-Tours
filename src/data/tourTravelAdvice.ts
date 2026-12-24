/**
 * Government travel advice that affects a tour's published route. Shown above
 * the itinerary on the tour page and in its prerendered HTML and Markdown.
 *
 * Say what the official pages say, with the month they were checked, and link
 * them. Update or remove an entry when the advice or the route changes.
 */
export interface TourTravelAdvice {
  title: string;
  paragraphs: string[];
  links: Array<{ label: string; href: string }>;
}

const TOUR_TRAVEL_ADVICE: Record<string, TourTravelAdvice> = {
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

export function tourTravelAdvice(slug: string): TourTravelAdvice | undefined {
  return TOUR_TRAVEL_ADVICE[slug];
}
