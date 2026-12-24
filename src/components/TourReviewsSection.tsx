import React, { useState, useMemo } from 'react';
import {
  ThumbsUp,
  MessageSquare,
  ShieldCheck,
  MapPin,
  Calendar,
  Search,
  ChevronDown,
  Building2,
  PenLine,
  X,
} from 'lucide-react';
import { StarRating } from './StarRating';
import { WriteReviewModal } from './WriteReviewModal';
import { ExternalReviews } from './ExternalReviews';
import { useReviews } from '../context/ReviewsContext';
import { externalReviewsForTour } from '../data/externalReviews';
import { TravelerType } from '../data/reviewsData';

interface TourReviewsSectionProps {
  tourSlug: string;
  tourTitle: string;
  tourHeroImage?: string;
}

export const TourReviewsSection: React.FC<TourReviewsSectionProps> = ({
  tourSlug,
  tourTitle,
  tourHeroImage,
}) => {
  const { getReviewsForTour, getTourRatingStats, voteHelpful, hasVotedHelpful } = useReviews();

  const [writeModalOpen, setWriteModalOpen] = useState(false);
  const [starFilter, setStarFilter] = useState<number | 'all'>('all');
  const [typeFilter, setTypeFilter] = useState<TravelerType | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'recent' | 'highest' | 'lowest' | 'helpful'>('recent');
  const [visibleCount, setVisibleCount] = useState(6);

  const stats = useMemo(() => {
    return getTourRatingStats(tourSlug, tourTitle);
  }, [getTourRatingStats, tourSlug, tourTitle]);

  const allReviews = useMemo(() => {
    return getReviewsForTour(tourSlug, tourTitle);
  }, [getReviewsForTour, tourSlug, tourTitle]);

  const filteredReviews = useMemo(() => {
    let list = [...allReviews];

    if (starFilter !== 'all') {
      list = list.filter((r) => Math.round(r.rating) === starFilter);
    }

    if (typeFilter !== 'all') {
      list = list.filter((r) => r.travelerType === typeFilter);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (r) =>
          r.title.toLowerCase().includes(q) ||
          r.comment.toLowerCase().includes(q) ||
          r.authorName.toLowerCase().includes(q) ||
          r.authorLocation.toLowerCase().includes(q)
      );
    }

    list.sort((a, b) => {
      if (sortBy === 'recent') {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      if (sortBy === 'highest') {
        return b.rating - a.rating;
      }
      if (sortBy === 'lowest') {
        return a.rating - b.rating;
      }
      if (sortBy === 'helpful') {
        return (b.helpfulCount || 0) - (a.helpfulCount || 0);
      }
      return 0;
    });

    return list;
  }, [allReviews, starFilter, typeFilter, searchQuery, sortBy]);

  const externalReviews = useMemo(() => externalReviewsForTour(tourSlug), [tourSlug]);

  const displayedReviews = filteredReviews.slice(0, visibleCount);
  const hasActiveFilters = starFilter !== 'all' || typeFilter !== 'all' || searchQuery.trim().length > 0;

  const categoryItems = [
    { key: 'guide', label: 'Guide', score: stats.categoryAverages.guide },
    { key: 'itinerary', label: 'Itinerary', score: stats.categoryAverages.itinerary },
    { key: 'value', label: 'Value', score: stats.categoryAverages.value },
    { key: 'accommodation', label: 'Comfort', score: stats.categoryAverages.accommodation },
  ];

  const resetAllFilters = () => {
    setStarFilter('all');
    setTypeFilter('all');
    setSearchQuery('');
  };

  return (
    <section id="reviews-section" className="mt-14 scroll-mt-24">
      {/* Header: title and one quiet action */}
      <div className="flex items-end justify-between gap-4 border-b border-border pb-4">
        <h2 className="font-display text-2xl font-bold text-ink sm:text-3xl">Traveler reviews</h2>
        <button
          type="button"
          onClick={() => setWriteModalOpen(true)}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs font-semibold text-ink transition-colors hover:border-primary/50 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
        >
          <PenLine className="size-3.5 shrink-0" aria-hidden="true" />
          <span>Write a review</span>
        </button>
      </div>

      {/* Summary and toolbar only once the tour has reviews */}
      {stats.totalReviews > 0 && (
        <>
          {/* Summary: overall score, star breakdown (rows filter), category scores */}
          <div className="grid gap-6 border-b border-border py-6 sm:grid-cols-[auto_1fr] sm:gap-10">
            <div className="flex flex-col items-start">
              <div className="flex items-baseline gap-1">
                <span className="font-display text-4xl font-bold leading-none text-ink tabular-nums">
                  {stats.averageRating.toFixed(1)}
                </span>
                <span className="text-sm text-muted-foreground">/ 5</span>
              </div>
              <div className="mt-2">
                <StarRating rating={stats.averageRating} size="sm" />
              </div>
              <p className="mt-2 text-xs text-muted-foreground tabular-nums">
                {stats.totalReviews} {stats.totalReviews === 1 ? 'review' : 'reviews'} ·{' '}
                {stats.percentRecommended}% recommend
              </p>
            </div>

            <div className="space-y-0.5" role="group" aria-label="Filter by rating">
              {[5, 4, 3, 2, 1].map((stars) => {
                const count = stats.distribution[stars] || 0;
                const percent = stats.totalReviews > 0 ? Math.round((count / stats.totalReviews) * 100) : 0;
                const isActiveFilter = starFilter === stars;
                return (
                  <button
                    key={stars}
                    type="button"
                    aria-pressed={isActiveFilter}
                    aria-label={`${stars} stars: ${count} ${count === 1 ? 'review' : 'reviews'}`}
                    onClick={() => setStarFilter(isActiveFilter ? 'all' : stars)}
                    className={`flex w-full items-center gap-3 rounded-md px-1.5 py-1 text-left text-xs transition-colors cursor-pointer ${
                      isActiveFilter ? 'bg-secondary text-primary' : 'text-muted-foreground hover:bg-paper'
                    }`}
                  >
                    <span className="w-3 shrink-0 font-medium tabular-nums">{stars}</span>
                    <span className="h-1 flex-1 overflow-hidden rounded-full bg-muted">
                      <span
                        className="block h-full rounded-full bg-sand transition-all duration-300"
                        style={{ width: `${percent}%` }}
                      />
                    </span>
                    <span className="w-4 shrink-0 text-right tabular-nums">{count}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <dl className="grid grid-cols-2 gap-x-6 gap-y-2 border-b border-border py-4 text-xs sm:grid-cols-4">
            {categoryItems.map(({ key, label, score }) => (
              <div key={key} className="flex items-baseline justify-between gap-2 sm:justify-start">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="font-semibold text-ink tabular-nums">{score.toFixed(1)}</dd>
              </div>
            ))}
          </dl>

          {/* Toolbar: search, sort, traveler type */}
          <div className="mb-6 space-y-3 py-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  aria-label="Search reviews"
                  placeholder="Search reviews"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full rounded-lg border border-border bg-transparent py-2 pl-8 pr-8 text-xs text-ink placeholder:text-muted-foreground/70 focus:border-primary focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-ink cursor-pointer"
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </div>
              <select
                id="reviews-sort-select"
                aria-label="Sort reviews"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'recent' | 'highest' | 'lowest' | 'helpful')}
                className="rounded-lg border border-border bg-transparent px-3 py-2 text-xs text-ink focus:border-primary focus:outline-none cursor-pointer"
              >
                <option value="recent">Most recent</option>
                <option value="highest">Highest rating</option>
                <option value="lowest">Lowest rating</option>
                <option value="helpful">Most helpful</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs" role="group" aria-label="Filter by traveler type">
              {(['all', 'Couple', 'Solo', 'Family', 'Friends'] as Array<TravelerType | 'all'>).map((t) => {
                const active = typeFilter === t;
                return (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTypeFilter(t)}
                    className={`border-b-2 pb-0.5 transition-colors cursor-pointer ${
                      active
                        ? 'border-primary font-semibold text-ink'
                        : 'border-transparent text-muted-foreground hover:text-ink'
                    }`}
                  >
                    {t === 'all' ? 'All travelers' : t}
                  </button>
                );
              })}

              {starFilter !== 'all' && (
                <span className="text-muted-foreground">
                  · {starFilter}-star reviews
                </span>
              )}

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="ml-auto font-semibold text-primary hover:underline cursor-pointer"
                >
                  Clear filters
                </button>
              )}
            </div>
          </div>
        </>
      )}

      {/* Reviews List */}
      {displayedReviews.length > 0 ? (
        <div className="space-y-4">
          {displayedReviews.map((review) => {
            const hasVoted = hasVotedHelpful(review.id);
            const authorInitials = review.authorName
              .split(' ')
              .map((n) => n[0])
              .join('')
              .slice(0, 2)
              .toUpperCase();

            return (
              <article
                key={review.id}
                className="rounded-xl border border-border bg-card p-5 sm:p-6 shadow-[0_1px_2px_rgba(11,37,69,0.03)] transition-colors hover:border-primary/30"
              >
                {/* Review Header */}
                <div className="flex flex-col justify-between gap-4 border-b border-border/70 pb-4 sm:flex-row sm:items-start">
                  <div className="flex items-start gap-3">
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary font-bold text-xs uppercase text-primary">
                      {authorInitials}
                    </div>

                    <div>
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        <span className="text-sm font-bold text-ink">
                          {review.authorName}
                        </span>
                        {review.isVerified && (
                          <span className="inline-flex items-center gap-1 text-[0.7rem] font-semibold text-success">
                            <ShieldCheck className="size-3.5 shrink-0" aria-hidden="true" />
                            <span>Verified Traveler</span>
                          </span>
                        )}
                        <span className="text-[0.7rem] font-medium text-muted-foreground">
                          · {review.travelerType}
                        </span>
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-x-3.5 gap-y-1 text-xs text-muted-foreground">
                        {review.authorLocation && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="size-3 shrink-0 text-primary/70" aria-hidden="true" />
                            <span>{review.authorLocation}</span>
                          </span>
                        )}
                        {review.travelMonth && (
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="size-3 shrink-0 text-primary/70" aria-hidden="true" />
                            <span>Traveled {review.travelMonth}</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Rating & Date */}
                  <div className="flex items-center justify-between gap-2 sm:flex-col sm:items-end sm:gap-1">
                    <StarRating rating={review.rating} size="sm" showValue />
                    <span className="text-[0.7rem] text-muted-foreground tabular-nums">
                      {new Date(review.createdAt).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </span>
                  </div>
                </div>

                {/* Review Content */}
                <div className="py-4 space-y-2">
                  <h4 className="font-display text-base font-bold leading-snug text-ink">
                    {review.title}
                  </h4>
                  <p className="text-sm leading-relaxed text-foreground/85 whitespace-pre-line">
                    {review.comment}
                  </p>
                </div>

                {/* Clean Inline Category Sub-Ratings */}
                {review.categoryRatings && (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-border/50 pt-3 pb-1 text-xs text-muted-foreground tabular-nums">
                    <span>
                      Guide <strong className="font-semibold text-ink">{review.categoryRatings.guide}/5</strong>
                    </span>
                    <span>
                      Itinerary <strong className="font-semibold text-ink">{review.categoryRatings.itinerary}/5</strong>
                    </span>
                    <span>
                      Value <strong className="font-semibold text-ink">{review.categoryRatings.value}/5</strong>
                    </span>
                    <span>
                      Comfort <strong className="font-semibold text-ink">{review.categoryRatings.accommodation}/5</strong>
                    </span>
                  </div>
                )}

                {/* Operator Response */}
                {review.hostReply && (
                  <div className="mt-3.5 rounded-r-lg border-l-2 border-primary bg-paper/80 px-4 py-3 text-xs space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 font-semibold text-primary">
                      <div className="flex items-center gap-1.5">
                        <Building2 className="size-3.5 shrink-0" aria-hidden="true" />
                        <span>Response from Atlas Global Tours ({review.hostReply.author})</span>
                      </div>
                      <span className="text-[0.7rem] font-normal text-muted-foreground tabular-nums">
                        {new Date(review.hostReply.date).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </span>
                    </div>
                    <p className="leading-relaxed text-foreground/85 italic">
                      &ldquo;{review.hostReply.comment}&rdquo;
                    </p>
                  </div>
                )}

                {/* Review Footer / Helpful Vote */}
                <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-3 text-xs">
                  <span className="text-[0.72rem] text-muted-foreground">
                    Was this review helpful?
                  </span>

                  <button
                    type="button"
                    aria-pressed={hasVoted}
                    onClick={() => voteHelpful(review.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                      hasVoted
                        ? 'border border-primary/30 bg-secondary text-primary'
                        : 'text-muted-foreground hover:bg-paper hover:text-ink'
                    }`}
                  >
                    <ThumbsUp className={`size-3.5 ${hasVoted ? 'fill-primary' : ''}`} aria-hidden="true" />
                    <span>Helpful ({review.helpfulCount || 0})</span>
                  </button>
                </div>
              </article>
            );
          })}

          {/* Show More Button */}
          {visibleCount < filteredReviews.length && (
            <div className="pt-4 text-center">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + 6)}
                className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-5 py-2.5 text-xs font-bold text-ink transition-colors hover:border-primary/40 hover:bg-paper cursor-pointer"
              >
                <span>Load More Reviews ({filteredReviews.length - visibleCount} remaining)</span>
                <ChevronDown className="size-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      ) : externalReviews.length > 0 && !hasActiveFilters ? null : (
        <div className="space-y-3 rounded-2xl border border-dashed border-border bg-paper/50 p-10 text-center">
          <MessageSquare className="mx-auto size-9 text-muted-foreground/50" aria-hidden="true" />
          <h3 className="font-display text-lg font-bold text-ink">
            {hasActiveFilters ? 'No matching reviews found' : 'No reviews yet'}
          </h3>
          <p className="mx-auto max-w-sm text-xs text-muted-foreground">
            {hasActiveFilters
              ? 'Try clearing your filter criteria to see all traveler reviews.'
              : 'Be the first traveler to share your experience on this tour.'}
          </p>
          <div className="pt-2">
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={resetAllFilters}
                className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-xs font-bold text-ink hover:bg-paper cursor-pointer"
              >
                Reset Filters
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setWriteModalOpen(true)}
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-xs font-bold text-primary-foreground shadow-xs hover:bg-ink cursor-pointer"
              >
                <PenLine className="size-3.5" aria-hidden="true" />
                <span>Write the First Review</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Reviews of this tour on Google, Trustpilot and TourRadar */}
      {externalReviews.length > 0 && (
        <div className={allReviews.length > 0 ? 'mt-10' : 'mt-6'}>
          <p className="mb-4 text-sm text-muted-foreground">
            What travelers wrote about this trip on other review sites:
          </p>
          <ExternalReviews reviews={externalReviews} showReplies />
        </div>
      )}

      {/* Review Modal Dialog */}
      <WriteReviewModal
        isOpen={writeModalOpen}
        onClose={() => setWriteModalOpen(false)}
        tourSlug={tourSlug}
        tourTitle={tourTitle}
        tourImage={tourHeroImage}
      />
    </section>
  );
};
