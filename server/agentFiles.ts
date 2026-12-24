/**
 * Machine-readable files for search engines and AI agents: robots.txt (with
 * Content Signals), sitemap.xml (every URL carries <lastmod>), llms.txt, a
 * Markdown rendering of the homepage, and the Apache/LiteSpeed .htaccess the
 * static Hostinger deployment needs (SPA fallback + Markdown negotiation).
 *
 * Pure module: no Express, no DOM. Used by the Express server (server/seo.ts)
 * and by the Vite build (vite.config.ts), which writes the files into dist/
 * so the static deployment serves the same content.
 */
import type { Tour } from '../src/data/toursData.ts';
import { tourMatchesCountry } from '../src/data/toursData.ts';
import { STATIC_ROUTES, destinationCountriesWithTours } from '../src/seo/routeMeta.ts';
import {
  CONTACT_EMAIL,
  CONTACT_PHONE,
  POSTAL_ADDRESS,
  SITE_NAME,
  absoluteUrl,
} from '../src/seo/siteConfig.ts';
import { pageUpdatedDay, tourPageUpdatedDay } from '../src/seo/pageDates.ts';
import { NEWS_UPDATED_AT } from '../src/data/news.ts';
import { LANDING_PAGES, landingTours } from '../src/data/landingPages.ts';
import { formatCentsWithCode } from '../src/utils/currencyFormat.ts';
import { tourAtAGlance } from '../src/seo/tourAtAGlance.ts';

/** The fields of a journal post these builders read. */
export interface AgentPost {
  slug: string;
  title: string;
  excerpt?: string;
  metaDescription?: string;
  published_at?: string;
  updated_at?: string;
}

export interface AgentFileInput {
  tours: Tour[];
  posts: AgentPost[];
  /** Used as <lastmod> for pages with no dated source (defaults to now). */
  buildDate?: Date;
}

/** RFC 9727 API catalog: where agents find the site's public APIs. */
export const API_CATALOG_PATH = '/.well-known/api-catalog';
export const API_CATALOG_MEDIA_TYPE = 'application/linkset+json';
/** Content-Type with the RFC 9727 profile parameter (used where the server can send it). */
export const API_CATALOG_CONTENT_TYPE = `${API_CATALOG_MEDIA_TYPE}; profile="https://www.rfc-editor.org/info/rfc9727"`;

/**
 * Agent resources the homepage advertises in its RFC 8288 Link header: the
 * llms.txt guide, the Markdown alternate, the MCP server card, the API catalog
 * and the sitemap.
 */
const HOME_LINKS: { href: string; rel: string; type: string }[] = [
  { href: '/llms.txt', rel: 'describedby', type: 'text/plain' },
  { href: '/index.md', rel: 'alternate', type: 'text/markdown' },
  { href: '/.well-known/mcp/server-card.json', rel: 'describedby', type: 'application/json' },
  { href: API_CATALOG_PATH, rel: 'api-catalog', type: API_CATALOG_MEDIA_TYPE },
  { href: '/sitemap.xml', rel: 'sitemap', type: 'application/xml' },
];

/** The homepage Link header, with media types (sent by the Node server). */
export const HOME_LINK_HEADER = HOME_LINKS.map(
  (l) => `<${l.href}>; rel="${l.rel}"; type="${l.type}"`
).join(', ');

/**
 * The same links with no quote characters, for .htaccess. The LiteSpeed server
 * the static site runs on passes backslash-escaped quotes through literally,
 * which leaves the header unparseable; rel values are valid unquoted tokens,
 * while type values (which contain "/") cannot be, so they are left out.
 */
export const HOME_LINK_HEADER_UNQUOTED = HOME_LINKS.map((l) => `<${l.href}>; rel=${l.rel}`).join(', ');

/**
 * RFC 9727 API catalog (application/linkset+json, RFC 9264). The site's one
 * public API is the read-only MCP endpoint: its machine-readable description
 * is the MCP server card, and llms.txt documents how agents should use the site.
 * (/api/* routes are private to the admin and checkout and are not listed.)
 */
export function buildApiCatalog(): { linkset: Record<string, unknown>[] } {
  const mcpUrl = absoluteUrl('/mcp');
  return {
    linkset: [
      {
        anchor: absoluteUrl(API_CATALOG_PATH),
        item: [{ href: mcpUrl, title: 'Atlas Global Tours MCP server (read-only tour search and availability)' }],
      },
      {
        anchor: mcpUrl,
        'service-desc': [{ href: absoluteUrl('/.well-known/mcp/server-card.json'), type: 'application/json' }],
        'service-doc': [{ href: absoluteUrl('/llms.txt'), type: 'text/plain' }],
      },
    ],
  };
}

/** How content may be used (https://contentsignals.org). */
export const CONTENT_SIGNAL = 'search=yes, ai-input=yes, ai-train=no';

export const SITE_SUMMARY =
  'Atlas Global Tours is a US-based boutique tour operator (founded 2012, ASTA member) running small-group ' +
  'multi-day journeys and day tours of up to 10 guests across Europe, Asia, Africa and the Middle East, ' +
  'led exclusively by licensed local guides.';

function isoDate(value?: string | null): string | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
}

function latest(dates: Array<string | null | undefined>, fallback: string): string {
  const valid = dates.map((d) => isoDate(d)).filter((d): d is string => !!d).sort();
  return valid.length ? valid[valid.length - 1] : fallback;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Plain one-line text for Markdown: strips HTML and Markdown-breaking brackets. */
function plain(raw: string | undefined, max = 220): string {
  let text = (raw || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/[\[\]]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (text.length > max) text = `${text.slice(0, max - 1).replace(/\s+\S*$/, '')}…`;
  return text;
}

function formatPrice(tour: Tour): string | null {
  if (!tour.price_cents) return null;
  return `from ${formatCentsWithCode(tour.price_cents, tour.currency)}`;
}

function tourFacts(tour: Tour): string {
  const facts: string[] = [];
  if (tour.tour_type === 'day') {
    if (tour.duration_hours) facts.push(`${tour.duration_hours} hours`);
  } else if (tour.days) {
    facts.push(`${tour.days} days`);
  }
  if (tour.countries?.length) facts.push(tour.countries.join(', '));
  const price = formatPrice(tour);
  if (price) facts.push(price);
  return facts.join(' · ');
}

function publishedTours(tours: Tour[]): Tour[] {
  return tours.filter((t) => t.is_published !== false);
}

function tourLine(tour: Tour): string {
  const facts = tourFacts(tour);
  const summary = tourAtAGlance(tour.slug) || plain(tour.summary, 180);
  const detail = [facts, summary].filter(Boolean).join('. ');
  return `- [${plain(tour.title, 120)}](${absoluteUrl(`/tours/${tour.slug}`)})${detail ? `: ${detail}` : ''}`;
}

// ---------------------------------------------------------------------------
// robots.txt
// ---------------------------------------------------------------------------

export function buildRobotsTxt(): string {
  return [
    `# ${SITE_NAME}`,
    '# Content Signals (https://contentsignals.org): search indexing and AI answers',
    '# that link back are welcome; use of this content for AI model training is not.',
    'User-agent: *',
    `Content-Signal: ${CONTENT_SIGNAL}`,
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /operations',
    'Disallow: /account',
    'Disallow: /api/',
    '',
    `Sitemap: ${absoluteUrl('/sitemap.xml')}`,
    '',
  ].join('\n');
}

// ---------------------------------------------------------------------------
// sitemap.xml
// ---------------------------------------------------------------------------

export function buildSitemapXml({ tours, posts, buildDate = new Date() }: AgentFileInput): string {
  const today = buildDate.toISOString().slice(0, 10);
  const live = publishedTours(tours);
  // Tours, destinations and site pages: the date their content last changed
  // (src/data/pageDates.json), or a newer admin edit of the tours they show.
  const tourEdit = (t: Tour) => t.updated_at;
  const postDate = (p: AgentPost) => p.updated_at || p.published_at;

  const entries: Array<{ loc: string; lastmod: string }> = [];
  for (const [path, route] of Object.entries(STATIC_ROUTES)) {
    if (route.sitemap && !route.noindex) {
      const newer =
        path === '/news' ? [NEWS_UPDATED_AT] : path === '/blog' || path === '/pdf' ? posts.map(postDate) : path === '/' || path === '/sitemap' ? [...live.map(tourEdit), ...posts.map(postDate)] : [];
      entries.push({ loc: absoluteUrl(path), lastmod: pageUpdatedDay(path, newer) ?? today });
    }
  }
  for (const country of destinationCountriesWithTours(live)) {
    const path = `/destinations/${country.id}`;
    const matching = live.filter((t) => tourMatchesCountry(t, country.name, country.continent));
    entries.push({ loc: absoluteUrl(path), lastmod: pageUpdatedDay(path, matching.map(tourEdit)) ?? today });
  }
  for (const page of LANDING_PAGES) {
    const path = `/${page.slug}`;
    entries.push({ loc: absoluteUrl(path), lastmod: pageUpdatedDay(path, landingTours(page, live).map(tourEdit)) ?? today });
  }
  for (const tour of live) {
    entries.push({ loc: absoluteUrl(`/tours/${tour.slug}`), lastmod: tourPageUpdatedDay(tour) ?? today });
  }
  for (const post of posts) {
    entries.push({ loc: absoluteUrl(`/blog/${post.slug}`), lastmod: latest([postDate(post)], today) });
  }

  const seen = new Set<string>();
  const body = entries
    .filter((e) => (seen.has(e.loc) ? false : (seen.add(e.loc), true)))
    .map((e) => `  <url>\n    <loc>${escapeXml(e.loc)}</loc>\n    <lastmod>${e.lastmod}</lastmod>\n  </url>`)
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}

// ---------------------------------------------------------------------------
// llms.txt (https://llmstxt.org)
// ---------------------------------------------------------------------------

function pageLink(path: string, label?: string): string {
  const route = STATIC_ROUTES[path];
  const name = label || plain(route?.title.split('|')[0], 80) || path;
  return `- [${name}](${absoluteUrl(path)})${route ? `: ${plain(route.description, 200)}` : ''}`;
}

export function buildLlmsTxt({ tours, posts }: AgentFileInput): string {
  const live = publishedTours(tours);
  const multiDay = live.filter((t) => t.tour_type !== 'day');
  const dayTours = live.filter((t) => t.tour_type === 'day');
  const destinations = destinationCountriesWithTours(live);
  const recentPosts = [...posts]
    .sort((a, b) => (b.published_at || '').localeCompare(a.published_at || ''))
    .slice(0, 20);

  const lines: string[] = [
    `# ${SITE_NAME}`,
    '',
    `> ${SITE_SUMMARY}`,
    '',
    `Bookings: ${CONTACT_EMAIL} · ${CONTACT_PHONE} · ${POSTAL_ADDRESS.streetAddress}, ` +
      `${POSTAL_ADDRESS.addressLocality}, ${POSTAL_ADDRESS.addressRegion} ${POSTAL_ADDRESS.postalCode}, USA. ` +
      'Prices are per person in each tour\'s listed currency; the tour pages list departures, inclusions and day-by-day itineraries. ' +
      `Every page has a Markdown version: request it with \`Accept: text/markdown\`, or add \`.md\` to the path ` +
      `(${absoluteUrl('/index.md')} for the homepage, ${absoluteUrl('/tours.md')}, ${absoluteUrl('/tours/<slug>.md')}, ` +
      `${absoluteUrl('/blog/<slug>.md')}). Tour search and live availability are also available over MCP at ${absoluteUrl('/mcp')}.`,
    '',
    '## Key pages',
    '',
    pageLink('/', 'Homepage'),
    pageLink('/tours', 'Multi-day small group tours'),
    pageLink('/day-tours', 'Day tours'),
    pageLink('/destinations', 'Destinations by country'),
    pageLink('/about', 'About Atlas Global Tours'),
    pageLink('/contact', 'Contact and custom trip inquiry'),
    pageLink('/advisor', 'Travel advisor portal'),
    pageLink('/blog', 'Travel journal'),
    pageLink('/pdf', 'Travel guides in PDF'),
    pageLink('/booking-resources', 'Booking resources: payments, cancellations, visas, travel alerts and FAQs'),
    '',
  ];

  if (destinations.length) {
    lines.push('## Destinations', '');
    for (const c of destinations) {
      lines.push(`- [${plain(c.name, 60)}](${absoluteUrl(`/destinations/${c.id}`)}): ${plain(c.subtitle || c.description, 160)}`);
    }
    lines.push('');
  }
  lines.push(
    '## Tour guides',
    '',
    ...LANDING_PAGES.map((p) => `- [${plain(p.heading, 80)}](${absoluteUrl(`/${p.slug}`)}): ${plain(p.description, 160)}`),
    ''
  );
  if (multiDay.length) {
    lines.push('## Multi-day tours', '', ...multiDay.map(tourLine), '');
  }
  if (dayTours.length) {
    lines.push('## Day tours', '', ...dayTours.map(tourLine), '');
  }
  lines.push(
    '## Policies',
    '',
    pageLink('/terms', 'Booking terms and conditions'),
    pageLink('/privacy', 'Privacy and cookie policy'),
    pageLink('/sustainable-tourism', 'Sustainable tourism policy'),
    pageLink('/responsible-travel', 'Responsible travel charter'),
    ''
  );
  lines.push('## Optional', '');
  for (const post of recentPosts) {
    const blurb = plain(post.metaDescription || post.excerpt, 160);
    lines.push(`- [${plain(post.title, 120)}](${absoluteUrl(`/blog/${post.slug}`)})${blurb ? `: ${blurb}` : ''}`);
  }
  lines.push(`- [Full sitemap](${absoluteUrl('/sitemap.xml')}): every indexable URL with its last-modified date`, '');

  return lines.join('\n');
}

// ---------------------------------------------------------------------------
// Homepage as Markdown (served for Accept: text/markdown)
// ---------------------------------------------------------------------------

export function buildHomeMarkdown({ tours }: AgentFileInput): string {
  const live = publishedTours(tours);
  const featured = live.filter((t) => t.is_featured);
  const highlight = (featured.length ? featured : live).filter((t) => t.tour_type !== 'day').slice(0, 12);
  const dayTours = live.filter((t) => t.tour_type === 'day').slice(0, 12);
  const destinations = destinationCountriesWithTours(live);

  const lines: string[] = [
    '---',
    `title: "${STATIC_ROUTES['/'].title}"`,
    `description: "${STATIC_ROUTES['/'].description}"`,
    `url: ${absoluteUrl('/')}`,
    '---',
    '',
    '# Small group immersive tours run by locals',
    '',
    SITE_SUMMARY,
    '',
    '## Why travel with Atlas Global Tours',
    '',
    '- Small groups of up to 10 guests.',
    '- Every tour is led by a licensed local guide.',
    '- Direct operator since 2012 and a member of the American Society of Travel Advisors (ASTA).',
    '- Flexible payment: deposits and installment plans are available at checkout.',
    '',
  ];
  if (highlight.length) {
    lines.push('## Featured multi-day tours', '', ...highlight.map(tourLine), '');
    lines.push(`[See all multi-day tours](${absoluteUrl('/tours')})`, '');
  }
  if (dayTours.length) {
    lines.push('## Day tours', '', ...dayTours.map(tourLine), '');
    lines.push(`[See all day tours](${absoluteUrl('/day-tours')})`, '');
  }
  if (destinations.length) {
    lines.push(
      '## Destinations',
      '',
      destinations.map((c) => `[${plain(c.name, 60)}](${absoluteUrl(`/destinations/${c.id}`)})`).join(' · '),
      ''
    );
  }
  lines.push(
    '## Contact',
    '',
    `- Email: ${CONTACT_EMAIL}`,
    `- Phone: ${CONTACT_PHONE}`,
    `- Address: ${POSTAL_ADDRESS.streetAddress}, ${POSTAL_ADDRESS.addressLocality}, ` +
      `${POSTAL_ADDRESS.addressRegion} ${POSTAL_ADDRESS.postalCode}, USA`,
    `- [Contact page](${absoluteUrl('/contact')})`,
    '',
    `More for agents: [llms.txt](${absoluteUrl('/llms.txt')}) · [sitemap.xml](${absoluteUrl('/sitemap.xml')})`,
    ''
  );
  return lines.join('\n');
}

// ---------------------------------------------------------------------------
// .htaccess for the static Hostinger (LiteSpeed/Apache) deployment
// ---------------------------------------------------------------------------

/**
 * Apache/LiteSpeed config for the static deployment. Known routes are served
 * from their prerendered HTML files (server/staticSite.ts), everything else
 * gets 404.html with a real 404 status, and `redirectRules` (legacy WordPress
 * URLs and aliases) are 301s.
 */
export function buildHtaccess(redirectRules = ''): string {
  return `# Generated by vite build (server/agentFiles.ts). Do not edit dist/.htaccess by hand.
Options -Indexes
DirectoryIndex index.html
DirectorySlash Off
ErrorDocument 404 /404.html

AddType text/markdown .md
AddType text/plain .txt
AddType application/json .json
AddType text/csv .csv
AddCharset utf-8 .md .txt .xml .json .html .csv

# RFC 9727 API catalog: an extensionless file served as a linkset.
<Files "api-catalog">
  ForceType ${API_CATALOG_MEDIA_TYPE}
</Files>

<IfModule mod_headers.c>
  # The homepage has an HTML and a Markdown representation, and advertises
  # its agent resources with an RFC 8288 Link header.
  <FilesMatch "^(index\\.html|index\\.md)$">
    Header append Vary Accept
    Header set Link "${HOME_LINK_HEADER_UNQUOTED}"
  </FilesMatch>
  <Files "llms.txt">
    Header set Cache-Control "public, max-age=3600"
  </Files>
  <Files "api-catalog">
    Header set Access-Control-Allow-Origin "*"
    Header set Cache-Control "public, max-age=3600"
  </Files>
  <FilesMatch "^(ard|ai-catalog)\\.json$">
    Header set Access-Control-Allow-Origin "*"
    Header set Cache-Control "public, max-age=3600"
  </FilesMatch>
  <Files "server-card.json">
    Header set Access-Control-Allow-Origin "*"
    Header set Cache-Control "public, max-age=3600"
  </Files>
  # Prerendered pages change with every deploy, and each one also has a
  # Markdown representation chosen by the Accept header.
  <FilesMatch "\\.(html|md)$">
    Header set Cache-Control "no-cache"
    Header merge Vary Accept
  </FilesMatch>
</IfModule>

<IfModule mod_rewrite.c>
  RewriteEngine On

  # One canonical host: www → bare domain (matches SITE_ORIGIN and the canonical tags).
  RewriteCond %{HTTP_HOST} ^www\\.atlasglobaltours\\.com$ [NC]
  RewriteRule ^ https://atlasglobaltours.com%{REQUEST_URI} [R=301,L]

  # MCP endpoint (POST JSON-RPC), answered by mcp.php from mcp-data.json.
  RewriteRule ^mcp/?$ /mcp.php [L]
  RewriteRule ^mcp-data\\.json$ - [R=404,L]

  # Form notifications (contact, inquiries, newsletter, bookings), answered by notify.php,
  # which emails them through Hostinger SMTP. The forms post to the same paths
  # as on the Express server.
  RewriteRule ^api/inquiries/notify/?$ /notify.php?type=inquiry [L]
  RewriteRule ^api/newsletter/subscribe/?$ /notify.php?type=newsletter [L]
  RewriteRule ^api/bookings/notify/?$ /notify.php?type=booking [L]
  RewriteRule ^notify\\.php$ - [L]

  # Card payments (Stripe) and promo codes, answered by payments.php. The other
  # two files are only read by these scripts.
  RewriteRule ^api/stripe/config/?$ /payments.php?action=config [L]
  RewriteRule ^api/stripe/create-payment-intent/?$ /payments.php?action=create [L]
  RewriteRule ^api/stripe/finalize-payment/?$ /payments.php?action=finalize [L]
  RewriteRule ^api/stripe/webhook/?$ /payments.php?action=webhook [L]
  RewriteRule ^api/promo-codes/validate/?$ /payments.php?action=promo [L]
  RewriteRule ^api/stripe/change-plan/?$ /payments.php?action=plan [L]
  RewriteRule ^payments\\.php$ - [L]
  RewriteRule ^(atlas-lib|payment-data|booking-store|mailbox|reminders|conversions)\\.php$ - [R=404,L]

  # Booking records shared by travellers and staff, answered by bookings.php.
  RewriteRule ^api/db/bookings/?$ /bookings.php [L]
  RewriteRule ^api/db/bookings/([A-Za-z0-9-]+)/?$ /bookings.php?path=$1 [L]
  RewriteRule ^api/db/(trips|desk|message|mail|accounts|files|reminders)/?$ /bookings.php?path=$1 [L]
  RewriteRule ^bookings\\.php$ - [L]

  # What the team changed in the admin panel (tours, homepage texts, reviews),
  # read by every visitor, answered by site.php.
  RewriteRule ^api/db/bootstrap/?$ /site.php [L]
  RewriteRule ^api/db/(site|review|helpful)/?$ /site.php?path=$1 [L]
  RewriteRule ^site\\.php$ - [L]

  # Markdown for agents: "Accept: text/markdown" on the homepage gets /index.md.
  RewriteCond %{HTTP_ACCEPT} text/markdown [NC]
  RewriteRule ^(index\\.html)?$ /index.md [L]

  # Every other page: "Accept: text/markdown" gets <page>.md when the build wrote one
  # (/tours → tours.md, /tours/<slug> → tours/<slug>.md).
  RewriteCond %{HTTP_ACCEPT} text/markdown [NC]
  RewriteCond %{DOCUMENT_ROOT}/$1.md -f
  RewriteRule ^(.+?)/?$ /$1.md [L]

  # Clean URLs only: /tours.html → /tours, /index.html → /.
  RewriteCond %{THE_REQUEST} \\s/+index\\.html[\\s?]
  RewriteRule ^ / [R=301,L]
  RewriteCond %{THE_REQUEST} \\s/+([^?\\s]+)\\.html[\\s?]
  RewriteCond %1 !^404$
  RewriteRule ^ /%1 [R=301,L]

  # Legacy WordPress URLs and alternate spellings. Before the trailing-slash rule,
  # so an old URL such as /trip/<slug>/ reaches its new page in one redirect.
${redirectRules}

  # Trailing slash → canonical path without it.
  RewriteRule ^(.+)/$ /$1 [R=301,L]

  # The homepage.
  RewriteRule ^$ /index.html [L]

  # Real files are served as-is.
  RewriteCond %{REQUEST_FILENAME} -f
  RewriteRule ^ - [L]

  # Prerendered routes: /tours → tours.html, /tours/<slug> → tours/<slug>.html.
  RewriteCond %{REQUEST_FILENAME}.html -f
  RewriteRule ^(.+)$ /$1.html [L]

  # Anything else does not exist.
  RewriteRule ^ - [R=404,L]
</IfModule>
`;
}
