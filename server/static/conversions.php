<?php
/**
 * Tells Meta which Click-to-WhatsApp ads brought an enquiry or a booking, through
 * the WhatsApp account connected in Zernio (used by notify.php, bookings.php and
 * site.php). Zernio finds the chat by phone number and adds the click it came from;
 * a phone number without such a chat is refused there and nothing reaches Meta.
 *
 * Off until these settings are one level above the web root, never served:
 *
 *   <domain folder>/atlas-zernio-config.php   (next to atlas-mail-config.php)
 *
 *   <?php
 *   return [
 *       'api_key' => 'the Zernio API key',
 *       'account_id' => 'the id of the WhatsApp account in Zernio',
 *       // optional, while testing: 'test_code' => 'TEST12345' from Meta Events Manager
 *   ];
 *
 * Events: LeadSubmitted for an enquiry or an unpaid booking request, once per phone
 * number and day; Purchase, with the booking total, once the first payment is in.
 * Only the phone number, the time and that total are sent. No consent is claimed, so
 * Zernio drops events for phone numbers in the EEA, the UK and Switzerland.
 *
 * Each event waits as one record next to the bookings, so that one Meta cannot take
 * yet (business not verified, Zernio down) is tried again for 7 days, which is how
 * long Meta credits a click. Records lose the phone number once they are finished.
 */

/** The Zernio settings, or null when they are missing or incomplete. */
function zernio_config() {
    static $cfg = false;
    if ($cfg !== false) return $cfg;
    $cfg = load_config('atlas-zernio-config.php');
    if (!is_array($cfg)) return $cfg = null;
    foreach (array('api_key', 'account_id', 'test_code') as $key) {
        $cfg[$key] = isset($cfg[$key]) && is_string($cfg[$key]) ? trim($cfg[$key]) : '';
    }
    if (preg_match('/^\S{16,}$/', $cfg['api_key']) !== 1 || preg_match('/^[a-f0-9]{24}$/', $cfg['account_id']) !== 1) $cfg = null;
    return $cfg;
}

/** Digits with the country code, or '' when the number was typed without one: guessing could credit someone else. */
function phone_digits($phone) {
    $phone = str_replace('(0)', '', is_string($phone) ? trim($phone) : '');
    if (preg_match('/^(?:\+|00)([\d\s().\/-]+)$/', $phone, $m) !== 1) return '';
    $digits = preg_replace('/\D/', '', $m[1]);
    return preg_match('/^[1-9]\d{7,14}$/', $digits) === 1 ? $digits : '';
}

/** Puts one event in the queue, once per id. It never stops the request it belongs to. */
function queue_conversion($id, $name, $phone, $extra = array()) {
    $phone = phone_digits($phone);
    if ($phone === '' || zernio_config() === null || booking_dir() === null) return;
    try {
        change_record(desk_file('conversion', $id), function ($record) use ($id, $name, $phone, $extra) {
            return $record !== null ? null : array('id' => $id, 'status' => 'waiting', 'tries' => 0, 'nextTry' => 0, 'createdAt' => time(),
                'event' => array('eventName' => $name, 'eventTime' => time(), 'eventId' => $id, 'phoneE164' => $phone) + $extra);
        });
    } catch (Exception $e) {
        error_log('[conversions.php] ' . $e->getMessage());
    }
}

function queue_lead($phone) {
    queue_conversion('lead-' . substr(hash('sha256', phone_digits($phone) . '|' . gmdate('Y-m-d')), 0, 24), 'LeadSubmitted', $phone);
}

/** A saved booking: a purchase once money has come in, until then a lead when it is $new. */
function queue_booking($booking, $new, $stripeMode) {
    // An advisor's clients never wrote to us, and test cards are not sales.
    if (!empty($booking['isAdvisorBooking']) || $booking['status'] === 'cancelled') return;
    if (!empty($booking['stripePaymentIntentId']) && $stripeMode !== 'live') return;
    $phone = isset($booking['leadPhone']) ? $booking['leadPhone'] : '';
    $status = isset($booking['paymentStatus']) ? $booking['paymentStatus'] : 'pending';
    $paid = in_array($status, array('paid', 'deposit_paid'), true);
    foreach (isset($booking['installments']) ? $booking['installments'] : array() as $item) {
        $paid = $paid || $item['status'] === 'paid';
    }
    if ($paid && $status !== 'refunded') {
        $currency = isset($booking['currency']) ? strtoupper((string) $booking['currency']) : '';
        $money = preg_match('/^[A-Z]{3}$/', $currency) === 1 && $booking['totalPriceCents'] > 0
            ? array('value' => round($booking['totalPriceCents'] / 100, 2), 'currency' => $currency) : array();
        queue_conversion('purchase-' . strtolower($booking['reference']), 'Purchase', $phone, $money);
    } elseif ($new) {
        queue_lead($phone);
    }
}

/** Calls Zernio; returns the HTTP status (0 without an answer) and the decoded answer. */
function zernio_api($cfg, $path, $body) {
    $base = isset($cfg['api_base']) ? $cfg['api_base'] : 'https://api.zernio.com/v2';
    $ch = curl_init($base . $path);
    curl_setopt_array($ch, array(
        CURLOPT_HTTPHEADER => array('Authorization: Bearer ' . $cfg['api_key'], 'Content-Type: application/json'),
        CURLOPT_POSTFIELDS => json_encode($body),
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 5,
        CURLOPT_TIMEOUT => 15,
    ));
    $raw = curl_exec($ch);
    $data = is_string($raw) ? json_decode($raw, true) : null;
    return array((int) curl_getinfo($ch, CURLINFO_HTTP_CODE), is_array($data) ? $data : array());
}

/** Zernio's error in one line, for the record and the log. */
function zernio_error($status, $answer) {
    $error = isset($answer['error']) && is_array($answer['error']) ? $answer['error'] : array();
    return clean_line($status . ' ' . (isset($error['code']) ? $error['code'] : '') . ': ' . (isset($error['message']) ? $error['message'] : 'no answer'), 300);
}

/** Has Zernio make the Meta dataset of the account, once. Meta refuses until the business is verified. */
function zernio_dataset($cfg) {
    $file = booking_dir() . '/zernio_dataset.json';
    $known = read_record($file);
    if ($known !== null && $known['accountId'] === $cfg['account_id']) {
        if ($known['id'] !== '') return true;
        if ($known['at'] > time() - 3600) return false;
    }
    list($status, $answer) = zernio_api($cfg, '/tracking/destinations', array('accountId' => $cfg['account_id']));
    $id = $status >= 200 && $status < 300 && !empty($answer['id']) ? (string) $answer['id'] : '';
    $error = $id === '' ? zernio_error($status, $answer) : '';
    if ($error !== '') error_log('[conversions.php] The Meta dataset is not ready: ' . $error);
    change_record($file, function () use ($cfg, $id, $error) {
        return array('accountId' => $cfg['account_id'], 'id' => $id, 'at' => time(), 'error' => $error);
    });
    return $id !== '';
}

/** What came of one event: 'sent', 'refused' (for good) or 'waiting' (try again), and why. */
function conversion_result($status, $answer) {
    if ($status >= 200 && $status < 300) {
        if (!empty($answer['drops'])) return array('refused', 'No advertising consent for this country.');
        if (!empty($answer['eventsReceived']) || !empty($answer['eventsQueued'])) return array('sent', '');
        $failure = isset($answer['failures'][0]) && is_array($answer['failures'][0]) ? $answer['failures'][0] : array();
        return array('refused', clean_line(isset($failure['message']) ? $failure['message'] : 'Meta did not take the event.', 300));
    }
    $code = isset($answer['error']['code']) ? $answer['error']['code'] : '';
    // The event itself is at fault, most often because the number has no chat that began with an ad.
    $final = in_array($status, array(400, 404, 422), true) && $code !== 'account_not_found' && empty($answer['error']['retryable']);
    return array($final ? 'refused' : 'waiting', zernio_error($status, $answer));
}

/** Sends what is due and tidies up. Only one request does this at a time. */
function send_conversions($max = 10) {
    $cfg = zernio_config();
    if ($cfg === null || booking_dir() === null) return 0;
    $files = glob(booking_dir() . '/conversion_*.json') ?: array();
    if (!$files) return 0;
    $lock = @fopen(booking_dir() . '/conversions_run.lock', 'c');
    if (!$lock || !flock($lock, LOCK_EX | LOCK_NB)) return 0;
    $count = 0;
    foreach ($files as $file) {
        $record = read_record($file);
        if ($record === null) continue;
        if ($record['status'] !== 'waiting') {
            if ($record['createdAt'] < time() - 90 * 86400) {
                @unlink($file);
                @unlink($file . '.lock');
            }
            continue;
        }
        if ($record['createdAt'] < time() - 7 * 86400) {
            finish_conversion($file, 'expired', isset($record['note']) ? $record['note'] : '');
            continue;
        }
        if ($count >= $max || $record['nextTry'] > time()) continue;
        if (!zernio_dataset($cfg)) break;
        $count++;
        $body = array('accountId' => $cfg['account_id'], 'events' => array($record['event']));
        if ($cfg['test_code'] !== '') $body['testCode'] = $cfg['test_code'];
        // The same event id again is counted once by Meta, so an unclear answer can be repeated.
        list($status, $answer) = zernio_api($cfg, '/tracking/conversions', $body);
        list($result, $note) = conversion_result($status, $answer);
        if ($result === 'waiting') error_log("[conversions.php] {$record['id']} waits: $note");
        finish_conversion($file, $result, $note);
        // No answer, or a problem with the account: the others would meet the same.
        if ($result === 'waiting') break;
    }
    return $count;
}

function finish_conversion($file, $status, $note) {
    change_record($file, function ($record) use ($status, $note) {
        if ($record === null) return null;
        $record['tries']++;
        $record['note'] = $note;
        $record['status'] = $status;
        $record['nextTry'] = time() + min(6 * 3600, 600 * (2 ** min(10, $record['tries'])));
        if ($status !== 'waiting') {
            $record['doneAt'] = time();
            unset($record['event']['phoneE164']);
        }
        return $record;
    });
}

/** Sends once the visitor has their answer. */
function conversions_after_answer() {
    static $on = false;
    if ($on || zernio_config() === null) return;
    $on = true;
    register_shutdown_function(function () {
        $free = false;
        foreach (array('litespeed_finish_request', 'fastcgi_finish_request') as $finish) {
            if (!$free && function_exists($finish)) $free = $finish() !== false;
        }
        try {
            // Without those the visitor waits, so only one at a time.
            send_conversions($free ? 10 : 1);
        } catch (Exception $e) {
            error_log('[conversions.php] ' . $e->getMessage());
        }
    });
}
