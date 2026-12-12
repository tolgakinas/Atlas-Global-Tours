/**
 * Atlas Global Tours MCP server: read-only tour search and availability over
 * MCP Streamable HTTP (stateless, JSON responses, no sessions).
 *
 * Two runtimes serve the same tools from the same catalog JSON:
 * - Express (server.ts): `registerMcpRoutes` mounts POST /mcp.
 * - Hostinger static hosting: public/mcp.php, a port of `callTool` below that
 *   reads dist/mcp/catalog.json written by scripts/build-static-seo.ts.
 *   Keep the two in step; scripts/test-mcp.ts checks they answer alike.
 *
 * Availability is the published departure schedule (capacity minus seats
 * booked). Final seat confirmation happens at checkout.
 */
import express from 'express';
import type { Express, Request, Response } from 'express';
import { DESTINATION_COUNTRIES, tourMatchesCountry } from '../src/data/toursData.ts';
import type { Tour } from '../src/data/toursData.ts';
import { tourDescription } from '../src/seo/routeMeta.ts';
import { CONTACT_EMAIL, SITE_NAME, SITE_ORIGIN, absoluteUrl } from '../src/seo/siteConfig.ts';

export const MCP_SERVER_INFO = {
  name: 'atlas-global-tours',
  title: 'Atlas Global Tours',
  version: '1.0.0',
};

/** Newest first; the first is offered when a client asks for an unknown version. */
export const MCP_PROTOCOL_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26'];

export const MCP_INSTRUCTIONS = `Search ${SITE_NAME}' small-group multi-day tours and day tours (licensed local guides, groups of up to 10) and check departure availability. Use search_tours to find tours, get_tour for full details and itinerary, check_availability for dates, seats and prices, and list_destinations for the countries covered. Prices are per person in the listed currency. Bookings are completed on the booking_url; questions to ${CONTACT_EMAIL}.`;

// ---------------------------------------------------------------------------
// Catalog
// ---------------------------------------------------------------------------

export interface CatalogDeparture {
  /** start date YYYY-MM-DD */ s: string;
  /** end date */ e: string;
  /** price per person, cents */ p: number;
  /** capacity */ c: number;
  /** seats booked */ b: number;
  /** status, e.g. guaranteed, sold_out */ st: string;
}

export interface CatalogTour {
  slug: string;
  title: string;
  type: 'multi_day' | 'day';
  days: number;
  duration: string;
  price_from: number | null;
  currency: string;
  countries: string[];
  destinations: string[];
  themes: string[];
  difficulty: string | null;
  group_size: { min: number | null; max: number | null };
  meeting_point: string | null;
  best_time: string | null;
  operating_days: string | null;
  summary: string;
  itinerary: Array<{ day: number; title: string }>;
  includes: string[];
  excludes: string[];
  url: string;
  markdown_url: string;
  booking_url: string;
  departures: CatalogDeparture[];
}

export interface CatalogDestination {
  id: string;
  name: string;
  continent: string;
  subtitle: string;
  url: string;
  tours: string[];
}

export interface Catalog {
  generated_at: string;
  site: string;
  tours: CatalogTour[];
  destinations: CatalogDestination[];
}

function clean(text: string | null | undefined): string {
  return (text || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
}

export function buildCatalog(tours: Tour[], generatedAt = new Date()): Catalog {
  const published = tours.filter((t) => t.is_published !== false);
  const destinations = DESTINATION_COUNTRIES.map((c) => ({
    id: c.id,
    name: c.name,
    continent: c.continent,
    subtitle: c.subtitle,
    url: absoluteUrl(`/destinations/${c.id}`),
    tours: published.filter((t) => tourMatchesCountry(t, c.name, c.continent)).map((t) => t.slug),
  })).filter((d) => d.tours.length > 0);

  return {
    generated_at: generatedAt.toISOString(),
    site: SITE_ORIGIN,
    destinations,
    tours: published.map((t) => {
      const day = t.tour_type === 'day' || t.days <= 1;
      const prices = (t.departuresList || []).map((d) => d.price_cents).filter((p) => p > 0);
      const priceFrom = t.price_cents > 0 ? t.price_cents : prices.length ? Math.min(...prices) : 0;
      return {
        slug: t.slug,
        title: clean(t.title),
        type: day ? 'day' : 'multi_day',
        days: day ? 1 : t.days,
        duration: day ? (t.duration_hours ? `${t.duration_hours} hours` : 'Day tour') : `${t.days} days`,
        price_from: priceFrom > 0 ? priceFrom / 100 : null,
        currency: t.currency || 'USD',
        countries: t.countries || [],
        destinations: destinations.filter((d) => d.tours.includes(t.slug)).map((d) => d.id),
        themes: (t.themes || []).map(clean),
        difficulty: t.difficulty || null,
        group_size: { min: t.min_pax || null, max: t.max_pax || null },
        meeting_point: clean(t.meeting_point) || null,
        best_time: clean(t.best_time) || null,
        operating_days: t.departure_days || null,
        summary: tourDescription(t),
        itinerary: (t.daysList || []).map((d, i) => ({ day: d.day_number ?? i + 1, title: clean(d.title) })),
        includes: (t.includes || []).map(clean).filter(Boolean),
        excludes: (t.excludes || []).map(clean).filter(Boolean),
        url: absoluteUrl(`/tours/${t.slug}`),
        markdown_url: absoluteUrl(`/tours/${t.slug}.md`),
        booking_url: absoluteUrl(`/tours/${t.slug}/book`),
        departures: (t.departuresList || [])
          .filter((d) => d && d.start_date)
          .map((d) => ({
            s: d.start_date.slice(0, 10),
            e: (d.end_date || d.start_date).slice(0, 10),
            p: d.price_cents > 0 ? d.price_cents : t.price_cents,
            c: d.capacity || t.max_pax || 10,
            b: d.seats_booked || 0,
            st: d.status || 'guaranteed',
          }))
          .sort((a, b) => a.s.localeCompare(b.s)),
      };
    }),
  };
}

// ---------------------------------------------------------------------------
// Tools (mirrored in public/mcp.php)
// ---------------------------------------------------------------------------

const DATE = '^\\d{4}-\\d{2}-\\d{2}$';

export const MCP_TOOLS = [
  {
    name: 'search_tours',
    title: 'Search tours',
    description:
      'Search Atlas Global Tours small-group multi-day tours and day tours by keyword, destination, type, length, price and travel dates. Returns matching tours with prices and the next departures that have space.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Keywords, e.g. "Cappadocia hiking", "food tour Istanbul", "Petra".' },
        destination: { type: 'string', description: 'Country name or destination id, e.g. "Türkiye", "jordan", "Egypt".' },
        type: { type: 'string', enum: ['multi_day', 'day'], description: 'multi_day for multi-day tours, day for day tours.' },
        min_days: { type: 'integer', minimum: 1, description: 'Minimum length in days.' },
        max_days: { type: 'integer', minimum: 1, description: 'Maximum length in days.' },
        max_price: { type: 'number', minimum: 0, description: 'Maximum starting price per person (tour currency, usually USD).' },
        start_date: { type: 'string', pattern: DATE, description: 'Only tours departing on or after this date (YYYY-MM-DD).' },
        end_date: { type: 'string', pattern: DATE, description: 'Only tours departing on or before this date (YYYY-MM-DD).' },
        travelers: { type: 'integer', minimum: 1, maximum: 10, description: 'Seats needed on a departure. Default 1.' },
        limit: { type: 'integer', minimum: 1, maximum: 50, description: 'Maximum results. Default 10.' },
      },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'get_tour',
    title: 'Get tour details',
    description:
      'Full details of one tour: summary, duration, price, group size, difficulty, meeting point, day-by-day itinerary, inclusions, exclusions, links and the next departures.',
    inputSchema: {
      type: 'object',
      properties: { slug: { type: 'string', description: 'Tour slug from search_tours, e.g. "immersive-jordan".' } },
      required: ['slug'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'check_availability',
    title: 'Check availability',
    description:
      'Departure dates for one tour in a date range with price per person, total price, seats left and whether it can be booked for the number of travelers. Defaults to the next 60 days. Seats are confirmed at checkout.',
    inputSchema: {
      type: 'object',
      properties: {
        slug: { type: 'string', description: 'Tour slug from search_tours.' },
        start_date: { type: 'string', pattern: DATE, description: 'First departure date to include (YYYY-MM-DD). Default today.' },
        end_date: { type: 'string', pattern: DATE, description: 'Last departure date to include (YYYY-MM-DD). Default start_date + 60 days; at most 366 days after start_date.' },
        travelers: { type: 'integer', minimum: 1, maximum: 10, description: 'Number of travelers. Default 1.' },
      },
      required: ['slug'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'list_destinations',
    title: 'List destinations',
    description: 'Countries Atlas Global Tours operates in, with the number of tours in each.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
];

export class ToolError extends Error {}

const FOLD: Record<string, string> = {
  ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u',
  á: 'a', à: 'a', ä: 'a', é: 'e', è: 'e', ê: 'e', ë: 'e', í: 'i', ó: 'o', ô: 'o', ú: 'u', ñ: 'n',
};

/** Lowercase, strip accents (fixed table, same as mcp.php), turkey → turkiye. */
export function fold(text: string): string {
  let out = (text || '').toLowerCase();
  out = out.replace(/i̇/g, 'i');
  out = [...out].map((ch) => FOLD[ch] ?? ch).join('');
  out = out.replace(/[^a-z0-9]+/g, ' ').trim();
  return out.replace(/\bturkey\b/g, 'turkiye');
}

function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function argString(args: Record<string, unknown>, key: string): string | null {
  const v = args[key];
  if (v === undefined || v === null || v === '') return null;
  if (typeof v !== 'string') throw new ToolError(`${key} must be a string.`);
  return v.trim();
}

function argInt(args: Record<string, unknown>, key: string, min: number, max: number, dflt: number | null): number | null {
  const v = args[key];
  if (v === undefined || v === null || v === '') return dflt;
  const n = typeof v === 'string' ? Number(v) : v;
  if (typeof n !== 'number' || !Number.isFinite(n) || Math.floor(n) !== n || n < min || n > max) {
    throw new ToolError(`${key} must be a whole number from ${min} to ${max}.`);
  }
  return n;
}

function argNumber(args: Record<string, unknown>, key: string): number | null {
  const v = args[key];
  if (v === undefined || v === null || v === '') return null;
  const n = typeof v === 'string' ? Number(v) : v;
  if (typeof n !== 'number' || !Number.isFinite(n) || n < 0) throw new ToolError(`${key} must be a number of 0 or more.`);
  return n;
}

function argDate(args: Record<string, unknown>, key: string): string | null {
  const v = argString(args, key);
  if (v === null) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(`${v}T00:00:00Z`)) || new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) !== v) {
    throw new ToolError(`${key} must be a date in YYYY-MM-DD format.`);
  }
  return v;
}

function seatsLeft(d: CatalogDeparture): number {
  return Math.max(0, d.c - d.b);
}

function isOpen(d: CatalogDeparture): boolean {
  return !['sold_out', 'cancelled', 'canceled', 'closed'].includes(d.st.toLowerCase());
}

function bookable(d: CatalogDeparture, travelers: number, today: string): boolean {
  return d.s >= today && isOpen(d) && seatsLeft(d) >= travelers;
}

function departureView(d: CatalogDeparture, t: CatalogTour, travelers: number, today: string) {
  return {
    start_date: d.s,
    end_date: d.e,
    price_per_person: d.p / 100,
    total_price: (d.p * travelers) / 100,
    currency: t.currency,
    seats_left: seatsLeft(d),
    status: d.st,
    bookable: bookable(d, travelers, today),
  };
}

function findTour(catalog: Catalog, slug: string | null): CatalogTour {
  if (!slug) throw new ToolError('slug is required.');
  const s = slug.toLowerCase().replace(/^\/?tours\//, '').replace(/\/$/, '');
  const tour = catalog.tours.find((t) => t.slug === s);
  if (!tour) throw new ToolError(`No tour with slug "${slug}". Use search_tours to find tour slugs.`);
  return tour;
}

function matchesDestination(t: CatalogTour, catalog: Catalog, destination: string): boolean {
  const want = fold(destination);
  if (t.destinations.includes(destination.toLowerCase())) return true;
  if (t.countries.some((c) => fold(c) === want)) return true;
  return catalog.destinations.some((d) => t.destinations.includes(d.id) && (fold(d.name) === want || d.id === want.replace(/ /g, '-')));
}

function searchScore(t: CatalogTour, tokens: string[]): number {
  const fields: Array<[string, number]> = [
    [fold(t.title), 3],
    [fold([...t.countries, ...t.destinations].join(' ')), 3],
    [fold(t.themes.join(' ')), 2],
    [fold(`${t.summary} ${t.itinerary.map((i) => i.title).join(' ')}`), 1],
  ];
  let score = 0;
  for (const token of tokens) {
    let best = 0;
    for (const [text, weight] of fields) {
      if (` ${text} `.includes(` ${token}`) && weight > best) best = weight;
    }
    if (best === 0) return 0;
    score += best;
  }
  return score;
}

function searchTours(catalog: Catalog, args: Record<string, unknown>, today: string) {
  const query = argString(args, 'query');
  const destination = argString(args, 'destination');
  const type = argString(args, 'type');
  if (type !== null && type !== 'multi_day' && type !== 'day') throw new ToolError('type must be "multi_day" or "day".');
  const minDays = argInt(args, 'min_days', 1, 365, null);
  const maxDays = argInt(args, 'max_days', 1, 365, null);
  const maxPrice = argNumber(args, 'max_price');
  const startDate = argDate(args, 'start_date') ?? today;
  const endDate = argDate(args, 'end_date');
  const travelers = argInt(args, 'travelers', 1, 10, 1)!;
  const limit = argInt(args, 'limit', 1, 50, 10)!;
  const from = startDate < today ? today : startDate;
  if (endDate !== null && endDate < from) throw new ToolError('end_date must be on or after start_date and today.');

  const tokens = query ? fold(query).split(' ').filter((w) => w.length > 1) : [];
  const results: Array<{ score: number; tour: CatalogTour; next: CatalogDeparture[] }> = [];

  for (const t of catalog.tours) {
    if (type && t.type !== type) continue;
    if (minDays !== null && t.days < minDays) continue;
    if (maxDays !== null && t.days > maxDays) continue;
    if (maxPrice !== null && (t.price_from === null || t.price_from > maxPrice)) continue;
    if (destination && !matchesDestination(t, catalog, destination)) continue;
    const score = tokens.length ? searchScore(t, tokens) : 1;
    if (score === 0) continue;
    const next = t.departures.filter((d) => d.s >= from && (endDate === null || d.s <= endDate) && bookable(d, travelers, today));
    if ((args.start_date || args.end_date) && next.length === 0) continue;
    results.push({ score, tour: t, next: next.slice(0, 3) });
  }

  results.sort(
    (a, b) => b.score - a.score || (a.tour.price_from ?? Infinity) - (b.tour.price_from ?? Infinity) || a.tour.slug.localeCompare(b.tour.slug)
  );

  return {
    total: results.length,
    results: results.slice(0, limit).map(({ tour: t, next }) => ({
      slug: t.slug,
      title: t.title,
      type: t.type,
      duration: t.duration,
      price_from: t.price_from,
      currency: t.currency,
      countries: t.countries,
      summary: t.summary,
      url: t.url,
      next_departures: next.map((d) => departureView(d, t, travelers, today)),
    })),
  };
}

function getTour(catalog: Catalog, args: Record<string, unknown>, today: string) {
  const t = findTour(catalog, argString(args, 'slug'));
  const { departures, ...rest } = t;
  return {
    ...rest,
    next_departures: departures
      .filter((d) => bookable(d, 1, today))
      .slice(0, 5)
      .map((d) => departureView(d, t, 1, today)),
  };
}

function checkAvailability(catalog: Catalog, args: Record<string, unknown>, today: string) {
  const t = findTour(catalog, argString(args, 'slug'));
  const travelers = argInt(args, 'travelers', 1, 10, 1)!;
  const requestedStart = argDate(args, 'start_date') ?? today;
  const from = requestedStart < today ? today : requestedStart;
  const to = argDate(args, 'end_date') ?? addDays(from, 60);
  if (to < from) throw new ToolError('end_date must be on or after start_date and today.');
  if (to > addDays(from, 366)) throw new ToolError('The date range can be at most 366 days.');
  if (t.group_size.max !== null && travelers > t.group_size.max) {
    throw new ToolError(`${t.title} takes at most ${t.group_size.max} travelers per departure. For larger groups contact ${CONTACT_EMAIL}.`);
  }

  const inRange = t.departures.filter((d) => d.s >= from && d.s <= to);
  const shown = inRange.slice(0, 60);
  return {
    slug: t.slug,
    title: t.title,
    travelers,
    from,
    to,
    operating_days: t.operating_days,
    departure_count: inRange.length,
    bookable_count: inRange.filter((d) => bookable(d, travelers, today)).length,
    truncated: inRange.length > shown.length,
    departures: shown.map((d) => departureView(d, t, travelers, today)),
    booking_url: t.booking_url,
    note: 'Seats reflect the published schedule and are confirmed at checkout.',
  };
}

function listDestinations(catalog: Catalog) {
  return {
    destinations: catalog.destinations.map((d) => ({
      id: d.id,
      name: d.name,
      continent: d.continent,
      subtitle: d.subtitle,
      tour_count: d.tours.length,
      url: d.url,
    })),
  };
}

export function callTool(catalog: Catalog, name: string, args: Record<string, unknown>, today: string): object {
  switch (name) {
    case 'search_tours':
      return searchTours(catalog, args, today);
    case 'get_tour':
      return getTour(catalog, args, today);
    case 'check_availability':
      return checkAvailability(catalog, args, today);
    case 'list_destinations':
      return listDestinations(catalog);
    default:
      throw new ToolError(`Unknown tool "${name}".`);
  }
}

// ---------------------------------------------------------------------------
// JSON-RPC
// ---------------------------------------------------------------------------

type JsonRpcId = string | number | null;
interface JsonRpcRequest {
  jsonrpc?: string;
  id?: JsonRpcId;
  method?: string;
  params?: any;
}

function rpcError(id: JsonRpcId, code: number, message: string) {
  return { jsonrpc: '2.0', id, error: { code, message } };
}

/** Handle one JSON-RPC message; null for notifications (no response). */
export function handleRpc(msg: JsonRpcRequest, catalog: Catalog, today: string): object | null {
  if (!msg || typeof msg !== 'object' || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') {
    return rpcError(msg && 'id' in msg ? (msg.id ?? null) : null, -32600, 'Invalid Request');
  }
  const isNotification = !('id' in msg) || msg.id === undefined;
  const id = (msg.id ?? null) as JsonRpcId;
  const params = msg.params && typeof msg.params === 'object' ? msg.params : {};

  let result: object;
  switch (msg.method) {
    case 'initialize': {
      const requested = typeof params.protocolVersion === 'string' ? params.protocolVersion : '';
      result = {
        protocolVersion: MCP_PROTOCOL_VERSIONS.includes(requested) ? requested : MCP_PROTOCOL_VERSIONS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { ...MCP_SERVER_INFO, websiteUrl: `${SITE_ORIGIN}/` },
        instructions: MCP_INSTRUCTIONS,
      };
      break;
    }
    case 'ping':
      result = {};
      break;
    case 'tools/list':
      result = { tools: MCP_TOOLS };
      break;
    case 'tools/call': {
      const name = typeof params.name === 'string' ? params.name : '';
      if (!MCP_TOOLS.some((t) => t.name === name)) return isNotification ? null : rpcError(id, -32602, `Unknown tool: ${name}`);
      const args = params.arguments && typeof params.arguments === 'object' ? params.arguments : {};
      try {
        const data = callTool(catalog, name, args, today);
        result = { content: [{ type: 'text', text: JSON.stringify(data) }], structuredContent: data, isError: false };
      } catch (err) {
        if (!(err instanceof ToolError)) throw err;
        result = { content: [{ type: 'text', text: err.message }], isError: true };
      }
      break;
    }
    default:
      if (msg.method.startsWith('notifications/')) return null;
      return isNotification ? null : rpcError(id, -32601, `Method not found: ${msg.method}`);
  }
  return isNotification ? null : { jsonrpc: '2.0', id, result };
}

// ---------------------------------------------------------------------------
// Server card and Express transport
// ---------------------------------------------------------------------------

/**
 * MCP Server Card for /.well-known/mcp/server-card.json. Carries both the
 * SEP-1649 draft fields (serverInfo, transport, capabilities) and the
 * registry-style fields (name, version, remotes) used by newer readers.
 */
export function buildServerCard(): object {
  const endpoint = absoluteUrl('/mcp');
  return {
    $schema: 'https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json',
    name: 'com.atlasglobaltours/tours',
    title: MCP_SERVER_INFO.title,
    version: MCP_SERVER_INFO.version,
    description: 'Search small-group multi-day and day tours and check departure dates, seats and prices.',
    websiteUrl: `${SITE_ORIGIN}/`,
    remotes: [{ type: 'streamable-http', url: endpoint }],
    protocolVersion: MCP_PROTOCOL_VERSIONS[0],
    serverInfo: { ...MCP_SERVER_INFO, description: MCP_INSTRUCTIONS, homepage: `${SITE_ORIGIN}/` },
    transport: { type: 'streamable-http', endpoint },
    capabilities: { tools: { listChanged: false } },
    authentication: { required: false, schemes: [] },
    instructions: MCP_INSTRUCTIONS,
    tools: MCP_TOOLS.map(({ name, title, description }) => ({ name, title, description })),
  };
}

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version, Last-Event-ID',
  'Access-Control-Expose-Headers': 'Mcp-Session-Id, Mcp-Protocol-Version',
};

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function registerMcpRoutes(app: Express, getTours: () => Tour[]) {
  let cached: { at: number; catalog: Catalog } | null = null;
  const catalog = () => {
    if (!cached || Date.now() - cached.at > 5 * 60 * 1000) cached = { at: Date.now(), catalog: buildCatalog(getTours()) };
    return cached.catalog;
  };

  app.get('/.well-known/mcp/server-card.json', (_req, res) => {
    res.set(CORS_HEADERS).set('Cache-Control', 'public, max-age=3600').json(buildServerCard());
  });
  app.options('/mcp', (_req, res) => {
    res.set(CORS_HEADERS).status(204).end();
  });
  app.get('/mcp', (_req, res) => {
    // Stateless server: no server-initiated SSE stream.
    res.set(CORS_HEADERS).set('Allow', 'POST, OPTIONS').status(405).json(rpcError(null, -32000, 'Use POST for MCP requests.'));
  });
  // Raw body so malformed JSON gets a JSON-RPC parse error. Register before
  // the app-wide express.json() so it doesn't consume the body first.
  app.post('/mcp', express.text({ type: () => true, limit: '256kb' }), (req: Request, res: Response) => {
    res.set(CORS_HEADERS).set('Cache-Control', 'no-store');
    let body: any;
    try {
      body = JSON.parse(typeof req.body === 'string' ? req.body : '');
    } catch {
      res.status(400).json(rpcError(null, -32700, 'Parse error'));
      return;
    }
    if (body === null || typeof body !== 'object') {
      res.status(400).json(rpcError(null, -32600, 'Invalid Request'));
      return;
    }
    const today = todayIso();
    const messages: JsonRpcRequest[] = Array.isArray(body) ? body : [body];
    if (messages.length === 0) {
      res.status(400).json(rpcError(null, -32600, 'Invalid Request'));
      return;
    }
    const responses: object[] = [];
    for (const m of messages) {
      try {
        const r = handleRpc(m, catalog(), today);
        if (r) responses.push(r);
      } catch (err) {
        console.error('[MCP] request failed:', err);
        responses.push(rpcError((m && (m as JsonRpcRequest).id) ?? null, -32603, 'Internal error'));
      }
    }
    if (responses.length === 0) {
      res.status(202).end();
      return;
    }
    res.status(200).json(Array.isArray(body) ? responses : responses[0]);
  });
}
