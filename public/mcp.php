<?php
/**
 * Atlas Global Tours MCP server for Hostinger static hosting: read-only tour
 * search and availability over MCP Streamable HTTP (stateless JSON, no
 * sessions). Served at /mcp by the generated .htaccess.
 *
 * Port of server/mcp.ts (the Express version). Tool definitions, server info
 * and instructions come from mcp-data/server.json and the tours from
 * mcp-data/catalog.json, both written by scripts/build-static-seo.ts, so only
 * the tool logic below is duplicated. Keep it in step with callTool() in
 * server/mcp.ts; scripts/test-mcp.ts checks both answer alike.
 */

declare(strict_types=1);

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version, Last-Event-ID');
header('Access-Control-Expose-Headers: Mcp-Session-Id, Mcp-Protocol-Version');
header('Cache-Control: no-store');

const JSON_FLAGS = JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES;

final class ToolError extends Exception {}

function send(int $status, $payload = null): void
{
    http_response_code($status);
    if ($payload !== null) {
        header('Content-Type: application/json');
        echo json_encode($payload, JSON_FLAGS);
    }
    exit;
}

function rpc_error($id, int $code, string $message): array
{
    return ['jsonrpc' => '2.0', 'id' => $id, 'error' => ['code' => $code, 'message' => $message]];
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if ($method === 'OPTIONS') {
    send(204);
}
if ($method !== 'POST') {
    header('Allow: POST, OPTIONS');
    send(405, rpc_error(null, -32000, 'Use POST for MCP requests.'));
}

$raw = file_get_contents('php://input', false, null, 0, 262144);
$body = json_decode($raw === false ? '' : $raw, true);
if (json_last_error() !== JSON_ERROR_NONE) {
    send(400, rpc_error(null, -32700, 'Parse error'));
}
if (!is_array($body) || $body === []) {
    send(400, rpc_error(null, -32600, 'Invalid Request'));
}

$dataDir = __DIR__ . '/mcp-data';
$server = json_decode((string) @file_get_contents($dataDir . '/server.json'));
$catalog = json_decode((string) @file_get_contents($dataDir . '/catalog.json'), true);
if (!is_object($server) || !is_array($catalog)) {
    send(500, rpc_error(null, -32603, 'Internal error'));
}

$today = gmdate('Y-m-d');
$isBatch = array_keys($body) === range(0, count($body) - 1) && count($body) > 0;
$messages = $isBatch ? $body : [$body];

$responses = [];
foreach ($messages as $msg) {
    try {
        $r = handle_rpc($msg, $server, $catalog, $today);
    } catch (Throwable $e) {
        error_log('[MCP] request failed: ' . $e->getMessage());
        $r = rpc_error(is_array($msg) && isset($msg['id']) ? $msg['id'] : null, -32603, 'Internal error');
    }
    if ($r !== null) {
        $responses[] = $r;
    }
}
if (count($responses) === 0) {
    send(202);
}
send(200, $isBatch ? $responses : $responses[0]);

// ---------------------------------------------------------------------------
// JSON-RPC
// ---------------------------------------------------------------------------

function handle_rpc($msg, object $server, array $catalog, string $today): ?array
{
    if (!is_array($msg) || ($msg['jsonrpc'] ?? null) !== '2.0' || !isset($msg['method']) || !is_string($msg['method'])) {
        return rpc_error(is_array($msg) && array_key_exists('id', $msg) ? $msg['id'] : null, -32600, 'Invalid Request');
    }
    $isNotification = !array_key_exists('id', $msg);
    $id = $msg['id'] ?? null;
    $params = isset($msg['params']) && is_array($msg['params']) ? $msg['params'] : [];
    $m = $msg['method'];

    switch ($m) {
        case 'initialize':
            $requested = isset($params['protocolVersion']) && is_string($params['protocolVersion']) ? $params['protocolVersion'] : '';
            $versions = $server->protocolVersions;
            $info = $server->serverInfo;
            $result = [
                'protocolVersion' => in_array($requested, $versions, true) ? $requested : $versions[0],
                'capabilities' => ['tools' => ['listChanged' => false]],
                'serverInfo' => $info,
                'instructions' => $server->instructions,
            ];
            break;
        case 'ping':
            $result = new stdClass();
            break;
        case 'tools/list':
            $result = ['tools' => $server->tools];
            break;
        case 'tools/call':
            $name = isset($params['name']) && is_string($params['name']) ? $params['name'] : '';
            $known = array_map(static fn($t) => $t->name, $server->tools);
            if (!in_array($name, $known, true)) {
                return $isNotification ? null : rpc_error($id, -32602, 'Unknown tool: ' . $name);
            }
            $args = isset($params['arguments']) && is_array($params['arguments']) ? $params['arguments'] : [];
            try {
                $data = call_tool($catalog, $name, $args, $today, (string) $server->contactEmail);
                $result = [
                    'content' => [['type' => 'text', 'text' => json_encode($data, JSON_FLAGS)]],
                    'structuredContent' => $data,
                    'isError' => false,
                ];
            } catch (ToolError $e) {
                $result = ['content' => [['type' => 'text', 'text' => $e->getMessage()]], 'isError' => true];
            }
            break;
        default:
            if (strpos($m, 'notifications/') === 0) {
                return null;
            }
            return $isNotification ? null : rpc_error($id, -32601, 'Method not found: ' . $m);
    }
    return $isNotification ? null : ['jsonrpc' => '2.0', 'id' => $id, 'result' => $result];
}

// ---------------------------------------------------------------------------
// Tools (mirror of server/mcp.ts)
// ---------------------------------------------------------------------------

function fold(string $text): string
{
    static $map = [
        'ç' => 'c', 'ğ' => 'g', 'ı' => 'i', 'ö' => 'o', 'ş' => 's', 'ü' => 'u', 'â' => 'a', 'î' => 'i', 'û' => 'u',
        'á' => 'a', 'à' => 'a', 'ä' => 'a', 'é' => 'e', 'è' => 'e', 'ê' => 'e', 'ë' => 'e', 'í' => 'i', 'ó' => 'o',
        'ô' => 'o', 'ú' => 'u', 'ñ' => 'n',
    ];
    $out = mb_strtolower($text, 'UTF-8');
    $out = str_replace("i\u{0307}", 'i', $out);
    $out = strtr($out, $map);
    $out = trim((string) preg_replace('/[^a-z0-9]+/', ' ', $out));
    return (string) preg_replace('/\bturkey\b/', 'turkiye', $out);
}

/** Whole numbers as ints so JSON matches JavaScript (3000, not 3000.0). */
function num(float $v)
{
    return floor($v) === $v && abs($v) < 1e15 ? (int) $v : $v;
}

function add_days(string $iso, int $days): string
{
    $d = new DateTimeImmutable($iso . 'T00:00:00Z');
    return $d->modify(($days >= 0 ? '+' : '') . $days . ' days')->format('Y-m-d');
}

function arg_string(array $args, string $key): ?string
{
    if (!array_key_exists($key, $args) || $args[$key] === null || $args[$key] === '') {
        return null;
    }
    if (!is_string($args[$key])) {
        throw new ToolError("$key must be a string.");
    }
    return trim($args[$key]);
}

function arg_int(array $args, string $key, int $min, int $max, ?int $default): ?int
{
    if (!array_key_exists($key, $args) || $args[$key] === null || $args[$key] === '') {
        return $default;
    }
    $v = $args[$key];
    if (is_string($v) && is_numeric(trim($v))) {
        $v = trim($v) + 0;
    }
    if (!(is_int($v) || is_float($v)) || !is_finite((float) $v) || floor((float) $v) != $v || $v < $min || $v > $max) {
        throw new ToolError("$key must be a whole number from $min to $max.");
    }
    return (int) $v;
}

function arg_number(array $args, string $key): ?float
{
    if (!array_key_exists($key, $args) || $args[$key] === null || $args[$key] === '') {
        return null;
    }
    $v = $args[$key];
    if (is_string($v) && is_numeric(trim($v))) {
        $v = trim($v) + 0;
    }
    if (!(is_int($v) || is_float($v)) || !is_finite((float) $v) || $v < 0) {
        throw new ToolError("$key must be a number of 0 or more.");
    }
    return (float) $v;
}

function arg_date(array $args, string $key): ?string
{
    $v = arg_string($args, $key);
    if ($v === null) {
        return null;
    }
    if (!preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $v, $m) || !checkdate((int) $m[2], (int) $m[3], (int) $m[1])) {
        throw new ToolError("$key must be a date in YYYY-MM-DD format.");
    }
    return $v;
}

function seats_left(array $d): int
{
    return max(0, (int) $d['c'] - (int) $d['b']);
}

function is_open(array $d): bool
{
    return !in_array(strtolower((string) $d['st']), ['sold_out', 'cancelled', 'canceled', 'closed'], true);
}

function bookable(array $d, int $travelers, string $today): bool
{
    return $d['s'] >= $today && is_open($d) && seats_left($d) >= $travelers;
}

function departure_view(array $d, array $t, int $travelers, string $today): array
{
    return [
        'start_date' => $d['s'],
        'end_date' => $d['e'],
        'price_per_person' => num($d['p'] / 100),
        'total_price' => num(($d['p'] * $travelers) / 100),
        'currency' => $t['currency'],
        'seats_left' => seats_left($d),
        'status' => $d['st'],
        'bookable' => bookable($d, $travelers, $today),
    ];
}

function find_tour(array $catalog, ?string $slug): array
{
    if ($slug === null) {
        throw new ToolError('slug is required.');
    }
    $s = (string) preg_replace('#/$#', '', (string) preg_replace('#^/?tours/#', '', strtolower($slug)));
    foreach ($catalog['tours'] as $t) {
        if ($t['slug'] === $s) {
            return $t;
        }
    }
    throw new ToolError("No tour with slug \"$slug\". Use search_tours to find tour slugs.");
}

function matches_destination(array $t, array $catalog, string $destination): bool
{
    $want = fold($destination);
    if (in_array(strtolower($destination), $t['destinations'], true)) {
        return true;
    }
    foreach ($t['countries'] as $c) {
        if (fold($c) === $want) {
            return true;
        }
    }
    foreach ($catalog['destinations'] as $d) {
        if (in_array($d['id'], $t['destinations'], true) && (fold($d['name']) === $want || $d['id'] === str_replace(' ', '-', $want))) {
            return true;
        }
    }
    return false;
}

function search_score(array $t, array $tokens): int
{
    $itinerary = implode(' ', array_map(static fn($i) => $i['title'], $t['itinerary']));
    $fields = [
        [fold($t['title']), 3],
        [fold(implode(' ', array_merge($t['countries'], $t['destinations']))), 3],
        [fold(implode(' ', $t['themes'])), 2],
        [fold($t['summary'] . ' ' . $itinerary), 1],
    ];
    $score = 0;
    foreach ($tokens as $token) {
        $best = 0;
        foreach ($fields as [$text, $weight]) {
            if (strpos(' ' . $text . ' ', ' ' . $token) !== false && $weight > $best) {
                $best = $weight;
            }
        }
        if ($best === 0) {
            return 0;
        }
        $score += $best;
    }
    return $score;
}

function search_tours(array $catalog, array $args, string $today): array
{
    $query = arg_string($args, 'query');
    $destination = arg_string($args, 'destination');
    $type = arg_string($args, 'type');
    if ($type !== null && $type !== 'multi_day' && $type !== 'day') {
        throw new ToolError('type must be "multi_day" or "day".');
    }
    $minDays = arg_int($args, 'min_days', 1, 365, null);
    $maxDays = arg_int($args, 'max_days', 1, 365, null);
    $maxPrice = arg_number($args, 'max_price');
    $startDate = arg_date($args, 'start_date') ?? $today;
    $endDate = arg_date($args, 'end_date');
    $travelers = arg_int($args, 'travelers', 1, 10, 1);
    $limit = arg_int($args, 'limit', 1, 50, 10);
    $from = $startDate < $today ? $today : $startDate;
    if ($endDate !== null && $endDate < $from) {
        throw new ToolError('end_date must be on or after start_date and today.');
    }
    $dated = !empty($args['start_date']) || !empty($args['end_date']);

    $tokens = [];
    if ($query !== null) {
        foreach (explode(' ', fold($query)) as $w) {
            if (strlen($w) > 1) {
                $tokens[] = $w;
            }
        }
    }

    $results = [];
    foreach ($catalog['tours'] as $t) {
        if ($type !== null && $t['type'] !== $type) continue;
        if ($minDays !== null && $t['days'] < $minDays) continue;
        if ($maxDays !== null && $t['days'] > $maxDays) continue;
        if ($maxPrice !== null && ($t['price_from'] === null || $t['price_from'] > $maxPrice)) continue;
        if ($destination !== null && !matches_destination($t, $catalog, $destination)) continue;
        $score = count($tokens) ? search_score($t, $tokens) : 1;
        if ($score === 0) continue;
        $next = [];
        foreach ($t['departures'] as $d) {
            if ($d['s'] >= $from && ($endDate === null || $d['s'] <= $endDate) && bookable($d, $travelers, $today)) {
                $next[] = $d;
            }
        }
        if ($dated && count($next) === 0) continue;
        $results[] = ['score' => $score, 'tour' => $t, 'next' => array_slice($next, 0, 3)];
    }

    usort($results, static function ($a, $b) {
        if ($a['score'] !== $b['score']) return $b['score'] <=> $a['score'];
        $pa = $a['tour']['price_from'] ?? INF;
        $pb = $b['tour']['price_from'] ?? INF;
        if ($pa != $pb) return $pa <=> $pb;
        return strcmp($a['tour']['slug'], $b['tour']['slug']);
    });

    $out = [];
    foreach (array_slice($results, 0, $limit) as $r) {
        $t = $r['tour'];
        $out[] = [
            'slug' => $t['slug'],
            'title' => $t['title'],
            'type' => $t['type'],
            'duration' => $t['duration'],
            'price_from' => $t['price_from'] === null ? null : num((float) $t['price_from']),
            'currency' => $t['currency'],
            'countries' => $t['countries'],
            'summary' => $t['summary'],
            'url' => $t['url'],
            'next_departures' => array_map(static fn($d) => departure_view($d, $t, $travelers, $today), $r['next']),
        ];
    }
    return ['total' => count($results), 'results' => $out];
}

function get_tour(array $catalog, array $args, string $today): array
{
    $t = find_tour($catalog, arg_string($args, 'slug'));
    $next = [];
    foreach ($t['departures'] as $d) {
        if (bookable($d, 1, $today)) {
            $next[] = departure_view($d, $t, 1, $today);
            if (count($next) === 5) break;
        }
    }
    unset($t['departures']);
    if ($t['price_from'] !== null) {
        $t['price_from'] = num((float) $t['price_from']);
    }
    $t['next_departures'] = $next;
    return $t;
}

function check_availability(array $catalog, array $args, string $today, string $contactEmail): array
{
    $t = find_tour($catalog, arg_string($args, 'slug'));
    $travelers = arg_int($args, 'travelers', 1, 10, 1);
    $requestedStart = arg_date($args, 'start_date') ?? $today;
    $from = $requestedStart < $today ? $today : $requestedStart;
    $to = arg_date($args, 'end_date') ?? add_days($from, 60);
    if ($to < $from) {
        throw new ToolError('end_date must be on or after start_date and today.');
    }
    if ($to > add_days($from, 366)) {
        throw new ToolError('The date range can be at most 366 days.');
    }
    $max = $t['group_size']['max'];
    if ($max !== null && $travelers > $max) {
        throw new ToolError("{$t['title']} takes at most $max travelers per departure. For larger groups contact $contactEmail.");
    }

    $inRange = [];
    foreach ($t['departures'] as $d) {
        if ($d['s'] >= $from && $d['s'] <= $to) {
            $inRange[] = $d;
        }
    }
    $shown = array_slice($inRange, 0, 60);
    $bookableCount = 0;
    foreach ($inRange as $d) {
        if (bookable($d, $travelers, $today)) $bookableCount++;
    }
    return [
        'slug' => $t['slug'],
        'title' => $t['title'],
        'travelers' => $travelers,
        'from' => $from,
        'to' => $to,
        'operating_days' => $t['operating_days'],
        'departure_count' => count($inRange),
        'bookable_count' => $bookableCount,
        'truncated' => count($inRange) > count($shown),
        'departures' => array_map(static fn($d) => departure_view($d, $t, $travelers, $today), $shown),
        'booking_url' => $t['booking_url'],
        'note' => 'Seats reflect the published schedule and are confirmed at checkout.',
    ];
}

function list_destinations(array $catalog): array
{
    return [
        'destinations' => array_map(static fn($d) => [
            'id' => $d['id'],
            'name' => $d['name'],
            'continent' => $d['continent'],
            'subtitle' => $d['subtitle'],
            'tour_count' => count($d['tours']),
            'url' => $d['url'],
        ], $catalog['destinations']),
    ];
}

function call_tool(array $catalog, string $name, array $args, string $today, string $contactEmail): array
{
    switch ($name) {
        case 'search_tours':
            return search_tours($catalog, $args, $today);
        case 'get_tour':
            return get_tour($catalog, $args, $today);
        case 'check_availability':
            return check_availability($catalog, $args, $today, $contactEmail);
        case 'list_destinations':
            return list_destinations($catalog);
        default:
            throw new ToolError("Unknown tool \"$name\".");
    }
}
