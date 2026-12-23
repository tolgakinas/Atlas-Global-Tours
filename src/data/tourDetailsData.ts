import type { Tour } from './toursData';

/** The parts of a tour that only its own pages show. */
export type TourDetails = Pick<Tour, 'description' | 'gallery' | 'includes' | 'excludes' | 'daysList'>;

export interface TourDetailsData {
  /** By tour id. */
  tours: Record<string, TourDetails>;
  /** Gallery photos by tour slug: Bókun and stock photos, and Envato photos. */
  photos: Record<string, string[]>;
  envatoPhotos: Record<string, string[]>;
  /** Alt text of the gallery photos, by photo URL. */
  alts: Record<string, string>;
}

/**
 * In the website build this module holds the details taken out of the main
 * download (clientDataPlugin in vite.config.ts, server/clientData.ts). It is null in
 * development and in Node, where toursData.ts has everything already.
 */
const data: TourDetailsData | null = null;
export default data as TourDetailsData | null;
