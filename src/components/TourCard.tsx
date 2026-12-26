import React from 'react';
import {
  ArrowRight,
  Calendar,
  Check,
  Clock,
  Compass,
  Footprints,
  MapPin,
  SlidersHorizontal,
  Star,
  Tag,
  Users,
} from 'lucide-react';
import { Tour } from '../data/toursData';
import { useCurrency } from '../context/CurrencyContext';
import { useReviews } from '../context/ReviewsContext';
import { useComparison } from '../context/ComparisonContext';
import { getTourFallbackImage } from '../utils/tourImageFallback';
import { tourHeroAlt } from '../utils/imageAlt';
import { getTourPriceRange } from '../utils/departurePricing';
import { getTourDeal } from '../utils/tourDeals';
import { tourCardStory } from '../data/tourCardStories';
import { ExperienceIcon } from './ExperienceIcon';

interface TourCardProps {
  tour: Tour;
  onSelect: (slug: string) => void;
}

export const TourCard: React.FC<TourCardProps> = ({ tour, onSelect }) => {
  const { formatPrice } = useCurrency();
  const { getTourRatingStats } = useReviews();
  const { isTourInComparison, toggleTourComparison } = useComparison();

  const isCompared = isTourInComparison(tour.slug);
  const ratingStats = getTourRatingStats(tour.slug, tour.title);
  const priceRange = getTourPriceRange(tour);
  const deal = priceRange.minPriceCents === tour.price_cents ? getTourDeal(tour) : null;

  const isDayTour = tour.tour_type === 'day';

  const durationBadgeLabel = isDayTour
    ? tour.duration_hours
      ? `${tour.duration_hours} Hours`
      : 'Day Tour'
    : `${tour.days} Days`;

  const nightsCount =
    typeof tour.nights === 'number' && tour.nights > 0
      ? tour.nights
      : Math.max((tour.days || 1) - 1, 0);

  const durationDetailLabel = isDayTour
    ? tour.duration_hours
      ? `${tour.duration_hours} hrs · Guided`
      : 'Full-day guided'
    : nightsCount > 0
      ? `${tour.days} days · ${nightsCount} nights`
      : `${tour.days} days`;

  const locationLabel =
    tour.countries && tour.countries.length > 0
      ? tour.countries.join(' · ')
      : tour.place || tour.region || tour.continent || 'Guided Journey';

  const rawDifficulty = (tour.difficulty || 'Moderate').trim();
  const paceLabel = /pace$/i.test(rawDifficulty) ? rawDifficulty : `${rawDifficulty} pace`;

  const focusLabel =
    tour.themes && tour.themes.length > 0
      ? tour.themes[0]
      : tour.travel_style || (isDayTour ? 'Local Experience' : 'Cultural Journey');

  const maxGuestsLabel = `Max ${tour.max_pax || 10} guests`;

  const story = tourCardStory(tour.slug);
  // A hero photo changed by staff shows on the card too.
  const ownPhoto = story && (!tour.hero_image || tour.hero_image === story.hero) ? story : undefined;

  const tourHref = `/tours/${tour.slug}`;

  // A real <a href> so search engines can discover every tour page.
  // Plain left-clicks keep the in-app navigation; Ctrl/Cmd/middle-click
  // fall through to the browser so "open in new tab" works.
  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
      return;
    }
    e.preventDefault();
    onSelect(tour.slug);
  };

  return (
    <article
      className="group relative flex h-full flex-col overflow-hidden rounded-xl border border-border bg-card shadow-[0_1px_2px_rgba(11,37,69,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-[0_12px_28px_-12px_rgba(11,37,69,0.18)] focus-within:ring-2 focus-within:ring-primary focus-within:ring-offset-2 cursor-pointer"
    >
      {/* 16:10 Editorial Photo with Clean Icon Overlays */}
      <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden bg-muted">
        <img
          src={ownPhoto?.cardImage || tour.hero_image || getTourFallbackImage(tour)}
          alt={ownPhoto?.cardImageAlt || tourHeroAlt(tour)}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={(e) => {
            const target = e.currentTarget;
            const fallback = getTourFallbackImage(tour);
            if (!target.src.endsWith(fallback)) {
              target.src = fallback;
            }
          }}
          className="absolute inset-0 size-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.04]"
        />
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#0B2545]/65 via-[#0B2545]/20 to-transparent"
          aria-hidden="true"
        />

        {/* Duration Tag (Top Left) */}
        <span className="absolute left-3 top-3 z-10 inline-flex items-center gap-1.5 rounded-md bg-ink/85 px-2.5 py-1 text-[0.6875rem] font-bold uppercase tracking-wider text-white backdrop-blur-xs shadow-xs">
          {isDayTour ? (
            <Clock className="size-3 shrink-0 text-white/90" aria-hidden="true" />
          ) : (
            <Calendar className="size-3 shrink-0 text-white/90" aria-hidden="true" />
          )}
          <span className="tabular-nums">{durationBadgeLabel}</span>
        </span>

        {/* Deal Discount Badge (Bottom Left, conditional) */}
        {deal && (
          <span className="absolute bottom-3 left-3 z-10 inline-flex items-center gap-1 rounded-md bg-cta px-2.5 py-1 text-[0.7rem] font-bold uppercase tracking-wider text-cta-foreground shadow-sm">
            <Tag className="size-3 shrink-0" aria-hidden="true" />
            <span className="tabular-nums">{deal.percentOff}% off</span>
          </span>
        )}

        {/* Compare Toggle (Top Right) */}
        <button
          type="button"
          aria-pressed={isCompared}
          onClick={(e) => {
            e.stopPropagation();
            toggleTourComparison(tour.slug);
          }}
          className={`absolute right-3 top-3 z-10 inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[0.6875rem] font-semibold backdrop-blur-sm shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer ${
            isCompared
              ? 'bg-primary text-primary-foreground'
              : 'bg-white/92 text-ink hover:bg-white hover:text-primary'
          }`}
          title={isCompared ? 'Remove from comparison' : 'Add to side-by-side comparison'}
        >
          {isCompared ? (
            <>
              <Check className="size-3 shrink-0" aria-hidden="true" />
              <span>Comparing</span>
            </>
          ) : (
            <>
              <SlidersHorizontal className="size-3 shrink-0" aria-hidden="true" />
              <span>Compare</span>
            </>
          )}
        </button>
      </div>

      {/* Card Body with Uniform Editorial Alignment */}
      <div className="flex flex-1 flex-col p-5">
        {/* Destination Pin & Verified Rating */}
        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex min-w-0 items-center gap-1.5 text-[0.7rem] font-bold uppercase tracking-wider text-primary">
            <MapPin className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
            <span className="truncate">{locationLabel}</span>
          </span>

          {ratingStats.totalReviews > 0 && (
            <div className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-ink tabular-nums">
              <Star className="size-3.5 shrink-0 fill-sand text-sand" aria-hidden="true" />
              <span>{ratingStats.averageRating.toFixed(1)}</span>
              <span className="text-[0.7rem] font-normal text-muted-foreground">
                ({ratingStats.totalReviews})
              </span>
            </div>
          )}
        </div>

        {/* Title (Fixed 2-line slot so adjacent cards align across rows) */}
        <h3 className="mt-2.5 min-h-[3.125rem] font-display text-[1.125rem] font-bold leading-[1.35] text-ink transition-colors duration-150 group-hover:text-primary line-clamp-2">
          {/* Stretched link: its ::after overlay makes the whole card clickable.
              The Compare button (z-10) stays above it. */}
          <a
            href={tourHref}
            onClick={handleLinkClick}
            className="focus-visible:outline-none after:absolute after:inset-0 after:content-['']"
          >
            {tour.title}
          </a>
        </h3>

        {/* Summary (Fixed 2-line slot so dividers & spec grids align cleanly) */}
        <p className="mt-2 min-h-[2.625rem] text-[0.8125rem] leading-[1.6] text-muted-foreground line-clamp-2">
          {tour.summary || ''}
        </p>

        {/* The route and what travelers do, for tours that have a story; key facts for the rest */}
        {story ? (
          <div className="mt-4 border-t border-border/80 pb-4 pt-3.5">
            <ol aria-label="Route" className="flex">
              {story.route.map((stop, i) => (
                <li
                  key={stop.place}
                  className={`relative min-w-0 ${i < story.route.length - 1 ? 'flex-1' : 'shrink-0'}`}
                >
                  {i < story.route.length - 1 && (
                    <span aria-hidden="true" className="absolute left-2 right-0 top-[3px] h-px bg-sand" />
                  )}
                  <span aria-hidden="true" className="relative block size-[7px] rounded-full bg-primary ring-2 ring-card" />
                  <span className="mt-1.5 block whitespace-nowrap text-[0.6875rem] font-semibold text-ink">
                    {stop.place}
                  </span>
                </li>
              ))}
            </ol>
            <ul aria-label="Experiences included" className="mt-3 flex flex-wrap gap-x-3 gap-y-1.5">
              {story.experiences.map((x) => (
                <li key={x.label} className="inline-flex items-center gap-1.5 text-xs text-ink/85">
                  <ExperienceIcon name={x.icon} className="size-3.5 shrink-0 text-primary" />
                  {x.label}
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <dl className="mt-4 grid grid-cols-2 gap-x-3 gap-y-2.5 border-t border-border/80 pt-3.5 pb-4 text-xs">
            <div className="flex min-w-0 items-center gap-2">
              <dt className="sr-only">Group size</dt>
              <Users className="size-3.5 shrink-0 text-primary/80" aria-hidden="true" />
              <dd className="truncate font-semibold text-ink tabular-nums">{maxGuestsLabel}</dd>
            </div>

            <div className="flex min-w-0 items-center gap-2">
              <dt className="sr-only">Activity pace</dt>
              <Footprints className="size-3.5 shrink-0 text-primary/80" aria-hidden="true" />
              <dd className="truncate capitalize text-ink/85">{paceLabel}</dd>
            </div>

            <div className="flex min-w-0 items-center gap-2">
              <dt className="sr-only">Duration</dt>
              {isDayTour ? (
                <Clock className="size-3.5 shrink-0 text-primary/80" aria-hidden="true" />
              ) : (
                <Calendar className="size-3.5 shrink-0 text-primary/80" aria-hidden="true" />
              )}
              <dd className="truncate text-muted-foreground tabular-nums">{durationDetailLabel}</dd>
            </div>

            <div className="flex min-w-0 items-center gap-2">
              <dt className="sr-only">Highlight</dt>
              <Compass className="size-3.5 shrink-0 text-primary/80" aria-hidden="true" />
              <dd className="truncate text-muted-foreground" title={focusLabel}>
                {focusLabel}
              </dd>
            </div>
          </dl>
        )}

        {/* Bottom Pricing & Always-Visible Solid Brand CTA */}
        <div className="mt-auto flex items-end justify-between gap-2.5 border-t border-border pt-4">
          <div className="min-w-0">
            <span className="block text-[0.6875rem] font-medium text-muted-foreground">
              {isDayTour ? 'Adult fare from' : 'Land only from'}
            </span>
            {deal && (
              <span className="block text-xs text-muted-foreground tabular-nums">
                <span className="sr-only">Was </span>
                <s>{formatPrice(deal.originalCents, tour.currency)}</s>
              </span>
            )}
            <div className="mt-0.5 flex flex-wrap items-baseline gap-x-1">
              <span
                className={`font-display text-[1.25rem] font-bold leading-tight tabular-nums ${
                  deal ? 'text-cta' : 'text-ink'
                }`}
              >
                {deal && <span className="sr-only">now </span>}
                {formatPrice(priceRange.minPriceCents, tour.currency)}
              </span>
              <span className="text-[0.72rem] text-muted-foreground whitespace-nowrap">
                {isDayTour ? '/ adult' : '/ person'}
              </span>
            </div>
            {deal ? (
              <span className="mt-0.5 block text-[0.6875rem] font-semibold text-cta tabular-nums">
                You save {formatPrice(deal.savingsCents, tour.currency)}
              </span>
            ) : priceRange.hasSeasonalVariation ? (
              <span className="mt-0.5 block text-[0.6875rem] font-medium text-muted-foreground tabular-nums">
                Seasonal up to {formatPrice(priceRange.maxPriceCents, tour.currency)}
              </span>
            ) : isDayTour ? (
              <span className="mt-0.5 block text-[0.6875rem] font-semibold text-success">
                Group savings available
              </span>
            ) : null}
          </div>

          <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-primary px-3.5 py-2 text-xs font-bold tracking-wide text-primary-foreground shadow-xs transition-colors duration-150 group-hover:bg-ink">
            <span>View Tour</span>
            <ArrowRight
              className="size-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </span>
        </div>
      </div>
    </article>
  );
};
