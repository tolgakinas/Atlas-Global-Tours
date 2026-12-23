import type { Booking } from '../context/AuthContext';
import { bookingPaymentRows, bookingPaymentTotals } from './bookingPayments';

export interface SalesLine {
  key: string;
  label: string;
  bookings: number;
  travellers: number;
  bookedCents: number;
  paidCents: number;
}

export interface OpenPayment {
  booking: Booking;
  label: string;
  amountCents: number;
  dueDate: string;
  overdue: boolean;
}

export interface CurrencySales {
  currency: string;
  bookings: number;
  bookedCents: number;
  paidCents: number;
  dueCents: number;
  overdueCents: number;
  advisorCents: number;
  months: SalesLine[];
  tours: SalesLine[];
  payments: OpenPayment[];
}

const isOpen = (b: Booking) => b.status !== 'cancelled' && b.paymentStatus !== 'refunded';

/** What the company gets for a booking: advisors pay the price less their commission. */
function bookingMoney(b: Booking) {
  if (b.isAdvisorBooking) {
    const value = b.advisorDetails?.netOperatorAmountCents ?? b.totalPriceCents;
    return { value, paid: b.paymentStatus === 'paid' ? value : 0 };
  }
  return { value: b.totalPriceCents, paid: bookingPaymentTotals(b).paidCents };
}

/** Cancelled bookings that still hold a payment, which someone has to refund or keep. */
export const cancelledWithMoney = (bookings: Booking[]) =>
  bookings.filter((b) => b.status === 'cancelled' && b.paymentStatus !== 'refunded' && bookingMoney(b).paid > 0);

/** Sales per currency, never added up across currencies. `since` is the first booking day counted (YYYY-MM-DD). */
export function salesByCurrency(bookings: Booking[], today: string, since = ''): CurrencySales[] {
  const byCurrency = new Map<string, CurrencySales>();
  const add = (lines: SalesLine[], key: string, label: string, b: Booking, value: number, paid: number) => {
    let line = lines.find((l) => l.key === key);
    if (!line) lines.push((line = { key, label, bookings: 0, travellers: 0, bookedCents: 0, paidCents: 0 }));
    line.bookings += 1;
    line.travellers += b.guests;
    line.bookedCents += value;
    line.paidCents += paid;
  };
  for (const b of bookings) {
    const booked = (b.createdAt || '').slice(0, 10);
    if (!isOpen(b) || booked < since) continue;
    const currency = (b.currency || 'USD').toUpperCase();
    let s = byCurrency.get(currency);
    if (!s) {
      s = { currency, bookings: 0, bookedCents: 0, paidCents: 0, dueCents: 0, overdueCents: 0, advisorCents: 0, months: [], tours: [], payments: [] };
      byCurrency.set(currency, s);
    }
    const { value, paid } = bookingMoney(b);
    s.bookings += 1;
    s.bookedCents += value;
    s.paidCents += paid;
    s.dueCents += Math.max(0, value - paid);
    if (b.isAdvisorBooking) s.advisorCents += value;
    add(s.months, booked.slice(0, 7), booked.slice(0, 7), b, value, paid);
    add(s.tours, b.tourSlug, b.tourTitle, b, value, paid);
    if (b.isAdvisorBooking && value === paid) continue;
    for (const row of bookingPaymentRows(b)) {
      // The first payment is due when the booking is made.
      const dueDate = row.dueDate || booked;
      if (row.paid || !dueDate) continue;
      const amountCents = b.isAdvisorBooking ? value : row.amountCents;
      const overdue = dueDate < today;
      if (overdue) s.overdueCents += amountCents;
      s.payments.push({ booking: b, label: row.label, amountCents, dueDate, overdue });
      if (b.isAdvisorBooking) break;
    }
  }
  for (const s of byCurrency.values()) {
    s.months.sort((a, b) => b.key.localeCompare(a.key));
    s.tours.sort((a, b) => b.bookedCents - a.bookedCents);
    s.payments.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }
  return [...byCurrency.values()].sort((a, b) => b.bookedCents - a.bookedCents);
}

/** An amount in its own currency, never converted. */
export const money = (cents: number, currency: string) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency, minimumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100);
