import type { Booking } from '../context/AuthContext';

/**
 * Splits the published price: we always get it less the advisor's full rate, and
 * what the advisor gives up of that rate makes the client's price lower. The server
 * works it out again (advisor_money in server/static/booking-store.php).
 */
export function advisorSplit(publishedCents: number, fullRate: number, chosenRate: number) {
  const rate = Math.min(fullRate, Math.max(0, chosenRate));
  const netCents = publishedCents - Math.round((publishedCents * fullRate) / 100);
  const clientDiscountCents = Math.round((publishedCents * (fullRate - rate)) / 100);
  const commissionCents = Math.max(0, publishedCents - netCents - clientDiscountCents);
  return { rate, netCents, clientDiscountCents, commissionCents, clientPriceCents: netCents + commissionCents };
}

/** What we get for a booking: advisors pay the client's price less their commission. */
export const netOf = (b: Booking): number =>
  b.isAdvisorBooking ? (b.advisorDetails?.netOperatorAmountCents ?? b.totalPriceCents) : b.totalPriceCents;

/** An advisor has earned the commission once we have received the net price. */
export type CommissionState = 'earned' | 'expected' | 'none';

export function commissionState(b: Booking): CommissionState {
  if (b.status === 'cancelled' || b.paymentStatus === 'refunded') return 'none';
  return b.paymentStatus === 'paid' ? 'earned' : 'expected';
}

export interface AdvisorTotals {
  currency: string;
  bookings: number;
  clientCents: number;
  earnedCents: number;
  expectedCents: number;
  receivedCents: number;
  openCents: number;
}

/** Totals per currency, without cancelled and refunded bookings. Currencies are never added up. */
export function advisorTotals(bookings: Booking[]): AdvisorTotals[] {
  const byCurrency = new Map<string, AdvisorTotals>();
  for (const b of bookings) {
    const state = commissionState(b);
    if (state === 'none') continue;
    const currency = (b.currency || 'USD').toUpperCase();
    const t = byCurrency.get(currency) || {
      currency, bookings: 0, clientCents: 0, earnedCents: 0, expectedCents: 0, receivedCents: 0, openCents: 0,
    };
    const commission = b.advisorDetails?.commissionAmountCents || 0;
    t.bookings += 1;
    t.clientCents += b.totalPriceCents;
    t[state === 'earned' ? 'earnedCents' : 'expectedCents'] += commission;
    t[state === 'earned' ? 'receivedCents' : 'openCents'] += netOf(b);
    byCurrency.set(currency, t);
  }
  return Array.from(byCurrency.values()).sort((a, b) => b.bookings - a.bookings);
}
