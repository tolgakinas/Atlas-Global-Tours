/**
 * Route → SEO metadata resolver shared by the Express server (initial HTML for
 * crawlers and link-preview bots) and the React client (in-app navigation).
 * Pure module: no DOM, no Node APIs.
 */
import { DESTINATION_COUNTRIES, tourMatchesCountry } from '../data/toursData.ts';
import { wholeUp } from '../utils/currencyFormat.ts';
import { destinationFaqs, destinationGuide } from '../data/destinationGuides.ts';
import { TOUR_SEO_TITLES } from './tourSeoTitles.ts';
import { findLandingPage, landingTours, type LandingPage } from '../data/landingPages.ts';
import type { DestinationCountry, Tour } from '../data/toursData.ts';
import type { Post } from '../data/postsData.ts';
import { NEWS_SOURCES } from '../data/news.ts';
import { BOOKING_FAQS, BOOKING_RESOURCES_COPY } from '../data/bookingResources.ts';
import { SALE, getTourDeal, saleSummary, toursOnSale } from '../utils/tourDeals.ts';
import { tourGalleryAlt, tourHeroAlt } from '../utils/imageAlt.ts';
import { buildTourFaq } from '../utils/tourFaq.ts';
import { DESTINATIONS_HUB_FAQS, TOURS_HUB_FAQS, type HubFaq } from '../data/hubFaqs.ts';
import { TOUR_SEO_DESCRIPTIONS } from './tourSeoDescriptions.ts';
import {
  CONTACT_EMAIL,
  CONTACT_PHONE,
  DEFAULT_OG_IMAGE,
  POSTAL_ADDRESS,
  SITE_NAME,
  SOCIAL_PROFILES,
  SITE_ORIGIN,
  absoluteUrl,
} from './siteConfig.ts';

export interface RouteMeta {
  status: 200 | 404;
  title: string;
  description: string;
  /** Absolute canonical URL. Omitted for 404s. */
  canonical?: string;
  image: string;
  imageAlt: string;
  /**
   * Page-specific link-preview image (og:image / twitter:image). Set on tour
   * and blog post pages that have their own photo; every other page shares
   * the logo card (SHARE_IMAGE_PATH).
   */
  shareImage?: { url: string; alt: string };
  ogType: 'website' | 'article';
  noindex: boolean;
  jsonLd: object[];
}

interface StaticRoute {
  title: string;
  description: string;
  noindex?: boolean;
  /** Include in sitemap.xml */
  sitemap?: boolean;
}

/** Canonical static routes. Keys have no trailing slash. */
export const STATIC_ROUTES: Record<string, StaticRoute> = {
  '/': {
    title: "Small Group Tours, Max 10 Guests | Atlas Global Tours",
    description:
      "Small group tours capped at 10 guests (average 6–8) across Europe, Asia, Africa and the Middle East, run exclusively by licensed local guides.",
    sitemap: true,
  },
  '/tours': {
    title: "Small Group Tours, Max 10 Guests: Cultural Trips Abroad",
    description:
      "Small group tours of up to 10 guests across Europe, Asia, Africa and the Middle East: multi-day cultural trips led exclusively by licensed local guides.",
    sitemap: true,
  },
  '/day-tours': {
    title: "Small Group Day Tours & Excursions | Atlas Global Tours",
    description:
      "Small-group day tours of up to 10 guests and cultural walking excursions led by licensed local historians with skip-the-line access.",
    sitemap: true,
  },
  '/destinations': {
    title: "Tour Destinations: Small Groups | Atlas Global Tours",
    description:
      "Browse small group tours by country, from Türkiye, Jordan and Egypt to Vietnam: up to 10 guests, licensed local guides and a travel guide for each place.",
    sitemap: true,
  },
  '/blog': {
    title: "Travel Journal: Guides & Trip Ideas | Atlas Global Tours",
    description:
      "Seasonal guides, hiking notes, culinary stories, and expedition dispatches from Atlas Global Tours field leaders.",
    sitemap: true,
  },
  '/pdf': {
    title: "Travel Guides in PDF: Free Downloads | Atlas Global Tours",
    description:
      "Download any Atlas Global Tours travel guide as a free PDF: itineraries, best times to visit, visas, food and culture, ready to print or read offline.",
    sitemap: true,
  },
  '/booking-resources': {
    title: "Booking Resources & Trip Information | Atlas Global Tours",
    description:
      "Booking help from Atlas Global Tours: deposits, cancellation refunds, visas and health, travel alerts, insurance, packing and answers to common questions.",
    sitemap: true,
  },
  '/deals': {
    title: `Early Booking Sale: ${SALE.percentOff}% Off ${SALE.year} Tours | Atlas Global Tours`,
    description:
      `Early Booking Sale: ${SALE.percentOff}% off all small-group tours and day tours departing in ${SALE.year} when you book by ${SALE.bookByLabel}. Led by licensed local guides.`,
    sitemap: true,
  },
  '/news': {
    title: "Travel News From Our Destinations | Atlas Global Tours",
    description:
      "The latest stories about Türkiye, the Balkans, the Caucasus, the Middle East, North Africa and our other destinations from BBC Travel, CNN Travel, Euronews, Travel Weekly and more, checked daily.",
    // Other publishers' headlines and summaries: useful to visitors, not ours to rank.
    // noindex, follow keeps it out of search results and the sitemap; its links still count.
    noindex: true,
    sitemap: false,
  },
  '/about': {
    title: "About Us: Small Groups, Local Guides | Atlas Global Tours",
    description:
      "Founded in 2012, Atlas Global Tours operates small-group journeys of up to 10 guests with 100% licensed local guides.",
    sitemap: true,
  },
  '/contact': {
    title: "Contact Us & Custom Trip Requests | Atlas Global Tours",
    description:
      "Speak directly with our expedition specialists by email, phone, or WhatsApp for tailored itineraries and group departures.",
    sitemap: true,
  },
  '/advisor': {
    title: "Travel Advisor & Agent Program | Atlas Global Tours",
    description:
      "Partner with Atlas Global Tours: dedicated travel advisor portal with competitive commissions and direct support.",
    // Public so new agencies can find it and register; the panel itself needs a sign-in.
    sitemap: true,
  },
  '/terms': {
    title: "Booking Terms & Conditions | Atlas Global Tours",
    description: "Review deposit schedules, installment terms, cancellation windows, and traveler responsibilities.",
    sitemap: true,
  },
  '/privacy': {
    title: "Privacy & Cookie Policy | Atlas Global Tours",
    description: "How Atlas Global Tours safeguards traveler personal data, encrypted bookings, and privacy rights.",
    sitemap: true,
  },
  '/modern-slavery-act': {
    title: "Modern Slavery Statement | Atlas Global Tours",
    description: "Transparency statement on ethical labor standards and human rights across our global supply chain.",
    sitemap: true,
  },
  '/sustainable-tourism': {
    title: "Sustainable Tourism Policy | Atlas Global Tours",
    description: "Our commitment to low-impact small-group travel, heritage preservation, and local community partnerships.",
    sitemap: true,
  },
  '/responsible-travel': {
    title: "Responsible Travel Charter | Atlas Global Tours",
    description: "Fair wages for licensed local guides, micro-economy support, and ethical wildlife and cultural practices.",
    sitemap: true,
  },
  '/atlas-cares': {
    title: "Atlas Cares Community Initiative | Atlas Global Tours",
    description: "Direct community giveback supporting local education, artisans, and regional conservation initiatives.",
    sitemap: true,
  },
  '/sitemap': {
    title: "Sitemap: All Tours & Pages | Atlas Global Tours",
    description: "Complete directory of small-group tours, field journal dispatches, sustainability charters, and booking portals at Atlas Global Tours.",
    sitemap: true,
  },
  // Utility pages: reachable but kept out of the index.
  '/login': { title: 'Traveler Login | Atlas Global Tours', description: 'Sign in to manage your Atlas Global Tours booking.', noindex: true },
  '/account': { title: 'My Account | Atlas Global Tours', description: 'Your Atlas Global Tours bookings.', noindex: true },
  '/compare': { title: 'Compare Small Group Tours Side by Side | Atlas Global Tours', description: 'Compare itineraries, group sizes, departure dates, inclusions, and seasonal pricing side by side.', noindex: true },
  '/operations': { title: 'Operations | Atlas Global Tours', description: 'Operations dashboard.', noindex: true },
  '/admin': { title: 'Admin | Atlas Global Tours', description: 'Admin dashboard.', noindex: true },
};

/**
 * Alternate spellings that render the same page. The server 301-redirects
 * these to the canonical path so only one URL gets indexed.
 */
export const ROUTE_ALIASES: Record<string, string> = {
  '/auth': '/login',
  '/consultant': '/advisor',
  '/bookingterms': '/terms',
  '/booking-terms': '/terms',
  '/terms-and-conditions': '/terms',
  '/policies': '/terms',
  '/privacypolicy': '/privacy',
  '/privacy-policy': '/privacy',
  '/modern-slavery': '/modern-slavery-act',
  '/sustainability': '/sustainable-tourism',
  '/responsibletravel': '/responsible-travel',
  '/fairtravels': '/responsible-travel',
  '/fair-travels': '/responsible-travel',
  '/cares': '/atlas-cares',
  '/sitemap.html': '/sitemap',
};

export function normalizePath(pathname: string): string {
  let p = (pathname || '/').split('?')[0].split('#')[0];
  if (!p.startsWith('/')) p = `/${p}`;
  p = p.replace(/\/{2,}/g, '/');
  if (p.length > 1) p = p.replace(/\/+$/, '');
  return p || '/';
}

export function findTourBySlug(tours: Tour[], slug: string): Tour | undefined {
  return tours.find((t) => t.slug === slug && t.is_published !== false);
}

export function destinationCountriesWithTours(tours: Tour[]): DestinationCountry[] {
  return DESTINATION_COUNTRIES.filter(
    (c) =>
      c.listWithoutTours ||
      tours.some((t) => t.is_published !== false && tourMatchesCountry(t, c.name, c.continent))
  );
}

export function findDestinationCountry(tours: Tour[], id: string): DestinationCountry | undefined {
  return destinationCountriesWithTours(tours).find((c) => c.id === id);
}

function cleanText(raw: string): string {
  return (raw || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&[a-z0-9#]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Shorter descriptions are often replaced by Google and waste the snippet. */
const MIN_DESCRIPTION_LENGTH = 70;

export function truncateDescription(raw: string, max = 158): string {
  const text = cleanText(raw);
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > 100 ? cut.slice(0, lastSpace) : cut).replace(/[,.;:\s]+$/, '')}…`;
}

function breadcrumbs(items: Array<{ name: string; path: string }>): object {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export interface HomeFaqItem {
  question: string;
  answer: string;
}

export const HOME_FAQS: HomeFaqItem[] = [
  {
    question: 'How large are Atlas Global Tours small groups?',
    answer:
      'Our small-group multi-day expeditions and day tours are capped at a maximum of 10 travelers so every guest enjoys personal pacing, intimate boutique stays, and direct access to their guide.',
  },
  {
    question: 'Who leads Atlas Global Tours itineraries?',
    answer:
      'Every journey is operated directly and led exclusively by licensed local guides, historians, and regional specialists from the destination.',
  },
  {
    question: 'Can I book with a deposit and pay in installments?',
    answer:
      'Yes. Multi-day tours can be reserved online with a 10% deposit and flexible installment plans, or paid in full for an instant 5% multi-day full-payment discount.',
  },
  {
    question: 'Are departures guaranteed and suitable for solo travelers?',
    answer:
      'Yes. Every departure is guaranteed and runs even if only one person has booked. Solo travelers are welcome and pay the single supplement for a room of their own on multi-day tours. You can ask to share a twin room, and the supplement applies if we cannot find a roommate.',
  },
  {
    question: 'How far in advance can I book a day tour or multi-day tour?',
    answer:
      'Day tours can be booked online up to 48 hours before the scheduled departure time, and multi-day tours up to 7 days prior. Closer dates and custom private itineraries can be arranged via our contact desk.',
  },
];

/**
 * Dedicated Organization node (single-string @type so strict JSON-LD parsers
 * always detect a complete Organization entity).
 */
function organizationSchema(): object {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${SITE_ORIGIN}/#organization`,
    name: SITE_NAME,
    legalName: 'AGT Group LLC',
    url: `${SITE_ORIGIN}/`,
    logo: { '@type': 'ImageObject', url: absoluteUrl('/atlas-logo.png') },
    image: DEFAULT_OG_IMAGE,
    description:
      'Boutique tour operator running small-group multi-day journeys and day tours of up to 10 guests, led exclusively by licensed local guides across Europe, Asia, Africa and the Middle East.',
    foundingDate: '2012',
    telephone: CONTACT_PHONE,
    email: CONTACT_EMAIL,
    address: { '@type': 'PostalAddress', ...POSTAL_ADDRESS },
    areaServed: ['Europe', 'Asia', 'Africa', 'Middle East'],
    knowsAbout: ['Small group tours', 'Multi-day guided tours', 'Day tours', 'Cultural travel'],
    contactPoint: [
      {
        '@type': 'ContactPoint',
        contactType: 'reservations',
        telephone: CONTACT_PHONE,
        email: CONTACT_EMAIL,
        url: absoluteUrl('/contact'),
        availableLanguage: ['English'],
      },
    ],
    memberOf: { '@type': 'Organization', name: 'American Society of Travel Advisors (ASTA)', url: 'https://www.asta.org' },
    sameAs: SOCIAL_PROFILES,
  };
}

/**
 * Dedicated LocalBusiness node (with TravelAgency additionalType) linked to
 * the parent Organization.
 */
function localBusinessSchema(): object {
  return {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    '@id': `${SITE_ORIGIN}/#localbusiness`,
    additionalType: 'https://schema.org/TravelAgency',
    name: SITE_NAME,
    legalName: 'AGT Group LLC',
    url: `${SITE_ORIGIN}/`,
    logo: { '@type': 'ImageObject', url: absoluteUrl('/atlas-logo.png') },
    image: DEFAULT_OG_IMAGE,
    description:
      'US-based boutique tour operator (Albuquerque, NM) operating small-group guided expeditions and day tours worldwide with licensed local guides.',
    telephone: CONTACT_PHONE,
    email: CONTACT_EMAIL,
    priceRange: '$$-$$$',
    address: { '@type': 'PostalAddress', ...POSTAL_ADDRESS },
    areaServed: ['Europe', 'Asia', 'Africa', 'Middle East'],
    openingHoursSpecification: [
      {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
        opens: '09:00',
        closes: '18:00',
      },
    ],
    parentOrganization: { '@id': `${SITE_ORIGIN}/#organization` },
    sameAs: SOCIAL_PROFILES,
  };
}

function websiteSchema(): object {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${SITE_ORIGIN}/#website`,
    name: SITE_NAME,
    url: `${SITE_ORIGIN}/`,
    inLanguage: 'en-US',
    publisher: { '@id': `${SITE_ORIGIN}/#organization` },
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${SITE_ORIGIN}/tours?q={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  };
}

/** Homepage-only nodes: WebPage, tour catalogues, Service, Journal Blog/Articles, and FAQPage. */
function homePageSchemas(
  tours: Tour[],
  posts: Array<Post & { metaDescription?: string; authorName?: string }> = []
): object[] {
  const published = tours.filter((t) => t.is_published !== false);
  const route = STATIC_ROUTES['/'];
  const catalogue = (list: Tour[], name: string, path: string) => ({
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    '@id': `${absoluteUrl(path)}#list`,
    name,
    url: absoluteUrl(path),
    numberOfItems: list.length,
    itemListElement: list.slice(0, 20).map((tour, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      item: tourListItem(tour),
    })),
  });

  const recentPosts = [...posts]
    .filter((p) => p.status === 'published' || p.status === 'publish')
    .sort((a, b) => (b.published_at || '').localeCompare(a.published_at || ''))
    .slice(0, 5);

  const nodes: object[] = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      '@id': `${SITE_ORIGIN}/#webpage`,
      url: `${SITE_ORIGIN}/`,
      name: route.title,
      description: route.description,
      inLanguage: 'en-US',
      isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
      about: { '@id': `${SITE_ORIGIN}/#organization` },
      primaryImageOfPage: DEFAULT_OG_IMAGE,
    },
    catalogue(published.filter((t) => t.tour_type !== 'day'), 'Multi-day small group tours', '/tours'),
    catalogue(published.filter((t) => t.tour_type === 'day'), 'Day tours', '/day-tours'),
    {
      '@context': 'https://schema.org',
      '@type': 'Service',
      '@id': `${SITE_ORIGIN}/#service`,
      name: 'Small group guided tours',
      serviceType: 'Guided tour operation',
      description:
        'Small-group multi-day journeys and day tours of up to 10 guests, led by licensed local guides, with custom itineraries on request.',
      provider: { '@id': `${SITE_ORIGIN}/#organization` },
      areaServed: ['Europe', 'Asia', 'Africa', 'Middle East'],
      url: absoluteUrl('/tours'),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      '@id': `${SITE_ORIGIN}/#faq`,
      mainEntity: HOME_FAQS.map((faq) => ({
        '@type': 'Question',
        name: faq.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: faq.answer,
        },
      })),
    },
  ];

  if (recentPosts.length > 0) {
    nodes.push({
      '@context': 'https://schema.org',
      '@type': 'Blog',
      '@id': `${SITE_ORIGIN}/blog#blog`,
      name: `${SITE_NAME} Travel Journal`,
      url: absoluteUrl('/blog'),
      publisher: { '@id': `${SITE_ORIGIN}/#organization` },
      blogPost: recentPosts.map((post) => ({
        '@type': 'Article',
        headline: cleanText(post.title).slice(0, 110),
        description: truncateDescription(post.metaDescription || post.excerpt || post.title),
        url: absoluteUrl(`/blog/${post.slug}`),
        image: post.cover_image || DEFAULT_OG_IMAGE,
        datePublished: post.published_at || post.created_at || undefined,
        dateModified: post.updated_at || post.published_at || undefined,
        author: { '@type': 'Organization', name: post.authorName || SITE_NAME, url: `${SITE_ORIGIN}/` },
        publisher: { '@id': `${SITE_ORIGIN}/#organization` },
      })),
    });
  }

  return nodes;
}

/** The original price of a tour on sale, marked up as a strikethrough price. */
function strikethroughPrice(tour: Tour): Record<string, unknown> {
  const deal = getTourDeal(tour);
  if (!deal) return {};
  return {
    priceValidUntil: SALE.bookBy,
    priceSpecification: [
      {
        '@type': 'UnitPriceSpecification',
        price: (deal.priceCents / 100).toFixed(2),
        priceCurrency: tour.currency || 'USD',
      },
      {
        '@type': 'UnitPriceSpecification',
        priceType: 'https://schema.org/StrikethroughPrice',
        price: (deal.originalCents / 100).toFixed(2),
        priceCurrency: tour.currency || 'USD',
      },
    ],
  };
}

/** A compact TouristTrip for list contexts (the tour page carries the full one). */
function tourListItem(tour: Tour): object {
  const url = absoluteUrl(`/tours/${tour.slug}`);
  const item: Record<string, unknown> = {
    '@type': 'TouristTrip',
    name: tour.title,
    url,
    image: tourImage(tour),
    description: tourDescription(tour),
    provider: { '@id': `${SITE_ORIGIN}/#organization` },
  };
  if (tour.price_cents > 0) {
    item.offers = {
      '@type': 'Offer',
      price: (tour.price_cents / 100).toFixed(2),
      priceCurrency: tour.currency || 'USD',
      url,
      ...strikethroughPrice(tour),
    };
  }
  return item;
}

export function tourDescription(tour: Tour): string {
  const written = TOUR_SEO_DESCRIPTIONS[tour.slug];
  if (written) return written;
  const base = cleanText(tour.summary || tour.description || '');
  if (base.length >= 50) return truncateDescription(base);
  const kind = tour.tour_type === 'day' || tour.days <= 1 ? 'guided day tour' : `${tour.days}-day small group tour`;
  return truncateDescription(`${tour.title} — an authentic ${kind} led by licensed local guides. ${base}`);
}

export function tourImage(tour: Tour): string {
  return tour.hero_image || (tour.gallery && tour.gallery[0]) || DEFAULT_OG_IMAGE;
}

function tourAvailability(tour: Tour): string {
  const deps = tour.departuresList || [];
  if (deps.length === 0) return 'https://schema.org/InStock';
  const today = new Date().toISOString().slice(0, 10);
  const open = deps.some(
    (d) =>
      (!d.start_date || d.start_date >= today) &&
      d.status !== 'sold_out' &&
      (d.capacity == null || d.capacity - (d.seats_booked || 0) > 0)
  );
  return open ? 'https://schema.org/InStock' : 'https://schema.org/SoldOut';
}

/**
 * TouristTrip structured data. `aggregateRating` is only emitted when real,
 * verifiable reviews exist — Google treats invented ratings as spam.
 */
export function tourJsonLd(
  tour: Tour,
  rating?: { averageRating: number; totalReviews: number }
): object {
  const url = absoluteUrl(`/tours/${tour.slug}`);
  const schema: Record<string, any> = {
    '@context': 'https://schema.org',
    '@type': 'TouristTrip',
    name: tour.title,
    description: tourDescription(tour),
    url,
    image: [tourImage(tour), ...(tour.gallery || []).slice(0, 3)]
      .filter((v, i, a) => v && a.indexOf(v) === i)
      .map((src, i) => ({
        '@type': 'ImageObject',
        url: absoluteUrl(src),
        contentUrl: absoluteUrl(src),
        caption: i === 0 ? tourHeroAlt(tour) : tourGalleryAlt(tour, src, (tour.gallery || []).indexOf(src)),
      })),
    touristType: tour.tour_type === 'day' ? 'Day Tour' : 'Small Group Travel',
    provider: { '@id': `${SITE_ORIGIN}/#organization`, '@type': 'TravelAgency', name: SITE_NAME, url: `${SITE_ORIGIN}/` },
  };
  if (tour.days > 1) schema.touristTripDuration = `P${tour.days}D`;
  else if (tour.duration_hours) schema.touristTripDuration = `PT${tour.duration_hours}H`;
  if (tour.daysList && tour.daysList.length > 0) {
    schema.itinerary = {
      '@type': 'ItemList',
      itemListElement: tour.daysList.slice(0, 30).map((d: any, i: number) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: cleanText(d.title || `Day ${d.day_number ?? i + 1}`),
      })),
    };
  }
  if (tour.price_cents > 0) {
    schema.offers = {
      '@type': 'Offer',
      price: (tour.price_cents / 100).toFixed(2),
      priceCurrency: tour.currency || 'USD',
      availability: tourAvailability(tour),
      url,
      ...strikethroughPrice(tour),
    };
  }
  if (rating && rating.totalReviews > 0) {
    schema.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: rating.averageRating.toFixed(1),
      reviewCount: rating.totalReviews,
      bestRating: '5',
      worstRating: '1',
    };
  }
  return schema;
}

/**
 * "<title> | Atlas Global Tours" when that fits in Google's ~60 characters,
 * otherwise the title alone.
 */
export function withSiteName(title: string): string {
  const clean = title.replace(/\s+/g, ' ').trim();
  const full = `${clean} | ${SITE_NAME}`;
  return full.length <= MAX_TITLE_LENGTH ? full : clean;
}

const MAX_TITLE_LENGTH = 60;

/** Search title for a tour page (src/seo/tourSeoTitles.ts), falling back to the tour's own title. */
export function tourSeoTitle(tour: Pick<Tour, 'slug' | 'title'>): string {
  return withSiteName(TOUR_SEO_TITLES[tour.slug] || tour.title);
}

/** A page's own photo as its link-preview image, or undefined to keep the logo card. */
function pageShareImage(src: string | null | undefined, alt: string): RouteMeta['shareImage'] {
  const url = (src || '').trim();
  if (!url || url === DEFAULT_OG_IMAGE) return undefined;
  return { url: absoluteUrl(url), alt };
}

/**
 * FAQPage for the FAQ section of a tour page (built by the same buildTourFaq the
 * page renders), so it ships in the prerendered HTML. The single-supplement price
 * is given in the tour's own currency. When the tour sets no supplement of its own,
 * the page falls back to an admin-editable default that is unknown at build time,
 * so that one question is left out rather than guessed.
 */
function hubFaqJsonLd(path: string, faqs: HubFaq[]): object {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    '@id': `${absoluteUrl(path)}#faq`,
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: { '@type': 'Answer', text: faq.answer },
    })),
  };
}

function tourFaqJsonLd(tour: Tour): object | null {
  const ownPercent = tour.single_supplement_percent;
  const ownCents =
    typeof tour.single_supplement_cents === 'number' && tour.single_supplement_cents > 0
      ? tour.single_supplement_cents
      : undefined;
  const knownSupplement = typeof ownPercent === 'number' || ownCents !== undefined;
  const percent = ownPercent ?? 15;
  const cents = ownCents ?? wholeUp((tour.price_cents * percent) / 100);
  const currency = tour.currency || 'USD';
  const entries = buildTourFaq(tour, {
    singleSupplementPercent: percent,
    singleSupplementPrice: `+${currency} ${Math.round(cents / 100).toLocaleString('en-US')}`,
  }).filter((e) => knownSupplement || !e.question.includes('single supplement work'));
  if (entries.length === 0) return null;
  const url = absoluteUrl(`/tours/${tour.slug}`);
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    '@id': `${url}#faq`,
    url,
    mainEntity: entries.map((e) => ({
      '@type': 'Question',
      name: e.question,
      acceptedAnswer: { '@type': 'Answer', text: e.answer },
    })),
  };
}

export function buildTourMeta(tour: Tour, rating?: { averageRating: number; totalReviews: number }): RouteMeta {
  const isDay = tour.tour_type === 'day' || tour.days <= 1;
  return {
    status: 200,
    title: tourSeoTitle(tour),
    description: tourDescription(tour),
    canonical: absoluteUrl(`/tours/${tour.slug}`),
    image: tourImage(tour),
    imageAlt: tourHeroAlt(tour),
    shareImage: pageShareImage(tour.hero_image || tour.gallery?.[0], tour.title),
    ogType: 'website',
    noindex: false,
    jsonLd: [
      tourJsonLd(tour, rating),
      breadcrumbs([
        { name: 'Home', path: '/' },
        isDay ? { name: 'Day Tours', path: '/day-tours' } : { name: 'Tours', path: '/tours' },
        { name: tour.title, path: `/tours/${tour.slug}` },
      ]),
      tourFaqJsonLd(tour),
    ].filter((node): node is object => node !== null),
  };
}

/**
 * Question/answer pairs from an article's "Frequently asked questions" (or "FAQ")
 * section: each <h3> under that <h2> is a question, and the text up to the next
 * <h3> or <h2> is its answer. Returns [] for articles without such a section.
 */
export function extractArticleFaqs(html: string): { question: string; answer: string }[] {
  const section = /<h2[^>]*>\s*(?:frequently asked questions|faqs?)\s*<\/h2>([\s\S]*?)(?=<h2[\s>]|$)/i.exec(html || '');
  if (!section) return [];
  const faqs: { question: string; answer: string }[] = [];
  const re = /<h3[^>]*>([\s\S]*?)<\/h3>([\s\S]*?)(?=<h3[\s>]|$)/gi;
  // cleanText drops entities, so decode the common ones first ("doesn&#39;t" -> "doesn't").
  const text = (raw: string) =>
    cleanText(
      raw
        .replace(/<[^>]*>/g, ' ')
        .replace(/&#39;|&apos;|&#x27;/gi, "'")
        .replace(/&quot;/gi, '"')
        .replace(/&nbsp;/gi, ' ')
        .replace(/&amp;/gi, '&')
    );
  let m: RegExpExecArray | null;
  while ((m = re.exec(section[1]))) {
    const question = text(m[1]);
    const answer = text(m[2]);
    if (question && answer) faqs.push({ question, answer });
  }
  return faqs;
}

export function buildBlogPostMeta(
  post: Post & { metaDescription?: string; authorName?: string; seoTitle?: string }
): RouteMeta {
  const url = absoluteUrl(`/blog/${post.slug}`);
  const faqs = extractArticleFaqs(post.body || '');
  // Search results show about 70-160 characters: use the first source long enough
  // to fill that, so a short excerpt never becomes a one-line snippet.
  const sources = [post.metaDescription, post.excerpt, post.body, post.title].map((v) => cleanText(v || '')).filter(Boolean);
  const description = truncateDescription(sources.find((v) => v.length >= MIN_DESCRIPTION_LENGTH) || sources[0] || '');
  // Full web address: schema.org and social cards need absolute image URLs.
  const image = post.cover_image ? absoluteUrl(post.cover_image) : DEFAULT_OG_IMAGE;
  return {
    status: 200,
    title: withSiteName(cleanText(post.seoTitle || post.title)),
    description,
    canonical: url,
    image,
    imageAlt: cleanText(post.title),
    shareImage: pageShareImage(post.cover_image, cleanText(post.title)),
    ogType: 'article',
    noindex: false,
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'BlogPosting',
        headline: cleanText(post.title).slice(0, 110),
        description,
        image: [image],
        url,
        mainEntityOfPage: url,
        datePublished: post.published_at || post.created_at || undefined,
        dateModified: post.updated_at || post.published_at || undefined,
        author: { '@type': 'Organization', name: post.authorName || SITE_NAME, url: `${SITE_ORIGIN}/` },
        publisher: { '@id': `${SITE_ORIGIN}/#organization`, '@type': 'Organization', name: SITE_NAME },
      },
      breadcrumbs([
        { name: 'Home', path: '/' },
        { name: 'Journal', path: '/blog' },
        { name: cleanText(post.title), path: `/blog/${post.slug}` },
      ]),
      ...(faqs.length
        ? [
            {
              '@context': 'https://schema.org',
              '@type': 'FAQPage',
              '@id': `${url}#faq`,
              mainEntity: faqs.map((faq) => ({
                '@type': 'Question',
                name: faq.question,
                acceptedAnswer: { '@type': 'Answer', text: faq.answer },
              })),
            },
          ]
        : []),
    ],
  };
}

export function buildDestinationMeta(country: DestinationCountry, tours: Tour[]): RouteMeta {
  const path = `/destinations/${country.id}`;
  const matching = tours.filter((t) => t.is_published !== false && tourMatchesCountry(t, country.name, country.continent));
  const guide = destinationGuide(country.id);
  return {
    status: 200,
    title: withSiteName(guide?.seoTitle || `${country.name} Small Group Tours (Max 10)`),
    description: truncateDescription(
      `Small group tours in ${country.name}, capped at 10 travelers, with licensed local guides: ${country.subtitle}. ${country.description}`
    ),
    canonical: absoluteUrl(path),
    image: country.heroImage ? absoluteUrl(country.heroImage) : DEFAULT_OG_IMAGE,
    imageAlt: `${country.name} small group tours`,
    ogType: 'website',
    noindex: false,
    jsonLd: [
      ...(matching.length
        ? [
            {
              '@context': 'https://schema.org',
              '@type': 'ItemList',
              name: `${country.name} tours`,
              itemListElement: matching.map((t, i) => ({
                '@type': 'ListItem',
                position: i + 1,
                url: absoluteUrl(`/tours/${t.slug}`),
                name: t.title,
              })),
            },
          ]
        : []),
      breadcrumbs([
        { name: 'Home', path: '/' },
        { name: 'Destinations', path: '/destinations' },
        { name: country.name, path },
      ]),
      ...(guide
        ? [
            {
              '@context': 'https://schema.org',
              '@type': 'FAQPage',
              '@id': `${absoluteUrl(path)}#faq`,
              mainEntity: destinationFaqs(country.name, guide).map((faq) => ({
                '@type': 'Question',
                name: faq.question,
                acceptedAnswer: { '@type': 'Answer', text: faq.answer },
              })),
            },
          ]
        : []),
    ],
  };
}

export function buildLandingMeta(page: LandingPage, tours: Tour[]): RouteMeta {
  const path = `/${page.slug}`;
  const listed = landingTours(page, tours);
  const hero = listed[0]?.hero_image;
  return {
    status: 200,
    title: withSiteName(page.seoTitle),
    description: truncateDescription(page.description),
    canonical: absoluteUrl(path),
    image: hero ? absoluteUrl(hero) : DEFAULT_OG_IMAGE,
    imageAlt: page.heading,
    ogType: 'website',
    noindex: false,
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        '@id': `${absoluteUrl(path)}#webpage`,
        name: page.heading,
        description: page.description,
        url: absoluteUrl(path),
        isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
        mainEntity: {
          '@type': 'ItemList',
          name: page.toursHeading,
          itemListElement: listed.map((t, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            url: absoluteUrl(`/tours/${t.slug}`),
            name: t.title,
          })),
        },
      },
      breadcrumbs([
        { name: 'Home', path: '/' },
        { name: 'Tours', path: '/tours' },
        { name: page.heading, path },
      ]),
      {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        '@id': `${absoluteUrl(path)}#faq`,
        mainEntity: page.faqs.map((faq) => ({
          '@type': 'Question',
          name: faq.question,
          acceptedAnswer: { '@type': 'Answer', text: faq.answer },
        })),
      },
    ],
  };
}

export function notFoundMeta(): RouteMeta {
  return {
    status: 404,
    title: `Page Not Found | ${SITE_NAME}`,
    description: 'Sorry, this page could not be found. Browse our small group tours and day tours instead.',
    image: DEFAULT_OG_IMAGE,
    imageAlt: SITE_NAME,
    ogType: 'website',
    noindex: true,
    jsonLd: [],
  };
}

export interface ResolveContext {
  tours: Tour[];
  /** Blog posts known to the caller. */
  posts: Array<Post & { metaDescription?: string; authorName?: string }>;
  rating?: (tour: Tour) => { averageRating: number; totalReviews: number } | undefined;
}

/**
 * Resolve SEO metadata for a path. Returns `null` for a blog slug the caller
 * doesn't know about (the client fetches articles asynchronously and applies
 * their meta itself); the server passes the full post list, so it never gets
 * null back.
 */
export function resolveRouteMeta(pathname: string, ctx: ResolveContext): RouteMeta | null {
  const path = ROUTE_ALIASES[normalizePath(pathname)] || normalizePath(pathname);
  const segments = path.split('/').filter(Boolean);

  if (segments[0] === 'tours' && segments.length >= 2) {
    const tour = findTourBySlug(ctx.tours, segments[1]);
    if (!tour) return notFoundMeta();
    if (segments.length === 2) return buildTourMeta(tour, ctx.rating?.(tour));
    if (segments.length === 3 && segments[2] === 'book') {
      return {
        ...buildTourMeta(tour),
        title: withSiteName(`Book ${TOUR_SEO_TITLES[tour.slug] || tour.title}`),
        // Kept out of search with noindex. The canonical points at this page, not
        // the tour page: noindex plus a canonical elsewhere sends mixed signals, and
        // the noindex could be carried over to the tour page.
        canonical: absoluteUrl(`/tours/${tour.slug}/book`),
        noindex: true,
        jsonLd: [],
      };
    }
    return notFoundMeta();
  }

  if (segments[0] === 'blog' && segments.length === 2) {
    const post = ctx.posts.find((p) => p.slug.toLowerCase() === segments[1].toLowerCase());
    return post ? buildBlogPostMeta(post) : null;
  }

  if (segments[0] === 'destinations' && segments.length === 2) {
    const country = findDestinationCountry(ctx.tours, segments[1]);
    return country ? buildDestinationMeta(country, ctx.tours) : notFoundMeta();
  }

  if (segments.length === 1) {
    const landing = findLandingPage(segments[0]);
    if (landing) return buildLandingMeta(landing, ctx.tours);
  }

  const route = STATIC_ROUTES[path];
  if (!route) return notFoundMeta();

  let staticJsonLd: object[] = [];
  if (path === '/') {
    staticJsonLd = [
      organizationSchema(),
      localBusinessSchema(),
      websiteSchema(),
      ...homePageSchemas(ctx.tours, ctx.posts),
    ];
  } else if (path === '/about') {
    staticJsonLd = [
      {
        '@context': 'https://schema.org',
        '@type': 'AboutPage',
        name: route.title,
        description: route.description,
        url: absoluteUrl('/about'),
        about: { '@id': `${SITE_ORIGIN}/#organization` },
      },
      breadcrumbs([
        { name: 'Home', path: '/' },
        { name: 'About Us', path: '/about' },
      ]),
    ];
  } else if (path === '/contact') {
    staticJsonLd = [
      {
        '@context': 'https://schema.org',
        '@type': 'ContactPage',
        name: route.title,
        description: route.description,
        url: absoluteUrl('/contact'),
        mainEntity: { '@id': `${SITE_ORIGIN}/#organization` },
      },
      breadcrumbs([
        { name: 'Home', path: '/' },
        { name: 'Contact', path: '/contact' },
      ]),
    ];
  } else if (path === '/tours' || path === '/day-tours') {
    const isDay = path === '/day-tours';
    const matching = ctx.tours.filter(
      (t) => t.is_published !== false && (isDay ? t.tour_type === 'day' : t.tour_type !== 'day')
    );
    staticJsonLd = [
      {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: isDay ? 'Day tours' : 'Multi-day small group tours',
        url: absoluteUrl(path),
        numberOfItems: matching.length,
        itemListElement: matching.slice(0, 30).map((tour, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          item: tourListItem(tour),
        })),
      },
      breadcrumbs([
        { name: 'Home', path: '/' },
        { name: isDay ? 'Day Tours' : 'Multi-Day Tours', path },
      ]),
      ...(isDay ? [] : [hubFaqJsonLd(path, TOURS_HUB_FAQS)]),
    ];
  } else if (path === '/destinations') {
    const countries = destinationCountriesWithTours(ctx.tours);
    staticJsonLd = [
      {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: 'Tour destinations',
        url: absoluteUrl(path),
        numberOfItems: countries.length,
        itemListElement: countries.map((c, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          url: absoluteUrl(`/destinations/${c.id}`),
          name: c.name,
        })),
      },
      breadcrumbs([
        { name: 'Home', path: '/' },
        { name: 'Destinations', path },
      ]),
      hubFaqJsonLd(path, DESTINATIONS_HUB_FAQS),
    ];
  } else if (path === '/deals') {
    const onSale = toursOnSale(ctx.tours).map((x) => x.tour);
    const summary = saleSummary(ctx.tours);
    staticJsonLd = [
      {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: summary ? summary.label : 'Tour deals',
        url: absoluteUrl('/deals'),
        numberOfItems: onSale.length,
        itemListElement: onSale.slice(0, 30).map((tour, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          item: tourListItem(tour),
        })),
      },
      breadcrumbs([
        { name: 'Home', path: '/' },
        { name: 'Deals', path: '/deals' },
      ]),
    ];
  } else if (path === '/news') {
    staticJsonLd = [
      {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: route.title,
        description: route.description,
        url: absoluteUrl('/news'),
        isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
        // Only the page itself: the reads are other publishers' articles, so they
        // are not marked up as content of this page.
        citation: NEWS_SOURCES.map((s) => ({ '@type': 'Periodical', name: s.name, url: s.homepage })),
      },
      breadcrumbs([
        { name: 'Home', path: '/' },
        { name: 'Travel News', path: '/news' },
      ]),
    ];
  } else if (path === '/blog') {
    const publishedPosts = ctx.posts
      .filter((p) => p.status === 'published' || p.status === 'publish')
      .slice(0, 20);
    staticJsonLd = [
      {
        '@context': 'https://schema.org',
        '@type': 'Blog',
        name: `${SITE_NAME} Travel Journal`,
        description: route.description,
        url: absoluteUrl('/blog'),
        publisher: { '@id': `${SITE_ORIGIN}/#organization` },
        blogPost: publishedPosts.map((post) => ({
          '@type': 'BlogPosting',
          headline: cleanText(post.title).slice(0, 110),
          url: absoluteUrl(`/blog/${post.slug}`),
          image: post.cover_image ? absoluteUrl(post.cover_image) : undefined,
          datePublished: post.published_at || post.created_at || undefined,
        })),
      },
      breadcrumbs([
        { name: 'Home', path: '/' },
        { name: 'Journal', path: '/blog' },
      ]),
    ];
  } else if (path === '/pdf') {
    staticJsonLd = [
      {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        '@id': `${absoluteUrl('/pdf')}#webpage`,
        name: route.title.replace(/\s*\|\s*Atlas Global Tours$/, ''),
        description: route.description,
        url: absoluteUrl('/pdf'),
        isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
        publisher: { '@id': `${SITE_ORIGIN}/#organization` },
        inLanguage: 'en',
      },
      breadcrumbs([
        { name: 'Home', path: '/' },
        { name: 'PDF', path: '/pdf' },
      ]),
    ];
  } else if (path === '/booking-resources') {
    staticJsonLd = [
      {
        '@context': 'https://schema.org',
        '@type': ['CollectionPage', 'FAQPage'],
        '@id': `${absoluteUrl(path)}#webpage`,
        name: BOOKING_RESOURCES_COPY.heading,
        description: route.description,
        url: absoluteUrl(path),
        isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
        publisher: { '@id': `${SITE_ORIGIN}/#organization` },
        inLanguage: 'en',
        mainEntity: BOOKING_FAQS.map((f) => ({
          '@type': 'Question',
          name: f.question,
          acceptedAnswer: { '@type': 'Answer', text: f.answer },
        })),
      },
      breadcrumbs([
        { name: 'Home', path: '/' },
        { name: 'Booking resources', path },
      ]),
    ];
  } else if (!route.noindex) {
    // Policy and info pages (terms, privacy, charters, sitemap): name the page
    // and its place in the site.
    const name = route.title.replace(/\s*\|\s*Atlas Global Tours$/, '');
    staticJsonLd = [
      {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        '@id': `${absoluteUrl(path)}#webpage`,
        name,
        description: route.description,
        url: absoluteUrl(path),
        isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
        publisher: { '@id': `${SITE_ORIGIN}/#organization` },
        inLanguage: 'en',
      },
      breadcrumbs([
        { name: 'Home', path: '/' },
        { name, path },
      ]),
    ];
  }

  return {
    status: 200,
    title: route.title,
    description: route.description,
    canonical: absoluteUrl(path),
    image: DEFAULT_OG_IMAGE,
    imageAlt: SITE_NAME,
    ogType: 'website',
    noindex: !!route.noindex,
    jsonLd: staticJsonLd,
  };
}
