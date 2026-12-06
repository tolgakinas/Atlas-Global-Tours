/**
 * WebMCP: expose read-only site tools to in-browser AI agents via
 * navigator.modelContext. The tools call the site's own MCP endpoint (/mcp),
 * so browser agents and remote MCP clients get identical answers.
 */

type ToolResult = { content: { type: 'text'; text: string }[]; isError?: boolean };

interface WebMcpTool {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  annotations?: Record<string, unknown>;
  execute: (input: Record<string, unknown>) => Promise<ToolResult>;
}

interface ModelContext {
  registerTool?: (tool: WebMcpTool) => unknown;
  provideContext?: (ctx: { tools: WebMcpTool[] }) => unknown;
}

async function callSiteTool(name: string, args: Record<string, unknown>): Promise<ToolResult> {
  try {
    const res = await fetch('/mcp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: Date.now(), method: 'tools/call', params: { name, arguments: args || {} } }),
    });
    const json = await res.json();
    if (json.error) return { content: [{ type: 'text', text: json.error.message }], isError: true };
    return json.result as ToolResult;
  } catch (err) {
    return { content: [{ type: 'text', text: `Request failed: ${(err as Error).message}` }], isError: true };
  }
}

const readOnly = { readOnlyHint: true };

const TOOLS: WebMcpTool[] = [
  {
    name: 'search_tours',
    description:
      'Search Atlas Global Tours small-group journeys and day tours by keyword, country, type (day or multi_day) and maximum price in USD. Returns titles, URLs, durations and starting prices.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Keywords, e.g. "Cappadocia hiking"' },
        country: { type: 'string', description: 'Country name, e.g. "Morocco"' },
        tour_type: { type: 'string', enum: ['day', 'multi_day'] },
        max_price_usd: { type: 'number' },
        limit: { type: 'integer', minimum: 1, maximum: 50 },
      },
    },
    annotations: readOnly,
    execute: (input) => callSiteTool('search_tours', input),
  },
  {
    name: 'get_tour',
    description: 'Get full details of one tour by slug: itinerary, inclusions, prices and upcoming departures.',
    inputSchema: { type: 'object', properties: { slug: { type: 'string' } }, required: ['slug'] },
    annotations: readOnly,
    execute: (input) => callSiteTool('get_tour', input),
  },
  {
    name: 'get_contact_info',
    description: 'Get the email, phone, WhatsApp and booking contact details for Atlas Global Tours.',
    inputSchema: { type: 'object', properties: {} },
    annotations: readOnly,
    execute: () => callSiteTool('get_contact_info', {}),
  },
  {
    name: 'open_tour_page',
    description: 'Navigate the current browser tab to a tour detail page so the user can see it and book.',
    inputSchema: { type: 'object', properties: { slug: { type: 'string' } }, required: ['slug'] },
    execute: async (input) => {
      const slug = String(input?.slug || '').replace(/[^a-zA-Z0-9_-]/g, '');
      if (!slug) return { content: [{ type: 'text', text: 'A tour slug is required.' }], isError: true };
      window.history.pushState({}, '', `/tours/${slug}`);
      window.dispatchEvent(new PopStateEvent('popstate'));
      return { content: [{ type: 'text', text: `Opened /tours/${slug}` }] };
    },
  },
];

export function registerWebMcpTools(): void {
  if (typeof navigator === 'undefined') return;
  const mc = (navigator as Navigator & { modelContext?: ModelContext }).modelContext;
  if (!mc) return;
  try {
    if (typeof mc.registerTool === 'function') {
      for (const tool of TOOLS) mc.registerTool(tool);
    } else if (typeof mc.provideContext === 'function') {
      mc.provideContext({ tools: TOOLS });
    }
  } catch (err) {
    console.warn('[WebMCP] tool registration failed', err);
  }
}
