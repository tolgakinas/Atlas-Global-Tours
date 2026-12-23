import type { Booking, Departure, DepartureRecord, Inquiry, TripDetails } from '../context/AuthContext';
import type { Tour } from '../data/toursData';
import { bookingPaymentRows } from './bookingPayments';
import { resolveTourCode } from './bookingReference';
import { openAnswer, recipientOf } from './emailTemplates';

const DAY_MS = 86_400_000;

export function localToday(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

export function addDays(date: string, days: number): string {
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
  done: boolean;
  urgent: boolean;
  /** The day it is due, was done, or the departure it is for. */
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
/** How long finished trips stay in the list of done jobs. */
const DONE_DAYS = 30;

/** The team's jobs: open ones with the most urgent first, then the done ones with the newest first. */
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
  const join = (...parts: Array<string | false | undefined>) => parts.filter(Boolean).join(' · ');

  for (const to of [...inquiries.map((inquiry) => ({ inquiry })), ...bookings.map((booking) => ({ booking }))]) {
    const answer = openAnswer(to);
    const booking = 'booking' in to ? to.booking : undefined;
    // A new enquiry has its own job below.
    if (!answer || ('inquiry' in to && to.inquiry.status === 'new')) continue;
    items.push({
      id: `answer-${'inquiry' in to ? to.inquiry.id : to.booking.id}`,
      kind: 'inquiry',
      done: false,
      urgent: Date.now() - Date.parse(answer.at) >= DAY_MS,
      date: answer.at.slice(0, 10),
      title: `Answer ${recipientOf(to).name}`,
      detail: join(booking?.reference, answer.subject),
      ...to,
    });
  }

  for (const i of inquiries) {
    const done = i.status !== 'new';
    const waiting = Math.floor((Date.now() - Date.parse(i.createdAt)) / DAY_MS);
    items.push({
      id: `inquiry-${i.id}`,
      kind: 'inquiry',
      done,
      urgent: !done && waiting >= 1,
      date: ((done && i.updatedAt) || i.createdAt).slice(0, 10),
      title: done ? `Enquiry from ${i.name}: ${i.status}` : `Reply to ${i.name}`,
      detail: done
        ? join(i.destination, i.assignedStaff && `handled by ${i.assignedStaff}`)
        : join(i.destination, waiting >= 1 ? `waiting ${waiting} ${waiting === 1 ? 'day' : 'days'}` : 'new today'),
      inquiry: i,
    });
  }

  for (const b of bookings) {
    if (b.status === 'cancelled' || b.paymentStatus === 'refunded' || b.departureDate < addDays(today, -DONE_DAYS)) continue;
    const departure = departures.find((d) => d.tourSlug === b.tourSlug && d.startDate === b.departureDate);
    if (departure?.status === 'cancelled') continue;
    const upcoming = b.departureDate >= today;
    const who = `${b.leadName} · ${b.reference}`;
    const urgent = upcoming && within(b.departureDate, URGENT_DAYS);
    const add = (id: string, kind: TodoKind, done: boolean, date: string, title: string, detail: string, late = false) =>
      items.push({ id: `${id}-${b.id}`, kind, done, urgent: !done && (urgent || late), date, title, detail, booking: b });

    const rows = bookingPaymentRows(b);
    for (const r of rows.filter((row) => row.paid)) {
      const paidAt = b.installments?.find((x) => x.installmentNumber === r.number)?.paidAt;
      add(`paid${r.number}`, 'payment', true, (paidAt || r.dueDate || b.createdAt).slice(0, 10), 'Payment received', join(who, r.label, money(r.amountCents, r.currency)));
    }
    const open = rows.filter((r) => !r.paid);
    const next = open.find((r) => !r.dueDate) || open[0];
    // An open payment stays open after the trip has started.
    if (next && (!next.dueDate || within(next.dueDate, PAYMENT_DAYS))) {
      const late = Boolean(next.dueDate && next.dueDate < today) || !upcoming;
      add(
        'payment',
        'payment',
        false,
        next.dueDate || b.createdAt.slice(0, 10),
        late ? 'Payment is late' : next.dueDate ? 'Payment due soon' : 'First payment not received',
        join(who, money(next.amountCents, next.currency)),
        late
      );
    }

    // Passports and flights are only needed on multi-day tours.
    if (!departure || departure.isDayTour) continue;
    const people = b.isAdvisorBooking ? b.advisorDetails?.clients || [] : b.travellers || [];
    const missing = Math.max(0, b.guests - people.filter((p) => p.passportNumber?.trim()).length);
    if (missing === 0) {
      add('passport', 'passport', true, b.departureDate, 'Passport details added', join(who, b.tourTitle));
    } else if (upcoming && within(b.departureDate, PASSPORT_DAYS)) {
      const title = `${missing} of ${b.guests} ${b.guests === 1 ? 'passport' : 'passports'} missing`;
      add('passport', 'passport', false, b.departureDate, title, join(who, b.tourTitle));
    }
    const hasFlight = Boolean(
      b.flightDetails?.arrival?.airlineFlightNumber?.trim() ||
        b.travellers?.some((t) => t.flightDetails?.arrival?.airlineFlightNumber?.trim())
    );
    if (hasFlight || (upcoming && within(b.departureDate, FLIGHT_DAYS))) {
      add('flight', 'flight', hasFlight, b.departureDate, hasFlight ? 'Arrival flight added' : 'Arrival flight missing', join(who, b.tourTitle));
    }
  }

  for (const d of departures) {
    if (d.startDate < addDays(today, -DONE_DAYS) || d.bookedSeats === 0) continue;
    const upcoming = d.startDate >= today;
    const add = (id: string, done: boolean, urgent: boolean, title: string, detail: string) =>
      items.push({ id: `${id}-${d.id}`, kind: 'trip', done, urgent, date: d.startDate, title, detail, departure: d });
    const booked = `${d.tourTitle} · ${d.bookedSeats} booked`;
    if (d.status === 'cancelled') {
      if (upcoming) add('cancelled', false, true, 'Cancelled departure still has bookings', booked);
      continue;
    }
    if (upcoming && d.bookedSeats > d.capacity) {
      add('full', false, true, 'More travellers than places', `${booked}, ${d.capacity} places`);
    }
    const trip = trips.find((t) => t.tourSlug === d.tourSlug && t.departureDate === d.startDate);
    const parts: Array<[string, boolean, boolean]> = [
      ['hotels', d.isDayTour || Boolean(trip?.hotels.length), within(d.startDate, HOTEL_DAYS)],
      ['guide', Boolean(trip?.guideName), within(d.startDate, MEETING_DAYS)],
      ['meeting point and time', Boolean(trip?.meetingPoint && trip.meetingTime), within(d.startDate, MEETING_DAYS)],
    ];
    const missing = parts.filter(([, given, due]) => !given && due).map(([label]) => label);
    if (parts.every(([, given]) => given)) {
      add('trip', true, false, 'Trip details complete', booked);
    } else if (upcoming && missing.length > 0) {
      add('trip', false, within(d.startDate, URGENT_DAYS), `Add ${missing.join(', ')}`, booked);
    }
  }

  return items.sort(
    (a, b) =>
      Number(a.done) - Number(b.done) ||
      Number(b.urgent) - Number(a.urgent) ||
      (a.done ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date))
  );
}
