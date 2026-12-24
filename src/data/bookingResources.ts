/**
 * Content of /booking-resources, shared by the app (src/pages/BookingResourcesPage.tsx),
 * the no-JS page (server/staticSite.ts), the Markdown version (server/pageMarkdown.ts)
 * and the FAQ schema (src/seo/routeMeta.ts).
 *
 * Booking rules here summarise the Terms (src/pages/PoliciesPage.tsx). Change both together.
 */
import type { HubFaq } from './hubFaqs.ts';

export interface ResourceCard {
  title: string;
  text: string;
  /** A page on this site, or "#id" for a section of this page. */
  href: string;
  image: string;
  alt: string;
}

export interface ResourceSection {
  id: string;
  heading: string;
  paragraphs: string[];
  table?: { head: [string, string]; rows: Array<[string, string]> };
  links: Array<{ label: string; href: string }>;
}

const IMAGES = '/images/booking-resources';

export const BOOKING_RESOURCES_COPY = {
  heading: 'Booking resources and trip information',
  intro:
    'Everything to read before you book, before you pack and after you come home. Choose a topic, or write to us if you cannot find your answer.',
  hero: {
    image: `${IMAGES}/hero.webp`,
    alt: 'Hot air balloons floating over the valleys of Cappadocia at sunrise',
  },
  help: {
    image: `${IMAGES}/help.webp`,
    alt: 'Felucca sailing on the Nile past the golden dunes of Aswan',
    heading: 'Still have a question?',
    text: 'Tell us your tour and your dates. A person from our team will read your message and reply.',
  },
};

export const RESOURCE_CARDS: ResourceCard[] = [
  {
    title: 'Booking conditions',
    text: 'The full terms you agree to when you book.',
    href: '/terms',
    image: `${IMAGES}/booking-conditions.webp`,
    alt: 'Stari Most, the old bridge of Mostar, over the Neretva River',
  },
  {
    title: 'Deposits and payments',
    text: 'What you pay first, and how to split the rest.',
    href: '#payments',
    image: `${IMAGES}/payments.webp`,
    alt: 'Colorful glass lamps in the Grand Bazaar, Istanbul',
  },
  {
    title: 'Trip cancellations',
    text: 'How much we refund, and when.',
    href: '#cancellations',
    image: `${IMAGES}/cancellations.webp`,
    alt: 'Bay of Kotor and the old town below the mountains of Montenegro',
  },
  {
    title: 'Entry, visas and health',
    text: 'Passport rules and where to check yours.',
    href: '#entry',
    image: `${IMAGES}/entry.webp`,
    alt: 'The Treasury at Petra, Jordan',
  },
  {
    title: 'Travel insurance',
    text: 'What a good policy should cover.',
    href: '/blog/how-to-choose-travel-insurance',
    image: `${IMAGES}/insurance.webp`,
    alt: 'Traditional gulet sailing by the coast near Kekova, Türkiye',
  },
  {
    title: 'Booking FAQs',
    text: 'Short answers to common questions.',
    href: '#faqs',
    image: `${IMAGES}/faqs.webp`,
    alt: 'Colorful silk lanterns in Hoi An, Vietnam',
  },
  {
    title: 'When to book',
    text: 'How far ahead to reserve your place.',
    href: '/blog/tour-booking-deadlines',
    image: `${IMAGES}/when-to-book.webp`,
    alt: 'Train crossing the Nine Arch Bridge in Ella, Sri Lanka',
  },
  {
    title: 'Safe travels',
    text: 'Simple habits that keep a trip easy.',
    href: '/blog/guided-travel-safety-guide',
    image: `${IMAGES}/safe-travels.webp`,
    alt: 'Sandstone cliffs and desert floor in Wadi Rum, Jordan',
  },
  {
    title: 'Travel alerts',
    text: 'Official advice for every country.',
    href: '#travel-alerts',
    image: `${IMAGES}/travel-alerts.webp`,
    alt: 'Elephants on the plains of the Masai Mara, Kenya',
  },
  {
    title: 'What to pack',
    text: 'Clothes and essentials for a guided tour.',
    href: '/blog/guided-travel-packing-tips',
    image: `${IMAGES}/packing.webp`,
    alt: 'Camel caravan resting in the Sahara, Morocco',
  },
  {
    title: 'Manage my booking',
    text: 'Sign in to see your trip and vouchers.',
    href: '/account',
    image: `${IMAGES}/my-booking.webp`,
    alt: 'Dubrovnik old port and city walls, Croatia',
  },
  {
    title: 'Share trip feedback',
    text: 'Tell us what went well, and what did not.',
    href: '#feedback',
    image: `${IMAGES}/feedback.webp`,
    alt: 'Smiling ice cream seller in a fez holding up dondurma in Türkiye',
  },
];

export const RESOURCE_SECTIONS: ResourceSection[] = [
  {
    id: 'payments',
    heading: 'Deposits and payments',
    paragraphs: [
      'A deposit of 10% of the tour price holds your place. It is not refundable, because we use it to reserve your hotels, guide and transport.',
      'On most multi-day tours you can pay the rest in up to four parts, or pay everything at once for a 5% discount. How many parts you can choose depends on how soon the tour starts.',
      'The last payment is due 7 days before the tour starts. Before you confirm, the booking page shows each amount and its date. If you book 7 days or less before departure, the full price is due straight away.',
    ],
    links: [
      { label: 'Read the payment terms', href: '/terms' },
      { label: 'Browse multi-day tours', href: '/tours' },
    ],
  },
  {
    id: 'cancellations',
    heading: 'Trip cancellations',
    paragraphs: [
      'To cancel, email info@atlasglobaltours.com. The refund depends on the day we receive your message.',
      'All our tours are guaranteed departures, so we never cancel because too few people have booked. If we have to cancel for safety or events outside our control, you receive either a full refund of what you paid us or a move to another departure with no extra fee. We cannot refund flights, visas or other costs you paid to someone else, so travel insurance is worth having.',
    ],
    table: {
      head: ['When you tell us', 'What you get back'],
      rows: [
        ['More than 61 days before departure', 'Everything except the 10% deposit'],
        ['30 to 60 days before', '50% of the tour price'],
        ['Less than 30 days before', 'No refund'],
      ],
    },
    links: [
      { label: 'Read the full cancellation terms', href: '/terms' },
      { label: 'What tour insurance covers', href: '/blog/tour-insurance-coverage' },
    ],
  },
  {
    id: 'entry',
    heading: 'Entry, visas and health',
    paragraphs: [
      'Your passport should be valid for at least six months after the day you plan to leave the country you are visiting. Check that your name matches your flight ticket exactly.',
      'Visa rules depend on your nationality and change without much warning. You are responsible for your own visa, so check with the embassy or your government before you buy flights, and again a month before you go.',
      'For vaccines and medicines, ask your doctor or a travel clinic at least a month before you go. Tell us when you book about any medical condition, limited mobility or serious food allergy.',
    ],
    links: [
      { label: 'CDC health advice by country', href: 'https://wwwnc.cdc.gov/travel/destinations/list' },
      { label: 'Morocco entry rules for US travelers', href: '/blog/visa-requirements-morocco-us-travelers' },
      { label: 'How to prepare for guided travel', href: '/blog/how-to-prepare-for-guided-travel' },
    ],
  },
  {
    id: 'travel-alerts',
    heading: 'Travel alerts',
    paragraphs: [
      'Read your own government’s advice before you book and again before you fly. It can also affect whether your insurance is valid.',
      'If advice changes for a place on your route, write to us and we will explain what it means for your dates.',
    ],
    links: [
      { label: 'United States: travel advisories', href: 'https://travel.state.gov/en/international-travel/travel-advisories.html' },
      { label: 'United Kingdom: foreign travel advice', href: 'https://www.gov.uk/foreign-travel-advice' },
      { label: 'Canada: travel advice and advisories', href: 'https://travel.gc.ca/travelling/advisories' },
      { label: 'Australia: Smartraveller', href: 'https://www.smartraveller.gov.au/' },
      { label: 'Travel news from our destinations', href: '/news' },
    ],
  },
  {
    id: 'feedback',
    heading: 'Share trip feedback',
    paragraphs: [
      'If something is wrong during your tour, tell your tour leader straight away. Most problems can be solved the same day.',
      'After the trip, open the page of the tour you took and choose “Write a review”. For a complaint, email info@atlasglobaltours.com within 14 days of the end of the tour.',
    ],
    links: [
      { label: 'Find your tour', href: '/tours' },
      { label: 'Email us', href: 'mailto:info@atlasglobaltours.com' },
    ],
  },
];

export const BOOKING_FAQ_HEADING = 'Booking FAQs';

export const BOOKING_FAQS: HubFaq[] = [
  {
    question: 'How do I book a tour?',
    answer:
      'Open the tour, choose a departure date and the number of travelers, then follow the booking steps. If you would like to talk first, send us a message from the Contact page.',
  },
  {
    question: 'How many people are in a group?',
    answer: 'No more than 10 on our small-group tours, and most groups have six to eight travelers.',
  },
  {
    question: 'Are flights included in the price?',
    answer:
      'International flights are not included. Each tour page lists what the price covers, such as hotels, transport, entrance fees, guides and some meals.',
  },
  {
    question: 'Can I join a tour on my own?',
    answer:
      'Yes. Every departure is guaranteed, so your tour runs even if you are the only person booked. A single room costs extra, and the tour page shows how much. You can ask to share a twin room instead. If we cannot find a roommate for you, the single supplement applies.',
  },
  {
    question: 'Do I need travel insurance?',
    answer:
      'We strongly recommend it, and some active trips may require it. Look for a policy that covers medical care, emergency evacuation, cancellation and baggage.',
  },
  {
    question: 'Can the route change after I book?',
    answer:
      'Sometimes. A closed road, bad weather or a museum under repair can force a change. When that happens, we offer something of equal or better value.',
  },
  {
    question: 'Can you plan a private trip?',
    answer: 'Yes. Tell us your dates, group size and interests on the Contact page and we will suggest a route and a price.',
  },
];
