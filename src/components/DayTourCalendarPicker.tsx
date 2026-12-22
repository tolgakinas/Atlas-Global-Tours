import React, { useState, useMemo, useEffect } from 'react';
import { useCardPayment } from '../utils/cardPayment';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Check,
  Users,
  Clock,
} from 'lucide-react';
import {
  TourDeparture,
  filterUpcomingDepartures,
  getTodayIsoDate,
  isPastDepartureDate,
} from '../data/toursData';
import { useCurrency } from '../context/CurrencyContext';
import {
  DEFAULT_DAY_TOUR_DEPARTURE_TIME,
  evaluateBookingCutoff,
  formatCutoffDeadline,
} from '../utils/paymentPlans';

interface DayTourCalendarPickerProps {
  departures: TourDeparture[];
  selectedDepartureId?: string;
  onSelectDeparture: (departureId: string) => void;
  currency?: string;
  className?: string;
  label?: string;
  departureTime?: string;
  timezoneOffsetMinutes?: number;
  compact?: boolean;
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

// Parse "YYYY-MM-DD" safely into local components without UTC timezone offset shift
function parseDateParts(dateString: string) {
  if (!dateString) return null;
  const parts = dateString.split('-');
  if (parts.length < 3) return null;
  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10) - 1; // 0-indexed
  const day = parseInt(parts[2], 10);
  if (Number.isNaN(year) || Number.isNaN(month) || Number.isNaN(day)) return null;
  return { year, month, day };
}

function formatDateString(year: number, month: number, day: number) {
  const m = String(month + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

function monthKey(year: number, month: number) {
  return `${year}-${String(month + 1).padStart(2, '0')}`;
}

export const DayTourCalendarPicker: React.FC<DayTourCalendarPickerProps> = ({
  departures,
  selectedDepartureId,
  onSelectDeparture,
  currency,
  className = '',
  label = 'Select Tour Date',
  departureTime = DEFAULT_DAY_TOUR_DEPARTURE_TIME,
  timezoneOffsetMinutes,
  compact = false,
}) => {
  const cardPayment = useCardPayment();
  const { formatPrice } = useCurrency();
  const todayIso = getTodayIsoDate();

  const upcomingDepartures = useMemo(
    () => filterUpcomingDepartures(departures),
    [departures]
  );

  // Map bookable/inquiry upcoming departures by YYYY-MM-DD (excluding departures whose start time already passed)
  const departuresByDate = useMemo(() => {
    const now = new Date();
    const map = new Map<
      string,
      {
        departure: TourDeparture;
        spotsLeft: number;
        inquiryOnly: boolean;
        isPast: boolean;
        cutoffLabel: string;
      }
    >();

    upcomingDepartures.forEach((dep) => {
      if (!dep.start_date || isPastDepartureDate(dep.start_date)) return;
      const spotsLeft = Math.max(0, dep.capacity - dep.seats_booked);
      if (dep.status === 'sold_out' || spotsLeft <= 0) return;

      const cutoff = evaluateBookingCutoff(dep.start_date, now, {
        isDayTour: true,
        departureTime: dep.start_time || departureTime,
        timezoneOffsetMinutes,
      });

      if (cutoff.isPast) return;

      map.set(dep.start_date, {
        departure: dep,
        spotsLeft,
        inquiryOnly: cutoff.inquiryOnly,
        isPast: false,
        cutoffLabel: formatCutoffDeadline(cutoff),
      });
    });

    return map;
  }, [upcomingDepartures, departureTime, timezoneOffsetMinutes]);

  // List of all months that have at least one active departure
  const availableMonths = useMemo(() => {
    const map = new Map<
      string,
      { key: string; year: number; month: number; label: string; count: number }
    >();

    departuresByDate.forEach(({ departure }) => {
      const parsed = parseDateParts(departure.start_date);
      if (!parsed) return;
      const key = monthKey(parsed.year, parsed.month);
      const existing = map.get(key);
      if (!existing) {
        map.set(key, {
          key,
          year: parsed.year,
          month: parsed.month,
          label: `${MONTH_NAMES[parsed.month]} ${parsed.year}`,
          count: 1,
        });
      } else {
        existing.count += 1;
      }
    });

    return Array.from(map.values()).sort((a, b) => {
      if (a.year !== b.year) return a.year - b.year;
      return a.month - b.month;
    });
  }, [departuresByDate]);

  // Find currently selected departure
  const selectedDeparture = useMemo(() => {
    return (
      upcomingDepartures.find((d) => d.id === selectedDepartureId) ||
      upcomingDepartures[0] ||
      null
    );
  }, [upcomingDepartures, selectedDepartureId]);

  const selectedDateParts = useMemo(
    () => (selectedDeparture?.start_date ? parseDateParts(selectedDeparture.start_date) : null),
    [selectedDeparture?.start_date]
  );

  // Month & year currently viewed on the calendar
  const [viewDate, setViewDate] = useState<{ year: number; month: number }>(() => {
    if (selectedDateParts) {
      return { year: selectedDateParts.year, month: selectedDateParts.month };
    }
    if (availableMonths.length > 0) {
      return { year: availableMonths[0].year, month: availableMonths[0].month };
    }
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });

  // Keep view aligned when selectedDepartureId changes externally
  useEffect(() => {
    if (selectedDateParts) {
      setViewDate((prev) =>
        prev.year === selectedDateParts.year && prev.month === selectedDateParts.month
          ? prev
          : { year: selectedDateParts.year, month: selectedDateParts.month }
      );
    }
  }, [selectedDeparture?.id, selectedDateParts]);

  // Calendar days grid calculation
  const calendarDays = useMemo(() => {
    const { year, month } = viewDate;
    const firstDayOfWeek = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const days: Array<{
      day: number;
      dateString: string;
      isCurrentMonth: boolean;
      isToday: boolean;
      departure: TourDeparture | null;
      spotsLeft: number;
      inquiryOnly: boolean;
      isSelected: boolean;
      isAvailable: boolean;
    }> = [];

    for (let i = 0; i < firstDayOfWeek; i++) {
      days.push({
        day: 0,
        dateString: '',
        isCurrentMonth: false,
        isToday: false,
        departure: null,
        spotsLeft: 0,
        inquiryOnly: false,
        isSelected: false,
        isAvailable: false,
      });
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const dateString = formatDateString(year, month, d);
      const isPast = dateString < todayIso;
      const entry = isPast ? undefined : departuresByDate.get(dateString);
      const isSelected = !isPast && selectedDeparture?.start_date === dateString;

      days.push({
        day: d,
        dateString,
        isCurrentMonth: true,
        isToday: dateString === todayIso,
        departure: entry?.departure || null,
        spotsLeft: entry?.spotsLeft || 0,
        inquiryOnly: entry?.inquiryOnly || false,
        isSelected,
        isAvailable: !!entry,
      });
    }

    return days;
  }, [viewDate, departuresByDate, selectedDeparture?.start_date, todayIso]);

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();

  const lastAvailableMonth =
    availableMonths.length > 0 ? availableMonths[availableMonths.length - 1] : null;

  const canGoPrevMonth =
    viewDate.year > currentYear ||
    (viewDate.year === currentYear && viewDate.month > currentMonth);

  const canGoNextMonth = !lastAvailableMonth
    ? true
    : viewDate.year < lastAvailableMonth.year ||
      (viewDate.year === lastAvailableMonth.year && viewDate.month < lastAvailableMonth.month);

  const handlePrevMonth = () => {
    if (!canGoPrevMonth) return;
    setViewDate((prev) =>
      prev.month === 0 ? { year: prev.year - 1, month: 11 } : { year: prev.year, month: prev.month - 1 }
    );
  };

  const handleNextMonth = () => {
    if (!canGoNextMonth) return;
    setViewDate((prev) =>
      prev.month === 11 ? { year: prev.year + 1, month: 0 } : { year: prev.year, month: prev.month + 1 }
    );
  };

  const handleMonthSelect = (value: string) => {
    const [yStr, mStr] = value.split('-');
    const year = parseInt(yStr, 10);
    const month = parseInt(mStr, 10) - 1;
    if (!Number.isNaN(year) && !Number.isNaN(month)) {
      setViewDate({ year, month });
    }
  };

  const handleSelectDay = (dayItem: (typeof calendarDays)[0]) => {
    if (!dayItem.isAvailable || !dayItem.departure || isPastDepartureDate(dayItem.dateString)) return;
    onSelectDeparture(dayItem.departure.id);
  };

  const selectedDateFormatted = useMemo(() => {
    if (!selectedDeparture?.start_date || !selectedDateParts) return 'No date selected';
    const dateObj = new Date(
      selectedDateParts.year,
      selectedDateParts.month,
      selectedDateParts.day
    );
    return dateObj.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }, [selectedDeparture?.start_date, selectedDateParts]);

  const monthDeparturesCount = useMemo(
    () => calendarDays.filter((d) => d.isAvailable).length,
    [calendarDays]
  );

  const currentViewKey = monthKey(viewDate.year, viewDate.month);

  // Include current view month in dropdown if user stepped onto an empty month
  const monthSelectOptions = useMemo(() => {
    const hasCurrent = availableMonths.some((m) => m.key === currentViewKey);
    if (hasCurrent) return availableMonths;
    const inserted = [
      ...availableMonths,
      {
        key: currentViewKey,
        year: viewDate.year,
        month: viewDate.month,
        label: `${MONTH_NAMES[viewDate.month]} ${viewDate.year}`,
        count: 0,
      },
    ];
    return inserted.sort((a, b) => (a.year !== b.year ? a.year - b.year : a.month - b.month));
  }, [availableMonths, currentViewKey, viewDate.year, viewDate.month]);

  // Next available month if currently viewing an empty month
  const nextAvailableMonth = useMemo(() => {
    if (monthDeparturesCount > 0 || availableMonths.length === 0) return null;
    return (
      availableMonths.find(
        (m) =>
          m.year > viewDate.year || (m.year === viewDate.year && m.month > viewDate.month)
      ) || availableMonths[0]
    );
  }, [monthDeparturesCount, availableMonths, viewDate.year, viewDate.month]);

  const isViewingSelectedMonth =
    !!selectedDateParts &&
    selectedDateParts.year === viewDate.year &&
    selectedDateParts.month === viewDate.month;

  if (!upcomingDepartures || upcomingDepartures.length === 0) {
    return (
      <div
        className={`min-w-0 w-full rounded-xl border border-border bg-muted/30 p-4 text-xs text-muted-foreground ${className}`}
      >
        Flexible departures available upon inquiry. Contact our operations team for custom day tour scheduling.
      </div>
    );
  }

  const selectedDepTime = selectedDeparture?.start_time || departureTime;
  const selectedCutoff = selectedDeparture
    ? evaluateBookingCutoff(selectedDeparture.start_date, new Date(), {
        isDayTour: true,
        departureTime: selectedDepTime,
        timezoneOffsetMinutes,
      })
    : null;
  const selectedSpotsLeft = selectedDeparture
    ? Math.max(0, selectedDeparture.capacity - selectedDeparture.seats_booked)
    : 0;
  const isSelectedInquiryOnly = Boolean(selectedCutoff?.inquiryOnly);

  return (
    <div className={`min-w-0 w-full space-y-2.5 ${className}`}>
      {/* Clean Top Header Row */}
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5 min-w-0">
          <CalendarIcon className="size-3.5 text-primary shrink-0" />
          <span className="truncate">{label}</span>
        </label>
        <span className="text-[0.72rem] text-muted-foreground font-medium tabular-nums shrink-0">
          {monthDeparturesCount > 0
            ? `${monthDeparturesCount} ${monthDeparturesCount === 1 ? 'date' : 'dates'} in ${MONTH_NAMES[viewDate.month].slice(0, 3)}`
            : `No dates in ${MONTH_NAMES[viewDate.month].slice(0, 3)}`}
        </span>
      </div>

      {/* Unified Calendar Card */}
      <div className="min-w-0 w-full rounded-xl border border-border bg-background overflow-hidden select-none">
        {/* Month / Year Navigation Bar */}
        <div className="flex items-center justify-between gap-2 px-3 py-2.5 border-b border-border/70 bg-card/70">
          <button
            type="button"
            disabled={!canGoPrevMonth}
            onClick={handlePrevMonth}
            aria-label="Previous month"
            className="size-9 rounded-lg border border-transparent text-muted-foreground hover:text-foreground hover:bg-muted hover:border-border/60 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer flex items-center justify-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <ChevronLeft className="size-4" />
          </button>

          {/* Month & Year Quick Jump Dropdown */}
          <div className="relative min-w-0 flex-1 flex items-center justify-center">
            {monthSelectOptions.length > 1 ? (
              <div className="relative inline-flex items-center max-w-full">
                <select
                  aria-label="Jump to month and year"
                  value={currentViewKey}
                  onChange={(e) => handleMonthSelect(e.target.value)}
                  className="appearance-none bg-transparent hover:bg-muted/70 rounded-lg pl-2.5 pr-7 py-1.5 text-sm font-bold text-foreground text-center cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary max-w-full truncate"
                >
                  {monthSelectOptions.map((m) => (
                    <option key={m.key} value={m.key} className="bg-card text-foreground">
                      {m.label} ({m.count})
                    </option>
                  ))}
                </select>
                <ChevronDown className="size-3.5 text-muted-foreground pointer-events-none absolute right-2" />
              </div>
            ) : (
              <span className="text-sm font-bold text-foreground truncate">
                {MONTH_NAMES[viewDate.month]} {viewDate.year}
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={!canGoNextMonth}
            onClick={handleNextMonth}
            aria-label="Next month"
            className="size-9 rounded-lg border border-transparent text-muted-foreground hover:text-foreground hover:bg-muted hover:border-border/60 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer flex items-center justify-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>

        {/* Calendar Body */}
        <div className={compact ? 'p-2.5 sm:p-3' : 'p-3 sm:p-4'}>
          {/* Weekday Headers */}
          <div className="grid grid-cols-7 gap-1 text-center mb-1.5">
            {WEEKDAYS.map((wd) => (
              <div
                key={wd}
                className="text-[0.68rem] font-semibold text-muted-foreground/75 uppercase tracking-wider py-1"
              >
                {wd}
              </div>
            ))}
          </div>

          {/* Days Grid */}
          <div className="grid grid-cols-7 gap-1 sm:gap-1.5 text-center">
            {calendarDays.map((item, idx) => {
              const cellHeight = compact ? 'h-9 sm:h-10' : 'h-10 sm:h-11';

              if (!item.isCurrentMonth) {
                return <div key={`empty-${idx}`} className={cellHeight} aria-hidden="true" />;
              }

              if (item.isAvailable && item.departure) {
                const tooltip = item.inquiryOnly
                  ? `${item.dateString}: Inquiry Only (within 48-hour cutoff)`
                  : `${item.dateString}: ${formatPrice(item.departure.price_cents, currency)}${
                      item.departure.season_label ? ` · ${item.departure.season_label}` : ''
                    } (${item.spotsLeft} spots left)`;

                return (
                  <button
                    key={item.dateString}
                    type="button"
                    aria-pressed={item.isSelected}
                    aria-label={tooltip}
                    title={tooltip}
                    onClick={() => handleSelectDay(item)}
                    className={`${cellHeight} w-full min-w-0 rounded-lg text-xs sm:text-[0.8125rem] tabular-nums font-semibold flex flex-col items-center justify-center gap-0.5 relative transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 ${
                      item.isSelected
                        ? item.inquiryOnly
                          ? 'bg-amber-600 text-white font-bold shadow-sm ring-2 ring-amber-500/30 z-10'
                          : 'bg-primary text-primary-foreground font-bold shadow-sm ring-2 ring-primary/30 z-10'
                        : item.inquiryOnly
                        ? 'border border-amber-500/45 bg-amber-500/8 text-amber-900 dark:text-amber-300 hover:border-amber-500 hover:bg-amber-500/15'
                        : 'border border-border/80 bg-card text-foreground hover:border-primary/70 hover:bg-primary/8 hover:text-primary'
                    }`}
                  >
                    <span className="leading-none">{item.day}</span>
                    <span
                      className={`size-1.5 rounded-full ${
                        item.isSelected
                          ? 'bg-white/90'
                          : item.inquiryOnly
                          ? 'bg-amber-500'
                          : item.spotsLeft <= 4
                          ? 'bg-amber-500'
                          : 'bg-emerald-500'
                      }`}
                    />
                  </button>
                );
              }

              // Unavailable or Past Day
              return (
                <div
                  key={item.dateString}
                  aria-disabled="true"
                  className={`${cellHeight} w-full min-w-0 rounded-lg text-xs tabular-nums flex items-center justify-center font-normal ${
                    item.isToday
                      ? 'text-muted-foreground/70 ring-1 ring-inset ring-border/70 bg-muted/30'
                      : 'text-muted-foreground/35'
                  }`}
                  title={item.isToday ? 'Today — departure unavailable' : 'No departure on this date'}
                >
                  {item.day}
                </div>
              );
            })}
          </div>

          {/* Empty Month Helper */}
          {monthDeparturesCount === 0 && nextAvailableMonth && (
            <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-border/70 bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
              <span>No scheduled departures in {MONTH_NAMES[viewDate.month]}.</span>
              <button
                type="button"
                onClick={() =>
                  setViewDate({ year: nextAvailableMonth.year, month: nextAvailableMonth.month })
                }
                className="font-semibold text-primary hover:underline shrink-0 cursor-pointer"
              >
                Go to {MONTH_NAMES[nextAvailableMonth.month].slice(0, 3)} {nextAvailableMonth.year} →
              </button>
            </div>
          )}

          {/* Compact Legend */}
          <div className="mt-3 pt-2.5 border-t border-border/60 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-[0.68rem] text-muted-foreground">
            <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1">
              <span className="inline-flex items-center gap-1.5">
                <span className="size-1.5 rounded-full bg-emerald-500" />
                <span>{cardPayment.available ? 'Instant Book' : 'Book online'}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-1.5 rounded-full bg-amber-500" />
                <span>Inquiry Only (&le; 48h)</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-1.5 rounded-full bg-primary" />
                <span>Selected</span>
              </span>
            </div>
            {!isViewingSelectedMonth && selectedDateParts && (
              <button
                type="button"
                onClick={() =>
                  setViewDate({ year: selectedDateParts.year, month: selectedDateParts.month })
                }
                className="text-[0.68rem] font-semibold text-primary hover:underline cursor-pointer"
              >
                Back to selected
              </button>
            )}
          </div>
        </div>

        {/* Integrated Selected Departure Footer Strip */}
        {selectedDeparture && selectedCutoff && (
          <div
            className={`px-3.5 py-3 border-t flex items-center justify-between gap-3 text-xs ${
              isSelectedInquiryOnly
                ? 'border-amber-500/35 bg-amber-500/10'
                : 'border-primary/20 bg-primary/5'
            }`}
          >
            <div className="min-w-0 space-y-0.5">
              <div
                className={`text-[0.65rem] font-bold uppercase tracking-wider flex items-center gap-1.5 ${
                  isSelectedInquiryOnly ? 'text-amber-800 dark:text-amber-300' : 'text-primary'
                }`}
              >
                {isSelectedInquiryOnly ? (
                  <Clock className="size-3 shrink-0" />
                ) : (
                  <Check className="size-3 shrink-0" />
                )}
                <span className="truncate">
                  {isSelectedInquiryOnly ? 'Within 48h Cutoff · Inquiry Only' : 'Selected Date'}
                </span>
              </div>

              <div className="font-semibold text-foreground text-xs sm:text-sm truncate tabular-nums">
                {selectedDateFormatted}
                {selectedCutoff.departureTime ? ` · ${selectedCutoff.departureTime}` : ''}
              </div>

              <div className="text-[0.7rem] text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-0.5">
                {selectedSpotsLeft > 0 ? (
                  isSelectedInquiryOnly ? (
                    <span className="text-amber-800 dark:text-amber-300 font-medium">
                      Instant cutoff passed ({formatCutoffDeadline(selectedCutoff)})
                    </span>
                  ) : (
                    <>
                      <span className="text-success font-medium">Guaranteed</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 font-medium text-foreground tabular-nums">
                        <Users className="size-3 text-primary" />
                        <span>
                          {selectedSpotsLeft} spot{selectedSpotsLeft === 1 ? '' : 's'} left
                        </span>
                      </span>
                    </>
                  )
                ) : (
                  <span className="text-destructive font-semibold">Sold Out — choose another date</span>
                )}
              </div>
            </div>

            <div className="text-right shrink-0 pl-2 border-l border-border/50">
              <div className="text-[0.65rem] uppercase tracking-wide text-muted-foreground">
                {selectedDeparture.season_label || 'Per Adult'}
              </div>
              <div className="font-bold text-primary text-sm sm:text-base tabular-nums">
                {formatPrice(selectedDeparture.price_cents, currency)}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
