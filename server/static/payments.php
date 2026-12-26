<?php
/**
 * Card payments through Stripe for the static Hostinger deployment, where the
 * Express server (server.ts) does not run. .htaccess routes these here:
 *
 *   GET  /api/stripe/config                -> payments.php?action=config
 *   POST /api/stripe/create-payment-intent -> payments.php?action=create
 *   POST /api/stripe/finalize-payment      -> payments.php?action=finalize
 *   POST /api/stripe/webhook               -> payments.php?action=webhook
 *   POST /api/stripe/change-plan           -> payments.php?action=plan
 *   POST /api/promo-codes/validate         -> payments.php?action=promo
 *
 * The keys are NOT in this repository. They are read from a PHP file one level
 * above the web root, which the web server never serves:
 *
 *   <domain folder>/atlas-stripe-config.php   (next to atlas-mail-config.php)
 *
 *   <?php
 *   return [
 *       'secret_key' => 'sk_live_...',
 *       'publishable_key' => 'pk_live_...',
 *       'webhook_secret' => 'whsec_...',
 *   ];
 *
 * The webhook needs the events payment_intent.succeeded, checkout.session.completed
 * and charge.refunded.
 *
 * Card payment stays off until all three keys and the mail login are there. With
 * test keys the pages offer it only after opening them with ?stripe_test=1.
 * Approved advisors pay their net price once they are signed in.
 *
 * The browser never sends a price. It is worked out here from payment-data.php,
 * written by the build, with the same rules as src/utils/paymentPlans.ts. Keep
 * the two in step: scripts/check-payment-parity.ts compares them.
 *
 * Stripe holds what was sold and paid: each payment carries its tour, date,
 * travellers and instalments, and the free places are counted from there. The
 * booking records (booking-store.php) copy the payment state from it.
 */

require_once __DIR__ . '/atlas-lib.php';
require_once __DIR__ . '/booking-store.php';

define('STRIPE_VERSION', '2026-11-18.endive');

/** The Stripe settings, with 'missing' listing what still has to be filled in. */
function stripe_config() {
    $cfg = load_config('atlas-stripe-config.php');
    if (!is_array($cfg)) $cfg = array();
    foreach (array('secret_key', 'publishable_key', 'webhook_secret') as $key) {
        $cfg[$key] = isset($cfg[$key]) && is_string($cfg[$key]) ? trim($cfg[$key]) : '';
    }
    $missing = array();
    $secretMode = preg_match('/^(?:sk|rk)_(live|test)_[A-Za-z0-9]+$/', $cfg['secret_key'], $m) ? $m[1] : '';
    $publicMode = preg_match('/^pk_(live|test)_[A-Za-z0-9]+$/', $cfg['publishable_key'], $m) ? $m[1] : '';
    if ($secretMode === '') $missing[] = 'secret_key';
    if ($publicMode === '') $missing[] = 'publishable_key';
    if (preg_match('/^whsec_[A-Za-z0-9+\/=]{16,}$/', $cfg['webhook_secret']) !== 1) {
        // Not the real secret (the example text, for instance): accept no webhook with it.
        $cfg['webhook_secret'] = '';
        $missing[] = 'webhook_secret';
    }
    if ($secretMode !== '' && $publicMode !== '' && $secretMode !== $publicMode) $missing[] = 'matching live or test keys';
    if (mail_config() === null) $missing[] = 'mail settings';
    $cfg['mode'] = $secretMode === 'live' ? 'live' : 'test';
    $cfg['missing'] = $missing;
    return $cfg;
}

class StripeError extends Exception {
    public $status = 0;
    /** Stripe's error code and the setting it is about, for example "parameter_unknown: amount". */
    public $reason = '';
}

/** Calls the Stripe API and returns the decoded answer; throws StripeError otherwise. */
function stripe_api($cfg, $method, $path, $params = array(), $idempotencyKey = '') {
    $base = isset($cfg['api_base']) ? $cfg['api_base'] : 'https://api.stripe.com';
    $url = $base . '/v1/' . $path;
    $headers = array('Authorization: Bearer ' . $cfg['secret_key'], 'Stripe-Version: ' . STRIPE_VERSION);
    if ($idempotencyKey !== '') $headers[] = 'Idempotency-Key: ' . $idempotencyKey;
    $query = http_build_query($params, '', '&');
    $ch = curl_init();
    if ($method === 'GET') {
        if ($query !== '') $url .= '?' . $query;
    } else {
        curl_setopt($ch, CURLOPT_POST, true);
        curl_setopt($ch, CURLOPT_POSTFIELDS, $query);
    }
    curl_setopt_array($ch, array(
        CURLOPT_URL => $url,
        CURLOPT_HTTPHEADER => $headers,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 10,
        CURLOPT_TIMEOUT => 25,
    ));
    $raw = curl_exec($ch);
    $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $data = is_string($raw) ? json_decode($raw, true) : null;
    if ($status < 200 || $status >= 300 || !is_array($data)) {
        $error = new StripeError(isset($data['error']['message']) ? $data['error']['message'] : 'No answer from Stripe.');
        $error->status = $status;
        $detail = isset($data['error']) && is_array($data['error']) ? $data['error'] : array();
        $reason = array_filter(array(isset($detail['code']) ? $detail['code'] : (isset($detail['type']) ? $detail['type'] : ''), isset($detail['param']) ? $detail['param'] : ''));
        $error->reason = $status . ' ' . implode(': ', $reason);
        throw $error;
    }
    return $data;
}

/** Math.round for positive numbers, so amounts match the browser to the cent. */
function js_round($value) {
    return (int) floor($value + 0.5);
}

/** wholeUp() of src/utils/currencyFormat.ts: prices after a discount are rounded up to a whole unit. */
function whole_up($cents) {
    return (int) ceil($cents / 100) * 100;
}

function convert_cents($cents, $from, $to) {
    if ($from === $to) return (int) $cents;
    $rates = array('EUR' => 1.0, 'USD' => 1.085, 'GBP' => 0.855, 'AUD' => 1.672, 'CAD' => 1.494, 'NZD' => 1.823);
    $fromRate = isset($rates[$from]) ? $rates[$from] : $rates['USD'];
    $toRate = isset($rates[$to]) ? $rates[$to] : $rates['USD'];
    return js_round($cents / $fromRate * $toRate);
}

/** How many instalments fit in the days left until the last payment is due. */
function max_terms($window) {
    return $window <= 0 ? 0 : ($window >= 60 ? 4 : ($window >= 30 ? 3 : ($window >= 14 ? 2 : 1)));
}

/** Equal instalments spread over the days left; the last one takes the remainder. */
function installment_schedule($remaining, $currency, $terms, $window, $today) {
    $base = intdiv($remaining, $terms * 100) * 100;
    $schedule = array();
    for ($i = 1; $i <= $terms; $i++) {
        $last = $i === $terms;
        $offset = $last ? $window : max($i, js_round(max($terms, $window) * $i / $terms));
        $schedule[] = array(
            'installmentNumber' => $i, 'totalInstallments' => $terms,
            'amountCents' => $base + ($last ? $remaining - $base * $terms : 0),
            'currency' => $currency, 'dueDate' => gmdate('Y-m-d', $today + $offset * 86400), 'status' => 'pending',
        );
    }
    return $schedule;
}

/** calculatePaymentPlan() of src/utils/paymentPlans.ts, for a dated departure. */
function payment_plan($gross, $currency, $isMultiDay, $plan, $terms, $date, $promo, $now) {
    $day = 86400;
    $today = intdiv($now, $day) * $day;
    $departure = strtotime($date . 'T00:00:00Z');
    $window = intdiv($departure - $today, $day) - 7;
    $eligible = $window > 0;
    $maxTerms = max_terms($window);

    $promoCents = 0;
    if ($promo !== null && $gross > 100) {
        $off = $promo['discountType'] === 'percentage'
            ? $gross * max(0, min(90, $promo['discountValue'])) / 100
            : convert_cents(max(0, $promo['discountValue']), $promo['currency'], $currency);
        $promoCents = max(0, min($gross - 100, $gross - whole_up($gross - $off)));
    }
    $subtotal = max(100, $gross - $promoCents);
    $result = array(
        'grossTotalCents' => $gross,
        'promoCode' => $promoCents > 0 ? $promo['code'] : null,
        'promoDiscountCents' => $promoCents,
        'currency' => $currency,
        'isMultiDay' => $isMultiDay,
    );

    if ($plan === 'full_pay' || !$eligible) {
        $discounted = $isMultiDay && ($promoCents === 0 || $promo['stackableWithFullPayDiscount']);
        $discount = $discounted ? max(0, $subtotal - whole_up($subtotal * 95 / 100)) : 0;
        $net = max(100, $subtotal - $discount);
        return $result + array(
            'paymentPlan' => 'full_pay', 'installmentTerms' => 1, 'fullPayDiscountPercent' => $discounted ? 5 : 0,
            'fullPayDiscountCents' => $discount, 'netTotalCents' => $net, 'depositPercent' => 100,
            'chargeNowCents' => $net, 'remainingBalanceCents' => 0, 'installmentSchedule' => array(),
        );
    }

    $terms = is_int($terms) && $terms >= 1 && $terms <= $maxTerms ? $terms : $maxTerms;
    $charge = whole_up($subtotal * 10 / 100);
    $remaining = max(0, $subtotal - $charge);
    $schedule = installment_schedule($remaining, $currency, $terms, $window, $today);
    return $result + array(
        'paymentPlan' => 'deposit_installments', 'installmentTerms' => $terms, 'fullPayDiscountPercent' => 0,
        'fullPayDiscountCents' => 0, 'netTotalCents' => $subtotal, 'depositPercent' => 10,
        'chargeNowCents' => $charge, 'remainingBalanceCents' => $remaining, 'installmentSchedule' => $schedule,
    );
}

/** What a traveller pays for a date while the sale runs, as withSale() in src/utils/tourDeals.ts works it out. */
function sale_price($sale, $price, $date, $now) {
    if ($now >= $sale['endsAt'] || $date < $sale['from'] || $date > $sale['to']) return $price;
    return whole_up($price * (100 - $sale['percentOff']) / 100);
}

/** The tour, date and price of an order, or a message saying why it cannot be booked. */
function resolve_order($data, $body, $now) {
    $slug = clean_line(isset($body['tourSlug']) ? $body['tourSlug'] : '', 160);
    $date = clean_line(isset($body['departureDate']) ? $body['departureDate'] : '', 20);
    $guests = isset($body['guests']) && is_int($body['guests']) ? $body['guests'] : 0;
    if ($guests < 1 || $guests > 50) return array('error' => 'Invalid guest count.');
    if (!isset($data['tours'][$slug])) return array('error' => 'Selected tour could not be found.');
    $tour = $data['tours'][$slug];
    if (!isset($tour['departures'][$date])) return array('error' => 'This departure date is not available. Please choose another date.');
    list($price, $left, $closesAt) = $tour['departures'][$date];
    // Sale prices are for travellers who book themselves; advisors work with full prices.
    if (empty($body['advisor']) && empty($body['advisorCode']) && empty($body['fullPrices'])) $price = sale_price($data['sale'], $price, $date, $now);
    if ($now >= $closesAt) return array('error' => 'Online booking for this date has closed. Please choose a later date or send us an inquiry.');
    if ($guests > $left) return array('error' => $left > 0 ? "Only $left places are left on this date." : 'This departure date is sold out.');

    if ($tour['day']) {
        $percent = 0;
        foreach ($data['dayTiers'] as $tier) {
            if ($guests >= $tier[0] && $guests <= $tier[1]) $percent = $tier[2];
        }
        $gross = whole_up($price * (100 - $percent) / 100) * $guests;
    } else {
        $singles = isset($body['singleRoomsCount']) && is_int($body['singleRoomsCount']) ? max(0, min($guests, $body['singleRoomsCount'])) : 0;
        $supplement = $tour['singleCents'] > 0 ? $tour['singleCents'] : whole_up($price * $tour['singlePercent'] / 100);
        $gross = $price * $guests + $singles * $supplement;
    }
    return array(
        'slug' => $slug, 'id' => $tour['id'], 'title' => $tour['title'], 'multiDay' => !$tour['day'], 'date' => $date,
        'guests' => $guests, 'left' => $left, 'currency' => $tour['currency'], 'gross' => $gross,
    );
}

/** Paid, not refunded payments that match a Stripe search query. */
function paid_payments($cfg, $query) {
    $found = array();
    $page = '';
    for ($i = 0; $i < 3; $i++) {
        $params = array('query' => "status:'succeeded' AND $query", 'limit' => 100, 'expand' => array('data.latest_charge'));
        if ($page !== '') $params['page'] = $page;
        $answer = stripe_api($cfg, 'GET', 'payment_intents/search', $params);
        foreach ($answer['data'] as $pi) {
            if (empty($pi['latest_charge']['refunded'])) $found[] = $pi;
        }
        if (empty($answer['has_more']) || empty($answer['next_page'])) break;
        $page = $answer['next_page'];
    }
    return $found;
}

/** Returns array('promo' => ...) or array('error' => ...). */
function find_promo($cfg, $data, $rawCode, $order, $now) {
    $code = substr(preg_replace('/[^A-Z0-9_-]/', '', strtoupper(is_string($rawCode) ? $rawCode : '')), 0, 32);
    if ($code === '') return array('error' => 'Please enter a promo code.');
    foreach ($data['promos'] as $promo) {
        if ($promo['code'] !== $code) continue;
        if (!$promo['active']) return array('error' => 'This promo code is currently paused or inactive.');
        if ($promo['expiresAt'] && gmdate('Y-m-d', $now) > $promo['expiresAt']) return array('error' => 'This promo code has expired.');
        if ($promo['appliesTo'] === 'multi_day' && !$order['multiDay']) return array('error' => 'This promo code is valid for multi-day tours only.');
        if ($promo['appliesTo'] === 'day_tour' && $order['multiDay']) return array('error' => 'This promo code is valid for day tours only.');
        if ($order['gross'] < $promo['minOrderCents']) return array('error' => 'This promo code needs a higher booking total.');
        if ($promo['maxUses']) {
            try {
                $uses = count(paid_payments($cfg, "metadata['promo_code']:'$code'"));
            } catch (StripeError $e) {
                error_log('[payments.php] Promo count failed: ' . $e->getMessage());
                return array('error' => 'We could not check this promo code right now. Please try again.');
            }
            if ($uses >= $promo['maxUses']) return array('error' => 'This promo code has reached its maximum redemption limit.');
        }
        return array('promo' => $promo);
    }
    return array('error' => 'Promo code not found. Please check the spelling and try again.');
}

function format_money($cents, $currency) {
    return strtoupper($currency) . ' ' . number_format($cents / 100, $cents % 100 ? 2 : 0, '.', ',');
}

/** Instalments kept in the payment's metadata as "amount|due date|link|date paid|link id". */
function stored_installments($meta, $currency) {
    $items = array();
    for ($i = 1; $i <= 8 && !empty($meta["installment_$i"]); $i++) {
        $parts = array_pad(explode('|', $meta["installment_$i"]), 5, '');
        if ($parts[1] === '') break;
        $item = array('installmentNumber' => $i, 'amountCents' => (int) $parts[0], 'currency' => $currency,
            'dueDate' => $parts[1], 'status' => $parts[3] !== '' ? 'paid' : 'pending', 'paymentLinkUrl' => $parts[2] !== '' ? $parts[2] : null);
        if ($parts[3] !== '') $item['paidAt'] = $parts[3];
        if ($parts[4] !== '') $item['stripePaymentLinkId'] = $parts[4];
        $items[] = $item;
    }
    foreach ($items as $k => $item) $items[$k]['totalInstallments'] = count($items);
    return $items;
}

function installment_text($item) {
    return implode('|', array($item['amountCents'], $item['dueDate'], (string) $item['paymentLinkUrl'],
        $item['status'] === 'paid' ? (isset($item['paidAt']) ? $item['paidAt'] : gmdate('Y-m-d')) : '',
        isset($item['stripePaymentLinkId']) ? $item['stripePaymentLinkId'] : ''));
}

/**
 * Makes the payment links that are still missing and writes the instalments back
 * to the payment. $plan counts the plan changes, so a new plan gets new links.
 */
function save_installments($cfg, $pi, $installments, $plan) {
    $id = $pi['id'];
    $meta = $pi['metadata'];
    $reference = $meta['booking_reference'];
    $save = array();
    $suffix = $plan > 0 ? "-p$plan" : '';
    foreach ($installments as $k => $item) {
        $n = $item['installmentNumber'];
        $of = $item['totalInstallments'];
        if ($item['paymentLinkUrl'] === null && $item['status'] !== 'paid') {
            try {
                $price = stripe_api($cfg, 'POST', 'prices', array(
                    'currency' => $pi['currency'], 'unit_amount' => $item['amountCents'],
                    'product_data' => array('name' => mb_substr($meta['tour_title'], 0, 110, 'UTF-8') . " — Installment $n/$of ($reference)"),
                ), "price-$id-$n$suffix");
                $link = stripe_api($cfg, 'POST', 'payment_links', array(
                    'line_items' => array(array('price' => $price['id'], 'quantity' => 1)),
                    'restrictions' => array('completed_sessions' => array('limit' => 1)),
                    'metadata' => array(
                        'booking_reference' => $reference, 'parent_payment_intent_id' => $id,
                        'installment_number' => $n, 'total_installments' => $of, 'due_date' => $item['dueDate'],
                        'plan' => $plan, 'lead_email' => $meta['lead_email'], 'tour_title' => $meta['tour_title'],
                    ),
                    'after_completion' => array('type' => 'hosted_confirmation', 'hosted_confirmation' => array(
                        'custom_message' => "Thank you. We have received installment $n of $of for booking $reference.",
                    )),
                ), "link-$id-$n$suffix");
                $installments[$k]['paymentLinkUrl'] = $link['url'];
                $installments[$k]['stripePaymentLinkId'] = $link['id'];
            } catch (StripeError $e) {
                error_log("[payments.php] Payment link $n for $id failed: " . $e->getMessage());
            }
        }
        $text = installment_text($installments[$k]);
        if (!isset($meta["installment_$n"]) || $meta["installment_$n"] !== $text) $save["installment_$n"] = $text;
    }
    for ($n = count($installments) + 1; $n <= 8; $n++) {
        if (!empty($meta["installment_$n"])) $save["installment_$n"] = '';
    }
    if ($plan > 0) $save += array('plan' => $plan, 'installment_terms' => count($installments));
    return $save ? stripe_api($cfg, 'POST', "payment_intents/$id", array('metadata' => $save)) : $pi;
}

/** The id of an instalment's payment link. */
function link_id($cfg, $item) {
    if (isset($item['stripePaymentLinkId'])) return $item['stripePaymentLinkId'];
    // Links made before their id was kept.
    foreach (stripe_api($cfg, 'GET', 'payment_links', array('limit' => 100))['data'] as $link) {
        if ($link['url'] === $item['paymentLinkUrl']) return $link['id'];
    }
    throw new StripeError('The payment link was not found.');
}

/** Closes a payment link and says whether it had already been paid. */
function close_link($cfg, $item) {
    if ($item['paymentLinkUrl'] === null) return false;
    $id = link_id($cfg, $item);
    stripe_api($cfg, 'POST', "payment_links/$id", array('active' => 'false'));
    foreach (stripe_api($cfg, 'GET', 'checkout/sessions', array('payment_link' => $id, 'limit' => 100))['data'] as $session) {
        if ($session['payment_status'] === 'paid') return true;
        // Somebody may have the payment page open.
        if ($session['status'] === 'open') stripe_api($cfg, 'POST', "checkout/sessions/{$session['id']}/expire");
    }
    return false;
}

/**
 * Closes the unpaid payment links of a cancelled booking, or opens them again.
 * Returns the numbers of the instalments where that did not work.
 */
function switch_links($cfg, $paymentId, $open) {
    $failed = array();
    $pi = stripe_api($cfg, 'GET', "payment_intents/$paymentId");
    foreach (stored_installments($pi['metadata'], strtoupper($pi['currency'])) as $item) {
        if ($item['status'] === 'paid' || $item['paymentLinkUrl'] === null) continue;
        try {
            if ($open) stripe_api($cfg, 'POST', 'payment_links/' . link_id($cfg, $item), array('active' => 'true'));
            else close_link($cfg, $item);
        } catch (StripeError $e) {
            error_log("[payments.php] Payment link {$item['installmentNumber']} of $paymentId: " . $e->getMessage());
            $failed[] = $item['installmentNumber'];
        }
    }
    return $failed;
}

/** Marks instalments as paid or not paid, by number, and closes the links of paid ones. */
function mark_installments($cfg, $pi, $paid) {
    $items = stored_installments($pi['metadata'], strtoupper($pi['currency']));
    $plan = isset($pi['metadata']['plan']) ? (int) $pi['metadata']['plan'] : 0;
    foreach ($items as $k => $item) {
        $n = $item['installmentNumber'];
        if (!isset($paid[$n]) || ($item['status'] === 'paid') === $paid[$n]) continue;
        if ($paid[$n]) {
            close_link($cfg, $item);
            $items[$k]['status'] = 'paid';
            $items[$k]['paidAt'] = gmdate('Y-m-d');
        } else {
            $items[$k]['status'] = 'pending';
            unset($items[$k]['paidAt'], $items[$k]['stripePaymentLinkId']);
            $items[$k]['paymentLinkUrl'] = null;
            $plan = $plan + 1;
        }
    }
    return save_installments($cfg, $pi, $items, $plan);
}

/**
 * After a refund in Stripe: marks the booking as refunded once every payment for
 * it has gone back in full. Partial refunds change nothing, and neither do
 * refunds while other money is still with us, such as an instalment paid by bank.
 */
function note_refund($cfg, $id) {
    $expand = array('expand' => array('latest_charge'));
    $pi = stripe_api($cfg, 'GET', "payment_intents/$id", $expand);
    if (empty($pi['metadata']['tour_slug'])) {
        // An instalment: its payment link names the first payment of the booking.
        $sessions = stripe_api($cfg, 'GET', 'checkout/sessions', array('payment_intent' => $id, 'limit' => 1))['data'];
        $parent = isset($sessions[0]['metadata']['parent_payment_intent_id']) ? $sessions[0]['metadata']['parent_payment_intent_id'] : '';
        // Not a payment of this website.
        if (preg_match('/^pi_[A-Za-z0-9_]+$/', $parent) !== 1) return;
        $pi = stripe_api($cfg, 'GET', "payment_intents/$parent", $expand);
        if (empty($pi['metadata']['tour_slug'])) return;
    }
    if (empty($pi['latest_charge']['refunded'])) return;
    $count = 0;
    foreach (stored_installments($pi['metadata'], strtoupper($pi['currency'])) as $item) {
        if ($item['status'] !== 'paid') continue;
        $count++;
        $back = false;
        if (isset($item['stripePaymentLinkId'])) {
            $sessions = stripe_api($cfg, 'GET', 'checkout/sessions', array('payment_link' => $item['stripePaymentLinkId'], 'limit' => 100, 'expand' => array('data.payment_intent.latest_charge')))['data'];
            foreach ($sessions as $session) {
                if ($session['payment_status'] === 'paid') $back = !empty($session['payment_intent']['latest_charge']['refunded']);
            }
        }
        if (!$back) return;
    }
    refresh_payment(stripe_api($cfg, 'POST', "payment_intents/{$pi['id']}", array('metadata' => array('refunded_installments' => $count))));
}

/** A payment made on this site that has gone through, or null. Used by notify.php. */
function verified_payment($cfg, $id, $reference) {
    if (preg_match('/^pi_[A-Za-z0-9_]{5,100}$/', $id) !== 1) return null;
    $pi = stripe_api($cfg, 'GET', "payment_intents/$id");
    $meta = $pi['metadata'];
    if ($pi['status'] !== 'succeeded' || empty($meta['tour_slug'])) return null;
    if (!isset($meta['booking_reference']) || $meta['booking_reference'] !== $reference) return null;
    return $pi;
}

/** Emails the team; Stripe repeats the webhook call when this fails. */
function mail_team($subject, $title, $rows, $replyTo, $footer = 'Sent automatically after Stripe confirmed the payment.') {
    $mail = mail_config();
    if ($mail === null) throw new Exception('Mail settings are missing.');
    list($text, $html) = build_email($title, $rows, $footer);
    smtp_send($mail, $mail['recipient'], valid_email($replyTo) ? $replyTo : $mail['recipient'], $subject, $text, $html);
}

function handle_webhook($cfg) {
    $payload = (string) file_get_contents('php://input', false, null, 0, 524288);
    $header = isset($_SERVER['HTTP_STRIPE_SIGNATURE']) ? $_SERVER['HTTP_STRIPE_SIGNATURE'] : '';
    $time = preg_match('/(?:^|,)t=(\d+)/', $header, $m) ? (int) $m[1] : 0;
    preg_match_all('/(?:^|,)v1=([a-f0-9]{64})/', $header, $m);
    $expected = hash_hmac('sha256', "$time.$payload", $cfg['webhook_secret']);
    $valid = false;
    foreach ($m[1] as $signature) $valid = $valid || hash_equals($expected, $signature);
    if ($cfg['webhook_secret'] === '' || !$valid || abs(time() - $time) > 300) {
        send_json(400, array('ok' => false, 'error' => 'Invalid signature.'));
    }
    $event = json_decode($payload, true);
    $object = isset($event['data']['object']) ? $event['data']['object'] : array();
    $meta = isset($object['metadata']) && is_array($object['metadata']) ? $object['metadata'] : array();
    $test = empty($event['livemode']) ? '[TEST] ' : '';
    $value = function ($key) use ($meta) { return isset($meta[$key]) ? (string) $meta[$key] : ''; };

    try {
        if ($event['type'] === 'payment_intent.succeeded' && $value('tour_slug') !== '') {
            $paid = format_money($object['amount_received'], $object['currency']);
            mail_team($test . "[Payment received] $paid — " . $value('lead_name') . ' — ' . $value('tour_title'), 'Card payment received', array(
                'Amount' => $paid,
                'Name' => $value('lead_name'),
                'Email' => $value('lead_email'),
                'Phone / WhatsApp' => $value('lead_phone'),
                'Tour' => $value('tour_title'),
                'Departure' => $value('departure_date'),
                'Travellers' => $value('guests'),
                'Rooms' => $value('room_summary'),
                'Advisor' => $value('advisor_agency'),
                'Total Price' => format_money((int) $value('net_total_cents'), $object['currency']),
                'Still to pay' => format_money((int) $value('remaining_balance_cents'), $object['currency']),
                'Stripe payment' => $object['id'],
                'Next' => 'The booking email with the traveller details arrives separately. If it is not there within 15 minutes, the customer closed the page too early: contact them for the details. The payment is complete.',
            ), $value('lead_email'));
        } elseif ($event['type'] === 'checkout.session.completed' && $value('installment_number') !== ''
            && isset($object['payment_status']) && $object['payment_status'] === 'paid') {
            $paid = format_money($object['amount_total'], $object['currency']);
            $part = $value('installment_number') . '/' . $value('total_installments');
            // Before the email: a repeated call then finds it marked and only sends the email.
            $pi = stripe_api($cfg, 'GET', 'payment_intents/' . $value('parent_payment_intent_id'));
            $plan = isset($pi['metadata']['plan']) ? (int) $pi['metadata']['plan'] : 0;
            $items = stored_installments($pi['metadata'], strtoupper($pi['currency']));
            $k = null;
            foreach ($items as $i => $item) {
                if (isset($object['payment_link'], $item['stripePaymentLinkId']) && $item['stripePaymentLinkId'] === $object['payment_link']) $k = $i;
            }
            // Instalments saved before the link id was kept.
            $number = (int) $value('installment_number') - 1;
            if ($k === null && $plan === (int) $value('plan') && isset($items[$number]) && !isset($items[$number]['stripePaymentLinkId'])) $k = $number;
            $current = $k !== null;
            if ($current) {
                if ($items[$k]['status'] !== 'paid') {
                    $items[$k]['status'] = 'paid';
                    $items[$k]['paidAt'] = gmdate('Y-m-d');
                    $pi = save_installments($cfg, $pi, $items, $plan);
                }
                refresh_payment($pi);
            }
            mail_team($test . "[Installment paid] [" . $value('booking_reference') . "] $paid ($part)", 'Installment paid', array(
                'Booking Ref' => $value('booking_reference'),
                'Amount' => $paid,
                'Installment' => $part,
                'Due date' => $value('due_date'),
                'Email' => $value('lead_email'),
                'Tour' => $value('tour_title'),
                'Please check' => $current ? '' : 'This was paid with a link of an earlier payment plan, so the booking does not show it yet. Please compare it in Stripe.',
            ), $value('lead_email'));
        } elseif ($event['type'] === 'charge.refunded' && !empty($object['refunded']) && !empty($object['payment_intent'])) {
            note_refund($cfg, $object['payment_intent']);
        }
    } catch (Exception $e) {
        error_log('[payments.php] Webhook failed: ' . $e->getMessage());
        send_json(500, array('ok' => false, 'error' => 'The event could not be handled.'));
    }
    send_json(200, array('received' => true));
}

// notify.php only needs the functions above.
if (defined('ATLAS_PAYMENTS_AS_LIBRARY')) return;

$action = isset($_GET['action']) ? $_GET['action'] : '';
$cfg = stripe_config();
$ready = count($cfg['missing']) === 0;
$now = time();

if ($action === 'config') {
    send_json(200, array(
        'configured' => $ready,
        'publishableKey' => $ready ? $cfg['publishable_key'] : null,
        'mode' => $cfg['mode'],
        'advisorCards' => $ready,
        'missing' => $cfg['missing'],
    ));
}
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: POST');
    send_json(405, array('ok' => false, 'error' => 'Use POST.'));
}
if ($action === 'webhook') handle_webhook($cfg);
if (!in_array($action, array('create', 'finalize', 'promo', 'plan'), true)) {
    send_json(404, array('ok' => false, 'error' => 'Unknown request.'));
}
if (!$ready) send_json(503, array('ok' => false, 'error' => 'Card payment is not available right now.'));
if (rate_limited('pay', 40)) send_json(429, array('ok' => false, 'error' => 'Too many requests. Please try again in a few minutes.'));

$body = json_decode((string) file_get_contents('php://input', false, null, 0, 65536), true);
if (!is_array($body)) $body = array();
$field = function ($key, $max) use ($body) { return clean_line(isset($body[$key]) ? $body[$key] : '', $max); };

if ($action === 'plan') {
    $reference = $field('reference', 40);
    $email = $field('email', 254);
    $terms = isset($body['terms']) && is_int($body['terms']) ? $body['terms'] : 0;
    $record = booking_dir() !== null && preg_match('/^[A-Za-z0-9-]{4,40}$/', $reference) === 1 ? read_record(booking_file($reference, $email)) : null;
    $user = $record !== null ? signed_in_user($cfg) : null;
    $allowed = $record !== null && (has_key($record, isset($body['accessKey']) ? $body['accessKey'] : '')
        || ($user !== null && $user['role'] !== 'traveller') || owned_by($record['booking'], $user));
    if (!$allowed) send_json(403, array('ok' => false, 'error' => 'Please open your booking again to change its payment plan.'));
    $booking = $record['booking'];
    if ($booking['status'] === 'cancelled') send_json(400, array('ok' => false, 'error' => 'This booking is cancelled.'));
    try {
        $pi = !empty($booking['stripePaymentIntentId']) ? stripe_api($cfg, 'GET', 'payment_intents/' . $booking['stripePaymentIntentId']) : null;
        $items = $pi !== null ? stored_installments($pi['metadata'], strtoupper($pi['currency'])) : $booking['installments'];
        $kept = array();
        $open = 0;
        foreach ($items as $item) {
            if ($item['status'] !== 'paid') $open += $item['amountCents'];
        }
        $window = intdiv(strtotime($booking['departureDate'] . 'T00:00:00Z') - intdiv($now, 86400) * 86400, 86400) - 7;
        if ($open === 0) send_json(400, array('ok' => false, 'error' => 'There is nothing left to pay.'));
        $paidCount = count(array_filter($items, function ($item) { return $item['status'] === 'paid'; }));
        if ($terms < 1 || $terms > min(8 - $paidCount, max(1, max_terms($window)))) send_json(400, array('ok' => false, 'error' => 'There is not enough time before departure for this many payments.'));
        // Close every old link first. One that was just paid counts as paid.
        $open = 0;
        foreach ($items as $item) {
            if ($item['status'] !== 'paid' && $pi !== null && close_link($cfg, $item)) {
                $item['status'] = 'paid';
                $item['paidAt'] = gmdate('Y-m-d');
            }
            if ($item['status'] === 'paid') $kept[] = $item;
            else $open += $item['amountCents'];
        }
        foreach ($open > 0 ? installment_schedule($open, $items[0]['currency'], $terms, max(0, $window), intdiv($now, 86400) * 86400) : array() as $item) {
            $kept[] = $item + array('paymentLinkUrl' => null);
        }
        foreach ($kept as $k => $item) {
            $kept[$k]['installmentNumber'] = $k + 1;
            $kept[$k]['totalInstallments'] = count($kept);
        }
        if ($pi !== null) {
            $pi = save_installments($cfg, $pi, $kept, (isset($pi['metadata']['plan']) ? (int) $pi['metadata']['plan'] : 0) + 1);
            $record = refresh_payment($pi);
        } else {
            $record = change_record(booking_file($reference, $email), function ($record) use ($kept, $terms) {
                $record['booking'] = array_merge($record['booking'], array('installments' => $kept, 'installmentTerms' => $terms, 'updatedAt' => gmdate('c')));
                return $record;
            });
        }
    } catch (Exception $e) {
        error_log("[payments.php] Changing the plan of $reference failed: " . $e->getMessage());
        send_json(502, array('ok' => false, 'error' => 'The payment plan could not be changed just now. Please try again in a few minutes, before you pay.'));
    }
    $booking = $record['booking'];
    $lines = array();
    foreach ($booking['installments'] as $item) {
        $lines[] = format_money($item['amountCents'], $item['currency']) . ($item['status'] === 'paid' ? ' paid' : ' by ' . $item['dueDate']
            . (!empty($item['paymentLinkUrl']) ? ': ' . $item['paymentLinkUrl'] : ''));
    }
    $rows = array('Booking Ref' => $booking['reference'], 'Tour' => $booking['tourTitle'], 'Departure' => $booking['departureDate'],
        'Still to pay' => format_money($booking['remainingBalanceCents'], $booking['currency']), 'Payments' => implode("\n", $lines));
    try {
        mail_team("[Payment plan changed] [{$booking['reference']}] " . clean_line($booking['leadName'], 120), 'Payment plan changed', $rows, $booking['leadEmail'], 'Sent automatically by the traveller portal.');
        $mail = mail_config();
        list($text, $html) = build_email('Your new payment plan', $rows, 'The earlier payment links no longer work. Please use the ones in this email.');
        smtp_send($mail, $booking['leadEmail'], $mail['recipient'], "Your new payment plan {$booking['reference']}", $text, $html);
    } catch (Exception $e) {
        error_log('[payments.php] Plan email failed: ' . $e->getMessage());
    }
    unset($booking['internalNotes']);
    send_json(200, array('ok' => true, 'booking' => $booking));
}

if ($action === 'finalize') {
    $id = $field('paymentIntentId', 120);
    $reference = $field('bookingReference', 40);
    if (preg_match('/^pi_[A-Za-z0-9_]+$/', $id) !== 1 || preg_match('/^[A-Za-z0-9-]{4,40}$/', $reference) !== 1) {
        send_json(400, array('ok' => false, 'error' => 'Invalid payment details.'));
    }
    try {
        $pi = stripe_api($cfg, 'GET', "payment_intents/$id");
        $meta = $pi['metadata'];
        if (empty($meta['tour_slug'])) send_json(400, array('ok' => false, 'error' => 'Invalid payment details.'));
        if ($pi['status'] !== 'succeeded') {
            send_json(402, array('ok' => false, 'verified' => false, 'status' => $pi['status'], 'error' => $pi['status'] === 'processing'
                ? 'Your payment is still being processed. Please do not pay again. We will email you as soon as it goes through.'
                : 'The payment has not gone through. You have not been charged.'));
        }
        // The first reference stays, so repeating this call never makes a second booking.
        if (!empty($meta['booking_reference'])) {
            $reference = $meta['booking_reference'];
        } else {
            stripe_api($cfg, 'POST', "payment_intents/$id", array('metadata' => array('booking_reference' => $reference)), "ref-$id-$reference");
        }
        $currency = strtoupper($pi['currency']);
        $pi['metadata']['booking_reference'] = $reference;
        $pi = save_installments($cfg, $pi, stored_installments($meta, $currency), isset($meta['plan']) ? (int) $meta['plan'] : 0);
        $installments = stored_installments($pi['metadata'], $currency);
        send_json(200, array(
            'ok' => true, 'verified' => true, 'status' => 'succeeded', 'paymentIntentId' => $id, 'bookingReference' => $reference,
            'amountPaidCents' => $pi['amount_received'], 'currency' => $currency,
            'paymentPlan' => $meta['payment_plan'], 'installmentTerms' => (int) $meta['installment_terms'],
            'grossTotalCents' => (int) $meta['gross_total_cents'],
            'promoCode' => !empty($meta['promo_code']) ? $meta['promo_code'] : null,
            'promoDiscountCents' => (int) $meta['promo_discount_cents'],
            'fullPayDiscountCents' => (int) $meta['full_pay_discount_cents'],
            'netTotalCents' => (int) $meta['net_total_cents'],
            'remainingBalanceCents' => (int) $meta['remaining_balance_cents'],
            'installments' => $installments,
        ));
    } catch (StripeError $e) {
        error_log("[payments.php] Checking payment $id failed: " . $e->getMessage());
        send_json(502, array('ok' => false, 'error' => 'We could not check your payment with Stripe just now.'));
    }
}

$data = include __DIR__ . '/payment-data.php';
if (!is_array($data)) send_json(500, array('ok' => false, 'error' => 'Card payment is not available right now.'));
$data = site_data($data);
$order = resolve_order($data, $body, $now);
if (isset($order['error'])) send_json(400, array('ok' => false, 'valid' => false, 'error' => $order['error']));

$plan = isset($body['paymentPlan']) && $body['paymentPlan'] === 'full_pay' ? 'full_pay' : 'deposit_installments';
$terms = isset($body['installmentTerms']) ? $body['installmentTerms'] : 2;

if ($action === 'promo') {
    $check = find_promo($cfg, $data, isset($body['code']) ? $body['code'] : '', $order, $now);
    if (isset($check['error'])) send_json(200, array('ok' => true, 'valid' => false, 'error' => $check['error']));
    $promo = $check['promo'];
    unset($promo['maxUses'], $promo['expiresAt'], $promo['active'], $promo['updatedAt'], $promo['by']);
    send_json(200, array(
        'ok' => true, 'valid' => true, 'promo' => $promo,
        'breakdown' => payment_plan($order['gross'], $order['currency'], $order['multiDay'], $plan, $terms, $order['date'], $promo, $now),
    ));
}

$name = $field('leadName', 120);
$email = $field('leadEmail', 254);
if ($name === '' || !valid_email($email)) {
    send_json(400, array('ok' => false, 'error' => 'Please fill in the lead traveller name and a valid email address.'));
}
$promo = null;
if ($field('promoCode', 40) !== '') {
    $check = find_promo($cfg, $data, $body['promoCode'], $order, $now);
    if (isset($check['error'])) send_json(400, array('ok' => false, 'error' => $check['error']));
    $promo = $check['promo'];
}

// Approved advisors pay the published price less their own commission, in full.
$agency = '';
if (!empty($body['advisor']) || !empty($body['advisorCode'])) {
    $advisor = advisor_profile(signed_in_user($cfg));
    if ($advisor === null) send_json(403, array('ok' => false, 'error' => 'Please sign in again with your approved advisor account.'));
    $agency = $advisor['agencyName'];
    $plan = 'full_pay';
}
$quote = payment_plan($order['gross'], $order['currency'], $order['multiDay'], $plan, $terms, $order['date'], $promo, $now);
if ($agency !== '') {
    if (isset($body['applyFullPayDiscount']) && $body['applyFullPayDiscount'] === false) {
        $quote['netTotalCents'] += $quote['fullPayDiscountCents'];
        $quote['fullPayDiscountCents'] = 0;
    }
    $quote['chargeNowCents'] = $quote['netTotalCents'] - js_round($quote['netTotalCents'] * $advisor['commissionRate'] / 100);
    $quote['netTotalCents'] = $quote['chargeNowCents'];
}

try {
    // The operations desk can close a date: sold out elsewhere, or cancelled.
    $desk = booking_dir() !== null ? read_record(desk_file('departure', $order['slug'] . '_' . $order['date'])) : null;
    if ($desk !== null && in_array($desk['status'], array('sold_out', 'cancelled'), true)) {
        send_json(409, array('ok' => false, 'error' => 'This date is no longer available. Please choose another date.'));
    }
    $sold = 0;
    foreach (paid_payments($cfg, "metadata['tour_slug']:'{$order['slug']}' AND metadata['departure_date']:'{$order['date']}'") as $pi) {
        $sold += (int) $pi['metadata']['guests'];
    }
    $free = max(0, $order['left'] - $sold);
    if ($order['guests'] > $free) {
        send_json(409, array('ok' => false, 'error' => $free > 0
            ? "Only $free " . ($free === 1 ? 'place is' : 'places are') . ' left on this date. Please choose fewer travellers or another date.'
            : 'This date has just sold out. Please choose another date.'));
    }

    $metadata = array(
        'tour_slug' => $order['slug'], 'tour_title' => mb_substr($order['title'], 0, 200, 'UTF-8'),
        'departure_date' => $order['date'], 'guests' => $order['guests'],
        'payment_plan' => $quote['paymentPlan'], 'installment_terms' => $quote['installmentTerms'],
        'gross_total_cents' => $quote['grossTotalCents'], 'promo_code' => (string) $quote['promoCode'],
        'promo_discount_cents' => $quote['promoDiscountCents'], 'full_pay_discount_cents' => $quote['fullPayDiscountCents'],
        'net_total_cents' => $quote['netTotalCents'], 'remaining_balance_cents' => $quote['remainingBalanceCents'],
        'lead_name' => $name, 'lead_email' => $email, 'lead_phone' => $field('leadPhone', 60),
        'room_summary' => $field('roomSummary', 200), 'advisor_agency' => $agency,
    );
    foreach ($quote['installmentSchedule'] as $item) {
        $metadata['installment_' . $item['installmentNumber']] = $item['amountCents'] . '|' . $item['dueDate'] . '|';
    }
    $params = array(
        'amount' => $quote['chargeNowCents'], 'currency' => strtolower($quote['currency']),
        // Only methods that confirm at once: the page shows a confirmed booking right after paying.
        'allowed_payment_method_types' => $agency === '' ? array('card', 'klarna') : array('card'),
        'receipt_email' => $email, 'metadata' => $metadata,
        'description' => "{$order['title']} — " . ($quote['paymentPlan'] === 'full_pay' ? 'full payment' : '10% deposit')
            . " ({$order['guests']} travellers, {$order['date']})",
    );
    try {
        $pi = stripe_api($cfg, 'POST', 'payment_intents', $params);
    } catch (StripeError $e) {
        // Klarna may be off in the account or not offered for this currency or amount.
        if ($e->status !== 400 || count($params['allowed_payment_method_types']) === 1) throw $e;
        $params['allowed_payment_method_types'] = array('card');
        $pi = stripe_api($cfg, 'POST', 'payment_intents', $params);
    }
    send_json(200, array('ok' => true, 'clientSecret' => $pi['client_secret'], 'paymentIntentId' => $pi['id'], 'breakdown' => $quote));
} catch (StripeError $e) {
    error_log('[payments.php] Creating a payment failed: ' . $e->getMessage());
    $answer = array('ok' => false, 'error' => 'Card payment could not be started. Please try again, or choose bank transfer.');
    if ($cfg['mode'] === 'test') $answer['stripeReason'] = $e->reason;
    send_json(502, $answer);
}
