<?php
/**
 * Automatic reminder emails to travellers: a payment that is due or late, and
 * details that are missing before the trip. They are off until an admin turns
 * them on in the admin panel. The hosting has no timer of its own, so ordinary
 * visits start the check (reminders_after_answer), at most once an hour.
 */

const REMINDER_SIGN = "\n\nKind regards,\nAtlas Global Tours\nhttps://atlasglobaltours.com";
const REMINDER_BOOKING = "\n\nBooking: {reference}\nTour: {tour}\nDeparture: {departure}";

/** The emails and their days: [first, last] day before (or, for late payments, after) the date. */
function reminder_kinds() {
    return array(
        'payment-soon' => array('name' => 'Payment due soon', 'when' => 'From 7 days before a payment is due', 'days' => array(7, 0),
            'subject' => 'Your payment for booking {reference} is due on {due}',
            'body' => "Dear {name},\n\nThis is a friendly reminder that a payment of {amount} for your booking is due on {due}. You can see it and pay here:\n{link}" . REMINDER_BOOKING . "\n\nIf you have already paid, thank you, and please ignore this email." . REMINDER_SIGN),
        'payment-late' => array('name' => 'Payment is late', 'when' => 'From 3 days after the due date', 'days' => array(3, 10),
            'subject' => 'A payment for booking {reference} is still open',
            'body' => "Dear {name},\n\nWe have not received the payment of {amount} that was due on {due}. You can see it and pay here:\n{link}" . REMINDER_BOOKING . "\n\nIf you have already paid, or need more time, please reply to this email so that we can help." . REMINDER_SIGN),
        'details-early' => array('name' => 'Details missing', 'when' => 'From 45 days before departure', 'days' => array(45, 15),
            'subject' => 'Please complete your booking {reference}',
            'body' => "Dear {name},\n\nYour trip is getting closer. To prepare it, we still need:\n{missing}\n\nYou can add this in your booking:\n{link}\n\nFor your safety, please do not send passport details by email." . REMINDER_BOOKING . REMINDER_SIGN),
        'details-late' => array('name' => 'Details missing, last reminder', 'when' => 'From 14 days before departure', 'days' => array(14, 3),
            'subject' => 'Your trip starts soon: details missing for booking {reference}',
            'body' => "Dear {name},\n\nYour trip starts on {departure}, and we still need:\n{missing}\n\nPlease add this in your booking as soon as you can:\n{link}\n\nFor your safety, please do not send passport details by email. If something is not clear, just reply to this email." . REMINDER_BOOKING . REMINDER_SIGN),
    );
}

function reminder_file() {
    return booking_dir() . '/reminders_settings.json';
}

/** The team's own text where there is one. */
function reminder_text($settings, $kind) {
    $kinds = reminder_kinds();
    $own = isset($settings['texts'][$kind]) ? $settings['texts'][$kind] : array();
    return array('subject' => isset($own['subject']) ? $own['subject'] : $kinds[$kind]['subject'], 'body' => isset($own['body']) ? $own['body'] : $kinds[$kind]['body']);
}

function reminder_fill($text, $values) {
    $pairs = array();
    foreach ($values as $name => $value) $pairs['{' . $name . '}'] = $value;
    return strtr($text, $pairs);
}

function reminder_date($date) {
    return gmdate('j F Y', strtotime($date . 'T00:00:00Z'));
}

/** What the traveller still has to add; the same rules as src/utils/tripChecklist.ts. */
function missing_details($b) {
    $has = function ($a, $name) { return is_array($a) && isset($a[$name]) && is_string($a[$name]) && trim($a[$name]) !== ''; };
    $missing = array();
    $people = isset($b['travellers']) && is_array($b['travellers']) ? $b['travellers'] : array();
    $ready = 0;
    $limit = gmdate('Y-m-d', strtotime($b['departureDate'] . 'T00:00:00Z +6 months'));
    foreach ($people as $t) {
        if ($has($t, 'fullName') && $has($t, 'passportNumber') && $has($t, 'passportExpiry')) $ready++;
    }
    if ($ready < $b['guests']) $missing[] = '- the full name and passport details of every traveller';
    foreach ($people as $i => $t) {
        if ($has($t, 'passportExpiry') && preg_match('/^\d{4}-\d{2}-\d{2}$/', $t['passportExpiry']) === 1 && $t['passportExpiry'] < $limit) {
            $missing[] = '- a passport valid for at least six months after departure (please check traveller ' . ($i + 1) . ')';
        }
    }
    $leg = function ($name) use ($b, $has) {
        $leg = isset($b['flightDetails'][$name]) ? $b['flightDetails'][$name] : null;
        return $has($leg, 'airlineFlightNumber') && $has($leg, 'date');
    };
    if (!$leg('arrival')) $missing[] = '- your arrival flight (flight number and date)';
    if (!$leg('departure')) $missing[] = '- your return flight (flight number and date)';
    if (!$has($b, 'emergencyContactName') || !$has($b, 'emergencyContactPhone')) $missing[] = '- an emergency contact (name and phone number)';
    return $missing;
}

/** The reminder a booking should get on a day, or null. $settled leaves out the pauses, to look ahead. */
function reminder_for($record, $today, $closed, $settled = false) {
    $b = $record['booking'];
    // Advisors look after their own clients.
    if (!empty($b['isAdvisorBooking']) || $b['status'] !== 'confirmed' || $b['paymentStatus'] === 'refunded' || $b['departureDate'] <= $today
        || isset($closed[$b['tourSlug'] . '_' . $b['departureDate']]) || !valid_email($b['leadEmail'])) return null;
    $sent = isset($record['reminders']) ? $record['reminders'] : array();
    $now = time();
    if (!$settled) {
        if (strtotime($b['createdAt']) > $now - 2 * 86400) return null;
        foreach ($sent as $s) if (strtotime($s['at']) > $now - 3 * 86400) return null;
        // No reminder while the traveller waits for an answer, or just after the team wrote.
        $last = null;
        foreach (isset($b['staffMessages']) ? $b['staffMessages'] : array() as $m) if (empty($m['auto'])) $last = $m;
        if ($last !== null && !empty($last['in']) && empty($last['closed']) && empty($last['spam']) && !(isset($b['mailHandledAt']) && strtotime($b['mailHandledAt']) >= strtotime($last['at']))) return null;
        if ($last !== null && empty($last['in']) && strtotime($last['at']) > $now - 2 * 86400) return null;
    }
    $kinds = reminder_kinds();
    $until = function ($date) use ($today) { return (int) round((strtotime($date . 'T00:00:00Z') - strtotime($today . 'T00:00:00Z')) / 86400); };
    $values = array('name' => clean_line(isset($b['leadName']) ? $b['leadName'] : '', 120) ?: 'traveller', 'reference' => $b['reference'], 'tour' => $b['tourTitle'],
        'departure' => reminder_date($b['departureDate']), 'link' => 'https://atlasglobaltours.com/login', 'amount' => '', 'due' => '', 'missing' => '');
    if ($b['paymentStatus'] !== 'paid') {
        foreach (isset($b['installments']) && is_array($b['installments']) ? $b['installments'] : array() as $item) {
            if ($item['status'] === 'paid' || !isset($item['dueDate'], $item['amountCents'])) continue;
            $url = isset($item['paymentLinkUrl']) ? (string) $item['paymentLinkUrl'] : '';
            // Payments made while Stripe is in test mode are not real.
            if (preg_match('~[/_]test_~', $url) === 1) continue;
            $left = $until($item['dueDate']);
            $kind = $left >= 0 && $left <= $kinds['payment-soon']['days'][0] ? 'payment-soon'
                : (-$left >= $kinds['payment-late']['days'][0] && -$left <= $kinds['payment-late']['days'][1] ? 'payment-late' : '');
            $id = $kind . '-' . $item['installmentNumber'] . '-' . $item['dueDate'];
            if ($kind === '' || isset($sent[$id])) continue;
            $currency = !empty($item['currency']) ? $item['currency'] : (isset($b['currency']) ? $b['currency'] : '');
            return array('id' => $id, 'kind' => $kind, 'values' => array_merge($values, array('amount' => trim($currency . ' ' . number_format($item['amountCents'] / 100, $item['amountCents'] % 100 ? 2 : 0)), 'due' => reminder_date($item['dueDate'])),
                strncmp($url, 'https://', 8) === 0 ? array('link' => $url) : array()));
        }
    }
    if ((isset($b['tourType']) ? $b['tourType'] : '') !== 'multi_day') return null;
    $left = $until($b['departureDate']);
    foreach (array('details-early', 'details-late') as $kind) {
        if ($left > $kinds[$kind]['days'][0] || $left < $kinds[$kind]['days'][1] || isset($sent[$kind])) continue;
        $missing = missing_details($b);
        if ($missing) return array('id' => $kind, 'kind' => $kind, 'values' => array_merge($values, array('missing' => implode("\n", $missing))));
    }
    return null;
}

/** Departures the team cancelled. */
function cancelled_departures() {
    $closed = array();
    foreach (desk_records('departure') as $d) if ($d['status'] === 'cancelled') $closed[$d['tourSlug'] . '_' . $d['startDate']] = true;
    return $closed;
}

/** Who gets which email in the next two weeks if nothing changes, and the last ones sent. */
function reminder_overview($settings) {
    $closed = cancelled_departures();
    $next = array();
    $sent = array();
    foreach (all_bookings() as $record) {
        $b = $record['booking'];
        $who = array('reference' => $b['reference'], 'name' => isset($b['leadName']) ? $b['leadName'] : '', 'email' => $b['leadEmail']);
        foreach (isset($record['reminders']) ? $record['reminders'] : array() as $id => $s) $sent[] = $who + array('kind' => $s['kind'], 'at' => $s['at'], 'failed' => !empty($s['failed']));
        $copy = $record;
        for ($day = 0; $day <= 14; $day++) {
            $date = gmdate('Y-m-d', time() + $day * 86400);
            $job = reminder_for($copy, $date, $closed, true);
            if ($job === null) continue;
            $text = reminder_text($settings, $job['kind']);
            $next[] = $who + array('kind' => $job['kind'], 'date' => $date, 'subject' => reminder_fill($text['subject'], $job['values']), 'text' => reminder_fill($text['body'], $job['values']));
            $copy['reminders'][$job['id']] = array('at' => $date);
        }
    }
    usort($next, function ($a, $b) { return strcmp($a['date'], $b['date']); });
    usort($sent, function ($a, $b) { return strcmp($b['at'], $a['at']); });
    return array('next' => array_slice($next, 0, 100), 'sent' => array_slice($sent, 0, 50));
}

/** Sends what is due. Each email is noted on its booking first, so that it never goes out twice. */
function send_reminders($max = 10) {
    $dir = booking_dir();
    if ($dir === null || !is_file(reminder_file())) return 0;
    $settings = read_record(reminder_file());
    $hour = (int) gmdate('G');
    if (empty($settings['on']) || $hour < 7 || $hour > 17) return 0;
    $lock = @fopen($dir . '/reminders_run.lock', 'c+');
    if (!$lock || !flock($lock, LOCK_EX | LOCK_NB)) return 0;
    if ((int) stream_get_contents($lock) > time() - 3600) return 0;
    rewind($lock);
    ftruncate($lock, 0);
    fwrite($lock, (string) time());
    fflush($lock);
    $mail = mail_config();
    if ($mail === null) return 0;
    @set_time_limit(120);
    $closed = cancelled_departures();
    $today = gmdate('Y-m-d');
    $count = 0;
    foreach (all_bookings() as $file => $record) {
        if ($count >= $max) break;
        if (reminder_for($record, $today, $closed) === null) continue;
        $job = null;
        $booking = null;
        change_record($file, function ($record) use ($today, $closed, &$job, &$booking) {
            // Once more, with nobody else changing the booking.
            $job = $record !== null ? reminder_for($record, $today, $closed) : null;
            if ($job === null) return null;
            $booking = $record['booking'];
            $record['reminders'][$job['id']] = array('kind' => $job['kind'], 'at' => gmdate('c'));
            return $record;
        });
        if ($job === null) continue;
        $count++;
        $text = reminder_text($settings, $job['kind']);
        $subject = clean_line(reminder_fill($text['subject'], $job['values']), 200);
        $body = reminder_fill($text['body'], $job['values']);
        list($plain, $html) = build_letter($body);
        $replyTo = array_unique(array(strtolower($mail['recipient']), strtolower(isset($mail['imap_user']) ? $mail['imap_user'] : $mail['smtp_user'])));
        try {
            $mid = smtp_send($mail, $booking['leadEmail'], $replyTo, $subject, $plain, $html);
            change_record($file, function ($record) use ($subject, $body, $mid) {
                if ($record === null) return null;
                $log = isset($record['booking']['staffMessages']) ? $record['booking']['staffMessages'] : array();
                $log[] = array('subject' => $subject, 'text' => $body, 'by' => 'Automatic reminder', 'auto' => true, 'at' => gmdate('c'), 'mid' => $mid);
                $record['booking']['staffMessages'] = array_slice($log, -100);
                return $record;
            });
        } catch (Exception $e) {
            error_log('[reminders.php] ' . $e->getMessage());
            // It may have gone out all the same, so it is not sent again; the panel shows it.
            change_record($file, function ($record) use ($job) {
                if ($record === null) return null;
                $record['reminders'][$job['id']]['failed'] = true;
                return $record;
            });
            break;
        }
    }
    return $count;
}

/** Starts the check once the visitor has their answer. */
function reminders_after_answer() {
    register_shutdown_function(function () {
        $free = false;
        foreach (array('litespeed_finish_request', 'fastcgi_finish_request') as $finish) {
            if (!$free && function_exists($finish)) $free = $finish() !== false;
        }
        try {
            // Without those the visitor waits, so only a little at a time.
            send_reminders($free ? 10 : 1);
        } catch (Exception $e) {
            error_log('[reminders.php] ' . $e->getMessage());
        }
    });
}
