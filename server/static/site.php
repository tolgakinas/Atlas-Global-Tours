<?php
/**
 * What the team changes in the admin panel and every visitor sees, for the static
 * Hostinger deployment. .htaccess routes these here:
 *
 *   GET  /api/db/bootstrap  the published changes: tours, homepage texts, reviews, closed dates
 *   POST /api/db/review     a visitor's review; it waits until the team publishes it
 *   POST /api/db/helpful    "helpful" vote for a review
 *   POST /api/db/site       read, save or remove a change (admin)
 *
 * Only what differs from the published site is kept, next to the bookings
 * (booking-store.php). Card prices follow the same records (site_data()).
 */

define('ATLAS_PAYMENTS_AS_LIBRARY', true);
require_once __DIR__ . '/payments.php';
require_once __DIR__ . '/reminders.php';
require_once __DIR__ . '/conversions.php';

/** Content written by an admin: long texts and lists, but nothing else. */
function clean_content($value, $depth = 7) {
    if (is_string($value)) return clean_text($value, 20000);
    if (is_bool($value) || is_int($value) || is_float($value) || $value === null) return $value;
    if (!is_array($value) || $depth === 0) return null;
    $out = array();
    foreach (array_slice($value, 0, 1000, true) as $key => $item) {
        if (is_int($key) || preg_match('/^[A-Za-z0-9][A-Za-z0-9_-]{0,160}$/', $key) === 1) $out[$key] = clean_content($item, $depth - 1);
    }
    return $out;
}

/** What a changed tour costs, or null when it makes no sense. */
function clean_pay($in) {
    if (!is_array($in)) return null;
    if (!empty($in['off'])) return array('off' => true);
    $pay = array();
    if (isset($in['title'])) $pay['title'] = clean_line($in['title'], 200);
    if (isset($in['id'])) $pay['id'] = clean_line($in['id'], 120);
    if (isset($in['day'])) $pay['day'] = (bool) $in['day'];
    if (isset($in['currency'])) {
        if (!in_array($in['currency'], array('USD', 'EUR'), true)) return null;
        $pay['currency'] = $in['currency'];
    }
    if (isset($in['singlePercent'])) {
        if (!is_numeric($in['singlePercent']) || $in['singlePercent'] < 0 || $in['singlePercent'] > 100) return null;
        $pay['singlePercent'] = $in['singlePercent'] + 0;
    }
    foreach (array('singleCents', 'baseCents', 'originalCents') as $name) {
        if (!isset($in[$name])) continue;
        if (!is_int($in[$name]) || $in[$name] < 0) return null;
        $pay[$name] = $in[$name];
    }
    $pay['departures'] = array();
    foreach (isset($in['departures']) && is_array($in['departures']) ? $in['departures'] : array() as $date => $d) {
        if (preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) $date) !== 1) return null;
        if ($d !== null && (!is_array($d) || count($d) !== 3 || !isset($d[0], $d[1], $d[2]) || !is_int($d[0]) || !is_int($d[1]) || !is_int($d[2]) || $d[0] < 100 || $d[1] < 0)) return null;
        $pay['departures'][$date] = $d === null ? null : array($d[0], $d[1], $d[2]);
    }
    return $pay;
}

/** A tour change as visitors get it. Drafts stay in the admin panel. */
function public_tour($record) {
    $draft = isset($record['data']['is_published']) && $record['data']['is_published'] === false;
    if ($draft && !empty($record['custom'])) return null;
    return array('tourId' => $record['id'], 'deleted' => !empty($record['deleted']),
        'dataJson' => $draft ? array('is_published' => false) : (isset($record['data']) ? $record['data'] : null));
}

/** A review as visitors get it: no email address, and only a published one. */
function public_review($record) {
    if (!empty($record['builtIn'])) {
        return array('id' => $record['id'], 'builtIn' => true, 'hidden' => $record['status'] === 'hidden',
            'helpful' => isset($record['helpful']) ? $record['helpful'] : 0, 'hostReply' => isset($record['hostReply']) ? $record['hostReply'] : null);
    }
    if ($record['status'] !== 'published') return null;
    unset($record['authorEmail'], $record['status'], $record['updatedAt']);
    return $record;
}

/** Someone who gave this address travelled on this tour. */
function has_travelled($email, $slug) {
    foreach (all_bookings() as $record) {
        $b = $record['booking'];
        if ($b['tourSlug'] === $slug && strtolower($b['leadEmail']) === strtolower($email) && $b['status'] !== 'cancelled' && $b['departureDate'] <= gmdate('Y-m-d')) return true;
    }
    return false;
}

$path = isset($_GET['path']) ? (string) $_GET['path'] : '';
$method = $_SERVER['REQUEST_METHOD'];
$ready = booking_dir() !== null;

if ($path === '') {
    $list = function ($kind, $view) use ($ready) { return $ready ? array_values(array_filter(array_map($view, desk_records($kind)))) : array(); };
    $content = $ready ? read_record(desk_file('content', 'site')) : null;
    if ($ready) reminders_after_answer();
    if ($ready) conversions_after_answer();
    send_json(200, array(
        'ok' => true, 'user' => null, 'bookings' => array(), 'advisors' => array(), 'departures' => array(),
        'siteContent' => $content !== null && $content['data'] ? $content['data'] : null,
        'tourOverrides' => $list('tour', 'public_tour'),
        'reviews' => $list('review', 'public_review'),
        // Dates the operations desk closed.
        'closedDates' => $list('departure', function ($d) {
            return in_array($d['status'], array('sold_out', 'cancelled'), true) && $d['startDate'] >= gmdate('Y-m-d')
                ? array('slug' => $d['tourSlug'], 'date' => $d['startDate'], 'status' => $d['status']) : null;
        }),
    ));
}
if ($method !== 'POST') {
    header('Allow: POST');
    send_json(405, array('ok' => false, 'error' => 'Use POST.'));
}
if (!$ready) send_json(503, array('ok' => false, 'error' => 'This cannot be saved right now.'));
$limits = array('review' => 6, 'helpful' => 30, 'site' => 300);
if (!isset($limits[$path])) send_json(404, array('ok' => false, 'error' => 'Unknown request.'));
if (rate_limited('site-' . $path, $limits[$path])) send_json(429, array('ok' => false, 'error' => 'Too many requests. Please try again in a few minutes.'));
$body = json_decode((string) file_get_contents('php://input', false, null, 0, 1048576), true);
if (!is_array($body)) $body = array();
$isId = function ($value) { return is_string($value) && preg_match('/^[A-Za-z0-9-]{3,120}$/', $value) === 1; };
$line = function ($name, $max) use ($body) { return clean_line(isset($body[$name]) ? $body[$name] : '', $max); };

try {
    if ($path === 'review') {
        $rating = isset($body['rating']) && is_int($body['rating']) ? $body['rating'] : 0;
        $email = $line('authorEmail', 254);
        $slug = $line('tourSlug', 160);
        $title = tour_title($slug);
        $comment = clean_text(isset($body['comment']) ? $body['comment'] : '', 5000);
        if ($title === '' || $rating < 1 || $rating > 5 || $line('title', 160) === '' || $line('authorName', 120) === '' || !valid_email($email) || mb_strlen($comment, 'UTF-8') < 20) {
            send_json(400, array('ok' => false, 'error' => 'Please fill in your name, email, a headline and at least 20 characters.'));
        }
        $scores = array();
        foreach (array('guide', 'itinerary', 'value', 'accommodation') as $name) {
            $score = isset($body['categoryRatings'][$name]) ? $body['categoryRatings'][$name] : $rating;
            $scores[$name] = is_int($score) ? min(5, max(1, $score)) : $rating;
        }
        $type = $line('travelerType', 20);
        // The same review sent twice is kept once.
        $id = 'rev-' . substr(hash('sha256', strtolower($email) . '|' . $slug . '|' . $comment), 0, 20);
        $new = false;
        $record = change_record(desk_file('review', $id), function ($record) use ($id, $slug, $rating, $email, $comment, $scores, $type, $line, $body, &$new) {
            if ($record !== null) return null;
            $new = true;
            return array(
                'id' => $id, 'status' => 'pending', 'tourSlug' => $slug, 'authorName' => $line('authorName', 120), 'authorEmail' => $email,
                'authorLocation' => $line('authorLocation', 120), 'rating' => $rating, 'categoryRatings' => $scores, 'title' => $line('title', 160),
                'comment' => $comment, 'travelMonth' => $line('travelMonth', 40),
                'travelerType' => in_array($type, array('Couple', 'Solo', 'Family', 'Friends', 'Group'), true) ? $type : 'Couple',
                'recommended' => !empty($body['recommended']), 'isVerified' => has_travelled($email, $slug), 'helpfulCount' => 0, 'createdAt' => gmdate('c'),
            );
        });
        if ($new) {
            try {
                mail_team("[Review] $title", 'New review to read', array(
                    'Tour' => $title, 'Rating' => "$rating of 5", 'Name' => $record['authorName'], 'Email' => $email, 'Headline' => $record['title'], 'Review' => $comment,
                    'Next' => 'It is not on the website yet. Open Reviews in the admin panel to publish it.',
                ), $email, 'Sent automatically by the review form.');
            } catch (Exception $e) {
                error_log('[site.php] Review email failed: ' . $e->getMessage());
            }
        }
        send_json(200, array('ok' => true));
    }

    if ($path === 'helpful') {
        $id = $line('id', 120);
        if (!$isId($id)) send_json(400, array('ok' => false, 'error' => 'Unknown review.'));
        $step = !empty($body['undo']) ? -1 : 1;
        change_record(desk_file('review', $id), function ($record) use ($step) {
            if ($record === null) return null;
            $field = !empty($record['builtIn']) ? 'helpful' : 'helpfulCount';
            $record[$field] = max(0, (isset($record[$field]) ? $record[$field] : 0) + $step);
            return $record;
        });
        send_json(200, array('ok' => true));
    }

    $user = signed_in_user(stripe_config());
    if ($user === null || $user['role'] !== 'admin') send_json(403, array('ok' => false, 'error' => 'Please sign in with an admin account.'));
    $kind = $line('kind', 20);
    if ($kind === 'list') {
        $content = read_record(desk_file('content', 'site'));
        $data = site_data(include __DIR__ . '/payment-data.php');
        send_json(200, array('ok' => true, 'tours' => desk_records('tour'), 'content' => $content !== null ? $content['data'] : null,
            'reviews' => desk_records('review'), 'promos' => $data['promos']));
    }
    $id = $line('id', 120);
    if (!$isId($id) && !($kind === 'promo' && preg_match('/^[A-Z0-9_-]{3,32}$/', $id) === 1)) send_json(400, array('ok' => false, 'error' => 'Unknown record.'));
    $in = isset($body['data']) && is_array($body['data']) ? $body['data'] : array();
    $stamp = array('updatedAt' => gmdate('c'), 'by' => $user['name']);
    $remove = !empty($body['remove']);
    $base = include __DIR__ . '/payment-data.php';

    if ($kind === 'content') {
        $data = $remove ? array() : clean_content($in, 2);
        change_record(desk_file('content', 'site'), function () use ($data, $stamp) { return array('data' => $data) + $stamp; });
        send_json(200, array('ok' => true));
    }

    if ($kind === 'tour') {
        $file = desk_file('tour', $id);
        if ($remove) {
            if (is_file($file) && !@unlink($file)) throw new Exception('The tour change could not be removed.');
            send_json(200, array('ok' => true));
        }
        $slug = $line('slug', 160);
        $builtIn = false;
        foreach ($base['tours'] as $known => $tour) {
            if ($tour['id'] === $id) $builtIn = $known;
            elseif ($known === $slug) send_json(400, array('ok' => false, 'error' => 'Another tour already has this web address.'));
        }
        foreach (desk_records('tour') as $other) {
            if ($other['id'] !== $id && $other['slug'] === $slug) send_json(400, array('ok' => false, 'error' => 'Another tour already has this web address.'));
        }
        if ($builtIn !== false ? $slug !== $builtIn : preg_match('/^[a-z0-9]+(-[a-z0-9]+)*$/', $slug) !== 1) {
            send_json(400, array('ok' => false, 'error' => 'The web address may only have small letters, numbers and dashes.'));
        }
        $pay = isset($body['pay']) ? clean_pay($body['pay']) : array('departures' => array());
        if ($pay === null) send_json(400, array('ok' => false, 'error' => 'Please check the prices and dates.'));
        $record = array('id' => $id, 'slug' => $slug, 'custom' => $builtIn === false, 'deleted' => !empty($body['deleted']), 'data' => clean_content($in), 'pay' => $pay) + $stamp;
        change_record($file, function () use ($record) { return $record; });
        send_json(200, array('ok' => true, 'item' => $record));
    }

    if ($kind === 'promo') {
        $code = strtoupper($id);
        $file = desk_file('promo', strtolower($code));
        $builtIn = in_array($code, array_column($base['promos'], 'code'), true);
        if ($remove) {
            // One that comes with the site must stay known as deleted.
            if ($builtIn) change_record($file, function () use ($code, $stamp) { return array('code' => $code, 'removed' => true) + $stamp; });
            elseif (is_file($file) && !@unlink($file)) throw new Exception('The promo code could not be deleted.');
            send_json(200, array('ok' => true));
        }
        $percent = isset($in['discountType']) && $in['discountType'] === 'percentage';
        $value = isset($in['discountValue']) && is_int($in['discountValue']) ? $in['discountValue'] : 0;
        $expires = isset($in['expiresAt']) && preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) $in['expiresAt']) === 1 ? $in['expiresAt'] : null;
        if ($value < 1 || $value > ($percent ? 90 : 5000000)) send_json(400, array('ok' => false, 'error' => 'Please check the discount.'));
        $promo = array(
            'code' => $code, 'description' => clean_line(isset($in['description']) ? $in['description'] : '', 200),
            'discountType' => $percent ? 'percentage' : 'fixed', 'discountValue' => $value,
            'currency' => isset($in['currency']) && $in['currency'] === 'EUR' ? 'EUR' : 'USD',
            'appliesTo' => isset($in['appliesTo']) && in_array($in['appliesTo'], array('multi_day', 'day_tour'), true) ? $in['appliesTo'] : 'all',
            'minOrderCents' => isset($in['minOrderCents']) && is_int($in['minOrderCents']) ? max(0, $in['minOrderCents']) : 0,
            'maxUses' => isset($in['maxUses']) && is_int($in['maxUses']) && $in['maxUses'] > 0 ? $in['maxUses'] : null,
            'expiresAt' => $expires, 'active' => !empty($in['active']), 'stackableWithFullPayDiscount' => !empty($in['stackableWithFullPayDiscount']),
        );
        if (!empty($body['create'])) {
            foreach (site_data($base)['promos'] as $known) {
                if ($known['code'] === $code) send_json(400, array('ok' => false, 'error' => 'This code already exists. Edit it in the list.'));
            }
        }
        change_record($file, function () use ($promo, $stamp) { return $promo + $stamp; });
        send_json(200, array('ok' => true));
    }

    if ($kind === 'review') {
        $file = desk_file('review', $id);
        $builtIn = !empty($body['builtIn']);
        if ($remove) {
            if ($builtIn) send_json(400, array('ok' => false, 'error' => 'Hide this review instead.'));
            if (is_file($file) && !@unlink($file)) throw new Exception('The review could not be deleted.');
            send_json(200, array('ok' => true));
        }
        $status = isset($in['status']) && in_array($in['status'], array('published', 'hidden'), true) ? $in['status'] : null;
        $reply = isset($in['reply']) ? clean_text($in['reply'], 3000) : null;
        $record = change_record($file, function ($record) use ($id, $builtIn, $status, $reply, $stamp, $user) {
            if ($record === null) {
                if (!$builtIn) return null;
                $record = array('id' => $id, 'builtIn' => true, 'status' => 'published', 'helpful' => 0);
            }
            if ($status !== null) $record['status'] = $status;
            if ($reply === '') $record['hostReply'] = false;
            elseif ($reply !== null) $record['hostReply'] = array('author' => strpos($user['name'], '@') === false ? $user['name'] : 'The Atlas team', 'role' => 'Atlas Global Tours', 'date' => gmdate('c'), 'comment' => $reply);
            return array_merge($record, array('updatedAt' => $stamp['updatedAt']));
        });
        if ($record === null) send_json(404, array('ok' => false, 'error' => 'This review was deleted by someone else.'));
        send_json(200, array('ok' => true, 'item' => $record));
    }
    send_json(400, array('ok' => false, 'error' => 'Unknown record.'));
} catch (Exception $e) {
    error_log('[site.php] ' . $e->getMessage());
    send_json(502, array('ok' => false, 'error' => 'This could not be saved just now. Please try again.'));
}
