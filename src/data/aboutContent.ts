/**
 * Copy for the About page, shared by the React page (src/pages/AboutPage.tsx)
 * and the no-JS prerender (server/staticSite.ts), so crawlers and AI agents
 * read the same text visitors see.
 */

/** A paragraph as runs of text; `strong` runs are emphasised. */
export type RichText = Array<string | { strong: string }>;

export const ABOUT_HERO = {
  eyebrow: 'Boutique Small-Group Travel',
  heading: 'About Us',
  tagline: 'Travel Deeper. Connect Better. Remember Forever.',
};

export const ABOUT_STORY = {
  eyebrow: 'Who We Are',
  heading: 'Travel Deeper. Connect Better. Remember Forever.',
  paragraphs: [
    ['At Atlas Global Tours, we believe travel is about much more than visiting famous landmarks or looking at ancient stones. It is about discovering the soul of a destination through its people, traditions, stories, and everyday life.'],
    [
      'We are a boutique travel company, carefully selecting destinations and experiences that create meaningful connections and unforgettable memories. Our small groups, with ',
      { strong: 'no more than 10 travellers' },
      ', allow us to travel at a slower pace, connect more deeply, and experience places beyond the usual tourist routes.',
    ],
    ["We believe the most memorable moments often happen away from the monuments. They happen when you sit around a local family's table, learn to cook a traditional dish, dance to local music, sing with new friends, paint with local artists, or listen to stories and myths passed down through generations."],
    ['We want you to feel the difference, not just see it. Meet local people, understand their way of life, share their traditions, and become part of the places you visit, even if only for a little while.'],
  ] as RichText[],
  turn: "But our journey doesn't end when the tour is over.",
  community:
    'Atlas Global Tours is more than a travel company. It is a community. We bring people together through shared experiences, lasting friendships, and a common love of discovery. We stay connected long after the journey ends, because the people we meet along the way become part of our extended travel family.',
  closing: 'This is our way of travelling. This is the Atlas Global way.',
};

export const ABOUT_PILLARS = [
  {
    id: 'accommodations',
    title: 'Handpicked Accommodations',
    text: 'Carefully selected lodging options known for their unique character, high quality, and exceptional guest experiences.',
  },
  {
    id: 'departures',
    title: 'Departures Guaranteed',
    text: 'Every tour is a guaranteed departure. It runs even if only one person has booked, so you can plan your journey with confidence.',
  },
  {
    id: 'small-groups',
    title: 'Small Group Tours · Up to 10 People',
    text: 'Intimate groups capped at 10 travellers allow us to dine at family-run tables, travel at a relaxed pace, and venture far beyond crowded tourist buses.',
  },
] as const;

export const ABOUT_CULTURE = {
  eyebrow: 'Our Culture',
  heading: 'Gathering Moments.',
  statement: 'We plan every route with care, then leave room for the moments nobody can plan.',
  text: "It might be a seat at a family's table, a second glass of tea, or a last dinner where people who arrived as strangers say goodbye as friends. We choose our guides, our pace and the size of our groups to make room for moments like these.",
  /** Our own groups, not stock photos: keep it that way when changing them. */
  photos: [
    {
      src: '/images/tours/immersive-eastern-turkiye/atlas-global-tours-group-celebrating-the-final-day-dinner-together.webp',
      alt: 'Atlas Global Tours group and their guide smiling around a table at the final-day dinner',
      caption: 'The final-day dinner on one of our Türkiye tours.',
    },
    {
      src: '/images/tours/immersive-eastern-turkiye/tour-group-in-headscarves-posing-inside-hagia-sophia-with-their-guide.webp',
      alt: 'Three travellers in headscarves with their guide under the chandeliers of Hagia Sophia',
      caption: 'Three of our travellers with their guide inside Hagia Sophia, Istanbul.',
    },
  ],
  mission:
    'To take small groups beyond the sights, with passionate local guides who bring you into the everyday life of a place.',
  vision:
    'To bring together a worldwide community of conscious travellers, and to see the places we visit gain from our coming.',
  valuesHeading: 'What we hold to',
  values: [
    { name: 'Authenticity', text: 'We introduce you to the people behind a place: its cooks, artists and storytellers.' },
    { name: 'Immersive Exploration', text: 'You cook, paint, sing and dance alongside the people who live there.' },
    { name: 'Responsible Travel', text: 'We keep our footprint small and support the communities that host us.' },
    { name: 'Respect and Understanding', text: 'We arrive as guests, and take time to learn the customs of each home and holy place.' },
    { name: 'Personal Growth', text: 'A slower pace leaves time for the conversations that change how you see the world.' },
    { name: 'Quality and Expertise', text: 'Local guides and handpicked places to stay, for groups of no more than 10.' },
  ],
};

export const ABOUT_TESTIMONIALS = {
  eyebrow: 'Client Testimonials',
  heading: 'Real travelers. Real stories.',
  intro: 'What travelers wrote about us on Google, Trustpilot and TourRadar, in their own words.',
};

export const ABOUT_RESPONSIBLE = {
  eyebrow: 'Ethical & Responsible Tourism',
  heading: 'Atlas Cares & Sustainable Journeys',
  text: [
    'We operate on the conviction that travel must empower local communities and safeguard fragile cultural heritage. Through ',
    { strong: 'Atlas Cares' },
    ', our ',
    { strong: '7 Core Sustainability Pillars' },
    ', and strict compliance with the ',
    { strong: 'Modern Slavery Act' },
    ', we ensure our small-group departures create lasting positive impact rather than exploitation.',
  ] as RichText,
  links: [
    { href: '/sustainable-tourism', label: 'Sustainable Tourism' },
    { href: '/responsible-travel', label: 'Fair Travels Protocol' },
    { href: '/atlas-cares', label: 'Atlas Cares Initiative' },
    { href: '/modern-slavery-act', label: 'Modern Slavery Act Statement' },
  ],
};

export const ABOUT_SOCIAL = {
  eyebrow: 'Follow Our Community',
  heading: 'Find us on your favorite channel',
  text: 'See our journeys, local guides and company news, or message us on WhatsApp with a question.',
};
