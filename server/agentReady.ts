/**
 * Agent-readiness outputs shared by the Express server (server.ts) and the
 * static build (scripts/build-agent-files.ts):
 *
 *  - llms.txt (https://llmstxt.org)
 *  - Markdown versions of key pages, served for `Accept: text/markdown`
 *  - the MCP Server Card (SEP-1649) at /.well-known/mcp/server-card.json
 *  - a small read-only MCP server (Streamable HTTP, stateless JSON) at /mcp
 *
 * Pure module: no Express or filesystem access, so the build script can
 * import it without starting the server.
 */
import { TOURS_DATA, tourMatchesCountry } from '../src/data/toursData.ts';
import type { Tour } from '../src/data/toursData.ts';
import { STATIC_ROUTES, destinationCountriesWithTours, normalizePath } from '../src/seo/routeMeta.ts';
import {
  CONTACT_EMAIL,
  CONTACT_PHONE,
  POSTAL_ADDRESS,
  SITE_NAME,
  SITE_ORIGIN,
  absoluteUrl,
} from '../src/seo/siteConfig.ts';

export interface AgentPost {
  slug: string;
  title: string;
  excerpt?: string;
  published_at?: string;
  updated_at?: string;
}

export interface AgentContext {
  tours: Tour[];
  posts: AgentPost[];
}

export const MCP_SERVER_VERSION = '1.0.0';
export const MCP_PROTOCOL_VERSION = '2025-06-18';
export const MCP_PATH = '/mcp';
export const MCP_SERVER_CARD_PATH = '/.well-known/mcp/server-card.json';

const SITE_SUMMARY =
  'Atlas Global Tours is a direct boutique tour operator (AGT Group LLC, founded 2012, ASTA member) running ' +
  'small-group multi-day tours and guided day tours, capped at 10 guests and led exclusively by licensed local ' +
  'guides, across Türkiye, the Balkans, the Caucasus, the Middle East, North and East Africa, and Asia.';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

export function publishedTours(tours: Tour[] = TOURS_DATA): Tour[] {
  return tours.filter((t) => t.is_published !== false);
}

function isDayTour(t: Tour): boolean {
  return t.tour_type === 'day' || t.days <= 1;
}

/** HTML → plain text, keeping paragraph breaks. */
export function htmlToText(raw: string): string {
  return (raw || '')
    .replace(/<\s*br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6])\s*>/gi, '\n')
    .replace(/<li[^>]*>/gi, '- ')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&[a-z0-9#]+;/gi, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Escape characters that would break a markdown link label. */
function mdLabel(text: string): string {
  return text.replace(/([[\]])/g, '\\$1');
}

function oneLine(text: string, max = 220): string {
  const t = htmlToText(text).replace(/\s+/g, ' ');
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  const sp = cut.lastIndexOf(' ');
  return `${(sp > max * 0.6 ? cut.slice(0, sp) : cut).replace(/[,.;:\s]+$/, '')}…`;
}

export function formatPrice(cents: number, currency: string): string {
  const amount = Math.round((cents || 0) / 100);
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: currency || 'USD', maximumFractionDigits: 0 }).format(amount);
  } catch {
    return `${amount} ${currency}`;
  }
}

function durationLabel(t: Tour): string {
  if (isDayTour(t)) return t.duration_hours ? `${t.duration_hours}-hour day tour` : 'Day tour';
  return `${t.days} days / ${t.nights} nights`;
}

function upcomingDepartures(t: Tour, limit: number) {
  const today = new Date().toISOString().slice(0, 10);
  return (t.departuresList || [])
    .filter((d) => d.start_date && d.start_date >= today && d.status !== 'cancelled')
    .sort((a, b) => a.start_date.localeCompare(b.start_date))
    .slice(0, limit);
}

function tourUrl(t: Tour): string {
  return absoluteUrl(`/tours/${t.slug}`);
}

function tourListLine(t: Tour): string {
  return `- [${mdLabel(t.title)}](${tourUrl(t)}): ${durationLabel(t)}, from ${formatPrice(t.price_cents, t.currency)}, ${t.countries.join(', ')}. ${oneLine(t.summary || t.description, 160)}`;
}

/** Latest ISO date (YYYY-MM-DD) among the given values, or null. */
export function latestDate(values: Array<string | null | undefined>): string | null {
  let best: number | null = null;
  for (const v of values) {
    if (!v) continue;
    const ms = new Date(v).getTime();
    if (!Number.isNaN(ms) && (best === null || ms > best)) best = ms;
  }
  return best === null ? null : new Date(best).toISOString().slice(0, 10);
}

// ---------------------------------------------------------------------------
// llms.txt
// ---------------------------------------------------------------------------

export function buildLlmsTxt(ctx: AgentContext): string {
  const tours = publishedTours(ctx.tours);
  const multi = tours.filter((t) => !isDayTour(t));
  const day = tours.filter(isDayTour);
  const countries = destinationCountriesWithTours(tours);

  const lines: string[] = [
    `# ${SITE_NAME}`,
    '',
    `> ${SITE_SUMMARY}`,
    '',
    'Every page also has a Markdown version: request it with the `Accept: text/markdown` header. ' +
      `Tours can be searched programmatically through our read-only MCP server (${absoluteUrl(MCP_PATH)}; ` +
      `server card at ${absoluteUrl(MCP_SERVER_CARD_PATH)}). Bookings: ${CONTACT_EMAIL}, ${CONTACT_PHONE}.`,
    '',
    '## Key pages',
    '',
    `- [Home](${absoluteUrl('/')}): Overview of ${SITE_NAME}, featured tours and destinations`,
    `- [Multi-day tours](${absoluteUrl('/tours')}): All small-group multi-day tours with prices and departures`,
    `- [Day tours](${absoluteUrl('/day-tours')}): Guided day tours and city walks`,
    `- [About us](${absoluteUrl('/about')}): Company history, licensed local guides, group size policy`,
    `- [Contact](${absoluteUrl('/contact')}): Reservations phone, email and office address`,
    `- [Travel journal](${absoluteUrl('/blog')}): Destination guides and planning articles`,
    `- [Travel advisors](${absoluteUrl('/advisor')}): Program for travel agents and advisors`,
    '',
    '## Destinations',
    '',
    ...countries.map((c) => `- [${mdLabel(c.name)}](${absoluteUrl(`/destinations/${c.id}`)}): ${oneLine(c.subtitle || c.description, 160)}`),
    '',
    '## Multi-day tours',
    '',
    ...multi.map(tourListLine),
    '',
    '## Day tours',
    '',
    ...day.map(tourListLine),
  ];

  if (ctx.posts.length) {
    lines.push('', '## Travel journal', '');
    for (const p of ctx.posts) {
      const desc = p.excerpt ? `: ${oneLine(p.excerpt, 160)}` : '';
      lines.push(`- [${mdLabel(p.title)}](${absoluteUrl(`/blog/${p.slug}`)})${desc}`);
    }
  }

  lines.push(
    '',
    '## Policies',
    '',
    `- [Terms and conditions](${absoluteUrl('/terms')}): Booking, payment, cancellation and refund terms`,
    `- [Privacy policy](${absoluteUrl('/privacy')}): How personal data is handled`,
    `- [Responsible travel](${absoluteUrl('/responsible-travel')}): Sustainability and community commitments`,
    '',
    '## Optional',
    '',
    `- [Sitemap](${absoluteUrl('/sitemap.xml')}): Every public URL with last-modified dates`,
    `- [HTML sitemap](${absoluteUrl('/sitemap')}): Human-readable index of the site`,
    ''
  );
  return lines.join('\n');
}

// ---------------------------------------------------------------------------
// Markdown page representations
// ---------------------------------------------------------------------------

function frontMatter(title: string, url: string, description: string): string {
  const q = (s: string) => JSON.stringify(s);
  return ['---', `title: ${q(title)}`, `url: ${q(url)}`, `description: ${q(description)}`, '---', ''].join('\n');
}

function contactBlock(): string {
  const a = POSTAL_ADDRESS;
  return [
    '## Contact and booking',
    '',
    `- Email: ${CONTACT_EMAIL}`,
    `- Phone: ${CONTACT_PHONE}`,
    `- Office: ${a.streetAddress}, ${a.addressLocality}, ${a.addressRegion} ${a.postalCode}, ${a.addressCountry}`,
    `- Book online: open any tour page and choose a departure, or email us.`,
    '',
  ].join('\n');
}

export function buildHomeMarkdown(ctx: AgentContext): string {
  const tours = publishedTours(ctx.tours);
  const featured = tours.filter((t) => t.is_featured);
  const shown = (featured.length ? featured : tours).slice(0, 12);
  const countries = destinationCountriesWithTours(tours);
  const home = STATIC_ROUTES['/'];

  return [
    frontMatter(home.title, absoluteUrl('/'), home.description),
    `# ${SITE_NAME}: Small group tours run by licensed local guides`,
    '',
    SITE_SUMMARY,
    '',
    '## Why travel with us',
    '',
    '- Small groups of up to 10 guests.',
    '- Every tour is led by a licensed local guide, not a tour leader flown in.',
    '- We are the operator, not a reseller: you book directly with the company running the tour.',
    '- Operating since 2012; member of the American Society of Travel Advisors (ASTA).',
    '',
    '## Destinations',
    '',
    ...countries.map((c) => `- [${mdLabel(c.name)}](${absoluteUrl(`/destinations/${c.id}`)}): ${oneLine(c.subtitle, 140)}`),
    '',
    featured.length ? '## Featured tours' : '## Tours',
    '',
    ...shown.map(tourListLine),
    '',
    `See all [multi-day tours](${absoluteUrl('/tours')}) and [day tours](${absoluteUrl('/day-tours')}).`,
    '',
    contactBlock(),
  ].join('\n');
}

export function buildTourListMarkdown(ctx: AgentContext, kind: 'multi_day' | 'day'): string {
  const path = kind === 'day' ? '/day-tours' : '/tours';
  const route = STATIC_ROUTES[path];
  const tours = publishedTours(ctx.tours).filter((t) => (kind === 'day' ? isDayTour(t) : !isDayTour(t)));
  return [
    frontMatter(route.title, absoluteUrl(path), route.description),
    `# ${kind === 'day' ? 'Day tours' : 'Multi-day small group tours'}`,
    '',
    route.description,
    '',
    `${tours.length} tours. Prices are per person from the lowest-priced departure.`,
    '',
    ...tours.map(tourListLine),
    '',
    contactBlock(),
  ].join('\n');
}

export function buildTourMarkdown(t: Tour): string {
  const url = tourUrl(t);
  const summary = htmlToText(t.summary || '');
  const facts: string[] = [
    `- Duration: ${durationLabel(t)}`,
    `- Price: from ${formatPrice(t.price_cents, t.currency)} per person`,
    `- Group size: ${t.min_pax}–${t.max_pax} guests`,
    `- Countries: ${t.countries.join(', ')}`,
  ];
  if (t.region) facts.push(`- Region: ${t.region}`);
  if (t.difficulty) facts.push(`- Difficulty: ${t.difficulty}`);
  if (t.activity_level) facts.push(`- Activity level: ${t.activity_level}`);
  if (t.best_time) facts.push(`- Best time to go: ${t.best_time}`);
  if (t.meeting_point) facts.push(`- Meeting point: ${t.meeting_point}`);
  if (t.departure_days) facts.push(`- Departs: ${t.departure_days}`);
  if (t.code) facts.push(`- Tour code: ${t.code}`);

  const out: string[] = [
    frontMatter(`${t.title} | ${SITE_NAME}`, url, oneLine(t.summary || t.description, 158)),
    `# ${t.title}`,
    '',
    ...(summary ? [summary, ''] : []),
    '## Key facts',
    '',
    ...facts,
    '',
  ];

  const description = htmlToText(t.description || '');
  if (description && description !== summary) out.push('## Overview', '', description, '');

  const days = [...(t.daysList || [])].sort((a, b) => a.day_number - b.day_number);
  if (days.length) {
    out.push(isDayTour(t) ? '## What you will see' : '## Itinerary', '');
    for (const d of days) {
      const heading = isDayTour(t) ? d.title : `Day ${d.day_number}: ${d.title}`;
      out.push(`### ${htmlToText(heading)}`, '');
      const body = htmlToText(d.body || '');
      if (body) out.push(body, '');
    }
  }
  if (t.includes?.length) out.push('## Included', '', ...t.includes.map((i) => `- ${htmlToText(i)}`), '');
  if (t.excludes?.length) out.push('## Not included', '', ...t.excludes.map((i) => `- ${htmlToText(i)}`), '');

  const deps = upcomingDepartures(t, 8);
  if (deps.length) {
    out.push('## Upcoming departures', '', '| Start | End | Price per person | Status |', '| --- | --- | --- | --- |');
    for (const d of deps) {
      out.push(`| ${d.start_date} | ${d.end_date || d.start_date} | ${formatPrice(d.price_cents || t.price_cents, t.currency)} | ${d.status || 'open'} |`);
    }
    out.push('');
  }
  out.push(`Book this tour: ${absoluteUrl(`/tours/${t.slug}/book`)}`, '', contactBlock());
  return out.join('\n');
}

/**
 * Markdown for a site path, or null when the path has no Markdown version
 * (the caller then serves HTML as usual).
 */
export function markdownForPath(rawPath: string, ctx: AgentContext): string | null {
  const path = normalizePath(rawPath);
  if (path === '/' || path === '/index.md') return buildHomeMarkdown(ctx);
  if (path === '/tours') return buildTourListMarkdown(ctx, 'multi_day');
  if (path === '/day-tours') return buildTourListMarkdown(ctx, 'day');
  const m = path.match(/^\/tours\/([^/]+)$/);
  if (m) {
    const tour = publishedTours(ctx.tours).find((t) => t.slug === m[1]);
    return tour ? buildTourMarkdown(tour) : null;
  }
  return null;
}

/** Every path that has a Markdown version (for the static build). */
export function markdownPaths(ctx: AgentContext): string[] {
  return ['/', '/tours', '/day-tours', ...publishedTours(ctx.tours).map((t) => `/tours/${t.slug}`)];
}

// ---------------------------------------------------------------------------
// MCP: server card (SEP-1649) and a minimal read-only server
// ---------------------------------------------------------------------------

const MCP_TOOLS = [
  {
    name: 'search_tours',
    title: 'Search tours',
    description:
      'Search Atlas Global Tours small-group tours by keyword, country, tour type and maximum price. Returns slug, title, duration, starting price and URL for each match.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Free-text keywords matched against title, summary, places and themes.' },
        country: { type: 'string', description: 'Country name, e.g. "Türkiye", "Jordan", "Georgia".' },
        tour_type: { type: 'string', enum: ['multi_day', 'day'], description: 'Multi-day tours or day tours.' },
        max_price: { type: 'number', description: 'Maximum starting price per person in the tour currency.' },
        limit: { type: 'integer', minimum: 1, maximum: 50, default: 10 },
      },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'get_tour',
    title: 'Get tour details',
    description:
      'Full details of one tour by slug, as Markdown: key facts, itinerary, inclusions, exclusions and upcoming departures with prices.',
    inputSchema: {
      type: 'object',
      properties: { slug: { type: 'string', description: 'Tour slug from search_tours, e.g. "istanbul-topkapi-palace-and-harem-guided-tour".' } },
      required: ['slug'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'list_destinations',
    title: 'List destinations',
    description: 'Countries Atlas Global Tours operates in, with the number of tours available in each.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
];

export function buildMcpServerCard(): object {
  return {
    $schema: 'https://static.modelcontextprotocol.io/schemas/mcp-server-card/v1.json',
    version: '1.0',
    protocolVersion: MCP_PROTOCOL_VERSION,
    name: 'com.atlasglobaltours/tours',
    title: `${SITE_NAME} tour catalog`,
    description:
      'Read-only access to the Atlas Global Tours catalog: search small-group multi-day and day tours, read itineraries, prices and upcoming departures.',
    serverInfo: {
      name: 'atlas-global-tours',
      title: `${SITE_NAME} tour catalog`,
      version: MCP_SERVER_VERSION,
    },
    websiteUrl: `${SITE_ORIGIN}/`,
    documentationUrl: absoluteUrl('/llms.txt'),
    iconUrl: absoluteUrl('/atlas-logo.png'),
    endpoint: absoluteUrl(MCP_PATH),
    transport: { type: 'streamable-http', url: absoluteUrl(MCP_PATH) },
    remotes: [{ type: 'streamable-http', url: absoluteUrl(MCP_PATH) }],
    authentication: { required: false, schemes: [] },
    capabilities: {
      tools: { listChanged: false },
    },
    tools: MCP_TOOLS.map(({ name, title, description }) => ({ name, title, description })),
    contact: { email: CONTACT_EMAIL },
  };
}

type JsonRpcId = string | number | null;
interface JsonRpcRequest {
  jsonrpc?: string;
  id?: JsonRpcId;
  method?: string;
  params?: any;
}

function rpcResult(id: JsonRpcId, result: unknown) {
  return { jsonrpc: '2.0', id, result };
}
function rpcError(id: JsonRpcId, code: number, message: string) {
  return { jsonrpc: '2.0', id, error: { code, message } };
}
function textContent(text: string, isError = false) {
  return { content: [{ type: 'text', text }], ...(isError ? { isError: true } : {}) };
}

/** Lowercase and strip diacritics so "turkiye" matches "Türkiye". */
function fold(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function searchTours(ctx: AgentContext, args: any) {
  const q = fold(String(args?.query || '')).trim();
  const rawCountry = fold(String(args?.country || '')).trim();
  const country = rawCountry === 'turkey' ? 'turkiye' : rawCountry;
  const type = args?.tour_type;
  const maxPrice = typeof args?.max_price === 'number' ? args.max_price : null;
  const limit = Math.min(Math.max(Number(args?.limit) || 10, 1), 50);
  const terms = q.split(/\s+/).filter(Boolean);

  const matches = publishedTours(ctx.tours).filter((t) => {
    if (type === 'day' && !isDayTour(t)) return false;
    if (type === 'multi_day' && isDayTour(t)) return false;
    if (country && !t.countries.some((c) => fold(c).includes(country))) return false;
    if (maxPrice !== null && t.price_cents / 100 > maxPrice) return false;
    if (terms.length) {
      const hay = [t.title, t.summary, t.region, t.place, ...(t.themes || []), ...t.countries].join(' ');
      const folded = fold(hay);
      if (!terms.every((term) => folded.includes(term))) return false;
    }
    return true;
  });

  return matches.slice(0, limit).map((t) => ({
    slug: t.slug,
    title: t.title,
    tour_type: isDayTour(t) ? 'day' : 'multi_day',
    duration: durationLabel(t),
    price_from: Math.round(t.price_cents / 100),
    currency: t.currency,
    countries: t.countries,
    max_group_size: t.max_pax,
    url: tourUrl(t),
  }));
}

function callTool(ctx: AgentContext, name: string, args: any) {
  switch (name) {
    case 'search_tours': {
      const results = searchTours(ctx, args);
      return { ...textContent(JSON.stringify({ count: results.length, results }, null, 2)), structuredContent: { results } };
    }
    case 'get_tour': {
      const tour = publishedTours(ctx.tours).find((t) => t.slug === String(args?.slug || ''));
      return tour ? textContent(buildTourMarkdown(tour)) : textContent(`No published tour with slug "${args?.slug}".`, true);
    }
    case 'list_destinations': {
      const tours = publishedTours(ctx.tours);
      const list = destinationCountriesWithTours(tours).map((c) => ({
        id: c.id,
        name: c.name,
        continent: c.continent,
        tours: tours.filter((t) => tourMatchesCountry(t, c.name, c.continent)).length,
        url: absoluteUrl(`/destinations/${c.id}`),
      }));
      return { ...textContent(JSON.stringify(list, null, 2)), structuredContent: { destinations: list } };
    }
    default:
      return null;
  }
}

/**
 * Handle one JSON-RPC message (or batch) for the MCP endpoint.
 * Returns the response body, or null when nothing should be sent (notifications).
 */
export function handleMcpMessage(body: unknown, ctx: AgentContext): unknown {
  if (Array.isArray(body)) {
    const responses = body.map((m) => handleMcpMessage(m, ctx)).filter((r) => r !== null);
    return responses.length ? responses : null;
  }
  const msg = (body || {}) as JsonRpcRequest;
  const id = msg.id ?? null;
  const isNotification = msg.id === undefined;
  if (msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') {
    return isNotification ? null : rpcError(id, -32600, 'Invalid Request');
  }

  switch (msg.method) {
    case 'initialize': {
      const requested = msg.params?.protocolVersion;
      const supported = ['2025-06-18', '2025-03-26', '2024-11-05'];
      return rpcResult(id, {
        protocolVersion: supported.includes(requested) ? requested : MCP_PROTOCOL_VERSION,
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'atlas-global-tours', title: `${SITE_NAME} tour catalog`, version: MCP_SERVER_VERSION },
        instructions:
          'Read-only tour catalog. Use search_tours to find tours, then get_tour for itinerary, prices and departures. ' +
          `To book, send the traveller to the tour URL or ${CONTACT_EMAIL}.`,
      });
    }
    case 'ping':
      return rpcResult(id, {});
    case 'tools/list':
      return rpcResult(id, { tools: MCP_TOOLS });
    case 'tools/call': {
      const result = callTool(ctx, String(msg.params?.name || ''), msg.params?.arguments || {});
      return result ? rpcResult(id, result) : rpcError(id, -32602, `Unknown tool: ${msg.params?.name}`);
    }
    default:
      if (isNotification) return null;
      return rpcError(id, -32601, `Method not found: ${msg.method}`);
  }
}
