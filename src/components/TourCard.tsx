import React from 'react';
import { ArrowRight, Star, SlidersHorizontal, Check, RefreshCw } from 'lucide-react';
import { Tour } from '../data/toursData';
import { useCurrency } from '../context/CurrencyContext';
import { useReviews } from '../context/ReviewsContext';
import { useComparison } from '../context/ComparisonContext';
import { getTourFallbackImage } from '../utils/tourImageFallback';
import { getTourPriceRange } from '../utils/departurePricing';
import { getTourDeal } from '../utils/tourDeals';
import { formatDay, tourUpdatedDay } from '../seo/pageDates';

interface TourCardProps {
  tour: Tour;
  onSelect: (slug: string) => void;
}

export const TourCard: React.FC<TourCardProps> = ({ tour, onSelect }) => {
  const { formatPrice } = useCurrency();
  const { getTourRatingStats } = useReviews();
  const { isTourInComparison, toggleTourComparison } = useComparison();

  const isCompared = isTourInComparison(tour.slug);
  const updatedDay = tourUpdatedDay(tour);
  const ratingStats = getTourRatingStats(tour.slug, tour.title);
  const priceRange = getTourPriceRange(tour);
  const deal = getTourDeal(tour, priceRange.minPriceCents);

  const durationLabel =
    tour.tour_type === 'day'
      ? tour.duration_hours
        ? `${tour.duration_hours} Hours`
        : 'Day Tour'
      : `${tour.days} Days`;

  const locationLabel =
    tour.countries && tour.countries.length > 0
      ? tour.countries.join(' · ')
      : tour.place || tour.region || tour.continent || 'Guided Journey';

  return (
    <article
      onClick={() => onSelect(tour.slug)}
      className="group flex h-full flex-col overflow-hidden rounded-xl border border-border bg-card transition-all duration-200 hover:-translate-y-1 hover:border-primary/40 hover:shadow-lg cursor-pointer"
    >
      {/* Crisp 4:3 Photography with Minimal Clean Overlay */}
      <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden bg-muted">
        <img
          src={tour.hero_image || getTourFallbackImage(tour)}
          alt={tour.title}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={(e) => {
            const target = e.currentTarget;
            const fallback = getTourFallbackImage(tour);
            if (!target.src.endsWith(fallback)) {
              target.src = fallback;
            }
          }}
          className="absolute inset-0 size-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
        />
        <div
          className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#0B2545]/70 to-transparent pointer-events-none"
          aria-hidden="true"
        />

        {/* Single Clean Duration / Style Tag (Top Left) */}
        <span className="absolute left-3 top-3 z-10 rounded-md bg-ink/88 backdrop-blur-xs px-2.5 py-1 text-[0.68rem] font-bold uppercase tracking-wider text-white">
          {durationLabel}
        </span>

        {deal && (
          <span className="absolute left-3 bottom-3 z-10 rounded-md bg-cta px-2.5 py-1 text-[0.72rem] font-bold uppercase tracking-wider text-cta-foreground shadow-sm">
            {deal.percentOff}% off
          </span>
        )}

        {/* Functional Compare Toggle (Top Right) */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            toggleTourComparison(tour.slug);
          }}
          className={`absolute right-3 top-3 z-10 inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[0.68rem] font-semibold backdrop-blur-sm transition-colors cursor-pointer ${
            isCompared
              ? 'bg-primary text-primary-foreground'
              : 'bg-white/90 text-ink hover:bg-white hover:text-primary'
          }`}
          title={isCompared ? 'Remove from comparison' : 'Add to side-by-side comparison'}
        >
          {isCompared ? (
            <>
              <Check className="size-3" />
              <span>Comparing</span>
            </>
          ) : (
            <>
              <SlidersHorizontal className="size-3" />
              <span>Compare</span>
            </>
          )}
        </button>
      </div>

      {/* Card Body */}
      <div className="flex flex-1 flex-col p-5">
        {/* Clean Unboxed Kicker: Destination + Verified Rating */}
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-bold uppercase tracking-wider text-primary text-[0.7rem] truncate">
            {locationLabel}
          </span>

          <div className="inline-flex items-center gap-1 shrink-0 font-semibold text-ink tabular-nums">
            <Star className="size-3.5 fill-sand text-sand" />
            <span>{ratingStats.averageRating.toFixed(1)}</span>
            <span className="text-[0.7rem] text-muted-foreground font-normal">
              ({ratingStats.totalReviews})
            </span>
          </div>
        </div>

        {/* Title */}
        <h3 className="mt-2 font-display text-lg font-bold leading-snug text-ink transition-colors group-hover:text-primary line-clamp-2">
          {tour.title}
        </h3>

        {/* Summary */}
        {tour.summary && (
          <p className="mt-2 text-[0.8125rem] text-muted-foreground line-clamp-2 leading-relaxed">
            {tour.summary}
          </p>
        )}

        {/* Clean Unboxed Key Facts Strip (Zero Nested Boxes / Zero Pill Spam) */}
        <div className="mt-4 pt-3 border-t border-border/70 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground tabular-nums">
          <span className="font-semibold text-ink">
            Max {tour.max_pax || 10} guests
          </span>
          <span aria-hidden="true" className="text-border">·</span>
          <span className="capitalize">{tour.difficulty || 'Moderate'} pace</span>
          {tour.themes && tour.themes.length > 0 && (
            <>
              <span aria-hidden="true" className="text-border">·</span>
              <span className="truncate">{tour.themes.slice(0, 2).join(', ')}</span>
            </>
          )}
        </div>

        {updatedDay && (
          <p className="mt-2 inline-flex items-center gap-1 text-[0.6875rem] text-muted-foreground">
            <RefreshCw className="size-3 shrink-0" aria-hidden="true" />
            <span>
              Updated <time dateTime={updatedDay}>{formatDay(updatedDay, true)}</time>
            </span>
          </p>
        )}

        {/* Bottom Pricing & View Itinerary Action */}
        <div className="mt-auto pt-4 flex items-end justify-between gap-3 border-t border-border">
          <div>
            <span className="block text-[0.68rem] font-medium text-muted-foreground">
              {tour.tour_type === 'day' ? 'Adult fare from' : 'Land only from'}
            </span>
            {deal && (
              <span className="block text-xs text-muted-foreground tabular-nums">
                <span className="sr-only">Was </span>
                <s>{formatPrice(deal.originalCents, tour.currency)}</s>
              </span>
            )}
            <div className="flex items-baseline gap-1 mt-0.5">
              <span className={`font-display text-xl font-bold tabular-nums ${deal ? 'text-cta' : 'text-ink'}`}>
                {deal && <span className="sr-only">now </span>}
                {formatPrice(priceRange.minPriceCents, tour.currency)}
              </span>
              <span className="text-xs text-muted-foreground">
                {tour.tour_type === 'day' ? '/ adult' : '/ person'}
              </span>
            </div>
            {deal ? (
              <span className="block text-[0.68rem] font-semibold text-cta tabular-nums">
                You save {formatPrice(deal.savingsCents, tour.currency)}
              </span>
            ) : priceRange.hasSeasonalVariation ? (
              <span className="block text-[0.68rem] font-medium text-muted-foreground tabular-nums">
                Seasonal up to {formatPrice(priceRange.maxPriceCents, tour.currency)}
              </span>
            ) : tour.tour_type === 'day' ? (
              <span className="block text-[0.68rem] font-semibold text-success">
                Group savings available
              </span>
            ) : null}
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-lg bg-secondary px-3.5 py-2 text-xs font-bold text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground whitespace-nowrap shrink-0">
            <span>View Tour</span>
            <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
          </span>
        </div>
      </div>
    </article>
  );
};
