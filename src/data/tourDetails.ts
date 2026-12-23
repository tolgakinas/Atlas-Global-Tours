import { TOURS_DATA } from './toursData';
import { addTourPhotoGalleries } from '../utils/availableTourImages';
import { addImageAlts } from '../utils/imageAlt';

/**
 * Loads the tour details that the website's main download leaves out: the
 * day-by-day plan, long description, gallery, and what is included or not.
 *
 * Every page that shows or edits them must wait for this. App.tsx does so for
 * the tour, booking, account, advisor, operations, admin and compare pages.
 */
let pending: Promise<void> | null = null;
let version = 0;
const listeners = new Set<() => void>();

export function loadTourDetails(): Promise<void> {
  pending ??= import('./tourDetailsData')
    .then(({ default: data }) => {
      if (!data) return;
      for (const tour of TOURS_DATA) Object.assign(tour, data.tours[tour.id]);
      addTourPhotoGalleries(data.photos, data.envatoPhotos);
      addImageAlts(data.alts);
      version += 1;
      listeners.forEach((notify) => notify());
    })
    .catch((error) => {
      pending = null; // allow a retry after a failed download
      throw error;
    });
  return pending;
}

/** For useSyncExternalStore: the number changes when the details arrive. */
export const tourDetailsVersion = (): number => version;
export function onTourDetails(notify: () => void): () => void {
  listeners.add(notify);
  return () => listeners.delete(notify);
}
