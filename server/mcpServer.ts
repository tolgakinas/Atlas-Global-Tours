/**
 * Public, read-only MCP server (Model Context Protocol, Streamable HTTP
 * transport) so AI agents can look up tours, departures and contact details.
 *
 * - POST /mcp                          JSON-RPC 2.0 (single message or batch), JSON responses
 * - GET/DELETE /mcp                    405: stateless server, no SSE stream or sessions
 * - GET /.well-known/mcp/server-card.json   MCP Server Card (SEP-1649)
 *
 * Stateless by design: no sessions, no auth, no writes. Every tool only reads
 * the published tour catalogue, so nothing here can change bookings or data.
 */
import express from 'express';
import type { Express, Request, Response } from 'express';
import type { Tour } from '../src/data/toursData.ts';
import { TOURS_DATA, tourMatchesCountry } from '../src/data/toursData.ts';
import { destinationCountriesWithTours } from '../src/seo/routeMeta.ts';
import {
  CONTACT_EMAIL,
  CONTACT_PHONE,
  POSTAL_ADDRESS,
  SITE_NAME,
  SOCIAL_PROFILES,
  absoluteUrl,
} from '../src/seo/siteConfig.ts';
import { SITE_SUMMARY } from './agentFiles.ts';

export const MCP_PATH = '/mcp';
export const MCP_SERVER_CARD_PATH = '/.well-known/mcp/server-card.json';
const SERVER_NAME = 'atlas-global-tours';
const SERVER_VERSION = '1.0.0';
/** Newest first; the first entry is offered when a client asks for an unknown version. */
const SUPPORTED_PROTOCOL_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26'];

const INSTRUCTIONS =
  `${SITE_SUMMARY} Use search_tours to find tours by keyword, country, type, length or budget, ` +
  'get_tour for the full itinerary, inclusions and upcoming departures of one tour, check_availability ' +
  'for bookable departures in a date range (one tour, one country or all), list_destinations ' +
  'for the countries covered, and get_company_info for booking contacts. All data is read-only; ' +
  'bookings are made on the tour page URL each result includes. Prices are per person; prices, departures ' +
  'and seats reflect the live catalogue (refreshed every minute) and are confirmed at checkout.';

export interface McpDeps {
  /** The live catalogue (database overrides applied). Defaults to TOURS_DATA. */
  getTours?: () => Tour[] | Promise<Tour[]>;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function plain(raw: string | undefined | null, max = 600): string {
  let text = (raw || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
  if (text.length > max) text = `${text.slice(0, max - 1).replace(/\s+\S*$/, '')}…`;
  return text;
}

function money(cents: number | null | undefined, currency: string): { amount: number; currency: string } | null {
  if (!cents) return null;
  return { amount: Math.round(cents) / 100, currency: (currency || 'USD').toUpperCase() };
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function upcomingDepartures(tour: Tour, limit = 12) {
  const today = todayIso();
  return (tour.departuresList || [])
    .filter((d) => d.start_date && d.start_date >= today)
    .sort((a, b) => a.start_date.localeCompare(b.start_date))
    .slice(0, limit)
    .map((d) => {
      const seatsLeft = d.capacity == null ? null : Math.max(0, d.capacity - (d.seats_booked || 0));
      return {
        start_date: d.start_date,
        end_date: d.end_date || null,
        price: money(d.price_cents || tour.price_cents, tour.currency),
        status: seatsLeft === 0 ? 'sold_out' : d.status || 'available',
        seats_left: seatsLeft,
      };
    });
}

function tourSummary(tour: Tour) {
  return {
    slug: tour.slug,
    title: tour.title,
    url: absoluteUrl(`/tours/${tour.slug}`),
    type: tour.tour_type === 'day' ? 'day_tour' : 'multi_day',
    days: tour.tour_type === 'day' ? null : tour.days,
    duration_hours: tour.tour_type === 'day' ? tour.duration_hours : null,
    countries: tour.countries || [],
    price_from: money(tour.price_cents, tour.currency),
    difficulty: tour.difficulty || null,
    themes: tour.themes || [],
    max_group_size: tour.max_pax || null,
    summary: plain(tour.summary, 300),
  };
}

function tourDetail(tour: Tour) {
  return {
    ...tourSummary(tour),
    description: plain(tour.description || tour.summary, 4000),
    nights: tour.tour_type === 'day' ? null : tour.nights,
    deposit: money(tour.deposit_cents, tour.currency),
    min_group_size: tour.min_pax || null,
    activity_level: tour.activity_level || null,
    best_time: tour.best_time || null,
    meeting_point: tour.meeting_point || null,
    meals: {
      breakfasts: tour.meals_breakfasts ?? null,
      lunches: tour.meals_lunches ?? null,
      dinners: tour.meals_dinners ?? null,
    },
    includes: (tour.includes || []).map((i) => plain(i, 200)),
    excludes: (tour.excludes || []).map((i) => plain(i, 200)),
    itinerary: (tour.daysList || [])
      .slice()
      .sort((a, b) => a.day_number - b.day_number)
      .map((d) => ({ day: d.day_number, title: plain(d.title, 200), description: plain(d.body, 800) })),
    upcoming_departures: upcomingDepartures(tour),
    departure_days: tour.departure_days || null,
    image: tour.hero_image ? absoluteUrl(tour.hero_image) : null,
  };
}

// ---------------------------------------------------------------------------
// Tools
// ---------------------------------------------------------------------------

class ToolInputError extends Error {}

type ToolArgs = Record<string, unknown>;

interface ToolDef {
  name: string;
  title: string;
  description: string;
  inputSchema: object;
  run: (args: ToolArgs, tours: Tour[]) => unknown;
}

function optString(args: ToolArgs, key: string, max = 200): string | undefined {
  const v = args[key];
  if (v == null || v === '') return undefined;
  if (typeof v !== 'string') throw new ToolInputError(`"${key}" must be a string.`);
  return v.trim().slice(0, max);
}

function optNumber(args: ToolArgs, key: string): number | undefined {
  const v = args[key];
  if (v == null || v === '') return undefined;
  const n = typeof v === 'number' ? v : Number(v);
  if (!Number.isFinite(n) || n < 0) throw new ToolInputError(`"${key}" must be a non-negative number.`);
  return n;
}

function optDate(args: ToolArgs, key: string): string | undefined {
  const v = optString(args, key, 10);
  if (v === undefined) return undefined;
  const ms = Date.parse(`${v}T00:00:00Z`);
  // Round-trip so impossible dates such as 2027-02-30 are refused, not rolled over.
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(ms) || new Date(ms).toISOString().slice(0, 10) !== v) {
    throw new ToolInputError(`"${key}" must be a date in YYYY-MM-DD format.`);
  }
  return v;
}

function addDaysIso(iso: string, days: number): string {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10);
}

const AVAILABILITY_DEFAULT_WINDOW_DAYS = 90;
const AVAILABILITY_MAX_WINDOW_DAYS = 366;

/** One departure in the shape both this server and server/static/mcp.php read. */
export interface AvailabilityDeparture {
  start_date: string;
  end_date: string | null;
  price: { amount: number; currency: string } | null;
  status: string;
  capacity: number | null;
  seats_booked: number;
}

function departureRecords(tour: Tour): AvailabilityDeparture[] {
  return (tour.departuresList || [])
    .filter((d) => d.start_date)
    .map((d) => ({
      start_date: d.start_date,
      end_date: d.end_date || null,
      price: money(d.price_cents || tour.price_cents, tour.currency),
      status: d.status || 'available',
      capacity: d.capacity ?? null,
      seats_booked: d.seats_booked || 0,
    }));
}

/** Statuses that never take bookings, whatever the seat count says. */
const CLOSED_STATUSES = new Set(['sold_out', 'cancelled', 'canceled', 'closed', 'full']);

const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

// The in-browser WebMCP copy of these tools lives in public/webmcp.js: keep names, descriptions and schemas in step.
const TOOLS: ToolDef[] = [
  {
    name: 'search_tours',
    title: 'Search tours',
    description:
      'Search published Atlas Global Tours small-group tours. All filters are optional and combine with AND. ' +
      'Returns summaries with the tour page URL; call get_tour for the itinerary and departure dates.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Keywords matched against title, summary, places and themes, e.g. "Cappadocia hiking".' },
        country: { type: 'string', description: 'Country name, e.g. "Türkiye", "Egypt", "Vietnam".' },
        tour_type: { type: 'string', enum: ['multi_day', 'day_tour'], description: 'Multi-day journey or single-day tour.' },
        max_days: { type: 'number', description: 'Longest acceptable length in days (multi-day tours).' },
        max_price: { type: 'number', description: 'Highest acceptable starting price per person, in the tour currency.' },
        limit: { type: 'number', description: 'Maximum results (1–50, default 20).' },
      },
      additionalProperties: false,
    },
    run(args, tours) {
      const query = optString(args, 'query')?.toLowerCase();
      const country = optString(args, 'country', 80);
      const type = optString(args, 'tour_type', 20);
      if (type && type !== 'multi_day' && type !== 'day_tour') {
        throw new ToolInputError('"tour_type" must be "multi_day" or "day_tour".');
      }
      const maxDays = optNumber(args, 'max_days');
      const maxPrice = optNumber(args, 'max_price');
      const limit = Math.min(50, Math.max(1, Math.floor(optNumber(args, 'limit') ?? 20)));
      const terms = query ? query.split(/\s+/).filter(Boolean) : [];

      const matches = tours.filter((t) => {
        if (type === 'day_tour' && t.tour_type !== 'day') return false;
        if (type === 'multi_day' && t.tour_type === 'day') return false;
        if (country && !tourMatchesCountry(t, country)) return false;
        if (maxDays != null && t.tour_type !== 'day' && t.days > maxDays) return false;
        if (maxPrice != null && t.price_cents && t.price_cents / 100 > maxPrice) return false;
        if (terms.length) {
          const haystack = [t.title, t.summary, t.place, t.region, ...(t.themes || []), ...(t.countries || [])]
            .join(' ')
            .toLowerCase();
          if (!terms.every((term) => haystack.includes(term))) return false;
        }
        return true;
      });
      return { total: matches.length, tours: matches.slice(0, limit).map(tourSummary) };
    },
  },
  {
    name: 'get_tour',
    title: 'Get tour details',
    description:
      'Full details of one tour by slug (from search_tours or a tour URL): description, day-by-day itinerary, ' +
      'inclusions, exclusions, group size, deposit and upcoming departure dates with seats left.',
    inputSchema: {
      type: 'object',
      properties: {
        slug: { type: 'string', description: 'Tour slug, e.g. "cappadocia-hiking-adventure", or the full tour URL.' },
      },
      required: ['slug'],
      additionalProperties: false,
    },
    run(args, tours) {
      const raw = optString(args, 'slug', 300);
      if (!raw) throw new ToolInputError('"slug" is required.');
      const slug = raw.replace(/[?#].*$/, '').replace(/\/+$/, '').split('/').pop()!.toLowerCase();
      const tour = tours.find((t) => t.slug.toLowerCase() === slug);
      if (!tour) throw new ToolInputError(`No published tour with slug "${slug}". Use search_tours to find one.`);
      return tourDetail(tour);
    },
  },
  {
    name: 'check_availability',
    title: 'Check departure availability',
    description:
      'Bookable departures between two dates, optionally for one tour (slug) or one country, with seats left. ' +
      'Only departures with room for the whole party are returned. The window defaults to the next 90 days ' +
      '(at most 366). Seats and prices are confirmed at checkout on the booking URL.',
    inputSchema: {
      type: 'object',
      properties: {
        slug: { type: 'string', description: 'Tour slug or tour URL. Omit to search every tour.' },
        country: { type: 'string', description: 'Only tours in this country, e.g. "Jordan".' },
        from: { type: 'string', description: 'Earliest start date, YYYY-MM-DD (default today; past dates become today).' },
        to: { type: 'string', description: 'Latest start date, YYYY-MM-DD (default 90 days after "from").' },
        travelers: { type: 'number', description: 'Party size; departures with fewer seats left are skipped (default 1).' },
        limit: { type: 'number', description: 'Maximum departures returned (1–100, default 30).' },
      },
      additionalProperties: false,
    },
    run(args, tours) {
      const rawSlug = optString(args, 'slug', 300);
      const country = optString(args, 'country', 80);
      const today = todayIso();
      let from = optDate(args, 'from') ?? today;
      if (from < today) from = today;
      const to = optDate(args, 'to') ?? addDaysIso(from, AVAILABILITY_DEFAULT_WINDOW_DAYS);
      if (to < from) throw new ToolInputError('"to" must be on or after "from".');
      if (to > addDaysIso(from, AVAILABILITY_MAX_WINDOW_DAYS)) {
        throw new ToolInputError(`The date window can be at most ${AVAILABILITY_MAX_WINDOW_DAYS} days.`);
      }
      const travelers = Math.floor(optNumber(args, 'travelers') ?? 1);
      if (travelers < 1 || travelers > 50) throw new ToolInputError('"travelers" must be between 1 and 50.');
      const limit = Math.min(100, Math.max(1, Math.floor(optNumber(args, 'limit') ?? 30)));

      let candidates = tours;
      if (rawSlug) {
        const slug = rawSlug.replace(/[?#].*$/, '').replace(/\/+$/, '').split('/').pop()!.toLowerCase();
        candidates = tours.filter((t) => t.slug.toLowerCase() === slug);
        if (!candidates.length) throw new ToolInputError(`No published tour with slug "${slug}". Use search_tours to find one.`);
      }
      if (country) candidates = candidates.filter((t) => tourMatchesCountry(t, country));

      return availabilityResult(
        candidates.map((t) => ({ summary: tourSummary(t), maxPax: t.max_pax || null, departures: departureRecords(t) })),
        { from, to, travelers, limit }
      );
    },
  },
  {
    name: 'list_destinations',
    title: 'List destinations',
    description: 'Countries Atlas Global Tours operates in, with the number of tours and the destination page URL.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    run(_args, tours) {
      return {
        destinations: destinationCountriesWithTours(tours).map((c) => {
          const matching = tours.filter((t) => tourMatchesCountry(t, c.name, c.continent));
          return {
            id: c.id,
            name: c.name,
            continent: c.continent,
            headline: c.subtitle,
            url: absoluteUrl(`/destinations/${c.id}`),
            multi_day_tours: matching.filter((t) => t.tour_type !== 'day').length,
            day_tours: matching.filter((t) => t.tour_type === 'day').length,
          };
        }),
      };
    },
  },
  {
    name: 'get_company_info',
    title: 'Get company and booking contacts',
    description: 'Who Atlas Global Tours is and how to book or ask questions: email, phone, address, key pages.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    run() {
      return {
        name: SITE_NAME,
        summary: SITE_SUMMARY,
        website: absoluteUrl('/'),
        email: CONTACT_EMAIL,
        phone: CONTACT_PHONE,
        address: POSTAL_ADDRESS,
        pages: {
          multi_day_tours: absoluteUrl('/tours'),
          day_tours: absoluteUrl('/day-tours'),
          contact: absoluteUrl('/contact'),
          travel_advisors: absoluteUrl('/advisor'),
          booking_terms: absoluteUrl('/terms'),
        },
        profiles: SOCIAL_PROFILES,
      };
    },
  },
];

/**
 * Shared by the Express tool and mirrored line for line in server/static/mcp.php
 * (check_availability), so both deployments return the same answer.
 */
export function availabilityResult(
  tours: Array<{ summary: ReturnType<typeof tourSummary>; maxPax: number | null; departures: AvailabilityDeparture[] }>,
  opts: { from: string; to: string; travelers: number; limit: number }
) {
  const rows: Array<Record<string, unknown>> = [];
  for (const t of tours) {
    if (t.maxPax && opts.travelers > t.maxPax) continue;
    for (const d of t.departures) {
      if (d.start_date < opts.from || d.start_date > opts.to) continue;
      if (CLOSED_STATUSES.has(d.status)) continue;
      const seatsLeft = d.capacity == null ? null : Math.max(0, d.capacity - d.seats_booked);
      if (seatsLeft !== null && seatsLeft < opts.travelers) continue;
      rows.push({
        tour_slug: t.summary.slug,
        tour_title: t.summary.title,
        tour_url: t.summary.url,
        booking_url: `${t.summary.url}/book`,
        start_date: d.start_date,
        end_date: d.end_date,
        price: d.price,
        status: d.status,
        seats_left: seatsLeft,
      });
    }
  }
  rows.sort((a, b) =>
    String(a.start_date).localeCompare(String(b.start_date)) || String(a.tour_slug).localeCompare(String(b.tour_slug))
  );
  return {
    window: { from: opts.from, to: opts.to },
    travelers: opts.travelers,
    total: rows.length,
    departures: rows.slice(0, opts.limit),
  };
}

const TOOLS_BY_NAME = new Map(TOOLS.map((t) => [t.name, t]));

// ---------------------------------------------------------------------------
// JSON-RPC
// ---------------------------------------------------------------------------

type JsonRpcId = string | number | null;
interface JsonRpcMessage {
  jsonrpc?: unknown;
  id?: JsonRpcId;
  method?: unknown;
  params?: unknown;
}

const rpcResult = (id: JsonRpcId, result: unknown) => ({ jsonrpc: '2.0', id, result });
const rpcError = (id: JsonRpcId, code: number, message: string) => ({ jsonrpc: '2.0', id, error: { code, message } });

function negotiateVersion(requested: unknown): string {
  return typeof requested === 'string' && SUPPORTED_PROTOCOL_VERSIONS.includes(requested)
    ? requested
    : SUPPORTED_PROTOCOL_VERSIONS[0];
}

/** Handles one message. Returns null for notifications and responses (no reply). */
async function handleMessage(msg: JsonRpcMessage, getTours: () => Promise<Tour[]>): Promise<object | null> {
  if (!msg || typeof msg !== 'object' || msg.jsonrpc !== '2.0') {
    return rpcError(null, -32600, 'Invalid Request: expected a JSON-RPC 2.0 message.');
  }
  const isRequest = 'id' in msg && msg.id !== undefined;
  if (typeof msg.method !== 'string') {
    // A response sent to us (we never send requests), or garbage.
    return isRequest ? rpcError(msg.id ?? null, -32600, 'Invalid Request: missing method.') : null;
  }
  if (!isRequest) return null; // notifications (notifications/initialized, cancelled, …) need no reply

  const id = msg.id as JsonRpcId;
  const params = (msg.params && typeof msg.params === 'object' ? msg.params : {}) as Record<string, unknown>;

  switch (msg.method) {
    case 'initialize':
      return rpcResult(id, {
        protocolVersion: negotiateVersion(params.protocolVersion),
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: SERVER_NAME, title: SITE_NAME, version: SERVER_VERSION, websiteUrl: absoluteUrl('/') },
        instructions: INSTRUCTIONS,
      });
    case 'ping':
      return rpcResult(id, {});
    case 'tools/list':
      return rpcResult(id, {
        tools: TOOLS.map(({ name, title, description, inputSchema }) => ({
          name,
          title,
          description,
          inputSchema,
          annotations: { title, ...READ_ONLY },
        })),
      });
    case 'tools/call': {
      const tool = typeof params.name === 'string' ? TOOLS_BY_NAME.get(params.name) : undefined;
      if (!tool) return rpcError(id, -32602, `Unknown tool: ${String(params.name)}`);
      const args = (params.arguments && typeof params.arguments === 'object' ? params.arguments : {}) as ToolArgs;
      try {
        const tours = (await getTours()).filter((t) => t.is_published !== false);
        const data = tool.run(args, tours) as Record<string, unknown>;
        return rpcResult(id, {
          content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
          structuredContent: data,
          isError: false,
        });
      } catch (err) {
        if (err instanceof ToolInputError) {
          return rpcResult(id, { content: [{ type: 'text', text: err.message }], isError: true });
        }
        console.error(`[MCP] ${tool.name} failed:`, err);
        return rpcError(id, -32603, 'Internal error.');
      }
    }
    default:
      return rpcError(id, -32601, `Method not found: ${msg.method}`);
  }
}

// ---------------------------------------------------------------------------
// Server card + HTTP routes
// ---------------------------------------------------------------------------

export function buildMcpServerCard() {
  return {
    $schema: 'https://static.modelcontextprotocol.io/schemas/mcp-server-card/v1.json',
    version: SERVER_VERSION,
    protocolVersion: SUPPORTED_PROTOCOL_VERSIONS[0],
    name: SERVER_NAME,
    title: SITE_NAME,
    endpoint: absoluteUrl(MCP_PATH),
    serverInfo: {
      name: SERVER_NAME,
      title: SITE_NAME,
      version: SERVER_VERSION,
      websiteUrl: absoluteUrl('/'),
    },
    description: 'Read-only access to the Atlas Global Tours catalogue: search tours, itineraries, departures and booking contacts.',
    iconUrl: absoluteUrl('/atlas-logo.png'),
    documentationUrl: absoluteUrl('/llms.txt'),
    transport: { type: 'streamable-http', endpoint: absoluteUrl(MCP_PATH) },
    remotes: [{ type: 'streamable-http', url: absoluteUrl(MCP_PATH) }],
    capabilities: { tools: { listChanged: false } },
    authentication: { required: false, schemes: [] },
    instructions: INSTRUCTIONS,
    tools: TOOLS.map(({ name, title, description, inputSchema }) => ({ name, title, description, inputSchema })),
  };
}

const RATE_WINDOW_MS = 60_000;
const RATE_MAX = 120;
const rateHits = new Map<string, { count: number; resetAt: number }>();

function rateLimited(ip: string): boolean {
  const now = Date.now();
  if (rateHits.size > 10_000) {
    for (const [key, v] of rateHits) if (v.resetAt <= now) rateHits.delete(key);
  }
  const entry = rateHits.get(ip);
  if (!entry || entry.resetAt <= now) {
    rateHits.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > RATE_MAX;
}

export function registerMcpRoutes(app: Express, deps: McpDeps = {}) {
  const getTours = async () => (await deps.getTours?.()) ?? TOURS_DATA;
  const cors = (res: Response) =>
    res
      .set('Access-Control-Allow-Origin', '*')
      .set('Access-Control-Allow-Methods', 'POST, GET, OPTIONS')
      .set('Access-Control-Allow-Headers', 'Content-Type, Accept, Mcp-Protocol-Version, Mcp-Session-Id')
      .set('Access-Control-Expose-Headers', 'Mcp-Protocol-Version');

  app.get(MCP_SERVER_CARD_PATH, (_req: Request, res: Response) => {
    cors(res).set('Cache-Control', 'public, max-age=3600').json(buildMcpServerCard());
  });

  app.options(MCP_PATH, (_req: Request, res: Response) => {
    cors(res).status(204).end();
  });

  // Stateless server: no server-initiated SSE stream and no sessions to delete.
  app.all(MCP_PATH, (req: Request, res: Response, next) => {
    if (req.method === 'POST') return next();
    cors(res).set('Allow', 'POST, OPTIONS').status(405).json(rpcError(null, -32000, 'Method not allowed. Use POST.'));
  });

  const parseJson = express.json({ limit: '64kb', type: () => true });
  const jsonBody = (req: Request, res: Response, next: (err?: unknown) => void) =>
    parseJson(req, res, (err?: unknown) => {
      if (err) {
        cors(res).status(400).json(rpcError(null, -32700, 'Parse error: body is not valid JSON.'));
        return;
      }
      next();
    });

  app.post(MCP_PATH, jsonBody, async (req: Request, res: Response) => {
    cors(res).set('Cache-Control', 'no-store');

    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    if (rateLimited(ip)) {
      res.status(429).set('Retry-After', '60').json(rpcError(null, -32000, 'Too many requests. Try again in a minute.'));
      return;
    }

    const headerVersion = req.get('mcp-protocol-version');
    if (headerVersion && !SUPPORTED_PROTOCOL_VERSIONS.includes(headerVersion)) {
      res.status(400).json(rpcError(null, -32600, `Unsupported MCP-Protocol-Version: ${headerVersion}`));
      return;
    }

    const body = req.body as unknown;
    if (body == null || typeof body !== 'object' || (Array.isArray(body) && body.length === 0)) {
      res.status(400).json(rpcError(null, -32700, 'Parse error: expected a JSON-RPC message.'));
      return;
    }
    const messages = (Array.isArray(body) ? body : [body]).slice(0, 20) as JsonRpcMessage[];
    const replies = (await Promise.all(messages.map((m) => handleMessage(m, getTours)))).filter(
      (r): r is object => r !== null
    );

    if (replies.length === 0) {
      res.status(202).end(); // only notifications/responses were sent
      return;
    }
    res.status(200).json(Array.isArray(body) ? replies : replies[0]);
  });
}

// ---------------------------------------------------------------------------
// Static deployment bundle
// ---------------------------------------------------------------------------

/**
 * Everything the PHP endpoint of the static deployment (public/mcp.php) needs
 * to answer the same JSON-RPC methods as registerMcpRoutes, precomputed from
 * the build-time catalogue. Departures stay raw so "upcoming" is decided at
 * request time; search filters are applied in PHP over the `search` fields.
 */
export function buildStaticMcpBundle(allTours: Tour[] = TOURS_DATA) {
  const tours = allTours.filter((t) => t.is_published !== false);
  const run = (name: string) => TOOLS_BY_NAME.get(name)!.run({}, tours);
  return {
    generatedAt: new Date().toISOString(),
    protocolVersions: SUPPORTED_PROTOCOL_VERSIONS,
    serverInfo: { name: SERVER_NAME, title: SITE_NAME, version: SERVER_VERSION, websiteUrl: absoluteUrl('/') },
    instructions: INSTRUCTIONS.replace(' (refreshed every minute)', ''),
    tools: TOOLS.map(({ name, title, description, inputSchema }) => ({
      name,
      title,
      description,
      inputSchema,
      annotations: { title, ...READ_ONLY },
    })),
    tours: tours.map((t) => {
      const { upcoming_departures: _drop, ...detail } = tourDetail(t);
      return {
        search: {
          slug: t.slug.toLowerCase(),
          is_day: t.tour_type === 'day',
          days: t.days,
          price: t.price_cents ? t.price_cents / 100 : null,
          countries: (t.countries || []).map((c) => c.toLowerCase().trim()),
          haystack: [t.title, t.summary, t.place, t.region, ...(t.themes || []), ...(t.countries || [])]
            .join(' ')
            .toLowerCase(),
        },
        summary: tourSummary(t),
        detail,
        max_pax: t.max_pax || null,
        departures: departureRecords(t),
      };
    }),
    results: {
      list_destinations: run('list_destinations'),
      get_company_info: run('get_company_info'),
    },
  };
}
