/**
 * Build-time rendering for the static Hostinger deployment (no Express).
 *
 * - One HTML file per known route (/tours → tours.html, /tours/x → tours/x.html,
 *   / → index.html), each with that route's <head> tags and JSON-LD, plus a
 *   plain-HTML version of the page inside #root (heading, summary, links) for
 *   crawlers and agents that do not run JavaScript. React's createRoot replaces
 *   it on load, so visitors see the app as before.
 * - 404.html for everything else; .htaccess serves it with a real 404 status.
 * - Apache/LiteSpeed 301 rules mirroring resolveRedirect() in server/seo.ts.
 *
 * Used only by vite.config.ts. The Express server renders the same meta on
 * request (server/seo.ts), so both deployments answer alike.
 */
import type { Tour } from '../src/data/toursData.ts';
import { tourMatchesCountry } from '../src/data/toursData.ts';
import type { Post } from '../src/data/postsData.ts';
import { sanitizeJournalHtml } from '../src/utils/journalPosts.ts';
import {
  HOME_FAQS,
  ROUTE_ALIASES,
  STATIC_ROUTES,
  destinationCountriesWithTours,
  notFoundMeta,
  resolveRouteMeta,
  type RouteMeta,
} from '../src/seo/routeMeta.ts';
import { CONTACT_EMAIL, CONTACT_PHONE, POSTAL_ADDRESS, SITE_NAME } from '../src/seo/siteConfig.ts';
import {
  TAILOR_MADE_FAQS,
  TAILOR_MADE_HEADLINE,
  TAILOR_MADE_INCLUDED,
  TAILOR_MADE_INTRO,
  TAILOR_MADE_STEPS,
} from '../src/data/tailorMade.ts';
import { injectRouteMeta } from './seo.ts';
import { LEGACY_PATH_REDIRECTS, LEGACY_POST_SLUGS, LEGACY_PREFIX_REDIRECTS } from './legacyUrls.ts';

export interface StaticSiteInput {
  tours: Tour[];
  posts: Post[];
}

/** Matches the homepage hero <h1> (heroHeadline in src/context/ToursContext.tsx). */
const HOME_HEADING = 'Small group immersive tours run by locals.';

const MAIN_NAV: Array<[string, string]> = [
  ['/tours', 'Multi-day tours'],
  ['/day-tours', 'Day tours'],
  ['/tailor-made', 'Tailor-made'],
  ['/blog', 'Journal'],
  ['/about', 'About us'],
  ['/contact', 'Contact'],
];

const LEGAL_NAV: Array<[string, string]> = [
  ['/about', 'About us'],
  ['/contact', 'Contact'],
  ['/terms', 'Terms & Conditions'],
  ['/privacy', 'Privacy Policy'],
  ['/modern-slavery-act', 'Modern Slavery Act'],
  ['/sustainable-tourism', 'Sustainable Tourism'],
  ['/responsible-travel', 'Responsible Travel'],
  ['/sitemap', 'Sitemap'],
];

function esc(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function plain(raw: string | undefined | null, max = 300): string {
  let text = (raw || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&[a-z0-9#]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (text.length > max) text = `${text.slice(0, max - 1).replace(/\s+\S*$/, '')}…`;
  return text;
}

function published(input: StaticSiteInput): Tour[] {
  return input.tours.filter((t) => t.is_published !== false);
}

function tourFacts(tour: Tour): string {
  const facts: string[] = [];
  if (tour.tour_type === 'day') {
    if (tour.duration_hours) facts.push(`${tour.duration_hours} hours`);
  } else if (tour.days) {
    facts.push(`${tour.days} days`);
  }
  if (tour.countries?.length) facts.push(tour.countries.join(', '));
  if (tour.price_cents) {
    const amount = Math.round(tour.price_cents / 100).toLocaleString('en-US');
    const currency = (tour.currency || 'USD').toUpperCase();
    facts.push(currency === 'USD' ? `from $${amount}` : `from ${amount} ${currency}`);
  }
  return facts.join(' · ');
}

function tourList(tours: Tour[]): string {
  if (!tours.length) return '';
  const items = tours
    .map((t) => {
      const facts = tourFacts(t);
      return `<li><a href="/tours/${esc(t.slug)}">${esc(t.title)}</a>${facts ? ` — ${esc(facts)}` : ''}</li>`;
    })
    .join('');
  return `<ul>${items}</ul>`;
}

function navList(links: Array<[string, string]>, label: string): string {
  const items = links.map(([href, text]) => `<a href="${href}">${esc(text)}</a>`).join(' · ');
  return `<nav aria-label="${esc(label)}">${items}</nav>`;
}

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------

/** Every path that renders a real page (status 200), canonical spelling. */
export function staticRoutePaths(input: StaticSiteInput): string[] {
  const tours = published(input);
  return [
    ...Object.keys(STATIC_ROUTES),
    ...tours.flatMap((t) => [`/tours/${t.slug}`, `/tours/${t.slug}/book`]),
    ...input.posts.map((p) => `/blog/${p.slug}`),
    ...destinationCountriesWithTours(tours).map((c) => `/destinations/${c.id}`),
  ];
}

/** Where a route's HTML is written inside dist/. */
export function routeFileName(path: string): string {
  return path === '/' ? 'index.html' : `${path.slice(1)}.html`;
}

/** Heading + body of the no-JavaScript version of a route. */
function newestFirst(posts: Post[]): Post[] {
  return [...posts].sort((a, b) => (b.published_at || '').localeCompare(a.published_at || ''));
}

function displayDate(iso: string | undefined): string {
  if (!iso || Number.isNaN(Date.parse(iso))) return '';
  return new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
}

/**
 * The full article for crawlers and agents that do not run JavaScript: dates,
 * summary, cover and body. HTML bodies go through sanitizeJournalHtml; plain-text
 * bodies are escaped paragraph by paragraph.
 */
function articleBody(post: Post): string {
  const published = displayDate(post.published_at);
  const updated = displayDate(post.updated_at);
  const dates = published
    ? `<p><time datetime="${esc(post.published_at)}">Published ${esc(published)}</time>` +
      (updated && updated !== published
        ? ` · <time datetime="${esc(post.updated_at || '')}">Updated ${esc(updated)}</time>`
        : '') +
      '</p>'
    : '';
  const summary = `<p><strong>${esc(plain(post.metaDescription || post.excerpt, 600))}</strong></p>`;
  const cover = post.cover_image
    ? `<p><img src="${esc(post.cover_image)}" alt="${esc(post.title)}" width="1600" height="900" style="max-width:100%;height:auto"></p>`
    : '';
  const body = (post.body || '').trim();
  const isHtml = post.contentFormat === 'html' || /^<(p|h[1-6]|ul|ol|div|figure|blockquote)\b/i.test(body);
  const bodyHtml = isHtml
    ? sanitizeJournalHtml(body)
    : body
        .split(/\n{2,}/)
        .map((para) => para.trim())
        .filter(Boolean)
        .map((para) => `<p>${esc(para)}</p>`)
        .join('');
  return dates + summary + cover + bodyHtml + '<p><a href="/blog">More from the Travel Journal</a></p>';
}

function routeBody(path: string, meta: RouteMeta, input: StaticSiteInput): { heading: string; content: string } {
  const tours = published(input);
  const segments = path.split('/').filter(Boolean);
  const titleHeading = meta.title.replace(/\s*\|\s*Atlas Global Tours$/, '');
  const intro = `<p>${esc(meta.description)}</p>`;

  if (path === '/') {
    const recentPosts = [...input.posts]
      .filter((p) => p.status === 'published' || p.status === 'publish')
      .sort((a, b) => (b.published_at || '').localeCompare(a.published_at || ''))
      .slice(0, 6);
    const journalHtml = recentPosts.length
      ? `<h2>Travel Journal</h2><ul>${recentPosts
          .map((p) => `<li><a href="/blog/${esc(p.slug)}">${esc(p.title)}</a></li>`)
          .join('')}</ul>`
      : '';
    const faqHtml =
      `<h2>Frequently Asked Questions</h2><dl>` +
      HOME_FAQS.map((f) => `<dt><strong>${esc(f.question)}</strong></dt><dd>${esc(f.answer)}</dd>`).join('') +
      `</dl>`;
    const searchFormHtml =
      '<form action="/tours" method="get" toolname="find_tour" tooldescription="Search Atlas Global Tours small-group multi-day journeys and guided day excursions by destination keyword, region, and tour type.">' +
      '<label for="static-tour-search">Search tours</label> ' +
      '<input id="static-tour-search" name="q" type="search" placeholder="Country, city, or theme..." toolparamdescription="Destination, country, city, or travel theme keyword." /> ' +
      '<select name="region" aria-label="Region" toolparamdescription="Continent to filter by: All, Europe, Asia, or Africa.">' +
      '<option value="All">All Regions</option><option value="Europe">Europe</option><option value="Asia">Asia</option><option value="Africa">Africa</option>' +
      '</select> ' +
      '<button type="submit">Find Your Tour</button></form>';
    return {
      heading: HOME_HEADING,
      content:
        intro +
        searchFormHtml +
        `<h2>Multi-day small group tours</h2>${tourList(tours.filter((t) => t.tour_type !== 'day'))}` +
        `<h2>Day tours</h2>${tourList(tours.filter((t) => t.tour_type === 'day'))}` +
        journalHtml +
        faqHtml,
    };
  }
  if (path === '/tours') return { heading: titleHeading, content: intro + tourList(tours.filter((t) => t.tour_type !== 'day')) };
  if (path === '/day-tours') return { heading: titleHeading, content: intro + tourList(tours.filter((t) => t.tour_type === 'day')) };
  if (path === '/blog') {
    const items = newestFirst(input.posts).map((p) => `<li><a href="/blog/${esc(p.slug)}">${esc(p.title)}</a></li>`).join('');
    return { heading: titleHeading, content: intro + (items ? `<ul>${items}</ul>` : '') };
  }
  if (segments[0] === 'tours' && segments[1]) {
    const tour = tours.find((t) => t.slug === segments[1]);
    if (tour) {
      const facts = tourFacts(tour);
      const book = segments[2] === 'book';
      return {
        heading: book ? `Book ${tour.title}` : tour.title,
        content:
          (facts ? `<p>${esc(facts)}</p>` : '') +
          `<p>${esc(plain(tour.summary || tour.description, 600))}</p>` +
          (book
            ? `<p><a href="/tours/${esc(tour.slug)}">Tour details and itinerary</a></p>`
            : `<p><a href="/tours/${esc(tour.slug)}/book">Check dates and book</a></p>`),
      };
    }
  }
  if (segments[0] === 'blog' && segments[1]) {
    const post = input.posts.find((p) => p.slug === segments[1]);
    if (post) return { heading: post.title, content: articleBody(post) };
  }
  if (segments[0] === 'destinations' && segments[1]) {
    const country = destinationCountriesWithTours(tours).find((c) => c.id === segments[1]);
    if (country) {
      const matching = tours.filter((t) => tourMatchesCountry(t, country.name, country.continent));
      return { heading: titleHeading, content: intro + tourList(matching) };
    }
  }
  if (path === '/tailor-made') return { heading: TAILOR_MADE_HEADLINE, content: tailorMadeBody(tours, input.posts) };
  return { heading: titleHeading, content: intro };
}

/** Journal articles about private and custom travel, linked from /tailor-made. */
const TAILOR_MADE_ARTICLES = ['private-tours-versus-group-tours', 'custom-travel-versus-packaged-tours'];

function tailorMadeBody(tours: Tour[], posts: Post[]): string {
  const seen = new Set<string>();
  const routes = tours
    .filter((t) => t.tour_type !== 'day')
    .sort((a, b) => Number(b.is_featured) - Number(a.is_featured))
    .filter((t) => {
      const key = t.countries?.[0] || t.title;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 6);
  const articles = TAILOR_MADE_ARTICLES.map((slug) => posts.find((p) => p.slug === slug)).filter(
    (p): p is Post => Boolean(p)
  );
  return (
    `<p>${esc(TAILOR_MADE_INTRO)}</p>` +
    '<p><a href="#plan">Request your free proposal</a> · ' +
    `<a href="https://wa.me/15055816707">WhatsApp</a> · <a href="tel:${CONTACT_PHONE.replace(/[^+\d]/g, '')}">${esc(CONTACT_PHONE)}</a> · ` +
    `<a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a></p>` +
    '<h2>How it works</h2><ol>' +
    TAILOR_MADE_STEPS.map((step) => `<li><strong>${esc(step.title)}.</strong> ${esc(step.text)}</li>`).join('') +
    '</ol>' +
    '<h2>Included in every private trip</h2><ul>' +
    TAILOR_MADE_INCLUDED.map((item) => `<li>${esc(item)}</li>`).join('') +
    '</ul>' +
    (routes.length
      ? '<h2>Make any tour private</h2><ul>' +
        routes
          .map(
            (t) =>
              `<li><a href="/tours/${esc(t.slug)}">${esc(t.title)}</a> (${t.days} days) · ` +
              `<a href="/tailor-made?tour=${esc(t.slug)}">Make it private</a></li>`
          )
          .join('') +
        '</ul><p><a href="/tours">See all multi-day tours</a></p>'
      : '') +
    (articles.length
      ? '<h2>Private or group travel?</h2><ul>' +
        articles.map((p) => `<li><a href="/blog/${esc(p.slug)}">${esc(p.title)}</a></li>`).join('') +
        '</ul>'
      : '') +
    '<h2 id="plan">Plan your private trip</h2>' +
    '<p>Tell us where and when you would like to travel, who is coming, your hotel style, pace and budget. ' +
    `The trip planner on this page needs JavaScript; you can also email <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a> ` +
    'or message us on <a href="https://wa.me/15055816707">WhatsApp</a>.</p>' +
    '<h2>Private and tailor-made tours: your questions</h2><dl>' +
    TAILOR_MADE_FAQS.map((f) => `<dt><strong>${esc(f.question)}</strong></dt><dd>${esc(f.answer)}</dd>`).join('') +
    '</dl>'
  );
}

function shellBody(heading: string, content: string): string {
  const address = `${POSTAL_ADDRESS.streetAddress}, ${POSTAL_ADDRESS.addressLocality}, ${POSTAL_ADDRESS.addressRegion} ${POSTAL_ADDRESS.postalCode}, USA`;
  return (
    '<div data-prerendered style="max-width:72rem;margin:0 auto;padding:1.5rem 1rem;font-family:system-ui,sans-serif;line-height:1.6">' +
    `<header><a href="/"><strong>${esc(SITE_NAME)}</strong></a> ${navList(MAIN_NAV, 'Main')}</header>` +
    `<main><h1>${esc(heading)}</h1>${content}</main>` +
    `<footer>${navList(LEGAL_NAV, 'Company and legal')}` +
    `<p>AGT Group LLC · ${esc(address)} · <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a> · <a href="tel:${CONTACT_PHONE.replace(/[^+\d]/g, '')}">${CONTACT_PHONE}</a></p>` +
    '</footer></div>'
  );
}

const ROOT_OPEN = '<div id="root">';
const PRERENDERED_ROOT_RE = /<div id="root"><div data-prerendered\b[\s\S]*?<\/footer><\/div><\/div>/;

function withBody(html: string, body: string): string {
  if (html.includes(`${ROOT_OPEN}</div>`)) {
    return html.replace(`${ROOT_OPEN}</div>`, `${ROOT_OPEN}${body}</div>`);
  }
  return html.replace(PRERENDERED_ROOT_RE, `${ROOT_OPEN}${body}</div>`);
}

/** Render full HTML (route <head> meta + semantic no-JS body) from a pre-resolved RouteMeta. */
export function renderPageWithMeta(
  template: string,
  path: string | null,
  meta: RouteMeta,
  input: StaticSiteInput
): string {
  if (path === null || meta.status === 404) {
    const body = shellBody(
      'Page not found',
      '<p>Sorry, this page could not be found. Browse our <a href="/tours">small group tours</a> and <a href="/day-tours">day tours</a> instead.</p>'
    );
    return withBody(injectRouteMeta(template, meta), body);
  }
  const { heading, content } = routeBody(path, meta, input);
  return withBody(injectRouteMeta(template, meta), shellBody(heading, content));
}

/** HTML for one route, or the 404 page when `path` is null. */
export function renderStaticPage(template: string, path: string | null, input: StaticSiteInput): string {
  if (path === null) {
    return renderPageWithMeta(template, null, notFoundMeta(), input);
  }
  const meta = resolveRouteMeta(path, { tours: input.tours, posts: input.posts }) ?? notFoundMeta();
  return renderPageWithMeta(template, path, meta, input);
}

// ---------------------------------------------------------------------------
// Redirects (.htaccess)
// ---------------------------------------------------------------------------

function regexEscape(path: string): string {
  return path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * mod_rewrite rules equivalent to resolveRedirect() for the static host.
 * Paths are matched case-insensitively, with or without a trailing slash.
 */
export function buildRedirectRules(input: StaticSiteInput): string {
  const tours = published(input);
  const exact = new Map<string, string>();
  for (const [from, to] of Object.entries(ROUTE_ALIASES)) exact.set(from, to);
  for (const [from, to] of Object.entries(LEGACY_PATH_REDIRECTS)) if (!exact.has(from)) exact.set(from, to);

  const postSlugs = new Set(input.posts.map((p) => p.slug.toLowerCase()));
  for (const slug of LEGACY_POST_SLUGS) {
    const from = `/${slug}`;
    if (STATIC_ROUTES[from] || exact.has(from)) continue;
    // Only send visitors to an article this deployment can show.
    exact.set(from, postSlugs.has(slug) ? `/blog/${slug}` : '/blog');
  }
  for (const slug of postSlugs) {
    const from = `/${slug}`;
    if (!STATIC_ROUTES[from] && !exact.has(from)) exact.set(from, `/blog/${slug}`);
  }

  const lines: string[] = [];
  for (const [from, to] of exact) {
    lines.push(`RewriteRule ^${regexEscape(from.slice(1))}/?$ ${to} [NC,R=301,L]`);
  }
  for (const t of tours) {
    lines.push(`RewriteRule ^trip/${regexEscape(t.slug)}/?$ /tours/${t.slug} [NC,R=301,L]`);
  }
  lines.push('RewriteRule ^trip/[^/]+/?$ /tours [NC,R=301,L]');
  for (const [prefix, to] of LEGACY_PREFIX_REDIRECTS) {
    lines.push(`RewriteRule ^${regexEscape(prefix.slice(1))} ${to} [NC,R=301,L]`);
  }
  return lines.map((l) => `  ${l}`).join('\n');
}
