import React, { useState, useRef, useEffect } from 'react';
import { Calendar, ChevronDown, Check, Clock, Users, Sparkles, Flame, AlertCircle, MessageSquare, Tag } from 'lucide-react';
import { TourDeparture, filterUpcomingDepartures } from '../data/toursData';
import { useCurrency } from '../context/CurrencyContext';
import { evaluateBookingCutoff } from '../utils/paymentPlans';

interface DepartureDropdownProps {
  departures: TourDeparture[];
  selectedDepartureId?: string;
  onSelectDeparture: (departureId: string) => void;
  currency?: string;
  className?: string;
  label?: string;
  departureSchedule?: string;
  showSpotCount?: boolean;
  isDayTour?: boolean;
  departureTime?: string;
  timezoneOffsetMinutes?: number;
}

export const DepartureDropdown: React.FC<DepartureDropdownProps> = ({
  departures,
  selectedDepartureId,
  onSelectDeparture,
  currency,
  className = '',
  label = 'Select Departure Date',
  departureSchedule,
  showSpotCount = true,
  isDayTour = false,
  departureTime,
  timezoneOffsetMinutes,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedYear, setSelectedYear] = useState<string>('ALL');
  const dropdownRef = useRef<HTMLDivElement>(null);
  const { formatPrice } = useCurrency();

  const upcomingDepartures = React.useMemo(
    () => filterUpcomingDepartures(departures),
    [departures]
  );

  const availableYears = React.useMemo(() => {
    const years = new Set<string>();
    upcomingDepartures.forEach((d) => {
      if (d.start_date && d.start_date.length >= 4) {
        years.add(d.start_date.slice(0, 4));
      }
    });
    return Array.from(years).sort();
  }, [upcomingDepartures]);

  const filteredDepartures = React.useMemo(() => {
    if (selectedYear === 'ALL') return upcomingDepartures;
    return upcomingDepartures.filter((d) => d.start_date.startsWith(selectedYear));
  }, [upcomingDepartures, selectedYear]);

  const yearRangeLabel =
    availableYears.length > 1
      ? `${availableYears[0]} – ${availableYears[availableYears.length - 1]} Dates`
      : availableYears.length === 1
      ? `${availableYears[0]} Dates`
      : 'Upcoming Dates';

  const selectedDeparture =
    upcomingDepartures.find((d) => d.id === selectedDepartureId) || upcomingDepartures[0];

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const formatIsoDate = (isoDate: string) => {
    const normalized = isoDate.includes('T') ? isoDate : `${isoDate}T00:00:00Z`;
    return new Date(normalized).toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'UTC',
    });
  };

  const formatDateRange = (dep: TourDeparture) => {
    const start = formatIsoDate(dep.start_date);
    if (dep.end_date && dep.end_date !== dep.start_date) {
      const end = formatIsoDate(dep.end_date);
      return `${start} – ${end}`;
    }
    return start;
  };

  if (!upcomingDepartures || upcomingDepartures.length === 0) {
    return (
      <div className={`rounded-xl border border-border bg-muted/30 p-3.5 text-xs text-muted-foreground ${className}`}>
        Flexible departures upon request. Contact us for custom dates.
      </div>
    );
  }

  const openDeparturesCount = upcomingDepartures.filter(
    (d) => d.status !== 'sold_out' && Math.max(0, d.capacity - d.seats_booked) > 0
  ).length;
  const selectedSpotsLeft = selectedDeparture
    ? Math.max(0, selectedDeparture.capacity - selectedDeparture.seats_booked)
    : 0;
  const isSelectedSoldOut =
    !selectedDeparture || selectedDeparture.status === 'sold_out' || selectedSpotsLeft <= 0;
  const selectedCutoff = selectedDeparture
    ? evaluateBookingCutoff(selectedDeparture.start_date, new Date(), {
        isDayTour,
        departureTime: selectedDeparture.start_time || departureTime,
        timezoneOffsetMinutes,
      })
    : null;
  const isSelectedInquiryOnly = Boolean(selectedCutoff?.inquiryOnly);

  const seasonalStats = React.useMemo(() => {
    const open = upcomingDepartures.filter(
      (d) => d.status !== 'sold_out' && Math.max(0, d.capacity - d.seats_booked) > 0
    );
    if (open.length === 0) return { minPrice: 0, maxPrice: 0, varies: false };
    let minPrice = Number.POSITIVE_INFINITY;
    let maxPrice = 0;
    open.forEach((d) => {
      if (d.price_cents < minPrice) minPrice = d.price_cents;
      if (d.price_cents > maxPrice) maxPrice = d.price_cents;
    });
    return {
      minPrice: Number.isFinite(minPrice) ? minPrice : 0,
      maxPrice,
      varies: maxPrice > minPrice,
    };
  }, [upcomingDepartures]);

  return (
    <div className={`relative ${className}`} ref={dropdownRef}>
      {label && (
        <div className="flex items-center justify-between gap-2 mb-2">
          <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
            <Calendar className="size-3.5 text-primary" />
            <span>{label}</span>
          </label>
          <span className="text-[0.7rem] font-medium text-muted-foreground bg-muted/60 px-2 py-0.5 rounded-full">
            {departureSchedule ? `${departureSchedule} · ${openDeparturesCount} dates` : `${openDeparturesCount} available`}
          </span>
        </div>
      )}

      {/* Main Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`w-full flex items-center justify-between gap-3 rounded-xl border bg-card px-3.5 py-3 text-left transition-all duration-150 cursor-pointer shadow-xs ${
          isOpen
            ? 'border-primary ring-2 ring-primary/20 bg-card'
            : 'border-border hover:border-primary/50 hover:bg-card/90'
        }`}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Calendar className="size-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold text-foreground truncate">
                {selectedDeparture ? formatDateRange(selectedDeparture) : 'Choose departure date'}
              </span>
              {isSelectedSoldOut ? (
                <span className="inline-flex items-center gap-1 text-[0.62rem] font-bold text-destructive bg-destructive/10 border border-destructive/30 px-1.5 py-0.2 rounded">
                  <AlertCircle className="size-2.5" /> Sold Out
                </span>
              ) : isSelectedInquiryOnly ? (
                <span className="inline-flex items-center gap-1 text-[0.62rem] font-bold text-amber-800 dark:text-amber-300 bg-amber-500/15 border border-amber-500/35 px-1.5 py-0.2 rounded">
                  <MessageSquare className="size-2.5" /> Inquiry Only ({selectedCutoff?.cutoffShortBadge || (isDayTour ? '≤ 48h' : '≤ 7d')})
                </span>
              ) : (
                <>
                  <span className="inline-flex items-center gap-0.5 text-[0.62rem] font-semibold text-success bg-success/10 px-1.5 py-0.2 rounded">
                    <Sparkles className="size-2.5" /> Guaranteed
                  </span>
                  {selectedDeparture?.season_label && (
                    <span className="inline-flex items-center gap-1 text-[0.62rem] font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-500/15 border border-indigo-500/25 px-1.5 py-0.2 rounded">
                      <Tag className="size-2.5" /> {selectedDeparture.season_label}
                    </span>
                  )}
                  {selectedSpotsLeft < 4 && (
                    <span className="inline-flex items-center gap-1 text-[0.62rem] font-bold text-amber-700 dark:text-amber-300 bg-amber-500/15 border border-amber-500/30 px-1.5 py-0.2 rounded animate-pulse">
                      <Flame className="size-2.5 text-amber-600 dark:text-amber-400" /> Filling fast ({selectedSpotsLeft} left)
                    </span>
                  )}
                </>
              )}
            </div>
            {selectedDeparture && (
              <div className="flex items-center gap-2 text-[0.7rem] text-muted-foreground mt-0.5">
                <span className="font-semibold text-primary">
                  {formatPrice(selectedDeparture.price_cents, currency)}
                </span>
                {seasonalStats.varies &&
                  !isSelectedSoldOut &&
                  !selectedDeparture.original_price_cents &&
                  selectedDeparture.price_cents === seasonalStats.minPrice && (
                    <span className="text-[0.6rem] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 bg-emerald-500/15 px-1.5 py-0.2 rounded">
                      Best Rate
                    </span>
                  )}
                {showSpotCount && (
                  <>
                    <span>•</span>
                    <span className={`flex items-center gap-1 ${isSelectedSoldOut ? 'text-destructive font-semibold' : ''}`}>
                      <Users className="size-3" />
                      {isSelectedSoldOut
                        ? '0 spots remaining'
                        : `${selectedSpotsLeft} spot${selectedSpotsLeft === 1 ? '' : 's'} remaining`}
                    </span>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        <ChevronDown
          className={`size-4 text-muted-foreground transition-transform duration-200 shrink-0 ${
            isOpen ? 'rotate-180 text-primary' : ''
          }`}
        />
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div className="absolute left-0 right-0 top-full mt-1.5 z-50 max-h-72 overflow-y-auto rounded-xl border border-border bg-card p-1.5 shadow-2xl animate-in fade-in slide-in-from-top-2 duration-150 custom-scrollbar">
          <div className="px-2.5 py-1.5 text-[0.68rem] font-bold uppercase tracking-wider text-muted-foreground border-b border-border/70 mb-1 flex items-center justify-between">
            <span>{departureSchedule ? `Departs ${departureSchedule}` : 'Guaranteed Departures'}</span>
            <span>{yearRangeLabel}</span>
          </div>

          {availableYears.length > 1 && (
            <div className="flex items-center gap-1 px-1.5 py-1 mb-1.5 border-b border-border/60">
              <button
                type="button"
                onClick={() => setSelectedYear('ALL')}
                className={`px-2 py-0.5 rounded text-[0.68rem] font-semibold transition-colors cursor-pointer ${
                  selectedYear === 'ALL'
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted/70 text-muted-foreground hover:text-foreground'
                }`}
              >
                All ({upcomingDepartures.length})
              </button>
              {availableYears.map((yr) => {
                const yrCount = upcomingDepartures.filter((d) => d.start_date.startsWith(yr)).length;
                return (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => setSelectedYear(yr)}
                    className={`px-2 py-0.5 rounded text-[0.68rem] font-semibold transition-colors cursor-pointer ${
                      selectedYear === yr
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-muted/70 text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {yr} ({yrCount})
                  </button>
                );
              })}
            </div>
          )}

          <div className="space-y-1">
            {filteredDepartures.map((dep) => {
              const isSelected = selectedDeparture?.id === dep.id;
              const spotsLeft = Math.max(0, dep.capacity - dep.seats_booked);
              const isSoldOut = dep.status === 'sold_out' || spotsLeft <= 0;
              const depCutoff = evaluateBookingCutoff(dep.start_date, new Date(), {
                isDayTour,
                departureTime: dep.start_time || departureTime,
                timezoneOffsetMinutes,
              });
              const isInquiryOnly = !isSoldOut && depCutoff.inquiryOnly;
              const isFillingFast = !isSoldOut && !isInquiryOnly && spotsLeft < 4;

              return (
                <button
                  key={dep.id}
                  type="button"
                  disabled={isSoldOut}
                  onClick={() => {
                    if (isSoldOut) return;
                    onSelectDeparture(dep.id);
                    setIsOpen(false);
                  }}
                  className={`w-full text-left rounded-lg p-2.5 transition-all flex items-center justify-between gap-3 ${
                    isSoldOut
                      ? 'opacity-50 cursor-not-allowed bg-muted/40 border border-transparent'
                      : isSelected
                      ? 'bg-primary/10 border border-primary/30 text-foreground font-semibold shadow-xs cursor-pointer'
                      : 'hover:bg-muted text-foreground border border-transparent cursor-pointer'
                  }`}
                  role="option"
                  aria-selected={isSelected}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`flex size-7 shrink-0 items-center justify-center rounded-md ${
                        isSoldOut
                          ? 'bg-destructive/10 text-destructive'
                          : isSelected
                          ? 'bg-primary text-primary-foreground font-bold'
                          : isInquiryOnly
                          ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                          : isFillingFast
                          ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                          : 'bg-muted text-muted-foreground'
                      }`}
                    >
                      {isSoldOut ? (
                        <AlertCircle className="size-3.5" />
                      ) : isSelected ? (
                        <Check className="size-3.5" />
                      ) : isInquiryOnly ? (
                        <Clock className="size-3.5" />
                      ) : isFillingFast ? (
                        <Flame className="size-3.5 text-amber-600 dark:text-amber-400" />
                      ) : (
                        <Calendar className="size-3.5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className={`text-xs truncate ${isSoldOut ? 'line-through text-muted-foreground' : isSelected ? 'font-bold text-primary' : 'font-medium'}`}>
                          {formatDateRange(dep)}
                        </p>
                        {isSoldOut && (
                          <span className="inline-flex items-center gap-1 text-[0.6rem] font-bold uppercase tracking-wider text-destructive bg-destructive/10 border border-destructive/20 px-1.5 py-0.2 rounded">
                            Sold Out
                          </span>
                        )}
                        {isInquiryOnly && (
                          <span className="inline-flex items-center gap-1 text-[0.6rem] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300 bg-amber-500/15 border border-amber-500/35 px-1.5 py-0.2 rounded">
                            <MessageSquare className="size-2.5" /> Inquiry Only
                          </span>
                        )}
                        {!isSoldOut && dep.season_label && (
                          <span className="inline-flex items-center gap-0.5 text-[0.6rem] font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-500/15 border border-indigo-500/25 px-1.5 py-0.2 rounded">
                            <Tag className="size-2.5" /> {dep.season_label}
                          </span>
                        )}
                        {isFillingFast && (
                          <span className="inline-flex items-center gap-1 text-[0.6rem] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300 bg-amber-500/15 border border-amber-500/30 px-1.5 py-0.2 rounded">
                            <Flame className="size-2.5 text-amber-600 dark:text-amber-400" /> Filling fast
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-[0.68rem] text-muted-foreground mt-0.5">
                        {isSoldOut ? (
                          <span className="text-destructive font-medium">No spots remaining</span>
                        ) : isInquiryOnly ? (
                          <span className="text-amber-700 dark:text-amber-400 font-medium">
                            Within {depCutoff.cutoffLabel.toLowerCase()} · Contact to book
                          </span>
                        ) : (
                          <>
                            <span className="text-success font-medium">Guaranteed</span>
                            <span>•</span>
                            <span className={isFillingFast ? 'font-semibold text-amber-700 dark:text-amber-300' : ''}>
                              {spotsLeft} spot{spotsLeft === 1 ? '' : 's'} remaining
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className={`text-xs font-bold block ${isSelected ? 'text-primary' : 'text-foreground'}`}>
                      {formatPrice(dep.price_cents, currency)}
                    </span>
                    {seasonalStats.varies && !isSoldOut && dep.price_cents === seasonalStats.minPrice ? (
                      <span className="text-[0.6rem] font-bold text-emerald-700 dark:text-emerald-400 block">
                        {dep.original_price_cents ? 'Early booking' : 'Best seasonal rate'}
                      </span>
                    ) : (
                      <span className="text-[0.62rem] text-muted-foreground block">per traveler</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
