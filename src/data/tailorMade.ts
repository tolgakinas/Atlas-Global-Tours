/**
 * Copy for the /tailor-made page, shared by the React page
 * (src/pages/TailorMadePage.tsx), its structured data (src/seo/routeMeta.ts)
 * and the no-JavaScript prerender (server/staticSite.ts), so all three say the
 * same thing. Pure data: no imports.
 *
 * Keep claims in step with the rest of the site (12-hour reply, licensed local
 * guides, booking terms on /terms). Do not add prices or reviews here that the
 * business has not confirmed.
 */

export const TAILOR_MADE_PATH = '/tailor-made';

export const TAILOR_MADE_HEADLINE = 'Private and tailor-made tours, planned around you';

export const TAILOR_MADE_INTRO =
  'Your dates, your people, your pace. Tell us what you have in mind and a travel specialist will design a private itinerary with your own licensed local guide, a private driver and hotels chosen for you. Requesting a proposal is free and there is no obligation.';

export interface TailorMadeStep {
  title: string;
  text: string;
}

export const TAILOR_MADE_STEPS: TailorMadeStep[] = [
  {
    title: 'Tell us your idea',
    text: 'Share where, when, who is travelling and what you love. Rough ideas are fine: that is what we are here for.',
  },
  {
    title: 'Talk to a specialist',
    text: 'A specialist replies personally within 12 hours, by email, WhatsApp or a call, to ask the questions that shape the trip.',
  },
  {
    title: 'Receive your proposal',
    text: 'You get a day-by-day itinerary with hotels, guides, transfers and a clear total price. We refine it with you until it is right.',
  },
  {
    title: 'Confirm and travel',
    text: 'When you are happy, you confirm under our booking terms. Your guide and our local team look after you throughout the trip.',
  },
];

export const TAILOR_MADE_INCLUDED: string[] = [
  'Your own licensed local guide, for the whole trip or for chosen days',
  'Private vehicle and driver, airport transfers included',
  'Hotels picked to match your style: comfortable, boutique or luxury',
  'Experiences you will not find on a bus tour: cooking with families, artisan workshops, hikes and hidden sites',
  'Dates that suit you, with no minimum group size',
  'A local operations team on call while you travel',
];

export const TAILOR_MADE_OCCASIONS = [
  'Family holiday',
  'Honeymoon or anniversary',
  'Friends travelling together',
  'Club, society or school group',
  'Solo private trip',
  'Special celebration',
  'Other',
];

export const TAILOR_MADE_INTERESTS = [
  'History and archaeology',
  'Food and cooking',
  'Hiking and nature',
  'Art and crafts',
  'Photography',
  'Faith and pilgrimage',
  'Beaches and sailing',
  'Wellness and slow travel',
];

export const TAILOR_MADE_DURATIONS = ['3–5 days', '6–8 days', '9–12 days', '13+ days', 'Not sure yet'];

export const TAILOR_MADE_HOTEL_LEVELS = [
  { value: 'Comfortable', hint: 'Well-located 3–4 star hotels' },
  { value: 'Boutique', hint: 'Characterful 4 star and design hotels' },
  { value: 'Luxury', hint: '5 star and the finest stays' },
];

export const TAILOR_MADE_PACES = [
  { value: 'Relaxed', hint: 'Late starts, free afternoons' },
  { value: 'Balanced', hint: 'A full day, with time to breathe' },
  { value: 'Active', hint: 'Early starts, long walks, see it all' },
];

/** Per person, excluding international flights. */
export const TAILOR_MADE_BUDGETS = [
  'Under $2,000 per person',
  '$2,000–$4,000 per person',
  '$4,000–$7,000 per person',
  'Over $7,000 per person',
  'Not sure yet',
];

export interface TailorMadeFaq {
  question: string;
  answer: string;
}

export const TAILOR_MADE_FAQS: TailorMadeFaq[] = [
  {
    question: 'What is a tailor-made tour?',
    answer:
      'A private trip designed only for you and the people you travel with. You choose the dates, the length, the pace and the hotel style; we plan the route, guides, transport and experiences around them. No other travellers join your group.',
  },
  {
    question: 'Can I take one of your small-group tours privately?',
    answer:
      'Yes. Any of our multi-day itineraries can run as a private departure on your own dates, exactly as published or adjusted: add a day, swap a hotel, skip a stop or add an experience. Use "Make it private" on a tour, or name the tour in your request.',
  },
  {
    question: 'How much does a private tour cost?',
    answer:
      'It depends on the season, the length of the trip, the hotel level and how many people travel together; the per-person price drops as the group grows. Your proposal shows a clear total with everything that is included. Asking for a proposal is free and there is no obligation to book.',
  },
  {
    question: 'How quickly will I hear back?',
    answer:
      'A travel specialist replies personally within 12 hours. They will usually ask a few questions first, then send a day-by-day proposal that you can refine with them.',
  },
  {
    question: 'Is there a minimum group size?',
    answer:
      'No. We plan private trips for solo travellers and couples as well as families, friends, clubs and school groups.',
  },
  {
    question: 'How far ahead should I plan?',
    answer:
      'The more notice we have, the more choice of guides and hotels, especially in spring, autumn and holiday periods. Short-notice trips are often possible too, so ask us even if your dates are close.',
  },
  {
    question: 'How do I confirm and pay?',
    answer:
      'Once you approve the proposal, the trip is booked under our published booking terms, which set out the deposit, the balance and the cancellation conditions. You can read them at any time on our Terms page.',
  },
];
