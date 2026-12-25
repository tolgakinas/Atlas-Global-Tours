/**
 * Tour deals: a tour is on sale when its data carries an `original_price_cents`
 * above the price it is sold at. The sale price is always the real price
 * (`price_cents` and each departure's `price_cents`); the original price is
 * only shown struck through next to it.
 *
 * Pure module: shared by the website, the prerendered HTML and the agent files.
 */
import type { Tour } from '../data/toursData';

export interface TourDeal {
  /** The price before the discount, in cents. */
  originalCents: number;
  /** The price the tour is sold at, in cents. */
  priceCents: number;
  /** Whole-number percentage off, e.g. 25. */
  percentOff: number;
  savingsCents: number;
}

/**
 * The deal for a tour, or null when it is not discounted. Pass a departure's
 * price to get the original price for that departure (seasonal prices are
 * discounted by the same percentage as the tour's base price).
 */
export function getTourDeal(tour: Tour, priceCents: number = tour.price_cents): TourDeal | null {
  const original = Number(tour.original_price_cents);
  const base = Number(tour.price_cents);
  if (!Number.isFinite(original) || !(base > 0) || original <= base || !(priceCents > 0)) return null;
  const originalCents = fullPriceCents(priceCents, base, original);
  const percentOff = Math.round((1 - priceCents / originalCents) * 100);
  if (percentOff < 1) return null;
  return { originalCents, priceCents, percentOff, savingsCents: originalCents - priceCents };
}

/** The price before the sale. payments.php works it out the same way (full_price). */
function fullPriceCents(cents: number, saleCents: number, originalCents: number): number {
  return cents === saleCents ? originalCents : Math.round(cents / (saleCents / originalCents) / 100) * 100;
}

/** The tour at its full prices, as travel advisors get it: sales are for travellers who book themselves. */
export function withoutDeal(tour: Tour): Tour {
  const deal = getTourDeal(tour);
  if (!deal) return tour;
  const full = (cents: number) => (cents > 0 ? fullPriceCents(cents, deal.priceCents, deal.originalCents) : cents);
  return {
    ...tour,
    price_cents: deal.originalCents,
    original_price_cents: undefined,
    deposit_cents: full(tour.deposit_cents),
    departuresList: tour.departuresList?.map((d) => ({ ...d, price_cents: full(d.price_cents), deposit_cents: full(d.deposit_cents) })),
  };
}

/** Published tours on sale, biggest saving first. */
export function toursOnSale(tours: Tour[]): Array<{ tour: Tour; deal: TourDeal }> {
  return tours
    .filter((t) => t.is_published !== false)
    .map((tour) => ({ tour, deal: getTourDeal(tour) }))
    .filter((x): x is { tour: Tour; deal: TourDeal } => x.deal !== null)
    .sort(
      (a, b) =>
        b.deal.percentOff - a.deal.percentOff ||
        b.deal.savingsCents - a.deal.savingsCents ||
        a.tour.title.localeCompare(b.tour.title)
    );
}

/** The name of the current sale, used wherever the site announces it. */
export const SALE_NAME = 'Early Booking Sale';

/** The headline for the current sale, built from the tours on sale. `shortLabel` is for narrow screens. */
export function saleSummary(
  tours: Tour[]
): { count: number; maxPercent: number; label: string; shortLabel: string } | null {
  const list = toursOnSale(tours);
  if (list.length === 0) return null;
  const maxPercent = Math.max(...list.map((x) => x.deal.percentOff));
  const minPercent = Math.min(...list.map((x) => x.deal.percentOff));
  const countries = new Set(list.flatMap((x) => x.tour.countries || []));
  const where = countries.size === 1 ? `${[...countries][0]} ` : '';
  const off = minPercent === maxPercent ? `${maxPercent}% off` : `Up to ${maxPercent}% off`;
  return {
    count: list.length,
    maxPercent,
    label: `${off} ${where}small-group tours`,
    shortLabel: `${off} ${where}tours`,
  };
}

export type DealStyle = 'culture' | 'active' | 'rail';

/** The kind of trip, for picking a varied set of deals. */
export function dealStyle(tour: Tour): DealStyle {
  const text = `${tour.title} ${(tour.themes || []).join(' ')} ${tour.travel_style || ''}`.toLowerCase();
  if (/\brail\b|\btrain\b/.test(text)) return 'rail';
  if (/hik|trek|kayak|\bbik|adventure|\bdive\b/.test(text)) return 'active';
  return 'culture';
}

/**
 * Up to `count` deals that mix trip kinds: the biggest saving of each kind
 * first (culture, active, rail), then the next biggest savings to fill up.
 * Keeps the input order (biggest saving first) within each kind.
 */
export function mixedDeals<T extends { tour: Tour }>(deals: T[], count: number): T[] {
  const picked: T[] = [];
  for (const style of ['culture', 'active', 'rail'] as DealStyle[]) {
    const first = deals.find((d) => dealStyle(d.tour) === style);
    if (first && picked.length < count) picked.push(first);
  }
  for (const d of deals) {
    if (picked.length >= count) break;
    if (!picked.includes(d)) picked.push(d);
  }
  return picked;
}
