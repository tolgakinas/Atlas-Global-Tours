import React, { useState, useMemo, useEffect, useRef } from 'react';
import { wholeUp } from '../utils/currencyFormat';
import { useCardPayment } from '../utils/cardPayment';
import { useStickyHeaderOffset } from '../hooks/useStickyHeaderOffset';
import { SALE, SALE_TERMS, getTourDeal } from '../utils/tourDeals';
import {
  MapPin,
  Calendar,
  Users,
  Gauge,
  Clock,
  Utensils,
  Check,
  X,
  ChevronDown,
  ChevronUp,
  Share2,
  ChevronLeft,
  ChevronRight,
  Plane,
  ShieldCheck,
  HelpCircle,
  ArrowRight,
  BookOpen,
  Compass,
  SlidersHorizontal,
  Sparkles,
  CalendarClock,
  MessageSquare,
  RefreshCw,
} from 'lucide-react';
import {
  Tour,
  TOURS_DATA,
  RoomingSelection,
  filterUpcomingDepartures,
  isPastDepartureDate,
} from '../data/toursData';
import { useTours } from '../context/ToursContext';
import { useCurrency } from '../context/CurrencyContext';
import { useReviews } from '../context/ReviewsContext';
import { useComparison } from '../context/ComparisonContext';
import { InquiryModal } from '../components/InquiryModal';
import { TourCard } from '../components/TourCard';
import { StarRating } from '../components/StarRating';
import { TourReviewsSection } from '../components/TourReviewsSection';
import { TourTravelAdviceNote } from '../components/TourTravelAdviceNote';
import { TourJournalLinks } from '../components/TourJournalLinks';
import { DayTourGuideSection } from '../components/DayTourGuideSection';
import { SultanahmetComparison } from '../components/SultanahmetComparison';
import { TourExperiences, TourStoryDay, TourStoryHero } from '../components/TourStorySections';
import { tourCardStory } from '../data/tourCardStories';
import { tourStory } from '../data/tourStories';
import { DepartureDropdown } from '../components/DepartureDropdown';
import { RoomingSelector } from '../components/RoomingSelector';
import { FAQAccordion, FAQItem } from '../components/FAQAccordion';
import { landingPagesForTour } from '../data/landingPages';
import { buildTourFaq } from '../utils/tourFaq';
import { tourTravelAdvice } from '../data/tourTravelAdvice';
import { countSingleOccupancy } from '../utils/rooming';
import { tourAtAGlance } from '../seo/tourAtAGlance';
import { formatDay, tourUpdatedDay } from '../seo/pageDates';
import { LazyTourRouteMap as TourRouteMap } from '../components/LazyTourRouteMap';
import { DayTourCalendarPicker } from '../components/DayTourCalendarPicker';
import { DayTourPricingSelector } from '../components/DayTourPricingSelector';
import { calculateDayTourPricing } from '../utils/dayTourPricing';
import { ShareTourModal } from '../components/ShareTourModal';
import { getTourFallbackImage } from '../utils/tourImageFallback';
import { tourGalleryAlt, tourHeroAlt } from '../utils/imageAlt';
import {
  calculatePaymentPlan,
  evaluateBookingCutoff,
  evaluateInstallmentEligibility,
  formatCutoffDeadline,
  formatExactCurrency,
  formatShortUtcDate,
  resolveDayTourDepartureTime,
  resolveTourTimezoneOffsetMinutes,
  type InstallmentTerms,
  type PaymentPlanType,
} from '../utils/paymentPlans';

interface TourDetailPageProps {
  slug: string;
  onNavigate: (path: string) => void;
  onSelectTour: (slug: string) => void;
  onBookTour: (
    slug: string,
    departureId?: string,
    guests?: number,
    roomSelections?: RoomingSelection[],
    paymentPlan?: PaymentPlanType,
    installmentTerms?: InstallmentTerms
  ) => void;
}

export const TourDetailPage: React.FC<TourDetailPageProps> = ({
  slug,
  onNavigate,
  onSelectTour,
  onBookTour,
}) => {
  const { formatPrice, formatAmount } = useCurrency();
  const [inquiryOpen, setInquiryOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [expandedDays, setExpandedDays] = useState<Record<number, boolean>>({ 1: true });
  const [passengers, setPassengers] = useState(2);
  const [selectedDepartureId, setSelectedDepartureId] = useState<string>('');
  const [selectedMapDay, setSelectedMapDay] = useState<number | null>(null);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [roomSelections, setRoomSelections] = useState<RoomingSelection[]>([
    { travelerIndex: 0, roomType: 'double' },
    { travelerIndex: 1, roomType: 'double' },
  ]);
  const cardPayment = useCardPayment();
  const paymentLabel = cardPayment.available ? 'Due Today' : 'First Payment';
  const [chosenPlan, setPaymentPlan] = useState<PaymentPlanType>('deposit_installments');
  const [chosenTerms, setInstallmentTerms] = useState<InstallmentTerms>(2);

  const { tours, siteContent } = useTours();
  const { getTourRatingStats } = useReviews();
  const { isTourInComparison, toggleTourComparison, openComparisonModal } = useComparison();

  const tour = useMemo(() => {
    return tours.find((t) => t.slug === slug) || TOURS_DATA.find((t) => t.slug === slug) || TOURS_DATA[0];
  }, [tours, slug]);

  const ratingStats = useMemo(() => {
    return getTourRatingStats(tour.slug, tour.title);
  }, [getTourRatingStats, tour.slug, tour.title]);

  // Only expose upcoming departure dates (today or later)
  const availableDepartures = useMemo(() => {
    return filterUpcomingDepartures(tour.departuresList);
  }, [tour.departuresList]);

  const tourIsDay = tour.tour_type === 'day' || tour.days === 1;
  const tourTzOffsetMinutes = useMemo(() => resolveTourTimezoneOffsetMinutes(tour), [tour]);

  const selectedDeparture = useMemo(() => {
    if (selectedDepartureId) {
      return availableDepartures.find((d) => d.id === selectedDepartureId) || availableDepartures[0];
    }
    const firstInstantBookable = availableDepartures.find((d) => {
      if (d.status === 'sold_out' || d.capacity - d.seats_booked <= 0) return false;
      const cutoff = evaluateBookingCutoff(d.start_date, new Date(), {
        isDayTour: tourIsDay,
        departureTime: resolveDayTourDepartureTime(tour, d),
        timezoneOffsetMinutes: tourTzOffsetMinutes,
      });
      return cutoff.instantBookingAllowed;
    });
    if (firstInstantBookable) return firstInstantBookable;
    return (
      availableDepartures.find((d) => d.status !== 'sold_out' && d.capacity - d.seats_booked > 0) ||
      availableDepartures[0]
    );
  }, [availableDepartures, selectedDepartureId, tour, tourIsDay, tourTzOffsetMinutes]);

  const selectedDepartureTime = useMemo(
    () => (tourIsDay ? resolveDayTourDepartureTime(tour, selectedDeparture) : null),
    [tourIsDay, tour, selectedDeparture]
  );

  const isSelectedDatePast = Boolean(
    selectedDeparture &&
      (isPastDepartureDate(selectedDeparture.start_date) ||
        (tourIsDay &&
          evaluateBookingCutoff(selectedDeparture.start_date, new Date(), {
            isDayTour: true,
            departureTime: selectedDepartureTime,
            timezoneOffsetMinutes: tourTzOffsetMinutes,
          }).isPast))
  );

  const availableSeats = useMemo(() => {
    if (!selectedDeparture) return tour.max_pax || 12;
    if (selectedDeparture.status === 'sold_out') return 0;
    return Math.max(0, selectedDeparture.capacity - selectedDeparture.seats_booked);
  }, [selectedDeparture, tour.max_pax]);

  useEffect(() => {
    if (availableSeats > 0 && passengers > availableSeats) {
      setPassengers(availableSeats);
    }
  }, [availableSeats, passengers]);

  const allExpanded = useMemo(() => {
    return (
      tour.daysList &&
      tour.daysList.length > 0 &&
      tour.daysList.every((d) => expandedDays[d.day_number])
    );
  }, [tour.daysList, expandedDays]);

  const toggleAllDays = () => {
    if (allExpanded) {
      setExpandedDays({});
    } else {
      const all: Record<number, boolean> = {};
      tour.daysList?.forEach((d) => {
        all[d.day_number] = true;
      });
      setExpandedDays(all);
    }
  };

  const toggleDay = (dayNum: number) => {
    setExpandedDays((prev) => ({
      ...prev,
      [dayNum]: !prev[dayNum],
    }));
  };

  const handleSelectMapDay = (dayNum: number) => {
    setSelectedMapDay(dayNum);
    setExpandedDays((prev) => ({ ...prev, [dayNum]: true }));
    const el = document.getElementById(`itinerary-day-${dayNum}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };

  // Tours with a story get the photo-led page.
  const cardStory = tourCardStory(tour.slug);
  const pageStory = tourStory(tour.slug);
  const story = cardStory && pageStory ? { ...pageStory, route: cardStory.route } : null;

  const openDay = (dayNum: number) => {
    setExpandedDays((prev) => ({ ...prev, [dayNum]: true }));
    // After the day has opened, so its final position is known.
    requestAnimationFrame(() => {
      const el = document.getElementById(`itinerary-day-${dayNum}`);
      if (el) scrollToSection(el);
    });
  };

  const relatedTours = useMemo(() => {
    const inSamePlace = tours.filter(
      (t) => t.is_published && t.slug !== tour.slug && (t.region === tour.region || t.place === tour.place)
    );
    if (inSamePlace.length >= 3) return inSamePlace.slice(0, 3);
    const others = tours.filter(
      (t) => t.is_published && t.slug !== tour.slug && !inSamePlace.includes(t) && t.tour_type === tour.tour_type
    );
    return [...inSamePlace, ...others].slice(0, 3);
  }, [tour, tours]);

  const isDayTour = tour.tour_type === 'day' || tour.days === 1;

  // The section bar sticks just below the site's own sticky bars.
  const stickyHeaderOffset = useStickyHeaderOffset();
  const sectionNavTop = stickyHeaderOffset + 8;
  const sectionNavRef = useRef<HTMLElement>(null);
  // True once the bar is stuck below the header: it then gets a slightly darker background.
  const [sectionNavStuck, setSectionNavStuck] = useState(false);
  useEffect(() => {
    const update = () => {
      const el = sectionNavRef.current;
      if (!el) return;
      setSectionNavStuck(window.scrollY > 0 && el.getBoundingClientRect().top <= sectionNavTop + 0.5);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [sectionNavTop]);

  // Scroll-spy: the section under the bar is highlighted in it. Listed in page order.
  const sectionLinks: Array<{ id: string; label: string }> = [
    ...(story ? [{ id: 'experiences-section', label: 'Experiences' }] : []),
    { id: 'tour-route-map', label: 'Route Map' },
    { id: 'tour-overview', label: 'Overview' },
    { id: 'itinerary-section', label: 'Itinerary' },
    { id: 'inclusions-section', label: 'Inclusions' },
    { id: 'reviews-section', label: 'Reviews' },
    { id: 'faq-accordion-section', label: 'FAQs' },
  ];
  const sectionIdsKey = sectionLinks.map((l) => l.id).join(',');
  const [activeSectionId, setActiveSectionId] = useState<string | null>(null);
  useEffect(() => {
    const ids = sectionIdsKey.split(',');
    const update = () => {
      const navHeight = sectionNavRef.current?.offsetHeight ?? 0;
      const line = sectionNavTop + navHeight + 24;
      const present = ids
        .map((id) => document.getElementById(id))
        .filter((el): el is HTMLElement => el !== null)
        .sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
      // The section whose start most recently passed under the bar.
      let active: string | null = null;
      for (const el of present) {
        if (el.getBoundingClientRect().top <= line) active = el.id;
      }
      // At the very bottom the last sections may never reach the line.
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      if (atBottom && present.length > 0 && active) active = present[present.length - 1].id;
      setActiveSectionId(active);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [sectionNavTop, sectionIdsKey]);

  // Keep the highlighted button in view when the bar scrolls sideways (phones).
  useEffect(() => {
    const nav = sectionNavRef.current;
    if (!nav || !activeSectionId) return;
    const btn = nav.querySelector<HTMLElement>(`[data-section="${activeSectionId}"]`);
    if (!btn) return;
    const left = btn.offsetLeft - nav.offsetLeft;
    const right = left + btn.offsetWidth;
    if (left < nav.scrollLeft || right > nav.scrollLeft + nav.clientWidth) {
      nav.scrollTo({ left: Math.max(0, left - 16), behavior: 'smooth' });
    }
  }, [activeSectionId]);
  const scrollToSection = (el: HTMLElement) => {
    const navHeight = sectionNavRef.current?.offsetHeight ?? 0;
    const top = el.getBoundingClientRect().top + window.scrollY - (sectionNavTop + navHeight + 12);
    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  };
  const updatedDay = tourUpdatedDay(tour);

  // Pricing calculation
  const basePricePerPersonCents = selectedDeparture
    ? selectedDeparture.price_cents
    : tour.price_cents;
  const deal = getTourDeal(selectedDeparture || tour);
  // The chosen date is not in the sale, but others are.
  const saleOnOtherDates = !deal && getTourDeal(tour) !== null;

  const dayTourPricing = useMemo(() => {
    return calculateDayTourPricing(basePricePerPersonCents, passengers);
  }, [basePricePerPersonCents, passengers]);

  const singleSupplementPercent =
    tour.single_supplement_percent ?? siteContent.defaultSingleSupplementPercent ?? 15;

  const supplementPerPersonCents =
    typeof tour.single_supplement_cents === 'number' && tour.single_supplement_cents > 0
      ? tour.single_supplement_cents
      : wholeUp((basePricePerPersonCents * singleSupplementPercent) / 100);

  const singleRoomsCount = isDayTour
    ? 0
    : countSingleOccupancy(roomSelections, passengers);

  const totalSupplementCents = isDayTour ? 0 : singleRoomsCount * supplementPerPersonCents;
  const totalPriceCents = isDayTour
    ? dayTourPricing.totalPriceCents
    : basePricePerPersonCents * passengers + totalSupplementCents;

  const isMultiDay = !isDayTour;
  const selectedDepartureDate = selectedDeparture?.start_date;

  const bookingCutoff = useMemo(
    () =>
      evaluateBookingCutoff(selectedDepartureDate, new Date(), {
        isDayTour,
        departureTime: selectedDepartureTime,
        timezoneOffsetMinutes: tourTzOffsetMinutes,
      }),
    [selectedDepartureDate, isDayTour, selectedDepartureTime, tourTzOffsetMinutes]
  );

  const installmentEligibility = useMemo(
    () =>
      evaluateInstallmentEligibility(selectedDepartureDate, new Date(), {
        isDayTour,
      }),
    [selectedDepartureDate, isDayTour]
  );

  // The customer's choice is kept, and only limited while the chosen date is too close for it.
  const paymentPlan: PaymentPlanType = installmentEligibility.eligible ? chosenPlan : 'full_pay';
  const installmentTerms = Math.min(chosenTerms, installmentEligibility.maxAllowedTerms || chosenTerms) as InstallmentTerms;

  const activePaymentBreakdown = useMemo(
    () =>
      calculatePaymentPlan({
        grossTotalCents: totalPriceCents,
        currency: tour.currency,
        isMultiDay,
        paymentPlan,
        installmentTerms,
        departureDate: selectedDepartureDate,
      }),
    [totalPriceCents, tour.currency, isMultiDay, paymentPlan, installmentTerms, selectedDepartureDate]
  );

  const depositPreview = useMemo(
    () =>
      calculatePaymentPlan({
        grossTotalCents: totalPriceCents,
        currency: tour.currency,
        isMultiDay,
        paymentPlan: 'deposit_installments',
        installmentTerms,
        departureDate: selectedDepartureDate,
      }),
    [totalPriceCents, tour.currency, isMultiDay, installmentTerms, selectedDepartureDate]
  );

  const fullPayPreview = useMemo(
    () =>
      calculatePaymentPlan({
        grossTotalCents: totalPriceCents,
        currency: tour.currency,
        isMultiDay,
        paymentPlan: 'full_pay',
        installmentTerms: 1,
        departureDate: selectedDepartureDate,
      }),
    [totalPriceCents, tour.currency, isMultiDay, selectedDepartureDate]
  );

  const faqItems: FAQItem[] = useMemo(
    () =>
      buildTourFaq(tour, {
        singleSupplementPercent,
        singleSupplementPrice: `+${formatPrice(supplementPerPersonCents, tour.currency)}`,
      }),
    [tour, singleSupplementPercent, supplementPerPersonCents, formatPrice]
  );

  // FAQPage, TouristTrip, title, canonical and breadcrumbs for this page come
  // from the shared route meta (src/seo/routeMeta.ts), so they are prerendered.

  return (
    <div className="min-h-screen pb-20">
      {/* Hero Banner */}
      {story ? (
        <TourStoryHero
          tour={tour}
          route={story.route}
          isCompared={isTourInComparison(tour.slug)}
          onCompare={() => toggleTourComparison(tour.slug)}
          onShare={() => setShareModalOpen(true)}
          onViewMap={() =>
            document.getElementById('tour-route-map')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
          }
        >
          {ratingStats.totalReviews > 0 && (
            <button
              type="button"
              onClick={() => {
                const el = document.getElementById('reviews-section');
                if (el) scrollToSection(el);
              }}
              className="ml-1 inline-flex items-center gap-1.5 text-sm font-semibold text-white underline decoration-white/50 underline-offset-4 cursor-pointer"
            >
              <StarRating rating={ratingStats.averageRating} size="xs" />
              {ratingStats.averageRating.toFixed(1)} ({ratingStats.totalReviews}{' '}
              {ratingStats.totalReviews === 1 ? 'review' : 'reviews'})
            </button>
          )}
        </TourStoryHero>
      ) : (
        <section className="relative">
          <div className="relative h-[48vh] min-h-[320px] w-full overflow-hidden bg-ink image-fade sm:h-[58vh]">
            <img
              src={tour.hero_image || getTourFallbackImage(tour)}
              alt={tourHeroAlt(tour)}
              fetchPriority="high"
              referrerPolicy="no-referrer"
              onError={(e) => {
                const target = e.currentTarget;
                const fallback = getTourFallbackImage(tour);
                if (!target.src.endsWith(fallback)) {
                  target.src = fallback;
                }
              }}
              className="absolute inset-0 size-full object-cover object-center"
            />
          </div>
        </section>
      )}

      {/* Main Content & Floating Summary Box */}
      <div
        className={`container-page relative z-10 grid gap-8 pb-14 lg:grid-cols-[minmax(0,1fr)_380px] ${
          story ? 'pt-8' : '-mt-24 sm:-mt-32 lg:-mt-36'
        }`}
      >
        {/* Left Column: Overview, Itinerary, Gallery, Inclusions */}
        <div className="min-w-0">
          {/* Header Card */}
          {!story && (
          <div className="rounded-xl border-t-4 border-primary bg-background p-6 shadow-xl sm:p-8 border-x border-b border-border">
            {/* Breadcrumb / Category & Share */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="eyebrow inline-flex items-center gap-1.5 text-primary">
                <MapPin className="size-3.5" />
                {tour.region ? `${tour.region} · ` : ''}{tour.place ? `${tour.place} · ` : ''}{tour.tour_type === 'day' ? 'Day Tour' : `${tour.days} Days Multi-day Journey`}
              </span>

              <div className="flex items-center gap-2">
                {tour.code && (
                  <span className="text-[0.65rem] uppercase tracking-wider text-muted-foreground font-mono">
                    Code: {tour.code}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => toggleTourComparison(tour.slug)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer shadow-2xs ${
                    isTourInComparison(tour.slug)
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-card text-foreground hover:border-primary/50 hover:bg-primary/5 hover:text-primary'
                  }`}
                  title={isTourInComparison(tour.slug) ? 'Remove from comparison' : 'Add to side-by-side comparison'}
                >
                  <SlidersHorizontal className="size-3" />
                  <span>{isTourInComparison(tour.slug) ? 'In Comparison' : 'Compare'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShareModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-xs font-semibold text-foreground hover:border-primary/50 hover:bg-primary/5 hover:text-primary transition-all cursor-pointer shadow-2xs group"
                  title="Share tour (Open Graph & Twitter card preview)"
                >
                  <Share2 className="size-3 text-primary group-hover:scale-110 transition-transform" />
                  <span>Share</span>
                </button>
              </div>
            </div>

            <h1 className="mt-3 text-2xl font-display font-bold sm:text-3xl md:text-4xl text-foreground">
              {tour.title}
            </h1>

            {/* Rating, Recommendation & Route Map Row */}
            <div className="mt-3.5 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs">
              {ratingStats.totalReviews > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const el = document.getElementById('reviews-section');
                      if (el) scrollToSection(el);
                    }}
                    className="group inline-flex items-center gap-1.5 font-semibold text-ink hover:text-primary transition-colors cursor-pointer"
                  >
                    <StarRating rating={ratingStats.averageRating} size="xs" />
                    <span className="font-bold tabular-nums">
                      {ratingStats.averageRating.toFixed(1)}
                    </span>
                    <span className="text-muted-foreground font-normal tabular-nums underline decoration-dotted">
                      ({ratingStats.totalReviews} {ratingStats.totalReviews === 1 ? 'review' : 'reviews'})
                    </span>
                  </button>

                  <span className="text-border hidden sm:inline" aria-hidden="true">·</span>

                  <span className="inline-flex items-center gap-1 font-medium text-success">
                    <Check className="size-3.5" />
                    <span className="tabular-nums">{ratingStats.percentRecommended}% recommend</span>
                  </span>
                </>
              )}

              {updatedDay && (
                <>
                  <span className="text-border hidden sm:inline" aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-muted-foreground">
                    <RefreshCw className="size-3.5" aria-hidden="true" />
                    <span>
                      Updated <time dateTime={updatedDay}>{formatDay(updatedDay)}</time>
                    </span>
                  </span>
                </>
              )}

              <span className="text-border hidden sm:inline" aria-hidden="true">·</span>

              <button
                type="button"
                onClick={() => {
                  const el = document.getElementById('tour-route-map');
                  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-primary/30 bg-secondary px-3 py-1 text-xs font-bold text-primary hover:bg-primary hover:text-primary-foreground transition-colors cursor-pointer"
              >
                <Compass className="size-3.5" />
                <span>View Route Map</span>
              </button>
            </div>

            {tour.summary && (
              <p className="mt-4 text-sm sm:text-base text-muted-foreground leading-relaxed">
                {tour.summary}
              </p>
            )}

            {/* 5-Stats Ribbon */}
            <div className="mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
              <div className="flex items-center gap-2.5 rounded-lg border border-border bg-card px-3 py-2.5">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Calendar className="size-4" />
                </span>
                <div className="min-w-0">
                  <span className="block text-[0.6rem] uppercase tracking-widest text-muted-foreground">
                    Duration
                  </span>
                  <span className="block truncate text-xs font-semibold text-foreground">
                    {tour.tour_type === 'day'
                      ? `${tour.duration_hours || 3} Hours`
                      : `${tour.days} Days / ${tour.nights} Nights`}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2.5 rounded-lg border border-border bg-card px-3 py-2.5">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Users className="size-4" />
                </span>
                <div className="min-w-0">
                  <span className="block text-[0.6rem] uppercase tracking-widest text-muted-foreground">
                    Group Size
                  </span>
                  <span className="block truncate text-xs font-semibold text-foreground">
                    Max {tour.max_pax || 12} travellers
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2.5 rounded-lg border border-border bg-card px-3 py-2.5">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Gauge className="size-4" />
                </span>
                <div className="min-w-0">
                  <span className="block text-[0.6rem] uppercase tracking-widest text-muted-foreground">
                    Activity
                  </span>
                  <span className="block truncate text-xs font-semibold capitalize text-foreground">
                    {tour.difficulty}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2.5 rounded-lg border border-border bg-card px-3 py-2.5">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Utensils className="size-4" />
                </span>
                <div className="min-w-0">
                  <span className="block text-[0.6rem] uppercase tracking-widest text-muted-foreground">
                    Meals
                  </span>
                  <span className="block truncate text-xs font-semibold text-foreground">
                    {tour.meals_breakfasts || tour.meals_lunches || tour.meals_dinners
                      ? `${tour.meals_breakfasts || 0}B, ${tour.meals_lunches || 0}L, ${tour.meals_dinners || 0}D`
                      : tour.tour_type === 'multi_day' ? 'Not included' : 'Local meals incl.'}
                  </span>
                </div>
              </div>
            </div>
          </div>
          )}

          {/* Quick-Jump Section Navigation: the trip name, then the sections. Sticks below the site header. */}
          <nav
            ref={sectionNavRef}
            aria-label="Tour sections"
            style={{ top: sectionNavTop }}
            data-stuck={sectionNavStuck || undefined}
            className={`sticky z-30 ${story ? '' : 'mt-6'} flex items-center gap-1 overflow-x-auto rounded-xl border p-1.5 backdrop-blur-md scrollbar-none transition-colors duration-200 ${
              sectionNavStuck
                ? 'border-primary/20 bg-secondary/95 shadow-md'
                : 'border-border/80 bg-card/95 shadow-xs'
            }`}
          >
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              title={`${tour.title}: back to top`}
              className="max-w-[14rem] shrink-0 truncate rounded-lg px-2.5 py-1.5 text-left font-display text-sm font-bold text-ink hover:text-primary transition-colors cursor-pointer xl:max-w-[18rem]"
            >
              {tour.title}
            </button>
            <span aria-hidden="true" className="h-5 w-px shrink-0 bg-border" />
            {sectionLinks.map(({ id, label }) => {
              const isActive = activeSectionId === id;
              return (
                <button
                  key={id}
                  type="button"
                  data-section={id}
                  aria-current={isActive ? 'location' : undefined}
                  onClick={() => {
                    const el = document.getElementById(id);
                    if (el) scrollToSection(el);
                  }}
                  className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs transition-colors shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-primary font-bold text-primary-foreground shadow-xs'
                      : 'font-semibold text-muted-foreground hover:bg-muted hover:text-foreground'
                  }`}
                >
                  {id === 'tour-route-map' && (
                    <Compass className={`size-3.5 ${isActive ? 'text-primary-foreground' : 'text-primary'}`} />
                  )}
                  <span>{label}</span>
                  {id === 'tour-route-map' && (
                    <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" aria-hidden="true"></span>
                  )}
                </button>
              );
            })}
          </nav>

          {story && <TourExperiences story={story} onOpenDay={openDay} />}

          {/* Interactive Tour Route Map Visualization (Top Placement with Anchor) */}
          <TourRouteMap
            tour={tour}
            selectedDay={selectedMapDay}
            onSelectDay={handleSelectMapDay}
          />

          {/* Tour Overview Section */}
          <section id="tour-overview" className="mt-10">
            <h2 className="text-2xl font-display font-bold text-foreground">Tour overview</h2>
            {tourAtAGlance(tour.slug) && (
              <aside
                aria-labelledby="trip-at-a-glance"
                className="mt-4 rounded-xl border border-primary/30 bg-primary/5 p-5"
              >
                <h3 id="trip-at-a-glance" className="eyebrow text-primary">
                  Trip at a glance
                </h3>
                <p className="mt-2 text-base leading-relaxed text-foreground">{tourAtAGlance(tour.slug)}</p>
              </aside>
            )}
            <div className="mt-4 space-y-4 text-sm text-foreground/85 leading-relaxed bg-card p-6 rounded-xl border border-border">
              {tour.description.split('\n\n').map((para, i) => (
                <p key={i}>{para}</p>
              ))}
            </div>
          </section>

          {landingPagesForTour(tour.slug).length > 0 && (
            <nav aria-label="Travel guides for this tour" className="mt-4 flex flex-wrap gap-3">
              {landingPagesForTour(tour.slug).map((page) => (
                <a
                  key={page.slug}
                  href={`/${page.slug}`}
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                    e.preventDefault();
                    onNavigate(`/${page.slug}`);
                  }}
                  className="inline-flex items-center gap-2 rounded-lg border border-primary/30 bg-primary/5 px-4 py-2.5 text-sm font-medium text-primary hover:bg-primary/10"
                >
                  <BookOpen className="size-4 shrink-0" aria-hidden="true" />
                  {page.heading}: travel guide &amp; FAQ
                  <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
                </a>
              ))}
            </nav>
          )}

          <TourTravelAdviceNote advice={tourTravelAdvice(tour.slug)} />

          {/* Day by Day Itinerary Section */}
          {tour.daysList && tour.daysList.length > 0 && (
            <section id="itinerary-section" className="mt-12">
              <div className="flex items-center justify-between gap-4 mb-4">
                <div>
                  <h2 className="text-2xl font-display font-bold text-foreground">
                    Day by day itinerary
                  </h2>
                  <span className="text-xs text-muted-foreground">
                    {tour.daysList.length} days of curated experiences
                  </span>
                </div>
                <button
                  type="button"
                  onClick={toggleAllDays}
                  className="rounded-md border border-input bg-card px-3 py-1.5 text-xs font-semibold text-foreground shadow-sm hover:bg-muted transition-colors cursor-pointer"
                >
                  {allExpanded ? 'Collapse all' : 'Expand all'}
                </button>
              </div>

              <div className="space-y-3">
                {tour.daysList.map((day) => {
                  const isOpen = !!expandedDays[day.day_number];
                  const isMapHighlighted = selectedMapDay === day.day_number;
                  if (story) {
                    return (
                      <TourStoryDay
                        key={day.id}
                        day={day}
                        story={story}
                        isOpen={isOpen}
                        isHighlighted={isMapHighlighted}
                        onToggle={() => toggleDay(day.day_number)}
                        onShowOnMap={() => {
                          setSelectedMapDay(day.day_number);
                          const mapEl = document.getElementById('tour-route-map');
                          if (mapEl) scrollToSection(mapEl);
                        }}
                      />
                    );
                  }
                  return (
                    <div
                      key={day.id}
                      id={`itinerary-day-${day.day_number}`}
                      className={`overflow-hidden rounded-lg border transition-colors ${
                        isMapHighlighted
                          ? 'border-primary bg-primary/5 ring-1 ring-primary'
                          : isOpen
                          ? 'border-primary/40 bg-success-soft/30'
                          : 'border-border bg-card'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between p-3.5 sm:p-4 transition-colors gap-3 hover:bg-muted/30">
                        <button
                          type="button"
                          onClick={() => toggleDay(day.day_number)}
                          aria-expanded={isOpen}
                          aria-controls={`itinerary-day-${day.day_number}-body`}
                          className="flex flex-1 items-center gap-3 min-w-0 text-left cursor-pointer group"
                        >
                          <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground group-hover:scale-105 transition-transform">
                            {day.day_number}
                          </span>
                          <span className="font-display font-bold text-base text-foreground truncate group-hover:text-primary transition-colors">
                            {day.title}
                          </span>
                        </button>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedMapDay(day.day_number);
                              const mapEl = document.getElementById('tour-route-map');
                              if (mapEl) scrollToSection(mapEl);
                            }}
                            className="text-[0.68rem] text-primary hover:underline font-semibold flex items-center gap-1 hidden sm:inline-flex px-2 py-0.5 rounded bg-primary/10 cursor-pointer"
                          >
                            <MapPin className="size-3" />
                            <span>View on Map</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleDay(day.day_number)}
                            aria-label={isOpen ? `Collapse Day ${day.day_number}` : `Expand Day ${day.day_number}`}
                            className="p-1 text-muted-foreground hover:text-foreground transition-colors cursor-pointer rounded"
                          >
                            {isOpen ? (
                              <ChevronUp className="size-4 shrink-0" />
                            ) : (
                              <ChevronDown className="size-4 shrink-0" />
                            )}
                          </button>
                        </div>
                      </div>

                      {isOpen && (
                        <div
                          id={`itinerary-day-${day.day_number}-body`}
                          className="border-t border-border/60 p-4 pt-3 text-sm text-foreground/85 leading-relaxed bg-background/50 space-y-3"
                        >
                          {day.body.split('\n\n').map((line, idx) => (
                            <p key={idx} className="last:mb-0">
                              {line}
                            </p>
                          ))}

                          <div className="pt-2 border-t border-border/40 flex items-center justify-between text-xs">
                            <span className="text-muted-foreground text-[0.7rem]">
                              Day {day.day_number} of {tour.daysList?.length}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedMapDay(day.day_number);
                                const mapEl = document.getElementById('tour-route-map');
                                if (mapEl) scrollToSection(mapEl);
                              }}
                              className="inline-flex items-center gap-1 text-primary hover:text-primary/80 font-bold text-[0.72rem] cursor-pointer"
                            >
                              <MapPin className="size-3.5" />
                              <span>Pinpoint Day {day.day_number} on Interactive Map</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Photo Gallery Grid */}
          {tour.gallery && tour.gallery.length > 0 && (
            <section className="mt-12">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-2xl font-display font-bold text-foreground">
                  Tour gallery
                </h2>
                <span className="text-xs text-muted-foreground">
                  {tour.gallery.length} authentic photos
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                {tour.gallery.slice(0, 8).map((img, i) => (
                  <div
                    key={`${img}-${i}`}
                    onClick={() => setLightboxIndex(i)}
                    className="group relative aspect-4/3 overflow-hidden rounded-lg bg-muted cursor-pointer shadow-sm hover:shadow-md transition-shadow"
                  >
                    <img
                      src={img}
                      alt={tourGalleryAlt(tour, img, i)}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        const target = e.currentTarget;
                        const fallback = getTourFallbackImage(tour);
                        if (!target.src.endsWith(fallback)) {
                          target.src = fallback;
                        }
                      }}
                      className="size-full object-cover transition-transform duration-500 group-hover:scale-110"
                    />
                    <div className="absolute inset-0 bg-ink/20 opacity-0 group-hover:opacity-100 transition-opacity" />
                    {i === 7 && tour.gallery.length > 8 && (
                      <div className="absolute inset-0 flex items-center justify-center bg-ink/55 text-background font-semibold text-xs sm:text-sm backdrop-blur-[1px]">
                        +{tour.gallery.length - 8} more photos
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Inclusions & Exclusions */}
          <section id="inclusions-section" className="mt-12 grid gap-6 sm:grid-cols-2">
            {/* What's Included */}
            <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
              <div className="flex items-center gap-2 mb-4 text-primary">
                <ShieldCheck className="size-5" />
                <h3 className="font-display text-lg font-bold text-foreground">What's included</h3>
              </div>
              <ul className="space-y-2.5 text-xs sm:text-sm text-foreground/85">
                {tour.includes.map((inc, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-success/20 text-success mt-0.5">
                      <Check className="size-3" />
                    </span>
                    <span>{inc}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Not Included */}
            <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
              <div className="flex items-center gap-2 mb-4 text-muted-foreground">
                <HelpCircle className="size-5" />
                <h3 className="font-display text-lg font-bold text-foreground">Not included</h3>
              </div>
              <ul className="space-y-2.5 text-xs sm:text-sm text-muted-foreground">
                {tour.excludes.map((exc, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground mt-0.5">
                      <X className="size-3" />
                    </span>
                    <span>{exc}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <DayTourGuideSection tourSlug={tour.slug} onNavigate={onNavigate} />

          <SultanahmetComparison tourSlug={tour.slug} onNavigate={onNavigate} />

          {/* Traveler Reviews & Rating System Section */}
          <TourReviewsSection
            tourSlug={tour.slug}
            tourTitle={tour.title}
            tourHeroImage={tour.hero_image}
          />

          {/* Frequently Asked Questions Accordion */}
          <div id="faq-accordion-section">
            <FAQAccordion
              items={faqItems}
              title="Frequently Asked Questions"
              subtitle={`Everything you need to know about ${tour.title}, accommodation options, group dynamics, and planning your arrival.`}
              badge="Traveler Inquiries"
              onOpenInquiry={() => setInquiryOpen(true)}
            />
          </div>
        </div>

        {/* Right Column: Floating Booking & Departure Selector Card */}
        <div className="lg:sticky lg:top-[calc(6rem+var(--sale-bar))] h-fit min-w-0">
          <div className="rounded-xl border border-border bg-card p-6 shadow-xl space-y-6 min-w-0">
            <div>
              <span className="eyebrow text-primary">
                {tour.departure_days ? `Guaranteed · ${tour.departure_days}` : 'Guaranteed Departures'}
              </span>
              <div className="mt-2 flex items-baseline justify-between">
                <div>
                  {deal ? (
                    <span className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <span className="rounded-md bg-cta px-2 py-0.5 font-bold uppercase tracking-wider text-cta-foreground">
                        {deal.percentOff}% off
                      </span>
                      <span className="tabular-nums">
                        <span className="sr-only">Was </span>
                        <s>{formatPrice(deal.originalCents, tour.currency)}</s>
                      </span>
                    </span>
                  ) : (
                    <span className="text-xs uppercase tracking-wider text-muted-foreground">From</span>
                  )}
                  <div className={`font-display text-3xl font-bold ${deal ? 'text-cta' : 'text-primary'}`}>
                    {deal && <span className="sr-only">Now </span>}
                    {formatPrice(basePricePerPersonCents, tour.currency)}
                    <span className="text-xs font-normal text-muted-foreground ml-1">/ person</span>
                  </div>
                </div>
                <span className="text-xs font-semibold text-success inline-flex items-center gap-1">
                  <Check className="size-3.5" />
                  <span>{cardPayment.available ? 'Instant Confirmation' : 'Reply within 24 hours'}</span>
                </span>
              </div>

              {deal && (
                <p className="mt-2 text-xs font-semibold text-cta">
                  You save {formatPrice(deal.savingsCents, tour.currency)} per person. Book by {SALE.bookByLabel}.{' '}
                  <a
                    href="/deals"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate('/deals');
                    }}
                    className="underline underline-offset-2 hover:text-cta/80"
                  >
                    See all deals
                  </a>
                </p>
              )}

              {saleOnOtherDates && (
                <p className="mt-2 text-xs font-semibold text-cta">
                  This date is at the full price. Get {SALE.percentOff}% off {SALE_TERMS}.
                </p>
              )}

              {/* Rating Reassurance in booking card (only with real reviews) */}
              {ratingStats.totalReviews > 0 && (
              <div className="mt-2.5 flex items-center justify-between border-t border-border/60 pt-2 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    const el = document.getElementById('reviews-section');
                    if (el) scrollToSection(el);
                  }}
                  className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-primary transition-colors cursor-pointer"
                >
                  <StarRating rating={ratingStats.averageRating} size="xs" />
                  <span className="font-bold text-foreground text-[0.7rem]">
                    {ratingStats.averageRating.toFixed(1)}
                  </span>
                  <span className="text-[0.65rem] text-muted-foreground underline decoration-dotted">
                    ({ratingStats.totalReviews} reviews)
                  </span>
                </button>
                <span className="text-[0.65rem] font-medium text-success">
                  {ratingStats.percentRecommended}% recommended
                </span>
              </div>
              )}
            </div>

            {/* Departure Date Selector: Interactive Calendar for Day Tours, Dropdown for Multi-day */}
            {isDayTour ? (
              <DayTourCalendarPicker
                departures={availableDepartures}
                selectedDepartureId={selectedDeparture?.id}
                onSelectDeparture={(depId) => setSelectedDepartureId(depId)}
                currency={tour.currency}
                label="Choose Tour Date"
                departureTime={selectedDepartureTime || undefined}
                timezoneOffsetMinutes={tourTzOffsetMinutes}
                compact
              />
            ) : (
              <DepartureDropdown
                departures={availableDepartures}
                selectedDepartureId={selectedDeparture?.id}
                onSelectDeparture={(depId) => setSelectedDepartureId(depId)}
                currency={tour.currency}
                label="Select Departure Date"
                departureSchedule={tour.departure_days}
              />
            )}

            {/* Passenger & Ticket Selection: Adults & Tiered Group Pricing for Day Tours, Rooming Selector for Multi-day */}
            {isDayTour ? (
              <DayTourPricingSelector
                baseAdultPriceCents={basePricePerPersonCents}
                passengers={passengers}
                onChangePassengers={(count) => setPassengers(Math.min(Math.max(1, availableSeats), count))}
                currency={tour.currency}
                maxPax={Math.max(1, availableSeats)}
              />
            ) : (
              <>
                {/* Number of Passengers Counter */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Number of Travellers
                    </label>
                    <span className={`text-[0.68rem] font-semibold ${availableSeats <= 3 ? 'text-amber-700 dark:text-amber-400' : 'text-muted-foreground'}`}>
                      {availableSeats > 0 ? `${availableSeats} spot${availableSeats === 1 ? '' : 's'} left` : 'Sold out'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg border border-border bg-background p-2">
                    <span className="text-sm font-medium pl-2">
                      {passengers} {passengers === 1 ? 'Guest' : 'Guests'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setPassengers(Math.max(1, passengers - 1))}
                        disabled={passengers <= 1}
                        className="size-7 rounded border border-border bg-card text-foreground font-bold hover:bg-muted disabled:opacity-40 cursor-pointer flex items-center justify-center"
                      >
                        -
                      </button>
                      <span className="w-6 text-center text-sm font-bold">{passengers}</span>
                      <button
                        type="button"
                        onClick={() => setPassengers(Math.min(availableSeats, passengers + 1))}
                        disabled={passengers >= availableSeats || availableSeats <= 0}
                        className="size-7 rounded border border-border bg-card text-foreground font-bold hover:bg-muted disabled:opacity-40 cursor-pointer flex items-center justify-center"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>

                {/* Rooming Type Selector (Chosen after travellers count) */}
                <RoomingSelector
                  passengers={passengers}
                  basePricePerPersonCents={basePricePerPersonCents}
                  currency={tour.currency}
                  singleSupplementPercent={singleSupplementPercent}
                  singleSupplementCents={tour.single_supplement_cents}
                  policyNotes={tour.room_policy_notes}
                  selections={roomSelections}
                  onChange={setRoomSelections}
                />
              </>
            )}

            {/* Payment Plan & Installments Selector (only for instant-bookable departures > 7 days out) */}
            {bookingCutoff.instantBookingAllowed && availableSeats > 0 && (
              <div className="border-t border-border pt-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <CalendarClock className="size-3.5 text-primary" />
                    <span>Payment Option</span>
                  </label>
                  {bookingCutoff.cutoffDate && (
                    <span className="text-[0.65rem] text-muted-foreground">
                      {isDayTour ? '48h Cutoff' : 'Cutoff'}: {formatCutoffDeadline(bookingCutoff)}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={!installmentEligibility.eligible}
                    onClick={() => installmentEligibility.eligible && setPaymentPlan('deposit_installments')}
                    className={`rounded-lg border p-2.5 text-left transition-all cursor-pointer ${
                      activePaymentBreakdown.paymentPlan === 'deposit_installments'
                        ? 'border-primary bg-primary/5 ring-1 ring-primary'
                        : 'border-border bg-background hover:bg-muted/40'
                    }`}
                  >
                    <span className="block text-xs font-bold text-foreground">10% + Installments</span>
                    <span className="block text-[0.68rem] text-muted-foreground mt-0.5">
                      {formatExactCurrency(depositPreview.chargeNowCents, tour.currency)} {cardPayment.available ? 'today' : 'first'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentPlan('full_pay')}
                    className={`rounded-lg border p-2.5 text-left transition-all cursor-pointer ${
                      activePaymentBreakdown.paymentPlan === 'full_pay'
                        ? 'border-primary bg-primary/5 ring-1 ring-primary'
                        : 'border-border bg-background hover:bg-muted/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-bold text-foreground">Pay in Full</span>
                      {isMultiDay && fullPayPreview.fullPayDiscountPercent > 0 && (
                        <span className="inline-flex items-center gap-0.5 text-[0.58rem] font-bold uppercase text-emerald-700 dark:text-emerald-300 bg-emerald-500/15 px-1.5 py-0.5 rounded">
                          <Sparkles className="size-2.5" /> -5%
                        </span>
                      )}
                    </div>
                    <span className="block text-[0.68rem] text-muted-foreground mt-0.5">
                      {formatExactCurrency(fullPayPreview.netTotalCents, tour.currency)}
                    </span>
                  </button>
                </div>

                {activePaymentBreakdown.paymentPlan === 'deposit_installments' && installmentEligibility.eligible && (
                  <div className="rounded-lg border border-border/80 bg-paper/50 p-2.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[0.68rem] font-semibold text-foreground">
                        Split remaining 90%:
                      </span>
                      <div className="flex items-center gap-1">
                        {([1, 2, 3, 4] as InstallmentTerms[]).map((termCount) => {
                          const allowed = termCount <= installmentEligibility.maxAllowedTerms;
                          return (
                            <button
                              key={termCount}
                              type="button"
                              disabled={!allowed}
                              onClick={() => allowed && setInstallmentTerms(termCount)}
                              className={`px-2 py-0.5 rounded text-[0.68rem] font-bold border transition-colors ${
                                !allowed
                                  ? 'bg-muted/50 text-muted-foreground/40 border-border/50 cursor-not-allowed line-through'
                                  : activePaymentBreakdown.installmentTerms === termCount
                                  ? 'bg-primary text-primary-foreground border-primary cursor-pointer'
                                  : 'bg-background text-foreground border-border hover:bg-muted cursor-pointer'
                              }`}
                            >
                              {termCount}x
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div className="space-y-1">
                      {depositPreview.installmentSchedule.map((inst) => (
                        <div key={inst.installmentNumber} className="flex items-center justify-between text-[0.68rem] text-muted-foreground">
                          <span>
                            #{inst.installmentNumber}/{inst.totalInstallments} · Due {formatShortUtcDate(inst.dueDate)}
                          </span>
                          <span className="font-mono font-semibold text-foreground">
                            {formatExactCurrency(inst.amountCents, inst.currency)}
                          </span>
                        </div>
                      ))}
                    </div>
                    <p className="text-[0.64rem] text-muted-foreground">
                      Final installment due 7 days before departure (cutoff date).
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Total Summary */}
            <div className="border-t border-border pt-4">
              {isDayTour ? (
                <>
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>
                      {passengers} {passengers === 1 ? 'Adult' : 'Adults'} @ {formatPrice(dayTourPricing.pricePerPersonCents, tour.currency)}
                    </span>
                    <span className={selectedDeparture?.season_label ? 'font-semibold text-indigo-700 dark:text-indigo-300' : ''}>
                      {selectedDeparture?.season_label
                        ? selectedDeparture.season_label
                        : dayTourPricing.isGroupDiscountApplied
                        ? `${dayTourPricing.discountPercent}% Group Rate`
                        : 'Adult Base Fare'}
                    </span>
                  </div>
                  {dayTourPricing.isGroupDiscountApplied && (
                    <div className="flex items-center justify-between text-xs text-emerald-600 dark:text-emerald-400 mt-1 font-medium">
                      <span>Group Discount ({dayTourPricing.tierLabel})</span>
                      <span>-{formatPrice(dayTourPricing.totalSavingsCents, tour.currency)}</span>
                    </div>
                  )}
                  <div className="mt-2 flex items-baseline justify-between border-t border-border/50 pt-2">
                    <span className="text-sm font-semibold text-foreground">Estimated Total</span>
                    <span className="font-display text-2xl font-bold text-primary">
                      {formatPrice(activePaymentBreakdown.netTotalCents, tour.currency)}
                    </span>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>{passengers} x {formatPrice(basePricePerPersonCents, tour.currency)}</span>
                    <span className={selectedDeparture?.season_label ? 'font-semibold text-indigo-700 dark:text-indigo-300' : ''}>
                      {selectedDeparture?.season_label || 'Departure Rate'}
                    </span>
                  </div>
                  {totalSupplementCents > 0 && (
                    <div className="flex items-center justify-between text-xs text-amber-700 dark:text-amber-400 mt-1 font-medium">
                      <span>Single Supplement ({singleRoomsCount} room{singleRoomsCount > 1 ? 's' : ''} @ +{singleSupplementPercent}%)</span>
                      <span>+{formatPrice(totalSupplementCents, tour.currency)}</span>
                    </div>
                  )}
                  {bookingCutoff.instantBookingAllowed && activePaymentBreakdown.fullPayDiscountCents > 0 && (
                    <div className="flex items-center justify-between text-xs text-emerald-600 dark:text-emerald-400 mt-1 font-medium">
                      <span>Pay-in-Full Discount (5%)</span>
                      <span>-{formatPrice(activePaymentBreakdown.fullPayDiscountCents, tour.currency)}</span>
                    </div>
                  )}
                  <div className="mt-2 flex items-baseline justify-between border-t border-border/50 pt-2">
                    <span className="text-sm font-semibold text-foreground">Estimated Total</span>
                    <span className="font-display text-2xl font-bold text-primary">
                      {formatPrice(activePaymentBreakdown.netTotalCents, tour.currency)}
                    </span>
                  </div>
                </>
              )}

              {bookingCutoff.instantBookingAllowed && availableSeats > 0 && (
                <div className="mt-2 flex items-center justify-between rounded-md bg-primary/5 px-2.5 py-1.5 text-xs">
                  <span className="font-medium text-foreground">
                    {activePaymentBreakdown.paymentPlan === 'full_pay' ? `${paymentLabel} (Full Pay):` : `${paymentLabel} (10% Deposit):`}
                  </span>
                  <span className="font-mono font-bold text-primary">
                    {formatExactCurrency(activePaymentBreakdown.chargeNowCents, tour.currency)}
                  </span>
                </div>
              )}
            </div>

            {/* Booking Cutoff Notice (48h for Day Tours, 7 days for Multi-Day Tours -> Inquiry Only) */}
            {bookingCutoff.inquiryOnly && (
              <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200 space-y-1">
                <div className="flex items-center gap-1.5 font-bold">
                  <Clock className="size-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span>Within {bookingCutoff.cutoffLabel} · Inquiry Only</span>
                </div>
                <p className="text-[0.72rem] leading-relaxed text-amber-900/90 dark:text-amber-200/90">
                  Online booking closes {bookingCutoff.cutoffWindowText}
                  {bookingCutoff.cutoffDate ? ` (${formatCutoffDeadline(bookingCutoff)})` : ''}.
                  Please send an inquiry so our operations desk can confirm last-minute availability.
                </p>
              </div>
            )}

            {/* Booking & Inquiry Buttons */}
            <div className="space-y-2.5">
              {bookingCutoff.inquiryOnly ? (
                <button
                  type="button"
                  onClick={() => setInquiryOpen(true)}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-amber-600 py-3 text-sm font-bold text-white shadow hover:bg-amber-700 transition-colors cursor-pointer"
                >
                  <MessageSquare className="size-4" />
                  <span>Contact Us to Inquire</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={availableSeats <= 0 || isSelectedDatePast}
                    onClick={() => {
                      if (isSelectedDatePast || !bookingCutoff.instantBookingAllowed) return;
                      onBookTour(
                        tour.slug,
                        selectedDeparture?.id,
                        Math.min(passengers, availableSeats),
                        isDayTour ? [] : roomSelections.slice(0, Math.min(passengers, availableSeats)),
                        chosenPlan,
                        chosenTerms
                      );
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-cta py-3.5 text-sm font-bold text-cta-foreground shadow-sm hover:bg-cta/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  >
                    <span>
                      {isSelectedDatePast
                        ? 'Past Date Unavailable'
                        : availableSeats <= 0
                        ? 'Departure Sold Out'
                        : 'Book This Tour'}
                    </span>
                    {availableSeats > 0 && !isSelectedDatePast && <ArrowRight className="size-4" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => setInquiryOpen(true)}
                    className="w-full rounded-md border border-input bg-background py-2.5 text-xs font-semibold text-foreground hover:bg-muted transition-colors cursor-pointer"
                  >
                    Inquire or request custom dates
                  </button>
                </>
              )}
            </div>

            {/* Highlights guarantee */}
            <div className="border-t border-border pt-4 space-y-2 text-[0.7rem] text-muted-foreground">
              <div className="flex items-center gap-2">
                <Check className="size-3.5 text-success shrink-0" />
                <span>Small group guarantee (avg. 6–8 guests, max 10 guests)</span>
              </div>
              <div className="flex items-center gap-2">
                <Check className="size-3.5 text-success shrink-0" />
                <span>100% licensed local guide</span>
              </div>
              <div className="flex items-center gap-2">
                <Check className="size-3.5 text-success shrink-0" />
                <span>
                  {isDayTour
                    ? `${cardPayment.available ? 'Instant' : 'Online'} booking open until 48 hours before departure`
                    : `${cardPayment.available ? 'Instant' : 'Online'} booking open until 7 days before departure`}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Lightbox Modal */}
      {lightboxIndex !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/90 p-4 backdrop-blur-md">
          <button
            onClick={() => setLightboxIndex(null)}
            className="absolute right-6 top-6 text-background/80 hover:text-background p-2 rounded-full cursor-pointer"
          >
            <X className="size-6" />
          </button>

          <button
            onClick={() =>
              setLightboxIndex(
                (lightboxIndex - 1 + tour.gallery.length) % tour.gallery.length
              )
            }
            className="absolute left-4 top-1/2 -translate-y-1/2 text-background/80 hover:text-background p-2 rounded-full bg-ink/50 cursor-pointer"
          >
            <ChevronLeft className="size-8" />
          </button>

          <img
            src={tour.gallery[lightboxIndex]}
            alt={tourGalleryAlt(tour, tour.gallery[lightboxIndex], lightboxIndex)}
            referrerPolicy="no-referrer"
            onError={(e) => {
              const target = e.currentTarget;
              const fallback = getTourFallbackImage(tour);
              if (!target.src.endsWith(fallback)) {
                target.src = fallback;
              }
            }}
            className="max-h-[85vh] max-w-[90vw] object-contain rounded-lg shadow-2xl"
          />

          <button
            onClick={() =>
              setLightboxIndex((lightboxIndex + 1) % tour.gallery.length)
            }
            className="absolute right-4 top-1/2 -translate-y-1/2 text-background/80 hover:text-background p-2 rounded-full bg-ink/50 cursor-pointer"
          >
            <ChevronRight className="size-8" />
          </button>
        </div>
      )}

      {/* Journal posts for this tour */}
      <TourJournalLinks tourSlug={tour.slug} onNavigate={onNavigate} />

      {/* Related Tours */}
      <section className="container-page mt-16 pt-16 border-t border-border">
        <div className="flex items-end justify-between mb-8">
          <div>
            <p className="eyebrow text-primary">Discover More</p>
            <h2 className="text-3xl font-display font-bold text-foreground">
              You might also like
            </h2>
          </div>
        </div>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {relatedTours.map((rt) => (
            <TourCard key={rt.id} tour={rt} onSelect={onSelectTour} />
          ))}
        </div>
      </section>

      {/* Inquiry Dialog */}
      <InquiryModal
        tour={tour}
        isOpen={inquiryOpen}
        onClose={() => setInquiryOpen(false)}
        initialTravelDate={selectedDeparture?.start_date}
        initialGuests={passengers}
        cutoffNotice={bookingCutoff.inquiryOnly ? bookingCutoff.reason : undefined}
        cutoffLabel={bookingCutoff.cutoffLabel}
      />

      {/* Social Card & Share Modal */}
      <ShareTourModal
        tour={tour}
        isOpen={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
        ratingStats={ratingStats}
      />
    </div>
  );
};
