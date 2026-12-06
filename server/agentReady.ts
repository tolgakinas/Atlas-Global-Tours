/**
 * Agent-readiness layer for Atlas Global Tours.
 *
 * The storefront is a client-rendered React SPA, so a plain HTTP fetch of any
 * page returns an empty <div id="root">. This module gives crawlers and AI
 * agents something useful without changing the React app:
 *
 *  - server-rendered fallback content + per-page <title>, description,
 *    canonical and JSON-LD injected into index.html (React replaces the
 *    fallback content when it mounts)
 *  - Markdown representations (Accept: text/markdown, or a ".md" URL)
 *  - RFC 8288 Link headers advertising llms.txt and the Markdown alternate
 *  - /robots.txt (with Content-Signal + Sitemap), dynamic /sitemap.xml with
 *    <lastmod>, /llms.txt
 *  - a small read-only MCP server at /mcp and its Server Card at
 *    /.well-known/mcp/server-card.json
 */
import fs from 'fs';
import path from 'path';
import type { Express, NextFunction, Request, Response } from 'express';
import { TOURS_DATA, DESTINATION_COUNTRIES, type Tour } from '../src/data/toursData.ts';
import { POSTS_DATA, type Post } from '../src/data/postsData.ts';

// ---------------------------------------------------------------------------
// Business facts (kept in one place so HTML, Markdown, JSON-LD and MCP agree)
// ---------------------------------------------------------------------------

export const BUSINESS = {
  name: 'Atlas Global Tours',
  legalName: 'AGT Group LLC',
  description:
    'Boutique small-group multi-day journeys and day tours worldwide across Europe, Asia, Africa and the Mediterranean, run by licensed local guides, with groups of no more than 10 travellers.',
  email: 'info@atlasglobaltours.com',
  bookingsEmail: 'bookings@atlasglobaltours.com',
  telephone: '+1-505-581-6707',
  telephoneDisplay: '+1 505 581 6707',
  whatsapp: 'https://wa.me/905067088939',
  address: { locality: 'Albuquerque', region: 'NM', country: 'US' },
  logoPath: '/atlas-logo.png',
  sameAs: [
    'https://facebook.com/atlasglobaltours',
    'https://instagram.com/atlasglobaltours',
    'https://www.tiktok.com/@atlasglobaltours',
    'https://www.linkedin.com/company/atlasglobaltours',
    'https://x.com/atlasglobaltours',
    'https://youtube.com/@atlasglobaltours',
    'https://www.trustpilot.com/review/atlasglobaltours.com',
    'https://www.viator.com/operator/5592559',
    'https://www.tourradar.com/o/atlas-global-tours',
    'https://www.getyourguide.com/atlas-global-tours-s644611/',
    'https://www.travelstride.com/tour-operators/atlas-global-tours',
  ],
};

const SERVER_VERSION = '1.0.0';
const MCP_PROTOCOL_VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'];

// Routes that are private app surfaces: no fallback content, noindex.
const PRIVATE_PREFIXES = ['/admin', '/operations', '/account', '/login', '/auth', '/advisor', '/consultant'];
const isPrivatePath = (p: string) =>
  PRIVATE_PREFIXES.some((pre) => p === pre || p.startsWith(pre + '/')) || /^\/tours\/[^/]+\/book\/?$/.test(p);

// ---------------------------------------------------------------------------
// Data helpers
// ---------------------------------------------------------------------------

const publishedTours = (): Tour[] => TOURS_DATA.filter((t) => t.is_published !== false);
const publishedPosts = (): Post[] => POSTS_DATA.filter((p) => !p.status || p.status === 'published');
const isDayTour = (t: Tour) => t.tour_type === 'day' || t.days === 1;

const stripTags = (s: string | null | undefined) =>
  (s || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();

const truncate = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s);

const formatPrice = (cents: number, currency = 'USD') => {
  if (!cents) return null;
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency, maximumFractionDigits: 0 }).format(cents / 100);
  } catch {
    return `${currency} ${Math.round(cents / 100)}`;
  }
};

const tourDuration = (t: Tour) =>
  isDayTour(t)
    ? t.duration_hours
      ? `${t.duration_hours} hours`
      : 'Day tour'
    : `${t.days} days / ${t.nights} nights`;

const isoDate = (s?: string | null) => {
  if (!s) return null;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
};

const maxDate = (dates: (string | null | undefined)[]) =>
  dates.map(isoDate).filter(Boolean).sort().pop() || null;

const SERVER_START = new Date().toISOString().slice(0, 10);
const fileDate = (rel: string) => {
  try {
    return fs.statSync(path.resolve(process.cwd(), rel)).mtime.toISOString().slice(0, 10);
  } catch {
    return SERVER_START;
  }
};

export function findTour(slug: string): Tour | undefined {
  return publishedTours().find((t) => t.slug === slug);
}

export function searchTours(opts: {
  query?: string;
  country?: string;
  tour_type?: 'day' | 'multi_day';
  max_price_usd?: number;
  limit?: number;
}): Tour[] {
  const q = (opts.query || '').toLowerCase().trim();
  const country = (opts.country || '').toLowerCase().trim();
  const terms = q.split(/\s+/).filter(Boolean);
  return publishedTours()
    .filter((t) => {
      if (opts.tour_type === 'day' && !isDayTour(t)) return false;
      if (opts.tour_type === 'multi_day' && isDayTour(t)) return false;
      if (country && !(t.countries || []).some((c) => c.toLowerCase().includes(country))) return false;
      if (opts.max_price_usd && t.price_cents && t.price_cents / 100 > opts.max_price_usd) return false;
      if (terms.length) {
        const hay = [t.title, t.summary, (t.countries || []).join(' '), (t.themes || []).join(' '), t.region, t.place]
          .map((x) => stripTags(String(x || '')).toLowerCase())
          .join(' ');
        if (!terms.every((term) => hay.includes(term))) return false;
      }
      return true;
    })
    .slice(0, Math.min(Math.max(opts.limit || 10, 1), 50));
}

const tourSummary = (t: Tour, base: string) => ({
  slug: t.slug,
  title: t.title,
  url: `${base}/tours/${t.slug}`,
  type: isDayTour(t) ? 'day' : 'multi_day',
  duration: tourDuration(t),
  countries: t.countries || [],
  price_from: formatPrice(t.price_cents, t.currency || 'USD'),
  summary: truncate(stripTags(t.summary || t.description), 300),
});

const tourDetail = (t: Tour, base: string) => ({
  ...tourSummary(t, base),
  description: stripTags(t.description),
  group_size: t.max_pax ? `${t.min_pax || 1}-${t.max_pax} travellers` : null,
  difficulty: t.difficulty || t.activity_level || null,
  themes: t.themes || [],
  includes: (t.includes || []).map(stripTags),
  excludes: (t.excludes || []).map(stripTags),
  itinerary: (t.daysList || []).map((d) => ({ day: d.day_number, title: d.title, details: truncate(stripTags(d.body), 600) })),
  upcoming_departures: (t.departuresList || []).slice(0, 8).map((d) => ({
    start_date: d.start_date,
    end_date: d.end_date,
    price: formatPrice(d.price_cents, t.currency || 'USD'),
    status: d.status,
    seats_left: d.capacity ? Math.max(d.capacity - (d.seats_booked || 0), 0) : null,
  })),
  booking_url: `${base}/tours/${t.slug}/book`,
});

// ---------------------------------------------------------------------------
// Page model: one block tree rendered to both HTML and Markdown
// ---------------------------------------------------------------------------

type Link = { href: string; text: string; note?: string };
type Block =
  | { t: 'h1' | 'h2' | 'h3' | 'p'; text: string }
  | { t: 'list'; items: string[] }
  | { t: 'links'; items: Link[] }
  | { t: 'contact' };

interface PageModel {
  title: string;
  description: string;
  blocks: Block[];
  jsonLd: Record<string, unknown>[];
  lastmod: string | null;
  noindex?: boolean;
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const CORE_LINKS: Link[] = [
  { href: '/tours', text: 'All multi-day tours' },
  { href: '/day-tours', text: 'Day tours' },
  { href: '/blog', text: 'Travel journal' },
  { href: '/about', text: 'About us' },
  { href: '/contact', text: 'Contact' },
  { href: '/terms', text: 'Booking terms & conditions' },
  { href: '/privacy', text: 'Privacy policy' },
];

function renderHtml(blocks: Block[]): string {
  const out: string[] = [];
  for (const b of blocks) {
    switch (b.t) {
      case 'h1':
      case 'h2':
      case 'h3':
      case 'p':
        out.push(`<${b.t}>${esc(b.text)}</${b.t}>`);
        break;
      case 'list':
        out.push(`<ul>${b.items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>`);
        break;
      case 'links':
        out.push(
          `<ul>${b.items
            .map((l) => `<li><a href="${esc(l.href)}">${esc(l.text)}</a>${l.note ? ` — ${esc(l.note)}` : ''}</li>`)
            .join('')}</ul>`,
        );
        break;
      case 'contact':
        out.push(
          `<address>${esc(BUSINESS.legalName)}, ${esc(BUSINESS.address.locality)}, ${esc(BUSINESS.address.region)}, USA · ` +
            `Email: <a href="mailto:${BUSINESS.email}">${BUSINESS.email}</a> · ` +
            `Bookings: <a href="mailto:${BUSINESS.bookingsEmail}">${BUSINESS.bookingsEmail}</a> · ` +
            `Phone: <a href="tel:${BUSINESS.telephone}">${BUSINESS.telephoneDisplay}</a></address>`,
        );
        break;
    }
  }
  return out.join('');
}

function renderMarkdown(page: PageModel, base: string): string {
  const out: string[] = [];
  for (const b of page.blocks) {
    switch (b.t) {
      case 'h1':
        out.push(`# ${b.text}`);
        break;
      case 'h2':
        out.push(`## ${b.text}`);
        break;
      case 'h3':
        out.push(`### ${b.text}`);
        break;
      case 'p':
        out.push(b.text);
        break;
      case 'list':
        out.push(b.items.map((i) => `- ${i}`).join('\n'));
        break;
      case 'links':
        out.push(
          b.items
            .map((l) => `- [${l.text}](${l.href.startsWith('/') ? base + l.href : l.href})${l.note ? ` — ${l.note}` : ''}`)
            .join('\n'),
        );
        break;
      case 'contact':
        out.push(
          `${BUSINESS.legalName}, ${BUSINESS.address.locality}, ${BUSINESS.address.region}, USA\n\n` +
            `- Email: [${BUSINESS.email}](mailto:${BUSINESS.email})\n` +
            `- Bookings: [${BUSINESS.bookingsEmail}](mailto:${BUSINESS.bookingsEmail})\n` +
            `- Phone: [${BUSINESS.telephoneDisplay}](tel:${BUSINESS.telephone})`,
        );
        break;
    }
  }
  return `---\ntitle: ${JSON.stringify(page.title)}\ndescription: ${JSON.stringify(page.description)}\n---\n\n${out.join('\n\n')}\n`;
}

const footerBlocks = (): Block[] => [
  { t: 'h2', text: 'About, contact & legal' },
  { t: 'links', items: CORE_LINKS.filter((l) => !['/tours', '/day-tours', '/blog'].includes(l.href)) },
  { t: 'contact' },
];

const tourLink = (t: Tour): Link => {
  const price = formatPrice(t.price_cents, t.currency || 'USD');
  return {
    href: `/tours/${t.slug}`,
    text: t.title,
    note: [tourDuration(t), (t.countries || []).join(', '), price ? `from ${price}` : null].filter(Boolean).join(' · '),
  };
};

function organizationNode(base: string) {
  return {
    '@type': 'TravelAgency',
    '@id': `${base}/#organization`,
    name: BUSINESS.name,
    legalName: BUSINESS.legalName,
    url: `${base}/`,
    logo: `${base}${BUSINESS.logoPath}`,
    image: `${base}${BUSINESS.logoPath}`,
    description: BUSINESS.description,
    email: BUSINESS.email,
    telephone: BUSINESS.telephone,
    address: {
      '@type': 'PostalAddress',
      addressLocality: BUSINESS.address.locality,
      addressRegion: BUSINESS.address.region,
      addressCountry: BUSINESS.address.country,
    },
    contactPoint: [
      {
        '@type': 'ContactPoint',
        contactType: 'customer service',
        email: BUSINESS.email,
        telephone: BUSINESS.telephone,
        availableLanguage: ['English'],
        url: `${base}/contact`,
      },
      { '@type': 'ContactPoint', contactType: 'reservations', email: BUSINESS.bookingsEmail },
    ],
    areaServed: 'Worldwide',
    sameAs: BUSINESS.sameAs,
  };
}

function websiteNode(base: string) {
  return {
    '@type': 'WebSite',
    '@id': `${base}/#website`,
    url: `${base}/`,
    name: BUSINESS.name,
    description: BUSINESS.description,
    inLanguage: 'en',
    publisher: { '@id': `${base}/#organization` },
  };
}

function breadcrumbs(base: string, trail: { name: string; path: string }[]) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: [{ name: 'Home', path: '/' }, ...trail].map((c, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: c.name,
      item: `${base}${c.path}`,
    })),
  };
}

function tourListPage(base: string, opts: { day: boolean; pathName: string }): PageModel {
  const tours = publishedTours().filter((t) => isDayTour(t) === opts.day);
  const title = opts.day ? 'Day Tours | Atlas Global Tours' : 'Small Group Tours | Atlas Global Tours';
  const heading = opts.day ? 'Guided Day Tours' : 'Small Group Multi-Day Tours';
  const description = opts.day
    ? `${tours.length} guided day tours with licensed local guides, bookable online.`
    : `${tours.length} small-group multi-day journeys (max 10 travellers) with licensed local guides.`;
  return {
    title,
    description,
    lastmod: maxDate(tours.map((t) => t.updated_at || t.created_at)),
    blocks: [
      { t: 'h1', text: heading },
      { t: 'p', text: description },
      { t: 'links', items: tours.map(tourLink) },
      ...footerBlocks(),
    ],
    jsonLd: [
      {
        '@type': 'CollectionPage',
        '@id': `${base}${opts.pathName}#webpage`,
        url: `${base}${opts.pathName}`,
        name: heading,
        isPartOf: { '@id': `${base}/#website` },
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: tours.length,
          itemListElement: tours.map((t, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            url: `${base}/tours/${t.slug}`,
            name: t.title,
          })),
        },
      },
      breadcrumbs(base, [{ name: heading, path: opts.pathName }]),
    ],
  };
}

function tourPage(base: string, t: Tour): PageModel {
  const url = `${base}/tours/${t.slug}`;
  const summary = stripTags(t.summary) || stripTags(t.description);
  const price = formatPrice(t.price_cents, t.currency || 'USD');
  const facts = [
    `Duration: ${tourDuration(t)}`,
    (t.countries || []).length ? `Countries: ${t.countries.join(', ')}` : '',
    price ? `Price from: ${price} per person` : '',
    t.max_pax ? `Group size: ${t.min_pax || 1}–${t.max_pax} travellers` : '',
    t.difficulty || t.activity_level ? `Activity level: ${t.difficulty || t.activity_level}` : '',
    t.meeting_point ? `Meeting point: ${stripTags(t.meeting_point)}` : '',
    t.best_time ? `Best time to go: ${stripTags(t.best_time)}` : '',
    (t.themes || []).length ? `Themes: ${t.themes.join(', ')}` : '',
  ].filter(Boolean);
  const departures = (t.departuresList || []).slice(0, 6);
  const blocks: Block[] = [
    { t: 'h1', text: t.title },
    { t: 'p', text: summary },
    { t: 'h2', text: 'Trip facts' },
    { t: 'list', items: facts },
  ];
  if (t.description && stripTags(t.description) !== summary) {
    blocks.push({ t: 'h2', text: 'Overview' }, { t: 'p', text: truncate(stripTags(t.description), 2000) });
  }
  if ((t.daysList || []).length) {
    blocks.push({ t: 'h2', text: 'Itinerary' });
    for (const d of t.daysList) {
      blocks.push({ t: 'h3', text: `Day ${d.day_number}: ${stripTags(d.title)}` }, { t: 'p', text: truncate(stripTags(d.body), 700) });
    }
  }
  if ((t.includes || []).length) blocks.push({ t: 'h2', text: "What's included" }, { t: 'list', items: t.includes.map(stripTags) });
  if ((t.excludes || []).length) blocks.push({ t: 'h2', text: 'Not included' }, { t: 'list', items: t.excludes.map(stripTags) });
  if (departures.length) {
    blocks.push(
      { t: 'h2', text: 'Upcoming departures' },
      {
        t: 'list',
        items: departures.map(
          (d) =>
            `${d.start_date}${d.end_date && d.end_date !== d.start_date ? ` to ${d.end_date}` : ''}` +
            `${formatPrice(d.price_cents, t.currency || 'USD') ? ` · ${formatPrice(d.price_cents, t.currency || 'USD')}` : ''}` +
            `${d.status ? ` · ${d.status}` : ''}`,
        ),
      },
    );
  }
  blocks.push({ t: 'links', items: [{ href: `/tours/${t.slug}/book`, text: `Book ${t.title}` }] }, ...footerBlocks());

  const trip: Record<string, unknown> = {
    '@type': 'TouristTrip',
    '@id': `${url}#trip`,
    name: t.title,
    description: truncate(summary, 500),
    url,
    image: t.hero_image || undefined,
    touristType: t.themes?.length ? t.themes : undefined,
    provider: { '@id': `${base}/#organization` },
    itinerary: (t.daysList || []).length
      ? {
          '@type': 'ItemList',
          itemListElement: t.daysList.map((d) => ({
            '@type': 'ListItem',
            position: d.day_number,
            name: stripTags(d.title),
          })),
        }
      : undefined,
  };
  if (t.price_cents) {
    trip.offers = {
      '@type': 'Offer',
      price: (t.price_cents / 100).toFixed(2),
      priceCurrency: t.currency || 'USD',
      url: `${url}/book`,
      availability: departures.length ? 'https://schema.org/InStock' : 'https://schema.org/PreOrder',
      seller: { '@id': `${base}/#organization` },
    };
  }
  return {
    title: `${t.title} | Atlas Global Tours`,
    description: truncate(summary, 158),
    lastmod: isoDate(t.updated_at || t.created_at),
    blocks,
    jsonLd: [
      trip,
      breadcrumbs(base, [
        isDayTour(t) ? { name: 'Day Tours', path: '/day-tours' } : { name: 'Tours', path: '/tours' },
        { name: t.title, path: `/tours/${t.slug}` },
      ]),
    ],
  };
}

function blogPostPage(base: string, p: Post): PageModel {
  const url = `${base}/blog/${p.slug}`;
  const paragraphs = (p.body || '').split(/\n{2,}/).map((s) => s.trim()).filter(Boolean);
  return {
    title: `${p.title} | Atlas Global Tours Journal`,
    description: truncate(stripTags(p.excerpt || p.body), 158),
    lastmod: isoDate(p.updated_at || p.published_at),
    blocks: [{ t: 'h1', text: p.title }, ...paragraphs.map((text) => ({ t: 'p' as const, text: stripTags(text) })), ...footerBlocks()],
    jsonLd: [
      {
        '@type': 'BlogPosting',
        '@id': `${url}#article`,
        headline: p.title,
        description: stripTags(p.excerpt),
        url,
        image: p.cover_image || undefined,
        datePublished: p.published_at,
        dateModified: p.updated_at || p.published_at,
        keywords: (p.tags || []).join(', ') || undefined,
        author: { '@id': `${base}/#organization` },
        publisher: { '@id': `${base}/#organization` },
      },
      breadcrumbs(base, [
        { name: 'Journal', path: '/blog' },
        { name: p.title, path: `/blog/${p.slug}` },
      ]),
    ],
  };
}

const POLICY_PAGES: Record<string, { title: string; heading: string; text: string }> = {
  terms: {
    title: 'Booking Terms & Conditions | Atlas Global Tours',
    heading: 'Booking Terms & Conditions',
    text: 'The booking terms that apply to every Atlas Global Tours reservation: deposits and payment schedules, cancellations and refunds, changes to itineraries, travel insurance and traveller responsibilities.',
  },
  privacy: {
    title: 'Privacy Policy | Atlas Global Tours',
    heading: 'Privacy Policy',
    text: 'How Atlas Global Tours (AGT Group LLC) collects, uses and protects the personal data of travellers and website visitors. Privacy requests: privacy@atlasglobaltours.com.',
  },
  'modern-slavery': {
    title: 'Modern Slavery Statement | Atlas Global Tours',
    heading: 'Modern Slavery Statement',
    text: 'Our commitment to preventing modern slavery and human trafficking in our operations and supply chain. Compliance contact: compliance@atlasglobaltours.com.',
  },
  'sustainable-tourism': {
    title: 'Sustainable Tourism | Atlas Global Tours',
    heading: 'Sustainable Tourism',
    text: 'How we keep groups small, hire licensed local guides and spend locally to reduce the footprint of our journeys.',
  },
  'responsible-travel': {
    title: 'Responsible Travel | Atlas Global Tours',
    heading: 'Responsible Travel',
    text: 'Our responsible travel principles for travellers, guides and local partners.',
  },
  'atlas-cares': {
    title: 'Atlas Cares | Atlas Global Tours',
    heading: 'Atlas Cares',
    text: 'The community projects and causes that Atlas Global Tours supports in the destinations we visit.',
  },
};

const POLICY_ALIASES: Record<string, string> = {
  '/terms': 'terms', '/bookingterms': 'terms', '/booking-terms': 'terms', '/terms-and-conditions': 'terms', '/policies': 'terms',
  '/privacy': 'privacy', '/privacypolicy': 'privacy', '/privacy-policy': 'privacy',
  '/modern-slavery': 'modern-slavery', '/modern-slavery-act': 'modern-slavery',
  '/sustainable-tourism': 'sustainable-tourism', '/sustainability': 'sustainable-tourism',
  '/responsible-travel': 'responsible-travel', '/responsibletravel': 'responsible-travel',
  '/fairtravels': 'responsible-travel', '/fair-travels': 'responsible-travel',
  '/atlas-cares': 'atlas-cares', '/cares': 'atlas-cares',
};

/** Normalised canonical path for a request path ("/tours/" -> "/tours"). */
export function canonicalPath(p: string): string {
  const clean = p.replace(/\/+$/, '') || '/';
  const policy = POLICY_ALIASES[clean];
  if (policy) {
    const canon = Object.entries(POLICY_ALIASES).find(([, v]) => v === policy)?.[0];
    return canon || clean;
  }
  if (clean === '/auth') return '/login';
  return clean;
}

export function buildPage(rawPath: string, base: string): PageModel | null {
  const p = rawPath.replace(/\/+$/, '') || '/';

  if (isPrivatePath(p)) {
    return { title: 'Atlas Global Tours', description: BUSINESS.description, blocks: [], jsonLd: [], lastmod: null, noindex: true };
  }

  if (p === '/') {
    const tours = publishedTours();
    const featured = tours.filter((t) => t.is_featured && !isDayTour(t));
    // featured journeys are listed first
    const multi = tours.filter((t) => !isDayTour(t));
    const day = tours.filter(isDayTour);
    const countries = DESTINATION_COUNTRIES.map((c: any) => c.name).filter(Boolean);
    return {
      title: 'Atlas Global Tours | Authentic Small Group Journeys Worldwide',
      description: BUSINESS.description,
      lastmod: maxDate(tours.map((t) => t.updated_at || t.created_at)),
      blocks: [
        { t: 'h1', text: 'Atlas Global Tours — Small Group Journeys Worldwide' },
        { t: 'p', text: BUSINESS.description },
        {
          t: 'p',
          text: `We currently offer ${multi.length} multi-day small-group journeys and ${day.length} guided day tours. Every trip is led by licensed local guides, with no more than 10 travellers per group.`,
        },
        { t: 'h2', text: 'Small-group multi-day journeys' },
        { t: 'links', items: [...featured, ...multi.filter((t) => !featured.includes(t))].map(tourLink) },
        { t: 'h2', text: 'Guided day tours' },
        { t: 'links', items: day.map(tourLink) },
        { t: 'h2', text: 'Destinations' },
        { t: 'p', text: countries.join(', ') },
        { t: 'h2', text: 'Explore' },
        { t: 'links', items: CORE_LINKS.slice(0, 3) },
        ...footerBlocks(),
      ],
      jsonLd: [
        {
          '@type': 'WebPage',
          '@id': `${base}/#webpage`,
          url: `${base}/`,
          name: 'Atlas Global Tours | Authentic Small Group Journeys Worldwide',
          isPartOf: { '@id': `${base}/#website` },
          about: { '@id': `${base}/#organization` },
        },
      ],
    };
  }

  if (p === '/tours') return tourListPage(base, { day: false, pathName: '/tours' });
  if (p === '/day-tours') return tourListPage(base, { day: true, pathName: '/day-tours' });

  const tourMatch = p.match(/^\/tours\/([^/]+)$/);
  if (tourMatch) {
    const tour = findTour(tourMatch[1]);
    return tour ? tourPage(base, tour) : null;
  }

  if (p === '/blog') {
    const posts = publishedPosts();
    return {
      title: 'Travel Journal | Atlas Global Tours',
      description: 'Destination guides, seasonal advice and stories from the Atlas Global Tours team.',
      lastmod: maxDate(posts.map((x) => x.updated_at || x.published_at)),
      blocks: [
        { t: 'h1', text: 'Travel Journal' },
        { t: 'p', text: 'Destination guides, seasonal advice and stories from our guides and travel designers.' },
        { t: 'links', items: posts.map((x) => ({ href: `/blog/${x.slug}`, text: x.title, note: stripTags(x.excerpt) })) },
        ...footerBlocks(),
      ],
      jsonLd: [
        {
          '@type': 'Blog',
          '@id': `${base}/blog#blog`,
          url: `${base}/blog`,
          name: 'Atlas Global Tours Travel Journal',
          publisher: { '@id': `${base}/#organization` },
          blogPost: posts.map((x) => ({ '@type': 'BlogPosting', headline: x.title, url: `${base}/blog/${x.slug}` })),
        },
        breadcrumbs(base, [{ name: 'Journal', path: '/blog' }]),
      ],
    };
  }

  const postMatch = p.match(/^\/blog\/([^/]+)$/);
  if (postMatch) {
    const post = publishedPosts().find((x) => x.slug === postMatch[1]);
    return post ? blogPostPage(base, post) : null;
  }

  if (p === '/about') {
    return {
      title: 'About Us | Atlas Global Tours',
      description: 'Atlas Global Tours is a boutique small-group travel company: groups of no more than 10, licensed local guides, and journeys built around people and traditions.',
      lastmod: fileDate('src/pages/AboutPage.tsx'),
      blocks: [
        { t: 'h1', text: 'About Atlas Global Tours' },
        { t: 'p', text: 'Travel Deeper. Connect Better. Remember Forever.' },
        {
          t: 'p',
          text: 'At Atlas Global Tours, we believe travel is about much more than visiting famous landmarks. It is about discovering the soul of a destination through its people, traditions, stories and everyday life.',
        },
        {
          t: 'p',
          text: 'We are a boutique travel company, carefully selecting destinations and experiences that create meaningful connections. Our small groups, with no more than 10 travellers, travel at a slower pace and go beyond the usual tourist routes — sharing meals with local families, cooking traditional dishes and learning from local artists and storytellers.',
        },
        { t: 'p', text: `Atlas Global Tours is operated by ${BUSINESS.legalName}, based in ${BUSINESS.address.locality}, New Mexico, USA.` },
        ...footerBlocks(),
      ],
      jsonLd: [
        { '@type': 'AboutPage', '@id': `${base}/about#webpage`, url: `${base}/about`, name: 'About Atlas Global Tours', about: { '@id': `${base}/#organization` } },
        breadcrumbs(base, [{ name: 'About', path: '/about' }]),
      ],
    };
  }

  if (p === '/contact') {
    return {
      title: 'Contact Us | Atlas Global Tours',
      description: `Contact Atlas Global Tours: ${BUSINESS.email}, ${BUSINESS.telephoneDisplay}. We reply to every traveller inquiry within 12 hours.`,
      lastmod: fileDate('src/pages/ContactPage.tsx'),
      blocks: [
        { t: 'h1', text: 'Contact Atlas Global Tours' },
        { t: 'p', text: 'We reply to every traveller inquiry personally within 12 hours.' },
        { t: 'contact' },
        { t: 'links', items: [{ href: BUSINESS.whatsapp, text: 'WhatsApp' }, ...BUSINESS.sameAs.slice(0, 6).map((href) => ({ href, text: new URL(href).hostname.replace(/^www\./, '') }))] },
        { t: 'h2', text: 'More information' },
        { t: 'links', items: CORE_LINKS.filter((l) => l.href !== '/contact') },
      ],
      jsonLd: [
        { '@type': 'ContactPage', '@id': `${base}/contact#webpage`, url: `${base}/contact`, name: 'Contact Atlas Global Tours', about: { '@id': `${base}/#organization` } },
        breadcrumbs(base, [{ name: 'Contact', path: '/contact' }]),
      ],
    };
  }

  const policyKey = POLICY_ALIASES[p];
  if (policyKey) {
    const pol = POLICY_PAGES[policyKey];
    const cp = canonicalPath(p);
    return {
      title: pol.title,
      description: pol.text,
      lastmod: fileDate('src/pages/PoliciesPage.tsx'),
      blocks: [{ t: 'h1', text: pol.heading }, { t: 'p', text: pol.text }, ...footerBlocks()],
      jsonLd: [
        { '@type': 'WebPage', '@id': `${base}${cp}#webpage`, url: `${base}${cp}`, name: pol.heading, publisher: { '@id': `${base}/#organization` } },
        breadcrumbs(base, [{ name: pol.heading, path: cp }]),
      ],
    };
  }

  if (p === '/compare' || p === '/sitemap') {
    const name = p === '/compare' ? 'Compare Tours' : 'Site Map';
    return {
      title: `${name} | Atlas Global Tours`,
      description: BUSINESS.description,
      lastmod: SERVER_START,
      blocks: [{ t: 'h1', text: name }, { t: 'links', items: CORE_LINKS }, ...footerBlocks()],
      jsonLd: [breadcrumbs(base, [{ name, path: p }])],
    };
  }

  return null;
}

// ---------------------------------------------------------------------------
// HTML injection
// ---------------------------------------------------------------------------

const mdUrl = (base: string, cp: string) => `${base}${cp === '/' ? '/index' : cp}.md`;

function setMeta(html: string, attr: 'name' | 'property', key: string, value: string) {
  const re = new RegExp(`<meta ${attr}="${key}" content="[^"]*"\\s*/?>`);
  const tag = `<meta ${attr}="${key}" content="${esc(value)}" />`;
  return re.test(html) ? html.replace(re, tag) : html.replace('</head>', `    ${tag}\n  </head>`);
}

/** Inject per-page head tags, JSON-LD and server-rendered fallback content into the SPA shell. */
export function injectIntoHtml(template: string, reqPath: string, base: string): { html: string; status: number; known: boolean } {
  const page = buildPage(reqPath, base);
  // Unknown paths still get the SPA shell with 200: tours created in the admin
  // database are only known client-side. We just skip canonical + fallback body.
  const status = 200;
  const known = !!page;
  const model: PageModel =
    page || { title: 'Atlas Global Tours', description: BUSINESS.description, lastmod: null, blocks: [], jsonLd: [] };
  const cp = canonicalPath(reqPath);

  let html = template.replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(model.title)}</title>`);
  html = setMeta(html, 'name', 'description', model.description);
  html = setMeta(html, 'property', 'og:title', model.title);
  html = setMeta(html, 'property', 'og:description', model.description);
  html = setMeta(html, 'name', 'twitter:title', model.title);
  html = setMeta(html, 'name', 'twitter:description', model.description);

  const head: string[] = [];
  if (model.noindex) {
    head.push('<meta name="robots" content="noindex" />');
  } else if (known) {
    head.push(`<link rel="canonical" href="${esc(base + (cp === '/' ? '/' : cp))}" />`);
    head.push(`<meta property="og:url" content="${esc(base + (cp === '/' ? '/' : cp))}" />`);
    head.push(`<link rel="alternate" type="text/markdown" href="${esc(mdUrl(base, cp))}" />`);
  }
  head.push(`<link rel="help" type="text/plain" href="${base}/llms.txt" title="llms.txt" />`);
  const graph = { '@context': 'https://schema.org', '@graph': [organizationNode(base), websiteNode(base), ...model.jsonLd] };
  head.push(`<script type="application/ld+json">${JSON.stringify(graph).replace(/</g, '\\u003c')}</script>`);
  html = html.replace('</head>', `    ${head.join('\n    ')}\n  </head>`);

  if (model.blocks.length) {
    // React's createRoot() replaces everything inside #root on mount.
    const body = `<div id="root"><main class="container-page py-12 prose max-w-3xl">${renderHtml(model.blocks)}</main></div>`;
    html = html.replace(/<div id="root"><\/div>/, body);
  }
  return { html, status, known };
}

// ---------------------------------------------------------------------------
// llms.txt, robots.txt, sitemap.xml
// ---------------------------------------------------------------------------

function llmsTxt(base: string): string {
  const tours = publishedTours();
  const multi = tours.filter((t) => !isDayTour(t));
  const day = tours.filter(isDayTour);
  const line = (t: Tour) => {
    const s = tourSummary(t, base);
    return `- [${t.title}](${base}/tours/${t.slug}.md): ${s.duration}${s.countries.length ? ` · ${s.countries.join(', ')}` : ''}${s.price_from ? ` · from ${s.price_from}` : ''}`;
  };
  return [
    `# ${BUSINESS.name}`,
    '',
    `> ${BUSINESS.description}`,
    '',
    `Operated by ${BUSINESS.legalName} (${BUSINESS.address.locality}, ${BUSINESS.address.region}, USA). Contact: ${BUSINESS.email} · ${BUSINESS.telephoneDisplay}. Bookings: ${BUSINESS.bookingsEmail}.`,
    '',
    'Every page is available as Markdown: send `Accept: text/markdown`, or append `.md` to the path (the homepage is `/index.md`).',
    `A read-only MCP server for searching tours is available at ${base}/mcp (Server Card: ${base}/.well-known/mcp/server-card.json).`,
    '',
    '## Key pages',
    '',
    `- [Home](${base}/index.md): overview, featured journeys and destinations`,
    `- [Multi-day tours](${base}/tours.md): all ${multi.length} small-group journeys`,
    `- [Day tours](${base}/day-tours.md): all ${day.length} guided day tours`,
    `- [About](${base}/about.md): who we are`,
    `- [Contact](${base}/contact.md): email, phone and WhatsApp`,
    `- [Booking terms](${base}/terms.md)`,
    `- [Privacy policy](${base}/privacy.md)`,
    '',
    '## Multi-day tours',
    '',
    ...multi.map(line),
    '',
    '## Day tours',
    '',
    ...day.map(line),
    '',
    '## Optional',
    '',
    ...publishedPosts().map((p) => `- [${p.title}](${base}/blog/${p.slug}.md): ${stripTags(p.excerpt)}`),
    `- [Sitemap](${base}/sitemap.xml)`,
    '',
  ].join('\n');
}

function robotsTxt(base: string): string {
  return [
    '# Atlas Global Tours',
    '# Content signals (https://contentsignals.org): search=yes allows search indexing,',
    '# ai-input=yes allows use as AI answer/agent input, ai-train=no disallows model training.',
    'User-agent: *',
    'Content-Signal: search=yes, ai-input=yes, ai-train=no',
    'Allow: /',
    'Disallow: /api/',
    ...PRIVATE_PREFIXES.map((p) => `Disallow: ${p}`),
    'Disallow: /tours/*/book',
    '',
    `Sitemap: ${base}/sitemap.xml`,
    '',
  ].join('\n');
}

function sitemapXml(base: string): string {
  const entries: { loc: string; lastmod: string | null; changefreq: string; priority: string }[] = [];
  const add = (p: string, changefreq: string, priority: string) => {
    const page = buildPage(p, base);
    if (page && !page.noindex) entries.push({ loc: `${base}${p === '/' ? '/' : p}`, lastmod: page.lastmod || SERVER_START, changefreq, priority });
  };
  add('/', 'daily', '1.0');
  add('/tours', 'daily', '0.9');
  add('/day-tours', 'weekly', '0.85');
  add('/blog', 'weekly', '0.6');
  add('/about', 'monthly', '0.7');
  add('/contact', 'monthly', '0.7');
  for (const p of ['/terms', '/privacy', '/modern-slavery', '/sustainable-tourism', '/responsible-travel', '/atlas-cares']) add(p, 'yearly', '0.3');
  for (const t of publishedTours()) add(`/tours/${t.slug}`, 'weekly', t.is_featured ? '0.8' : '0.7');
  for (const p of publishedPosts()) add(`/blog/${p.slug}`, 'monthly', '0.5');
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    entries
      .map((e) => `  <url><loc>${esc(e.loc)}</loc><lastmod>${e.lastmod}</lastmod><changefreq>${e.changefreq}</changefreq><priority>${e.priority}</priority></url>`)
      .join('\n') +
    '\n</urlset>\n'
  );
}

// ---------------------------------------------------------------------------
// MCP (read-only, stateless Streamable HTTP, JSON responses)
// ---------------------------------------------------------------------------

export const MCP_TOOLS = [
  {
    name: 'search_tours',
    title: 'Search tours',
    description: 'Search Atlas Global Tours small-group journeys and day tours by keyword, country, type and maximum price. Returns summaries with URLs.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Keywords, e.g. "Cappadocia hiking" or "Istanbul food"' },
        country: { type: 'string', description: 'Country name, e.g. "Türkiye", "Morocco", "Georgia"' },
        tour_type: { type: 'string', enum: ['day', 'multi_day'], description: 'Day tours or multi-day journeys' },
        max_price_usd: { type: 'number', description: 'Maximum starting price per person in USD' },
        limit: { type: 'integer', minimum: 1, maximum: 50, default: 10 },
      },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'get_tour',
    title: 'Get tour details',
    description: 'Get full details for one tour by slug: itinerary, inclusions, group size, prices and upcoming departures.',
    inputSchema: {
      type: 'object',
      properties: { slug: { type: 'string', description: 'Tour slug, as returned by search_tours' } },
      required: ['slug'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'list_destinations',
    title: 'List destinations',
    description: 'List the countries Atlas Global Tours operates in, with the number of tours in each.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'get_contact_info',
    title: 'Get contact information',
    description: 'Get the email, phone, WhatsApp and booking contact details for Atlas Global Tours.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
];

export function callTool(name: string, args: Record<string, any>, base: string): { data: unknown } | { error: string } {
  switch (name) {
    case 'search_tours': {
      const results = searchTours(args || {}).map((t) => tourSummary(t, base));
      return { data: { count: results.length, tours: results } };
    }
    case 'get_tour': {
      const tour = findTour(String(args?.slug || ''));
      return tour ? { data: tourDetail(tour, base) } : { error: `No published tour with slug "${args?.slug}". Use search_tours to find slugs.` };
    }
    case 'list_destinations': {
      const counts = new Map<string, number>();
      for (const t of publishedTours()) for (const c of t.countries || []) counts.set(c, (counts.get(c) || 0) + 1);
      return { data: [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([country, tours]) => ({ country, tours })) };
    }
    case 'get_contact_info':
      return {
        data: {
          name: BUSINESS.name,
          legal_name: BUSINESS.legalName,
          email: BUSINESS.email,
          bookings_email: BUSINESS.bookingsEmail,
          telephone: BUSINESS.telephone,
          whatsapp: BUSINESS.whatsapp,
          contact_page: `${base}/contact`,
          response_time: 'Within 12 hours',
        },
      };
    default:
      return { error: `Unknown tool: ${name}` };
  }
}

function serverCard(base: string) {
  return {
    $schema: 'https://static.modelcontextprotocol.io/schemas/mcp-server-card/v1.json',
    version: '1.0',
    protocolVersion: MCP_PROTOCOL_VERSIONS[0],
    name: 'atlas-global-tours',
    title: 'Atlas Global Tours',
    description: 'Read-only tools to search Atlas Global Tours small-group journeys and day tours, read itineraries and departures, and get contact details.',
    serverInfo: { name: 'atlas-global-tours', title: 'Atlas Global Tours', version: SERVER_VERSION },
    websiteUrl: `${base}/`,
    documentationUrl: `${base}/llms.txt`,
    iconUrl: `${base}${BUSINESS.logoPath}`,
    endpoint: `${base}/mcp`,
    transport: { type: 'streamable-http', endpoint: `${base}/mcp` },
    remotes: [{ type: 'streamable-http', url: `${base}/mcp` }],
    capabilities: { tools: { listChanged: false } },
    authentication: { required: false, schemes: [] },
    tools: MCP_TOOLS.map(({ name, title, description, inputSchema }) => ({ name, title, description, inputSchema })),
  };
}

function handleRpc(msg: any, base: string): any | null {
  const id = msg?.id;
  const isNotification = id === undefined || id === null;
  const ok = (result: unknown) => ({ jsonrpc: '2.0', id, result });
  const fail = (code: number, message: string) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });

  if (!msg || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') return fail(-32600, 'Invalid Request');
  if (isNotification) return null;

  switch (msg.method) {
    case 'initialize': {
      const requested = msg.params?.protocolVersion;
      return ok({
        protocolVersion: MCP_PROTOCOL_VERSIONS.includes(requested) ? requested : MCP_PROTOCOL_VERSIONS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'atlas-global-tours', title: 'Atlas Global Tours', version: SERVER_VERSION },
        instructions: 'Use search_tours to find trips, then get_tour for details. Book at the booking_url returned by get_tour.',
      });
    }
    case 'ping':
      return ok({});
    case 'tools/list':
      return ok({ tools: MCP_TOOLS });
    case 'tools/call': {
      const name = msg.params?.name;
      if (!MCP_TOOLS.some((t) => t.name === name)) return fail(-32602, `Unknown tool: ${name}`);
      const r = callTool(name, msg.params?.arguments || {}, base);
      if ('error' in r) return ok({ content: [{ type: 'text', text: r.error }], isError: true });
      return ok({ content: [{ type: 'text', text: JSON.stringify(r.data, null, 2) }], structuredContent: Array.isArray(r.data) ? { items: r.data } : r.data });
    }
    default:
      return fail(-32601, `Method not found: ${msg.method}`);
  }
}

// ---------------------------------------------------------------------------
// Express wiring
// ---------------------------------------------------------------------------

const LINK_HEADER = (base: string, cp: string | null) =>
  [
    `<${base}/llms.txt>; rel="describedby"; type="text/plain"`,
    cp ? `<${mdUrl(base, cp)}>; rel="alternate"; type="text/markdown"` : null,
    `<${base}/.well-known/mcp/server-card.json>; rel="service-desc"; type="application/json"`,
    `<${base}/sitemap.xml>; rel="sitemap"; type="application/xml"`,
  ]
    .filter(Boolean)
    .join(', ');

const wantsMarkdown = (req: Request) => {
  const accept = String(req.headers.accept || '');
  if (!/text\/markdown/i.test(accept)) return false;
  // Prefer markdown unless the client ranks text/html strictly higher.
  const q = (type: RegExp) => {
    const part = accept.split(',').find((p) => type.test(p));
    if (!part) return -1;
    const m = part.match(/;\s*q=([0-9.]+)/);
    return m ? parseFloat(m[1]) : 1;
  };
  return q(/text\/markdown/i) >= q(/text\/html/i);
};

/** True for GET navigations that should receive the SPA shell (not assets, APIs or Vite internals). */
export const isPageRequest = (req: Request) =>
  (req.method === 'GET' || req.method === 'HEAD') &&
  !req.path.startsWith('/api/') &&
  !req.path.startsWith('/@') &&
  !req.path.startsWith('/src/') &&
  !req.path.startsWith('/node_modules/') &&
  !/\.[a-z0-9]+$/i.test(req.path);

export function registerAgentReadyRoutes(app: Express, getBaseUrl: (req: Request) => string) {
  const cors = (res: Response) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  };

  app.get('/robots.txt', (req, res) => {
    res.type('text/plain').setHeader('Cache-Control', 'public, max-age=3600');
    res.send(robotsTxt(getBaseUrl(req)));
  });

  app.get('/sitemap.xml', (req, res) => {
    res.type('application/xml').setHeader('Cache-Control', 'public, max-age=3600');
    res.send(sitemapXml(getBaseUrl(req)));
  });

  app.get(['/llms.txt', '/llms-full.txt'], (req, res) => {
    cors(res);
    res.type('text/plain; charset=utf-8').setHeader('Cache-Control', 'public, max-age=3600');
    res.send(llmsTxt(getBaseUrl(req)));
  });

  app.options(['/.well-known/mcp/server-card.json', '/.well-known/mcp.json', '/mcp'], (_req, res) => {
    cors(res);
    res.sendStatus(204);
  });

  app.get(['/.well-known/mcp/server-card.json', '/.well-known/mcp.json'], (req, res) => {
    cors(res);
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.json(serverCard(getBaseUrl(req)));
  });

  app.get('/mcp', (_req, res) => {
    cors(res);
    // Stateless server: no server-initiated SSE stream.
    res.setHeader('Allow', 'POST, OPTIONS');
    res.status(405).json({ jsonrpc: '2.0', id: null, error: { code: -32000, message: 'Use POST for MCP JSON-RPC requests.' } });
  });

  app.post('/mcp', (req, res) => {
    cors(res);
    const base = getBaseUrl(req);
    const body = req.body;
    if (body === undefined || body === null || (typeof body === 'object' && !Array.isArray(body) && Object.keys(body).length === 0 && !req.is('application/json'))) {
      res.status(400).json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error: expected a JSON-RPC body' } });
      return;
    }
    if (Array.isArray(body)) {
      const out = body.map((m) => handleRpc(m, base)).filter(Boolean);
      if (!out.length) res.sendStatus(202);
      else res.json(out);
      return;
    }
    const out = handleRpc(body, base);
    if (!out) res.sendStatus(202);
    else res.json(out);
  });

  // Markdown representations: "/tours/foo.md", "/index.md", or Accept: text/markdown.
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    const isMdUrl = /\.md$/i.test(req.path) && !req.path.startsWith('/src/') && !req.path.startsWith('/node_modules/');
    if (!isMdUrl && !(isPageRequest(req) && wantsMarkdown(req))) return next();

    const base = getBaseUrl(req);
    const pagePath = isMdUrl ? req.path.replace(/\.md$/i, '').replace(/^\/index$/, '/') || '/' : req.path;
    const page = buildPage(pagePath, base);
    res.setHeader('Vary', 'Accept');
    if (!page || page.noindex) {
      res.status(404).type('text/markdown; charset=utf-8').send('# Not found\n');
      return;
    }
    const cp = canonicalPath(pagePath);
    res.setHeader('Link', `<${base}${cp === '/' ? '/' : cp}>; rel="canonical"; type="text/html", <${base}/llms.txt>; rel="describedby"; type="text/plain"`);
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.type('text/markdown; charset=utf-8').send(renderMarkdown(page, base));
  });
}

/**
 * Returns an Express handler that serves the SPA shell with agent-ready
 * content injected. `loadTemplate` returns the (possibly Vite-transformed)
 * index.html for a given URL.
 */
export function createSpaHandler(getBaseUrl: (req: Request) => string, loadTemplate: (url: string) => Promise<string | null>) {
  return async (req: Request, res: Response, next: NextFunction) => {
    if (!isPageRequest(req)) return next();
    try {
      const base = getBaseUrl(req);
      const template = await loadTemplate(req.originalUrl);
      if (template === null) return next();
      const { html, status, known } = injectIntoHtml(template, req.path, base);
      const priv = isPrivatePath(req.path.replace(/\/+$/, '') || '/');
      res.setHeader('Link', LINK_HEADER(base, priv || !known ? null : canonicalPath(req.path)));
      res.setHeader('Vary', 'Accept');
      if (priv) res.setHeader('X-Robots-Tag', 'noindex');
      res.status(status).type('text/html; charset=utf-8').send(html);
    } catch (err) {
      next(err);
    }
  };
}
