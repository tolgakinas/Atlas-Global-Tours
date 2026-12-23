<?php
/**
 * Shared helpers for notify.php and payments.php on the static Hostinger
 * deployment. Requested directly it does nothing; .htaccess answers 404.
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

/** At most $max submissions per IP per 10 minutes, counted per $bucket. */
function rate_limited($bucket = 'notify', $max = 8) {
    $ip = isset($_SERVER['REMOTE_ADDR']) ? $_SERVER['REMOTE_ADDR'] : 'unknown';
    $file = rtrim(sys_get_temp_dir(), '/') . '/atlas-' . $bucket . '-' . md5($ip);
    $now = time();
    $window = 600;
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

/** Reads a PHP settings file kept one level above the web root, never served. */
function load_config($name = 'atlas-mail-config.php') {
    $candidates = array();
    if (!empty($_SERVER['DOCUMENT_ROOT'])) {
        $candidates[] = dirname(rtrim($_SERVER['DOCUMENT_ROOT'], '/')) . '/' . $name;
    }
    $candidates[] = dirname(__DIR__) . '/' . $name;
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

/**
 * Sends one multipart (text + HTML) message over SMTP with SSL and AUTH LOGIN.
 * $replyTo is one address or several; $answers is the Message-ID this one answers.
 * Returns the Message-ID, which the answer to it will name.
 */
function smtp_send($cfg, $to, $replyTo, $subject, $text, $html, $answers = '') {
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
        $id = '<' . bin2hex(random_bytes(16)) . "@$domain>";
        $headers = array(
            'Date: ' . date('r'),
            'From: ' . encode_header('Atlas Global Tours') . " <$user>",
            "To: <$to>",
            'Reply-To: <' . implode('>, <', (array) $replyTo) . '>',
            'Subject: ' . encode_header($subject),
            "Message-ID: $id",
            'MIME-Version: 1.0',
            "Content-Type: multipart/alternative; boundary=\"$boundary\"",
        );
        if (preg_match('/^<[^<>\s]+>$/', $answers) === 1) array_push($headers, "In-Reply-To: $answers", "References: $answers");
        $body = "--$boundary\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n"
            . chunk_split(base64_encode($text))
            . "--$boundary\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n"
            . chunk_split(base64_encode($html))
            . "--$boundary--\r\n";
        // Base64 bodies never start a line with ".", so no dot-stuffing is needed.
        fwrite($fp, implode("\r\n", $headers) . "\r\n\r\n" . $body . ".\r\n");
        smtp_cmd($fp, null, 250);
        @fwrite($fp, "QUIT\r\n");
        return $id;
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

/** An email written by a person: paragraphs, links, and the message it answers. */
function build_letter($message, $quoted = '') {
    $html = function ($s) {
        $s = htmlspecialchars($s, ENT_QUOTES, 'UTF-8');
        return nl2br(preg_replace('~https://[^\s<>"]*[^\s<>".,;:!?)]~', '<a href="$0" style="color:#1e6b52;">$0</a>', $s));
    };
    $quote = $quoted === '' ? '' : '<div style="margin:24px 0 0;padding:12px 16px;border-left:3px solid #e5e7eb;color:#6b7280;font-size:13px;">Your message:<br>' . $html($quoted) . '</div>';
    return array(
        $message . ($quoted === '' ? '' : "\n\n--- Your message ---\n" . $quoted) . "\n",
        '<div style="font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,sans-serif;max-width:620px;margin:0 auto;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden;">'
        . '<div style="background:#1e6b52;padding:16px 24px;color:#ffffff;font-size:16px;font-weight:600;">Atlas Global Tours</div>'
        . '<div style="padding:24px;font-size:15px;line-height:1.6;color:#111827;">' . $html($message) . $quote . '</div></div>',
    );
}

/** The published title of a tour, or '' when the slug is not one of ours. */
function tour_title($slug) {
    $data = json_decode((string) @file_get_contents(__DIR__ . '/mcp-data.json'), true);
    if (!is_array($data) || empty($data['tours'])) return '';
    foreach ($data['tours'] as $tour) {
        if (isset($tour['summary']['slug']) && $tour['summary']['slug'] === $slug) return $tour['summary']['title'];
    }
    // Tours added in the admin panel.
    foreach (function_exists('desk_records') && booking_dir() !== null ? desk_records('tour') : array() as $record) {
        if ($record['slug'] === $slug && !empty($record['custom']) && empty($record['deleted'])) return $record['data']['title'];
    }
    return '';
}

/** A price such as "USD 1,250.00", or '' for anything else. */
function clean_price($value) {
    $value = clean_line($value, 40);
    return preg_match('/^-?[A-Z]{3}\s?[\d.,]+$/u', $value) === 1 ? $value : '';
}

/** The mail settings, or null when they are missing or incomplete. */
function mail_config() {
    $cfg = load_config();
    if (!is_array($cfg) || empty($cfg['smtp_user']) || empty($cfg['smtp_pass'])) return null;
    if (empty($cfg['recipient'])) $cfg['recipient'] = $cfg['smtp_user'];
    return $cfg;
}
