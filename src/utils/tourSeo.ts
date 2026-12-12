import { useEffect } from 'react';
import { Tour } from '../data/toursData';
import { SITE_NAME, absoluteUrl } from '../seo/siteConfig';
import { tourDescription, tourImage } from '../seo/routeMeta';

/**
 * Share-card data for a tour (used by the share modal). Page <head> tags are
 * handled centrally by src/seo (client) and server/seo.ts (initial HTML).
 */
export interface TourSeoData {
  title: string;
  description: string;
  imageUrl: string;
  pageUrl: string;
  siteName: string;
  priceFormatted?: string;
  currency?: string;
  ratingValue?: number;
  reviewCount?: number;
}

export function getTourSeoData(
  tour: Tour,
  ratingStats?: { averageRating: number; totalReviews: number }
): TourSeoData {
  const hasReviews = !!ratingStats && ratingStats.totalReviews > 0;
  return {
    title: `${tour.title} | ${SITE_NAME}`,
    description: tourDescription(tour),
    imageUrl: tourImage(tour),
    pageUrl: absoluteUrl(`/tours/${tour.slug}`),
    siteName: SITE_NAME,
    priceFormatted: (tour.price_cents / 100).toFixed(0),
    currency: tour.currency || 'USD',
    ratingValue: hasReviews ? ratingStats!.averageRating : undefined,
    reviewCount: hasReviews ? ratingStats!.totalReviews : undefined,
  };
}

export interface SchemaFaqItem {
  question: string;
  answer: string;
}

const FAQ_SCRIPT_ID = 'tour-faq-jsonld';

/**
 * Adds FAQPage structured data for a tour page's FAQ section. Uses its own
 * script id so the route-level meta (which replaces `data-seo-jsonld`
 * scripts) leaves it alone; removed when the tour page unmounts.
 */
export function useTourFaqSchema(items: SchemaFaqItem[]) {
  useEffect(() => {
    if (typeof document === 'undefined' || items.length === 0) return;
    let script = document.getElementById(FAQ_SCRIPT_ID) as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement('script');
      script.id = FAQ_SCRIPT_ID;
      script.type = 'application/ld+json';
      document.head.appendChild(script);
    }
    script.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: items.map((item) => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: { '@type': 'Answer', text: item.answer },
      })),
    });
    return () => {
      document.getElementById(FAQ_SCRIPT_ID)?.remove();
    };
  }, [items]);
}
