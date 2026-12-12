/**
 * Checks the MCP server end to end with the official MCP SDK client, and
 * (with two URLs) that the Express and PHP servers give the same answers.
 *
 *   tsx scripts/test-mcp.ts http://localhost:3000/mcp
 *   tsx scripts/test-mcp.ts http://localhost:3000/mcp http://localhost:8088/mcp
 */
import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

const [primary, secondary] = process.argv.slice(2);
if (!primary) {
  console.error('usage: tsx scripts/test-mcp.ts <mcp-url> [second-mcp-url]');
  process.exit(2);
}

const today = new Date().toISOString().slice(0, 10);
const plus = (days: number) => {
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

/** Tool calls used for both the SDK check and the parity check. */
const CALLS: Array<{ name: string; arguments: Record<string, unknown>; expectError?: boolean }> = [
  { name: 'list_destinations', arguments: {} },
  { name: 'search_tours', arguments: {} },
  { name: 'search_tours', arguments: { query: 'Cappadocia hiking' } },
  { name: 'search_tours', arguments: { query: 'food tour turkey', limit: 3 } },
  { name: 'search_tours', arguments: { destination: 'Türkiye', type: 'day', limit: 50 } },
  { name: 'search_tours', arguments: { destination: 'jordan' } },
  { name: 'search_tours', arguments: { max_price: 2500, min_days: 5, max_days: 8 } },
  { name: 'search_tours', arguments: { start_date: plus(30), end_date: plus(40), travelers: 4 } },
  { name: 'search_tours', arguments: { query: 'zzzz-no-match' } },
  { name: 'search_tours', arguments: { type: 'cruise' }, expectError: true },
  { name: 'search_tours', arguments: { travelers: '3' } },
  { name: 'search_tours', arguments: { limit: 2.5 }, expectError: true },
  { name: 'get_tour', arguments: { slug: 'immersive-jordan' } },
  { name: 'get_tour', arguments: { slug: '/tours/cappadocia-hiking-adventure/' } },
  { name: 'get_tour', arguments: { slug: 'nope' }, expectError: true },
  { name: 'check_availability', arguments: { slug: 'immersive-jordan' } },
  { name: 'check_availability', arguments: { slug: 'istanbul-topkapi-palace-and-harem-guided-tour', start_date: plus(7), end_date: plus(10), travelers: 2 } },
  { name: 'check_availability', arguments: { slug: 'immersive-egypt', start_date: plus(1), end_date: plus(300) } },
  { name: 'check_availability', arguments: { slug: 'immersive-jordan', end_date: plus(800) }, expectError: true },
  { name: 'check_availability', arguments: { slug: 'immersive-jordan', start_date: '2027-02-30' }, expectError: true },
  { name: 'check_availability', arguments: { slug: 'immersive-jordan', travelers: 11 }, expectError: true },
];

async function sdkCheck(url: string) {
  const client = new Client({ name: 'atlas-mcp-test', version: '1.0.0' });
  await client.connect(new StreamableHTTPClientTransport(new URL(url)));
  const info = client.getServerVersion();
  assert.equal(info?.name, 'atlas-global-tours');
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map((t) => t.name).sort(), ['check_availability', 'get_tour', 'list_destinations', 'search_tours']);
  await client.ping();

  for (const call of CALLS) {
    const res: any = await client.callTool(call);
    assert.equal(!!res.isError, !!call.expectError, `${call.name} ${JSON.stringify(call.arguments)}: ${res.content?.[0]?.text}`);
    if (!call.expectError) assert.ok(res.structuredContent, `${call.name} has structuredContent`);
  }

  const search: any = await client.callTool({ name: 'search_tours', arguments: { query: 'Petra' } });
  assert.ok(search.structuredContent.results.some((r: any) => r.slug === 'immersive-jordan'), 'Petra finds the Jordan tour');
  const avail: any = await client.callTool({ name: 'check_availability', arguments: { slug: 'immersive-jordan', travelers: 2 } });
  const s = avail.structuredContent;
  assert.ok(s.departures.length > 0 && s.departures.every((d: any) => d.start_date >= today), 'future departures only');
  assert.equal(s.departures[0].total_price, s.departures[0].price_per_person * 2);
  await client.close();
  console.log(`SDK check passed: ${url} (${info?.name} ${info?.version}, ${tools.length} tools, ${CALLS.length + 2} calls)`);
}

async function rpc(url: string, body: unknown): Promise<{ status: number; json: unknown }> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, json: text ? JSON.parse(text) : null };
}

async function parityCheck(a: string, b: string) {
  const requests: unknown[] = [
    { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } } },
    { jsonrpc: '2.0', id: 2, method: 'initialize', params: { protocolVersion: '1999-01-01' } },
    { jsonrpc: '2.0', method: 'notifications/initialized' },
    { jsonrpc: '2.0', id: 'p', method: 'ping' },
    { jsonrpc: '2.0', id: 3, method: 'tools/list' },
    { jsonrpc: '2.0', id: 4, method: 'resources/list' },
    { jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'book_tour', arguments: {} } },
    { jsonrpc: '1.0', id: 6, method: 'ping' },
    [{ jsonrpc: '2.0', id: 7, method: 'ping' }, { jsonrpc: '2.0', method: 'notifications/initialized' }, { jsonrpc: '2.0', id: 8, method: 'tools/list' }],
    [],
    '{not json',
    ...CALLS.map((c, i) => ({ jsonrpc: '2.0', id: 100 + i, method: 'tools/call', params: c })),
  ];
  let n = 0;
  for (const req of requests) {
    const [ra, rb] = await Promise.all([rpc(a, req), rpc(b, req)]);
    assert.deepEqual(rb, ra, `responses differ for ${JSON.stringify(req).slice(0, 120)}`);
    n++;
  }
  console.log(`Parity check passed: ${n} requests answered identically by both servers`);
}

await sdkCheck(primary);
if (secondary) {
  await sdkCheck(secondary);
  await parityCheck(primary, secondary);
}
