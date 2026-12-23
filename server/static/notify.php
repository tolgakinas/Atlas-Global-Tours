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
 *       // The operations desk reads the answers in this mailbox (mailbox.php). Only if they
 *       // arrive in another one: 'imap_user' => '...', 'imap_pass' => '...',
 *   ];
 *
 * Responses keep the shape of the Express endpoints (ok, delivered,
 * configured, provider, recipient, error, hint), which the forms read.
 * Keep the validation in step with the same endpoints in server.ts.
 *
 * A booking without a card payment is a request. With one, payments.php checks
 * the payment with Stripe first, and the amounts and the customer's address come
 * from Stripe, not from the form. The team gets every detail;
 * the traveller gets a short acknowledgement. That copy goes to an address typed
 * into a public form, so it holds no free text from the form: the tour title
 * comes from mcp-data.json and the rest must match strict formats.
 */

define('ATLAS_PAYMENTS_AS_LIBRARY', true);
require_once __DIR__ . '/atlas-lib.php';
require_once __DIR__ . '/payments.php';
require_once __DIR__ . '/conversions.php';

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

$cfg = mail_config();
$configured = $cfg !== null;
$recipient = $configured ? $cfg['recipient'] : 'info@atlasglobaltours.com';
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
    // Saved before the email goes out, so an enquiry is not lost when the mail server fails.
    try {
        save_inquiry(array('source' => $source, 'bookingReference' => $ref, 'name' => $name, 'email' => $email, 'phone' => $rows['Phone / WhatsApp'],
            'destination' => $destination, 'travelDate' => $rows['Travel Dates'], 'guests' => $rows['Travellers'], 'message' => $message));
    } catch (Exception $e) {
        error_log('[notify.php] Saving the enquiry failed: ' . $e->getMessage());
    }
    // Questions about an existing booking are not new leads.
    if ($ref === '') {
        queue_lead($rows['Phone / WhatsApp']);
        conversions_after_answer();
    }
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
    $payment = null;
    $stripe = null;
    if ($field('stripePaymentIntentId', 120) !== '') {
        $stripe = stripe_config();
        try {
            $payment = verified_payment($stripe, $field('stripePaymentIntentId', 120), $reference);
        } catch (StripeError $e) {
            error_log('[notify.php] Checking the payment failed: ' . $e->getMessage());
        }
        if ($payment === null) {
            send_json(402, array('ok' => false, 'error' => 'The card payment could not be checked.'));
        }
        $meta = $payment['metadata'];
        $email = $meta['lead_email'];
        $guests = (int) $meta['guests'];
        $departure = $meta['departure_date'];
        $title = $meta['tour_title'];
        $total = format_money((int) $meta['net_total_cents'], $payment['currency']);
        $firstPayment = format_money($payment['amount_received'], $payment['currency']);
        $remaining = (int) $meta['remaining_balance_cents'];
        $links = array();
        foreach (stored_installments($meta, $payment['currency']) as $item) {
            $links[] = format_money($item['amountCents'], $payment['currency']) . ' by ' . $item['dueDate']
                . ($item['paymentLinkUrl'] !== null ? ': ' . $item['paymentLinkUrl'] : '');
        }
        $installments = implode("\n", $links);
        $test = $stripe['mode'] === 'live' ? '' : '[TEST] ';
    }
    $rows = array(
        'Status' => $payment !== null
            ? "PAID by card: $firstPayment. The booking is confirmed."
            : 'Booking request. No payment has been taken and no invoice has been sent.',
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
        ($payment !== null ? 'Paid now' : 'First Payment') => $firstPayment,
        'Still to pay' => $payment !== null && $remaining > 0 ? format_money($remaining, $payment['currency']) : '',
        'Installments' => $payment !== null ? $installments : '',
        'Stripe payment' => $payment !== null ? $payment['id'] : '',
        'Payment Plan' => $field('paymentPlanLabel', 120),
        'Discount' => $field('discountFormatted', 60),
        'Promo Code' => trim($field('promoCode', 40) . ' ' . $field('promoDiscountFormatted', 60)),
        'Payment Method' => $payment !== null ? 'Card (Stripe)' : ($isAdvisor ? 'Advisor portal (no card was charged)' : $field('paymentMethod', 60)),
        'Rooms' => $field('roomSummary', 240),
        'Requests' => $block('specialRequests', 1200),
        'Traveller Details' => $block('travellerManifestSummary', 4000),
        'Flights' => $block('flightSummary', 800),
        'Advisor' => trim($field('advisorName', 120) . ' ' . $field('agencyName', 140)),
        'Advisor price' => $field('advisorTerms', 240),
    );
    $subject = ($payment !== null ? $test . '[Booking Paid]' : '[Booking Request]') . " [$reference] $name — $title";
    list($text, $html) = build_email($payment !== null ? 'New paid booking' : 'New booking request', $rows, "Reply directly to this email to respond to $email.");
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
    $copySubject = "Your booking request $reference: $title";
    if ($payment !== null) {
        $copySubject = $test . "Booking confirmed $reference: $title";
        list($copyText, $copyHtml) = build_email('Your booking is confirmed', array(
            'Booking Ref' => $reference,
            'Tour' => $title,
            'Departure' => $departure,
            'Travellers' => (string) $guests,
            'Total Price' => $total,
            'Paid now' => $firstPayment,
            'Still to pay' => $remaining > 0 ? format_money($remaining, $payment['currency']) : '',
            'Installments' => $installments,
            'What happens next' => 'We have received your payment and your places are booked. Our team will email you the travel details before departure.',
        ), 'Questions? Reply to this email.');
    } elseif (!$isAdvisor) {
        list($copyText, $copyHtml) = build_email('We have received your booking request', array(
            'Booking Ref' => $reference,
            'Tour' => $title,
            'Departure' => $departure,
            'Travellers' => (string) $guests,
            'Total Price' => $total,
            'First Payment' => $firstPayment,
            'What happens next' => 'We will check your places and email you the bank transfer details within 24 hours. Your booking is confirmed once we have received your first payment. You have not been charged.',
        ), 'Questions? Reply to this email. If you did not make this request, you can ignore it.');
    }
    if ($payment !== null || !$isAdvisor) {
        try {
            smtp_send($cfg, $email, $recipient, $copySubject, $copyText, $copyHtml);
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
