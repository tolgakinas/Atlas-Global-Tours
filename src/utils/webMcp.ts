/**
 * WebMCP integration (Chrome `document.modelContext` / W3C draft
 * `navigator.modelContext` API).
 *
 * Registers read-only discovery and navigation tools on page load so in-browser
 * AI agents can search Atlas Global Tours itineraries, inspect departures, list
 * destinations, read company policies, and navigate the app directly.
 *
 * Safe in all browsers: no-ops cleanly when neither API is present.
 */
import {
  DESTINATION_COUNTRIES,
  TOURS_DATA,
  tourMatchesCountry,
  type Tour,
} from '../data/toursData';
import { loadTourDetails } from '../data/tourDetails';
import { destinationCountriesWithTours } from '../seo/routeMeta';
import {
  CONTACT_EMAIL,
  CONTACT_PHONE,
  POSTAL_ADDRESS,
  SITE_NAME,
  SOCIAL_PROFILES,
  absoluteUrl,
} from '../seo/siteConfig';

export interface WebMcpToolAnnotations {
  readOnlyHint?: boolean;
  destructiveHint?: boolean;
  idempotentHint?: boolean;
  openWorldHint?: boolean;
}

export interface WebMcpToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  annotations?: WebMcpToolAnnotations;
  execute: (input: Record<string, unknown>, client?: unknown) => Promise<unknown> | unknown;
}

export interface NavigatorModelContext {
  /** Chrome's native API returns a Promise that rejects on a duplicate name. */
  registerTool?: (
    tool: WebMcpToolDefinition,
    options?: { signal?: AbortSignal },
  ) => void | (() => void) | Promise<unknown>;
  unregisterTool?: (name: string) => void;
  provideContext?: (options: { tools: WebMcpToolDefinition[] }) => void;
  clearContext?: () => void;
}

declare global {
  interface Navigator {
    readonly modelContext?: NavigatorModelContext;
  }
  interface Document {
    readonly modelContext?: NavigatorModelContext;
  }
}

// Allow W3C declarative WebMCP HTML attributes in JSX without TypeScript errors
declare module 'react' {
  interface FormHTMLAttributes<T> {
    toolname?: string;
    tooldescription?: string;
    toolautosubmit?: string | boolean;
  }
  interface InputHTMLAttributes<T> {
    toolparamdescription?: string;
    toolparamtitle?: string;
  }
  interface SelectHTMLAttributes<T> {
    toolparamdescription?: string;
    toolparamtitle?: string;
  }
  interface TextareaHTMLAttributes<T> {
    toolparamdescription?: string;
    toolparamtitle?: string;
  }
}

export interface WebMcpAppBridge {
  getTours: () => Tour[];
  navigate: (path: string) => void;
  setSearchQuery?: (query: string) => void;
  selectContinent?: (continent: string) => void;
  selectCountry?: (country: string, continent?: string) => void;
}

let bridge: WebMcpAppBridge = {
  getTours: () => TOURS_DATA,
  navigate: (path: string) => {
    if (typeof window === 'undefined') return;
    const safePath = sanitizeInternalPath(path);
    if (!safePath) return;
    window.history.pushState({}, '', safePath);
    window.dispatchEvent(new PopStateEvent('popstate'));
  },
};

/** Tool names already registered, per model context (document and/or navigator). */
/**
 * Names registered on each context. The set lives on the context itself under
 * REGISTRY_KEY so public/webmcp.js (which uses the same key) and this module
 * never register the same name twice: Chrome rejects a duplicate name with an
 * InvalidStateError that would otherwise surface as a page error.
 */
const REGISTRY_KEY = '__atlasWebMcpToolNames';

function registeredNames(mc: NavigatorModelContext): Set<string> {
  const holder = mc as NavigatorModelContext & { [REGISTRY_KEY]?: Set<string> };
  if (!(holder[REGISTRY_KEY] instanceof Set)) {
    try {
      Object.defineProperty(holder, REGISTRY_KEY, { value: new Set<string>(), configurable: true });
    } catch {
      return new Set<string>();
    }
  }
  return holder[REGISTRY_KEY] as Set<string>;
}
let loadListenerAttached = false;

function sanitizeInternalPath(raw: string): string | null {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;
  // Accept full same-origin URLs by extracting pathname
  let candidate = trimmed;
  if (/^https?:\/\//i.test(candidate)) {
    try {
      const parsed = new URL(candidate);
      candidate = parsed.pathname || '/';
    } catch {
      return null;
    }
  }
  if (!candidate.startsWith('/')) candidate = `/${candidate}`;
  if (candidate.startsWith('//') || candidate.includes('..') || !/^\/[a-zA-Z0-9/_-]*$/.test(candidate)) {
    return null;
  }
  return candidate;
}

function plainText(raw: string | undefined | null, max = 500): string {
  let text = (raw || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
  if (text.length > max) {
    text = `${text.slice(0, max - 1).replace(/\s+\S*$/, '')}…`;
  }
  return text;
}

function formatMoney(cents: number | null | undefined, currency: string | undefined) {
  if (!cents) return null;
  return {
    amount: Math.round(cents) / 100,
    currency: (currency || 'USD').toUpperCase(),
  };
}

function getPublishedTours(): Tour[] {
  return (bridge.getTours() || TOURS_DATA).filter((t) => t.is_published !== false);
}

function summarizeTour(tour: Tour) {
  return {
    slug: tour.slug,
    title: tour.title,
    url: absoluteUrl(`/tours/${tour.slug}`),
    booking_url: absoluteUrl(`/tours/${tour.slug}/book`),
    type: tour.tour_type === 'day' ? 'day_tour' : 'multi_day',
    days: tour.tour_type === 'day' ? null : tour.days,
    duration_hours: tour.tour_type === 'day' ? tour.duration_hours : null,
    countries: tour.countries || [],
    price_from: formatMoney(tour.price_cents, tour.currency),
    difficulty: tour.difficulty || null,
    themes: tour.themes || [],
    max_group_size: tour.max_pax || 10,
    summary: plainText(tour.summary, 280),
  };
}

function buildWebMcpTools(): WebMcpToolDefinition[] {
  return [
    {
      name: 'search_tours',
      description:
        'Search published Atlas Global Tours small-group multi-day journeys and guided day excursions by keyword, country, continent, tour type, maximum length in days, or maximum price per person.',
      inputSchema: {
        type: 'object',
        properties: {
          query: {
            type: 'string',
            description: 'Keywords to match against tour title, summary, region, countries, or themes (e.g. "Cappadocia", "rail", "hiking").',
          },
          country: {
            type: 'string',
            description: 'Country name to filter by (e.g. "Türkiye", "Egypt", "Jordan", "Vietnam").',
          },
          continent: {
            type: 'string',
            enum: ['Europe', 'Asia', 'Africa'],
            description: 'Continent to filter by.',
          },
          tour_type: {
            type: 'string',
            enum: ['multi_day', 'day_tour'],
            description: 'Filter for multi-day expeditions or single-day excursions.',
          },
          max_days: {
            type: 'number',
            description: 'Maximum tour duration in days (applies to multi-day tours).',
          },
          max_price: {
            type: 'number',
            description: 'Maximum starting price per person in the tour currency.',
          },
          limit: {
            type: 'number',
            description: 'Maximum number of tours to return (1-50, default 15).',
          },
          open_results: {
            type: 'boolean',
            description: 'If true, navigate the browser page to display the matching tours.',
          },
        },
        additionalProperties: false,
      },
      annotations: { readOnlyHint: true, idempotentHint: true, destructiveHint: false, openWorldHint: false },
      execute: (rawInput) => {
        const input = rawInput && typeof rawInput === 'object' ? rawInput : {};
        const query = typeof input.query === 'string' ? input.query.trim().toLowerCase() : '';
        const country = typeof input.country === 'string' ? input.country.trim() : '';
        const continent = typeof input.continent === 'string' ? input.continent.trim() : '';
        const tourType = typeof input.tour_type === 'string' ? input.tour_type.trim() : '';
        const maxDays = typeof input.max_days === 'number' && Number.isFinite(input.max_days) ? input.max_days : undefined;
        const maxPrice = typeof input.max_price === 'number' && Number.isFinite(input.max_price) ? input.max_price : undefined;
        const limitRaw = typeof input.limit === 'number' && Number.isFinite(input.limit) ? input.limit : 15;
        const limit = Math.min(50, Math.max(1, Math.floor(limitRaw)));
        const terms = query ? query.split(/\s+/).filter(Boolean) : [];

        const matches = getPublishedTours().filter((t) => {
          if (tourType === 'day_tour' && t.tour_type !== 'day') return false;
          if (tourType === 'multi_day' && t.tour_type === 'day') return false;
          if (country && !tourMatchesCountry(t, country)) return false;
          if (continent) {
            const matchingCountries = DESTINATION_COUNTRIES.filter(
              (c) => c.continent.toLowerCase() === continent.toLowerCase()
            );
            const inContinent = matchingCountries.some((c) => tourMatchesCountry(t, c.name, c.continent));
            if (!inContinent && !(t.continent || '').toLowerCase().includes(continent.toLowerCase())) {
              return false;
            }
          }
          if (maxDays != null && t.tour_type !== 'day' && t.days > maxDays) return false;
          if (maxPrice != null && t.price_cents > 0 && t.price_cents / 100 > maxPrice) return false;
          if (terms.length > 0) {
            const haystack = [t.title, t.summary, t.place, t.region, ...(t.themes || []), ...(t.countries || [])]
              .join(' ')
              .toLowerCase();
            if (!terms.every((term) => haystack.includes(term))) return false;
          }
          return true;
        });

        if (input.open_results === true) {
          if (query && bridge.setSearchQuery) bridge.setSearchQuery(query);
          if (tourType === 'day_tour') {
            bridge.navigate('/day-tours');
          } else if (country && bridge.selectCountry) {
            bridge.selectCountry(country, continent || undefined);
          } else if (continent && bridge.selectContinent) {
            bridge.selectContinent(continent);
          } else {
            bridge.navigate('/tours');
          }
        }

        return {
          total: matches.length,
          tours: matches.slice(0, limit).map(summarizeTour),
        };
      },
    },
    {
      name: 'get_tour_details',
      description:
        'Retrieve full details for a single Atlas Global Tours itinerary by slug or tour URL, including day-by-day schedule, inclusions, exclusions, group size, pricing, and upcoming departure dates with seats remaining.',
      inputSchema: {
        type: 'object',
        properties: {
          slug: {
            type: 'string',
            description: 'Tour slug (e.g. "cappadocia-hiking-adventure") or full tour page URL.',
          },
          open_page: {
            type: 'boolean',
            description: 'If true, navigate the browser to this tour detail page.',
          },
        },
        required: ['slug'],
        additionalProperties: false,
      },
      annotations: { readOnlyHint: true, idempotentHint: true, destructiveHint: false, openWorldHint: false },
      execute: async (rawInput) => {
        const input = rawInput && typeof rawInput === 'object' ? rawInput : {};
        const rawSlug = typeof input.slug === 'string' ? input.slug.trim() : '';
        if (!rawSlug) {
          return { error: 'A tour slug is required. Call search_tours first to find available slugs.' };
        }
        const slug = rawSlug.replace(/[?#].*$/, '').replace(/\/+$/, '').split('/').pop()!.toLowerCase();
        // The itinerary and inclusions load separately; then let the app pass its updated tours on.
        await loadTourDetails().catch(() => {});
        await new Promise((resolve) => setTimeout(resolve, 0));
        const tour = getPublishedTours().find((t) => t.slug.toLowerCase() === slug);
        if (!tour) {
          return { error: `No published tour found with slug "${slug}". Call search_tours to browse available tours.` };
        }

        if (input.open_page === true) {
          bridge.navigate(`/tours/${tour.slug}`);
        }

        const today = new Date().toISOString().slice(0, 10);
        const upcomingDepartures = (tour.departuresList || [])
          .filter((d) => d.start_date && d.start_date >= today)
          .sort((a, b) => a.start_date.localeCompare(b.start_date))
          .slice(0, 12)
          .map((d) => {
            const seatsLeft = d.capacity == null ? null : Math.max(0, d.capacity - (d.seats_booked || 0));
            return {
              start_date: d.start_date,
              end_date: d.end_date || null,
              price: formatMoney(d.price_cents || tour.price_cents, tour.currency),
              status: seatsLeft === 0 ? 'sold_out' : d.status || 'available',
              seats_left: seatsLeft,
            };
          });

        return {
          ...summarizeTour(tour),
          description: plainText(tour.description || tour.summary, 3000),
          nights: tour.tour_type === 'day' ? null : tour.nights,
          deposit: formatMoney(tour.deposit_cents, tour.currency),
          min_group_size: tour.min_pax || 1,
          activity_level: tour.activity_level || null,
          best_time: tour.best_time || null,
          meeting_point: tour.meeting_point || null,
          includes: (tour.includes || []).map((item) => plainText(item, 200)),
          excludes: (tour.excludes || []).map((item) => plainText(item, 200)),
          itinerary: (tour.daysList || [])
            .slice()
            .sort((a, b) => a.day_number - b.day_number)
            .map((d) => ({
              day: d.day_number,
              title: plainText(d.title, 200),
              description: plainText(d.body, 600),
            })),
          upcoming_departures: upcomingDepartures,
        };
      },
    },
    {
      name: 'list_destinations',
      description:
        'List countries where Atlas Global Tours operates small-group tours and day excursions, with multi-day and day tour counts and destination page URLs.',
      inputSchema: {
        type: 'object',
        properties: {
          continent: {
            type: 'string',
            enum: ['Europe', 'Asia', 'Africa'],
            description: 'Optional continent filter.',
          },
        },
        additionalProperties: false,
      },
      annotations: { readOnlyHint: true, idempotentHint: true, destructiveHint: false, openWorldHint: false },
      execute: (rawInput) => {
        const input = rawInput && typeof rawInput === 'object' ? rawInput : {};
        const continent = typeof input.continent === 'string' ? input.continent.trim().toLowerCase() : '';
        const tours = getPublishedTours();
        const destinations = destinationCountriesWithTours(tours)
          .filter((c) => !continent || c.continent.toLowerCase() === continent)
          .map((c) => {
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
          });
        return { total: destinations.length, destinations };
      },
    },
    {
      name: 'get_company_info',
      description:
        'Get Atlas Global Tours company overview, small-group policies, booking cutoffs, payment plans, legal pages, and direct contact information.',
      inputSchema: {
        type: 'object',
        properties: {},
        additionalProperties: false,
      },
      annotations: { readOnlyHint: true, idempotentHint: true, destructiveHint: false, openWorldHint: false },
      execute: () => ({
        name: SITE_NAME,
        legal_name: 'AGT Group LLC',
        founded: 2012,
        membership: 'American Society of Travel Advisors (ASTA)',
        max_group_size: 10,
        guides: '100% licensed local guides',
        booking_policies: {
          day_tour_cutoff_hours: 48,
          multi_day_cutoff_days: 7,
          deposit_percent: 10,
          full_payment_multi_day_discount_percent: 5,
        },
        contact: {
          email: CONTACT_EMAIL,
          phone: CONTACT_PHONE,
          address: POSTAL_ADDRESS,
        },
        pages: {
          home: absoluteUrl('/'),
          multi_day_tours: absoluteUrl('/tours'),
          day_tours: absoluteUrl('/day-tours'),
          journal: absoluteUrl('/blog'),
          about: absoluteUrl('/about'),
          contact: absoluteUrl('/contact'),
          travel_advisors: absoluteUrl('/advisor'),
          terms: absoluteUrl('/terms'),
          privacy: absoluteUrl('/privacy'),
        },
        social_profiles: SOCIAL_PROFILES,
      }),
    },
    {
      name: 'navigate_to_page',
      description:
        'Navigate the current browser tab to a page on Atlas Global Tours (such as "/tours", "/day-tours", "/blog", "/about", "/contact", "/terms", "/privacy", or "/tours/<slug>").',
      inputSchema: {
        type: 'object',
        properties: {
          path: {
            type: 'string',
            description: 'Site-relative path to open (e.g. "/tours", "/day-tours", "/about", "/contact", "/tours/eastern-turkiye-by-rail").',
          },
        },
        required: ['path'],
        additionalProperties: false,
      },
      annotations: { readOnlyHint: false, idempotentHint: true, destructiveHint: false, openWorldHint: false },
      execute: (rawInput) => {
        const input = rawInput && typeof rawInput === 'object' ? rawInput : {};
        const rawPath = typeof input.path === 'string' ? input.path : '';
        const safePath = sanitizeInternalPath(rawPath);
        if (!safePath) {
          return { ok: false, error: 'Invalid path. Provide a site-relative path starting with "/".' };
        }
        bridge.navigate(safePath);
        return { ok: true, navigated_to: safePath, url: absoluteUrl(safePath) };
      },
    },
  ];
}

/** Update the live React state/router callbacks backing registered WebMCP tools. */
export function updateWebMcpBridge(next: Partial<WebMcpAppBridge>): void {
  bridge = { ...bridge, ...next };
  // Also re-check registration in case the host agent injected modelContext after initial module load
  registerWebMcpTools();
}

/**
 * The WebMCP contexts present on this page. Chrome exposes the API as
 * `document.modelContext`; the W3C draft and some agents/extensions use
 * `navigator.modelContext`. When both point at the same object it is listed once.
 */
function modelContexts(): NavigatorModelContext[] {
  const candidates = [
    typeof document !== 'undefined' ? document.modelContext : undefined,
    typeof navigator !== 'undefined' ? navigator.modelContext : undefined,
  ];
  const found: NavigatorModelContext[] = [];
  for (const mc of candidates) {
    if (mc && !found.includes(mc)) found.push(mc);
  }
  return found;
}

/** Register the tools on one context; true if it now holds them. */
function registerOn(mc: NavigatorModelContext, tools: WebMcpToolDefinition[]): boolean {
  const names = registeredNames(mc);

  if (typeof mc.registerTool === 'function') {
    for (const tool of tools) {
      if (names.has(tool.name)) continue;
      try {
        const result = mc.registerTool(tool);
        names.add(tool.name);
        if (result && typeof (result as Promise<unknown>).then === 'function') {
          (result as Promise<unknown>).catch(() => {
            // Rejected (e.g. duplicate name): drop the name so a later call can retry.
            names.delete(tool.name);
          });
        }
      } catch {
        // Ignore duplicate or unsupported tool registration errors from host shims
      }
    }
    return names.size > 0;
  }

  if (typeof mc.provideContext === 'function' && names.size === 0) {
    try {
      mc.provideContext({ tools });
      tools.forEach((t) => names.add(t.name));
      return true;
    } catch {
      return false;
    }
  }

  return names.size > 0;
}

/**
 * Register Atlas Global Tours WebMCP tools with `document.modelContext` and/or
 * `navigator.modelContext`, whichever exist.
 * Idempotent: safe to call on initial page load and again after hydration.
 */
export function registerWebMcpTools(): boolean {
  // Re-check once the page has loaded, for a context an agent injects late.
  if (typeof window !== 'undefined' && !loadListenerAttached) {
    loadListenerAttached = true;
    window.addEventListener('load', () => {
      registerWebMcpTools();
    }, { once: true });
  }

  const contexts = modelContexts();
  if (contexts.length === 0) return false;

  const tools = buildWebMcpTools();
  let anyRegistered = false;
  for (const mc of contexts) {
    if (registerOn(mc, tools)) anyRegistered = true;
  }
  return anyRegistered;
}
