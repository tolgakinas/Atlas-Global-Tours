<?php
/**
 * Public, read-only MCP endpoint (Streamable HTTP, JSON responses) for the
 * static Hostinger deployment, where the Express server in server/mcpServer.ts
 * does not run. .htaccess routes /mcp here; the Vite build copies this file to
 * dist/mcp.php and writes the catalogue it serves to dist/mcp-data.json
 * (buildStaticMcpBundle in server/mcpServer.ts).
 *
 * Stateless: no sessions, no auth, no writes, no database. Keep the behaviour
 * in step with handleMessage() in server/mcpServer.ts.
 */

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Accept, Mcp-Protocol-Version, Mcp-Session-Id');
header('Access-Control-Expose-Headers: Mcp-Protocol-Version');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function send_json($status, $payload) {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}

function rpc_result($id, $result) {
    return array('jsonrpc' => '2.0', 'id' => $id, 'result' => $result);
}

function rpc_error($id, $code, $message) {
    return array('jsonrpc' => '2.0', 'id' => $id, 'error' => array('code' => $code, 'message' => $message));
}

$method = isset($_SERVER['REQUEST_METHOD']) ? $_SERVER['REQUEST_METHOD'] : 'GET';
if ($method === 'OPTIONS') {
    http_response_code(204);
    exit;
}
if ($method !== 'POST') {
    header('Allow: POST, OPTIONS');
    send_json(405, rpc_error(null, -32000, 'Method not allowed. Use POST.'));
}

$raw = file_get_contents('php://input', false, null, 0, 65537);
if ($raw === false || strlen($raw) > 65536) {
    send_json(413, rpc_error(null, -32600, 'Request body too large.'));
}

$catalogue = (string) @file_get_contents(__DIR__ . '/mcp-data.json');
$data = json_decode($catalogue, true);
if (!is_array($data)) {
    send_json(500, rpc_error(null, -32603, 'Internal error: catalogue unavailable.'));
}

$header_version = isset($_SERVER['HTTP_MCP_PROTOCOL_VERSION']) ? trim($_SERVER['HTTP_MCP_PROTOCOL_VERSION']) : '';
if ($header_version !== '' && !in_array($header_version, $data['protocolVersions'], true)) {
    send_json(400, rpc_error(null, -32600, 'Unsupported MCP-Protocol-Version: ' . $header_version));
}

$body = json_decode($raw, true);
if (json_last_error() !== JSON_ERROR_NONE) {
    send_json(400, rpc_error(null, -32700, 'Parse error: body is not valid JSON.'));
}
if (!is_array($body) || count($body) === 0) {
    send_json(400, rpc_error(null, -32700, 'Parse error: expected a JSON-RPC message.'));
}

$is_batch = array_keys($body) === range(0, count($body) - 1);
$messages = array_slice($is_batch ? $body : array($body), 0, 20);

class ToolInputError extends Exception {}

function opt_string($args, $key, $max = 200) {
    if (!array_key_exists($key, $args) || $args[$key] === null || $args[$key] === '') return null;
    if (!is_string($args[$key])) throw new ToolInputError('"' . $key . '" must be a string.');
    return mb_substr(trim($args[$key]), 0, $max, 'UTF-8');
}

function opt_number($args, $key) {
    if (!array_key_exists($key, $args) || $args[$key] === null || $args[$key] === '') return null;
    $v = $args[$key];
    if (!is_int($v) && !is_float($v) && !(is_string($v) && is_numeric($v))) {
        throw new ToolInputError('"' . $key . '" must be a non-negative number.');
    }
    $n = (float) $v;
    if (!is_finite($n) || $n < 0) throw new ToolInputError('"' . $key . '" must be a non-negative number.');
    return $n;
}

function lower($s) {
    return mb_strtolower($s, 'UTF-8');
}

/** Mirrors tourMatchesCountry() in src/data/toursData.ts. */
function country_matches($countries, $name) {
    $target = trim(lower($name));
    foreach ($countries as $c) {
        if ($target === 'türkiye' || $target === 'turkey') {
            if ($c === 'türkiye' || $c === 'turkey') return true;
            continue;
        }
        if ($c === $target) return true;
        if (strpos($target, 'bosnia') !== false && strpos($c, 'bosnia') !== false) return true;
        if (strpos($target, 'emirates') !== false && (strpos($c, 'emirates') !== false || $c === 'uae')) return true;
    }
    return false;
}

function upcoming_departures($tour, $limit = 12) {
    $today = gmdate('Y-m-d');
    $list = array();
    foreach ($tour['departures'] as $d) {
        if ($d['start_date'] >= $today) $list[] = $d;
    }
    usort($list, function ($a, $b) { return strcmp($a['start_date'], $b['start_date']); });
    $out = array();
    foreach (array_slice($list, 0, $limit) as $d) {
        $seats = $d['capacity'] === null ? null : max(0, $d['capacity'] - $d['seats_booked']);
        $out[] = array(
            'start_date' => $d['start_date'],
            'end_date' => $d['end_date'],
            'price' => $d['price'],
            'status' => $seats === 0 ? 'sold_out' : $d['status'],
            'seats_left' => $seats,
        );
    }
    return $out;
}

function opt_date($args, $key) {
    $v = opt_string($args, $key, 10);
    if ($v === null) return null;
    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $v)) throw new ToolInputError('"' . $key . '" must be a date in YYYY-MM-DD format.');
    $d = DateTime::createFromFormat('!Y-m-d', $v, new DateTimeZone('UTC'));
    if (!$d || $d->format('Y-m-d') !== $v) throw new ToolInputError('"' . $key . '" must be a date in YYYY-MM-DD format.');
    return $v;
}

function add_days_iso($iso, $days) {
    return gmdate('Y-m-d', strtotime($iso . 'T00:00:00Z') + $days * 86400);
}

/** Mirrors availabilityResult() in server/mcpServer.ts. */
function availability_result($tours, $from, $to, $travelers, $limit) {
    $closed = array('sold_out', 'cancelled', 'canceled', 'closed', 'full');
    $rows = array();
    foreach ($tours as $t) {
        if (!empty($t['max_pax']) && $travelers > $t['max_pax']) continue;
        $sum = $t['summary'];
        foreach ($t['departures'] as $d) {
            if ($d['start_date'] < $from || $d['start_date'] > $to) continue;
            if (in_array($d['status'], $closed, true)) continue;
            $seats = $d['capacity'] === null ? null : max(0, $d['capacity'] - $d['seats_booked']);
            if ($seats !== null && $seats < $travelers) continue;
            $rows[] = array(
                'tour_slug' => $sum['slug'],
                'tour_title' => $sum['title'],
                'tour_url' => $sum['url'],
                'booking_url' => $sum['url'] . '/book',
                'start_date' => $d['start_date'],
                'end_date' => $d['end_date'],
                'price' => $d['price'],
                'status' => $d['status'],
                'seats_left' => $seats,
            );
        }
    }
    usort($rows, function ($a, $b) {
        $c = strcmp($a['start_date'], $b['start_date']);
        return $c !== 0 ? $c : strcmp($a['tour_slug'], $b['tour_slug']);
    });
    return array(
        'window' => array('from' => $from, 'to' => $to),
        'travelers' => $travelers,
        'total' => count($rows),
        'departures' => array_slice($rows, 0, $limit),
    );
}

function run_tool($name, $args, $data) {
    switch ($name) {
        case 'search_tours':
            $query = opt_string($args, 'query');
            $country = opt_string($args, 'country', 80);
            $type = opt_string($args, 'tour_type', 20);
            if ($type !== null && $type !== 'multi_day' && $type !== 'day_tour') {
                throw new ToolInputError('"tour_type" must be "multi_day" or "day_tour".');
            }
            $max_days = opt_number($args, 'max_days');
            $max_price = opt_number($args, 'max_price');
            $limit_arg = opt_number($args, 'limit');
            $limit = (int) min(50, max(1, floor($limit_arg === null ? 20 : $limit_arg)));
            $terms = $query === null ? array() : preg_split('/\s+/u', lower($query), -1, PREG_SPLIT_NO_EMPTY);
            $matches = array();
            foreach ($data['tours'] as $t) {
                $s = $t['search'];
                if ($type === 'day_tour' && !$s['is_day']) continue;
                if ($type === 'multi_day' && $s['is_day']) continue;
                if ($country !== null && !country_matches($s['countries'], $country)) continue;
                if ($max_days !== null && !$s['is_day'] && $s['days'] > $max_days) continue;
                if ($max_price !== null && $s['price'] && $s['price'] > $max_price) continue;
                $ok = true;
                foreach ($terms as $term) {
                    if (strpos($s['haystack'], $term) === false) { $ok = false; break; }
                }
                if ($ok) $matches[] = $t['summary'];
            }
            return array('total' => count($matches), 'tours' => array_slice($matches, 0, $limit));

        case 'get_tour':
            $raw = opt_string($args, 'slug', 300);
            if ($raw === null) throw new ToolInputError('"slug" is required.');
            $raw = preg_replace('/[?#].*$/', '', $raw);
            $parts = explode('/', rtrim($raw, '/'));
            $slug = lower(end($parts));
            foreach ($data['tours'] as $t) {
                if ($t['search']['slug'] === $slug) {
                    $detail = $t['detail'];
                    $detail['upcoming_departures'] = upcoming_departures($t);
                    return $detail;
                }
            }
            throw new ToolInputError('No published tour with slug "' . $slug . '". Use search_tours to find one.');

        case 'check_availability':
            $raw = opt_string($args, 'slug', 300);
            $country = opt_string($args, 'country', 80);
            $today = gmdate('Y-m-d');
            $from = opt_date($args, 'from');
            if ($from === null || $from < $today) $from = $today;
            $to = opt_date($args, 'to');
            if ($to === null) $to = add_days_iso($from, 90);
            if ($to < $from) throw new ToolInputError('"to" must be on or after "from".');
            if ($to > add_days_iso($from, 366)) throw new ToolInputError('The date window can be at most 366 days.');
            $trav_arg = opt_number($args, 'travelers');
            $travelers = (int) floor($trav_arg === null ? 1 : $trav_arg);
            if ($travelers < 1 || $travelers > 50) throw new ToolInputError('"travelers" must be between 1 and 50.');
            $limit_arg = opt_number($args, 'limit');
            $limit = (int) min(100, max(1, floor($limit_arg === null ? 30 : $limit_arg)));
            $candidates = $data['tours'];
            if ($raw !== null) {
                $raw = preg_replace('/[?#].*$/', '', $raw);
                $parts = explode('/', rtrim($raw, '/'));
                $slug = lower(end($parts));
                $candidates = array_values(array_filter($candidates, function ($t) use ($slug) { return $t['search']['slug'] === $slug; }));
                if (!$candidates) throw new ToolInputError('No published tour with slug "' . $slug . '". Use search_tours to find one.');
            }
            if ($country !== null) {
                $candidates = array_values(array_filter($candidates, function ($t) use ($country) { return country_matches($t['search']['countries'], $country); }));
            }
            return availability_result($candidates, $from, $to, $travelers, $limit);

        default:
            return $data['results'][$name];
    }
}

function handle_message($msg, $data) {
    if (!is_array($msg) || !isset($msg['jsonrpc']) || $msg['jsonrpc'] !== '2.0') {
        return rpc_error(null, -32600, 'Invalid Request: expected a JSON-RPC 2.0 message.');
    }
    $is_request = array_key_exists('id', $msg);
    $id = $is_request ? $msg['id'] : null;
    if (!isset($msg['method']) || !is_string($msg['method'])) {
        return $is_request ? rpc_error($id, -32600, 'Invalid Request: missing method.') : null;
    }
    if (!$is_request) return null; // notifications need no reply

    $params = isset($msg['params']) && is_array($msg['params']) ? $msg['params'] : array();
    switch ($msg['method']) {
        case 'initialize':
            $requested = isset($params['protocolVersion']) ? $params['protocolVersion'] : null;
            $version = is_string($requested) && in_array($requested, $data['protocolVersions'], true)
                ? $requested
                : $data['protocolVersions'][0];
            return rpc_result($id, array(
                'protocolVersion' => $version,
                'capabilities' => array('tools' => array('listChanged' => false)),
                'serverInfo' => $data['serverInfo'],
                'instructions' => $data['instructions'],
            ));
        case 'ping':
            return rpc_result($id, new stdClass());
        case 'tools/list':
            // Decoded as objects so empty JSON objects ("properties": {}) stay objects.
            return rpc_result($id, array('tools' => json_decode($GLOBALS['catalogue'], false)->tools));
        case 'tools/call':
            $name = isset($params['name']) && is_string($params['name']) ? $params['name'] : null;
            $known = false;
            foreach ($data['tools'] as $tool) {
                if ($tool['name'] === $name) { $known = true; break; }
            }
            if (!$known) return rpc_error($id, -32602, 'Unknown tool: ' . (is_string($name) ? $name : 'undefined'));
            $args = isset($params['arguments']) && is_array($params['arguments']) ? $params['arguments'] : array();
            try {
                $result = run_tool($name, $args, $data);
                return rpc_result($id, array(
                    'content' => array(array(
                        'type' => 'text',
                        'text' => json_encode($result, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE),
                    )),
                    'structuredContent' => $result,
                    'isError' => false,
                ));
            } catch (ToolInputError $e) {
                return rpc_result($id, array(
                    'content' => array(array('type' => 'text', 'text' => $e->getMessage())),
                    'isError' => true,
                ));
            }
        default:
            return rpc_error($id, -32601, 'Method not found: ' . $msg['method']);
    }
}

$replies = array();
foreach ($messages as $m) {
    $reply = handle_message($m, $data);
    if ($reply !== null) $replies[] = $reply;
}

if (count($replies) === 0) {
    http_response_code(202);
    exit;
}
send_json(200, $is_batch ? $replies : $replies[0]);
