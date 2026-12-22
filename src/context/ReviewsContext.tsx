import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import { Review, INITIAL_REVIEWS } from '../data/reviewsData';

import { apiFetchJson } from '../utils/apiClient';
import { loadSiteData, sendReview, type AdminSiteData, type ReviewChange, type SaveResult } from '../utils/siteData';

interface RatingStats {
  averageRating: number;
  totalReviews: number;
  distribution: Record<number, number>;
  categoryAverages: {
    guide: number;
    itinerary: number;
    value: number;
    accommodation: number;
  };
  percentRecommended: number;
}

interface ReviewsContextType {
  reviews: Review[];
  getReviewsForTour: (slug: string, tourTitle?: string) => Review[];
  getTourRatingStats: (slug: string, tourTitle?: string) => RatingStats;
  /** Sends a review to the team; it shows once they publish it. */
  submitReview: (review: Omit<Review, 'id' | 'createdAt' | 'helpfulCount' | 'isVerified'>) => Promise<SaveResult>;
  voteHelpful: (reviewId: string) => void;
  hasVotedHelpful: (reviewId: string) => boolean;
  /** Shows the state an admin has just loaded or changed. */
  showAdminReviews: (records: AdminSiteData['reviews']) => void;
}

const VOTED_KEY = 'agt_reviews_voted_helpful';

/** The reviews that come with the site and those the team published. */
function withChanges(changes: ReviewChange[]): Review[] {
  const own = new Map(changes.flatMap((c) => (c.builtIn ? [[c.id, c] as const] : [])));
  return [
    ...changes.flatMap((c) => (c.builtIn ? [] : [c])),
    ...INITIAL_REVIEWS.flatMap((r) => {
      const change = own.get(r.id);
      if (!change) return [r];
      if (change.hidden) return [];
      const hostReply = change.hostReply === false ? undefined : change.hostReply || r.hostReply;
      return [{ ...r, hostReply }];
    }),
  ].map((r) => ({ ...r, hostReply: r.hostReply || undefined }));
}

const ReviewsContext = createContext<ReviewsContextType | undefined>(undefined);

export const ReviewsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [reviews, setReviews] = useState<Review[]>(INITIAL_REVIEWS);

  const [votedIds, setVotedIds] = useState<Set<string>>(() => {
    try {
      const saved = localStorage.getItem(VOTED_KEY);
      if (saved) {
        return new Set(JSON.parse(saved));
      }
    } catch {}
    return new Set<string>();
  });

  // The reviews the team published, answered or hid since the site was published.
  useEffect(() => {
    let active = true;
    void loadSiteData().then((data) => {
      if (active && data?.reviews?.length) setReviews(withChanges(data.reviews));
    });
    return () => {
      active = false;
    };
  }, []);

  // Persist voted helpful to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(VOTED_KEY, JSON.stringify(Array.from(votedIds)));
    } catch {}
  }, [votedIds]);

  const getReviewsForTour = useCallback(
    (slug: string, _tourTitle?: string): Review[] => reviews.filter((r) => r.tourSlug === slug),
    [reviews]
  );

  const getTourRatingStats = useCallback(
    (slug: string, tourTitle?: string): RatingStats => {
      const tourReviews = getReviewsForTour(slug, tourTitle);

      if (tourReviews.length === 0) {
        // No reviews: no score. Callers hide the rating when totalReviews is 0.
        return {
          averageRating: 0,
          totalReviews: 0,
          distribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
          categoryAverages: { guide: 0, itinerary: 0, value: 0, accommodation: 0 },
          percentRecommended: 0,
        };
      }

      const total = tourReviews.length;
      const sum = tourReviews.reduce((acc, r) => acc + r.rating, 0);
      const avg = Math.round((sum / total) * 10) / 10;

      const distribution: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
      let guideSum = 0;
      let itinSum = 0;
      let valSum = 0;
      let accomSum = 0;
      let recCount = 0;

      tourReviews.forEach((r) => {
        const rounded = Math.min(5, Math.max(1, Math.round(r.rating)));
        distribution[rounded] = (distribution[rounded] || 0) + 1;

        if (r.categoryRatings) {
          guideSum += r.categoryRatings.guide || r.rating;
          itinSum += r.categoryRatings.itinerary || r.rating;
          valSum += r.categoryRatings.value || r.rating;
          accomSum += r.categoryRatings.accommodation || r.rating;
        } else {
          guideSum += r.rating;
          itinSum += r.rating;
          valSum += r.rating;
          accomSum += r.rating;
        }

        if (r.recommended) recCount++;
      });

      return {
        averageRating: avg,
        totalReviews: total,
        distribution,
        categoryAverages: {
          guide: Math.round((guideSum / total) * 10) / 10,
          itinerary: Math.round((itinSum / total) * 10) / 10,
          value: Math.round((valSum / total) * 10) / 10,
          accommodation: Math.round((accomSum / total) * 10) / 10,
        },
        percentRecommended: Math.round((recCount / total) * 100),
      };
    },
    [getReviewsForTour]
  );

  const submitReview = useCallback((review: object) => sendReview(review), []);

  const voteHelpful = useCallback(
    (reviewId: string) => {
      const undo = votedIds.has(reviewId);
      setVotedIds((prev) => {
        const next = new Set(prev);
        if (undo) next.delete(reviewId);
        else next.add(reviewId);
        return next;
      });
      setReviews((list) =>
        list.map((r) => (r.id === reviewId ? { ...r, helpfulCount: Math.max(0, r.helpfulCount + (undo ? -1 : 1)) } : r))
      );
      void apiFetchJson('/api/db/helpful', { method: 'POST', body: { id: reviewId, undo } }).catch(() => {});
    },
    [votedIds]
  );

  const hasVotedHelpful = useCallback(
    (reviewId: string) => {
      return votedIds.has(reviewId);
    },
    [votedIds]
  );

  const showAdminReviews = useCallback((records: AdminSiteData['reviews']) => {
    setReviews(
      withChanges(
        records.flatMap((r): ReviewChange[] => {
          if (r.builtIn) return [{ id: r.id, builtIn: true, hidden: r.status === 'hidden', hostReply: r.hostReply }];
          return r.status === 'published' ? [r as Review] : [];
        })
      )
    );
  }, []);

  const value = useMemo(
    () => ({
      reviews,
      getReviewsForTour,
      getTourRatingStats,
      submitReview,
      voteHelpful,
      hasVotedHelpful,
      showAdminReviews,
    }),
    [
      reviews,
      getReviewsForTour,
      getTourRatingStats,
      submitReview,
      voteHelpful,
      hasVotedHelpful,
      showAdminReviews,
    ]
  );

  return <ReviewsContext.Provider value={value}>{children}</ReviewsContext.Provider>;
};

export const useReviews = (): ReviewsContextType => {
  const context = useContext(ReviewsContext);
  if (!context) {
    throw new Error('useReviews must be used within a ReviewsProvider');
  }
  return context;
};
