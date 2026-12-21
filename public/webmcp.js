/*
 * WebMCP: exposes the site's read-only tools to in-browser AI agents through
 * document.modelContext and/or navigator.modelContext. Each tool runs through
 * the site's MCP endpoint (/mcp, JSON-RPC tools/call), so results match the
 * remote MCP server.
 * Keep names, descriptions and schemas in step with server/mcpServer.ts.
 */
(function () {
  'use strict';

  var MCP_ENDPOINT = '/mcp';
  var READ_ONLY = { readOnlyHint: true };

  var TOOLS = [
    {
      name: 'search_tours',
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
          limit: { type: 'number', description: 'Maximum results (1–50, default 20).' }
        },
        additionalProperties: false
      }
    },
    {
      name: 'get_tour',
      description:
        'Full details of one tour by slug (from search_tours or a tour URL): description, day-by-day itinerary, ' +
        'inclusions, exclusions, group size, deposit and upcoming departure dates with seats left.',
      inputSchema: {
        type: 'object',
        properties: {
          slug: { type: 'string', description: 'Tour slug, e.g. "cappadocia-hiking-adventure", or the full tour URL.' }
        },
        required: ['slug'],
        additionalProperties: false
      }
    },
    {
      name: 'check_availability',
      description:
        'Bookable departures between two dates, optionally for one tour (slug) or one country, with seats left. ' +
        'Only departures with room for the whole party are returned. The window defaults to the next 90 days (at most 366). ' +
        'Seats and prices are confirmed at checkout on the booking URL.',
      inputSchema: {
        type: 'object',
        properties: {
          slug: { type: 'string', description: 'Tour slug or tour URL. Omit to search every tour.' },
          country: { type: 'string', description: 'Only tours in this country, e.g. "Jordan".' },
          from: { type: 'string', description: 'Earliest start date, YYYY-MM-DD (default today; past dates become today).' },
          to: { type: 'string', description: 'Latest start date, YYYY-MM-DD (default 90 days after "from").' },
          travelers: { type: 'number', description: 'Party size; departures with fewer seats left are skipped (default 1).' },
          limit: { type: 'number', description: 'Maximum departures returned (1–100, default 30).' }
        },
        additionalProperties: false
      }
    },
    {
      name: 'list_destinations',
      description: 'Countries Atlas Global Tours operates in, with the number of tours and the destination page URL.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false }
    },
    {
      name: 'get_company_info',
      description: 'Who Atlas Global Tours is and how to book or ask questions: email, phone, address, key pages.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false }
    }
  ];

  var rpcId = 0;

  function callTool(name, args) {
    return fetch(MCP_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: ++rpcId,
        method: 'tools/call',
        params: { name: name, arguments: args || {} }
      })
    })
      .then(function (res) {
        return res.json();
      })
      .then(function (msg) {
        if (msg && msg.error) {
          return { content: [{ type: 'text', text: 'Error: ' + msg.error.message }], isError: true };
        }
        return msg.result;
      })
      .catch(function (err) {
        return {
          content: [{ type: 'text', text: 'Error: could not reach ' + MCP_ENDPOINT + ' (' + (err && err.message) + ')' }],
          isError: true
        };
      });
  }

  function toWebMcpTool(def) {
    return {
      name: def.name,
      description: def.description,
      inputSchema: def.inputSchema,
      annotations: READ_ONLY,
      execute: function (args) {
        return callTool(def.name, args);
      }
    };
  }

  // Chrome exposes the API as document.modelContext; the W3C draft and some
  // agents/extensions use navigator.modelContext. Register on each one present.
  function modelContexts() {
    var found = [];
    var candidates = [
      typeof document !== 'undefined' ? document.modelContext : null,
      typeof navigator !== 'undefined' ? navigator.modelContext : null
    ];
    candidates.forEach(function (mc) {
      if (mc && found.indexOf(mc) === -1) found.push(mc);
    });
    return found;
  }

  var registered = []; // contexts already given the tools

  // Names registered on each context, shared with src/utils/webMcp.ts through
  // the same key, so the two never register one name twice: Chrome rejects a
  // duplicate with an InvalidStateError that surfaces as a page error.
  var REGISTRY_KEY = '__atlasWebMcpToolNames';

  function registeredNames(mc) {
    if (!(mc[REGISTRY_KEY] instanceof Set)) {
      try {
        Object.defineProperty(mc, REGISTRY_KEY, { value: new Set(), configurable: true });
      } catch (e) {
        return new Set();
      }
    }
    return mc[REGISTRY_KEY];
  }

  function registerOn(mc) {
    var tools = TOOLS.map(toWebMcpTool);
    var names = registeredNames(mc);
    try {
      if (typeof mc.registerTool === 'function') {
        tools.forEach(function (tool) {
          if (names.has(tool.name)) return;
          try {
            var result = mc.registerTool(tool);
            names.add(tool.name);
            // Chrome's native API returns a Promise that rejects on a duplicate name.
            if (result && typeof result.then === 'function') {
              result.then(null, function () {
                names.delete(tool.name);
              });
            }
          } catch (e) {
            /* already registered or unsupported by this host */
          }
        });
        return true;
      }
      if (typeof mc.provideContext === 'function' && names.size === 0) {
        mc.provideContext({ tools: tools });
        tools.forEach(function (tool) {
          names.add(tool.name);
        });
        return true;
      }
    } catch (e) {
      /* never let agent wiring break the page */
    }
    return false;
  }

  function register() {
    modelContexts().forEach(function (mc) {
      if (registered.indexOf(mc) === -1 && registerOn(mc)) registered.push(mc);
    });
    return registered.length > 0;
  }

  if (!register()) {
    // Some agents/extensions inject modelContext after the script runs.
    var tries = 0;
    var timer = setInterval(function () {
      if (register() || ++tries >= 20) clearInterval(timer);
    }, 250);
  }
  // Catch a context that appears late, e.g. the other of the two APIs.
  window.addEventListener('load', register);
})();
