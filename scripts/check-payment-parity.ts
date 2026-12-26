/**
 * Checks that server/static/payments.php charges exactly what the site shows:
 * the same tours, dates, party sizes, plans and promo codes go through the
 * TypeScript rules and through PHP. Run: npx tsx scripts/check-payment-parity.ts
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { TOURS_DATA } from '../src/data/toursData';
import { wholeUp } from '../src/utils/currencyFormat';
import { SALE, withSale } from '../src/utils/tourDeals';
import { calculateDayTourPricing } from '../src/utils/dayTourPricing';
import { calculatePaymentPlan, evaluateBookingCutoff, resolveDayTourDepartureTime, resolveTourTimezoneOffsetMinutes } from '../src/utils/paymentPlans';
import { buildPaymentDataPhp } from '../server/paymentData';
import { DEFAULT_PROMO_CODES } from '../server/promoDefaults';

// Also runs as if the sale has just ended: npx tsx scripts/check-payment-parity.ts ended
const now = process.argv[2] === 'ended' ? new Date(SALE.endsAt) : new Date();
const cases: Array<Record<string, unknown>> = [];
const expected: Array<Record<string, unknown> | null> = [];
let n = 0;
for (const [fullTour, fullPrices] of TOURS_DATA.flatMap((t) => [[t, false], [t, true]] as Array<[typeof t, boolean]>)) {
  const tour = fullPrices ? fullTour : withSale(fullTour, now);
  const isDay = tour.tour_type === 'day' || tour.days === 1;
  const deps = tour.departuresList || [];
  const picks = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 14, 20, 30, 40, 60, 90, deps.length - 1]);
  for (const [i, dep] of deps.entries()) {
    if (!picks.has(i)) continue;
    for (const guests of [1, 2, 3, 4, 7, 10]) {
      const singles = n % (guests + 1);
      const promo = [null, ...DEFAULT_PROMO_CODES][n % (DEFAULT_PROMO_CODES.length + 1)];
      const usable = promo && !(promo.appliesTo === 'multi_day' && isDay);
      const plan = n % 3 === 0 ? 'full_pay' : 'deposit_installments';
      const terms = ((n % 4) + 1) as 1 | 2 | 3 | 4;
      n += 1;
      const price = dep.price_cents || tour.price_cents;
      const supplement = tour.single_supplement_cents || wholeUp((price * (tour.single_supplement_percent ?? 15)) / 100);
      const gross = isDay ? calculateDayTourPricing(price, guests).totalPriceCents : price * guests + singles * supplement;
      cases.push({ tourSlug: tour.slug, departureDate: dep.start_date, guests, singleRoomsCount: singles, fullPrices, plan, terms, promo: usable ? promo.code : null });
      const open = evaluateBookingCutoff(dep.start_date, now, {
        isDayTour: isDay,
        departureTime: isDay ? resolveDayTourDepartureTime(tour, dep) : null,
        timezoneOffsetMinutes: resolveTourTimezoneOffsetMinutes(tour),
      }).instantBookingAllowed;
      if (!open || guests > dep.capacity - dep.seats_booked) {
        expected.push(null);
        continue;
      }
      const { installmentEligibility: _drop, ...quote } = calculatePaymentPlan({
        grossTotalCents: gross, currency: tour.currency, isMultiDay: !isDay, paymentPlan: plan, installmentTerms: terms,
        departureDate: dep.start_date, promo: usable ? promo : null, referenceNow: now,
      });
      expected.push(quote as unknown as Record<string, unknown>);
    }
  }
}

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-parity-'));
fs.writeFileSync(path.join(dir, 'data.php'), buildPaymentDataPhp(TOURS_DATA));
fs.writeFileSync(path.join(dir, 'cases.json'), JSON.stringify(cases));
fs.writeFileSync(
  path.join(dir, 'run.php'),
  `<?php
define('ATLAS_PAYMENTS_AS_LIBRARY', true);
require ${JSON.stringify(path.resolve('server/static/payments.php'))};
$data = include __DIR__ . '/data.php';
$now = (int) $argv[1];
$out = array();
foreach (json_decode(file_get_contents(__DIR__ . '/cases.json'), true) as $c) {
    $o = resolve_order($data, $c, $now);
    if (isset($o['error'])) { $out[] = null; continue; }
    $promo = null;
    foreach ($data['promos'] as $p) if ($p['code'] === $c['promo']) $promo = $p;
    $out[] = payment_plan($o['gross'], $o['currency'], $o['multiDay'], $c['plan'], $c['terms'], $o['date'], $promo, $now);
}
echo json_encode($out);
`
);
const out = JSON.parse(
  execFileSync('php', [path.join(dir, 'run.php'), String(Math.floor(now.getTime() / 1000))], { maxBuffer: 1 << 28 }).toString()
) as Array<Record<string, unknown> | null>;
fs.rmSync(dir, { recursive: true });

const sorted = (v: unknown): unknown =>
  Array.isArray(v)
    ? v.map(sorted)
    : v && typeof v === 'object'
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)).map(([k, x]) => [k, sorted(x)]))
      : v;
let wrong = 0;
// Every price, deposit and instalment is a whole amount.
for (const q of expected as Array<Record<string, any> | null>) {
  if (!q) continue;
  const amounts = [q.grossTotalCents, q.promoDiscountCents, q.fullPayDiscountCents, q.netTotalCents, q.chargeNowCents, q.remainingBalanceCents, ...q.installmentSchedule.map((i: any) => i.amountCents)];
  if (amounts.some((a) => a % 100 !== 0)) {
    wrong += 1;
    console.error('NOT WHOLE', q);
  }
}
cases.forEach((c, i) => {
  if (JSON.stringify(sorted(expected[i])) === JSON.stringify(sorted(out[i]))) return;
  wrong += 1;
  if (wrong <= 5) console.error('DIFFERENT', c, '\n site:', expected[i], '\n php: ', out[i]);
});
console.log(`[payment-parity] ${cases.length} orders (${expected.filter((e) => !e).length} closed or full), ${wrong} different`);
process.exit(wrong ? 1 : 0);
