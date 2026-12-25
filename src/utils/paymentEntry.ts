/**
 * What payments.php needs to price a tour by itself. The build writes it for
 * every tour (server/paymentData.ts); the admin panel sends what differs when a
 * tour is changed, so the card price is always the price on the page.
 */
import { filterUpcomingDepartures, type Tour } from '../data/toursData';
import { getTourDeal } from './tourDeals';
import { evaluateBookingCutoff, resolveDayTourDepartureTime, resolveTourTimezoneOffsetMinutes } from './paymentPlans';

/** Price in cents, free places, and when online booking closes (Unix time). */
type PaidDeparture = [number, number, number];

export interface PaymentEntry {
  id: string;
  title: string;
  day: boolean;
  currency: string;
  singlePercent: number;
  singleCents: number;
  /** The "from" price and, on sale, the price before it (else 0): advisors pay full prices. */
  baseCents: number;
  originalCents: number;
  departures: Record<string, PaidDeparture>;
}

export function paymentEntry(tour: Tour): PaymentEntry {
  const isDayTour = tour.tour_type === 'day' || tour.days === 1;
  const departures = (tour.departuresList || []).map((d): [string, PaidDeparture] => {
    const { cutoffDateTimeIso } = evaluateBookingCutoff(d.start_date, new Date(), {
      isDayTour,
      departureTime: isDayTour ? resolveDayTourDepartureTime(tour, d) : null,
      timezoneOffsetMinutes: resolveTourTimezoneOffsetMinutes(tour),
    });
    const left = d.status === 'sold_out' ? 0 : Math.max(0, d.capacity - d.seats_booked);
    return [d.start_date, [d.price_cents || tour.price_cents, left, cutoffDateTimeIso ? Date.parse(cutoffDateTimeIso) / 1000 : 0]];
  });
  return {
    id: tour.id,
    title: tour.title,
    day: isDayTour,
    currency: (tour.currency || 'USD').toUpperCase(),
    singlePercent: tour.single_supplement_percent ?? 15,
    singleCents: tour.single_supplement_cents || 0,
    baseCents: tour.price_cents,
    originalCents: getTourDeal(tour)?.originalCents || 0,
    departures: Object.fromEntries(departures),
  };
}

/** The part of a changed tour's prices and dates that differs from the published tour. */
export function paymentChanges(tour: Tour, published?: Tour): { off: true } | Partial<PaymentEntry> | Record<string, unknown> {
  if (tour.is_published === false) return { off: true };
  const next = paymentEntry({ ...tour, departuresList: filterUpcomingDepartures(tour.departuresList) });
  if (!published) return next;
  const before = paymentEntry({ ...published, departuresList: filterUpcomingDepartures(published.departuresList) });
  const changes: Record<string, unknown> = {};
  for (const key of ['title', 'day', 'currency', 'singlePercent', 'singleCents', 'baseCents', 'originalCents'] as const) {
    if (next[key] !== before[key]) changes[key] = next[key];
  }
  const departures: Record<string, PaidDeparture | null> = {};
  for (const date of new Set([...Object.keys(before.departures), ...Object.keys(next.departures)])) {
    if (JSON.stringify(next.departures[date]) !== JSON.stringify(before.departures[date])) departures[date] = next.departures[date] ?? null;
  }
  return { ...changes, departures };
}
