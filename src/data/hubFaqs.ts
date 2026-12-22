/**
 * Questions travelers ask about small-group and cultural tours in general,
 * answered on the two hubs: /tours and /destinations. Shared by the pages, their
 * prerendered HTML, Markdown and FAQPage data.
 *
 * Tour pages answer related questions about one tour (src/data/tourQuestions.ts).
 * Write each answer for its own page; do not copy text between them.
 */
export interface HubFaq {
  question: string;
  answer: string;
}

export const HUB_FAQ_HEADING = 'Frequently asked questions';

export const TOURS_HUB_FAQS: HubFaq[] = [
  {
    question: 'Where can I find small group tours with a maximum of about 10 travelers?',
    answer:
      'On this page: no departure takes more than 10. When you look elsewhere, ask for the maximum rather than the average, because some companies use “small group” for 16 people or more.',
  },
  {
    question: 'What should I look for when choosing a small group guided tour overseas?',
    answer:
      'Check five things: the maximum group size, whether the guide is licensed, what the price includes, how long you spend on the road each day, and the cancellation terms. A clear day-by-day itinerary should answer most of them before you ask.',
  },
  {
    question: 'How do small group tours compare with large coach tours for cultural travel?',
    answer:
      'Coach tours often cost less and suit travelers who mainly want the big sights. A small group moves faster, hears the guide more easily and fits into family homes, workshops and narrow old streets where 40 people cannot go.',
  },
  {
    question: 'Which small group tours include authentic local experiences and major UNESCO sites?',
    answer:
      'Several of ours do. In Morocco you walk the medina of Fes and eat with local families. In Egypt you see the pyramids and cook in a Cairo home. In Armenia you visit Geghard Monastery and have dinner with a family.',
  },
  {
    question: 'What are the best small group international tours for travelers who want more personal attention?',
    answer:
      'Look for a low group limit and one guide who stays with you, so there is time for your questions and your pace. Choose the country first, then compare how much of each day is guided and how much is free.',
  },
];

export const DESTINATIONS_HUB_FAQS: HubFaq[] = [
  {
    question: 'Which guided cultural tours go beyond the standard tourist attractions?',
    answer:
      'Look for lesser-known stops named in the itinerary. Examples from our destinations are Divriği and Mardin in Türkiye, Midelt in Morocco, Dougga in Tunisia and the cave town of Uplistsikhe in Georgia.',
  },
  {
    question: 'How can I compare cultural tours that combine famous landmarks with hidden gems?',
    answer:
      'Read two itineraries side by side and mark the famous sights, the quieter places and the hours of driving. Our Türkiye, Egypt and Jordan pages have a table of the main sights and lesser-known stops on each tour.',
  },
  {
    question: 'What international cultural tours are suitable for travelers who want knowledgeable local guides?',
    answer:
      'Choose tours led by people who live in the country, because they know its language, history and daily life. In places such as Türkiye, Egypt and Jordan, guides also need an official license, so ask whether yours has one.',
  },
  {
    question: 'Where can I find immersive cultural tours with a relaxed pace and personal service?',
    answer:
      'Look for two-night stays, free afternoons and short drives. Jordan has a free day in Amman, Sri Lanka ends with days by the sea, and our Istanbul trips stay in one city. A 10-day trip across several countries is always busier.',
  },
  {
    question: 'What are the best cultural immersion tours for experiencing local food, history and daily life?',
    answer:
      'Pick a country whose food interests you as much as its history. Türkiye, Morocco and Egypt are strong choices: you can take a cooking class, eat in a family home and visit ancient sites on the same trip.',
  },
];
