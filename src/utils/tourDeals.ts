/**
 * The Early Booking Sale. The tour data holds the full prices; withSale() takes
 * the percentage off the dates that are in the sale, for as long as it runs.
 * Everything a traveller sees is built from that, so the sale starts and ends
 * by itself. payments.php charges by the same rules (sale_price).
 *
 * Pure module: shared by the website, the prerendered HTML and the agent files.
 */
import type { Tour, TourDeparture } from '../data/toursData';
import { wholeUp } from './currencyFormat';

/** The name of the current sale, used wherever the site announces it. */
export const SALE_NAME = 'Early Booking Sale';

export const SALE = {
  percentOff: 27,
  /** The last day to book at the sale price, and when it ends: midnight in Istanbul. */
  bookBy: '2027-03-31',
  bookByLabel: 'March 31, 2027',
  endsAt: '2027-03-31T21:00:00Z',
  /** Departures in the sale, first and last start date. */
  from: '2027-01-01',
  to: '2027-12-31',
  year: '2027',
};

/** What the sale is, in one sentence part: "on 2027 departures when you book by March 31, 2027". */
export const SALE_TERMS = `on ${SALE.year} departures when you book by ${SALE.bookByLabel}`;

export interface TourDeal {
  /** The price before the discount, in cents. */
  originalCents: number;
  /** The price the tour is sold at, in cents. */
  priceCents: number;
  /** Whole-number percentage off, e.g. 27. */
  percentOff: number;
  savingsCents: number;
}

const isOpen = (d: TourDeparture) => d.status !== 'sold_out' && d.status !== 'cancelled' && d.capacity > d.seats_booked;
const reduced = (cents: number) => wholeUp((cents * (100 - SALE.percentOff)) / 100);

/** The tour as travellers get it while the sale runs. Its "from" price is the sale price when a date in the sale is open. */
export function withSale(tour: Tour, now: Date = new Date()): Tour {
  if (now.getTime() >= Date.parse(SALE.endsAt) || !(tour.price_cents > 0)) return tour;
  const today = now.toISOString().slice(0, 10);
  const inSale = (d: TourDeparture) => d.start_date >= SALE.from && d.start_date <= SALE.to && d.start_date >= today;
  if (!tour.departuresList?.some((d) => inSale(d) && isOpen(d))) return tour;
  return {
    ...tour,
    price_cents: reduced(tour.price_cents),
    original_price_cents: tour.price_cents,
    deposit_cents: reduced(tour.deposit_cents || 0),
    departuresList: tour.departuresList.map((d) => {
      if (!inSale(d)) return d;
      const full = d.price_cents || tour.price_cents;
      return { ...d, price_cents: reduced(full), original_price_cents: full, deposit_cents: reduced(d.deposit_cents || 0) };
    }),
  };
}

/** The deal on a tour's "from" price, or on one departure; null when it is not in the sale. */
export function getTourDeal(on: Pick<Tour | TourDeparture, 'price_cents' | 'original_price_cents'>): TourDeal | null {
  const originalCents = Number(on.original_price_cents);
  const priceCents = Number(on.price_cents);
  if (!(priceCents > 0) || !(originalCents > priceCents)) return null;
  return {
    originalCents,
    priceCents,
    percentOff: Math.round((1 - priceCents / originalCents) * 100),
    savingsCents: originalCents - priceCents,
  };
}

/** Published tours on sale, biggest saving first. */
export function toursOnSale(tours: Tour[]): Array<{ tour: Tour; deal: TourDeal }> {
  return tours
    .filter((t) => t.is_published !== false)
    .map((tour) => ({ tour, deal: getTourDeal(tour) }))
    .filter((x): x is { tour: Tour; deal: TourDeal } => x.deal !== null)
    .sort((a, b) => b.deal.savingsCents - a.deal.savingsCents || a.tour.title.localeCompare(b.tour.title));
}

/** The headline for the sale, or null when no tour is in it. */
export function saleSummary(tours: Tour[]): { label: string; deadline: string; shortDeadline: string } | null {
  const count = toursOnSale(tours).length;
  if (count === 0) return null;
  const all = count === tours.filter((t) => t.is_published !== false).length;
  return {
    label: `${SALE.percentOff}% off ${all ? 'all ' : ''}${SALE.year} tours`,
    deadline: `Book by ${SALE.bookByLabel}`,
    shortDeadline: 'Book by March 31',
  };
}

/** Time left to book at the sale price, for the countdown; null when the sale has ended. */
export function saleTimeLeft(now: Date = new Date()): { days: number; hours: number; minutes: number; seconds: number } | null {
  const total = Math.ceil((Date.parse(SALE.endsAt) - now.getTime()) / 1000);
  if (total <= 0) return null;
  return {
    days: Math.floor(total / 86_400),
    hours: Math.floor(total / 3600) % 24,
    minutes: Math.floor(total / 60) % 60,
    seconds: total % 60,
  };
}

/** Up to `count` deals from different countries, biggest saving first, for a varied selection. */
export function mixedDeals<T extends { tour: Tour }>(deals: T[], count: number): T[] {
  const picked: T[] = [];
  for (const d of deals) {
    if (picked.length >= count) break;
    if (!picked.some((p) => (p.tour.countries || []).some((c) => d.tour.countries?.includes(c)))) picked.push(d);
  }
  return picked;
}
