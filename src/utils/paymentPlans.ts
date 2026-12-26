import { formatCentsWithCode, wholeUp } from './currencyFormat';
export type PaymentPlanType = 'deposit_installments' | 'full_pay';
export type InstallmentTerms = 1 | 2 | 3 | 4;

export interface AppliedPromoInput {
  code: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number; // 1..90 for percentage, cents for fixed
  currency: string;
  stackableWithFullPayDiscount: boolean;
}

export interface BookingCutoffOptions {
  tourType?: 'day' | 'multi_day' | string;
  isDayTour?: boolean;
  departureTime?: string | null; // "HH:MM" (24-hour clock), defaults to "09:00" for day tours
  timezoneOffsetMinutes?: number; // Destination UTC offset in minutes (e.g. +180 for Türkiye, +120 for Egypt)
}

export interface BookingCutoffStatus {
  instantBookingAllowed: boolean;
  inquiryOnly: boolean;
  isPast: boolean;
  daysUntilDeparture: number | null;
  hoursUntilDeparture: number | null;
  cutoffDate: string | null; // YYYY-MM-DD (in destination timezone for day tours, UTC for multi-day)
  cutoffTime: string | null; // "HH:MM" for day tours, null for multi-day
  cutoffDateTimeIso: string | null; // UTC ISO timestamp of cutoff moment
  cutoffLabel: string; // "48-Hour Cutoff" | "7-Day Cutoff"
  cutoffShortBadge: string; // "≤ 48h" | "≤ 7d"
  cutoffWindowText: string; // "48 hours before departure" | "7 days before departure"
  departureTime: string | null; // "HH:MM" for day tours
  isDayTour: boolean;
  reason: string;
}

export interface InstallmentEligibility {
  eligible: boolean;
  daysUntilDeparture: number | null;
  maxAllowedTerms: 0 | 1 | 2 | 3 | 4;
  finalDueDate: string | null; // YYYY-MM-DD (7 days before trip)
  reason: string;
}

export interface InstallmentItem {
  installmentNumber: number;
  totalInstallments: number;
  amountCents: number;
  currency: string;
  dueDate: string; // YYYY-MM-DD
  status: 'pending' | 'paid';
  paymentLinkUrl?: string;
  stripePaymentLinkId?: string;
  paidAt?: string;
}

export interface PaymentPlanBreakdown {
  paymentPlan: PaymentPlanType;
  installmentTerms: InstallmentTerms;
  installmentEligibility: InstallmentEligibility;
  isMultiDay: boolean;
  grossTotalCents: number;
  promoCode: string | null;
  promoDiscountCents: number;
  fullPayDiscountPercent: number;
  fullPayDiscountCents: number;
  netTotalCents: number;
  depositPercent: number;
  chargeNowCents: number;
  remainingBalanceCents: number;
  currency: string;
  installmentSchedule: InstallmentItem[];
}

export const DEPOSIT_PERCENT = 10;
export const MULTI_DAY_FULL_PAY_DISCOUNT_PERCENT = 5;
export const MAX_INSTALLMENT_TERMS = 4;
export const BOOKING_CUTOFF_DAYS = 7;
export const DAY_TOUR_BOOKING_CUTOFF_HOURS = 48;
export const DEFAULT_DAY_TOUR_DEPARTURE_TIME = '09:00';
export const MIN_DAYS_FOR_INSTALLMENTS = 8;
export const FINAL_PAYMENT_LEAD_DAYS = 7;

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

// Benchmark rates aligned with CurrencyContext (1 EUR base) for cross-currency fixed promo amounts
const BENCHMARK_EUR_RATES: Record<string, number> = {
  EUR: 1.0,
  USD: 1.085,
  GBP: 0.855,
  AUD: 1.672,
  CAD: 1.494,
  NZD: 1.823,
};

export function clampInstallmentTerms(value: unknown, maxTerms: number = MAX_INSTALLMENT_TERMS): InstallmentTerms {
  const safeMax = Math.max(1, Math.min(MAX_INSTALLMENT_TERMS, Math.floor(maxTerms)));
  const num = Number(value);
  if (Number.isInteger(num) && num >= 1 && num <= safeMax) {
    return num as InstallmentTerms;
  }
  return safeMax as InstallmentTerms;
}

function toIsoDate(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function addDaysUtc(baseDate: Date, days: number): Date {
  const copy = new Date(baseDate.getTime());
  copy.setUTCDate(copy.getUTCDate() + days);
  return copy;
}

function parseClockTime(raw?: string | null): { hours: number; minutes: number; normalized: string } {
  const fallback = { hours: 9, minutes: 0, normalized: DEFAULT_DAY_TOUR_DEPARTURE_TIME };
  if (!raw || typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  const match = /^([01]?\d|2[0-3]):([0-5]\d)(?:\s*(am|pm))?$/i.exec(trimmed);
  if (!match) return fallback;
  let hours = parseInt(match[1], 10);
  const minutes = parseInt(match[2], 10);
  const meridiem = match[3]?.toLowerCase();
  if (meridiem === 'pm' && hours < 12) hours += 12;
  if (meridiem === 'am' && hours === 12) hours = 0;
  return {
    hours,
    minutes,
    normalized: `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`,
  };
}

/**
 * Resolves the standard destination UTC offset (in minutes) for consistent client/server
 * 48-hour day-tour cutoff checks regardless of the user's or server's local clock.
 */
export function resolveTourTimezoneOffsetMinutes(tour?: {
  countries?: string[];
  region?: string;
  place?: string;
  slug?: string;
  title?: string;
} | null): number {
  if (!tour) return 180; // Default to Türkiye (UTC+3) where primary day tours operate
  const haystack = [
    ...(Array.isArray(tour.countries) ? tour.countries : []),
    tour.region || '',
    tour.place || '',
    tour.slug || '',
    tour.title || '',
  ]
    .join(' ')
    .toLowerCase();

  if (/\b(turkey|türkiye|turkiye|istanbul|ephesus|cappadocia|izmir|antalya)\b/.test(haystack)) return 180;
  if (/\b(egypt|cairo|luxor|giza|aswan|alexandria)\b/.test(haystack)) return 120;
  if (/\b(jordan|amman|petra|wadi rum)\b/.test(haystack)) return 180;
  if (/\b(greece|athens|santorini|crete)\b/.test(haystack)) return 120;
  if (/\b(morocco|marrakech|marrakesh|casablanca|fez)\b/.test(haystack)) return 60;
  if (/\b(oman|muscat|uae|dubai|abu dhabi|georgia|tbilisi|armenia)\b/.test(haystack)) return 240;
  if (/\b(japan|tokyo|kyoto|osaka)\b/.test(haystack)) return 540;
  if (/\b(italy|rome|spain|madrid|france|paris|croatia|balkans)\b/.test(haystack)) return 60;
  if (/\b(portugal|lisbon|uk|london|scotland|ireland|iceland)\b/.test(haystack)) return 0;
  if (/\b(peru|lima|cusco|colombia|mexico)\b/.test(haystack)) return -300;
  return 180;
}

/**
 * Resolves the default local departure time ("HH:MM") for a day tour when not explicitly stored on the departure.
 */
export function resolveDayTourDepartureTime(
  tour?: { departure_time?: string | null; slug?: string; title?: string } | null,
  departure?: { start_time?: string | null; departure_time?: string | null } | null
): string {
  const explicit = departure?.start_time || departure?.departure_time || tour?.departure_time;
  if (explicit && /^\s*([01]?\d|2[0-3]):[0-5]\d/.test(explicit)) {
    return parseClockTime(explicit).normalized;
  }
  const label = `${tour?.slug || ''} ${tour?.title || ''}`.toLowerCase();
  if (label.includes('sunrise')) return '06:30';
  return DEFAULT_DAY_TOUR_DEPARTURE_TIME;
}

export function formatCutoffDeadline(status: BookingCutoffStatus): string {
  if (!status.cutoffDate) return status.isDayTour ? '48 hours prior' : '7 days prior';
  const datePart = formatShortUtcDate(status.cutoffDate);
  if (status.isDayTour && status.cutoffTime) {
    return `${datePart} at ${status.cutoffTime}`;
  }
  return datePart;
}

function convertCentsBetweenCurrencies(amountCents: number, fromCurrency: string, toCurrency: string): number {
  const from = (fromCurrency || 'USD').toUpperCase();
  const to = (toCurrency || 'USD').toUpperCase();
  if (from === to) return Math.round(amountCents);
  const fromRate = BENCHMARK_EUR_RATES[from] || BENCHMARK_EUR_RATES.USD;
  const toRate = BENCHMARK_EUR_RATES[to] || BENCHMARK_EUR_RATES.USD;
  return Math.round((amountCents / fromRate) * toRate);
}

/**
 * Evaluates booking cutoff rules for a departure date:
 * - Day Tours (`isDayTour` / `tourType === 'day'`):
 *   - Cutoff is exactly 48 hours before the departure date and time (default 09:00 local destination time).
 *   - Within 48 hours of departure date & time: instant online booking is disabled; direct inquiry contact only.
 *   - 48+ hours before departure date & time: instant online booking is allowed.
 * - Multi-Day Tours:
 *   - Cutoff date is 7 days before departure.
 *   - Between 7 and 1 day before departure (and same-day departures): instant online booking is disabled; inquiry only.
 *   - 8+ days before departure: instant online booking is allowed (deposit + installments or full pay).
 * - Past departures: cannot be booked.
 */
export function evaluateBookingCutoff(
  departureDateStr?: string,
  referenceNow: Date = new Date(),
  options?: BookingCutoffOptions
): BookingCutoffStatus {
  const isDayTour = Boolean(options?.isDayTour || options?.tourType === 'day');
  const cutoffLabel = isDayTour ? '48-Hour Cutoff' : '7-Day Cutoff';
  const cutoffShortBadge = isDayTour ? '≤ 48h' : '≤ 7d';
  const cutoffWindowText = isDayTour ? '48 hours before departure' : '7 days before departure';

  if (!departureDateStr || !/^\d{4}-\d{2}-\d{2}$/.test(departureDateStr.trim())) {
    return {
      instantBookingAllowed: true,
      inquiryOnly: false,
      isPast: false,
      daysUntilDeparture: null,
      hoursUntilDeparture: null,
      cutoffDate: null,
      cutoffTime: null,
      cutoffDateTimeIso: null,
      cutoffLabel,
      cutoffShortBadge,
      cutoffWindowText,
      departureTime: isDayTour ? parseClockTime(options?.departureTime).normalized : null,
      isDayTour,
      reason: `Instant booking is available up to ${cutoffWindowText}.`,
    };
  }

  const trimmedDate = departureDateStr.trim();

  if (isDayTour) {
    const [yStr, mStr, dStr] = trimmedDate.split('-');
    const year = parseInt(yStr, 10);
    const month = parseInt(mStr, 10);
    const day = parseInt(dStr, 10);
    const clock = parseClockTime(options?.departureTime);
    const tzOffsetMinutes =
      typeof options?.timezoneOffsetMinutes === 'number' && Number.isFinite(options.timezoneOffsetMinutes)
        ? options.timezoneOffsetMinutes
        : 180; // Default Türkiye (UTC+3)

    const depWallUtcMs = Date.UTC(year, month - 1, day, clock.hours, clock.minutes, 0, 0);
    if (Number.isNaN(depWallUtcMs)) {
      return {
        instantBookingAllowed: true,
        inquiryOnly: false,
        isPast: false,
        daysUntilDeparture: null,
        hoursUntilDeparture: null,
        cutoffDate: null,
        cutoffTime: null,
        cutoffDateTimeIso: null,
        cutoffLabel,
        cutoffShortBadge,
        cutoffWindowText,
        departureTime: clock.normalized,
        isDayTour: true,
        reason: 'Instant booking is available up to 48 hours before departure.',
      };
    }

    const departureEpochMs = depWallUtcMs - tzOffsetMinutes * 60_000;
    const cutoffEpochMs = departureEpochMs - DAY_TOUR_BOOKING_CUTOFF_HOURS * HOUR_MS;
    const cutoffWallDate = new Date(depWallUtcMs - DAY_TOUR_BOOKING_CUTOFF_HOURS * HOUR_MS);
    const cutoffDate = toIsoDate(cutoffWallDate);
    const cutoffTime = `${String(cutoffWallDate.getUTCHours()).padStart(2, '0')}:${String(
      cutoffWallDate.getUTCMinutes()
    ).padStart(2, '0')}`;
    const cutoffDateTimeIso = new Date(cutoffEpochMs).toISOString();

    const msUntilDeparture = departureEpochMs - referenceNow.getTime();
    const hoursUntilDeparture = Math.floor(msUntilDeparture / HOUR_MS);
    const daysUntilDeparture = Math.floor(msUntilDeparture / DAY_MS);

    if (msUntilDeparture <= 0) {
      return {
        instantBookingAllowed: false,
        inquiryOnly: false,
        isPast: true,
        daysUntilDeparture: Math.min(-1, daysUntilDeparture),
        hoursUntilDeparture,
        cutoffDate,
        cutoffTime,
        cutoffDateTimeIso,
        cutoffLabel,
        cutoffShortBadge,
        cutoffWindowText,
        departureTime: clock.normalized,
        isDayTour: true,
        reason: 'This departure date and time has already passed. Please select an upcoming departure date.',
      };
    }

    if (msUntilDeparture < DAY_TOUR_BOOKING_CUTOFF_HOURS * HOUR_MS) {
      const remainingHours = Math.max(1, Math.ceil(msUntilDeparture / HOUR_MS));
      const timeLabel =
        remainingHours < 24
          ? `departs in ${remainingHours} hour${remainingHours === 1 ? '' : 's'}`
          : `departs in ${remainingHours} hours`;
      return {
        instantBookingAllowed: false,
        inquiryOnly: true,
        isPast: false,
        daysUntilDeparture: Math.max(0, daysUntilDeparture),
        hoursUntilDeparture: remainingHours,
        cutoffDate,
        cutoffTime,
        cutoffDateTimeIso,
        cutoffLabel,
        cutoffShortBadge,
        cutoffWindowText,
        departureTime: clock.normalized,
        isDayTour: true,
        reason: `Instant online booking for Day Tours closes 48 hours before departure (cutoff ${formatShortUtcDate(cutoffDate)} at ${cutoffTime}). Because this tour ${timeLabel}, please contact us via inquiry so our operations desk can confirm last-minute availability.`,
      };
    }

    return {
      instantBookingAllowed: true,
      inquiryOnly: false,
      isPast: false,
      daysUntilDeparture,
      hoursUntilDeparture,
      cutoffDate,
      cutoffTime,
      cutoffDateTimeIso,
      cutoffLabel,
      cutoffShortBadge,
      cutoffWindowText,
      departureTime: clock.normalized,
      isDayTour: true,
      reason: `Instant booking open until ${formatShortUtcDate(cutoffDate)} at ${cutoffTime} (48 hours before departure).`,
    };
  }

  const todayUtc = new Date(
    Date.UTC(referenceNow.getUTCFullYear(), referenceNow.getUTCMonth(), referenceNow.getUTCDate())
  );

  const depUtc = new Date(`${trimmedDate}T00:00:00Z`);
  if (Number.isNaN(depUtc.getTime())) {
    return {
      instantBookingAllowed: true,
      inquiryOnly: false,
      isPast: false,
      daysUntilDeparture: null,
      hoursUntilDeparture: null,
      cutoffDate: null,
      cutoffTime: null,
      cutoffDateTimeIso: null,
      cutoffLabel,
      cutoffShortBadge,
      cutoffWindowText,
      departureTime: null,
      isDayTour: false,
      reason: 'Instant booking is available up to 7 days before departure.',
    };
  }

  const daysUntilDeparture = Math.floor((depUtc.getTime() - todayUtc.getTime()) / DAY_MS);
  const hoursUntilDeparture = daysUntilDeparture * 24;
  const cutoffUtc = addDaysUtc(depUtc, -BOOKING_CUTOFF_DAYS);
  const cutoffDate = toIsoDate(cutoffUtc);
  const cutoffDateTimeIso = cutoffUtc.toISOString();

  if (daysUntilDeparture < 0) {
    return {
      instantBookingAllowed: false,
      inquiryOnly: false,
      isPast: true,
      daysUntilDeparture,
      hoursUntilDeparture,
      cutoffDate,
      cutoffTime: null,
      cutoffDateTimeIso,
      cutoffLabel,
      cutoffShortBadge,
      cutoffWindowText,
      departureTime: null,
      isDayTour: false,
      reason: 'This departure date has already passed. Please select an upcoming departure date.',
    };
  }

  if (daysUntilDeparture <= BOOKING_CUTOFF_DAYS) {
    const dayLabel =
      daysUntilDeparture === 0
        ? 'departs today'
        : `is in ${daysUntilDeparture} day${daysUntilDeparture === 1 ? '' : 's'}`;
    return {
      instantBookingAllowed: false,
      inquiryOnly: true,
      isPast: false,
      daysUntilDeparture,
      hoursUntilDeparture,
      cutoffDate,
      cutoffTime: null,
      cutoffDateTimeIso,
      cutoffLabel,
      cutoffShortBadge,
      cutoffWindowText,
      departureTime: null,
      isDayTour: false,
      reason: `Instant online booking closes 7 days before departure (cutoff ${formatShortUtcDate(cutoffDate)}). Because this trip ${dayLabel}, please contact us via inquiry so our team can confirm last-minute availability.`,
    };
  }

  return {
    instantBookingAllowed: true,
    inquiryOnly: false,
    isPast: false,
    daysUntilDeparture,
    hoursUntilDeparture,
    cutoffDate,
    cutoffTime: null,
    cutoffDateTimeIso,
    cutoffLabel,
    cutoffShortBadge,
    cutoffWindowText,
    departureTime: null,
    isDayTour: false,
    reason: `Instant booking open until ${formatShortUtcDate(cutoffDate)} (7 days before departure).`,
  };
}

/**
 * Evaluates installment eligibility and allowed term count based on departure date:
 * - Multi-Day Tours: cutoff date is 7 days before departure (<= 7 days is inquiry only).
 * - Day Tours: instant booking stays open up to 48 hours before departure date & time,
 *   while installments require 8+ days lead time (within 7 days of departure, Pay in Full applies).
 * - 8+ days before departure: 10% deposit + installments available, with final balance always due 7 days before departure.
 * - Available terms scale dynamically with lead time before the 7-day cutoff date:
 *   - 8–20 days out (1–13 day window): 1 installment (balance due on 7-day cutoff)
 *   - 21–36 days out (14–29 day window): up to 2 installments
 *   - 37–66 days out (30–59 day window): up to 3 installments
 *   - 67+ days out (60+ day window): up to 4 installments
 */
export function evaluateInstallmentEligibility(
  departureDateStr?: string,
  referenceNow: Date = new Date(),
  options?: BookingCutoffOptions
): InstallmentEligibility {
  const isDayTour = Boolean(options?.isDayTour || options?.tourType === 'day');
  const todayUtc = new Date(
    Date.UTC(referenceNow.getUTCFullYear(), referenceNow.getUTCMonth(), referenceNow.getUTCDate())
  );

  if (!departureDateStr || !/^\d{4}-\d{2}-\d{2}$/.test(departureDateStr.trim())) {
    return {
      eligible: true,
      daysUntilDeparture: null,
      maxAllowedTerms: 4,
      finalDueDate: null,
      reason: 'Up to 4 installments available — final balance due 7 days before departure.',
    };
  }

  const depUtc = new Date(`${departureDateStr.trim()}T00:00:00Z`);
  if (Number.isNaN(depUtc.getTime())) {
    return {
      eligible: true,
      daysUntilDeparture: null,
      maxAllowedTerms: 4,
      finalDueDate: null,
      reason: 'Up to 4 installments available — final balance due 7 days before departure.',
    };
  }

  const daysUntilDeparture = Math.floor((depUtc.getTime() - todayUtc.getTime()) / DAY_MS);
  const finalDueUtc = addDaysUtc(depUtc, -FINAL_PAYMENT_LEAD_DAYS);
  const finalDueDate = toIsoDate(finalDueUtc);

  if (daysUntilDeparture <= BOOKING_CUTOFF_DAYS) {
    return {
      eligible: false,
      daysUntilDeparture,
      maxAllowedTerms: 0,
      finalDueDate,
      reason:
        daysUntilDeparture < 0
          ? 'This departure date has passed.'
          : isDayTour
          ? 'Full payment is required for Day Tours within 7 days of departure. Instant booking remains open until 48 hours before departure.'
          : `Instant booking and installments close 7 days before departure (cutoff ${formatShortUtcDate(finalDueDate)}). Please submit an inquiry for departures within 7 days.`,
    };
  }

  // Remaining window until the mandatory 7-day pre-trip balance deadline
  const paymentWindowDays = daysUntilDeparture - FINAL_PAYMENT_LEAD_DAYS;
  let maxAllowedTerms: 1 | 2 | 3 | 4;
  if (paymentWindowDays >= 60) {
    maxAllowedTerms = 4;
  } else if (paymentWindowDays >= 30) {
    maxAllowedTerms = 3;
  } else if (paymentWindowDays >= 14) {
    maxAllowedTerms = 2;
  } else {
    maxAllowedTerms = 1;
  }

  return {
    eligible: true,
    daysUntilDeparture,
    maxAllowedTerms,
    finalDueDate,
    reason: `Up to ${maxAllowedTerms} installment${maxAllowedTerms === 1 ? '' : 's'} available — final payment due by ${formatShortUtcDate(finalDueDate)} (7 days before departure).`,
  };
}

/**
 * Generates evenly spaced due dates for 1..maxAllowedTerms installments,
 * always landing the final payment exactly 7 days before the departure date.
 */
export function computeInstallmentDueDates(
  terms: InstallmentTerms,
  departureDateStr?: string,
  referenceNow: Date = new Date()
): string[] {
  const todayUtc = new Date(
    Date.UTC(referenceNow.getUTCFullYear(), referenceNow.getUTCMonth(), referenceNow.getUTCDate())
  );

  const eligibility = evaluateInstallmentEligibility(departureDateStr, referenceNow);
  const effectiveTerms = eligibility.eligible
    ? clampInstallmentTerms(terms, Math.max(1, eligibility.maxAllowedTerms))
    : 1;

  if (eligibility.finalDueDate && eligibility.daysUntilDeparture !== null && eligibility.eligible) {
    const finalDueUtc = new Date(`${eligibility.finalDueDate}T00:00:00Z`);
    const totalWindowDays = Math.max(
      effectiveTerms,
      Math.floor((finalDueUtc.getTime() - todayUtc.getTime()) / DAY_MS)
    );

    const dates: string[] = [];
    for (let i = 1; i <= effectiveTerms; i++) {
      if (i === effectiveTerms) {
        dates.push(eligibility.finalDueDate);
      } else {
        const offsetDays = Math.max(i, Math.round((totalWindowDays * i) / effectiveTerms));
        dates.push(toIsoDate(addDaysUtc(todayUtc, offsetDays)));
      }
    }
    return dates;
  }

  // Fallback for flexible departure dates
  const dates: string[] = [];
  for (let i = 1; i <= effectiveTerms; i++) {
    dates.push(toIsoDate(addDaysUtc(todayUtc, i * 30)));
  }
  return dates;
}

/**
 * Computes promo code discount cents safely capped so net fare stays above Stripe's minimum ($1.00).
 */
export function computePromoDiscountCents(
  grossTotalCents: number,
  tourCurrency: string,
  promo?: AppliedPromoInput | null
): number {
  if (!promo || grossTotalCents <= 100) return 0;
  let rawDiscount = 0;
  if (promo.discountType === 'percentage') {
    const pct = Math.max(0, Math.min(90, promo.discountValue));
    rawDiscount = (grossTotalCents * pct) / 100;
  } else {
    const fixedInTourCurrency = convertCentsBetweenCurrencies(
      Math.max(0, promo.discountValue),
      promo.currency,
      tourCurrency
    );
    rawDiscount = fixedInTourCurrency;
  }
  // Never reduce order below 100 cents ($1.00) so Stripe charges remain valid
  return Math.max(0, Math.min(grossTotalCents - 100, grossTotalCents - wholeUp(grossTotalCents - rawDiscount)));
}

/** The discount for paying in full, on a total that is rounded up to a whole unit. */
export function computeFullPayDiscountCents(subtotalCents: number): number {
  return Math.max(0, subtotalCents - wholeUp((subtotalCents * (100 - MULTI_DAY_FULL_PAY_DISCOUNT_PERCENT)) / 100));
}

/**
 * Calculates authoritative tour payment plan amounts, promo code discount,
 * 5% multi-day full-pay discount, and departure-date-aware installment schedule in cents.
 * Shared between client UI and Express Stripe backend so numbers match to the exact cent.
 */
export function calculatePaymentPlan(params: {
  grossTotalCents: number;
  currency: string;
  isMultiDay: boolean;
  paymentPlan: PaymentPlanType;
  installmentTerms?: InstallmentTerms;
  departureDate?: string;
  promo?: AppliedPromoInput | null;
  referenceNow?: Date;
}): PaymentPlanBreakdown {
  const grossTotalCents = Math.max(0, Math.round(params.grossTotalCents));
  const currency = (params.currency || 'USD').toUpperCase();
  const isMultiDay = Boolean(params.isMultiDay);
  const eligibility = evaluateInstallmentEligibility(params.departureDate, params.referenceNow, {
    isDayTour: !isMultiDay,
  });

  // Enforce < 30 days rule: force full payment whenever installments are not eligible
  const requestedPlan: PaymentPlanType =
    params.paymentPlan === 'full_pay' ? 'full_pay' : 'deposit_installments';
  const effectivePlan: PaymentPlanType = eligibility.eligible ? requestedPlan : 'full_pay';

  const promoDiscountCents = computePromoDiscountCents(grossTotalCents, currency, params.promo);
  const promoCode = promoDiscountCents > 0 && params.promo ? params.promo.code.toUpperCase() : null;
  const subtotalAfterPromo = Math.max(100, grossTotalCents - promoDiscountCents);

  if (effectivePlan === 'full_pay') {
    const canApplyFullPayDiscount =
      isMultiDay && (!promoCode || Boolean(params.promo?.stackableWithFullPayDiscount));
    const fullPayDiscountPercent = canApplyFullPayDiscount ? MULTI_DAY_FULL_PAY_DISCOUNT_PERCENT : 0;
    const fullPayDiscountCents = canApplyFullPayDiscount
      ? computeFullPayDiscountCents(subtotalAfterPromo)
      : 0;
    const netTotalCents = Math.max(100, subtotalAfterPromo - fullPayDiscountCents);

    return {
      paymentPlan: 'full_pay',
      installmentTerms: 1,
      installmentEligibility: eligibility,
      isMultiDay,
      grossTotalCents,
      promoCode,
      promoDiscountCents,
      fullPayDiscountPercent,
      fullPayDiscountCents,
      netTotalCents,
      depositPercent: 100,
      chargeNowCents: netTotalCents,
      remainingBalanceCents: 0,
      currency,
      installmentSchedule: [],
    };
  }

  // 10% deposit today + remaining 90% split across 1..maxAllowedTerms (final payment 14 days before trip)
  const effectiveTerms = clampInstallmentTerms(
    params.installmentTerms ?? eligibility.maxAllowedTerms,
    Math.max(1, eligibility.maxAllowedTerms)
  );
  const netTotalCents = subtotalAfterPromo;
  const chargeNowCents = wholeUp((netTotalCents * DEPOSIT_PERCENT) / 100);
  const remainingBalanceCents = Math.max(0, netTotalCents - chargeNowCents);
  const dueDates = computeInstallmentDueDates(
    effectiveTerms,
    params.departureDate,
    params.referenceNow
  );

  // Whole amounts; the last instalment takes what is left.
  const baseInstallmentCents = Math.floor(remainingBalanceCents / effectiveTerms / 100) * 100;
  const remainderCents = remainingBalanceCents - baseInstallmentCents * effectiveTerms;

  const installmentSchedule: InstallmentItem[] = dueDates.map((dueDate, idx) => {
    const isLast = idx === effectiveTerms - 1;
    return {
      installmentNumber: idx + 1,
      totalInstallments: effectiveTerms,
      amountCents: baseInstallmentCents + (isLast ? remainderCents : 0),
      currency,
      dueDate,
      status: 'pending',
    };
  });

  return {
    paymentPlan: 'deposit_installments',
    installmentTerms: effectiveTerms,
    installmentEligibility: eligibility,
    isMultiDay,
    grossTotalCents,
    promoCode,
    promoDiscountCents,
    fullPayDiscountPercent: 0,
    fullPayDiscountCents: 0,
    netTotalCents,
    depositPercent: DEPOSIT_PERCENT,
    chargeNowCents,
    remainingBalanceCents,
    currency,
    installmentSchedule,
  };
}

export function formatExactCurrency(amountCents: number, currency: string = 'USD'): string {
  return formatCentsWithCode(amountCents, currency);
}

export function formatShortUtcDate(isoDate: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const parsed = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}
