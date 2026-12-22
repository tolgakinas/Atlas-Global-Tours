import {
  Tour,
  TourDeparture,
  filterUpcomingDepartures,
} from '../data/toursData';

export interface DeparturePriceOverride {
  price_cents: number;
  season_label?: string;
  deposit_cents?: number;
  capacity?: number;
  status?: string;
}

export interface TourDepartureDeltas {
  departure_price_overrides?: Record<string, DeparturePriceOverride>;
  custom_departures?: TourDeparture[];
  removed_departure_ids?: string[];
}

export interface TourPriceRange {
  minPriceCents: number;
  maxPriceCents: number;
  hasSeasonalVariation: boolean;
  upcomingCount: number;
  pricedDepartureCount: number;
}

export const PRESET_SEASON_LABELS: string[] = [
  'Low Season',
  'Spring Shoulder',
  'Peak Summer',
  'Autumn Peak',
  'Holiday Special',
  'Easter Break',
  'Christmas & New Year',
  'Early Bird Saver',
];

/** Dates that had the old "from" price follow the new one; dates with their own price keep it. */
export function followBasePrice(departures: TourDeparture[], oldCents: number, newCents: number): TourDeparture[] {
  if (oldCents === newCents) return departures;
  return departures.map((d) =>
    d.price_cents === oldCents ? { ...d, price_cents: newCents, deposit_cents: Math.round(newCents * 0.1) } : d
  );
}

/**
 * Applies persisted per-departure price/season overrides, custom holiday departures,
 * and removed departure IDs onto a tour's base departuresList.
 */
export function applyDepartureOverridesToTour(
  tour: Tour,
  baseDepartures?: TourDeparture[]
): Tour {
  const sourceDepartures =
    Array.isArray(baseDepartures) && baseDepartures.length > 0
      ? baseDepartures
      : tour.departuresList || [];

  const overrides = tour.departure_price_overrides || {};
  const customDepartures = Array.isArray(tour.custom_departures) ? tour.custom_departures : [];
  const removedSet = new Set(Array.isArray(tour.removed_departure_ids) ? tour.removed_departure_ids : []);

  const byId = new Map<string, TourDeparture>();

  sourceDepartures.forEach((dep) => {
    if (removedSet.has(dep.id)) return;
    const ov = overrides[dep.id] || overrides[dep.start_date];
    if (ov) {
      const nextPrice = Math.max(100, Math.round(ov.price_cents));
      byId.set(dep.id, {
        ...dep,
        price_cents: nextPrice,
        deposit_cents:
          typeof ov.deposit_cents === 'number' && ov.deposit_cents > 0
            ? Math.round(ov.deposit_cents)
            : Math.round(nextPrice * 0.1),
        season_label: ov.season_label?.trim() || undefined,
        capacity: typeof ov.capacity === 'number' && ov.capacity > 0 ? Math.round(ov.capacity) : dep.capacity,
        status: ov.status || dep.status,
      });
    } else {
      byId.set(dep.id, dep);
    }
  });

  customDepartures.forEach((customDep) => {
    if (!customDep || !customDep.id || removedSet.has(customDep.id)) return;
    const ov = overrides[customDep.id] || overrides[customDep.start_date];
    if (ov) {
      const nextPrice = Math.max(100, Math.round(ov.price_cents));
      byId.set(customDep.id, {
        ...customDep,
        price_cents: nextPrice,
        deposit_cents:
          typeof ov.deposit_cents === 'number' && ov.deposit_cents > 0
            ? Math.round(ov.deposit_cents)
            : Math.round(nextPrice * 0.1),
        season_label: ov.season_label?.trim() || customDep.season_label || undefined,
        capacity: typeof ov.capacity === 'number' && ov.capacity > 0 ? Math.round(ov.capacity) : customDep.capacity,
        status: ov.status || customDep.status,
      });
    } else {
      byId.set(customDep.id, customDep);
    }
  });

  const mergedDepartures = Array.from(byId.values()).sort((a, b) =>
    a.start_date.localeCompare(b.start_date)
  );

  return {
    ...tour,
    departuresList: filterUpcomingDepartures(mergedDepartures),
  };
}

/**
 * Extracts compact per-departure pricing/season/custom deltas relative to the default static tour
 * so Cloud SQL tour_overrides and localStorage stay lightweight even for tours with 200+ dates.
 */
export function extractDepartureDeltas(
  currentTour: Tour,
  defaultTour?: Tour
): TourDepartureDeltas {
  const defaultUpcoming = defaultTour ? filterUpcomingDepartures(defaultTour.departuresList) : [];
  const defaultById = new Map(defaultUpcoming.map((d) => [d.id, d]));

  const currentList = currentTour.departuresList || [];
  const currentIds = new Set(currentList.map((d) => d.id));

  const departure_price_overrides: Record<string, DeparturePriceOverride> = {};
  const custom_departures: TourDeparture[] = [];

  currentList.forEach((dep) => {
    const def = defaultById.get(dep.id);
    if (!def) {
      custom_departures.push(dep);
      return;
    }

    const priceChanged = dep.price_cents !== def.price_cents;
    const seasonChanged = (dep.season_label || '') !== (def.season_label || '');
    const capacityChanged = dep.capacity !== def.capacity;
    const statusChanged =
      dep.status !== def.status &&
      // Only treat status as explicit override if seats didn't already explain it
      !(dep.seats_booked !== def.seats_booked);

    if (priceChanged || seasonChanged || capacityChanged || statusChanged) {
      departure_price_overrides[dep.id] = {
        price_cents: Math.max(100, Math.round(dep.price_cents)),
        ...(dep.season_label?.trim() ? { season_label: dep.season_label.trim() } : {}),
        deposit_cents: Math.round(Math.max(100, Math.round(dep.price_cents)) * 0.1),
        ...(capacityChanged ? { capacity: dep.capacity } : {}),
        ...(statusChanged ? { status: dep.status } : {}),
      };
    }
  });

  const removed_departure_ids = defaultUpcoming
    .filter((def) => !currentIds.has(def.id))
    .map((def) => def.id);

  return {
    departure_price_overrides:
      Object.keys(departure_price_overrides).length > 0 ? departure_price_overrides : undefined,
    custom_departures: custom_departures.length > 0 ? custom_departures : undefined,
    removed_departure_ids: removed_departure_ids.length > 0 ? removed_departure_ids : undefined,
  };
}

/**
 * Computes the min/max price across upcoming bookable departures for a tour so cards
 * and headers accurately display "Starting from" and seasonal variation.
 */
export function getTourPriceRange(tour: Tour): TourPriceRange {
  const upcoming = filterUpcomingDepartures(tour.departuresList);
  const openUpcoming = upcoming.filter(
    (d) => d.status !== 'sold_out' && Math.max(0, d.capacity - d.seats_booked) > 0
  );
  const pool = openUpcoming.length > 0 ? openUpcoming : upcoming;

  if (pool.length === 0) {
    return {
      minPriceCents: tour.price_cents,
      maxPriceCents: tour.price_cents,
      hasSeasonalVariation: false,
      upcomingCount: 0,
      pricedDepartureCount: 0,
    };
  }

  let minPriceCents = Number.POSITIVE_INFINITY;
  let maxPriceCents = 0;
  let pricedDepartureCount = 0;

  pool.forEach((d) => {
    const p = typeof d.price_cents === 'number' && d.price_cents > 0 ? d.price_cents : tour.price_cents;
    if (p < minPriceCents) minPriceCents = p;
    if (p > maxPriceCents) maxPriceCents = p;
    if (p !== tour.price_cents || Boolean(d.season_label)) {
      pricedDepartureCount += 1;
    }
  });

  if (!Number.isFinite(minPriceCents) || minPriceCents <= 0) {
    minPriceCents = tour.price_cents;
  }
  if (maxPriceCents <= 0) {
    maxPriceCents = tour.price_cents;
  }

  return {
    minPriceCents,
    maxPriceCents,
    hasSeasonalVariation: maxPriceCents > minPriceCents,
    upcomingCount: upcoming.length,
    pricedDepartureCount,
  };
}
