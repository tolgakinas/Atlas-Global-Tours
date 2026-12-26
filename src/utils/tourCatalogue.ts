/**
 * Builds the live tour catalogue: the static TOURS_DATA merged with what staff
 * saved in the database (tour overrides, custom and deleted tours, Operations
 * Panel departures and seat counts). Shared by the website (ToursContext) and
 * the server (MCP tools), so both show the same tours, prices and seats.
 *
 * Pure module: no DOM, no Node APIs, no database access.
 */
import { filterUpcomingDepartures } from '../data/toursData';
import type { Tour, TourDeparture } from '../data/toursData';
import { applyDepartureOverridesToTour, followBasePrice } from './departurePricing';
import { withAvailableImages } from './availableTourImages';

export interface CatalogueTourOverride {
  tourId: string;
  deleted?: boolean | null;
  dataJson?: Partial<Tour> | null | unknown;
  seatOverridesJson?: Record<string, number> | null | unknown;
}

export interface CatalogueDeparture {
  id: string;
  tourId: string;
  startDate: string;
  endDate: string;
  capacity: number;
  bookedSeats: number;
  priceCents: number;
  depositCents: number;
  status: string;
}

export function mergeTourCatalogue(
  baseTours: Tour[],
  dbOverrides: CatalogueTourOverride[],
  dbDepartures: CatalogueDeparture[]
): Tour[] {
  const deletedSet = new Set(dbOverrides.filter((o) => o.deleted).map((o) => o.tourId));
  const overrideById = new Map(dbOverrides.map((o) => [o.tourId, o]));
  const baseMap = new Map(baseTours.map((t) => [t.id, t]));
  const merged: Tour[] = [];

  // Custom tours saved in DB that are not part of static TOURS_DATA
  dbOverrides.forEach((ov) => {
    if (ov.deleted || baseMap.has(ov.tourId)) return;
    const data = ov.dataJson as Partial<Tour> | null | undefined;
    if (data && typeof data === 'object' && data.id && data.title) {
      merged.push(applyDepartureOverridesToTour(data as Tour));
    }
  });

  // Default tours merged with any DB dataJson overrides (including per-departure seasonal pricing)
  baseTours.forEach((defaultTour) => {
    if (deletedSet.has(defaultTour.id)) return;
    const ov = overrideById.get(defaultTour.id);
    const rawOverride =
      ov?.dataJson && typeof ov.dataJson === 'object' ? (ov.dataJson as Partial<Tour>) : null;
    // Ignore legacy pre-update override for turkiye-by-rail ("Discover Turkiye By Rail")
    const isStaleRailOverride =
      defaultTour.id === 'tour-turkiye-by-rail' &&
      rawOverride?.title === 'Discover Turkiye By Rail';
    // The Japan tour's first admin draft: replaced by the full tour in toursData.ts.
    // Anything staff save after that carries the new slug and applies as usual.
    const isJapanDraft =
      defaultTour.id === 'tour-b0deaacc' && rawOverride?.slug === 'new-tour-b0deaacc';
    const dataOverride = isStaleRailOverride || isJapanDraft ? null : rawOverride;
    if (!dataOverride) {
      merged.push({
        ...defaultTour,
        departuresList: filterUpcomingDepartures(defaultTour.departuresList),
      });
    } else {
      const baseDeps =
        Array.isArray(dataOverride.departuresList) && dataOverride.departuresList.length > 0
          ? dataOverride.departuresList
          : followBasePrice(defaultTour.departuresList || [], defaultTour.price_cents, dataOverride.price_cents ?? defaultTour.price_cents);
      merged.push(applyDepartureOverridesToTour({ ...defaultTour, ...dataOverride }, baseDeps));
    }
  });

  // Group operations-managed DB departures by tourId
  const opsDepsByTour = new Map<string, CatalogueDeparture[]>();
  dbDepartures.forEach((d) => {
    if (!d.tourId || !d.startDate) return;
    const list = opsDepsByTour.get(d.tourId) || [];
    list.push(d);
    opsDepsByTour.set(d.tourId, list);
  });

  // Apply Operations DB departures + DB seat overrides; staff-saved images can
  // also point at the dead WordPress host, so screen them here too.
  return merged.map((t) => withDeparturesAndSeats(withAvailableImages(t)));

  function withDeparturesAndSeats(t: Tour): Tour {
    let depList = filterUpcomingDepartures(t.departuresList);

    // Merge any Operations Panel departure overrides/additions for this tour
    const opsDeps = opsDepsByTour.get(t.id);
    if (opsDeps && opsDeps.length > 0) {
      const byIdOrDate = new Map<string, TourDeparture>();
      depList.forEach((dep) => byIdOrDate.set(dep.id, dep));
      opsDeps.forEach((od) => {
        const existing =
          byIdOrDate.get(od.id) ||
          Array.from(byIdOrDate.values()).find((d) => d.start_date === od.startDate);
        const priceCents =
          typeof od.priceCents === 'number' && od.priceCents > 0
            ? od.priceCents
            : existing?.price_cents || t.price_cents;
        const mergedDep: TourDeparture = {
          id: existing?.id || od.id,
          tour_id: t.id,
          start_date: od.startDate,
          end_date: od.endDate || existing?.end_date || od.startDate,
          price_cents: priceCents,
          deposit_cents:
            typeof od.depositCents === 'number' && od.depositCents > 0
              ? od.depositCents
              : Math.round(priceCents * 0.1),
          capacity: od.capacity || existing?.capacity || t.max_pax || 12,
          seats_booked:
            typeof od.bookedSeats === 'number' ? od.bookedSeats : existing?.seats_booked || 0,
          status: od.status || existing?.status || 'guaranteed',
          season_label: existing?.season_label,
        };
        byIdOrDate.set(mergedDep.id, mergedDep);
      });
      depList = filterUpcomingDepartures(
        Array.from(byIdOrDate.values()).sort((a, b) => a.start_date.localeCompare(b.start_date))
      );
    }

    const seatMap = overrideById.get(t.id)?.seatOverridesJson as Record<string, number> | null | undefined;
    if (!seatMap || typeof seatMap !== 'object' || depList.length === 0) {
      return { ...t, departuresList: depList };
    }
    return {
      ...t,
      departuresList: depList.map((dep) => {
        const booked = seatMap[dep.id];
        if (typeof booked !== 'number') return dep;
        const clamped = Math.min(dep.capacity, Math.max(0, booked));
        const remaining = Math.max(0, dep.capacity - clamped);
        return {
          ...dep,
          seats_booked: clamped,
          status: remaining <= 0 ? 'sold_out' : remaining <= 3 ? 'filling_fast' : 'guaranteed',
        };
      }),
    };
  }
}
