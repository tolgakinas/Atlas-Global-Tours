import React, { useState, useMemo } from 'react';
import {
  Star,
  ThumbsUp,
  MessageSquare,
  ShieldCheck,
  CheckCircle2,
  MapPin,
  Calendar,
  ArrowUpDown,
  Search,
  ChevronDown,
  Building2,
  Compass,
  DollarSign,
  BedDouble,
  PenLine,
  X,
} from 'lucide-react';
import { StarRating } from './StarRating';
import { WriteReviewModal } from './WriteReviewModal';
import { useReviews } from '../context/ReviewsContext';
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

  const displayedReviews = filteredReviews.slice(0, visibleCount);
  const hasActiveFilters = starFilter !== 'all' || typeFilter !== 'all' || searchQuery.trim().length > 0;

  const categoryItems = [
    {
      key: 'guide',
      label: 'Licensed Guide & Knowledge',
      score: stats.categoryAverages.guide,
      Icon: Compass,
    },
    {
      key: 'itinerary',
      label: 'Itinerary & Pacing',
      score: stats.categoryAverages.itinerary,
      Icon: Calendar,
    },
    {
      key: 'value',
      label: 'Value for Money',
      score: stats.categoryAverages.value,
      Icon: DollarSign,
    },
    {
      key: 'accommodation',
      label: 'Accommodation & Comfort',
      score: stats.categoryAverages.accommodation,
      Icon: BedDouble,
    },
  ];

  const resetAllFilters = () => {
    setStarFilter('all');
    setTypeFilter('all');
    setSearchQuery('');
  };

  return (
    <section id="reviews-section" className="mt-14 scroll-mt-24">
      {/* Editorial Section Header */}
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-[0.7rem] font-bold uppercase tracking-[0.16em] text-primary">
            Guest Feedback
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold text-ink sm:text-3xl">
            Traveler Reviews &amp; Ratings
          </h2>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Authentic experiences shared by guests who traveled on this journey with Atlas Global Tours.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setWriteModalOpen(true)}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-xs font-bold tracking-wide text-primary-foreground shadow-xs transition-colors duration-150 hover:bg-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 cursor-pointer"
        >
          <PenLine className="size-3.5 shrink-0" aria-hidden="true" />
          <span>Write a Review</span>
        </button>
      </div>

      {/* Unified Two-Tier Rating Summary Card (Zero Nested Boxes) */}
      <div className="mb-8 overflow-hidden rounded-2xl border border-border bg-card shadow-[0_1px_2px_rgba(11,37,69,0.04)]">
        {/* Top Tier: Overall Score + Interactive Star Breakdown */}
        <div className="grid grid-cols-1 divide-y divide-border/80 md:grid-cols-12 md:divide-x md:divide-y-0">
          {/* Overall Score Summary */}
          <div className="flex flex-col items-center justify-center px-6 py-7 text-center md:col-span-5 md:items-start md:text-left">
            <div className="flex items-baseline gap-1.5">
              <span className="font-display text-5xl font-bold leading-none text-ink tabular-nums">
                {stats.averageRating.toFixed(1)}
              </span>
              <span className="text-base font-medium text-muted-foreground tabular-nums">
                / 5
              </span>
            </div>

            <div className="mt-3">
              <StarRating rating={stats.averageRating} size="md" />
            </div>

            <p className="mt-2 text-xs font-medium text-muted-foreground tabular-nums">
              Based on <span className="font-semibold text-ink">{stats.totalReviews}</span> verified{' '}
              {stats.totalReviews === 1 ? 'review' : 'reviews'}
            </p>

            <div className="mt-4 flex items-center gap-2 border-t border-border/70 pt-3.5 text-xs text-muted-foreground">
              <CheckCircle2 className="size-4 shrink-0 text-success" aria-hidden="true" />
              <span>
                <strong className="font-semibold text-ink tabular-nums">
                  {stats.percentRecommended}%
                </strong>{' '}
                of travelers recommend this tour
              </span>
            </div>
          </div>

          {/* Interactive Rating Breakdown */}
          <div className="flex flex-col justify-center px-6 py-6 md:col-span-7">
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="text-[0.6875rem] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                Rating Breakdown
              </span>
              {starFilter !== 'all' ? (
                <button
                  type="button"
                  onClick={() => setStarFilter('all')}
                  className="text-[0.7rem] font-semibold text-primary hover:underline cursor-pointer"
                >
                  Showing {starFilter}-star · Clear
                </button>
              ) : (
                <span className="text-[0.7rem] text-muted-foreground">
                  Select a row to filter
                </span>
              )}
            </div>

            <div className="space-y-1.5">
              {[5, 4, 3, 2, 1].map((stars) => {
                const count = stats.distribution[stars] || 0;
                const percent = stats.totalReviews > 0 ? Math.round((count / stats.totalReviews) * 100) : 0;
                const isActiveFilter = starFilter === stars;

                return (
                  <button
                    key={stars}
                    type="button"
                    aria-pressed={isActiveFilter}
                    onClick={() => setStarFilter(isActiveFilter ? 'all' : stars)}
                    className={`group flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                      isActiveFilter
                        ? 'bg-secondary font-semibold text-primary'
                        : 'hover:bg-paper'
                    }`}
                  >
                    <span className="inline-flex w-9 shrink-0 items-center gap-1 font-semibold text-ink tabular-nums">
                      <span>{stars}</span>
                      <Star className="size-3.5 shrink-0 fill-sand text-sand" aria-hidden="true" />
                    </span>

                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-sand transition-all duration-300"
                        style={{ width: `${percent}%` }}
                      />
                    </div>

                    <span className="w-16 shrink-0 text-right text-xs tabular-nums">
                      <span className="font-semibold text-ink">{count}</span>
                      <span className="ml-1 text-[0.6875rem] text-muted-foreground">
                        ({percent}%)
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Bottom Tier: Spacious 2x2 Journey Category Ratings Strip */}
        <div className="border-t border-border/80 bg-paper/70 px-6 py-5">
          <p className="mb-4 text-[0.6875rem] font-bold uppercase tracking-[0.14em] text-muted-foreground">
            Journey Category Ratings
          </p>

          <div className="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2">
            {categoryItems.map(({ key, label, score, Icon }) => {
              const fillPercent = Math.min(100, Math.max(0, (score / 5) * 100));
              return (
                <div key={key} className="min-w-0">
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <span className="inline-flex min-w-0 items-center gap-2 font-medium text-ink">
                      <Icon className="size-4 shrink-0 text-primary" aria-hidden="true" />
                      <span className="truncate">{label}</span>
                    </span>
                    <span className="shrink-0 whitespace-nowrap font-bold text-ink tabular-nums">
                      {score.toFixed(1)}
                      <span className="font-normal text-muted-foreground"> / 5</span>
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-border/80">
                    <div
                      className="h-full rounded-full bg-primary transition-all duration-300"
                      style={{ width: `${fillPercent}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Clean Filter & Search Toolbar */}
      <div className="mb-6 rounded-xl border border-border bg-paper/50 p-4 space-y-3">
        <div className="flex flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-center">
          {/* Keyword Search */}
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              type="text"
              placeholder="Search reviews by keyword (e.g. guide, itinerary, hotel)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-lg border border-input bg-card py-2 pl-9 pr-8 text-xs text-ink placeholder:text-muted-foreground/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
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

          {/* Sort Selector */}
          <div className="flex shrink-0 items-center gap-2">
            <ArrowUpDown className="size-3.5 text-muted-foreground" aria-hidden="true" />
            <label htmlFor="reviews-sort-select" className="whitespace-nowrap text-xs text-muted-foreground">
              Sort by
            </label>
            <select
              id="reviews-sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'recent' | 'highest' | 'lowest' | 'helpful')}
              className="rounded-lg border border-input bg-card px-3 py-2 text-xs font-medium text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15 cursor-pointer"
            >
              <option value="recent">Most Recent</option>
              <option value="highest">Highest Rating</option>
              <option value="lowest">Lowest Rating</option>
              <option value="helpful">Most Helpful</option>
            </select>
          </div>
        </div>

        {/* Filter Controls */}
        <div className="flex flex-wrap items-center gap-2 border-t border-border/70 pt-3">
          <span className="mr-1 text-[0.6875rem] font-bold uppercase tracking-wider text-muted-foreground">
            Filter:
          </span>

          {/* Star Filters */}
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setStarFilter('all')}
              className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                starFilter === 'all'
                  ? 'bg-primary text-primary-foreground'
                  : 'border border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-ink'
              }`}
            >
              All Stars
            </button>
            {[5, 4, 3].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStarFilter(s)}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                  starFilter === s
                    ? 'bg-primary text-primary-foreground'
                    : 'border border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-ink'
                }`}
              >
                <span>{s}</span>
                <Star
                  className={`size-3 ${
                    starFilter === s
                      ? 'fill-primary-foreground text-primary-foreground'
                      : 'fill-sand text-sand'
                  }`}
                  aria-hidden="true"
                />
              </button>
            ))}
          </div>

          <div className="mx-1 hidden h-4 w-px bg-border sm:block" aria-hidden="true" />

          {/* Traveler Type Filters */}
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setTypeFilter('all')}
              className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                typeFilter === 'all'
                  ? 'bg-secondary text-secondary-foreground'
                  : 'border border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-ink'
              }`}
            >
              All Travelers
            </button>
            {(['Couple', 'Solo', 'Family', 'Friends'] as TravelerType[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                  typeFilter === t
                    ? 'bg-secondary text-secondary-foreground'
                    : 'border border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-ink'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="ml-auto text-xs font-semibold text-primary hover:underline cursor-pointer"
            >
              Reset Filters
            </button>
          )}
        </div>
      </div>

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
      ) : (
        <div className="space-y-3 rounded-2xl border border-dashed border-border bg-paper/50 p-10 text-center">
          <MessageSquare className="mx-auto size-9 text-muted-foreground/50" aria-hidden="true" />
          <h3 className="font-display text-lg font-bold text-ink">
            No matching reviews found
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
