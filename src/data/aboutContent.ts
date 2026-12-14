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
    text: 'Minimum 2 number of guests is required for that trip to run — giving you confidence and peace of mind when planning your journey.',
  },
  {
    id: 'small-groups',
    title: 'Small Group Tours · 2 – 10 People',
    text: 'Intimate groups capped at 10 travellers allow us to dine at family-run tables, travel at a relaxed pace, and venture far beyond crowded tourist buses.',
  },
] as const;

export const ABOUT_CULTURE = {
  eyebrow: 'Our Culture',
  heading: 'Gathering Moments.',
  quote: [
    "At Atlas Global Tours, we're driven by a set of core values that shape everything we do. We believe in ",
    { strong: 'authenticity' },
    ", bringing you face-to-face with the true heart of each destination. We're committed to ",
    { strong: 'responsible travel' },
    ', minimizing our footprint and supporting local communities. Our mission is to provide immersive experiences that connect you with diverse cultures, fostering personal growth and positive impact. Our vision is to be the leading provider of responsible travel worldwide, inspiring a global community of conscious explorers.',
  ] as RichText,
  mission:
    'To offer expertly crafted tours in diverse destinations, led by passionate local guides, ensuring enriching and transformative travel experiences.',
  vision:
    'To be the leading provider of immersive and responsible travel experiences worldwide, recognized for our commitment to authenticity, sustainability, and cultural exchange.',
  values: [
    'Authenticity',
    'Immersive Exploration',
    'Responsible Travel',
    'Respect and Understanding',
    'Personal Growth',
    'Quality and Expertise',
  ],
};

export const ABOUT_IMPACT_STATS = [
  { value: '500+', label: 'Trips and Tours' },
  { value: '30+', label: 'Countries' },
  { value: '50+', label: 'Outdoor Activities' },
  { value: '50K+', label: 'Happy Nomads' },
] as const;

export const ABOUT_TESTIMONIALS = {
  eyebrow: 'Client Testimonials',
  heading: 'Real travelers. Real stories.',
  intro: 'Real opinions from our extended travel family to help you make the right choice.',
  items: [
    {
      name: 'Katie Pngt',
      trip: '10-Day Immersive Tour of Egypt',
      rating: 5,
      text: 'I highly recommend traveling with Atlas Global Tours! I took a 10-day immersive tour of Egypt, and it was an incredible experience. Our guide, Bakari, was outstanding—knowledgeable, engaging, and attentive to everyone in the group. We were also fortunate to have a wonderful group of fellow travelers. January is the perfect time to visit Egypt, and the tour was exceptionally well-organized, covering all the must-see sights. A big thank you for an unforgettable journey!',
    },
  ],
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
  heading: 'Connect on TikTok & LinkedIn',
  text: 'See real on-the-ground expedition videos from our local guides, behind-the-scenes cultural moments, and company updates.',
};
