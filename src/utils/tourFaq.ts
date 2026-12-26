import { NO_ROOMMATE_RULE } from './rooming';
import type { Tour } from '../data/toursData';
import { tourQuestions } from '../data/tourQuestions.ts';

/**
 * Questions and answers for a tour page's FAQ section and its FAQPage schema.
 *
 * Every answer must match the published Booking & Cancellation Policies
 * (src/pages/PoliciesPage.tsx) and the tour's own data: say a thing is
 * included only when the tour says so, and never give one country's entry
 * rules on another country's tour.
 */
export interface TourFaqEntry {
  question: string;
  answer: string;
  category: 'Booking & Pricing' | 'Itinerary & Pace' | 'Rooming & Lodging' | 'Arrival & Logistics' | 'General';
}

export interface TourFaqOptions {
  /** Single supplement as a percentage of the tour price. */
  singleSupplementPercent: number;
  /** The single supplement per person, already formatted in the visitor's currency. */
  singleSupplementPrice: string;
}

/** Matches the deposit and refund schedule in the Booking & Cancellation Policies. */
export const CANCELLATION_SUMMARY =
  'Bookings are secured with a non-refundable deposit of 10% of the tour price. If you cancel in writing more than 61 days before departure, everything except the deposit is refunded; 30 to 60 days before departure, 50% is refunded; less than 30 days before departure, no refund is possible.';

function listCountries(countries: string[]): string {
  if (countries.length <= 1) return countries[0] || 'your destination';
  return `${countries.slice(0, -1).join(', ')} and ${countries[countries.length - 1]}`;
}

function includesTransfers(tour: Pick<Tour, 'includes'>): boolean {
  return (tour.includes || []).some((item) => /airport|transfer/i.test(item));
}

/** The tour's own exclusions say that the transfer on departure is not included. */
function transfersOnArrivalOnly(tour: Pick<Tour, 'excludes'>): boolean {
  return (tour.excludes || []).some((item) => /airport transfer.*departure/i.test(item));
}

function isTurkeyOnly(tour: Pick<Tour, 'countries'>): boolean {
  const countries = tour.countries || [];
  return countries.length > 0 && countries.every((c) => /^t[üu]rki?ye$|^turkey$/i.test(c.trim()));
}

export function buildTourFaq(tour: Tour, options: TourFaqOptions): TourFaqEntry[] {
  const isDayTour = tour.tour_type === 'day' || tour.days === 1;
  const where = listCountries(tour.countries || []);
  const maxGuests = tour.max_pax || 12;
  const meetingSentence = tour.meeting_point ? `Meeting point: ${tour.meeting_point.trim().replace(/\.$/, '')}. ` : '';

  const mealParts: string[] = [];
  if (tour.meals_breakfasts) mealParts.push(`${tour.meals_breakfasts} breakfasts`);
  if (tour.meals_lunches) mealParts.push(`${tour.meals_lunches} ${tour.meals_lunches === 1 ? 'lunch' : 'lunches'}`);
  if (tour.meals_dinners) mealParts.push(`${tour.meals_dinners} ${tour.meals_dinners === 1 ? 'dinner' : 'dinners'}`);
  const mealSentence = mealParts.length
    ? `This tour includes ${mealParts.join(', ')}.`
    : isDayTour
      ? 'Meals included on this tour are listed in the itinerary and the inclusions.'
      : 'Meals are not included on this tour.';

  const rooming: TourFaqEntry = isDayTour
    ? {
        question: 'Does this day tour include hotel accommodation, and how are group discounts calculated?',
        category: 'Booking & Pricing',
        answer:
          'This is a guided day tour, so it does not include overnight accommodation and there is no single supplement. Prices are per person, and groups of 4 to 6 save 10%, 7 to 9 save 15%, and 10 to 12 save 20% per person.',
      }
    : {
        question: 'What are the rooming arrangements, and how does the single supplement work?',
        category: 'Rooming & Lodging',
        answer: [
          'You can choose from three room types on every departure:',
          `• Double room: one large bed for couples (${tour.room_policy_notes?.double || 'standard tour price, no supplement'}).`,
          `• Twin share: two separate beds for two travelers sharing (${tour.room_policy_notes?.twin || 'no single supplement'}). If you book alone, we look for a roommate of the same gender. ${NO_ROOMMATE_RULE}`,
          `• Single room: a private room for solo travelers, with a ${options.singleSupplementPercent}% single supplement (${options.singleSupplementPrice}).`,
          'You choose your room type when you book.',
        ].join('\n'),
      };

  const arrival: TourFaqEntry = isDayTour
    ? {
        question: 'Where does this day tour start?',
        category: 'Arrival & Logistics',
        answer: `${meetingSentence}Exact meeting details are sent with your booking confirmation.`,
      }
    : {
        question: 'Where does the tour start, and are airport transfers included?',
        category: 'Arrival & Logistics',
        answer: includesTransfers(tour)
          ? `${meetingSentence}You meet your guide and fellow travelers for a welcome briefing on day 1. ${transfersOnArrivalOnly(tour) ? 'The airport transfer on arrival is included; the transfer on departure is not.' : 'Airport transfers are included, as listed in the inclusions.'}`
          : `${meetingSentence}You meet your guide and fellow travelers for a welcome briefing on day 1. Airport transfers are not part of this tour's inclusions; contact us if you would like us to arrange one.`,
      };

  const guide: TourFaqEntry = {
    question: 'Who will guide this journey?',
    category: 'General',
    answer: isTurkeyOnly(tour)
      ? 'Your tour is led by licensed Turkish guides, certified by the Ministry of Culture and Tourism, who live locally and speak fluent English.'
      : `Your tour is led by licensed local guides in ${where} who speak fluent English.`,
  };

  return [
    ...tourQuestions(tour.slug).map((q): TourFaqEntry => ({ ...q, category: 'General' })),
    rooming,
    {
      question: 'What is the maximum group size and what is the pace like?',
      category: 'Itinerary & Pace',
      answer: `Groups are small, with no more than ${maxGuests} travelers. Small groups can go places large coach tours cannot, and the pace balances guided visits with free time.`,
    },
    {
      question: 'Are departures guaranteed, and what is your cancellation policy?',
      category: 'Booking & Pricing',
      answer: `Yes. Every departure is guaranteed and runs even if only one person has booked.${isDayTour ? '' : ' A solo traveler with a room to themselves pays the single supplement.'} We would only cancel for safety, a key supplier failing, or events outside our control, such as extreme weather, natural disasters or political instability. If we cancel a tour, you choose between a full refund of everything you paid us or a move to another departure at no extra cost. ${CANCELLATION_SUMMARY} The full terms are in our Booking & Cancellation Policies.`,
    },
    arrival,
    {
      question: 'What meals are included, and can you cater to dietary restrictions?',
      category: 'Itinerary & Pace',
      answer: `${mealSentence} We can cater to vegetarian, vegan, gluten-free, halal and allergy-related needs; tell us your requirements when you book.`,
    },
    {
      question: 'What fitness level is required, and what should I pack?',
      category: 'Itinerary & Pace',
      answer: `This tour is rated ${tour.difficulty || 'Moderate'}. The itinerary describes what each day involves. Bring comfortable walking shoes and layers, and clothing that covers shoulders and knees for any religious sites you visit.`,
    },
    guide,
    {
      question: 'Do I need a visa or travel insurance?',
      category: 'Arrival & Logistics',
      answer: `Entry rules for ${where} depend on your nationality and can change, so check the official government or embassy website for ${tour.countries && tour.countries.length > 1 ? 'each country' : where} well before you travel. Depending on your passport, you may need an e-Visa or electronic travel authorization before you fly. Your passport must be valid for at least six months beyond your travel dates. Comprehensive travel insurance is required and is not included in the tour price.`,
    },
  ];
}
