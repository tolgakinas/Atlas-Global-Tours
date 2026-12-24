/**
 * Markdown versions of the public pages, for agents that send
 * `Accept: text/markdown` or fetch `<page>.md` directly.
 *
 * The homepage keeps buildHomeMarkdown() from ./agentFiles.ts (index.md);
 * this module covers every other indexable page: tour and day-tour lists, each
 * tour (key facts, itinerary, inclusions), each journal article in full, each
 * destination and the static company pages.
 *
 * Used by vite.config.ts (static Hostinger build writes one .md per page) and by
 * server/seo.ts (Express answers the same requests on the fly).
 */
import TurndownService from 'turndown';
import type { Tour } from '../src/data/toursData.ts';
import { PDF_PAGE_COPY } from '../src/data/pdfPageContent.ts';
import { BOOKING_FAQS, BOOKING_FAQ_HEADING, BOOKING_RESOURCES_COPY, RESOURCE_CARDS, RESOURCE_SECTIONS } from '../src/data/bookingResources.ts';
import { articlePdfPath } from '../src/utils/articlePdf.ts';
import { tourMatchesCountry } from '../src/data/toursData.ts';
import {
  ROUTE_ALIASES,
  STATIC_ROUTES,
  destinationCountriesWithTours,
  findDestinationCountry,
  findTourBySlug,
  normalizePath,
  tourDescription,
  truncateDescription,
} from '../src/seo/routeMeta.ts';
import { CONTACT_EMAIL, CONTACT_PHONE, POSTAL_ADDRESS, SITE_NAME, absoluteUrl } from '../src/seo/siteConfig.ts';
import { SITE_SUMMARY } from './agentFiles.ts';
import { LANDING_COMPARE_COLUMNS, findLandingPage, landingCompareRows, landingTours } from '../src/data/landingPages.ts';
import { destinationArticles, destinationGuide } from '../src/data/destinationGuides.ts';
import { formatCentsWithCode } from '../src/utils/currencyFormat.ts';
import { journalPostsForTour } from '../src/utils/tourJournal.ts';
import { tourAtAGlance } from '../src/seo/tourAtAGlance.ts';
import { sultanahmetMarkdown, isSultanahmetTour } from '../src/data/sultanahmetTours.ts';
import { DAY_TOUR_GUIDES, DAY_TOUR_GUIDE_SECTIONS, guideSegments } from '../src/data/dayTourGuides.ts';
import { DESTINATIONS_HUB_COPY, groupByRegion, tourCountLabel } from '../src/data/destinationsHubCopy.ts';
import {
  DESTINATION_COMPARE_COLUMNS,
  destinationCompareRows,
  publishedPicks,
  type TourCompareRow,
} from '../src/data/tourComparison.ts';
import { TOURS_HUB_COPY } from '../src/data/toursHubCopy.ts';
import { DESTINATIONS_HUB_FAQS, HUB_FAQ_HEADING, TOURS_HUB_FAQS, type HubFaq } from '../src/data/hubFaqs.ts';
import { tourQuestions } from '../src/data/tourQuestions.ts';
import { destinationTravelAdvice, tourTravelAdvice, type TourTravelAdvice } from '../src/data/tourTravelAdvice.ts';

/** The journal-post fields used here (bundled Post and stored JournalPost both fit). */
export interface MarkdownPost {
  slug: string;
  title: string;
  excerpt?: string;
  body?: string;
  published_at?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  metaDescription?: string;
  authorName?: string;
}

export interface PageMarkdownInput {
  tours: Tour[];
  /** Published journal posts. */
  posts: MarkdownPost[];
}

/** Path of a page's Markdown file inside dist/ (/tours/x → tours/x.md). */
export function markdownFileName(path: string): string {
  return path === '/' ? 'index.md' : `${path.slice(1)}.md`;
}

function publishedTours(input: PageMarkdownInput): Tour[] {
  return input.tours.filter((t) => t.is_published !== false);
}

function postDate(p: MarkdownPost): string {
  return p.published_at || p.created_at || '';
}

function sortedPosts(input: PageMarkdownInput): MarkdownPost[] {
  return [...input.posts].sort((a, b) => postDate(b).localeCompare(postDate(a)));
}

function isDayTour(tour: Tour): boolean {
  return tour.tour_type === 'day' || tour.days <= 1;
}

function formatPrice(cents: number, currency = 'USD'): string {
  try {
    return formatCentsWithCode(cents, currency);
  } catch {
    return `${currency} ${Math.round(cents / 100)}`;
  }
}

function tourDuration(tour: Tour): string {
  if (!isDayTour(tour)) return `${tour.days} days`;
  return tour.duration_hours ? `${tour.duration_hours} hours` : 'Day tour';
}

function tourFacts(tour: Tour): string {
  const parts = [tourDuration(tour)];
  if (tour.price_cents > 0) parts.push(`from ${formatPrice(tour.price_cents, tour.currency)}`);
  if (tour.countries?.length) parts.push(tour.countries.join(', '));
  return parts.join(' · ');
}

function isoDate(value?: string | null): string | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
}

// ---------------------------------------------------------------------------
// Markdown
// ---------------------------------------------------------------------------

const turndown = new TurndownService({ headingStyle: 'atx', bulletListMarker: '-', codeBlockStyle: 'fenced' });
turndown.remove(['script', 'style', 'iframe', 'noscript']);

/** HTML → Markdown with headings demoted by `shift` levels and relative links made absolute. */
export function htmlToMarkdown(html: string, shift = 1): string {
  if (!html) return '';
  const looksLikeHtml = /<[a-z][\s\S]*>/i.test(html);
  let md = looksLikeHtml ? turndown.turndown(html) : html.trim();
  md = md.replace(/^(#{1,6}) /gm, (_m, hashes: string) => `${'#'.repeat(Math.min(6, hashes.length + shift))} `);
  md = md.replace(/\]\((\/[^)\s]*)\)/g, (_m, p: string) => `](${absoluteUrl(p)})`);
  return md.replace(/\n{3,}/g, '\n\n').trim();
}

function mdLink(label: string, path: string): string {
  return `[${label.replace(/[[\]]/g, '')}](${absoluteUrl(path)})`;
}

function mdEscape(text: string): string {
  return (text || '').replace(/\s+/g, ' ').trim();
}

function tourListItem(tour: Tour, groupSize = false): string {
  const facts = groupSize ? `${tourFacts(tour)} · max ${tour.max_pax || 10} guests` : tourFacts(tour);
  return `- ${mdLink(tour.title, `/tours/${tour.slug}`)}: ${facts}. ${mdEscape(tourDescription(tour))}`;
}

const MAIN_NAV = ['/tours', '/day-tours', '/destinations', '/blog', '/about', '/contact'];

function contactMarkdown(): string {
  const a = POSTAL_ADDRESS;
  return [
    '## Contact',
    '',
    `- Email: ${CONTACT_EMAIL}`,
    `- Phone: ${CONTACT_PHONE}`,
    `- Address: ${a.streetAddress}, ${a.addressLocality}, ${a.addressRegion} ${a.postalCode}, ${a.addressCountry}`,
    `- Enquiries and custom trips: ${absoluteUrl('/contact')}`,
  ].join('\n');
}

function finish(path: string, h1: string, summary: string, body: string[]): string {
  return [`# ${h1}`, '', `> ${mdEscape(summary)}`, '', ...body, '', '---', '', `Canonical page: ${absoluteUrl(path)}`, ''].join('\n');
}

function faqMarkdown(faqs: HubFaq[]): string[] {
  if (!faqs.length) return [];
  return ['', `## ${HUB_FAQ_HEADING}`, '', ...faqs.flatMap((f) => [`### ${mdEscape(f.question)}`, '', mdEscape(f.answer), ''])];
}

function tourListDoc(path: '/tours' | '/day-tours', input: PageMarkdownInput): string {
  const day = path === '/day-tours';
  const tours = publishedTours(input).filter((t) => (day ? isDayTour(t) : !isDayTour(t)));
  const route = STATIC_ROUTES[path];
  const title = day ? 'Day tours & shore excursions' : TOURS_HUB_COPY.heading;
  const intro = day ? [] : [mdEscape(TOURS_HUB_COPY.intro), ''];
  // The list below already gives each tour's length, price and group limit.
  const compare = day ? [] : ['', `## ${TOURS_HUB_COPY.compare.heading}`, '', mdEscape(TOURS_HUB_COPY.compare.answer)];
  return finish(path, title, route.description, [
    ...intro,
    `${tours.length} tours.`,
    '',
    ...tours.map((t) => tourListItem(t, !day)),
    ...compare,
    ...(day ? [] : faqMarkdown(TOURS_HUB_FAQS)),
  ]);
}

function destinationsListDoc(input: PageMarkdownInput): string {
  const tours = publishedTours(input);
  const countries = destinationCountriesWithTours(tours);
  const body = groupByRegion(countries).flatMap((group) => {
    return [
      `## ${group.name}`,
      '',
      ...group.countries.map((c) => {
        const count = tours.filter((t) => tourMatchesCountry(t, c.name, c.continent)).length;
        return `- ${mdLink(c.name, `/destinations/${c.id}`)} (${tourCountLabel(count)}): ${mdEscape(c.subtitle)}`;
      }),
      '',
    ];
  });
  return finish('/destinations', DESTINATIONS_HUB_COPY.eyebrow, DESTINATIONS_HUB_COPY.intro, [...body, ...faqMarkdown(DESTINATIONS_HUB_FAQS)]);
}

function blogListDoc(input: PageMarkdownInput): string {
  const route = STATIC_ROUTES['/blog'];
  return finish(
    '/blog',
    'Notes from the road & global dispatches',
    route.description,
    sortedPosts(input).map(
      (p) => `- ${mdLink(p.title, `/blog/${p.slug}`)} (${isoDate(postDate(p)) ?? 'undated'}): ${mdEscape(p.excerpt || '')}`
    )
  );
}

function pdfListDoc(input: PageMarkdownInput): string {
  return finish(
    '/pdf',
    PDF_PAGE_COPY.heading,
    PDF_PAGE_COPY.intro,
    sortedPosts(input).map((p) => `- ${mdLink(p.title, articlePdfPath(p.slug))} (PDF), ${mdLink('read online', `/blog/${p.slug}`)}`)
  );
}

function bookingResourcesDoc(): string {
  const link = (l: { label: string; href: string }) => (l.href.startsWith('/') ? `- ${mdLink(l.label, l.href)}` : `- [${l.label}](${l.href})`);
  return finish('/booking-resources', BOOKING_RESOURCES_COPY.heading, BOOKING_RESOURCES_COPY.intro, [
    ...RESOURCE_CARDS.filter((c) => !c.href.startsWith('#')).map((c) => `${link({ label: c.title, href: c.href })}: ${mdEscape(c.text)}`),
    ...RESOURCE_SECTIONS.flatMap((s) => [
      '',
      `## ${mdEscape(s.heading)}`,
      '',
      ...s.paragraphs.flatMap((p) => [mdEscape(p), '']),
      ...(s.table ? [s.table.head, ['---', '---'], ...s.table.rows].map((r) => `| ${r.join(' | ')} |`).concat('') : []),
      ...s.links.map(link),
    ]),
    '',
    `## ${BOOKING_FAQ_HEADING}`,
    '',
    ...BOOKING_FAQS.flatMap((f) => [`### ${mdEscape(f.question)}`, '', mdEscape(f.answer), '']),
  ]);
}

function tourDoc(tour: Tour, posts: MarkdownPost[]): string {
  const path = `/tours/${tour.slug}`;
  const facts: string[] = [`- Duration: ${tourDuration(tour)}`];
  if (tour.price_cents > 0) facts.push(`- Price: from ${formatPrice(tour.price_cents, tour.currency)} per person`);
  if (tour.max_pax) facts.push(`- Group size: ${tour.min_pax ? `${tour.min_pax}–` : 'up to '}${tour.max_pax} guests`);
  if (tour.countries?.length) facts.push(`- Countries: ${tour.countries.join(', ')}`);
  if (tour.difficulty) facts.push(`- Difficulty: ${tour.difficulty}`);
  if (tour.meeting_point) facts.push(`- Meeting point: ${mdEscape(tour.meeting_point)}`);
  if (tour.best_time) facts.push(`- Best time to go: ${mdEscape(tour.best_time)}`);
  if (tour.themes?.length) facts.push(`- Themes: ${tour.themes.join(', ')}`);

  const glance = tourAtAGlance(tour.slug);
  const body: string[] = [...(glance ? ['## Trip at a glance', '', mdEscape(glance), ''] : []), '## Key facts', '', ...facts];
  const description = htmlToMarkdown(tour.description || tour.summary || '', 2);
  if (description) body.push('', '## Overview', '', description);
  body.push(...travelAdviceLines(tourTravelAdvice(tour.slug)));
  if (tour.daysList?.length) {
    body.push('', '## Itinerary', '');
    for (const d of [...tour.daysList].sort((a, b) => a.day_number - b.day_number)) {
      const label = isDayTour(tour) ? mdEscape(d.title) : `Day ${d.day_number}: ${mdEscape(d.title)}`;
      body.push(`### ${label}`, '', htmlToMarkdown(d.body || '', 3), '');
    }
  }
  if (tour.includes?.length) body.push('## Included', '', ...tour.includes.map((i) => `- ${mdEscape(i)}`), '');
  if (tour.excludes?.length) body.push('## Not included', '', ...tour.excludes.map((i) => `- ${mdEscape(i)}`), '');
  const guide = DAY_TOUR_GUIDES[tour.slug];
  if (guide) {
    body.push('## Good to know before you go', '');
    for (const { key, heading } of DAY_TOUR_GUIDE_SECTIONS) {
      const text = guideSegments(guide[key])
        .map((seg) => (seg.href ? mdLink(seg.text, seg.href) : seg.text.replace(/\s+/g, ' ')))
        .join('');
      body.push(`### ${heading}`, '', text, '');
    }
  }
  if (isSultanahmetTour(tour.slug)) body.push(...sultanahmetMarkdown(tour.slug, mdLink));
  body.push(...faqMarkdown(tourQuestions(tour.slug)));
  const journal = journalPostsForTour(tour, posts);
  if (journal.length) {
    body.push('## Read before you go', '', ...journal.map((l) => `- ${mdLink(l.title, `/blog/${l.slug}`)}`), '');
  }
  body.push('## Book', '', `Check dates and book online: ${absoluteUrl(`${path}/book`)}`);
  return finish(path, tour.title, tourDescription(tour), body);
}

function postDoc(post: MarkdownPost): string {
  const path = `/blog/${post.slug}`;
  const summary = truncateDescription(post.metaDescription || post.excerpt || post.title, 300);
  const meta = [
    `Published: ${isoDate(postDate(post)) ?? 'unknown'}`,
    post.updated_at ? `Updated: ${isoDate(post.updated_at)}` : '',
    `Author: ${post.authorName || `${SITE_NAME} Editorial`}`,
  ].filter(Boolean);
  return finish(path, post.title, summary, [meta.join(' · '), '', htmlToMarkdown(post.body || '', 0)]);
}

function mdCompareTable(columns: string[], rows: TourCompareRow[]): string[] {
  return [
    `| ${['Tour', ...columns].join(' | ')} |`,
    `|${' --- |'.repeat(columns.length + 1)}`,
    ...rows.map((r) => `| ${[mdLink(r.title, `/tours/${r.slug}`), ...r.cells.map(mdEscape)].join(' | ')} |`),
  ];
}

function travelAdviceLines(advice: TourTravelAdvice | undefined): string[] {
  if (!advice) return [];
  return [
    '',
    `## ${advice.title}`,
    '',
    ...advice.paragraphs.flatMap((p) => [p, '']),
    ...advice.links.map((l) => `- ${mdLink(l.label, l.href)}`),
  ];
}

function destinationDoc(id: string, input: PageMarkdownInput): string | null {
  const tours = publishedTours(input);
  const country = findDestinationCountry(tours, id);
  if (!country) return null;
  const matching = tours.filter((t) => tourMatchesCountry(t, country.name, country.continent));
  return finish(`/destinations/${country.id}`, `${country.name} small group tours`, `${country.subtitle}. ${country.description}`, [
    '## Highlights',
    '',
    ...country.places.map((p) => `- ${mdEscape(p)}`),
    ...travelAdviceLines(destinationTravelAdvice(country.id)),
    '',
    `## Tours (${matching.length})`,
    '',
    ...(matching.length
      ? matching.map((t) => tourListItem(t))
      : [`${country.name} tours are coming soon. ${mdLink('Contact us', '/contact')} to hear first when dates open.`]),
    ...(() => {
      const comparison = destinationGuide(country.id)?.comparison;
      const rows = comparison ? destinationCompareRows(comparison, tours, formatPrice) : [];
      if (!comparison || !rows.length) return [];
      return [
        '',
        `## ${comparison.heading}`,
        '',
        mdEscape(comparison.intro),
        '',
        ...mdCompareTable(DESTINATION_COMPARE_COLUMNS, rows),
        '',
        ...(comparison.picks
          ? [
              `## ${comparison.picks.heading}`,
              '',
              mdEscape(comparison.picks.intro),
              '',
              ...publishedPicks(comparison, tours).map((p) => `- ${mdLink(p.label, `/tours/${p.slug}`)}: ${mdEscape(p.text)}`),
            ]
          : []),
        ...(comparison.sections || []).flatMap((s) => [
          '',
          `## ${s.heading}`,
          '',
          mdEscape(s.intro),
          '',
          ...s.items.map((i) => `- **${mdEscape(i.name)}**: ${mdEscape(i.text)}`),
          ...(s.link ? ['', mdLink(s.link.label, s.link.href)] : []),
        ]),
        ...(comparison.guide ? ['', `Still deciding? Read ${mdLink(comparison.guide.label, comparison.guide.href)}.`] : []),
      ];
    })(),
    ...(destinationGuide(country.id)?.faqs || []).flatMap((f, i) => [
      '',
      ...(i === 0 ? ['## Frequently asked questions', ''] : []),
      `### ${mdEscape(f.question)}`,
      '',
      mdEscape(f.answer),
    ]),
    ...(() => {
      const articles = destinationArticles(country.id, country.name, input.posts).slice(0, 12);
      return articles.length
        ? ['', `## ${country.name} travel articles`, '', ...articles.map((p) => `- ${mdLink(p.title, `/blog/${p.slug}`)}`)]
        : [];
    })(),
  ]);
}

function landingDoc(slug: string, input: PageMarkdownInput): string | null {
  const page = findLandingPage(slug);
  if (!page) return null;
  const listed = landingTours(page, publishedTours(input));
  const body: string[] = [...page.intro.slice(1).flatMap((p) => [mdEscape(p), '']), `## ${page.toursHeading}`, ''];
  body.push(...(listed.length ? listed.map((t) => tourListItem(t)) : ['No departures are listed right now.']), '');
  const rows = landingCompareRows(page, publishedTours(input));
  if (page.compare && rows.length) {
    body.push(`## ${page.compare.heading}`, '', mdEscape(page.compare.intro), '');
    for (const r of rows) {
      body.push(`### ${mdLink(r.title, `/tours/${r.slug}`)}`, '');
      body.push(...LANDING_COMPARE_COLUMNS.map((c) => `- ${c.label}: ${mdEscape(r[c.key])}`), '');
    }
  }
  for (const s of page.sections) {
    body.push(`## ${s.heading}`, '');
    for (const p of s.paragraphs || []) body.push(mdEscape(p), '');
    if (s.items?.length) body.push(...s.items.map((i) => `- **${mdEscape(i.name)}**: ${mdEscape(i.text)}`), '');
  }
  body.push('## Frequently asked questions', '');
  for (const f of page.faqs) body.push(`### ${mdEscape(f.question)}`, '', mdEscape(f.answer), '');
  body.push('## Plan your trip', '', ...page.related.map((l) => `- ${mdLink(l.label, l.href)}`));
  return finish(`/${page.slug}`, page.heading, page.intro[0], body);
}

function staticDoc(path: string): string | null {
  const route = STATIC_ROUTES[path];
  if (!route || route.noindex) return null;
  const title = route.title.replace(/\s*\|\s*Atlas Global Tours$/, '');
  const links = MAIN_NAV.filter((p) => p !== path).map((p) => `- ${mdLink(STATIC_ROUTES[p]?.title.replace(/\s*\|.*$/, '') || p, p)}`);
  const body = [SITE_SUMMARY, ''];
  if (path === '/contact' || path === '/about') body.push(contactMarkdown(), '');
  body.push('## More pages', '', ...links);
  return finish(path, title, route.description, body);
}

/**
 * Markdown for one indexable page, or null when the path is not one (the
 * homepage included: it is served from buildHomeMarkdown()).
 */
export function buildPageMarkdown(rawPath: string, input: PageMarkdownInput): string | null {
  const normalized = normalizePath(rawPath);
  const path = ROUTE_ALIASES[normalized] || normalized;
  const seg = path.split('/').filter(Boolean);
  if (path === '/') return null;
  if (path === '/tours' || path === '/day-tours') return tourListDoc(path, input);
  if (path === '/destinations') return destinationsListDoc(input);
  if (path === '/blog') return blogListDoc(input);
  if (path === '/pdf') return pdfListDoc(input);
  if (path === '/booking-resources') return bookingResourcesDoc();
  if (seg[0] === 'tours' && seg.length === 2) {
    const tour = findTourBySlug(publishedTours(input), seg[1]);
    return tour ? tourDoc(tour, input.posts) : null;
  }
  if (seg[0] === 'blog' && seg.length === 2) {
    const post = input.posts.find((p) => p.slug.toLowerCase() === seg[1].toLowerCase());
    return post ? postDoc(post) : null;
  }
  if (seg[0] === 'destinations' && seg.length === 2) return destinationDoc(seg[1], input);
  if (seg.length === 1 && findLandingPage(seg[0])) return landingDoc(seg[0], input);
  return staticDoc(path);
}
