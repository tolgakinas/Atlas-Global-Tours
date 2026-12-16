<?php
/**
 * Inquiry endpoint for the static Hostinger deployment, where the Express route
 * /api/inquiries/notify (server.ts) does not run. The Vite build copies this
 * file to dist/inquiry.php; sendInquiryNotification() in
 * src/utils/bookingNotifications.ts falls back to it when /api is missing.
 *
 * It emails each request to the bookings inbox through Resend, with the
 * traveller as Reply-To, and sends the traveller a fixed acknowledgement.
 * Without a Resend key, or when Resend fails, it falls back to PHP mail() so a
 * request is not lost.
 *
 * Secrets never live in public_html. The key is read from, in order:
 *   1. the RESEND_API_KEY environment variable;
 *   2. a PHP file returning an array, outside the web root:
 *        <domain folder>/atlas-config/inquiry.php   (next to public_html)
 *      e.g.  <?php return array(
 *              'resend_api_key' => 're_...',
 *              'from'           => 'Atlas Global Tours <bookings@atlasglobaltours.com>',
 *              'admin_to'       => 'bookings@atlasglobaltours.com',
 *            );
 *
 * Keep the accepted fields and limits in step with /api/inquiries/notify.
 */

header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('Content-Type: application/json; charset=utf-8');

const ADMIN_DEFAULT = 'bookings@atlasglobaltours.com';
const FROM_DEFAULT = 'Atlas Global Tours <bookings@atlasglobaltours.com>';
const SITE_URL = 'https://atlasglobaltours.com';
const WHATSAPP_URL = 'https://wa.me/15055816707';
const MAX_BODY_BYTES = 20000;
const RATE_LIMIT_MAX = 5;          // requests per visitor ...
const RATE_LIMIT_WINDOW = 900;     // ... per 15 minutes
const GLOBAL_LIMIT_MAX = 60;       // requests for the whole site ...
const GLOBAL_LIMIT_WINDOW = 3600;  // ... per hour

function respond($status, $payload) {
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}

function load_config() {
    $config = array();
    foreach (array(dirname(__DIR__) . '/atlas-config/inquiry.php', dirname(__DIR__, 2) . '/atlas-config/inquiry.php') as $file) {
        if (is_file($file) && is_readable($file)) {
            $loaded = include $file;
            if (is_array($loaded)) {
                $config = $loaded;
                break;
            }
        }
    }
    $env = getenv('RESEND_API_KEY');
    $key = $env !== false && $env !== '' ? $env : (isset($config['resend_api_key']) ? $config['resend_api_key'] : '');
    return array(
        'key' => trim((string) $key),
        'from' => isset($config['from']) && $config['from'] !== '' ? (string) $config['from'] : FROM_DEFAULT,
        'admin_to' => isset($config['admin_to']) && filter_var($config['admin_to'], FILTER_VALIDATE_EMAIL) ? (string) $config['admin_to'] : ADMIN_DEFAULT,
        'allowed_origins' => isset($config['allowed_origins']) && is_array($config['allowed_origins']) ? $config['allowed_origins'] : array(),
    );
}

function clean_line($value, $max) {
    if (!is_string($value) && !is_numeric($value)) return '';
    $value = preg_replace('/[\x00-\x1F\x7F]+/u', ' ', (string) $value);
    $value = trim(preg_replace('/\s+/u', ' ', $value));
    return mb_substr($value, 0, $max, 'UTF-8');
}

function clean_text($value, $max) {
    if (!is_string($value)) return '';
    $value = str_replace(array("\r\n", "\r"), "\n", $value);
    $value = preg_replace('/[\x00-\x08\x0B-\x1F\x7F]+/u', '', $value);
    $value = trim(preg_replace("/\n{3,}/", "\n\n", $value));
    return mb_substr($value, 0, $max, 'UTF-8');
}

function h($value) {
    return htmlspecialchars((string) $value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function client_ip() {
    // Behind Hostinger's CDN, REMOTE_ADDR is the edge and the CDN appends the
    // visitor to X-Forwarded-For, so the rightmost entry is the one to trust.
    // A forged header can still vary this key, which is why there is also a
    // site-wide cap (see the request section).
    if (!empty($_SERVER['HTTP_X_FORWARDED_FOR'])) {
        $parts = array_map('trim', explode(',', $_SERVER['HTTP_X_FORWARDED_FOR']));
        $last = end($parts);
        if (filter_var($last, FILTER_VALIDATE_IP)) return $last;
    }
    return isset($_SERVER['REMOTE_ADDR']) ? $_SERVER['REMOTE_ADDR'] : 'unknown';
}

function rate_limited($key, $max, $window) {
    $dir = sys_get_temp_dir() . '/atlas-inquiry-rl';
    if (!is_dir($dir) && !@mkdir($dir, 0700, true)) return false;
    $file = $dir . '/' . hash('sha256', $key . '|atlas-inquiry');
    $now = time();
    $hits = array();
    $handle = @fopen($file, 'c+');
    if (!$handle) return false;
    flock($handle, LOCK_EX);
    $raw = stream_get_contents($handle);
    $decoded = json_decode($raw ?: '[]', true);
    if (is_array($decoded)) {
        foreach ($decoded as $t) {
            if (is_int($t) && $t > $now - $window) $hits[] = $t;
        }
    }
    $limited = count($hits) >= $max;
    if (!$limited) $hits[] = $now;
    ftruncate($handle, 0);
    rewind($handle);
    fwrite($handle, json_encode($hits));
    flock($handle, LOCK_UN);
    fclose($handle);
    return $limited;
}

function origin_allowed($extra) {
    $origin = isset($_SERVER['HTTP_ORIGIN']) ? $_SERVER['HTTP_ORIGIN'] : '';
    if ($origin === '') {
        // Browsers always send Origin on a cross-site POST; fall back to Referer.
        $referer = isset($_SERVER['HTTP_REFERER']) ? $_SERVER['HTTP_REFERER'] : '';
        if ($referer === '') return false;
        $parts = parse_url($referer);
        if (!$parts || empty($parts['host'])) return false;
        $origin = (isset($parts['scheme']) ? $parts['scheme'] : 'https') . '://' . $parts['host'];
    }
    $origin = strtolower(rtrim($origin, '/'));
    $allowed = array_merge(array('https://atlasglobaltours.com', 'https://www.atlasglobaltours.com'), $extra);
    $host = isset($_SERVER['HTTP_HOST']) ? strtolower($_SERVER['HTTP_HOST']) : '';
    if ($host !== '') $allowed[] = 'https://' . $host;
    return in_array($origin, array_map('strtolower', $allowed), true);
}

function resend_send($key, $email, $idempotency) {
    if (!function_exists('curl_init')) return array('ok' => false, 'error' => 'curl unavailable');
    $ch = curl_init('https://api.resend.com/emails');
    curl_setopt_array($ch, array(
        CURLOPT_POST => true,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 15,
        CURLOPT_HTTPHEADER => array(
            'Authorization: Bearer ' . $key,
            'Content-Type: application/json',
            'Idempotency-Key: ' . $idempotency,
        ),
        CURLOPT_POSTFIELDS => json_encode($email, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE),
    ));
    $body = curl_exec($ch);
    $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $curlError = curl_error($ch);
    curl_close($ch);
    if ($body === false) return array('ok' => false, 'error' => 'network: ' . $curlError);
    $data = json_decode($body, true);
    if ($status >= 200 && $status < 300 && isset($data['id'])) return array('ok' => true, 'id' => $data['id']);
    $message = isset($data['message']) ? $data['message'] : ('HTTP ' . $status);
    return array('ok' => false, 'error' => $message);
}

function mail_fallback($from, $to, $replyTo, $subject, $text) {
    if (!function_exists('mail')) return false;
    $fromAddress = $from;
    if (preg_match('/<([^>]+)>/', $from, $m)) $fromAddress = $m[1];
    $headers = 'From: ' . $from . "\r\n" .
        'Reply-To: ' . $replyTo . "\r\n" .
        "MIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\n";
    $encodedSubject = '=?UTF-8?B?' . base64_encode($subject) . '?=';
    return @mail($to, $encodedSubject, $text, $headers, '-f' . $fromAddress);
}

// ---------------------------------------------------------------------------
// Request
// ---------------------------------------------------------------------------

$method = isset($_SERVER['REQUEST_METHOD']) ? $_SERVER['REQUEST_METHOD'] : 'GET';
if ($method !== 'POST') {
    header('Allow: POST');
    respond(405, array('ok' => false, 'error' => 'Use POST.'));
}

$config = load_config();
if (!origin_allowed($config['allowed_origins'])) {
    respond(403, array('ok' => false, 'error' => 'Requests are accepted from the Atlas Global Tours website only.'));
}

$raw = file_get_contents('php://input', false, null, 0, MAX_BODY_BYTES + 1);
if ($raw === false || strlen($raw) > MAX_BODY_BYTES) {
    respond(413, array('ok' => false, 'error' => 'Request too large.'));
}
$body = json_decode($raw, true);
if (!is_array($body)) {
    respond(400, array('ok' => false, 'error' => 'Send the inquiry as JSON.'));
}

// Honeypot: real visitors never fill this hidden field. Answer as if accepted.
if (!empty($body['company_website'])) {
    respond(200, array('ok' => true, 'delivered' => true, 'configured' => true, 'recipient' => $config['admin_to']));
}

if (rate_limited('ip:' . client_ip(), RATE_LIMIT_MAX, RATE_LIMIT_WINDOW) ||
    rate_limited('global', GLOBAL_LIMIT_MAX, GLOBAL_LIMIT_WINDOW)) {
    respond(429, array('ok' => false, 'error' => 'Too many inquiry requests. Please try again shortly.'));
}

$source = clean_line(isset($body['source']) ? $body['source'] : '', 80);
if ($source === '') $source = 'Website Inquiry';
$name = clean_line(isset($body['name']) ? $body['name'] : '', 120);
$email = clean_line(isset($body['email']) ? $body['email'] : '', 254);
$phone = clean_line(isset($body['phone']) ? $body['phone'] : '', 60);
$destination = clean_line(isset($body['destination']) ? $body['destination'] : '', 160);
$travelDate = clean_line(isset($body['travelDate']) ? $body['travelDate'] : '', 80);
$guests = clean_line(isset($body['guests']) ? $body['guests'] : '', 40);
$bookingReference = clean_line(isset($body['bookingReference']) ? $body['bookingReference'] : '', 60);
$message = clean_text(isset($body['message']) ? $body['message'] : '', 2500);

if ($name === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || $message === '') {
    respond(400, array('ok' => false, 'error' => 'Name, valid email address, and message are required.'));
}

// ---------------------------------------------------------------------------
// Emails
// ---------------------------------------------------------------------------

$fields = array(
    'Source' => $source,
    'Name' => $name,
    'Email' => $email,
    'Phone / WhatsApp' => $phone,
    'Destination' => $destination,
    'Travel dates' => $travelDate,
    'Travellers' => $guests,
    'Booking reference' => $bookingReference,
);

$subject = clean_line('New inquiry: ' . $source . ' - ' . $name . ($destination !== '' ? ' (' . $destination . ')' : ''), 180);

$rowsHtml = '';
$rowsText = '';
foreach ($fields as $label => $value) {
    if ($value === '') continue;
    $display = $label === 'Email'
        ? '<a href="mailto:' . h($value) . '">' . h($value) . '</a>'
        : h($value);
    $rowsHtml .= '<tr><td style="padding:6px 12px 6px 0;color:#6b6257;white-space:nowrap;vertical-align:top">' . h($label) .
        '</td><td style="padding:6px 0;color:#1f1a14">' . $display . '</td></tr>';
    $rowsText .= $label . ': ' . $value . "\n";
}

$adminHtml = '<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.5;max-width:640px">' .
    '<h2 style="margin:0 0 12px;font-size:18px">New website inquiry</h2>' .
    '<table style="border-collapse:collapse">' . $rowsHtml . '</table>' .
    '<h3 style="margin:18px 0 6px;font-size:15px">Message</h3>' .
    '<div style="white-space:pre-wrap;border-left:3px solid #c9a227;padding:4px 0 4px 12px">' . h($message) . '</div>' .
    '<p style="color:#6b6257;font-size:12px;margin-top:18px">Reply to this email to answer ' . h($name) . ' directly.</p></div>';
$adminText = "New website inquiry\n\n" . $rowsText . "\nMessage:\n" . $message . "\n\nReply to this email to answer " . $name . " directly.\n";

$firstName = clean_line(preg_split('/\s+/', $name)[0], 40);
$travellerSubject = 'We have your trip request - Atlas Global Tours';
// Fixed wording only: the traveller's own free text is not echoed back, so the
// form cannot be used to send arbitrary content to arbitrary addresses.
$travellerHtml = '<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;max-width:600px;color:#1f1a14">' .
    '<p>Dear ' . h($firstName) . ',</p>' .
    '<p>Thank you for contacting Atlas Global Tours. Your request has reached our travel specialists, and one of them will reply personally within 12 hours.</p>' .
    '<p>If anything comes to mind in the meantime (dates, who is travelling, places you would love to include), simply reply to this email.</p>' .
    '<p>Prefer to chat? Message us on <a href="' . WHATSAPP_URL . '">WhatsApp</a>.</p>' .
    '<p>Warm regards,<br>The Atlas Global Tours team<br><a href="' . SITE_URL . '">atlasglobaltours.com</a></p></div>';
$travellerText = "Dear " . $firstName . ",\n\nThank you for contacting Atlas Global Tours. Your request has reached our travel specialists, and one of them will reply personally within 12 hours.\n\n" .
    "If anything comes to mind in the meantime (dates, who is travelling, places you would love to include), simply reply to this email.\n\n" .
    "Prefer to chat? Message us on WhatsApp: " . WHATSAPP_URL . "\n\nWarm regards,\nThe Atlas Global Tours team\n" . SITE_URL . "\n";

$idempotency = hash('sha256', $email . '|' . $message . '|' . floor(time() / 600));
$configured = $config['key'] !== '';
$delivered = false;
$travelerDelivered = false;
$via = 'none';

if ($configured) {
    $admin = resend_send($config['key'], array(
        'from' => $config['from'],
        'to' => array($config['admin_to']),
        'reply_to' => $email,
        'subject' => $subject,
        'html' => $adminHtml,
        'text' => $adminText,
    ), 'admin-' . $idempotency);
    if ($admin['ok']) {
        $delivered = true;
        $via = 'resend';
        $traveller = resend_send($config['key'], array(
            'from' => $config['from'],
            'to' => array($email),
            'reply_to' => $config['admin_to'],
            'subject' => $travellerSubject,
            'html' => $travellerHtml,
            'text' => $travellerText,
        ), 'traveller-' . $idempotency);
        $travelerDelivered = $traveller['ok'];
        if (!$traveller['ok']) error_log('[inquiry.php] traveller acknowledgement failed: ' . $traveller['error']);
    } else {
        error_log('[inquiry.php] Resend admin delivery failed: ' . $admin['error']);
    }
}

if (!$delivered && mail_fallback($config['from'], $config['admin_to'], $email, $subject, $adminText)) {
    $delivered = true;
    $via = 'mail';
}

if (!$delivered) {
    respond(502, array(
        'ok' => false,
        'delivered' => false,
        'configured' => $configured,
        'recipient' => $config['admin_to'],
        'error' => 'We could not send your request just now. Please email or WhatsApp us.',
    ));
}

respond(200, array(
    'ok' => true,
    'delivered' => true,
    'travelerDelivered' => $travelerDelivered,
    'configured' => $configured,
    'via' => $via,
    'recipient' => $config['admin_to'],
));
