<?php
/**
 * The booking records shared by travellers and the operations team on the static
 * Hostinger deployment, used by bookings.php and payments.php.
 *
 * Each booking is one JSON file in <domain folder>/atlas-bookings/, next to the
 * mail and Stripe settings and outside the web root, so the web server never
 * serves it and a deployment never touches it. Trip details (hotels, meeting
 * point, guide) are kept once per tour and date, for every booking on that trip.
 * The operations desk keeps its enquiries, departures and guides there too.
 */

/** The private folder, made on first use, or null when it cannot be written. */
function booking_dir() {
    static $dir = false;
    if ($dir !== false) return $dir;
    $root = !empty($_SERVER['DOCUMENT_ROOT']) ? rtrim($_SERVER['DOCUMENT_ROOT'], '/') : __DIR__;
    $dir = dirname($root) . '/atlas-bookings';
    if (!is_dir($dir)) @mkdir($dir, 0700, true);
    if (!is_dir($dir) || !is_writable($dir)) return $dir = null;
    if (!is_file("$dir/.htaccess")) @file_put_contents("$dir/.htaccess", "Require all denied\n");
    return $dir;
}

/** Booking codes are short, so the lead email is part of the file name. */
function booking_file($reference, $email) {
    return booking_dir() . '/' . strtoupper($reference) . '_' . substr(hash('sha256', strtolower($email)), 0, 16) . '.json';
}

function trip_file($slug, $date) {
    return booking_dir() . '/trip_' . $slug . '_' . $date . '.json';
}

/** One enquiry, departure or guide of the operations desk. */
function desk_file($kind, $id) {
    return booking_dir() . "/{$kind}_{$id}.json";
}

function desk_records($kind) {
    return array_values(array_filter(array_map('read_record', glob(booking_dir() . "/{$kind}_*.json") ?: array())));
}

/**
 * The prices, dates and promo codes of payment-data.php with the changes made
 * in the admin panel (site.php) on top.
 */
function site_data($data) {
    if (booking_dir() === null) return $data;
    foreach (desk_records('tour') as $record) {
        $slug = $record['slug'];
        $pay = $record['pay'];
        if (!empty($record['deleted']) || !empty($pay['off'])) {
            unset($data['tours'][$slug]);
            continue;
        }
        if (!isset($data['tours'][$slug])) {
            // A new tour brings everything itself; one that left the site stays away.
            if (empty($record['custom']) || !isset($pay['id'], $pay['title'], $pay['day'], $pay['currency'], $pay['singlePercent'], $pay['singleCents'])) continue;
            $data['tours'][$slug] = array('departures' => array());
        }
        $dates = array_filter(array_replace($data['tours'][$slug]['departures'], $pay['departures']));
        $data['tours'][$slug] = array_merge($data['tours'][$slug], $pay, array('departures' => $dates));
    }
    $promos = array_column($data['promos'], null, 'code');
    foreach (desk_records('promo') as $record) {
        if (!empty($record['removed'])) unset($promos[$record['code']]);
        else $promos[$record['code']] = $record;
    }
    $data['promos'] = array_values($promos);
    return $data;
}

/** Keeps a website enquiry for the operations desk. Sent twice on one day, it is kept once. */
function save_inquiry($fields) {
    if (booking_dir() === null) return;
    $id = 'web-' . substr(hash('sha256', strtolower($fields['email']) . '|' . $fields['message'] . '|' . gmdate('Y-m-d')), 0, 20);
    change_record(desk_file('inquiry', $id), function ($record) use ($id, $fields) {
        return $record !== null ? null : array_merge(array('id' => $id, 'status' => 'new', 'createdAt' => gmdate('c')), $fields);
    });
}

function read_record($file) {
    $data = is_file($file) ? json_decode((string) @file_get_contents($file), true) : null;
    return is_array($data) ? $data : null;
}

/**
 * Changes one record while no other request can: $change gets the record (or
 * null) and returns the new one, or null to leave it as it is.
 */
function change_record($file, $change) {
    $lock = @fopen($file . '.lock', 'c');
    if (!$lock || !flock($lock, LOCK_EX)) throw new Exception('The booking record is locked.');
    try {
        $next = $change(read_record($file));
        if ($next !== null) {
            $temp = $file . '.tmp';
            $json = json_encode($next, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
            if ($json === false || @file_put_contents($temp, $json) !== strlen($json) || !@rename($temp, $file)) {
                throw new Exception('The booking record could not be written.');
            }
            @chmod($file, 0600);
        }
        return $next !== null ? $next : read_record($file);
    } finally {
        flock($lock, LOCK_UN);
        fclose($lock);
    }
}

function all_bookings() {
    $found = array();
    foreach (glob(booking_dir() . '/*.json') ?: array() as $file) {
        // Bookings start with their code in capitals; the other records with their kind.
        if (preg_match('/^[a-z]+_/', basename($file)) === 1) continue;
        $record = read_record($file);
        if ($record !== null && isset($record['booking'])) $found[$file] = $record;
    }
    return $found;
}

/** What the booking says about money, worked out from its instalments. */
function settle_booking($booking) {
    $open = 0;
    foreach (isset($booking['installments']) ? $booking['installments'] : array() as $item) {
        if ($item['status'] !== 'paid') $open += $item['amountCents'];
    }
    $booking['remainingBalanceCents'] = $open;
    $booking['paidAmountCents'] = max(0, $booking['totalPriceCents'] - $open);
    $booking['paymentStatus'] = $open === 0 ? 'paid' : 'deposit_paid';
    return $booking;
}

/** The payment side of a booking, read from its Stripe payment and never from the browser. */
function payment_fields($pi) {
    $meta = $pi['metadata'];
    $currency = strtoupper($pi['currency']);
    $advisor = !empty($meta['advisor_agency']);
    $gross = (int) $meta['gross_total_cents'];
    $discounts = (int) $meta['promo_discount_cents'] + (int) $meta['full_pay_discount_cents'];
    return settle_booking(array(
        'tourSlug' => $meta['tour_slug'], 'tourTitle' => $meta['tour_title'], 'departureDate' => $meta['departure_date'],
        'guests' => (int) $meta['guests'], 'leadEmail' => $meta['lead_email'], 'currency' => $currency,
        'totalPriceCents' => $advisor ? $gross - $discounts : (int) $meta['net_total_cents'],
        'grossTotalCents' => $gross,
        'promoCode' => !empty($meta['promo_code']) ? $meta['promo_code'] : null,
        'promoDiscountCents' => (int) $meta['promo_discount_cents'],
        'fullPayDiscountCents' => (int) $meta['full_pay_discount_cents'],
        'paymentPlan' => $meta['payment_plan'],
        'stripePaymentIntentId' => $pi['id'],
        'installments' => stored_installments($meta, $currency),
    ));
}

/** Copies the current state of a Stripe payment into its booking, if we hold that booking. */
function refresh_payment($pi) {
    if (booking_dir() === null || empty($pi['metadata']['booking_reference'])) return null;
    $file = booking_file($pi['metadata']['booking_reference'], $pi['metadata']['lead_email']);
    if (!is_file($file)) return null;
    return change_record($file, function ($record) use ($pi) {
        if ($record === null) return null;
        $record['booking'] = array_merge($record['booking'], payment_fields($pi), array('updatedAt' => gmdate('c')));
        return $record;
    });
}

/** Whether this browser holds the key it was given when it made or looked up the booking. */
function has_key($record, $key) {
    if (!is_string($key) || strlen($key) < 32) return false;
    foreach ($record['keys'] as $known) {
        if (hash_equals($known, hash('sha256', $key))) return true;
    }
    return false;
}

/** Whose sign-in opens a booking: the advisor's for an advisor booking, so clients never see its prices. */
function owned_by($booking, $user) {
    if ($user === null || $user['email'] === '') return false;
    $email = empty($booking['isAdvisorBooking']) ? $booking['leadEmail']
        : (isset($booking['advisorDetails']['advisorEmail']) ? (string) $booking['advisorDetails']['advisorEmail'] : '');
    return strtolower($email) === $user['email'];
}

function add_key($record, $key) {
    if (is_string($key) && preg_match('/^[a-f0-9]{32,128}$/', $key) === 1 && !has_key($record, $key)) {
        $record['keys'][] = hash('sha256', $key);
        $record['keys'] = array_slice($record['keys'], -10);
    }
    return $record;
}

function http_json($url, $token, $post = null) {
    $ch = curl_init($url);
    $headers = array('Content-Type: application/json', 'Referer: https://atlasglobaltours.com/');
    if ($token !== '') $headers[] = 'Authorization: Bearer ' . $token;
    curl_setopt_array($ch, array(CURLOPT_HTTPHEADER => $headers, CURLOPT_RETURNTRANSFER => true, CURLOPT_CONNECTTIMEOUT => 8, CURLOPT_TIMEOUT => 15));
    if ($post !== null) curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($post));
    $raw = curl_exec($ch);
    $data = is_string($raw) ? json_decode($raw, true) : null;
    return array((int) curl_getinfo($ch, CURLINFO_HTTP_CODE), is_array($data) ? $data : array());
}

/**
 * Who sent the request, from their Firebase sign-in: array('email', 'role', 'name'), or
 * null for a visitor. Google checks the token; the role is the one an admin gave
 * in the accounts list, which firestore.rules keeps users from changing.
 */
function signed_in_user($cfg) {
    $token = isset($_SERVER['HTTP_X_ATLAS_AUTH']) ? (string) $_SERVER['HTTP_X_ATLAS_AUTH'] : '';
    if (preg_match('/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/', $token) !== 1) return null;
    $data = include __DIR__ . '/payment-data.php';
    $fb = $data['firebase'];
    $auth = isset($cfg['google_base']) ? $cfg['google_base'] : 'https://identitytoolkit.googleapis.com';
    $store = isset($cfg['google_base']) ? $cfg['google_base'] : 'https://firestore.googleapis.com';
    list($status, $answer) = http_json("$auth/v1/accounts:lookup?key=" . rawurlencode($fb['apiKey']), '', array('idToken' => $token));
    if ($status !== 200 || empty($answer['users'][0]['localId'])) {
        error_log('[bookings] Sign-in not accepted: ' . $status . ' ' . (isset($answer['error']['message']) ? $answer['error']['message'] : ''));
        return null;
    }
    $user = $answer['users'][0];
    $email = strtolower(isset($user['email']) ? $user['email'] : '');
    if (!empty($user['disabled'])) return null;
    // Only a confirmed address opens the bookings made with it.
    if (empty($user['emailVerified'])) $email = '';
    $name = clean_line(!empty($user['displayName']) ? $user['displayName'] : (isset($user['email']) ? $user['email'] : ''), 120);
    if ($email !== '' && $email === strtolower($fb['adminEmail'])) return array('email' => $email, 'role' => 'admin', 'name' => $name);
    list($status, $doc) = http_json("$store/v1/projects/{$fb['projectId']}/databases/{$fb['databaseId']}/documents/users/" . rawurlencode($user['localId']), $token);
    $value = function ($key) use ($doc) { return isset($doc['fields'][$key]['stringValue']) ? $doc['fields'][$key]['stringValue'] : ''; };
    $role = $status === 200 && $value('approvalStatus') === 'approved' ? $value('role') : '';
    return array('email' => $email, 'role' => in_array($role, array('admin', 'operations'), true) ? $role : 'traveller', 'name' => $name);
}
