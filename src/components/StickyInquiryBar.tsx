import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  MapPin,
  Calendar,
  Clock,
  Users,
  Mail,
  Send,
  Check,
  ChevronDown,
  ChevronUp,
  X,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Compass,
  Route,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useOptionalTours } from '../context/ToursContext';
import {
  TOURS_DATA,
  DESTINATION_COUNTRIES,
  Tour,
  tourMatchesCountry,
  filterUpcomingDepartures,
  getTodayIsoDate,
} from '../data/toursData';
import { sendInquiryNotification } from '../utils/bookingNotifications';

interface StickyInquiryBarProps {
  onSuccess?: (inquiryId: string) => void;
}

const ANY_DESTINATION_VALUE = 'Any Destination / Flexible';
const ANY_TRIP_VALUE = '';

const DURATION_OPTIONS = [
  '7–10 Days (Recommended)',
  '3–5 Days (Short Break)',
  '10–14 Days (Grand Journey)',
  '14+ Days (In-Depth Odyssey)',
  '1 Day (Day Tour)',
  'Flexible Duration',
];

const PAX_OPTIONS = [
  '2 Travelers (Couple / Friends)',
  '1 Solo Traveler',
  '3–4 Travelers (Small Group / Family)',
  '5–8 Travelers (Private Pod)',
  '9–12 Travelers (Max Boutique Group)',
];

type DropdownKey = 'destination' | 'trip' | 'dates' | 'duration' | 'pax' | null;

interface DynamicSeasonOption {
  label: string;
  shortLabel: string;
}

function buildDynamicDateOptions(referenceNow: Date = new Date()): DynamicSeasonOption[] {
  const year = referenceNow.getFullYear();
  const month = referenceNow.getMonth(); // 0 = Jan ... 11 = Dec

  // Season index: 0 = Spring (Mar-May), 1 = Summer (Jun-Aug), 2 = Autumn (Sep-Nov), 3 = Winter (Dec-Feb)
  let currentSeasonIdx: number;
  let seasonYear = year;

  if (month >= 2 && month <= 4) {
    currentSeasonIdx = 0;
  } else if (month >= 5 && month <= 7) {
    currentSeasonIdx = 1;
  } else if (month >= 8 && month <= 10) {
    currentSeasonIdx = 2;
  } else {
    currentSeasonIdx = 3;
    // If Jan or Feb, winter started in Dec of the previous calendar year
    if (month <= 1) {
      seasonYear = year - 1;
    }
  }

  const seasons: DynamicSeasonOption[] = [];
  for (let offset = 0; offset < 5; offset += 1) {
    const idx = (currentSeasonIdx + offset) % 4;
    const yearDelta = Math.floor((currentSeasonIdx + offset) / 4);
    const y = seasonYear + yearDelta;

    if (idx === 0) {
      seasons.push({
        label: `Spring ${y} (Mar – May)`,
        shortLabel: `Spring ${y}`,
      });
    } else if (idx === 1) {
      seasons.push({
        label: `Summer ${y} (Jun – Aug)`,
        shortLabel: `Summer ${y}`,
      });
    } else if (idx === 2) {
      seasons.push({
        label: `Autumn ${y} (Sep – Nov)`,
        shortLabel: `Autumn ${y}`,
      });
    } else {
      const nextY = y + 1;
      if (offset === 0 && month <= 1) {
        seasons.push({
          label: `Winter ${nextY} (Jan – Feb)`,
          shortLabel: `Winter ${nextY}`,
        });
      } else {
        seasons.push({
          label: `Winter ${y}/${nextY} (Dec – Feb)`,
          shortLabel: `Winter ${y}/${nextY}`,
        });
      }
    }
  }

  return [
    ...seasons,
    {
      label: 'Flexible Dates (Next 3–6 Months)',
      shortLabel: 'Flexible Dates',
    },
  ];
}

function formatIsoDateShort(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatTripDurationLabel(tour: Tour): string {
  if (tour.tour_type === 'day') {
    return tour.duration_hours ? `${tour.duration_hours} Hours` : 'Day Tour';
  }
  return `${tour.days} ${tour.days === 1 ? 'Day' : 'Days'}`;
}

export const StickyInquiryBar: React.FC<StickyInquiryBarProps> = ({ onSuccess }) => {
  const { user, addMessage } = useAuth();
  const toursCtx = useOptionalTours();
  const allTours = toursCtx?.tours ?? TOURS_DATA;

  const publishedTours = useMemo(
    () => allTours.filter((t) => t.is_published !== false),
    [allTours]
  );

  // Build real destination list with matching trips under each destination
  const destinationGroups = useMemo(() => {
    const groups: Array<{ name: string; continent: string; trips: Tour[] }> = [];
    const matchedCountryNames = new Set<string>();

    DESTINATION_COUNTRIES.forEach((country) => {
      const matching = publishedTours
        .filter((tour) => tourMatchesCountry(tour, country.name))
        .sort((a, b) => {
          if (a.tour_type !== b.tour_type) return a.tour_type === 'multi_day' ? -1 : 1;
          if (a.is_featured !== b.is_featured) return a.is_featured ? -1 : 1;
          return a.title.localeCompare(b.title);
        });

      if (matching.length > 0) {
        groups.push({
          name: country.name,
          continent: country.continent,
          trips: matching,
        });
        matchedCountryNames.add(country.name.toLowerCase());
      }
    });

    // Include any published tour country not covered in DESTINATION_COUNTRIES
    const extraCountries = new Map<string, Tour[]>();
    publishedTours.forEach((tour) => {
      (tour.countries || []).forEach((countryName) => {
        const key = countryName.trim().toLowerCase();
        if (!key || key === 'turkey' || matchedCountryNames.has(key)) return;
        const list = extraCountries.get(countryName.trim()) || [];
        if (!list.some((t) => t.id === tour.id)) {
          list.push(tour);
        }
        extraCountries.set(countryName.trim(), list);
      });
    });

    extraCountries.forEach((trips, name) => {
      groups.push({ name, continent: 'Worldwide', trips });
    });

    return groups;
  }, [publishedTours]);

  const defaultDestination = useMemo(() => {
    const turkiye = destinationGroups.find((g) => g.name.toLowerCase() === 'türkiye');
    return turkiye?.name || destinationGroups[0]?.name || ANY_DESTINATION_VALUE;
  }, [destinationGroups]);

  // Dynamic date options calculated against current date
  const todayIso = useMemo(() => getTodayIsoDate(new Date()), []);
  const dynamicDateOptions = useMemo(() => buildDynamicDateOptions(new Date()), []);

  // Form states
  const [destination, setDestination] = useState<string>(defaultDestination);
  const [selectedTripSlug, setSelectedTripSlug] = useState<string>(ANY_TRIP_VALUE);
  const [dates, setDates] = useState<string>(
    () => dynamicDateOptions[0]?.label || 'Flexible Dates (Next 3–6 Months)'
  );
  const [customDateIso, setCustomDateIso] = useState<string>('');
  const [duration, setDuration] = useState<string>('7–10 Days (Recommended)');
  const [pax, setPax] = useState<string>('2 Travelers (Couple / Friends)');
  const [email, setEmail] = useState<string>(user?.email || '');

  // UI Dropdown controls
  const [activeDropdown, setActiveDropdown] = useState<DropdownKey>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [referenceId, setReferenceId] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);

  // Sync signed-in user email if input is still empty
  useEffect(() => {
    if (user?.email && !email) {
      setEmail(user.email);
    }
  }, [user?.email, email]);

  // Trips available under the selected destination
  const tripsForDestination = useMemo(() => {
    if (destination === ANY_DESTINATION_VALUE) {
      return [...publishedTours].sort((a, b) => {
        if (a.tour_type !== b.tour_type) return a.tour_type === 'multi_day' ? -1 : 1;
        return a.title.localeCompare(b.title);
      });
    }
    const found = destinationGroups.find((g) => g.name === destination);
    return found ? found.trips : [];
  }, [destination, destinationGroups, publishedTours]);

  const multiDayTrips = useMemo(
    () => tripsForDestination.filter((t) => t.tour_type !== 'day'),
    [tripsForDestination]
  );

  const dayTrips = useMemo(
    () => tripsForDestination.filter((t) => t.tour_type === 'day'),
    [tripsForDestination]
  );

  const selectedTrip = useMemo(
    () => tripsForDestination.find((t) => t.slug === selectedTripSlug) || null,
    [tripsForDestination, selectedTripSlug]
  );

  // Real upcoming scheduled departure dates for the selected trip (filtered >= today)
  const upcomingTripDepartures = useMemo(() => {
    if (!selectedTrip?.departuresList?.length) return [];
    return filterUpcomingDepartures(selectedTrip.departuresList)
      .filter((dep) => dep.status !== 'sold_out')
      .slice(0, 6);
  }, [selectedTrip]);

  // Visibility / minimize controls
  const [isMinimized, setIsMinimized] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('atlas_inquiry_bar_minimized') === 'true';
    } catch {
      return false;
    }
  });

  const [isScrolled, setIsScrolled] = useState(false);
  const barRef = useRef<HTMLDivElement>(null);
  const emailInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 30);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Close dropdown on outside click or Escape key
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setActiveDropdown(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveDropdown(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const toggleDropdown = (key: Exclude<DropdownKey, null>) => {
    setActiveDropdown((prev) => (prev === key ? null : key));
  };

  const handleSelectDestination = (nextDest: string) => {
    setDestination(nextDest);
    setSelectedTripSlug(ANY_TRIP_VALUE);
    setDuration('7–10 Days (Recommended)');
    // Smooth 2-step flow: immediately open Trips under the chosen destination
    setActiveDropdown('trip');
  };

  const handleSelectTrip = (tour: Tour | null) => {
    if (!tour) {
      setSelectedTripSlug(ANY_TRIP_VALUE);
      setActiveDropdown(null);
      return;
    }
    setSelectedTripSlug(tour.slug);
    setDuration(
      tour.tour_type === 'day'
        ? tour.duration_hours
          ? `${tour.duration_hours} Hours (Day Tour)`
          : '1 Day (Day Tour)'
        : `${tour.days} Days`
    );
    setActiveDropdown(null);
  };

  const handleMinimizeToggle = () => {
    setIsMinimized((prev) => {
      const next = !prev;
      try {
        sessionStorage.setItem('atlas_inquiry_bar_minimized', String(next));
      } catch {
        // safe fallback
      }
      return next;
    });
  };

  const validateEmail = (val: string): boolean => {
    const trimmed = val.trim();
    const regex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!trimmed) {
      setEmailError('Please enter your email address');
      return false;
    }
    if (!regex.test(trimmed)) {
      setEmailError('Please enter a valid email address');
      return false;
    }
    setEmailError(null);
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setActiveDropdown(null);

    if (!validateEmail(email)) {
      emailInputRef.current?.focus();
      return;
    }

    setIsSubmitting(true);

    const ref = `AGT-${Math.floor(100000 + Math.random() * 900000)}`;
    const tripSummary = selectedTrip
      ? `${selectedTrip.title}${selectedTrip.code ? ` (${selectedTrip.code})` : ''}`
      : `Any / Custom Trip in ${destination}`;
    const destinationLabel = selectedTrip ? `${destination} — ${selectedTrip.title}` : destination;
    const inquiryBody = `Quick Bar Inquiry [${ref}] | Destination: ${destination} | Trip: ${tripSummary} | Preferred Dates: ${dates} | Duration: ${duration} | Travelers: ${pax}.`;
    const senderName = user?.name || email.trim().split('@')[0];

    try {
      addMessage({
        name: senderName,
        email: email.trim(),
        destination: destinationLabel,
        travelDate: dates,
        guests: pax,
        message: inquiryBody,
      });
    } catch (err) {
      console.error('Failed to save inquiry locally', err);
    }

    try {
      const stored = localStorage.getItem('atlas_general_inquiries');
      const list = stored ? JSON.parse(stored) : [];
      list.push({
        id: ref,
        email: email.trim(),
        destination,
        tripSlug: selectedTrip?.slug || null,
        tripTitle: selectedTrip?.title || 'Any / Custom Trip',
        dates,
        duration,
        pax,
        createdAt: new Date().toISOString(),
      });
      localStorage.setItem('atlas_general_inquiries', JSON.stringify(list));
    } catch (err) {
      console.error('Failed to store inquiry', err);
    }

    const delivery = await sendInquiryNotification({
      source: 'Sticky Route Planner Bar',
      name: senderName,
      email: email.trim(),
      destination: destinationLabel,
      travelDate: dates,
      guests: pax,
      message: inquiryBody,
    });

    setIsSubmitting(false);

    if (!delivery.delivered) {
      setEmailError('We could not send your message, so our team has not received it. Please try again, or email info@atlasglobaltours.com.');
      return;
    }

    setReferenceId(ref);
    setIsSuccess(true);
    if (onSuccess) onSuccess(ref);
  };

  const handleReset = () => {
    setIsSuccess(false);
    setReferenceId('');
    setEmailError(null);
  };

  const shortDestination =
    destination === ANY_DESTINATION_VALUE ? 'Any Destination' : destination;
  const shortTripLabel = selectedTrip ? selectedTrip.title : 'Any Trip / Custom';
  const shortDateLabel = dates.split('(')[0].trim();
  const shortDurationLabel = duration.split('(')[0].trim();
  const shortPaxLabel = pax.split('(')[0].trim();

  const fieldButtonClass = (isOpen: boolean) =>
    `w-full h-10 px-2.5 rounded-lg border text-left flex items-center justify-between gap-1.5 text-xs transition-all cursor-pointer ${
      isOpen
        ? 'border-primary ring-2 ring-primary/15 bg-card shadow-2xs'
        : 'border-border/80 bg-card/90 hover:bg-card hover:border-primary/40'
    }`;

  return (
    <div
      ref={barRef}
      data-sticky-header
      className={`hidden md:block sticky top-[72px] z-40 w-full transition-all duration-200 pointer-events-auto ${
        isScrolled ? 'opacity-98' : 'opacity-100'
      }`}
    >
      {isMinimized ? (
        <div className="border-b border-border bg-paper/95 backdrop-blur-md transition-colors py-1.5">
          <div className="container-page flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={handleMinimizeToggle}
              className="inline-flex items-center gap-2 font-medium text-foreground hover:text-primary transition-colors cursor-pointer group min-w-0"
            >
              <Compass className="size-3.5 text-primary shrink-0" />
              <span className="font-semibold text-ink shrink-0">Quick Trip Inquiry</span>
              <span className="text-muted-foreground truncate max-w-sm lg:max-w-xl">
                {shortDestination}
                {selectedTrip ? ` · ${selectedTrip.title}` : ''} · {shortDateLabel} · {shortPaxLabel}
              </span>
              <span className="text-[0.72rem] text-primary font-semibold underline underline-offset-2 ml-1 shrink-0">
                Expand
              </span>
            </button>

            <button
              type="button"
              onClick={handleMinimizeToggle}
              className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[0.72rem] font-semibold text-muted-foreground hover:text-ink hover:bg-muted transition-colors cursor-pointer shrink-0"
              title="Expand inquiry bar"
            >
              <span>Show</span>
              <ChevronDown className="size-3.5" />
            </button>
          </div>
        </div>
      ) : (
        <div className="border-b border-border bg-paper/95 backdrop-blur-md transition-colors">
          <div className="container-page py-2">
            {isSuccess ? (
              <div className="flex items-center justify-between gap-3 py-1.5 text-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-success-soft text-success">
                    <CheckCircle2 className="size-4" />
                  </div>
                  <div className="truncate">
                    <span className="font-semibold text-ink">
                      Inquiry Sent! (Ref: {referenceId})
                    </span>
                    <span className="hidden sm:inline text-muted-foreground ml-1.5">
                      Our team received your request for{' '}
                      <strong className="font-medium text-ink">
                        {selectedTrip ? selectedTrip.title : shortDestination}
                      </strong>{' '}
                      ({shortDateLabel}) and will reply to {email} within 12 hours.
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleReset}
                    className="text-primary hover:underline font-semibold text-xs cursor-pointer"
                  >
                    New inquiry
                  </button>
                  <button
                    type="button"
                    onClick={handleMinimizeToggle}
                    className="flex size-6 items-center justify-center rounded-full hover:bg-muted text-muted-foreground transition-colors cursor-pointer"
                    title="Minimize bar"
                    aria-label="Minimize bar"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
              </div>
            ) : (
              <form
                onSubmit={handleSubmit}
                noValidate
                className="flex flex-col lg:flex-row lg:items-center gap-2 lg:gap-1.5"
              >
                {/* Cascading Segments Grid */}
                <div className="grid grid-cols-3 lg:flex lg:flex-1 items-center gap-1.5 min-w-0">
                  {/* 1. Destination Selector */}
                  <div className="relative lg:w-[148px] xl:w-[162px] lg:shrink-0 min-w-0">
                    <button
                      type="button"
                      aria-expanded={activeDropdown === 'destination'}
                      onClick={() => toggleDropdown('destination')}
                      className={fieldButtonClass(activeDropdown === 'destination')}
                    >
                      <div className="flex items-center gap-1.5 min-w-0 flex-1">
                        <MapPin className="size-3.5 text-primary shrink-0" aria-hidden="true" />
                        <div className="min-w-0 truncate">
                          <span className="block text-[0.58rem] font-semibold uppercase tracking-wider text-muted-foreground leading-none">
                            Destination
                          </span>
                          <span className="mt-0.5 block font-semibold text-ink truncate text-[0.76rem] leading-tight">
                            {shortDestination}
                          </span>
                        </div>
                      </div>
                      <ChevronDown className="size-3.5 text-muted-foreground shrink-0" aria-hidden="true" />
                    </button>

                    {activeDropdown === 'destination' && (
                      <div className="absolute left-0 top-full mt-1.5 w-72 rounded-xl border border-border bg-card p-1.5 shadow-xl z-50 text-xs">
                        <div className="px-2.5 py-1.5 text-[0.65rem] font-bold uppercase tracking-wider text-muted-foreground border-b border-border/70 mb-1 flex items-center justify-between">
                          <span>1. Choose Destination</span>
                          <span className="font-normal normal-case tracking-normal text-[0.65rem]">
                            {destinationGroups.length} countries
                          </span>
                        </div>
                        <div className="max-h-64 overflow-y-auto space-y-0.5 pr-0.5">
                          <button
                            type="button"
                            onClick={() => handleSelectDestination(ANY_DESTINATION_VALUE)}
                            className={`w-full text-left px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                              destination === ANY_DESTINATION_VALUE
                                ? 'bg-secondary text-primary font-semibold'
                                : 'hover:bg-paper text-ink'
                            }`}
                          >
                            <span className="truncate">{ANY_DESTINATION_VALUE}</span>
                            <span className="text-[0.68rem] text-muted-foreground shrink-0 tabular-nums">
                              {publishedTours.length} trips
                            </span>
                          </button>

                          {destinationGroups.map((group) => {
                            const isSelected = destination === group.name;
                            return (
                              <button
                                key={group.name}
                                type="button"
                                onClick={() => handleSelectDestination(group.name)}
                                className={`w-full text-left px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                                  isSelected
                                    ? 'bg-secondary text-primary font-semibold'
                                    : 'hover:bg-paper text-ink'
                                }`}
                              >
                                <span className="truncate">{group.name}</span>
                                <span className="inline-flex items-center gap-1.5 shrink-0">
                                  <span className="text-[0.68rem] text-muted-foreground tabular-nums">
                                    {group.trips.length}{' '}
                                    {group.trips.length === 1 ? 'trip' : 'trips'}
                                  </span>
                                  {isSelected && (
                                    <Check className="size-3.5 text-primary shrink-0" />
                                  )}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* 2. Trip Selector (Filtered by Chosen Destination) */}
                  <div className="relative lg:flex-[1.55] min-w-0">
                    <button
                      type="button"
                      aria-expanded={activeDropdown === 'trip'}
                      onClick={() => toggleDropdown('trip')}
                      className={fieldButtonClass(activeDropdown === 'trip')}
                      title={selectedTrip ? selectedTrip.title : `Select a trip in ${shortDestination}`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0 flex-1">
                        <Route className="size-3.5 text-primary shrink-0" aria-hidden="true" />
                        <div className="min-w-0 truncate">
                          <span className="block text-[0.58rem] font-semibold uppercase tracking-wider text-muted-foreground leading-none">
                            Trip ({tripsForDestination.length})
                          </span>
                          <span className="mt-0.5 block font-semibold text-ink truncate text-[0.76rem] leading-tight">
                            {shortTripLabel}
                          </span>
                        </div>
                      </div>
                      <ChevronDown className="size-3.5 text-muted-foreground shrink-0" aria-hidden="true" />
                    </button>

                    {activeDropdown === 'trip' && (
                      <div className="absolute left-0 top-full mt-1.5 w-80 sm:w-96 rounded-xl border border-border bg-card p-1.5 shadow-xl z-50 text-xs">
                        <div className="px-2.5 py-1.5 text-[0.65rem] font-bold uppercase tracking-wider text-muted-foreground border-b border-border/70 mb-1 flex items-center justify-between gap-2">
                          <span className="truncate">2. Trips in {shortDestination}</span>
                          <span className="font-normal normal-case tracking-normal text-[0.65rem] shrink-0 tabular-nums">
                            {tripsForDestination.length} available
                          </span>
                        </div>
                        <div className="max-h-72 overflow-y-auto space-y-0.5 pr-0.5">
                          <button
                            type="button"
                            onClick={() => handleSelectTrip(null)}
                            className={`w-full text-left px-2.5 py-2 rounded-lg transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                              !selectedTripSlug
                                ? 'bg-secondary text-primary font-semibold'
                                : 'hover:bg-paper text-ink'
                            }`}
                          >
                            <span className="truncate">
                              Any Trip / Custom {shortDestination} Itinerary
                            </span>
                            {!selectedTripSlug && (
                              <Check className="size-3.5 text-primary shrink-0" />
                            )}
                          </button>

                          {multiDayTrips.length > 0 && (
                            <>
                              <div className="px-2.5 pt-2 pb-1 text-[0.62rem] font-bold uppercase tracking-wider text-muted-foreground">
                                Multi-Day Journeys ({multiDayTrips.length})
                              </div>
                              {multiDayTrips.map((tour) => {
                                const isSelected = selectedTripSlug === tour.slug;
                                return (
                                  <button
                                    key={tour.id}
                                    type="button"
                                    onClick={() => handleSelectTrip(tour)}
                                    className={`w-full text-left px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                                      isSelected
                                        ? 'bg-secondary text-primary font-semibold'
                                        : 'hover:bg-paper text-ink'
                                    }`}
                                  >
                                    <span className="truncate">{tour.title}</span>
                                    <span className="inline-flex items-center gap-1.5 shrink-0">
                                      <span className="text-[0.66rem] text-muted-foreground tabular-nums whitespace-nowrap">
                                        {formatTripDurationLabel(tour)}
                                      </span>
                                      {isSelected && (
                                        <Check className="size-3.5 text-primary shrink-0" />
                                      )}
                                    </span>
                                  </button>
                                );
                              })}
                            </>
                          )}

                          {dayTrips.length > 0 && (
                            <>
                              <div className="px-2.5 pt-2 pb-1 text-[0.62rem] font-bold uppercase tracking-wider text-muted-foreground">
                                Guided Day Tours ({dayTrips.length})
                              </div>
                              {dayTrips.map((tour) => {
                                const isSelected = selectedTripSlug === tour.slug;
                                return (
                                  <button
                                    key={tour.id}
                                    type="button"
                                    onClick={() => handleSelectTrip(tour)}
                                    className={`w-full text-left px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                                      isSelected
                                        ? 'bg-secondary text-primary font-semibold'
                                        : 'hover:bg-paper text-ink'
                                    }`}
                                  >
                                    <span className="truncate">{tour.title}</span>
                                    <span className="inline-flex items-center gap-1.5 shrink-0">
                                      <span className="text-[0.66rem] text-muted-foreground tabular-nums whitespace-nowrap">
                                        {formatTripDurationLabel(tour)}
                                      </span>
                                      {isSelected && (
                                        <Check className="size-3.5 text-primary shrink-0" />
                                      )}
                                    </span>
                                  </button>
                                );
                              })}
                            </>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* 3. Dynamic Dates Field (Always Current & Upcoming) */}
                  <div className="relative lg:flex-1 min-w-0">
                    <button
                      type="button"
                      aria-expanded={activeDropdown === 'dates'}
                      onClick={() => toggleDropdown('dates')}
                      className={fieldButtonClass(activeDropdown === 'dates')}
                    >
                      <div className="flex items-center gap-1.5 min-w-0 flex-1">
                        <Calendar className="size-3.5 text-primary shrink-0" aria-hidden="true" />
                        <div className="min-w-0 truncate">
                          <span className="block text-[0.58rem] font-semibold uppercase tracking-wider text-muted-foreground leading-none">
                            Dates
                          </span>
                          <span className="mt-0.5 block font-semibold text-ink truncate text-[0.76rem] leading-tight tabular-nums">
                            {shortDateLabel}
                          </span>
                        </div>
                      </div>
                      <ChevronDown className="size-3.5 text-muted-foreground shrink-0" aria-hidden="true" />
                    </button>

                    {activeDropdown === 'dates' && (
                      <div className="absolute left-0 top-full mt-1.5 w-72 rounded-xl border border-border bg-card p-1.5 shadow-xl z-50 text-xs">
                        <div className="max-h-72 overflow-y-auto space-y-0.5 pr-0.5">
                          {upcomingTripDepartures.length > 0 && (
                            <>
                              <div className="px-2.5 py-1 text-[0.63rem] font-bold uppercase tracking-wider text-primary border-b border-border/60 mb-1">
                                Upcoming Trip Departures
                              </div>
                              {upcomingTripDepartures.map((dep) => {
                                const formatted = formatIsoDateShort(dep.start_date);
                                const remaining = Math.max(0, dep.capacity - dep.seats_booked);
                                const depOptionLabel = `${formatted} (${dep.season_label || 'Scheduled'})`;
                                const isSelected = dates === depOptionLabel;
                                return (
                                  <button
                                    key={dep.id}
                                    type="button"
                                    onClick={() => {
                                      setDates(depOptionLabel);
                                      setCustomDateIso(dep.start_date);
                                      setActiveDropdown(null);
                                    }}
                                    className={`w-full text-left px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                                      isSelected
                                        ? 'bg-secondary text-primary font-semibold'
                                        : 'hover:bg-paper text-ink'
                                    }`}
                                  >
                                    <span className="truncate tabular-nums">{formatted}</span>
                                    <span className="inline-flex items-center gap-1.5 shrink-0">
                                      <span className="text-[0.65rem] text-muted-foreground tabular-nums">
                                        {remaining} {remaining === 1 ? 'seat' : 'seats'}
                                      </span>
                                      {isSelected && <Check className="size-3.5 text-primary" />}
                                    </span>
                                  </button>
                                );
                              })}
                            </>
                          )}

                          <div className="px-2.5 py-1 text-[0.63rem] font-bold uppercase tracking-wider text-muted-foreground border-b border-border/60 mb-1 pt-1.5">
                            Upcoming Travel Seasons
                          </div>
                          {dynamicDateOptions.map((opt) => {
                            const isSelected = dates === opt.label;
                            return (
                              <button
                                key={opt.label}
                                type="button"
                                onClick={() => {
                                  setDates(opt.label);
                                  setCustomDateIso('');
                                  setActiveDropdown(null);
                                }}
                                className={`w-full text-left px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                                  isSelected
                                    ? 'bg-secondary text-primary font-semibold'
                                    : 'hover:bg-paper text-ink'
                                }`}
                              >
                                <span className="truncate tabular-nums">{opt.label}</span>
                                {isSelected && <Check className="size-3.5 text-primary shrink-0" />}
                              </button>
                            );
                          })}

                          {/* Exact Future Date Picker */}
                          <div className="mt-1.5 border-t border-border/70 px-2 pt-2 pb-1">
                            <label
                              htmlFor="sticky-bar-exact-date"
                              className="block text-[0.63rem] font-bold uppercase tracking-wider text-muted-foreground mb-1"
                            >
                              Or Pick Exact Date
                            </label>
                            <input
                              id="sticky-bar-exact-date"
                              type="date"
                              min={todayIso}
                              value={customDateIso}
                              onChange={(e) => {
                                const iso = e.target.value;
                                setCustomDateIso(iso);
                                if (iso) {
                                  setDates(`${formatIsoDateShort(iso)} (Exact Date)`);
                                  setActiveDropdown(null);
                                }
                              }}
                              className="w-full rounded-lg border border-input bg-background px-2.5 py-1.5 text-xs text-ink focus:border-primary focus:outline-none tabular-nums"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* 4. Duration Field */}
                  <div className="relative lg:w-[126px] xl:w-[136px] lg:shrink-0 min-w-0">
                    <button
                      type="button"
                      aria-expanded={activeDropdown === 'duration'}
                      onClick={() => toggleDropdown('duration')}
                      className={fieldButtonClass(activeDropdown === 'duration')}
                    >
                      <div className="flex items-center gap-1.5 min-w-0 flex-1">
                        <Clock className="size-3.5 text-primary shrink-0" aria-hidden="true" />
                        <div className="min-w-0 truncate">
                          <span className="block text-[0.58rem] font-semibold uppercase tracking-wider text-muted-foreground leading-none">
                            Duration
                          </span>
                          <span className="mt-0.5 block font-semibold text-ink truncate text-[0.76rem] leading-tight tabular-nums">
                            {shortDurationLabel}
                          </span>
                        </div>
                      </div>
                      <ChevronDown className="size-3.5 text-muted-foreground shrink-0" aria-hidden="true" />
                    </button>

                    {activeDropdown === 'duration' && (
                      <div className="absolute left-0 top-full mt-1.5 w-60 rounded-xl border border-border bg-card p-1.5 shadow-xl z-50 text-xs">
                        <div className="px-2.5 py-1 text-[0.63rem] font-bold uppercase tracking-wider text-muted-foreground border-b border-border/60 mb-1">
                          Target Journey Length
                        </div>
                        <div className="max-h-56 overflow-y-auto space-y-0.5">
                          {DURATION_OPTIONS.map((opt) => (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => {
                                setDuration(opt);
                                setActiveDropdown(null);
                              }}
                              className={`w-full text-left px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                                duration === opt
                                  ? 'bg-secondary text-primary font-semibold'
                                  : 'hover:bg-paper text-ink'
                              }`}
                            >
                              <span className="truncate">{opt}</span>
                              {duration === opt && <Check className="size-3.5 text-primary shrink-0" />}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* 5. Pax Field */}
                  <div className="relative lg:w-[126px] xl:w-[136px] lg:shrink-0 min-w-0">
                    <button
                      type="button"
                      aria-expanded={activeDropdown === 'pax'}
                      onClick={() => toggleDropdown('pax')}
                      className={fieldButtonClass(activeDropdown === 'pax')}
                    >
                      <div className="flex items-center gap-1.5 min-w-0 flex-1">
                        <Users className="size-3.5 text-primary shrink-0" aria-hidden="true" />
                        <div className="min-w-0 truncate">
                          <span className="block text-[0.58rem] font-semibold uppercase tracking-wider text-muted-foreground leading-none">
                            Pax
                          </span>
                          <span className="mt-0.5 block font-semibold text-ink truncate text-[0.76rem] leading-tight tabular-nums">
                            {shortPaxLabel}
                          </span>
                        </div>
                      </div>
                      <ChevronDown className="size-3.5 text-muted-foreground shrink-0" aria-hidden="true" />
                    </button>

                    {activeDropdown === 'pax' && (
                      <div className="absolute right-0 lg:left-0 top-full mt-1.5 w-64 rounded-xl border border-border bg-card p-1.5 shadow-xl z-50 text-xs">
                        <div className="px-2.5 py-1 text-[0.63rem] font-bold uppercase tracking-wider text-muted-foreground border-b border-border/60 mb-1">
                          Group Size / Travelers
                        </div>
                        <div className="max-h-56 overflow-y-auto space-y-0.5">
                          {PAX_OPTIONS.map((opt) => (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => {
                                setPax(opt);
                                setActiveDropdown(null);
                              }}
                              className={`w-full text-left px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                                pax === opt
                                  ? 'bg-secondary text-primary font-semibold'
                                  : 'hover:bg-paper text-ink'
                              }`}
                            >
                              <span className="truncate">{opt}</span>
                              {pax === opt && <Check className="size-3.5 text-primary shrink-0" />}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* 6. Required Email Input Field */}
                  <div className="relative lg:flex-[1.15] min-w-0">
                    <label
                      htmlFor="sticky-inquiry-email"
                      className={`relative flex items-center h-10 rounded-lg border px-2.5 text-xs transition-all cursor-text ${
                        emailError
                          ? 'border-destructive ring-2 ring-destructive/20 bg-card'
                          : 'border-border/80 bg-card/90 hover:bg-card hover:border-primary/40 focus-within:bg-card focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15'
                      }`}
                    >
                      <Mail
                        className={`size-3.5 shrink-0 mr-1.5 ${
                          emailError ? 'text-destructive' : 'text-primary'
                        }`}
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <span className="block text-[0.58rem] font-semibold uppercase tracking-wider text-muted-foreground leading-none">
                          Email <span className="text-cta font-bold" aria-hidden="true">*</span>
                          <span className="sr-only"> (required)</span>
                        </span>
                        <input
                          ref={emailInputRef}
                          id="sticky-inquiry-email"
                          type="email"
                          required
                          aria-required="true"
                          aria-invalid={Boolean(emailError)}
                          aria-describedby={emailError ? 'sticky-inquiry-email-error' : undefined}
                          value={email}
                          onChange={(e) => {
                            setEmail(e.target.value);
                            if (emailError) setEmailError(null);
                          }}
                          onBlur={() => {
                            if (email.trim()) validateEmail(email);
                          }}
                          placeholder="Enter your email"
                          className="mt-0.5 block w-full bg-transparent text-[0.76rem] font-medium leading-tight text-ink placeholder:text-muted-foreground/75 outline-none truncate"
                        />
                      </div>
                    </label>

                    {emailError && (
                      <div
                        id="sticky-inquiry-email-error"
                        role="alert"
                        className="absolute left-0 top-full mt-1.5 z-50 inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-destructive/30 bg-card px-2.5 py-1.5 text-[0.7rem] font-semibold text-destructive shadow-md"
                      >
                        <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
                        <span>{emailError}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Submit & Minimize Controls */}
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="inline-flex items-center justify-center gap-1.5 h-10 rounded-lg bg-primary hover:bg-ink text-primary-foreground px-4 text-xs font-bold tracking-wide shadow-xs transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60 flex-1 lg:flex-initial"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                        <span>Sending...</span>
                      </>
                    ) : (
                      <>
                        <Send className="size-3.5" aria-hidden="true" />
                        <span>Inquire</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleMinimizeToggle}
                    className="flex size-10 items-center justify-center rounded-lg border border-border/80 bg-card/90 hover:bg-card hover:border-primary/40 text-muted-foreground hover:text-ink transition-colors cursor-pointer shrink-0"
                    title="Minimize inquiry bar"
                    aria-label="Minimize inquiry bar"
                  >
                    <ChevronUp className="size-4" aria-hidden="true" />
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
