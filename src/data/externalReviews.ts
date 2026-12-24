/**
 * Reviews travelers left on our Google, Trustpilot and TourRadar profiles,
 * copied word for word (collected 24 December 2026). Only add a review that
 * can be read at its `url`, and keep the traveler's own wording and spelling.
 *
 * They are shown with their source and stay out of the site's own rating and
 * out of the structured data: Google does not accept ratings that come from
 * other review sites.
 */
import reviews from './externalReviews.json';

export type ReviewSource = 'google' | 'trustpilot' | 'tourradar';

export interface ExternalReview {
  id: string;
  source: ReviewSource;
  /** Public name on the review site. */
  author: string;
  rating: number;
  /** Day the review was written (YYYY-MM-DD). */
  date: string;
  /** Month of the trip, when the site shows it. */
  traveled?: string;
  title?: string;
  text: string;
  /** Original language, when `text` is the review site's English translation. */
  translatedFrom?: string;
  /** Our public answer on the review site. */
  reply?: string;
  /** The tour the review was written for, or clearly describes. */
  tourSlug?: string;
  /** Destination pages the review belongs on when it names a country but no tour. */
  countryIds?: string[];
  url: string;
}

export const REVIEW_SOURCE_NAMES: Record<ReviewSource, string> = {
  google: 'Google',
  trustpilot: 'Trustpilot',
  tourradar: 'TourRadar',
};

/** Newest first. */
export const EXTERNAL_REVIEWS = (reviews as ExternalReview[]).slice().sort((a, b) => b.date.localeCompare(a.date));

/** Three reviews that each name a different country, for the home page. */
const HOME_REVIEW_IDS = ['trustpilot-69b26085f536034a69bc6cbc', 'google-arda-mentese', 'google-katie-pngt'];

export const HOME_REVIEWS = EXTERNAL_REVIEWS.filter((r) => HOME_REVIEW_IDS.includes(r.id));

export function externalReviewsForTour(slug: string): ExternalReview[] {
  return EXTERNAL_REVIEWS.filter((r) => r.tourSlug === slug);
}

export function externalReviewsForCountry(countryId: string): ExternalReview[] {
  return EXTERNAL_REVIEWS.filter((r) => r.countryIds?.includes(countryId));
}

export function reviewMonth(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}
