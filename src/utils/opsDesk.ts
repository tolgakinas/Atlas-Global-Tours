import type { Booking, Departure, DepartureRecord, Inquiry, TripDetails } from '../context/AuthContext';
import type { Tour } from '../data/toursData';
import { bookingPaymentRows } from './bookingPayments';
import { resolveTourCode } from './bookingReference';

const DAY_MS = 86_400_000;

export function localToday(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

const isDayTour = (tour?: Tour) => tour?.tour_type === 'day' || tour?.days === 1;

/** Every departure with a booking, plus those the team added, with places counted from the bookings. */
export function buildDepartures(
  records: DepartureRecord[],
  bookings: Booking[],
  trips: TripDetails[],
  tours: Tour[]
): Departure[] {
  const byId = new Map<string, DepartureRecord>();
  for (const b of bookings) {
    if (b.status === 'cancelled') continue;
    const id = `${b.tourSlug}_${b.departureDate}`;
    byId.set(id, { id, tourSlug: b.tourSlug, startDate: b.departureDate, status: 'guaranteed' });
  }
  for (const record of records) byId.set(record.id, record);

  return Array.from(byId.values())
    .map((record) => {
      const tour = tours.find((t) => t.slug === record.tourSlug);
      const same = bookings.filter((b) => b.tourSlug === record.tourSlug && b.departureDate === record.startDate);
      const published = tour?.departuresList?.find((d) => d.start_date === record.startDate);
      const trip = trips.find((t) => t.tourSlug === record.tourSlug && t.departureDate === record.startDate);
      return {
        ...record,
        tourCode: resolveTourCode({ tourSlug: record.tourSlug, tourId: tour?.id }),
        tourTitle: tour?.title || same[0]?.tourTitle || record.tourSlug,
        isDayTour: isDayTour(tour),
        endDate: record.endDate || addDays(record.startDate, Math.max(0, (tour?.days || 1) - 1)),
        capacity: record.capacity || published?.capacity || 10,
        bookedSeats: same.filter((b) => b.status !== 'cancelled').reduce((sum, b) => sum + b.guests, 0),
        assignedGuide: trip?.guideName || null,
      };
    })
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
}

export type TodoKind = 'inquiry' | 'payment' | 'passport' | 'flight' | 'trip';

export interface TodoItem {
  id: string;
  kind: TodoKind;
  urgent: boolean;
  /** The day it is due, or the departure it is for. */
  date: string;
  title: string;
  detail: string;
  booking?: Booking;
  departure?: Departure;
  inquiry?: Inquiry;
}

/** How many days ahead each reminder starts. */
const PAYMENT_DAYS = 14;
const PASSPORT_DAYS = 60;
const HOTEL_DAYS = 60;
const FLIGHT_DAYS = 30;
const MEETING_DAYS = 14;
const URGENT_DAYS = 7;

/** What the team still has to do, most urgent first. */
export function buildTodo(
  bookings: Booking[],
  departures: Departure[],
  inquiries: Inquiry[],
  trips: TripDetails[],
  money: (cents: number, currency: string) => string,
  today = localToday()
): TodoItem[] {
  const items: TodoItem[] = [];
  const within = (date: string, days: number) => date <= addDays(today, days);

  for (const i of inquiries) {
    if (i.status !== 'new') continue;
    const waiting = Math.floor((Date.now() - Date.parse(i.createdAt)) / DAY_MS);
    items.push({
      id: `inquiry-${i.id}`,
      kind: 'inquiry',
      urgent: waiting >= 1,
      date: i.createdAt.slice(0, 10),
      title: `Reply to ${i.name}`,
      detail: [i.destination, waiting >= 1 ? `waiting ${waiting} ${waiting === 1 ? 'day' : 'days'}` : 'new today']
        .filter(Boolean)
        .join(' · '),
      inquiry: i,
    });
  }

  for (const b of bookings) {
    if (b.status === 'cancelled' || b.paymentStatus === 'refunded' || b.departureDate < today) continue;
    const departure = departures.find((d) => d.tourSlug === b.tourSlug && d.startDate === b.departureDate);
    if (departure?.status === 'cancelled') continue;
    const who = `${b.leadName} · ${b.reference}`;
    const urgent = b.departureDate <= addDays(today, URGENT_DAYS);

    const open = bookingPaymentRows(b).filter((r) => !r.paid);
    const next = open.find((r) => !r.dueDate) || open[0];
    if (next && (!next.dueDate || within(next.dueDate, PAYMENT_DAYS))) {
      const late = Boolean(next.dueDate && next.dueDate < today);
      items.push({
        id: `payment-${b.id}`,
        kind: 'payment',
        urgent: late || urgent,
        date: next.dueDate || b.createdAt.slice(0, 10),
        title: late ? 'Payment is late' : next.dueDate ? 'Payment due soon' : 'First payment not received',
        detail: [who, money(next.amountCents, next.currency)].filter(Boolean).join(' · '),
        booking: b,
      });
    }

    // Passports and flights are only needed on multi-day tours.
    if (!departure || departure.isDayTour) continue;
    const people = b.isAdvisorBooking ? b.advisorDetails?.clients || [] : b.travellers || [];
    const missing = Math.max(0, b.guests - people.filter((p) => p.passportNumber?.trim()).length);
    if (missing > 0 && within(b.departureDate, PASSPORT_DAYS)) {
      items.push({
        id: `passport-${b.id}`,
        kind: 'passport',
        urgent,
        date: b.departureDate,
        title: `${missing} of ${b.guests} ${b.guests === 1 ? 'passport' : 'passports'} missing`,
        detail: `${who} · ${b.tourTitle}`,
        booking: b,
      });
    }
    const hasFlight =
      b.flightDetails?.arrival?.airlineFlightNumber?.trim() ||
      b.travellers?.some((t) => t.flightDetails?.arrival?.airlineFlightNumber?.trim());
    if (!hasFlight && within(b.departureDate, FLIGHT_DAYS)) {
      items.push({
        id: `flight-${b.id}`,
        kind: 'flight',
        urgent,
        date: b.departureDate,
        title: 'Arrival flight missing',
        detail: `${who} · ${b.tourTitle}`,
        booking: b,
      });
    }
  }

  for (const d of departures) {
    if (d.startDate < today || d.bookedSeats === 0) continue;
    const add = (id: string, urgent: boolean, title: string, detail: string) =>
      items.push({ id: `${id}-${d.id}`, kind: 'trip', urgent, date: d.startDate, title, detail, departure: d });
    if (d.status === 'cancelled') {
      add('cancelled', true, 'Cancelled departure still has bookings', `${d.tourTitle} · ${d.bookedSeats} booked`);
      continue;
    }
    if (d.bookedSeats > d.capacity) {
      add('full', true, 'More travellers than places', `${d.tourTitle} · ${d.bookedSeats} booked, ${d.capacity} places`);
    }
    const trip = trips.find((t) => t.tourSlug === d.tourSlug && t.departureDate === d.startDate);
    const missing = [
      !d.isDayTour && within(d.startDate, HOTEL_DAYS) && !trip?.hotels.length && 'hotels',
      within(d.startDate, MEETING_DAYS) && !trip?.guideName && 'guide',
      within(d.startDate, MEETING_DAYS) && !(trip?.meetingPoint && trip.meetingTime) && 'meeting point and time',
    ].filter(Boolean);
    if (missing.length > 0) {
      add('trip', d.startDate <= addDays(today, URGENT_DAYS), `Add ${missing.join(', ')}`, `${d.tourTitle} · ${d.bookedSeats} booked`);
    }
  }

  return items.sort((a, b) => Number(b.urgent) - Number(a.urgent) || a.date.localeCompare(b.date));
}

const REMINDERS: Partial<Record<TodoKind, string>> = {
  payment:
    'A payment for your booking is open. You can see the amount and the date on your travel voucher in your account.',
  passport: 'Please add the passport details of every traveller to your booking. We need them for your hotels and tickets.',
  flight: 'Please add your arrival flight to your booking, so that we can plan your airport transfer.',
};

/** A ready-written reminder to the traveller, or to the advisor who made the booking. */
export function reminderLink(item: TodoItem): string | null {
  const b = item.booking;
  const text = REMINDERS[item.kind];
  if (!b || !text) return null;
  const to = b.isAdvisorBooking ? b.advisorDetails?.advisorEmail : b.leadEmail;
  if (!to) return null;
  const name = (b.isAdvisorBooking ? b.advisorDetails?.advisorName : b.leadName) || '';
  const page = b.isAdvisorBooking ? 'https://atlasglobaltours.com/advisor' : 'https://atlasglobaltours.com/login';
  const body = `Dear ${name},\n\n${text}\n\nBooking: ${b.reference}\nTour: ${b.tourTitle}\nDeparture: ${b.departureDate}\n\nOpen your booking: ${page}\n\nKind regards,\nAtlas Global Tours`;
  return `mailto:${to}?subject=${encodeURIComponent(`Your booking ${b.reference}`)}&body=${encodeURIComponent(body)}`;
}
