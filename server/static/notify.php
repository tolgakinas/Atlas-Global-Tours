<?php
/**
 * Form notifications for the static Hostinger deployment, where the Express
 * server (server.ts) does not run. .htaccess routes the public form
 * endpoints here, so the React forms work unchanged:
 *
 *   POST /api/inquiries/notify     -> notify.php?type=inquiry
 *   POST /api/newsletter/subscribe -> notify.php?type=newsletter
 *   POST /api/bookings/notify      -> notify.php?type=booking
 *
 * Mail goes out through Hostinger SMTP (smtp.hostinger.com:465, SSL). The
 * mailbox login is NOT in this repository: it is read from a PHP file one
 * level above the web root, which the web server never serves:
 *
 *   <domain folder>/atlas-mail-config.php   (next to public_html, not inside it)
 *
 *   <?php
 *   return [
 *       'smtp_user' => 'info@atlasglobaltours.com',
 *       'smtp_pass' => 'the mailbox password',
 *       'recipient' => 'info@atlasglobaltours.com',
 *       // optional: 'smtp_host' => 'smtp.hostinger.com', 'smtp_port' => 465,
 *   ];
 *
 * Responses keep the shape of the Express endpoints (ok, delivered,
 * configured, provider, recipient, error, hint), which the forms read.
 * Keep the validation in step with the same endpoints in server.ts.
 *
 * A booking is a request: no payment is taken here. The team gets every detail;
 * the traveller gets a short acknowledgement. That copy goes to an address typed
 * into a public form, so it holds no free text from the form: the tour title
 * comes from mcp-data.json and the rest must match strict formats.
 */

header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function send_json($status, $payload) {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}

function clean_line($value, $max) {
    if (!is_string($value)) return '';
    $value = trim(preg_replace('/[\r\n]+/', ' ', $value));
    return mb_substr($value, 0, $max, 'UTF-8');
}

function clean_text($value, $max) {
    if (!is_string($value)) return '';
    return mb_substr(trim($value), 0, $max, 'UTF-8');
}

function valid_email($email) {
    return strlen($email) <= 254 && preg_match('/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/', $email) === 1;
}

/** At most 8 submissions per IP per 10 minutes (same as the Express server). */
function rate_limited() {
    $ip = isset($_SERVER['REMOTE_ADDR']) ? $_SERVER['REMOTE_ADDR'] : 'unknown';
    $file = rtrim(sys_get_temp_dir(), '/') . '/atlas-notify-' . md5($ip);
    $now = time();
    $window = 600;
    $max = 8;
    $hits = array();
    $raw = @file_get_contents($file);
    if ($raw !== false) {
        foreach (explode(',', $raw) as $t) {
            if ((int) $t > $now - $window) $hits[] = (int) $t;
        }
    }
    $hits[] = $now;
    @file_put_contents($file, implode(',', $hits), LOCK_EX);
    return count($hits) > $max;
}

function load_config() {
    $candidates = array();
    if (!empty($_SERVER['DOCUMENT_ROOT'])) {
        $candidates[] = dirname(rtrim($_SERVER['DOCUMENT_ROOT'], '/')) . '/atlas-mail-config.php';
    }
    $candidates[] = dirname(__DIR__) . '/atlas-mail-config.php';
    foreach ($candidates as $path) {
        if (is_file($path)) {
            $cfg = include $path;
            if (is_array($cfg)) return $cfg;
        }
    }
    return null;
}

function encode_header($text) {
    return preg_match('/[^\x20-\x7E]/', $text) ? '=?UTF-8?B?' . base64_encode($text) . '?=' : $text;
}

/** Reads one SMTP reply (all its lines); returns [code, text]. */
function smtp_read($fp) {
    $text = '';
    while (($line = fgets($fp, 1024)) !== false) {
        $text .= $line;
        if (strlen($line) < 4 || $line[3] !== '-') break;
    }
    return array((int) substr($text, 0, 3), trim($text));
}

function smtp_cmd($fp, $cmd, $expect) {
    if ($cmd !== null) fwrite($fp, $cmd . "\r\n");
    list($code, $text) = smtp_read($fp);
    if (!in_array($code, (array) $expect, true)) {
        throw new Exception($text !== '' ? $text : 'No reply from the mail server.');
    }
    return $text;
}

/** Sends one multipart (text + HTML) message over SMTP with SSL and AUTH LOGIN. */
function smtp_send($cfg, $to, $replyTo, $subject, $text, $html) {
    $host = isset($cfg['smtp_host']) ? $cfg['smtp_host'] : 'smtp.hostinger.com';
    $port = isset($cfg['smtp_port']) ? (int) $cfg['smtp_port'] : 465;
    $scheme = isset($cfg['smtp_scheme']) ? $cfg['smtp_scheme'] : 'ssl';
    $user = $cfg['smtp_user'];
    $pass = $cfg['smtp_pass'];

    $fp = @stream_socket_client("$scheme://$host:$port", $errno, $errstr, 20);
    if (!$fp) throw new Exception("Could not connect to $host:$port ($errstr).");
    stream_set_timeout($fp, 20);

    try {
        smtp_cmd($fp, null, 220);
        $helo = isset($_SERVER['SERVER_NAME']) ? preg_replace('/[^A-Za-z0-9.-]/', '', $_SERVER['SERVER_NAME']) : 'localhost';
        smtp_cmd($fp, 'EHLO ' . ($helo !== '' ? $helo : 'localhost'), 250);
        smtp_cmd($fp, 'AUTH LOGIN', 334);
        smtp_cmd($fp, base64_encode($user), 334);
        smtp_cmd($fp, base64_encode($pass), 235);
        smtp_cmd($fp, "MAIL FROM:<$user>", 250);
        smtp_cmd($fp, "RCPT TO:<$to>", array(250, 251));
        smtp_cmd($fp, 'DATA', 354);

        $boundary = 'atlas-' . bin2hex(random_bytes(12));
        $domain = substr(strrchr($user, '@'), 1);
        $headers = array(
            'Date: ' . date('r'),
            'From: ' . encode_header('Atlas Global Tours') . " <$user>",
            "To: <$to>",
            "Reply-To: <$replyTo>",
            'Subject: ' . encode_header($subject),
            'Message-ID: <' . bin2hex(random_bytes(16)) . "@$domain>",
            'MIME-Version: 1.0',
            "Content-Type: multipart/alternative; boundary=\"$boundary\"",
        );
        $body = "--$boundary\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n"
            . chunk_split(base64_encode($text))
            . "--$boundary\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n"
            . chunk_split(base64_encode($html))
            . "--$boundary--\r\n";
        // Base64 bodies never start a line with ".", so no dot-stuffing is needed.
        fwrite($fp, implode("\r\n", $headers) . "\r\n\r\n" . $body . ".\r\n");
        smtp_cmd($fp, null, 250);
        @fwrite($fp, "QUIT\r\n");
    } finally {
        fclose($fp);
    }
}

function build_email($title, $rows, $footer) {
    $h = function ($s) { return htmlspecialchars($s, ENT_QUOTES, 'UTF-8'); };
    $htmlRows = '';
    $textRows = array();
    foreach ($rows as $label => $value) {
        if ($value === '' || $value === null) continue;
        $htmlRows .= '<tr><td style="padding:10px 14px;border-bottom:1px solid #e5e7eb;font-size:13px;font-weight:600;color:#4b5563;width:30%;vertical-align:top;">'
            . $h($label) . '</td><td style="padding:10px 14px;border-bottom:1px solid #e5e7eb;font-size:13px;color:#111827;white-space:pre-line;">'
            . $h($value) . '</td></tr>';
        $textRows[] = "$label: $value";
    }
    $html = '<div style="font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,sans-serif;max-width:620px;margin:0 auto;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden;">'
        . '<div style="background:#1e6b52;padding:20px 24px;color:#ffffff;"><div style="font-size:11px;letter-spacing:0.12em;text-transform:uppercase;opacity:0.85;font-weight:600;">Atlas Global Tours</div>'
        . '<h1 style="margin:6px 0 0;font-size:20px;line-height:1.3;">' . $h($title) . '</h1></div>'
        . '<div style="padding:20px 24px;"><table style="width:100%;border-collapse:collapse;border:1px solid #e5e7eb;"><tbody>' . $htmlRows . '</tbody></table>'
        . '<p style="margin:16px 0 0;font-size:12px;color:#6b7280;">' . $h($footer) . '</p></div></div>';
    $text = strtoupper($title) . "\n" . str_repeat('=', 40) . "\n" . implode("\n", $textRows) . "\n\n" . $footer . "\n";
    return array($text, $html);
}

/** The published title of a tour, or '' when the slug is not one of ours. */
function tour_title($slug) {
    $data = json_decode((string) @file_get_contents(__DIR__ . '/mcp-data.json'), true);
    if (!is_array($data) || empty($data['tours'])) return '';
    foreach ($data['tours'] as $tour) {
        if (isset($tour['summary']['slug']) && $tour['summary']['slug'] === $slug) return $tour['summary']['title'];
    }
    return '';
}

/** A price such as "USD 1,250.00", or '' for anything else. */
function clean_price($value) {
    $value = clean_line($value, 40);
    return preg_match('/^-?[A-Z]{3}\s?[\d.,]+$/u', $value) === 1 ? $value : '';
}

// ---------------------------------------------------------------------------

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: POST');
    send_json(405, array('ok' => false, 'error' => 'Use POST.'));
}

$type = isset($_GET['type']) ? $_GET['type'] : '';
if ($type !== 'inquiry' && $type !== 'newsletter' && $type !== 'booking') {
    send_json(404, array('ok' => false, 'error' => 'Unknown form.'));
}

if (rate_limited()) {
    send_json(429, array('ok' => false, 'error' => 'Too many requests. Please try again shortly.'));
}

$body = json_decode((string) file_get_contents('php://input', false, null, 0, 65536), true);
if (!is_array($body)) $body = array();

$cfg = load_config();
$configured = is_array($cfg) && !empty($cfg['smtp_user']) && !empty($cfg['smtp_pass']);
$recipient = ($configured && !empty($cfg['recipient'])) ? $cfg['recipient'] : ($configured ? $cfg['smtp_user'] : 'info@atlasglobaltours.com');
$setupHint = 'Create atlas-mail-config.php next to public_html with smtp_user, smtp_pass and recipient (see server/static/notify.php).';

if ($type === 'inquiry') {
    $source = clean_line(isset($body['source']) ? $body['source'] : '', 80);
    if ($source === '') $source = 'Website Inquiry';
    $name = clean_line(isset($body['name']) ? $body['name'] : '', 120);
    $email = clean_line(isset($body['email']) ? $body['email'] : '', 254);
    $message = clean_text(isset($body['message']) ? $body['message'] : '', 2500);
    if ($name === '' || !valid_email($email) || $message === '') {
        send_json(400, array('ok' => false, 'error' => 'Name, valid email address, and message are required.'));
    }
    $ref = clean_line(isset($body['bookingReference']) ? $body['bookingReference'] : '', 60);
    $destination = clean_line(isset($body['destination']) ? $body['destination'] : '', 160);
    $rows = array(
        'Source' => $source,
        'Booking Ref' => $ref,
        'Name' => $name,
        'Email' => $email,
        'Phone / WhatsApp' => clean_line(isset($body['phone']) ? $body['phone'] : '', 60),
        'Destination / Tour' => $destination,
        'Travel Dates' => clean_line(isset($body['travelDate']) ? $body['travelDate'] : '', 80),
        'Travellers' => clean_line(isset($body['guests']) ? $body['guests'] : '', 40),
        'Message' => $message,
    );
    $subject = '[' . $source . ($ref !== '' ? " [$ref]" : '') . '] ' . $name . ($destination !== '' ? " — $destination" : '');
    list($text, $html) = build_email("New message from $name", $rows, "Reply directly to this email to respond to $email.");
    $replyTo = $email;
} elseif ($type === 'booking') {
    $field = function ($key, $max) use ($body) { return clean_line(isset($body[$key]) ? $body[$key] : '', $max); };
    $block = function ($key, $max) use ($body) { return clean_text(isset($body[$key]) ? $body[$key] : '', $max); };
    $reference = $field('reference', 40);
    $title = tour_title($field('tourSlug', 160));
    $departure = $field('departureDate', 20);
    $name = $field('leadName', 120);
    $email = $field('leadEmail', 254);
    $guests = isset($body['guests']) && is_int($body['guests']) ? $body['guests'] : 0;
    if (preg_match('/^[A-Za-z0-9-]{4,40}$/', $reference) !== 1 || $title === '' || $name === '' || !valid_email($email)
        || preg_match('/^(\d{4}-\d{2}-\d{2}|Flexible)$/', $departure) !== 1) {
        send_json(400, array('ok' => false, 'error' => 'Missing or invalid booking details.'));
    }
    if ($guests < 1 || $guests > 50) {
        send_json(400, array('ok' => false, 'error' => 'Invalid passenger count.'));
    }
    $total = clean_price(isset($body['totalPriceFormatted']) ? $body['totalPriceFormatted'] : '');
    $firstPayment = clean_price(isset($body['depositFormatted']) ? $body['depositFormatted'] : '');
    $isAdvisor = !empty($body['isAdvisorBooking']);
    $rows = array(
        'Status' => 'Booking request. No payment has been taken and no invoice has been sent.',
        'Booking Ref' => $reference,
        'Tour' => $title,
        'Tour Code' => $field('tourCode', 20),
        'Departure' => $departure,
        'Travellers' => (string) $guests,
        'Name' => $name,
        'Email' => $email,
        'Phone / WhatsApp' => $field('leadPhone', 60),
        'Nationality' => $field('leadNationality', 80),
        'Total Price' => $total,
        'First Payment' => $firstPayment,
        'Payment Plan' => $field('paymentPlanLabel', 120),
        'Discount' => $field('discountFormatted', 60),
        'Promo Code' => trim($field('promoCode', 40) . ' ' . $field('promoDiscountFormatted', 60)),
        'Payment Method' => $isAdvisor ? 'Advisor portal (no card was charged)' : $field('paymentMethod', 60),
        'Rooms' => $field('roomSummary', 240),
        'Requests' => $block('specialRequests', 1200),
        'Traveller Details' => $block('travellerManifestSummary', 4000),
        'Flights' => $block('flightSummary', 800),
        'Advisor' => trim($field('advisorName', 120) . ' ' . $field('agencyName', 140)),
    );
    $subject = "[Booking Request] [$reference] $name — $title";
    list($text, $html) = build_email('New booking request', $rows, "Reply directly to this email to respond to $email.");
    $replyTo = $email;
} else {
    $email = strtolower(clean_line(isset($body['email']) ? $body['email'] : '', 254));
    if (!valid_email($email)) {
        send_json(400, array('ok' => false, 'error' => 'Please enter a valid email address.'));
    }
    $topic = clean_line(isset($body['topic']) ? $body['topic'] : '', 40);
    $rows = array(
        'Email' => $email,
        'Interest' => $topic !== '' ? $topic : 'all',
        'Signed up on' => clean_line(isset($body['source']) ? $body['source'] : '', 80),
    );
    $subject = "[Newsletter] New subscriber: $email";
    list($text, $html) = build_email('New newsletter subscriber', $rows, 'Shown the ATLAS150 welcome voucher on the website.');
    $replyTo = $email;
}

if (!$configured) {
    send_json(200, array(
        'ok' => true, 'delivered' => false, 'configured' => false, 'provider' => 'none',
        'recipient' => $recipient, 'hint' => $setupHint,
    ));
}

try {
    smtp_send($cfg, $recipient, $replyTo, $subject, $text, $html);
} catch (Exception $e) {
    error_log('[notify.php] SMTP delivery failed: ' . $e->getMessage());
    send_json(502, array(
        'ok' => false, 'delivered' => false, 'configured' => true, 'provider' => 'smtp',
        'recipient' => $recipient, 'error' => 'The message could not be sent.',
        'hint' => 'Check smtp_user and smtp_pass in atlas-mail-config.php.',
    ));
}

$result = array('ok' => true, 'delivered' => true, 'configured' => true, 'provider' => 'smtp', 'recipient' => $recipient);
if ($type === 'booking') {
    // The team has the request by now, so a failed copy must not fail the request.
    $result['travelerDelivered'] = false;
    if (!$isAdvisor) {
        list($copyText, $copyHtml) = build_email('We have received your booking request', array(
            'Booking Ref' => $reference,
            'Tour' => $title,
            'Departure' => $departure,
            'Travellers' => (string) $guests,
            'Total Price' => $total,
            'First Payment' => $firstPayment,
            'What happens next' => 'We will check your places and email you the bank transfer details within 24 hours. Your booking is confirmed once we have received your first payment. You have not been charged.',
        ), 'Questions? Reply to this email. If you did not make this request, you can ignore it.');
        try {
            smtp_send($cfg, $email, $recipient, "Your booking request $reference: $title", $copyText, $copyHtml);
            $result['travelerDelivered'] = true;
        } catch (Exception $e) {
            error_log('[notify.php] Traveller copy failed: ' . $e->getMessage());
        }
    }
}
if ($type === 'newsletter') {
    $result['adminDelivered'] = true;
    $result['voucherCode'] = 'ATLAS150';
}
send_json(200, $result);
