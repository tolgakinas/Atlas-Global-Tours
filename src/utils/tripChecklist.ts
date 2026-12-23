import type { Booking } from '../context/AuthContext';
import type { Tour } from '../data/toursData';
import { bookingPaymentRows } from './bookingPayments';
import { addDays, localToday } from './opsDesk';
import { formatExactCurrency, formatShortUtcDate } from './paymentPlans';
import { isPassportExpiredForDeparture, isPassportWithinSixMonths, type FlightLeg } from './travellerDetails';

export interface CheckItem {
  id: string;
  /** Problems need attention now; open ones can wait. */
  state: 'done' | 'open' | 'problem';
  title: string;
  detail?: string;
  /** What opens when the traveller presses the button. */
  action?: 'details' | 'contact' | 'message';
  payUrl?: string;
}

export const isDayTrip = (booking: Booking, tour?: Tour): boolean =>
  booking.tourType === 'day' || tour?.tour_type === 'day' || tour?.days === 1 || Boolean(booking.specialRequests?.includes('Day Excursion'));

/** The last day of the trip. */
export const tripEnd = (booking: Booking, tour?: Tour): string =>
  isDayTrip(booking, tour) ? booking.departureDate : addDays(booking.departureDate, Math.max(0, (tour?.days || 1) - 1));

const legKnown = (leg?: FlightLeg) => Boolean(leg?.airlineFlightNumber?.trim() && leg?.date);

/** What the traveller still has to do before the trip, and what is done. */
export function tripChecklist(booking: Booking, tour?: Tour, today = localToday()): CheckItem[] {
  const items: CheckItem[] = [];
  const rows = bookingPaymentRows(booking);
  const next = rows.find((r) => !r.paid && r.dueDate && r.dueDate < today) || rows.find((r) => !r.paid);
  if (booking.paymentStatus !== 'refunded' && rows.length > 0) {
    if (!next) items.push({ id: 'pay', state: 'done', title: 'Everything is paid' });
    else {
      const late = Boolean(next.dueDate && next.dueDate < today);
      items.push({
        id: 'pay',
        state: late ? 'problem' : 'open',
        title: `${next.label}: ${formatExactCurrency(next.amountCents, next.currency)}`,
        detail: next.dueDate
          ? `${late ? 'Was due' : 'Due'} ${formatShortUtcDate(next.dueDate)}`
          : 'We have not recorded this payment yet. If you have already paid, please tell us.',
        payUrl: next.payUrl,
        action: next.payUrl ? undefined : 'message',
      });
    }
  }
  if (!isDayTrip(booking, tour)) {
    const people = booking.travellers || [];
    const ready = people.filter((t) => t.fullName?.trim() && t.passportNumber?.trim() && t.passportExpiry).length;
    items.push({
      id: 'passport',
      state: ready >= booking.guests ? 'done' : 'open',
      title: 'Names and passports',
      detail: ready >= booking.guests ? undefined : `${ready} of ${booking.guests} complete`,
      action: 'details',
    });
    for (const [i, t] of people.entries()) {
      const who = t.fullName?.trim() || `Traveller ${i + 1}`;
      if (isPassportExpiredForDeparture(t.passportExpiry || '', booking.departureDate)) {
        items.push({ id: `expiry${i}`, state: 'problem', title: `${who}: the passport runs out before the trip`, detail: `Valid until ${formatShortUtcDate(t.passportExpiry)}`, action: 'details' });
      } else if (isPassportWithinSixMonths(t.passportExpiry || '', booking.departureDate)) {
        items.push({ id: `expiry${i}`, state: 'problem', title: `${who}: check the passport`, detail: 'It runs out within six months of your departure. Many countries do not accept that.', action: 'details' });
      }
    }
    const [arrival, departure] = [legKnown(booking.flightDetails?.arrival), legKnown(booking.flightDetails?.departure)];
    items.push({
      id: 'flight',
      state: arrival && departure ? 'done' : 'open',
      title: 'Flights',
      detail: arrival && departure ? undefined : arrival ? 'Your return flight is missing' : departure ? 'Your arrival flight is missing' : 'Flight number and date, there and back',
      action: 'details',
    });
  }
  const contact = Boolean(booking.emergencyContactName?.trim() && booking.emergencyContactPhone?.trim());
  items.push({ id: 'contact', state: contact ? 'done' : 'open', title: 'Emergency contact', detail: contact ? undefined : 'A name and phone number', action: 'contact' });
  const order = { problem: 0, open: 1, done: 2 };
  return items.sort((a, b) => order[a.state] - order[b.state]);
}
