/**
 * The live tour catalogue on the server: TOURS_DATA merged with the database
 * overrides exactly as the website merges them (src/utils/tourCatalogue.ts).
 *
 * Cached briefly so agent traffic does not hit the database on every call.
 * Falls back to TOURS_DATA when no database is configured, and to the last
 * good catalogue (or TOURS_DATA) when a load fails.
 */
import { TOURS_DATA } from '../src/data/toursData.ts';
import type { Tour } from '../src/data/toursData.ts';
import { isSqlConfigured } from '../src/db/index.ts';
import { listDeparturesDb, listTourOverridesDb } from '../src/db/repository.ts';
import { mergeTourCatalogue } from '../src/utils/tourCatalogue.ts';

const CACHE_MS = 60_000;

let cached: { tours: Tour[]; expiresAt: number } | null = null;
let inFlight: Promise<Tour[]> | null = null;

async function load(): Promise<Tour[]> {
  if (!isSqlConfigured()) return TOURS_DATA;
  const [overrides, departures] = await Promise.all([listTourOverridesDb(), listDeparturesDb()]);
  return mergeTourCatalogue(TOURS_DATA, overrides ?? [], departures ?? []);
}

export async function getLiveTours(): Promise<Tour[]> {
  if (cached && cached.expiresAt > Date.now()) return cached.tours;
  if (!inFlight) {
    inFlight = load()
      .then((tours) => {
        cached = { tours, expiresAt: Date.now() + CACHE_MS };
        return tours;
      })
      .catch((err) => {
        console.warn(
          '[Tours] Could not load database overrides, serving the last known catalogue:',
          err instanceof Error ? err.message : err
        );
        const fallback = cached?.tours ?? TOURS_DATA;
        // Retry after a short pause instead of on every request.
        cached = { tours: fallback, expiresAt: Date.now() + 10_000 };
        return fallback;
      })
      .finally(() => {
        inFlight = null;
      });
  }
  return inFlight;
}
