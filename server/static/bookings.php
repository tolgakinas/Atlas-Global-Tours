<?php
/**
 * Bookings for the static Hostinger deployment, where the Express server and its
 * database (server/databaseRoutes.ts) do not run. .htaccess routes these here:
 *
 *   GET   /api/db/bookings              is the store working?
 *   POST  /api/db/bookings              save a new booking
 *   POST  /api/db/bookings/sync         the bookings this browser or user may see
 *   POST  /api/db/bookings/lookup       open a booking elsewhere, with an emailed code
 *   PATCH /api/db/bookings/<reference>  change a booking, or delete a cancelled one with remove: true (admin)
 *   POST  /api/db/trips                 hotels, meeting point and guide of a departure (staff)
 *   POST  /api/db/desk                  save or remove an enquiry, departure, guide, email template (staff) or advisor (admin)
 *   POST  /api/db/message               email the person of an enquiry or booking (staff)
 *   POST  /api/db/accounts             email an agency: application received (itself), or approved with a password (admin)
 *   POST  /api/db/files                 documents of a booking: add or remove (staff), open (also the traveller)
 *   POST  /api/db/reminders             automatic reminder emails: see (staff), change or test (admin)
 *   POST  /api/db/mail                  bring in new answers from the mailbox (staff)
 *
 * A booking opens for: a browser holding its key, a signed-in user with its email
 * address, and staff. An advisor booking needs an approved advisor's sign-in, which
 * also decides its commission. What was paid comes from Stripe or an admin, not the browser.
 */

define('ATLAS_PAYMENTS_AS_LIBRARY', true);
require_once __DIR__ . '/payments.php';
require_once __DIR__ . '/mailbox.php';
require_once __DIR__ . '/reminders.php';
require_once __DIR__ . '/conversions.php';

/** User data limited to plain text, numbers and small lists. */
function clean_tree($value, $depth = 5) {
    if (is_string($value)) return clean_text($value, 1000);
    if (is_bool($value) || is_int($value) || is_float($value) || $value === null) return $value;
    if (!is_array($value) || $depth === 0) return null;
    $out = array();
    foreach (array_slice($value, 0, 60, true) as $key => $item) {
        if (is_int($key) || preg_match('/^[A-Za-z][A-Za-z0-9_]{0,40}$/', $key) === 1) $out[$key] = clean_tree($item, $depth - 1);
    }
    return $out;
}

/** The booking as this reader may see it, with the details of its trip. */
/** Who the team writes to about a booking: the traveller, or the advisor who made it. */
function contact_email($booking) {
    if (empty($booking['isAdvisorBooking'])) return (string) $booking['leadEmail'];
    return isset($booking['advisorDetails']['advisorEmail']) ? (string) $booking['advisorDetails']['advisorEmail'] : '';
}

/** The conversation as the traveller may see it: what the team sent them and what came from their own address. */
function own_messages($booking) {
    $own = array();
    foreach (isset($booking['staffMessages']) ? $booking['staffMessages'] : array() as $m) {
        if (empty($m['subject'])) continue;
        if (!empty($m['in'])) {
            if (!empty($m['spam']) || strtolower(isset($m['from']) ? $m['from'] : '') !== strtolower(contact_email($booking))) continue;
            $own[] = array_intersect_key($m, array_flip(array('in', 'subject', 'text', 'by', 'at', 'files')));
        } else {
            $own[] = array('subject' => $m['subject'], 'text' => $m['text'], 'by' => 'Atlas Global Tours', 'at' => $m['at']);
        }
    }
    return $own;
}

function booking_for($record, $staff) {
    $booking = $record['booking'];
    $booking['files'] = array_map(function ($f) use ($staff) { return array_diff_key($f, $staff ? array() : array('by' => 1)); }, isset($record['files']) ? $record['files'] : array());
    if (!$staff) {
        $booking['messages'] = own_messages($booking);
        unset($booking['internalNotes'], $booking['staffMessages'], $booking['mailHandledAt']);
    }
    $trip = read_record(trip_file($booking['tourSlug'], $booking['departureDate']));
    if ($trip !== null) $booking['tripDetails'] = $trip;
    return $booking;
}

/** The privacy policy promises that medical and dietary notes go soon after the tour. */
function forget_health_notes($file, $record) {
    $booking = $record['booking'];
    if (!empty($record['healthNotesRemoved']) || strtotime($booking['departureDate'] . 'T00:00:00Z') > time() - 60 * 86400) return $record;
    return change_record($file, function ($record) {
        if ($record === null) return null;
        unset($record['booking']['dietaryNotes']);
        // Travellers write about their health in emails too; those stay in the mailbox only.
        if (isset($record['booking']['staffMessages'])) {
            $record['booking']['staffMessages'] = array_values(array_filter($record['booking']['staffMessages'], function ($m) { return empty($m['in']); }));
        }
        foreach (isset($record['booking']['travellers']) ? $record['booking']['travellers'] : array() as $i => $t) {
            $record['booking']['travellers'][$i]['dietaryNotes'] = '';
        }
        foreach (isset($record['booking']['advisorDetails']['clients']) ? $record['booking']['advisorDetails']['clients'] : array() as $i => $c) {
            $record['booking']['advisorDetails']['clients'][$i]['dietaryRequirements'] = '';
            $record['booking']['advisorDetails']['clients'][$i]['medicalConditions'] = '';
        }
        $record['healthNotesRemoved'] = true;
        return $record;
    });
}

$path = isset($_GET['path']) ? (string) $_GET['path'] : '';
$method = $_SERVER['REQUEST_METHOD'];
$dir = booking_dir();
if ($path === '' && $method === 'GET') send_json(200, array('ok' => $dir !== null, 'ready' => $dir !== null));
if ($dir === null) send_json(503, array('ok' => false, 'error' => 'Bookings cannot be saved right now.'));
if ($method !== 'POST' && $method !== 'PATCH') {
    header('Allow: POST, PATCH');
    send_json(405, array('ok' => false, 'error' => 'Use POST.'));
}
$limits = array('' => 20, 'sync' => 150, 'lookup' => 12, 'trips' => 60, 'desk' => 200, 'message' => 60, 'mail' => 150, 'accounts' => 40, 'files' => 60, 'reminders' => 60);
if (rate_limited('book-' . ($path === '' ? 'new' : (isset($limits[$path]) ? $path : 'edit')), isset($limits[$path]) ? $limits[$path] : 60)) {
    send_json(429, array('ok' => false, 'error' => 'Too many requests. Please try again in a few minutes.'));
}
$body = json_decode((string) file_get_contents('php://input', false, null, 0, $path === 'files' ? 6291456 : 524288), true);
if (!is_array($body)) $body = array();
$cfg = stripe_config();
$user = signed_in_user($cfg);
$role = $user !== null ? $user['role'] : 'visitor';
$staff = $role === 'admin' || $role === 'operations';
$advisor = advisor_profile($user);
$key = isset($body['accessKey']) ? $body['accessKey'] : '';
$text = function ($from, $name, $max) { return clean_line(isset($from[$name]) ? $from[$name] : '', $max); };
$isRef = function ($value) { return is_string($value) && preg_match('/^[A-Za-z0-9-]{4,40}$/', $value) === 1; };

try {
    if ($path === '') {
        $in = clean_tree($body);
        $reference = strtoupper($text($in, 'reference', 40));
        $email = $text($in, 'leadEmail', 254);
        $slug = $text($in, 'tourSlug', 160);
        $title = tour_title($slug);
        $date = $text($in, 'departureDate', 10);
        $guests = isset($in['guests']) && is_int($in['guests']) ? $in['guests'] : 0;
        if (!$isRef($reference) || !valid_email($email) || $title === '' || preg_match('/^\d{4}-\d{2}-\d{2}$/', $date) !== 1 || $guests < 1 || $guests > 50) {
            send_json(400, array('ok' => false, 'error' => 'Missing or invalid booking details.'));
        }
        $trade = !empty($in['isAdvisorBooking']);
        if ($trade && $advisor === null) send_json(403, array('ok' => false, 'error' => 'Please sign in with an approved advisor account.'));
        $booking = array('id' => 'b-' . bin2hex(random_bytes(8)), 'reference' => $reference, 'tourSlug' => $slug, 'tourTitle' => $title,
            'departureDate' => $date, 'guests' => $guests, 'leadEmail' => $email, 'status' => 'confirmed', 'paymentStatus' => 'pending',
            'createdAt' => gmdate('c'), 'updatedAt' => gmdate('c'), 'paidAmountCents' => 0);
        $created = isset($in['createdAt']) ? strtotime((string) $in['createdAt']) : false;
        if ($created && $created < time()) $booking['createdAt'] = gmdate('c', $created);
        foreach (array('tourCode', 'tourType', 'tourId', 'tourImage', 'currency', 'leadName', 'leadPhone', 'specialRequests', 'emergencyContactName',
            'emergencyContactPhone', 'dietaryNotes', 'travellers', 'flightDetails', 'totalPriceCents',
            'grossTotalCents', 'promoCode', 'promoDiscountCents', 'fullPayDiscountCents', 'paymentPlan', 'installmentTerms') as $name) {
            if (isset($in[$name])) $booking[$name] = $in[$name];
        }
        $booking['totalPriceCents'] = isset($booking['totalPriceCents']) && is_int($booking['totalPriceCents']) ? max(0, $booking['totalPriceCents']) : 0;
        $terms = isset($in['advisorDetails']) && is_array($in['advisorDetails']) ? $in['advisorDetails'] : array();
        $published = isset($terms['publishedRetailCents']) && is_int($terms['publishedRetailCents']) ? max(0, $terms['publishedRetailCents']) : $booking['totalPriceCents'];
        $net = null;
        $booking['remainingBalanceCents'] = $booking['totalPriceCents'];
        $booking['installments'] = array();
        foreach (isset($in['installments']) && is_array($in['installments']) ? array_slice($in['installments'], 0, 4) : array() as $i => $item) {
            if (!isset($item['amountCents'], $item['dueDate']) || !is_int($item['amountCents']) || preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) $item['dueDate']) !== 1) continue;
            $booking['installments'][] = array('installmentNumber' => $i + 1, 'totalInstallments' => count($in['installments']),
                'amountCents' => $item['amountCents'], 'currency' => $text($booking, 'currency', 3), 'dueDate' => $item['dueDate'], 'status' => 'pending');
        }
        if ($text($in, 'stripePaymentIntentId', 120) !== '') {
            $pi = verified_payment($cfg, $text($in, 'stripePaymentIntentId', 120), $reference);
            if ($pi === null) send_json(402, array('ok' => false, 'error' => 'The card payment could not be checked.'));
            $booking = array_merge($booking, payment_fields($pi));
            if ($trade !== !empty($pi['metadata']['advisor_agency'])) send_json(402, array('ok' => false, 'error' => 'The card payment could not be checked.'));
            if ($trade) {
                $net = (int) $pi['metadata']['net_total_cents'];
                $published = (int) $pi['metadata']['gross_total_cents'] - (int) $pi['metadata']['promo_discount_cents'] - (int) $pi['metadata']['full_pay_discount_cents'];
            }
        }
        if ($trade) {
            // Who booked and what they earn comes from the sign-in, not from the browser.
            $chosen = isset($terms['commissionRatePercent']) && is_int($terms['commissionRatePercent']) ? $terms['commissionRatePercent'] : $advisor['commissionRate'];
            $clients = advisor_clients(isset($terms['clients']) ? $terms['clients'] : array(), $guests);
            $booking = array_merge($booking, client_summary($clients), array('isAdvisorBooking' => true, 'advisorDetails' => array_merge(array(
                'advisorId' => $advisor['id'], 'advisorName' => $advisor['name'], 'advisorEmail' => $advisor['email'], 'agencyName' => $advisor['agencyName'],
                'iataCliaNumber' => $advisor['iataClia'], 'paymentMethod' => $net === null ? 'bank_transfer' : 'card', 'clients' => $clients,
            ), advisor_money($published, $advisor['commissionRate'], $chosen, $net))));
            $booking['totalPriceCents'] = $booking['advisorDetails']['grossAmountCents'];
            if ($net === null) $booking['remainingBalanceCents'] = $booking['advisorDetails']['netOperatorAmountCents'];
        }
        $conflict = false;
        $new = false;
        $file = booking_file($reference, $booking['leadEmail']);
        $record = change_record($file, function ($record) use ($file, $booking, $key, $staff, $user, &$conflict, &$new) {
            if ($record === null && is_file(deleted_file($file))) return null;
            $new = $record === null;
            if ($new) return add_key(array('keys' => array(), 'booking' => $booking), $key);
            // Sending it again changes nothing; only its own browser gets an answer.
            $conflict = !$staff && !has_key($record, $key) && !($user !== null && owned_by($record['booking'], $user));
            return null;
        });
        if ($record === null) send_json(410, array('ok' => false, 'error' => 'This booking was deleted by our team. Please contact us if you have questions.'));
        if ($conflict) send_json(409, array('ok' => false, 'error' => 'This booking is already saved.'));
        if ($new) queue_booking($record['booking'], true, $cfg['mode']);
        conversions_after_answer();
        send_json(200, array('ok' => true, 'booking' => booking_for($record, $staff)));
    }

    if ($path === 'sync') {
        reminders_after_answer();
        $found = array();
        $missing = array();
        $deleted = array();
        foreach (isset($body['bookings']) && is_array($body['bookings']) ? array_slice($body['bookings'], 0, 50) : array() as $ask) {
            if (!is_array($ask) || !$isRef(isset($ask['reference']) ? $ask['reference'] : null)) continue;
            $file = booking_file($ask['reference'], $text($ask, 'email', 254));
            $record = read_record($file);
            if ($record === null && is_file(deleted_file($file))) {
                $deleted[] = $ask['reference'];
            } elseif ($record === null) {
                $missing[] = $ask['reference'];
            } elseif (has_key($record, isset($ask['accessKey']) ? $ask['accessKey'] : '')) {
                $found[$file] = $record;
            }
        }
        if ($user !== null) {
            foreach (all_bookings() as $file => $record) {
                if ($staff) $record = forget_health_notes($file, $record);
                if ($record === null) continue;
                if ($staff || owned_by($record['booking'], $user)) $found[$file] = $record;
            }
        }
        $desk = $staff ? array('inquiries' => array_map(function ($i) { return array_merge($i, array('status' => !empty($i['status']) ? $i['status'] : 'new')); }, desk_records('inquiry')), 'departures' => desk_records('departure'), 'guides' => desk_records('guide'), 'templates' => desk_records('template'),
            'advisors' => $role === 'admin' ? desk_records('advisor') : array()) : null;
        send_json(200, array('ok' => true, 'role' => $role, 'advisor' => $advisor, 'missing' => $missing, 'deleted' => $deleted, 'trips' => $staff ? desk_records('trip') : array(), 'desk' => $desk,
            'bookings' => array_map(function ($record) use ($staff) { return booking_for($record, $staff); }, array_values($found))));
    }

    if ($path === 'lookup') {
        $reference = $text($body, 'reference', 40);
        $email = $text($body, 'email', 254);
        if (!$isRef($reference) || !valid_email($email)) send_json(400, array('ok' => false, 'error' => 'Please enter your booking reference and email address.'));
        $file = booking_file($reference, $email);
        // Advisor bookings hold trade prices, so clients cannot open them here.
        $known = read_record($file);
        $known = $known !== null && empty($known['booking']['isAdvisorBooking']);
        $code = preg_replace('/\D/', '', $text($body, 'code', 12));
        if ($code === '') {
            if ($known) {
                $mail = mail_config();
                if ($mail === null) send_json(503, array('ok' => false, 'error' => 'We could not send your code just now. Please try again later.'));
                $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
                $record = change_record($file, function ($record) use ($code) {
                    $record['code'] = array('hash' => password_hash($code, PASSWORD_DEFAULT), 'until' => time() + 900, 'tries' => 0);
                    return $record;
                });
                list($plain, $html) = build_email('Your code to open your booking', array(
                    'Booking Ref' => $record['booking']['reference'], 'Code' => $code,
                ), 'The code works for 15 minutes. If you did not ask for it, you can ignore this email.');
                smtp_send($mail, $record['booking']['leadEmail'], $mail['recipient'], "$code is your Atlas Global Tours code", $plain, $html);
            }
            // The same answer either way, so nobody can find out which bookings exist.
            send_json(200, array('ok' => true, 'codeSent' => true));
        }
        $opened = false;
        if ($known) {
            $record = change_record($file, function ($record) use ($code, $key, &$opened) {
                $sent = isset($record['code']) ? $record['code'] : null;
                if ($sent === null || $sent['until'] < time() || $sent['tries'] >= 5) return null;
                $opened = password_verify($code, $sent['hash']);
                if ($opened) {
                    unset($record['code']);
                    return add_key($record, $key);
                }
                $record['code']['tries']++;
                return $record;
            });
        }
        if (!$opened) send_json(403, array('ok' => false, 'error' => 'This code is not right or has expired. Please check it, or ask for a new one.'));
        send_json(200, array('ok' => true, 'booking' => booking_for($record, false)));
    }

    if ($path === 'trips') {
        if (!$staff) send_json(403, array('ok' => false, 'error' => 'Please sign in with a staff account.'));
        $slug = $text($body, 'tourSlug', 160);
        $date = $text($body, 'departureDate', 10);
        if (tour_title($slug) === '' || preg_match('/^\d{4}-\d{2}-\d{2}$/', $date) !== 1) send_json(400, array('ok' => false, 'error' => 'Unknown tour or date.'));
        $in = isset($body['details']) && is_array($body['details']) ? $body['details'] : array();
        $trip = array('tourSlug' => $slug, 'departureDate' => $date, 'hotels' => array(), 'updatedAt' => gmdate('c'));
        foreach (array('meetingPoint' => 300, 'meetingTime' => 60, 'guideName' => 120, 'guidePhone' => 60, 'notes' => 1000) as $name => $max) {
            $trip[$name] = clean_text(isset($in[$name]) ? $in[$name] : '', $max);
        }
        foreach (isset($in['hotels']) && is_array($in['hotels']) ? array_slice($in['hotels'], 0, 20) : array() as $hotel) {
            if (!is_array($hotel) || $text($hotel, 'name', 160) === '') continue;
            $trip['hotels'][] = array('name' => $text($hotel, 'name', 160), 'city' => $text($hotel, 'city', 100), 'address' => $text($hotel, 'address', 240),
                'phone' => $text($hotel, 'phone', 60), 'checkIn' => $text($hotel, 'checkIn', 10), 'checkOut' => $text($hotel, 'checkOut', 10));
        }
        change_record(trip_file($slug, $date), function () use ($trip) { return $trip; });
        send_json(200, array('ok' => true, 'trip' => $trip));
    }

    if ($path === 'desk') {
        if (!$staff) send_json(403, array('ok' => false, 'error' => 'Please sign in with a staff account.'));
        $kind = $text($body, 'kind', 20);
        $in = isset($body['item']) && is_array($body['item']) ? $body['item'] : array();
        $fields = array(
            'inquiry' => array('name' => 120, 'email' => 254, 'phone' => 60, 'destination' => 160, 'travelDate' => 80, 'guests' => 40, 'message' => 2500, 'status' => 20, 'assignedStaff' => 120),
            'departure' => array('endDate' => 10, 'status' => 20, 'driverVehicle' => 160, 'notes' => 1000),
            'guide' => array('name' => 120, 'licenseNo' => 60, 'speciality' => 240, 'phone' => 60, 'email' => 254, 'status' => 20),
            'template' => array('name' => 80, 'use' => 10, 'subject' => 200, 'body' => 4000),
            'advisor' => array('email' => 254, 'name' => 120, 'agencyName' => 160, 'iataClia' => 60, 'phone' => 60, 'country' => 80),
        );
        $statuses = array(
            'inquiry' => array('new', 'contacted', 'quoted', 'booked', 'archived'),
            'departure' => array('guaranteed', 'confirmed', 'filling_fast', 'sold_out', 'cancelled'),
            'guide' => array('available', 'on_tour', 'unavailable'),
            'template' => array('active'),
            'advisor' => array('active'),
        );
        if (!isset($fields[$kind])) send_json(400, array('ok' => false, 'error' => 'Unknown record.'));
        if ($kind === 'advisor' && $role !== 'admin') send_json(403, array('ok' => false, 'error' => 'Only an admin can change an advisor.'));
        $new = array();
        if ($kind === 'departure') {
            // One record per tour and date, like the trip details.
            $new = array('tourSlug' => $text($in, 'tourSlug', 160), 'startDate' => $text($in, 'startDate', 10));
            if (tour_title($new['tourSlug']) === '' || preg_match('/^\d{4}-\d{2}-\d{2}$/', $new['startDate']) !== 1) send_json(400, array('ok' => false, 'error' => 'Unknown tour or date.'));
            $id = $new['tourSlug'] . '_' . $new['startDate'];
        } elseif ($kind === 'advisor') {
            // One record per email address, which is how an advisor's sign-in finds it.
            if (!valid_email($text($in, 'email', 254))) send_json(400, array('ok' => false, 'error' => 'Please check the email address.'));
            $in['email'] = strtolower($text($in, 'email', 254));
            $id = advisor_id($in['email']);
        } else {
            $id = $text($in, 'id', 60);
            if (preg_match('/^[a-z0-9-]{3,60}$/', $id) !== 1) send_json(400, array('ok' => false, 'error' => 'Unknown record.'));
        }
        $file = desk_file($kind, $id);
        if (!empty($body['remove'])) {
            if ($role !== 'admin' && ($kind === 'inquiry' || $kind === 'departure')) send_json(403, array('ok' => false, 'error' => 'Only an admin can delete this.'));
            if (is_file($file) && !@unlink($file)) throw new Exception('The record could not be deleted.');
            send_json(200, array('ok' => true));
        }
        $changes = $new;
        foreach ($fields[$kind] as $name => $max) {
            if (isset($in[$name])) $changes[$name] = clean_text($in[$name], $max);
        }
        if (isset($changes['status']) && !in_array($changes['status'], $statuses[$kind], true)) unset($changes['status']);
        if (isset($changes['email']) && $changes['email'] !== '' && !valid_email($changes['email'])) send_json(400, array('ok' => false, 'error' => 'Please check the email address.'));
        if (isset($changes['endDate']) && (preg_match('/^\d{4}-\d{2}-\d{2}$/', $changes['endDate']) !== 1 || $changes['endDate'] < $new['startDate'])) {
            send_json(400, array('ok' => false, 'error' => 'The end date must be on or after the start date.'));
        }
        if (isset($in['capacity']) && is_int($in['capacity'])) $changes['capacity'] = min(100, max(1, $in['capacity']));
        if ($kind === 'advisor' && isset($in['commissionRate'])) {
            if (!is_int($in['commissionRate']) || $in['commissionRate'] < 0 || $in['commissionRate'] > 20) send_json(400, array('ok' => false, 'error' => 'The commission must be a whole number from 0 to 20.'));
            $changes['commissionRate'] = $in['commissionRate'];
        }
        if ($kind === 'guide' && isset($in['languages']) && is_array($in['languages'])) {
            $changes['languages'] = array_values(array_filter(array_map(function ($l) { return clean_line($l, 40); }, array_slice($in['languages'], 0, 12))));
        }
        $note = $kind === 'inquiry' ? clean_text(isset($body['note']) ? $body['note'] : '', 1000) : '';
        $by = $user['name'];
        $record = change_record($file, function ($record) use ($id, $kind, $changes, $note, $by, $statuses) {
            if ($record === null) {
                // A change to a record that someone else has just deleted must not bring half of it back.
                if ($kind !== 'departure' && empty($changes['name'])) return null;
                $record = array('id' => $id, 'status' => $statuses[$kind][0], 'createdAt' => gmdate('c'));
            }
            $record = array_merge($record, $changes, array('updatedAt' => gmdate('c')));
            if ($note !== '') {
                $record['noteLog'] = array_slice(array_merge(isset($record['noteLog']) ? $record['noteLog'] : array(), array(array('text' => $note, 'by' => $by, 'at' => gmdate('c')))), -100);
            }
            return $record;
        });
        if ($record === null) send_json(404, array('ok' => false, 'error' => 'This was deleted by someone else.'));
        send_json(200, array('ok' => true, 'item' => $record));
    }

    if ($path === 'mail') {
        if (!$staff) send_json(403, array('ok' => false, 'error' => 'Please sign in with a staff account.'));
        $mail = mail_config();
        if ($mail === null) send_json(200, array('ok' => true, 'mailbox' => array('address' => '', 'checkedAt' => null, 'problem' => 'setup'), 'inquiries' => array(), 'bookings' => array()));
        $found = check_mailbox($mail);
        $inquiries = array();
        $bookings = array();
        foreach ($found['records'] as $record) {
            if (isset($record['booking'])) $bookings[] = booking_for($record, true);
            else $inquiries[] = $record;
        }
        send_json(200, array('ok' => true, 'mailbox' => $found['mailbox'], 'inquiries' => $inquiries, 'bookings' => $bookings));
    }

    if ($path === 'accounts') {
        $uid = $text($body, 'uid', 128);
        $approve = $uid !== '';
        if ($approve ? $role !== 'admin' : $user === null) send_json(403, array('ok' => false, 'error' => 'Please sign in with an admin account.'));
        if (!$approve) $uid = $user['uid'];
        list($status, $value) = account_document($cfg, $uid, $user['token']);
        $to = strtolower($approve ? $value('email') : $user['address']);
        $isAdvisor = $approve ? $value('role') === 'advisor' && $value('approvalStatus') === 'approved'
            : $value('requestedRole') === 'advisor' && $value('approvalStatus') === 'pending';
        if ($status !== 200 || !$isAdvisor || !valid_email($to)) send_json(400, array('ok' => false, 'error' => $approve ? 'This account is not an approved advisor.' : 'There is no advisor application for this account.'));
        $file = desk_file('account', substr(hash('sha256', $uid), 0, 32));
        if (!$approve) {
            $secret = isset($body['secret']) && is_string($body['secret']) && preg_match('/^[A-Za-z0-9]{24,64}$/', $body['secret']) === 1 ? $body['secret'] : '';
            $first = false;
            change_record($file, function ($record) use ($secret, &$first) {
                if ($record !== null) return null;
                $first = true;
                return array('secrets' => $secret !== '' ? array($secret) : array(), 'createdAt' => gmdate('c'));
            });
            // One email for each application, so nobody can use this to fill a mailbox.
            if (!$first) send_json(200, array('ok' => true));
        }
        $mail = mail_config();
        if ($mail === null) send_json(503, array('ok' => false, 'error' => 'Email is not set up on the server.'));
        // The name was typed by a stranger: never let it carry a link into our email.
        $name = $value('displayName');
        $hello = preg_match('/^[\p{L}\p{M}][\p{L}\p{M} \'’-]{0,79}$/u', $name) === 1 ? "Hello $name," : 'Hello,';
        $password = $approve ? new_advisor_password($cfg, $file, $uid, $to) : '';
        if (!$approve) {
            $subject = 'We have received your advisor application';
            $lines = array("Thank you for applying for an advisor account with Atlas Global Tours. We are reviewing your application now.",
                'You will also receive a separate email with a link that confirms your email address. Please open that link, because you need a confirmed address to sign in.',
                'Once your application is approved, we will email you your username and password.',
                'If you did not apply, you can ignore this email.');
        } else {
            $subject = 'Your advisor account is approved';
            $lines = array('Good news: your advisor account with Atlas Global Tours is approved.',
                'Sign in here: https://atlasglobaltours.com/advisor',
                "Username: $to\n" . ($password !== '' ? "Password: $password" : 'Password: the one you chose. If you do not have it, enter your email address on the sign-in page and choose "Forgot password?".'),
                $password !== '' ? 'Please change this password after you sign in: choose "Change password" at the top of your advisor panel.' : '',
                'If you have not confirmed your email address yet, we send you a confirmation link the first time you sign in. Open it, then sign in again.');
        }
        list($plain, $html) = build_letter(implode("\n\n", array_filter(array_merge(array($hello), $lines, array("Kind regards,\nAtlas Global Tours")))));
        try {
            smtp_send($mail, $to, $mail['recipient'], $subject, $plain, $html);
        } catch (Exception $e) {
            error_log('[bookings.php] Account email failed: ' . $e->getMessage());
            send_json(502, array('ok' => false, 'error' => 'The email could not be sent. Please try again.'));
        }
        if ($approve && is_file($file)) change_record($file, function ($record) { return array('secrets' => array(), 'approvedAt' => gmdate('c')) + $record; });
        send_json(200, array('ok' => true, 'password' => $password !== ''));
    }

    if ($path === 'reminders') {
        if (!$staff) send_json(403, array('ok' => false, 'error' => 'Please sign in with a staff account.'));
        $kinds = reminder_kinds();
        $test = $text($body, 'test', 30);
        $save = isset($body['save']) && is_array($body['save']) ? $body['save'] : null;
        if (($test !== '' || $save !== null) && $role !== 'admin') send_json(403, array('ok' => false, 'error' => 'Only an admin can change the reminders.'));
        $settings = read_record(reminder_file()) ?: array();
        if ($save !== null) {
            $texts = array();
            foreach (isset($save['texts']) && is_array($save['texts']) ? $save['texts'] : array() as $kind => $t) {
                if (!isset($kinds[$kind])) continue;
                $subject = $text(is_array($t) ? $t : array(), 'subject', 200);
                $letter = clean_text(is_array($t) && isset($t['body']) ? $t['body'] : '', 6000);
                if ($t !== null && ($subject === '' || $letter === '')) send_json(400, array('ok' => false, 'error' => 'Please write a subject and a text.'));
                $texts[$kind] = $t === null ? null : array('subject' => $subject, 'body' => $letter);
            }
            $settings = change_record(reminder_file(), function ($settings) use ($save, $texts, $user) {
                $settings = $settings ?: array('on' => false, 'texts' => array());
                foreach ($texts as $kind => $t) {
                    if ($t === null) unset($settings['texts'][$kind]);
                    else $settings['texts'][$kind] = $t;
                }
                if (isset($save['on'])) $settings['on'] = $save['on'] === true;
                $settings['changedBy'] = $user['name'];
                $settings['changedAt'] = gmdate('c');
                return $settings;
            });
        }
        if ($test !== '') {
            if (!isset($kinds[$test])) send_json(400, array('ok' => false, 'error' => 'Unknown email.'));
            $mail = mail_config();
            if ($mail === null) send_json(503, array('ok' => false, 'error' => 'Email is not set up on the server.'));
            $to = $user['email'] !== '' ? $user['email'] : $mail['recipient'];
            $sample = array('name' => 'Test Traveller', 'reference' => 'TEST-000', 'tour' => 'Example tour', 'departure' => reminder_date(gmdate('Y-m-d', time() + 14 * 86400)), 'link' => 'https://atlasglobaltours.com/login',
                'amount' => 'USD 500.00', 'due' => reminder_date(gmdate('Y-m-d', time() + 7 * 86400)), 'missing' => "- the full name and passport details of every traveller\n- your arrival flight (flight number and date)");
            $t = reminder_text($settings, $test);
            list($plain, $html) = build_letter(reminder_fill($t['body'], $sample));
            try {
                smtp_send($mail, $to, $mail['recipient'], '[Test] ' . clean_line(reminder_fill($t['subject'], $sample), 190), $plain, $html);
            } catch (Exception $e) {
                error_log('[bookings.php] Reminder test failed: ' . $e->getMessage());
                send_json(502, array('ok' => false, 'error' => 'The test email could not be sent. Please try again.'));
            }
            send_json(200, array('ok' => true, 'sentTo' => $to));
        }
        $list = array();
        foreach ($kinds as $kind => $k) $list[] = array('id' => $kind, 'name' => $k['name'], 'when' => $k['when'], 'changed' => isset($settings['texts'][$kind])) + reminder_text($settings, $kind);
        send_json(200, array('ok' => true, 'on' => !empty($settings['on']), 'canSend' => mail_config() !== null, 'emails' => $list) + reminder_overview($settings));
    }

    if ($path === 'files') {
        // Documents for one trip, such as tickets. They stay outside the public folder.
        $file = $isRef($text($body, 'reference', 40)) ? booking_file($text($body, 'reference', 40), $text($body, 'leadEmail', 254)) : '';
        $record = $file !== '' ? read_record($file) : null;
        $owner = $record !== null && (has_key($record, $key) || owned_by($record['booking'], $user));
        if (!$staff && !$owner) send_json(403, array('ok' => false, 'error' => 'Please open your booking again to see its documents.'));
        if ($record === null) send_json(404, array('ok' => false, 'error' => 'This booking could not be found.'));
        $folder = booking_dir() . '/files';
        $id = $text($body, 'id', 40);
        $known = null;
        foreach (isset($record['files']) ? $record['files'] : array() as $f) if ($f['id'] === $id) $known = $f;
        if ($action = $text($body, 'action', 10)) {
            if (!$staff) send_json(403, array('ok' => false, 'error' => 'Please sign in with a staff account.'));
        }
        if ($action === 'add') {
            $data = base64_decode(isset($body['data']) && is_string($body['data']) ? $body['data'] : '', true);
            $type = !is_string($data) ? '' : (strncmp($data, '%PDF-', 5) === 0 ? 'application/pdf' : (strncmp($data, "\xFF\xD8\xFF", 3) === 0 ? 'image/jpeg' : (strncmp($data, "\x89PNG\r\n\x1A\n", 8) === 0 ? 'image/png' : '')));
            if ($type === '') send_json(400, array('ok' => false, 'error' => 'Please choose a PDF, JPG or PNG file.'));
            if (strlen($data) > 4194304) send_json(400, array('ok' => false, 'error' => 'This file is larger than 4 MB. Please choose a smaller one.'));
            if (isset($record['files']) && count($record['files']) >= 20) send_json(400, array('ok' => false, 'error' => 'A booking can have 20 documents. Please remove one first.'));
            $endings = array('application/pdf' => '.pdf', 'image/jpeg' => '.jpg', 'image/png' => '.png');
            $name = trim(preg_replace('/\.(pdf|jpe?g|png)$/i', '', preg_replace('/[\\\\\/:*?"<>|]+/', ' ', $text($body, 'name', 120))), ' .');
            $new = array('id' => bin2hex(random_bytes(16)), 'name' => ($name !== '' ? $name : 'Document') . $endings[$type], 'type' => $type, 'size' => strlen($data), 'by' => $user['name'], 'at' => gmdate('c'));
            if ((!is_dir($folder) && !@mkdir($folder, 0700) && !is_dir($folder)) || @file_put_contents($folder . '/' . $new['id'], $data) !== strlen($data)) {
                @unlink($folder . '/' . $new['id']);
                send_json(502, array('ok' => false, 'error' => 'The document could not be saved. Please try again.'));
            }
            @chmod($folder . '/' . $new['id'], 0600);
            $record = change_record($file, function ($record) use ($new) {
                if ($record === null) return null;
                $record['files'] = array_merge(isset($record['files']) ? $record['files'] : array(), array($new));
                return $record;
            });
        } elseif ($known === null) {
            send_json(404, array('ok' => false, 'error' => 'This document is no longer there.'));
        } elseif ($action === 'remove') {
            $record = change_record($file, function ($record) use ($id) {
                if ($record === null) return null;
                $record['files'] = array_values(array_filter($record['files'], function ($f) use ($id) { return $f['id'] !== $id; }));
                return $record;
            });
            @unlink($folder . '/' . $id);
        } else {
            $data = @file_get_contents($folder . '/' . $known['id']);
            if ($data === false) send_json(404, array('ok' => false, 'error' => 'This document is no longer there.'));
            send_json(200, array('ok' => true, 'name' => $known['name'], 'type' => $known['type'], 'data' => base64_encode($data)));
        }
        send_json(200, array('ok' => true, 'booking' => booking_for($record, $staff)));
    }

    if ($path === 'message' && !empty($body['own'])) {
        // A traveller writes to the team from their bookings page.
        $file = $isRef($text($body, 'reference', 40)) ? booking_file($text($body, 'reference', 40), $text($body, 'leadEmail', 254)) : '';
        $record = $file !== '' ? read_record($file) : null;
        if ($record === null || (!has_key($record, $key) && !owned_by($record['booking'], $user))) send_json(403, array('ok' => false, 'error' => 'Please open your booking again to write to us.'));
        $message = clean_text(isset($body['message']) ? $body['message'] : '', 4000);
        if ($message === '') send_json(400, array('ok' => false, 'error' => 'Please write a message.'));
        $b = $record['booking'];
        $from = contact_email($b);
        $name = $text($b, 'leadName', 120);
        $sent = array('in' => true, 'subject' => 'Message about ' . $b['reference'], 'text' => $message, 'by' => $name !== '' ? $name : $from, 'from' => $from, 'at' => gmdate('c'), 'mid' => 'page-' . bin2hex(random_bytes(8)));
        $isNew = false;
        $record = change_record($file, function ($record) use ($sent, &$isNew) {
            if ($record === null) return null;
            $log = isset($record['booking']['staffMessages']) ? $record['booking']['staffMessages'] : array();
            $last = end($log);
            // Pressing the button twice sends it once.
            if ($last && !empty($last['in']) && $last['text'] === $sent['text'] && strtotime($last['at']) > time() - 120) return null;
            $isNew = true;
            $record['booking']['staffMessages'] = array_slice(array_merge($log, array($sent)), -100);
            return $record;
        });
        // It is on the operations desk now; the email only tells the team sooner.
        if ($isNew) try {
            mail_team("[Message] [{$b['reference']}] $name", 'Message from a traveller', array('Booking Ref' => $b['reference'], 'Tour' => $b['tourTitle'], 'Departure' => $b['departureDate'],
                'Name' => $name, 'Email' => $from, 'Message' => $message, 'Next' => 'Please answer from the operations desk, so that the traveller also sees it on the bookings page.'), $from, 'Sent automatically by the traveller portal.');
        } catch (Exception $e) {
            error_log('[bookings.php] Message notice failed: ' . $e->getMessage());
        }
        send_json(200, array('ok' => true, 'booking' => booking_for($record, $staff)));
    }

    if ($path === 'message') {
        if (!$staff) send_json(403, array('ok' => false, 'error' => 'Please sign in with a staff account.'));
        $subject = $text($body, 'subject', 200);
        $message = clean_text(isset($body['message']) ? $body['message'] : '', 6000);
        $handled = !empty($body['handled']);
        if (!$handled && ($subject === '' || $message === '')) send_json(400, array('ok' => false, 'error' => 'Please write a subject and a message.'));
        // The address comes from the record, never from the request.
        $inquiryId = $text($body, 'inquiryId', 60);
        if ($inquiryId !== '') {
            $file = preg_match('/^[a-z0-9-]{3,60}$/', $inquiryId) === 1 ? desk_file('inquiry', $inquiryId) : '';
            $record = $file !== '' ? read_record($file) : null;
            $to = $record !== null ? $text($record, 'email', 254) : '';
        } else {
            $file = $isRef($text($body, 'reference', 40)) ? booking_file($text($body, 'reference', 40), $text($body, 'leadEmail', 254)) : '';
            $record = $file !== '' ? read_record($file) : null;
            $to = $record === null ? '' : (empty($record['booking']['isAdvisorBooking']) ? $record['booking']['leadEmail']
                : (isset($record['booking']['advisorDetails']['advisorEmail']) ? (string) $record['booking']['advisorDetails']['advisorEmail'] : ''));
        }
        if ($record === null) send_json(404, array('ok' => false, 'error' => 'This was not found. It may have been deleted.'));
        $log = $inquiryId !== '' ? (isset($record['noteLog']) ? $record['noteLog'] : array()) : (isset($record['booking']['staffMessages']) ? $record['booking']['staffMessages'] : array());
        if ($handled) {
            // The traveller's last email needs no answer.
            $next = change_record($file, function ($record) use ($inquiryId) {
                if ($record === null) return null;
                if ($inquiryId !== '') $record['mailHandledAt'] = gmdate('c');
                else $record['booking']['mailHandledAt'] = gmdate('c');
                return $record;
            });
            if ($next === null) send_json(404, array('ok' => false, 'error' => 'This was not found. It may have been deleted.'));
            send_json(200, $inquiryId !== '' ? array('ok' => true, 'item' => $next) : array('ok' => true, 'booking' => booking_for($next, true)));
        }
        $answered = null;
        foreach ($log as $item) if (!empty($item['in'])) $answered = $item;
        if (!valid_email($to)) send_json(400, array('ok' => false, 'error' => 'There is no email address to send this to.'));
        $mail = mail_config();
        if ($mail === null) send_json(503, array('ok' => false, 'error' => 'Email is not set up on the server.'));
        list($plain, $html) = build_letter($message, $answered !== null ? clean_text($answered['text'], 2500) : ($inquiryId !== '' ? clean_text(isset($record['message']) ? $record['message'] : '', 2500) : ''));
        try {
            // Also to the mailbox the desk reads, when the team's address is another one.
            $replyTo = array_unique(array(strtolower($mail['recipient']), strtolower(isset($mail['imap_user']) ? $mail['imap_user'] : $mail['smtp_user'])));
            $mid = smtp_send($mail, $to, $replyTo, $subject, $plain, $html, $answered !== null && $answered['mid'][0] === '<' ? $answered['mid'] : '');
        } catch (Exception $e) {
            error_log('[bookings.php] Staff message failed: ' . $e->getMessage());
            send_json(502, array('ok' => false, 'error' => 'The email could not be sent. Please try again.'));
        }
        $sent = array('subject' => $subject, 'text' => $message, 'by' => $user['name'], 'at' => gmdate('c'), 'mid' => $mid);
        $next = change_record($file, function ($record) use ($sent, $inquiryId) {
            if ($record === null) return null;
            if ($inquiryId !== '') {
                $record['noteLog'] = array_slice(array_merge(isset($record['noteLog']) ? $record['noteLog'] : array(), array($sent)), -100);
                if ($record['status'] === 'new') $record['status'] = 'contacted';
                if (empty($record['assignedStaff'])) $record['assignedStaff'] = $sent['by'];
                $record['updatedAt'] = $sent['at'];
            } else {
                $record['booking']['staffMessages'] = array_slice(array_merge(isset($record['booking']['staffMessages']) ? $record['booking']['staffMessages'] : array(), array($sent)), -100);
            }
            return $record;
        });
        if ($next === null) send_json(200, array('ok' => true));
        send_json(200, $inquiryId !== '' ? array('ok' => true, 'item' => $next) : array('ok' => true, 'booking' => booking_for($next, true)));
    }

    // PATCH /api/db/bookings/<reference>
    $email = $text($body, 'leadEmail', 254);
    $file = $isRef($path) ? booking_file($path, $email) : '';
    $record = $file !== '' ? read_record($file) : null;
    $owner = $record !== null && (has_key($record, $key) || owned_by($record['booking'], $user));
    if (!$owner && !$staff) send_json(403, array('ok' => false, 'error' => 'Please open your booking again to change it.'));
    if ($record === null) send_json(404, array('ok' => false, 'error' => 'This booking could not be found.'));

    if (!empty($body['remove'])) {
        if ($role !== 'admin') send_json(403, array('ok' => false, 'error' => 'Only an admin can delete a booking.'));
        $problem = delete_booking($file, !empty($body['evenIfPaid']));
        if ($problem !== '') send_json(409, array('ok' => false, 'error' => $problem));
        error_log('[bookings.php] ' . strtoupper($path) . ' was deleted by ' . $user['email']);
        send_json(200, array('ok' => true, 'deleted' => true));
    }

    $in = clean_tree($body);
    $names = array('dietaryNotes', 'specialRequests', 'emergencyContactName', 'emergencyContactPhone', 'travellers', 'flightDetails');
    if ($staff) array_push($names, 'assignedGuide', 'internalNotes');
    $changes = array_intersect_key($in, array_flip($names));
    if (isset($in['status']) && $in['status'] === 'cancelled') {
        if ($role === 'operations' && !$owner && $record['booking']['paymentStatus'] === 'paid') send_json(403, array('ok' => false, 'error' => 'Only an admin can cancel a paid booking.'));
        $changes['status'] = 'cancelled';
    } elseif (isset($in['status']) && $staff && in_array($in['status'], array('confirmed', 'pending'), true)) {
        $changes['status'] = $in['status'];
    }
    $payment = array();
    if ($role === 'admin') {
        foreach (array('paid', 'deposit_paid', 'pending', 'refunded') as $status) {
            if (isset($in['paymentStatus']) && $in['paymentStatus'] === $status) $payment['paymentStatus'] = $status;
        }
        foreach (array('paidAmountCents', 'remainingBalanceCents') as $name) {
            if (isset($in[$name]) && is_int($in[$name]) && $in[$name] >= 0) $payment[$name] = $in[$name];
        }
        // Payments by card count in Stripe too, so a payment link closes once its amount came another way.
        $paidNow = array();
        foreach (isset($in['installments']) && is_array($in['installments']) ? $in['installments'] : array() as $item) {
            if (isset($item['installmentNumber'], $item['status'])) $paidNow[$item['installmentNumber']] = $item['status'] === 'paid';
        }
        if ($paidNow && !empty($record['booking']['stripePaymentIntentId'])) {
            $pi = stripe_api($cfg, 'GET', 'payment_intents/' . $record['booking']['stripePaymentIntentId']);
            $pi = mark_installments($cfg, $pi, $paidNow);
            $payment = array_intersect_key(payment_fields($pi), array_flip(array('paymentStatus', 'paidAmountCents', 'remainingBalanceCents', 'installments')));
        } elseif ($paidNow) {
            $payment['installments'] = $record['booking']['installments'];
            foreach ($payment['installments'] as $i => $item) {
                if (isset($paidNow[$item['installmentNumber']])) $payment['installments'][$i]['status'] = $paidNow[$item['installmentNumber']] ? 'paid' : 'pending';
            }
        }
    }
    $trade = !empty($record['booking']['isAdvisorBooking']) && isset($record['booking']['advisorDetails']);
    if ($trade && isset($in['clients'])) {
        $clients = advisor_clients($in['clients'], $record['booking']['guests']);
        if (!$clients || $clients[0]['firstName'] === '' || $clients[0]['lastName'] === '') send_json(400, array('ok' => false, 'error' => 'Please fill in the name of the lead client.'));
        $known = isset($record['booking']['advisorDetails']['clients']) ? $record['booking']['advisorDetails']['clients'] : array();
        // Rooms are part of the price, so they only change with the team.
        foreach ($clients as $i => $c) $clients[$i]['roomPreference'] = isset($known[$i]['roomPreference']) ? $known[$i]['roomPreference'] : '';
        $changes = array_merge($changes, client_summary($clients), array('advisorDetails' => array_merge($record['booking']['advisorDetails'], array('clients' => $clients))));
    }
    $before = $record['booking'];
    $record = change_record($file, function ($record) use ($changes, $payment) {
        if ($record === null) return null;
        $record['booking'] = array_merge($record['booking'], $changes, $payment, array('updatedAt' => gmdate('c')));
        return $record;
    });
    if ($record === null) send_json(404, array('ok' => false, 'error' => 'This booking could not be found.'));
    // The first payment of a booking makes it a sale.
    if ($payment) {
        queue_booking($record['booking'], false, $cfg['mode']);
        conversions_after_answer();
    }

    // Nobody should pay for a cancelled trip. Confirmed again, its payment links work again.
    $now = $record['booking'];
    $close = $now['status'] === 'cancelled' && (isset($changes['status']) || $payment);
    $reopen = $before['status'] === 'cancelled' && $now['status'] === 'confirmed' && $now['paymentStatus'] !== 'refunded';
    if (($close || $reopen) && !empty($now['stripePaymentIntentId'])) {
        try {
            $failed = switch_links($cfg, $now['stripePaymentIntentId'], $reopen);
        } catch (StripeError $e) {
            error_log('[bookings.php] Payment links: ' . $e->getMessage());
            $failed = array('all');
        }
        if ($failed) {
            try {
                mail_team("[Please check] [{$now['reference']}] Payment links are not " . ($reopen ? 'open' : 'closed'), 'Payment links need a check', array(
                    'Booking Ref' => $now['reference'], 'Tour' => $now['tourTitle'], 'Name' => $text($now, 'leadName', 120), 'Payments' => implode(', ', $failed),
                    'Next' => 'The booking is ' . ($reopen ? 'confirmed again' : 'cancelled') . ', but Stripe did not ' . ($reopen ? 'open' : 'close')
                        . ' these payment links. Please ' . ($reopen ? 'activate' : 'deactivate') . ' them in Stripe under Payment Links.',
                ), '', 'Sent automatically by the operations desk.');
            } catch (Exception $e) {
                error_log('[bookings.php] Payment link email failed: ' . $e->getMessage());
            }
        }
    }

    // The team hears about what the traveller changed; the details are in the operations desk.
    if (!$staff) {
        $labels = array('dietaryNotes' => 'Dietary notes', 'specialRequests' => 'Requests', 'emergencyContactName' => 'Emergency contact', 'emergencyContactPhone' => 'Emergency contact',
            'travellers' => 'Traveller details', 'flightDetails' => 'Flights', 'status' => 'Booking cancelled by the ' . ($trade ? 'advisor' : 'traveller'),
            'advisorDetails' => 'Client details', 'leadName' => 'Client details', 'leadPhone' => 'Client details');
        $by = $trade ? $before['advisorDetails']['advisorEmail'] : $before['leadEmail'];
        $changed = array();
        foreach ($changes as $name => $value) {
            if ($value != (isset($before[$name]) ? $before[$name] : '')) $changed[] = $labels[$name];
        }
        if ($changed) {
            $cancelled = isset($changes['status']);
            try {
                mail_team(($cancelled ? '[Cancelled] ' : '[Booking changed] ') . "[{$before['reference']}] " . $text($before, 'leadName', 120), $cancelled ? 'Booking cancelled' : 'Booking changed by the ' . ($trade ? 'advisor' : 'traveller'), array(
                    'Booking Ref' => $before['reference'], 'Tour' => $before['tourTitle'], 'Departure' => $before['departureDate'],
                    'Name' => $text($before, 'leadName', 120), 'Email' => $by, 'Changed' => implode(', ', array_unique($changed)),
                    'Next' => 'Open the booking in the operations desk to see the new details.',
                ), $by, 'Sent automatically by the ' . ($trade ? 'advisor' : 'traveller') . ' portal.');
            } catch (Exception $e) {
                error_log('[bookings.php] Change email failed: ' . $e->getMessage());
            }
        }
    }
    send_json(200, array('ok' => true, 'booking' => booking_for($record, $staff)));
} catch (Exception $e) {
    error_log('[bookings.php] ' . $e->getMessage());
    send_json(502, array('ok' => false, 'error' => 'This could not be saved just now. Please try again.'));
}
