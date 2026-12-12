import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CalendarRange,
  Plus,
  RotateCcw,
  Sparkles,
  Tag,
  Trash2,
  Check,
  Filter,
} from 'lucide-react';
import { Tour, TourDeparture, filterUpcomingDepartures } from '../data/toursData';
import { PRESET_SEASON_LABELS } from '../utils/departurePricing';
import { formatExactCurrency } from '../utils/paymentPlans';

interface DeparturePricingManagerProps {
  tour: Tour;
  departures: TourDeparture[];
  onChangeDepartures: (nextDepartures: TourDeparture[]) => void;
}

const MONTH_LABELS = [
  { num: '01', short: 'Jan' },
  { num: '02', short: 'Feb' },
  { num: '03', short: 'Mar' },
  { num: '04', short: 'Apr' },
  { num: '05', short: 'May' },
  { num: '06', short: 'Jun' },
  { num: '07', short: 'Jul' },
  { num: '08', short: 'Aug' },
  { num: '09', short: 'Sep' },
  { num: '10', short: 'Oct' },
  { num: '11', short: 'Nov' },
  { num: '12', short: 'Dec' },
];

function addDaysToIso(isoDate: string, daysToAdd: number): string {
  const parsed = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  parsed.setUTCDate(parsed.getUTCDate() + Math.max(0, daysToAdd));
  const y = parsed.getUTCFullYear();
  const m = String(parsed.getUTCMonth() + 1).padStart(2, '0');
  const d = String(parsed.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatDateDisplay(iso: string): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const parsed = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export const DeparturePricingManager: React.FC<DeparturePricingManagerProps> = ({
  tour,
  departures,
  onChangeDepartures,
}) => {
  const currencyCode = (tour.currency || 'EUR').toUpperCase();
  const currencySymbol =
    currencyCode === 'USD'
      ? '$'
      : currencyCode === 'GBP'
      ? '£'
      : currencyCode === 'EUR'
      ? '€'
      : `${currencyCode} `;

  const upcomingDepartures = useMemo(
    () =>
      filterUpcomingDepartures(departures).sort((a, b) =>
        a.start_date.localeCompare(b.start_date)
      ),
    [departures]
  );

  // Filter controls for the individual table
  const [filterYear, setFilterYear] = useState<string>('ALL');
  const [filterMonth, setFilterMonth] = useState<string>('ALL');
  const [onlyCustomPriced, setOnlyCustomPriced] = useState(false);
  const [visibleLimit, setVisibleLimit] = useState(40);

  // Bulk seasonal pricing state
  const [bulkMode, setBulkMode] = useState<'months' | 'range'>('months');
  const [bulkSelectedMonths, setBulkSelectedMonths] = useState<string[]>(['09']);
  const [bulkYear, setBulkYear] = useState<string>('ALL');
  const [bulkStartDate, setBulkStartDate] = useState('');
  const [bulkEndDate, setBulkEndDate] = useState('');
  const [bulkPriceMode, setBulkPriceMode] = useState<'exact' | 'percent' | 'delta'>('exact');
  const [bulkPriceInput, setBulkPriceInput] = useState<string>(
    String(Math.round(tour.price_cents / 100))
  );
  const [bulkSeasonLabel, setBulkSeasonLabel] = useState<string>('Autumn Peak');
  const [bulkFeedback, setBulkFeedback] = useState<string | null>(null);

  // Add custom holiday/special departure state
  const [showAddForm, setShowAddForm] = useState(false);
  const [newStartDate, setNewStartDate] = useState('');
  const [newPriceWhole, setNewPriceWhole] = useState<string>(
    String(Math.round(tour.price_cents / 100))
  );
  const [newCapacity, setNewCapacity] = useState<string>(String(tour.max_pax || 12));
  const [newSeasonLabel, setNewSeasonLabel] = useState('Holiday Special');

  const availableYears = useMemo(() => {
    const yrs = new Set<string>();
    upcomingDepartures.forEach((d) => {
      if (d.start_date && d.start_date.length >= 4) yrs.add(d.start_date.slice(0, 4));
    });
    return Array.from(yrs).sort();
  }, [upcomingDepartures]);

  const priceStats = useMemo(() => {
    if (upcomingDepartures.length === 0) {
      return {
        minCents: tour.price_cents,
        maxCents: tour.price_cents,
        customCount: 0,
      };
    }
    let minCents = Number.POSITIVE_INFINITY;
    let maxCents = 0;
    let customCount = 0;
    upcomingDepartures.forEach((d) => {
      const p = d.price_cents || tour.price_cents;
      if (p < minCents) minCents = p;
      if (p > maxCents) maxCents = p;
      if (p !== tour.price_cents || Boolean(d.season_label?.trim())) {
        customCount += 1;
      }
    });
    return {
      minCents: Number.isFinite(minCents) ? minCents : tour.price_cents,
      maxCents: maxCents || tour.price_cents,
      customCount,
    };
  }, [upcomingDepartures, tour.price_cents]);

  const filteredDepartures = useMemo(() => {
    return upcomingDepartures.filter((d) => {
      if (filterYear !== 'ALL' && !d.start_date.startsWith(filterYear)) return false;
      if (filterMonth !== 'ALL' && d.start_date.slice(5, 7) !== filterMonth) return false;
      if (onlyCustomPriced && d.price_cents === tour.price_cents && !d.season_label?.trim()) {
        return false;
      }
      return true;
    });
  }, [upcomingDepartures, filterYear, filterMonth, onlyCustomPriced, tour.price_cents]);

  // Compute which departures match the bulk rule
  const bulkMatchingIds = useMemo(() => {
    const set = new Set<string>();
    upcomingDepartures.forEach((d) => {
      if (bulkMode === 'months') {
        const yr = d.start_date.slice(0, 4);
        const mo = d.start_date.slice(5, 7);
        if (bulkYear !== 'ALL' && yr !== bulkYear) return;
        if (bulkSelectedMonths.includes(mo)) {
          set.add(d.id);
        }
      } else {
        if (!bulkStartDate || !bulkEndDate) return;
        if (d.start_date >= bulkStartDate && d.start_date <= bulkEndDate) {
          set.add(d.id);
        }
      }
    });
    return set;
  }, [upcomingDepartures, bulkMode, bulkSelectedMonths, bulkYear, bulkStartDate, bulkEndDate]);

  const toggleBulkMonth = (monthNum: string) => {
    setBulkSelectedMonths((prev) =>
      prev.includes(monthNum) ? prev.filter((m) => m !== monthNum) : [...prev, monthNum]
    );
  };

  const handleApplyBulkPricing = () => {
    if (bulkMatchingIds.size === 0) {
      setBulkFeedback('No upcoming departures match the selected months/date range.');
      return;
    }
    const rawNum = Number(bulkPriceInput);
    if (!Number.isFinite(rawNum)) {
      setBulkFeedback('Enter a valid price or adjustment value.');
      return;
    }

    const updated = upcomingDepartures.map((dep) => {
      if (!bulkMatchingIds.has(dep.id)) return dep;

      let nextPriceCents = dep.price_cents;
      if (bulkPriceMode === 'exact') {
        nextPriceCents = Math.max(100, Math.round(rawNum * 100));
      } else if (bulkPriceMode === 'percent') {
        nextPriceCents = Math.max(100, Math.round(tour.price_cents * (1 + rawNum / 100)));
      } else {
        nextPriceCents = Math.max(100, Math.round(tour.price_cents + rawNum * 100));
      }

      return {
        ...dep,
        price_cents: nextPriceCents,
        deposit_cents: Math.round(nextPriceCents * 0.1),
        season_label: bulkSeasonLabel.trim() || dep.season_label,
      };
    });

    onChangeDepartures(updated);
    setBulkFeedback(
      `Updated ${bulkMatchingIds.size} departure${bulkMatchingIds.size === 1 ? '' : 's'}${
        bulkSeasonLabel.trim() ? ` (${bulkSeasonLabel.trim()})` : ''
      }.`
    );
  };

  const handleUpdateSingleDeparture = (
    depId: string,
    patch: Partial<TourDeparture>
  ) => {
    const updated = upcomingDepartures.map((d) => {
      if (d.id !== depId) return d;
      const nextPrice =
        typeof patch.price_cents === 'number'
          ? Math.max(100, Math.round(patch.price_cents))
          : d.price_cents;
      return {
        ...d,
        ...patch,
        price_cents: nextPrice,
        deposit_cents:
          typeof patch.price_cents === 'number'
            ? Math.round(nextPrice * 0.1)
            : d.deposit_cents,
      };
    });
    onChangeDepartures(updated);
  };

  const handleResetSingleDeparture = (depId: string) => {
    handleUpdateSingleDeparture(depId, {
      price_cents: tour.price_cents,
      season_label: undefined,
    });
  };

  const handleDeleteDeparture = (depId: string) => {
    onChangeDepartures(upcomingDepartures.filter((d) => d.id !== depId));
  };

  const handleResetAllToBase = () => {
    const reset = upcomingDepartures.map((d) => ({
      ...d,
      price_cents: tour.price_cents,
      deposit_cents: Math.round(tour.price_cents * 0.1),
      season_label: undefined,
    }));
    onChangeDepartures(reset);
    setBulkFeedback(`Reset all ${reset.length} departures back to base tour price.`);
  };

  const handleAddCustomDeparture = () => {
    if (!newStartDate || !/^\d{4}-\d{2}-\d{2}$/.test(newStartDate)) return;
    const priceCents = Math.max(100, Math.round((Number(newPriceWhole) || 0) * 100)) || tour.price_cents;
    const cap = Math.max(1, Math.min(40, Number(newCapacity) || tour.max_pax || 12));
    const endDate =
      tour.tour_type === 'day' || tour.days <= 1
        ? newStartDate
        : addDaysToIso(newStartDate, Math.max(0, (tour.days || 1) - 1));

    const created: TourDeparture = {
      id: `dep-${tour.id}-${newStartDate}-${Math.random().toString(36).slice(2, 6)}`,
      tour_id: tour.id,
      start_date: newStartDate,
      end_date: endDate,
      price_cents: priceCents,
      deposit_cents: Math.round(priceCents * 0.1),
      capacity: cap,
      seats_booked: 0,
      status: 'guaranteed',
      season_label: newSeasonLabel.trim() || undefined,
    };

    const next = [...upcomingDepartures, created].sort((a, b) =>
      a.start_date.localeCompare(b.start_date)
    );
    onChangeDepartures(next);
    setNewStartDate('');
    setShowAddForm(false);
    setBulkFeedback(`Added custom departure on ${formatDateDisplay(created.start_date)}.`);
  };

  const datalistId = `season-presets-${tour.id}`;

  return (
    <div
      id="departure-seasonal-pricing-section"
      className="rounded-xl border border-primary/25 bg-card p-4 space-y-4"
    >
      <datalist id={datalistId}>
        {PRESET_SEASON_LABELS.map((lbl) => (
          <option key={lbl} value={lbl} />
        ))}
      </datalist>

      {/* Section Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
        <div>
          <h4 className="font-display text-sm font-bold text-foreground flex items-center gap-2">
            <CalendarRange className="size-4 text-primary" />
            <span>Per-Departure &amp; Seasonal / Holiday Pricing</span>
          </h4>
          <p className="text-[0.72rem] text-muted-foreground mt-0.5">
            Set individual prices for any departure date (e.g., March spring rate vs. September peak or Christmas holiday).
            All booking pages and Stripe checkout automatically use each departure&apos;s exact price.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[0.7rem]">
          <div className="rounded-lg border border-border bg-muted/40 px-2.5 py-1 font-mono">
            <span className="text-muted-foreground">Range: </span>
            <strong className="text-primary">
              {formatExactCurrency(priceStats.minCents, currencyCode)}
              {priceStats.maxCents > priceStats.minCents
                ? ` – ${formatExactCurrency(priceStats.maxCents, currencyCode)}`
                : ''}
            </strong>
          </div>
          <span className="rounded-lg border border-border bg-muted/40 px-2.5 py-1 font-semibold text-foreground">
            {priceStats.customCount} custom-priced / {upcomingDepartures.length} dates
          </span>
          {priceStats.customCount > 0 && (
            <button
              type="button"
              onClick={handleResetAllToBase}
              className="inline-flex items-center gap-1 rounded-md border border-input bg-background px-2.5 py-1 font-semibold text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer"
              title="Reset all departure prices to the tour base price"
            >
              <RotateCcw className="size-3" />
              <span>Reset All</span>
            </button>
          )}
        </div>
      </div>

      {/* Bulk Seasonal / Holiday Rule Builder */}
      <div className="rounded-xl border border-border bg-muted/25 p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
            <Sparkles className="size-3.5 text-primary" />
            <span>Bulk Seasonal / Holiday Pricing Rule</span>
          </span>
          <div className="flex items-center gap-1 rounded-lg border border-border bg-background p-0.5 text-[0.68rem]">
            <button
              type="button"
              onClick={() => setBulkMode('months')}
              className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer transition-colors ${
                bulkMode === 'months'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              By Month(s)
            </button>
            <button
              type="button"
              onClick={() => setBulkMode('range')}
              className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer transition-colors ${
                bulkMode === 'range'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              By Date Range
            </button>
          </div>
        </div>

        {bulkMode === 'months' ? (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <select
                value={bulkYear}
                onChange={(e) => setBulkYear(e.target.value)}
                className="rounded-md border border-input bg-background px-2 py-1 text-[0.7rem] font-semibold text-foreground"
              >
                <option value="ALL">All Years</option>
                {availableYears.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>

              {MONTH_LABELS.map((m) => {
                const active = bulkSelectedMonths.includes(m.num);
                return (
                  <button
                    key={m.num}
                    type="button"
                    onClick={() => toggleBulkMonth(m.num)}
                    className={`px-2 py-1 rounded-md text-[0.68rem] font-bold border transition-colors cursor-pointer ${
                      active
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'bg-background text-muted-foreground border-border hover:text-foreground hover:border-primary/40'
                    }`}
                  >
                    {m.short}
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            <div>
              <label className="block text-[0.65rem] font-bold uppercase text-muted-foreground mb-1">
                Period Start Date
              </label>
              <input
                type="date"
                value={bulkStartDate}
                onChange={(e) => setBulkStartDate(e.target.value)}
                className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-xs text-foreground"
              />
            </div>
            <div>
              <label className="block text-[0.65rem] font-bold uppercase text-muted-foreground mb-1">
                Period End Date
              </label>
              <input
                type="date"
                value={bulkEndDate}
                onChange={(e) => setBulkEndDate(e.target.value)}
                className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-xs text-foreground"
              />
            </div>
          </div>
        )}

        <div className="grid gap-2.5 sm:grid-cols-4 items-end">
          <div>
            <label className="block text-[0.65rem] font-bold uppercase text-muted-foreground mb-1">
              Pricing Action
            </label>
            <select
              value={bulkPriceMode}
              onChange={(e) => setBulkPriceMode(e.target.value as 'exact' | 'percent' | 'delta')}
              className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-xs text-foreground"
            >
              <option value="exact">Set Exact Price ({currencySymbol})</option>
              <option value="percent">Adjust Base by % (+/-)</option>
              <option value="delta">Adjust Base by {currencySymbol} (+/-)</option>
            </select>
          </div>

          <div>
            <label className="block text-[0.65rem] font-bold uppercase text-muted-foreground mb-1">
              {bulkPriceMode === 'exact'
                ? `Price (${currencyCode})`
                : bulkPriceMode === 'percent'
                ? 'Percent (e.g. +15 or -10)'
                : `Amount (${currencyCode}, e.g. +200)`}
            </label>
            <input
              type="number"
              value={bulkPriceInput}
              onChange={(e) => setBulkPriceInput(e.target.value)}
              className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-xs font-mono font-bold text-foreground"
            />
          </div>

          <div>
            <label className="block text-[0.65rem] font-bold uppercase text-muted-foreground mb-1">
              Season / Holiday Label
            </label>
            <input
              type="text"
              list={datalistId}
              value={bulkSeasonLabel}
              onChange={(e) => setBulkSeasonLabel(e.target.value)}
              placeholder="e.g. September Peak"
              className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-xs text-foreground"
            />
          </div>

          <button
            type="button"
            onClick={handleApplyBulkPricing}
            disabled={bulkMatchingIds.size === 0}
            className="inline-flex items-center justify-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-40 cursor-pointer h-[32px]"
          >
            <Check className="size-3.5" />
            <span>Apply ({bulkMatchingIds.size})</span>
          </button>
        </div>

        {bulkFeedback && (
          <p className="text-[0.7rem] font-semibold text-emerald-700 dark:text-emerald-400">
            {bulkFeedback}
          </p>
        )}
      </div>

      {/* Filter Bar + Add Custom Departure */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1 text-[0.7rem] font-semibold text-muted-foreground">
            <Filter className="size-3" /> Filter:
          </span>
          <select
            value={filterYear}
            onChange={(e) => setFilterYear(e.target.value)}
            className="rounded-md border border-input bg-background px-2 py-1 text-[0.7rem] font-semibold text-foreground"
          >
            <option value="ALL">All Years</option>
            {availableYears.map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>

          <select
            value={filterMonth}
            onChange={(e) => setFilterMonth(e.target.value)}
            className="rounded-md border border-input bg-background px-2 py-1 text-[0.7rem] font-semibold text-foreground"
          >
            <option value="ALL">All Months</option>
            {MONTH_LABELS.map((m) => (
              <option key={m.num} value={m.num}>
                {m.short}
              </option>
            ))}
          </select>

          <label className="inline-flex items-center gap-1.5 text-[0.7rem] text-muted-foreground cursor-pointer select-none">
            <input
              type="checkbox"
              checked={onlyCustomPriced}
              onChange={(e) => setOnlyCustomPriced(e.target.checked)}
              className="rounded border-border text-primary"
            />
            <span>Custom priced only</span>
          </label>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((prev) => !prev)}
          className="inline-flex items-center gap-1 rounded-md border border-primary/40 bg-primary/10 px-2.5 py-1 text-[0.7rem] font-bold text-primary hover:bg-primary hover:text-primary-foreground transition-colors cursor-pointer"
        >
          <Plus className="size-3.5" />
          <span>Add Custom / Holiday Date</span>
        </button>
      </div>

      {/* Add Custom Departure Inline Panel */}
      {showAddForm && (
        <div className="rounded-lg border border-primary/30 bg-primary/5 p-3 grid gap-2.5 sm:grid-cols-5 items-end">
          <div>
            <label className="block text-[0.65rem] font-bold uppercase text-muted-foreground mb-1">
              Start Date *
            </label>
            <input
              type="date"
              value={newStartDate}
              onChange={(e) => setNewStartDate(e.target.value)}
              className="w-full rounded-md border border-input bg-background px-2 py-1.5 text-xs text-foreground"
            />
          </div>
          <div>
            <label className="block text-[0.65rem] font-bold uppercase text-muted-foreground mb-1">
              Price ({currencyCode}) *
            </label>
            <input
              type="number"
              min={10}
              value={newPriceWhole}
              onChange={(e) => setNewPriceWhole(e.target.value)}
              className="w-full rounded-md border border-input bg-background px-2 py-1.5 text-xs font-mono font-bold text-foreground"
            />
          </div>
          <div>
            <label className="block text-[0.65rem] font-bold uppercase text-muted-foreground mb-1">
              Season / Holiday
            </label>
            <input
              type="text"
              list={datalistId}
              value={newSeasonLabel}
              onChange={(e) => setNewSeasonLabel(e.target.value)}
              placeholder="e.g. Holiday Special"
              className="w-full rounded-md border border-input bg-background px-2 py-1.5 text-xs text-foreground"
            />
          </div>
          <div>
            <label className="block text-[0.65rem] font-bold uppercase text-muted-foreground mb-1">
              Capacity
            </label>
            <input
              type="number"
              min={1}
              max={40}
              value={newCapacity}
              onChange={(e) => setNewCapacity(e.target.value)}
              className="w-full rounded-md border border-input bg-background px-2 py-1.5 text-xs font-mono text-foreground"
            />
          </div>
          <button
            type="button"
            disabled={!newStartDate}
            onClick={handleAddCustomDeparture}
            className="inline-flex items-center justify-center gap-1 rounded-md bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-40 cursor-pointer h-[32px]"
          >
            <Plus className="size-3.5" />
            <span>Add Date</span>
          </button>
        </div>
      )}

      {/* Individual Departures Table */}
      {filteredDepartures.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
          No upcoming departures match this filter. Adjust the month/year filter or click &ldquo;Add Custom / Holiday Date&rdquo;.
        </div>
      ) : (
        <div className="rounded-lg border border-border overflow-hidden">
          <div className="max-h-80 overflow-y-auto custom-scrollbar">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 z-10 bg-muted/95 backdrop-blur-xs text-[0.65rem] font-bold uppercase tracking-wider text-muted-foreground border-b border-border">
                <tr>
                  <th className="px-3 py-2">Departure Date</th>
                  <th className="px-3 py-2">Price ({currencyCode})</th>
                  <th className="px-3 py-2">Season / Holiday Tag</th>
                  <th className="px-3 py-2 w-20">Cap</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70 bg-background">
                {filteredDepartures.slice(0, visibleLimit).map((dep) => {
                  const diffCents = dep.price_cents - tour.price_cents;
                  const isCustom = diffCents !== 0 || Boolean(dep.season_label?.trim());
                  return (
                    <tr
                      key={dep.id}
                      className={`hover:bg-muted/30 transition-colors ${
                        isCustom ? 'bg-primary/[0.03]' : ''
                      }`}
                    >
                      <td className="px-3 py-2 whitespace-nowrap">
                        <div className="flex items-center gap-1.5 font-semibold text-foreground">
                          <Calendar className="size-3.5 text-primary shrink-0" />
                          <span>{formatDateDisplay(dep.start_date)}</span>
                        </div>
                        {dep.end_date && dep.end_date !== dep.start_date && (
                          <span className="text-[0.65rem] text-muted-foreground pl-5 block">
                            to {formatDateDisplay(dep.end_date)}
                          </span>
                        )}
                      </td>

                      <td className="px-3 py-2 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[0.7rem] font-bold text-muted-foreground">
                            {currencySymbol}
                          </span>
                          <input
                            type="number"
                            min={10}
                            value={Math.round(dep.price_cents / 100)}
                            onChange={(e) => {
                              const val = Math.max(10, Number(e.target.value) || 0);
                              handleUpdateSingleDeparture(dep.id, { price_cents: val * 100 });
                            }}
                            className="w-24 rounded border border-input bg-background px-2 py-1 font-mono font-bold text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                          />
                          {diffCents !== 0 && (
                            <span
                              className={`text-[0.65rem] font-bold px-1.5 py-0.5 rounded ${
                                diffCents > 0
                                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                  : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              }`}
                            >
                              {diffCents > 0 ? '+' : ''}
                              {currencySymbol}
                              {Math.round(diffCents / 100)}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-3 py-2">
                        <div className="relative flex items-center">
                          <Tag className="size-3 text-muted-foreground absolute left-2 pointer-events-none" />
                          <input
                            type="text"
                            list={datalistId}
                            value={dep.season_label || ''}
                            onChange={(e) =>
                              handleUpdateSingleDeparture(dep.id, {
                                season_label: e.target.value,
                              })
                            }
                            placeholder="Standard"
                            className="w-full min-w-[130px] rounded border border-input bg-background pl-6 pr-2 py-1 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                          />
                        </div>
                      </td>

                      <td className="px-3 py-2">
                        <input
                          type="number"
                          min={1}
                          max={40}
                          value={dep.capacity}
                          onChange={(e) =>
                            handleUpdateSingleDeparture(dep.id, {
                              capacity: Math.max(1, Number(e.target.value) || 1),
                            })
                          }
                          className="w-16 rounded border border-input bg-background px-2 py-1 font-mono text-xs text-foreground"
                        />
                      </td>

                      <td className="px-3 py-2 whitespace-nowrap">
                        <select
                          value={dep.status}
                          onChange={(e) =>
                            handleUpdateSingleDeparture(dep.id, { status: e.target.value })
                          }
                          className="rounded border border-input bg-background px-2 py-1 text-[0.7rem] font-semibold text-foreground"
                        >
                          <option value="guaranteed">Guaranteed</option>
                          <option value="filling_fast">Filling Fast</option>
                          <option value="sold_out">Sold Out</option>
                        </select>
                      </td>

                      <td className="px-3 py-2 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {isCustom && (
                            <button
                              type="button"
                              onClick={() => handleResetSingleDeparture(dep.id)}
                              title="Reset to tour base price"
                              className="p-1 rounded text-muted-foreground hover:text-primary hover:bg-muted cursor-pointer"
                            >
                              <RotateCcw className="size-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDeleteDeparture(dep.id)}
                            title="Remove this departure date"
                            className="p-1 rounded text-muted-foreground hover:text-destructive hover:bg-destructive/10 cursor-pointer"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {filteredDepartures.length > visibleLimit && (
            <div className="border-t border-border bg-muted/30 px-3 py-2 flex items-center justify-between text-[0.7rem]">
              <span className="text-muted-foreground">
                Showing {visibleLimit} of {filteredDepartures.length} departures
              </span>
              <button
                type="button"
                onClick={() => setVisibleLimit((prev) => prev + 50)}
                className="font-bold text-primary hover:underline cursor-pointer"
              >
                Load more dates
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
