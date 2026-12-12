/**
 * Agent-readiness outputs shared by the Express server and the static build
 * (scripts/build-static-seo.ts):
 *
 * - `llms.txt` (https://llmstxt.org): a title, a summary and sections of
 *   markdown links to the site's key pages.
 * - A Markdown version of every public page, served for
 *   `Accept: text/markdown` and at `<path>.md`.
 * - A plain HTML body for the initial document, so agents that do not run
 *   JavaScript still see the page's one <h1>, summary and links.
 * - Sitemap `<lastmod>` dates for every URL.
 *
 * Pure apart from `gitLastModified`, which shells out to git once per file.
 */
import { execFileSync } from 'child_process';
import TurndownService from 'turndown';
import { DESTINATION_COUNTRIES, TOURS_DATA, tourMatchesCountry } from '../src/data/toursData.ts';
import type { Tour } from '../src/data/toursData.ts';
import type { JournalPost } from '../src/utils/journalPosts.ts';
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
import {
  CONTACT_EMAIL,
  CONTACT_PHONE,
  POSTAL_ADDRESS,
  SITE_NAME,
  absoluteUrl,
} from '../src/seo/siteConfig.ts';

export interface AgentDeps {
  getPosts: () => JournalPost[];
  getTours?: () => Tour[];
}

/**
 * Content Signals (https://contentsignals.org) for robots.txt: allow search
 * indexing and use as live AI answer input (so assistants can recommend and
 * cite our tours), but not use as AI training data.
 */
export const CONTENT_SIGNAL = 'search=yes, ai-input=yes, ai-train=no';

export const SITE_SUMMARY =
  'Atlas Global Tours is a US-based boutique tour operator (AGT Group LLC, Albuquerque, NM, founded 2012) running small-group multi-day expeditions and day tours of up to 10 guests across Europe, Asia, Africa, the Mediterranean and the Middle East, led exclusively by licensed local guides.';

// ---------------------------------------------------------------------------
// Data helpers
// ---------------------------------------------------------------------------

function publishedTours(deps: AgentDeps): Tour[] {
  return (deps.getTours?.() ?? TOURS_DATA).filter((t) => t.is_published !== false);
}

function sortedPosts(deps: AgentDeps): JournalPost[] {
  return [...deps.getPosts()].sort((a, b) => postDate(b).localeCompare(postDate(a)));
}

function postDate(p: JournalPost): string {
  return p.published_at || p.created_at || '';
}

export function isDayTour(tour: Tour): boolean {
  return tour.tour_type === 'day' || tour.days <= 1;
}

function formatPrice(cents: number, currency = 'USD'): string {
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency, maximumFractionDigits: 0 }).format(cents / 100);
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

function newest(dates: Array<string | null | undefined>): string | null {
  const valid = dates.map((d) => isoDate(d)).filter((d): d is string => !!d);
  return valid.length ? valid.sort().at(-1)! : null;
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

function tourListItem(tour: Tour): string {
  return `- ${mdLink(tour.title, `/tours/${tour.slug}`)}: ${tourFacts(tour)}. ${mdEscape(tourDescription(tour))}`;
}

export interface PageLink {
  label: string;
  path: string;
}

/** One public page as plain content: its heading, summary, links and full Markdown. */
export interface PageDoc {
  path: string;
  h1: string;
  summary: string;
  links: PageLink[];
  markdown: string;
}

const MAIN_NAV: PageLink[] = [
  { label: 'Multi-day tours', path: '/tours' },
  { label: 'Day tours', path: '/day-tours' },
  { label: 'Travel journal', path: '/blog' },
  { label: 'About us', path: '/about' },
  { label: 'Contact', path: '/contact' },
];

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

function homeDoc(deps: AgentDeps): PageDoc {
  const tours = publishedTours(deps);
  const multi = tours.filter((t) => !isDayTour(t));
  const day = tours.filter(isDayTour);
  const posts = sortedPosts(deps).slice(0, 8);
  const countries = destinationCountriesWithTours(tours);
  const summary = STATIC_ROUTES['/'].description;
  const markdown = finish('/', SITE_NAME, summary, [
    SITE_SUMMARY,
    '',
    `## Multi-day small group tours (${multi.length})`,
    '',
    ...multi.map(tourListItem),
    '',
    `## Day tours (${day.length})`,
    '',
    ...day.map(tourListItem),
    '',
    '## Destinations',
    '',
    ...countries.map((c) => `- ${mdLink(c.name, `/destinations/${c.id}`)}: ${mdEscape(c.subtitle)}`),
    '',
    '## Latest from the travel journal',
    '',
    ...posts.map((p) => `- ${mdLink(p.title, `/blog/${p.slug}`)}: ${mdEscape(p.excerpt)}`),
    '',
    contactMarkdown(),
  ]);
  return {
    path: '/',
    h1: 'Small group immersive tours run by locals.',
    summary,
    links: [...MAIN_NAV, ...countries.map((c) => ({ label: `${c.name} tours`, path: `/destinations/${c.id}` }))],
    markdown,
  };
}

function tourListDoc(path: '/tours' | '/day-tours', deps: AgentDeps): PageDoc {
  const day = path === '/day-tours';
  const tours = publishedTours(deps).filter((t) => (day ? isDayTour(t) : !isDayTour(t)));
  const route = STATIC_ROUTES[path];
  // Same headings the React pages render.
  const h1 = day ? 'Day tours & shore excursions' : 'Guided multi-day tours worldwide';
  return {
    path,
    h1,
    summary: route.description,
    links: tours.map((t) => ({ label: t.title, path: `/tours/${t.slug}` })),
    markdown: finish(path, h1, route.description, [`${tours.length} tours.`, '', ...tours.map(tourListItem)]),
  };
}

function blogListDoc(deps: AgentDeps): PageDoc {
  const posts = sortedPosts(deps);
  const route = STATIC_ROUTES['/blog'];
  const h1 = 'Notes from the road & global dispatches';
  return {
    path: '/blog',
    h1,
    summary: route.description,
    links: posts.map((p) => ({ label: p.title, path: `/blog/${p.slug}` })),
    markdown: finish(
      '/blog',
      h1,
      route.description,
      posts.map(
        (p) => `- ${mdLink(p.title, `/blog/${p.slug}`)} (${isoDate(postDate(p)) ?? 'undated'}): ${mdEscape(p.excerpt)}`
      )
    ),
  };
}

function tourDoc(tour: Tour): PageDoc {
  const path = `/tours/${tour.slug}`;
  const summary = tourDescription(tour);
  const facts: string[] = [`- Duration: ${tourDuration(tour)}`];
  if (tour.price_cents > 0) facts.push(`- Price: from ${formatPrice(tour.price_cents, tour.currency)} per person`);
  if (tour.max_pax) facts.push(`- Group size: ${tour.min_pax ? `${tour.min_pax}–` : 'up to '}${tour.max_pax} guests`);
  if (tour.countries?.length) facts.push(`- Countries: ${tour.countries.join(', ')}`);
  if (tour.difficulty) facts.push(`- Difficulty: ${tour.difficulty}`);
  if (tour.meeting_point) facts.push(`- Meeting point: ${mdEscape(tour.meeting_point)}`);
  if (tour.best_time) facts.push(`- Best time to go: ${mdEscape(tour.best_time)}`);
  if (tour.themes?.length) facts.push(`- Themes: ${tour.themes.join(', ')}`);

  const body: string[] = ['## Key facts', '', ...facts];
  const description = htmlToMarkdown(tour.description || tour.summary || '', 2);
  if (description) body.push('', '## Overview', '', description);
  if (tour.daysList?.length) {
    body.push('', '## Itinerary', '');
    for (const d of tour.daysList) {
      const label = isDayTour(tour) ? mdEscape(d.title) : `Day ${d.day_number}: ${mdEscape(d.title)}`;
      body.push(`### ${label}`, '', htmlToMarkdown(d.body || '', 3), '');
    }
  }
  if (tour.includes?.length) body.push('## Included', '', ...tour.includes.map((i) => `- ${mdEscape(i)}`), '');
  if (tour.excludes?.length) body.push('## Not included', '', ...tour.excludes.map((i) => `- ${mdEscape(i)}`), '');
  body.push('## Book', '', `Check dates and book online: ${absoluteUrl(`${path}/book`)}`);

  return {
    path,
    h1: tour.title,
    summary,
    links: [
      { label: `Book ${tour.title}`, path: `${path}/book` },
      isDayTour(tour) ? { label: 'All day tours', path: '/day-tours' } : { label: 'All multi-day tours', path: '/tours' },
    ],
    markdown: finish(path, tour.title, summary, body),
  };
}

function postDoc(post: JournalPost): PageDoc {
  const path = `/blog/${post.slug}`;
  const summary = truncateDescription(post.metaDescription || post.excerpt || post.title, 300);
  const meta = [
    `Published: ${isoDate(postDate(post)) ?? 'unknown'}`,
    post.updated_at ? `Updated: ${isoDate(post.updated_at)}` : '',
    `Author: ${post.authorName || `${SITE_NAME} Editorial`}`,
  ].filter(Boolean);
  return {
    path,
    h1: post.title,
    summary,
    links: [{ label: 'More from the travel journal', path: '/blog' }],
    markdown: finish(path, post.title, summary, [meta.join(' · '), '', htmlToMarkdown(post.body || '', 0)]),
  };
}

function destinationDoc(id: string, deps: AgentDeps): PageDoc | null {
  const tours = publishedTours(deps);
  const country = findDestinationCountry(tours, id);
  if (!country) return null;
  const path = `/destinations/${country.id}`;
  const matching = tours.filter((t) => tourMatchesCountry(t, country.name, country.continent));
  const h1 = `${country.name} small group tours`;
  const summary = `${country.subtitle}. ${country.description}`;
  return {
    path,
    h1,
    summary,
    links: matching.map((t) => ({ label: t.title, path: `/tours/${t.slug}` })),
    markdown: finish(path, h1, summary, [
      '## Highlights',
      '',
      ...country.places.map((p) => `- ${mdEscape(p)}`),
      '',
      `## Tours (${matching.length})`,
      '',
      ...matching.map(tourListItem),
    ]),
  };
}

/** The <h1> each static React page renders, so the prerendered heading matches. */
const STATIC_PAGE_HEADINGS: Record<string, string> = {
  '/about': 'About Us',
  '/contact': "Tell us where you're thinking of going.",
  '/advisor': 'Travel Consultant & Advisor Panel',
  '/sitemap': 'Atlas Global Tours Sitemap',
  '/terms': 'Corporate Governance & Trust',
  '/privacy': 'Corporate Governance & Trust',
  '/modern-slavery-act': 'Corporate Governance & Trust',
  '/sustainable-tourism': 'Corporate Governance & Trust',
  '/responsible-travel': 'Corporate Governance & Trust',
  '/atlas-cares': 'Corporate Governance & Trust',
};

function staticDoc(path: string): PageDoc | null {
  const route = STATIC_ROUTES[path];
  if (!route || route.noindex) return null;
  const title = route.title.replace(/\s*\|\s*Atlas Global Tours$/, '');
  const h1 = STATIC_PAGE_HEADINGS[path] ?? title;
  const body = path === '/contact' || path === '/about' ? [SITE_SUMMARY, '', contactMarkdown()] : [SITE_SUMMARY];
  return { path, h1, summary: route.description, links: MAIN_NAV, markdown: finish(path, title, route.description, body) };
}

/** Content for a public page, or null if the path is not an indexable page. */
export function buildPageDoc(rawPath: string, deps: AgentDeps): PageDoc | null {
  const path = ROUTE_ALIASES[normalizePath(rawPath)] || normalizePath(rawPath);
  const seg = path.split('/').filter(Boolean);
  if (path === '/') return homeDoc(deps);
  if (path === '/tours' || path === '/day-tours') return tourListDoc(path, deps);
  if (path === '/blog') return blogListDoc(deps);
  if (seg[0] === 'tours' && seg.length === 2) {
    const tour = findTourBySlug(publishedTours(deps), seg[1]);
    return tour ? tourDoc(tour) : null;
  }
  if (seg[0] === 'blog' && seg.length === 2) {
    const post = deps.getPosts().find((p) => p.slug.toLowerCase() === seg[1].toLowerCase());
    return post ? postDoc(post) : null;
  }
  if (seg[0] === 'destinations' && seg.length === 2) return destinationDoc(seg[1], deps);
  return staticDoc(path);
}

/** Every indexable public path, in sitemap order. */
export function listPublicPaths(deps: AgentDeps): string[] {
  const tours = publishedTours(deps);
  const paths = [
    ...Object.entries(STATIC_ROUTES)
      .filter(([, r]) => r.sitemap && !r.noindex)
      .map(([p]) => p),
    ...destinationCountriesWithTours(tours).map((c) => `/destinations/${c.id}`),
    ...tours.map((t) => `/tours/${t.slug}`),
    ...deps.getPosts().map((p) => `/blog/${p.slug}`),
  ];
  return [...new Set(paths)];
}

// ---------------------------------------------------------------------------
// HTML body for agents that do not run JavaScript
// ---------------------------------------------------------------------------

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/**
 * The page's heading, summary and links as static HTML inside #root. React's
 * createRoot replaces it on load, so visitors never see it; it is visually
 * hidden so nothing flashes before the app renders.
 */
const VISUALLY_HIDDEN =
  'position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0';

export function renderBodyFallback(doc: PageDoc): string {
  const links = doc.links
    .map((l) => `<li><a href="${escapeHtml(l.path)}">${escapeHtml(l.label)}</a></li>`)
    .join('');
  return (
    `<div data-prerender style="${VISUALLY_HIDDEN}">` +
    `<h1>${escapeHtml(doc.h1)}</h1>` +
    `<p>${escapeHtml(doc.summary)}</p>` +
    (links ? `<nav aria-label="Page links"><ul>${links}</ul></nav>` : '') +
    `</div>`
  );
}

export function injectBodyFallback(html: string, doc: PageDoc): string {
  return html.replace(
    /<div id="root">(?:<div data-prerender[\s\S]*?<\/nav><\/div>|<div data-prerender[\s\S]*?<\/p><\/div>)?<\/div>/,
    `<div id="root">${renderBodyFallback(doc)}</div>`
  );
}

// ---------------------------------------------------------------------------
// llms.txt
// ---------------------------------------------------------------------------

export function buildLlmsTxt(deps: AgentDeps): string {
  const tours = publishedTours(deps);
  const multi = tours.filter((t) => !isDayTour(t));
  const day = tours.filter(isDayTour);
  const posts = sortedPosts(deps);
  const countries = destinationCountriesWithTours(tours);
  const link = (label: string, path: string, note?: string) =>
    `- ${mdLink(label, path)}${note ? `: ${mdEscape(note)}` : ''}`;

  return [
    `# ${SITE_NAME}`,
    '',
    `> ${SITE_SUMMARY}`,
    '',
    `Every page below is also available as Markdown: request it with \`Accept: text/markdown\` or add \`.md\` to the path (the homepage is ${absoluteUrl('/index.md')}). Bookings are made online on each tour page or by email at ${CONTACT_EMAIL}.`,
    '',
    `Agents can search tours and check departure availability with our MCP server (Streamable HTTP, no sign-in) at ${absoluteUrl('/mcp')}; server card: ${absoluteUrl('/.well-known/mcp/server-card.json')}.`,
    '',
    '## Main pages',
    '',
    link('Home', '/', STATIC_ROUTES['/'].description),
    link('Multi-day tours', '/tours', STATIC_ROUTES['/tours'].description),
    link('Day tours', '/day-tours', STATIC_ROUTES['/day-tours'].description),
    link('Travel journal', '/blog', STATIC_ROUTES['/blog'].description),
    link('About us', '/about', STATIC_ROUTES['/about'].description),
    link('Contact', '/contact', STATIC_ROUTES['/contact'].description),
    link('Travel advisor portal', '/advisor', STATIC_ROUTES['/advisor'].description),
    '',
    '## Multi-day tours',
    '',
    ...multi.map((t) => link(t.title, `/tours/${t.slug}`, tourFacts(t))),
    '',
    '## Day tours',
    '',
    ...day.map((t) => link(t.title, `/tours/${t.slug}`, tourFacts(t))),
    '',
    '## Destinations',
    '',
    ...countries.map((c) => link(c.name, `/destinations/${c.id}`, c.subtitle)),
    '',
    '## Policies',
    '',
    link('Booking terms and conditions', '/terms', STATIC_ROUTES['/terms'].description),
    link('Privacy policy', '/privacy', STATIC_ROUTES['/privacy'].description),
    link('Responsible travel', '/responsible-travel', STATIC_ROUTES['/responsible-travel'].description),
    link('Sustainable tourism', '/sustainable-tourism', STATIC_ROUTES['/sustainable-tourism'].description),
    '',
    '## Optional',
    '',
    ...posts.map((p) => link(p.title, `/blog/${p.slug}`, p.excerpt)),
    link('Modern slavery statement', '/modern-slavery-act'),
    link('Atlas Cares', '/atlas-cares'),
    link('Sitemap (XML)', '/sitemap.xml'),
    '',
  ].join('\n');
}

// ---------------------------------------------------------------------------
// Sitemap lastmod
// ---------------------------------------------------------------------------

/** Source file whose last commit dates a static page's content. */
const STATIC_PAGE_SOURCES: Record<string, string> = {
  '/about': 'src/pages/AboutPage.tsx',
  '/contact': 'src/pages/ContactPage.tsx',
  '/advisor': 'src/pages/AdvisorPage.tsx',
  '/terms': 'src/pages/PoliciesPage.tsx',
  '/privacy': 'src/pages/PoliciesPage.tsx',
  '/modern-slavery-act': 'src/pages/PoliciesPage.tsx',
  '/sustainable-tourism': 'src/pages/PoliciesPage.tsx',
  '/responsible-travel': 'src/pages/PoliciesPage.tsx',
  '/atlas-cares': 'src/pages/PoliciesPage.tsx',
};

const gitDateCache = new Map<string, string | null>();

/** Last commit date (YYYY-MM-DD) of a repo file, or null without git history. */
export function gitLastModified(file: string): string | null {
  if (gitDateCache.has(file)) return gitDateCache.get(file)!;
  let date: string | null = null;
  try {
    const out = execFileSync('git', ['log', '-1', '--format=%cI', '--', file], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 5000,
    }).trim();
    date = isoDate(out);
  } catch {
    date = null;
  }
  gitDateCache.set(file, date);
  return date;
}

/**
 * `<lastmod>` for a public path: the content's own date for tours and posts,
 * the newest listed item for listing pages, and the page source's last
 * commit for static pages (falling back to the newest content date).
 */
export function lastmodFor(path: string, deps: AgentDeps): string {
  const tours = publishedTours(deps);
  const posts = deps.getPosts();
  const tourDate = (t: Tour) => t.updated_at || t.created_at;
  const pDate = (p: JournalPost) => p.updated_at || p.published_at || p.created_at;
  const newestTour = newest(tours.map(tourDate));
  const newestPost = newest(posts.map(pDate));
  const newestAny = newest([newestTour, newestPost]) ?? new Date().toISOString().slice(0, 10);
  const seg = path.split('/').filter(Boolean);

  if (seg[0] === 'tours' && seg.length === 2) {
    const t = tours.find((x) => x.slug === seg[1]);
    return newest([t && tourDate(t)]) ?? newestTour ?? newestAny;
  }
  if (seg[0] === 'blog' && seg.length === 2) {
    const p = posts.find((x) => x.slug === seg[1]);
    return newest([p && pDate(p)]) ?? newestAny;
  }
  if (seg[0] === 'destinations' && seg.length === 2) {
    const c = DESTINATION_COUNTRIES.find((x) => x.id === seg[1]);
    const matching = c ? tours.filter((t) => tourMatchesCountry(t, c.name, c.continent)) : [];
    return newest(matching.map(tourDate)) ?? newestTour ?? newestAny;
  }
  if (path === '/tours') return newest(tours.filter((t) => !isDayTour(t)).map(tourDate)) ?? newestAny;
  if (path === '/day-tours') return newest(tours.filter(isDayTour).map(tourDate)) ?? newestAny;
  if (path === '/blog') return newestPost ?? newestAny;
  if (path === '/' || path === '/sitemap') return newestAny;
  const source = STATIC_PAGE_SOURCES[path];
  return (source && gitLastModified(source)) || newestAny;
}

