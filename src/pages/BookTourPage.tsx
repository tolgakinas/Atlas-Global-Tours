import { countSingleOccupancy } from '../utils/rooming';
import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { useCardPayment } from '../utils/cardPayment';
import {
  Check,
  Calendar,
  Users,
  ArrowLeft,
  ArrowRight,
  CreditCard,
  Building,
  CheckCircle2,
  Lock,
  Download,
  AlertCircle,
  Loader2,
  Sparkles,
  ExternalLink,
  Copy,
  CalendarClock,
  Tag,
  X,
  Clock,
  MessageSquare,
  Send,
} from 'lucide-react';
import {
  TOURS_DATA,
  RoomingSelection,
  filterUpcomingDepartures,
  isPastDepartureDate,
} from '../data/toursData';
import { useTours } from '../context/ToursContext';
import { useCurrency } from '../context/CurrencyContext';
import { useAuth, Booking } from '../context/AuthContext';
import { DepartureDropdown } from '../components/DepartureDropdown';
import { RoomingSelector } from '../components/RoomingSelector';
import { DayTourCalendarPicker } from '../components/DayTourCalendarPicker';
import { DayTourPricingSelector } from '../components/DayTourPricingSelector';
import { AdvisorClientVoucher } from '../components/AdvisorClientVoucher';
import { finalizeCardPayment, StripePaymentForm } from '../components/StripePaymentForm';
import { MultiDayTravellersForm } from '../components/MultiDayTravellersForm';
import { calculateDayTourPricing } from '../utils/dayTourPricing';
import { trackLead, trackPurchase } from '../utils/analytics';
import { sendAdminBookingNotification, sendInquiryNotification } from '../utils/bookingNotifications';
import { generateBookingReference, resolveTourCode } from '../utils/bookingReference';
import {
  calculatePaymentPlan,
  evaluateBookingCutoff,
  evaluateInstallmentEligibility,
  formatCutoffDeadline,
  formatExactCurrency,
  formatShortUtcDate,
  resolveDayTourDepartureTime,
  resolveTourTimezoneOffsetMinutes,
  type AppliedPromoInput,
  type InstallmentItem,
  type InstallmentTerms,
  type PaymentPlanType,
} from '../utils/paymentPlans';
import {
  formatPromoBenefitLabel,
  normalizePromoCode,
  type PublicPromoSummary,
} from '../utils/promoCodes';
import {
  createEmptyFlightDetails,
  formatFlightLegText,
  formatTravellerManifestSummary,
  hasFlightDetails,
  syncTravellersWithGuests,
  validateMultiDayTravellers,
  type BookingFlightDetails,
  type BookingTraveller,
} from '../utils/travellerDetails';

interface BookTourPageProps {
  slug: string;
  initialDepartureId?: string;
  initialGuests?: number;
  initialRoomSelections?: RoomingSelection[];
  initialPaymentPlan?: PaymentPlanType;
  initialInstallmentTerms?: InstallmentTerms;
  onNavigate: (path: string) => void;
  onSelectTour: (slug: string) => void;
}

interface PendingStripeDraft {
  tourId: string;
  tourSlug: string;
  tourTitle: string;
  tourImage: string;
  tourCode: string;
  tourType: 'multi_day' | 'day';
  departureId?: string;
  departureDate: string;
  guests: number;
  leadName: string;
  leadEmail: string;
  leadPhone: string;
  leadNationality: string;
  specialRequests: string;
  roomSummary: string;
  travellers?: BookingTraveller[];
  flightDetails?: BookingFlightDetails;
  paymentPlan: PaymentPlanType;
  installmentTerms: InstallmentTerms;
  grossTotalCents: number;
  currency: string;
}

const STRIPE_DRAFT_PREFIX = 'agt_stripe_draft_';

export const BookTourPage: React.FC<BookTourPageProps> = ({
  slug,
  initialDepartureId,
  initialGuests = 2,
  initialRoomSelections,
  initialPaymentPlan,
  initialInstallmentTerms,
  onNavigate,
  onSelectTour,
}) => {
  const { tours, siteContent, bookDepartureSeats, fullPrices } = useTours();
  const { currency: displayCurrency, formatPrice } = useCurrency();
  const { user, addBooking } = useAuth();

  const tour = useMemo(() => {
    return tours.find((t) => t.slug === slug) || TOURS_DATA.find((t) => t.slug === slug) || TOURS_DATA[0];
  }, [tours, slug]);

  const upcomingDepartures = useMemo(
    () => filterUpcomingDepartures(tour.departuresList),
    [tour.departuresList]
  );

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [guests, setGuests] = useState(initialGuests);
  const [selectedDepartureId, setSelectedDepartureId] = useState(() => {
    if (initialDepartureId && upcomingDepartures.some((d) => d.id === initialDepartureId)) {
      return initialDepartureId;
    }
    // Empty means the first departure that can still be booked online (see selectedDeparture).
    return '';
  });

  const [roomSelections, setRoomSelections] = useState<RoomingSelection[]>(() => {
    if (initialRoomSelections && initialRoomSelections.length > 0) {
      return initialRoomSelections;
    }
    const defaults: RoomingSelection[] = [];
    for (let i = 0; i < initialGuests; i++) {
      defaults.push({
        travelerIndex: i,
        roomType: initialGuests === 1 ? 'single' : (initialGuests === 2 ? 'double' : 'twin'),
      });
    }
    return defaults;
  });

  // Traveler form state
  const [leadName, setLeadName] = useState(user?.name || '');
  const [leadEmail, setLeadEmail] = useState(user?.email || '');
  const [leadPhone, setLeadPhone] = useState(user?.phone || '');
  const [leadNationality, setLeadNationality] = useState('United States');
  const [specialRequests, setSpecialRequests] = useState('');

  // Multi-day per-traveller credentials & optional flight details
  const [travellers, setTravellers] = useState<BookingTraveller[]>(() =>
    syncTravellersWithGuests(initialGuests, [], {
      fullName: user?.name || '',
      email: user?.email || '',
      phone: user?.phone || '',
      nationality: 'United States',
    })
  );
  const [flightDetails, setFlightDetails] = useState<BookingFlightDetails>(() =>
    createEmptyFlightDetails()
  );
  const [showStep2Errors, setShowStep2Errors] = useState(false);

  // Payment plan & method state
  const [chosenPlan, setPaymentPlan] = useState<PaymentPlanType>(
    initialPaymentPlan || 'deposit_installments'
  );
  const [chosenTerms, setInstallmentTerms] = useState<InstallmentTerms>(
    initialInstallmentTerms || 2
  );
  const [paymentMethod, setPaymentMethod] = useState<'stripe' | 'wire'>('wire');
  const [agreeTerms, setAgreeTerms] = useState(false);

  // Last-minute inquiry form state (for departures 1-7 days before departure)
  const [inquiryNotes, setInquiryNotes] = useState('');
  const [inquirySubmitting, setInquirySubmitting] = useState(false);
  const [inquirySubmitted, setInquirySubmitted] = useState(false);
  const [inquiryError, setInquiryError] = useState<string | null>(null);

  // Promo code state
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<PublicPromoSummary | null>(null);
  const [promoLoading, setPromoLoading] = useState(false);
  const [promoError, setPromoError] = useState<string | null>(null);

  // Confirmed booking state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isFinalizingReturn, setIsFinalizingReturn] = useState(false);
  const [availabilityError, setAvailabilityError] = useState<string | null>(null);
  const [confirmedBookingRef, setConfirmedBookingRef] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<Booking | null>(null);
  const [showVoucherModal, setShowVoucherModal] = useState(false);
  const [confirmedRemainingSeats, setConfirmedRemainingSeats] = useState<number | null>(null);
  const [confirmedEmailSent, setConfirmedEmailSent] = useState<boolean | null>(null);
  const [copiedLinkIndex, setCopiedLinkIndex] = useState<number | null>(null);

  // Without card payment this page takes booking requests by email.
  const { available: cardPaymentAvailable } = useCardPayment();
  useEffect(() => {
    if (cardPaymentAvailable) setPaymentMethod('stripe');
  }, [cardPaymentAvailable]);
  const finalizedPiRef = useRef<Set<string>>(new Set());

  const isDayTour = tour.tour_type === 'day' || tour.days === 1;
  const isMultiDay = !isDayTour;

  const selectedDeparture = useMemo(() => {
    if (selectedDepartureId && upcomingDepartures.length > 0) {
      return upcomingDepartures.find((d) => d.id === selectedDepartureId) || upcomingDepartures[0];
    }
    const tzOffset = resolveTourTimezoneOffsetMinutes(tour);
    const firstInstant = upcomingDepartures.find((d) => {
      if (d.status === 'sold_out' || d.capacity - d.seats_booked <= 0) return false;
      return evaluateBookingCutoff(d.start_date, new Date(), {
        isDayTour,
        departureTime: isDayTour ? resolveDayTourDepartureTime(tour, d) : null,
        timezoneOffsetMinutes: tzOffset,
      }).instantBookingAllowed;
    });
    return firstInstant || upcomingDepartures[0];
  }, [upcomingDepartures, selectedDepartureId, tour, isDayTour]);

  const isSelectedDatePast = Boolean(
    selectedDeparture &&
      (isPastDepartureDate(selectedDeparture.start_date) ||
        (isDayTour &&
          evaluateBookingCutoff(selectedDeparture.start_date, new Date(), {
            isDayTour: true,
            departureTime: resolveDayTourDepartureTime(tour, selectedDeparture),
            timezoneOffsetMinutes: resolveTourTimezoneOffsetMinutes(tour),
          }).isPast))
  );

  const availableSeats = useMemo(() => {
    if (!selectedDeparture) return tour.max_pax || 10;
    if (selectedDeparture.status === 'sold_out') return 0;
    return Math.max(0, selectedDeparture.capacity - selectedDeparture.seats_booked);
  }, [selectedDeparture, tour.max_pax]);

  useEffect(() => {
    if (availableSeats > 0 && guests > availableSeats) {
      setGuests(availableSeats);
    }
  }, [availableSeats, guests]);

  useEffect(() => {
    setAvailabilityError(null);
  }, [selectedDepartureId, guests]);

  const leadDefaultsRef = useRef({
    fullName: leadName,
    email: leadEmail,
    phone: leadPhone,
    nationality: leadNationality,
  });
  leadDefaultsRef.current = {
    fullName: leadName,
    email: leadEmail,
    phone: leadPhone,
    nationality: leadNationality,
  };

  useEffect(() => {
    if (!isMultiDay) return;
    setTravellers((prev) => syncTravellersWithGuests(guests, prev, leadDefaultsRef.current));
  }, [guests, isMultiDay]);

  const handleMultiDayTravellersChange = useCallback(
    (next: BookingTraveller[]) => {
      setTravellers(next);
      const lead = next[0];
      if (lead) {
        setLeadName(lead.fullName);
        setLeadEmail(lead.email);
        setLeadPhone(lead.phone);
        setLeadNationality(lead.nationality);
      }
    },
    []
  );

  const pricePerPersonCents = selectedDeparture?.price_cents || tour.price_cents;

  const dayTourPricing = useMemo(() => {
    return calculateDayTourPricing(pricePerPersonCents, guests);
  }, [pricePerPersonCents, guests]);

  const singleSupplementPercent =
    tour.single_supplement_percent ?? siteContent.defaultSingleSupplementPercent ?? 15;

  const supplementPerPersonCents =
    typeof tour.single_supplement_cents === 'number' && tour.single_supplement_cents > 0
      ? tour.single_supplement_cents
      : Math.round(pricePerPersonCents * (singleSupplementPercent / 100));

  const singleRoomsCount = isDayTour
    ? 0
    : countSingleOccupancy(roomSelections, guests);

  const doubleCount = isDayTour
    ? 0
    : roomSelections.slice(0, guests).filter((s) => s.roomType === 'double').length;
  const twinCount = isDayTour
    ? 0
    : roomSelections.slice(0, guests).filter((s) => s.roomType === 'twin').length;

  const totalSupplementCents = isDayTour ? 0 : singleRoomsCount * supplementPerPersonCents;
  const grossTotalCents = isDayTour
    ? dayTourPricing.totalPriceCents
    : pricePerPersonCents * guests + totalSupplementCents;

  const resolvedDepartureDate = selectedDeparture ? selectedDeparture.start_date : 'Flexible';
  const tourTzOffsetMinutes = useMemo(() => resolveTourTimezoneOffsetMinutes(tour), [tour]);
  const selectedDepartureTime = useMemo(
    () => (isDayTour ? resolveDayTourDepartureTime(tour, selectedDeparture) : null),
    [isDayTour, tour, selectedDeparture]
  );

  // Booking cutoff rule: 48h before departure date & time for Day Tours, 7 days before departure for Multi-Day Tours
  const bookingCutoff = useMemo(
    () =>
      evaluateBookingCutoff(resolvedDepartureDate, new Date(), {
        isDayTour,
        departureTime: selectedDepartureTime,
        timezoneOffsetMinutes: tourTzOffsetMinutes,
      }),
    [resolvedDepartureDate, isDayTour, selectedDepartureTime, tourTzOffsetMinutes]
  );

  // Next instant-bookable departure with open seats for quick date switching
  const nextInstantBookableDeparture = useMemo(() => {
    return upcomingDepartures.find((d) => {
      const spots = Math.max(0, d.capacity - d.seats_booked);
      if (d.status === 'sold_out' || spots <= 0) return false;
      return evaluateBookingCutoff(d.start_date, new Date(), {
        isDayTour,
        departureTime: isDayTour ? resolveDayTourDepartureTime(tour, d) : null,
        timezoneOffsetMinutes: tourTzOffsetMinutes,
      }).instantBookingAllowed;
    });
  }, [upcomingDepartures, isDayTour, tour, tourTzOffsetMinutes]);

  // Reset to Step 1 and reset inquiry confirmation if user switches to a within-cutoff inquiry-only date
  useEffect(() => {
    setInquirySubmitted(false);
    setInquiryError(null);
    if (bookingCutoff.inquiryOnly && step > 1) {
      setStep(1);
    }
  }, [resolvedDepartureDate, bookingCutoff.inquiryOnly, step]);

  // Departure-date-based installment eligibility (final balance due 7 days before trip)
  const installmentEligibility = useMemo(
    () =>
      evaluateInstallmentEligibility(resolvedDepartureDate, new Date(), {
        isDayTour,
      }),
    [resolvedDepartureDate, isDayTour]
  );

  // The customer's choice is kept, and only limited while the chosen date is too close for it.
  const paymentPlan: PaymentPlanType = installmentEligibility.eligible ? chosenPlan : 'full_pay';
  const installmentTerms = Math.min(chosenTerms, installmentEligibility.maxAllowedTerms || chosenTerms) as InstallmentTerms;

  const handleCutoffInquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leadName.trim() || !leadEmail.trim()) {
      setInquiryError('Please provide your full name and email address so our team can reach you.');
      return;
    }
    setInquirySubmitting(true);
    setInquiryError(null);

    const leadTimeDetail = isDayTour
      ? bookingCutoff.hoursUntilDeparture !== null
        ? ` (${bookingCutoff.hoursUntilDeparture} hour${bookingCutoff.hoursUntilDeparture === 1 ? '' : 's'} away)`
        : ''
      : bookingCutoff.daysUntilDeparture !== null
      ? ` (${bookingCutoff.daysUntilDeparture} day${bookingCutoff.daysUntilDeparture === 1 ? '' : 's'} away)`
      : '';

    const formattedMessage = [
      `[Within ${bookingCutoff.cutoffLabel} Inquiry — Online Booking Closed]`,
      `Tour: ${tour.title}`,
      `Requested Departure: ${resolvedDepartureDate}${
        selectedDepartureTime ? ` at ${selectedDepartureTime}` : ''
      }${leadTimeDetail}`,
      `Guests: ${guests} ${isDayTour ? (guests === 1 ? 'adult' : 'adults') : guests === 1 ? 'traveller' : 'travellers'}`,
      !isDayTour ? `Preferred Rooming: ${roomSummaryString}` : '',
      inquiryNotes.trim() ? `Notes / Questions: ${inquiryNotes.trim()}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    try {

      const result = await sendInquiryNotification({
        source: `Booking Page — Last-Minute Cutoff Inquiry (${isDayTour ? '<= 48 Hours' : '<= 7 Days'})`,
        name: leadName.trim(),
        email: leadEmail.trim(),
        phone: leadPhone.trim(),
        destination: tour.title,
        travelDate: resolvedDepartureDate,
        guests: String(guests),
        message: formattedMessage,
      });

      if (!result.delivered) throw new Error('not delivered');
      setInquirySubmitted(true);
    } catch {
      setInquiryError('We could not send your inquiry right now. Please try again, or email info@atlasglobaltours.com.');
    } finally {
      setInquirySubmitting(false);
    }
  };

  const appliedPromoInput: AppliedPromoInput | null = useMemo(() => {
    if (!appliedPromo || fullPrices) return null;
    return {
      code: appliedPromo.code,
      discountType: appliedPromo.discountType,
      discountValue: appliedPromo.discountValue,
      currency: appliedPromo.currency,
      stackableWithFullPayDiscount: appliedPromo.stackableWithFullPayDiscount,
    };
  }, [appliedPromo, fullPrices]);

  // Authoritative plan calculations (exact match to server.ts)
  const activeBreakdown = useMemo(
    () =>
      calculatePaymentPlan({
        grossTotalCents,
        currency: tour.currency,
        isMultiDay,
        paymentPlan,
        installmentTerms,
        departureDate: resolvedDepartureDate,
        promo: appliedPromoInput,
        noDiscounts: fullPrices,
      }),
    [grossTotalCents, tour.currency, isMultiDay, paymentPlan, installmentTerms, resolvedDepartureDate, appliedPromoInput, fullPrices]
  );

  const fullPayPreview = useMemo(
    () =>
      calculatePaymentPlan({
        grossTotalCents,
        currency: tour.currency,
        isMultiDay,
        paymentPlan: 'full_pay',
        installmentTerms: 1,
        departureDate: resolvedDepartureDate,
        promo: appliedPromoInput,
        noDiscounts: fullPrices,
      }),
    [grossTotalCents, tour.currency, isMultiDay, resolvedDepartureDate, appliedPromoInput, fullPrices]
  );

  const depositPreview = useMemo(
    () =>
      calculatePaymentPlan({
        grossTotalCents,
        currency: tour.currency,
        isMultiDay,
        paymentPlan: 'deposit_installments',
        installmentTerms,
        departureDate: resolvedDepartureDate,
        promo: appliedPromoInput,
        noDiscounts: fullPrices,
      }),
    [grossTotalCents, tour.currency, isMultiDay, installmentTerms, resolvedDepartureDate, appliedPromoInput, fullPrices]
  );

  const handleApplyPromoCode = async () => {
    const cleanCode = normalizePromoCode(promoInput);
    if (!cleanCode) {
      setPromoError('Please enter a promo code.');
      return;
    }
    setPromoLoading(true);
    setPromoError(null);
    try {
      const res = await fetch('/api/promo-codes/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: cleanCode,
          tourId: tour.id,
          tourSlug: tour.slug,
          departureId: selectedDeparture?.id,
          departureDate: resolvedDepartureDate,
          guests,
          singleRoomsCount,
          paymentPlan,
          installmentTerms,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.valid || !data.promo) {
        setAppliedPromo(null);
        setPromoError(typeof data.error === 'string' ? data.error : 'Invalid promo code.');
        return;
      }
      setAppliedPromo(data.promo as PublicPromoSummary);
      setPromoInput((data.promo as PublicPromoSummary).code);
      setPromoError(null);
    } catch {
      setPromoError('Unable to validate promo code right now. Please try again.');
    } finally {
      setPromoLoading(false);
    }
  };

  const handleRemovePromoCode = () => {
    setAppliedPromo(null);
    setPromoInput('');
    setPromoError(null);
  };

  // Clear applied promo if cart subtotal drops below minimum order or tour scope changes
  useEffect(() => {
    if (!appliedPromo) return;
    if (appliedPromo.minOrderCents && grossTotalCents < appliedPromo.minOrderCents) {
      setAppliedPromo(null);
      setPromoError(
        `Promo code ${appliedPromo.code} requires a minimum booking total of ${formatExactCurrency(
          appliedPromo.minOrderCents,
          tour.currency
        )}.`
      );
      return;
    }
    if (appliedPromo.appliesTo === 'multi_day' && !isMultiDay) {
      setAppliedPromo(null);
      setPromoError(`Promo code ${appliedPromo.code} is only valid for multi-day tours.`);
      return;
    }
    if (appliedPromo.appliesTo === 'day_tour' && isMultiDay) {
      setAppliedPromo(null);
      setPromoError(`Promo code ${appliedPromo.code} is only valid for day tours.`);
    }
  }, [appliedPromo, grossTotalCents, isMultiDay, tour.currency]);

  const roomSummaryString = useMemo(() => {
    if (isDayTour) {
      return 'Day Excursion (No lodging required)';
    }
    if (guests === 1 && doubleCount > 0) {
      return `1 Double Room, Single Use (+${singleSupplementPercent}% supplement)`;
    }
    if (guests === 1 && twinCount > 0) {
      return `Twin Share, roommate requested (+${singleSupplementPercent}% supplement if no match)`;
    }
    const parts: string[] = [];
    if (doubleCount > 0) parts.push(`${Math.ceil(doubleCount / 2)} Double Room (Couples)`);
    if (twinCount > 0) parts.push(`${Math.ceil(twinCount / 2)} Twin Share (2 Beds)`);
    if (singleRoomsCount > 0) parts.push(`${singleRoomsCount} Single Room (+${singleSupplementPercent}% supplement)`);
    return parts.join(', ') || 'Standard rooming';
  }, [isDayTour, guests, doubleCount, twinCount, singleRoomsCount, singleSupplementPercent]);

  const multiDayValidation = useMemo(
    () => validateMultiDayTravellers(travellers, resolvedDepartureDate),
    [travellers, resolvedDepartureDate]
  );

  const savePendingStripeDraft = useCallback(
    (paymentIntentId: string) => {
      const draft: PendingStripeDraft = {
        tourId: tour.id,
        tourSlug: tour.slug,
        tourTitle: tour.title,
        tourImage: tour.hero_image,
        tourCode: resolveTourCode(tour),
        tourType: isMultiDay ? 'multi_day' : 'day',
        departureId: selectedDeparture?.id,
        departureDate: resolvedDepartureDate,
        guests,
        leadName,
        leadEmail,
        leadPhone,
        leadNationality,
        specialRequests,
        roomSummary: roomSummaryString,
        travellers: isMultiDay ? travellers : undefined,
        flightDetails: isMultiDay ? flightDetails : undefined,
        paymentPlan,
        installmentTerms,
        grossTotalCents,
        currency: tour.currency,
      };
      try {
        sessionStorage.setItem(`${STRIPE_DRAFT_PREFIX}${paymentIntentId}`, JSON.stringify(draft));
      } catch {
        // Ignore storage errors in restricted contexts
      }
    },
    [
      tour,
      isMultiDay,
      selectedDeparture,
      resolvedDepartureDate,
      guests,
      leadName,
      leadEmail,
      leadPhone,
      leadNationality,
      specialRequests,
      roomSummaryString,
      travellers,
      flightDetails,
      paymentPlan,
      installmentTerms,
      grossTotalCents,
    ]
  );

  const finalizeStripeBooking = useCallback(
    async (paymentIntentId: string, draftOverride?: PendingStripeDraft) => {
      if (finalizedPiRef.current.has(paymentIntentId)) return;
      finalizedPiRef.current.add(paymentIntentId);

      setIsSubmitting(true);
      setAvailabilityError(null);

      const activeTourCode = draftOverride?.tourCode || resolveTourCode(tour);
      const activeTourType: 'multi_day' | 'day' =
        draftOverride?.tourType || (isMultiDay ? 'multi_day' : 'day');
      const activeIsMultiDay = activeTourType === 'multi_day';
      const activeDepartureDate = draftOverride?.departureDate || resolvedDepartureDate;
      const activeGuests = draftOverride?.guests ?? guests;
      const activeLeadName = draftOverride?.leadName || leadName;
      const activeLeadEmail = draftOverride?.leadEmail || leadEmail;
      const activeLeadPhone = draftOverride?.leadPhone || leadPhone;
      const activeLeadNationality = draftOverride?.leadNationality || leadNationality;
      const activeRoomSummary = draftOverride?.roomSummary || roomSummaryString;
      const activeSpecialReq = draftOverride?.specialRequests ?? specialRequests;
      const activeDepartureId = draftOverride?.departureId || selectedDeparture?.id;
      const activeTravellers = activeIsMultiDay ? (draftOverride?.travellers || travellers) : undefined;
      const activeFlightDetails = activeIsMultiDay ? (draftOverride?.flightDetails || flightDetails) : undefined;
      const leadTraveller = activeTravellers?.[0];

      const preGeneratedRef = generateBookingReference(activeTourCode, activeDepartureDate);

      try {
        const { ok, data } = await finalizeCardPayment(paymentIntentId, preGeneratedRef);
        if (!ok || !data.verified) {
          finalizedPiRef.current.delete(paymentIntentId);
          setAvailabilityError(
            typeof data.error === 'string' && data.verified === false
              ? data.error
              : `Your payment may have gone through, but we could not finish your booking. Please do not pay again. Email info@atlasglobaltours.com with this payment number: ${paymentIntentId}`
          );
          setIsSubmitting(false);
          setIsFinalizingReturn(false);
          return;
        }

        const verifiedCurrency: string = data.currency || draftOverride?.currency || tour.currency;
        const verifiedPlan: PaymentPlanType =
          data.paymentPlan === 'full_pay' ? 'full_pay' : 'deposit_installments';
        const verifiedInstallments: InstallmentItem[] = Array.isArray(data.installments)
          ? data.installments
          : [];
        const verifiedNetTotalCents: number =
          typeof data.netTotalCents === 'number' ? data.netTotalCents : activeBreakdown.netTotalCents;
        const verifiedGrossTotalCents: number =
          typeof data.grossTotalCents === 'number' ? data.grossTotalCents : grossTotalCents;
        const verifiedPromoCode: string | undefined =
          typeof data.promoCode === 'string' && data.promoCode ? data.promoCode : undefined;
        const verifiedPromoDiscountCents: number =
          typeof data.promoDiscountCents === 'number' ? data.promoDiscountCents : 0;
        const verifiedDiscountCents: number =
          typeof data.fullPayDiscountCents === 'number' ? data.fullPayDiscountCents : 0;
        const verifiedAmountPaidCents: number =
          typeof data.amountPaidCents === 'number' ? data.amountPaidCents : activeBreakdown.chargeNowCents;
        const verifiedRemainingCents: number =
          typeof data.remainingBalanceCents === 'number' ? data.remainingBalanceCents : 0;

        const fullSpecialRequests = [
          `Room Configuration: ${activeRoomSummary}`,
          activeSpecialReq ? `Special Requests: ${activeSpecialReq}` : '',
        ]
          .filter(Boolean)
          .join('\n');

        const combinedDietary = activeTravellers
          ?.map((t, i) =>
            t.dietaryNotes?.trim() ? `${i === 0 ? 'Lead' : `Traveller ${i + 1}`}: ${t.dietaryNotes.trim()}` : null
          )
          .filter(Boolean)
          .join('; ');

        // 1. Reduce live seat availability on selected departure
        const seatUpdate =
          activeDepartureId || activeDepartureDate !== 'Flexible'
            ? bookDepartureSeats(
                draftOverride?.tourId || tour.id,
                activeDepartureId || activeDepartureDate,
                activeGuests
              )
            : null;

        // 2. Save confirmed booking with Stripe payment details & installment Payment Links
        const newBooking = addBooking({
          reference: typeof data.bookingReference === 'string' ? data.bookingReference : preGeneratedRef,
          tourCode: activeTourCode,
          tourType: activeTourType,
          tourId: draftOverride?.tourId || tour.id,
          tourSlug: draftOverride?.tourSlug || tour.slug,
          tourTitle: draftOverride?.tourTitle || tour.title,
          tourImage: draftOverride?.tourImage || tour.hero_image,
          departureDate: activeDepartureDate,
          guests: activeGuests,
          totalPriceCents: verifiedNetTotalCents,
          grossTotalCents: verifiedGrossTotalCents,
          promoCode: verifiedPromoCode,
          promoDiscountCents: verifiedPromoDiscountCents,
          fullPayDiscountCents: verifiedDiscountCents,
          paidAmountCents: verifiedAmountPaidCents,
          remainingBalanceCents: verifiedRemainingCents,
          currency: verifiedCurrency,
          leadName: activeLeadName,
          leadEmail: activeLeadEmail,
          leadPhone: activeLeadPhone,
          specialRequests: fullSpecialRequests,
          dietaryNotes: combinedDietary || undefined,
          emergencyContactName: leadTraveller?.nextOfKinName || undefined,
          emergencyContactPhone: leadTraveller?.nextOfKinPhone || undefined,
          travellers: activeTravellers,
          flightDetails: activeFlightDetails,
          paymentStatus: verifiedPlan === 'full_pay' ? 'paid' : 'deposit_paid',
          paymentPlan: verifiedPlan,
          installmentTerms: data.installmentTerms,
          stripePaymentIntentId: paymentIntentId,
          installments: verifiedInstallments,
        });

        const installmentSummaryLines =
          verifiedInstallments.length > 0
            ? verifiedInstallments
                .map(
                  (inst) =>
                    `Installment ${inst.installmentNumber}/${inst.totalInstallments}: ${formatExactCurrency(
                      inst.amountCents,
                      inst.currency
                    )} due ${inst.dueDate}${inst.paymentLinkUrl ? ` — Pay Link: ${inst.paymentLinkUrl}` : ''}`
                )
                .join('\n')
            : undefined;

        const paymentPlanLabel =
          verifiedPlan === 'full_pay'
            ? verifiedDiscountCents > 0
              ? 'Pay in Full (5% Multi-Day Discount)'
              : 'Pay in Full (100%)'
            : `10% Deposit + ${verifiedInstallments.length} Scheduled Installment${
                verifiedInstallments.length === 1 ? '' : 's'
              }`;

        const manifestSummary =
          activeIsMultiDay && activeTravellers && activeTravellers.length > 0
            ? formatTravellerManifestSummary(activeTravellers, activeFlightDetails)
            : undefined;

        const flightSummary = activeIsMultiDay
          ? hasFlightDetails(activeFlightDetails) || activeFlightDetails?.notes?.trim()
            ? `Arrival: ${formatFlightLegText(activeFlightDetails?.arrival)}\nDeparture: ${formatFlightLegText(
                activeFlightDetails?.departure
              )}${activeFlightDetails?.notes?.trim() ? `\nNotes: ${activeFlightDetails.notes.trim()}` : ''}`
            : 'Pending (traveller can complete later in Traveller Portal)'
          : undefined;

        trackPurchase({
          reference: newBooking.reference,
          tourTitle: draftOverride?.tourTitle || tour.title,
          tourSlug: draftOverride?.tourSlug || tour.slug,
          amountPaidCents: verifiedAmountPaidCents,
          currency: verifiedCurrency,
        });

        // 3. Notify operations team & send traveler confirmation email
        const notifyResult = await sendAdminBookingNotification({
          reference: newBooking.reference,
          tourCode: activeTourCode,
          tourTitle: draftOverride?.tourTitle || tour.title,
          tourSlug: draftOverride?.tourSlug || tour.slug,
          departureDate: activeDepartureDate,
          guests: activeGuests,
          remainingSeats: seatUpdate?.remainingSeats,
          capacity: seatUpdate?.capacity,
          totalPriceFormatted: formatExactCurrency(verifiedNetTotalCents, verifiedCurrency),
          amountPaidFormatted: formatExactCurrency(verifiedAmountPaidCents, verifiedCurrency),
          remainingBalanceFormatted:
            verifiedRemainingCents > 0
              ? formatExactCurrency(verifiedRemainingCents, verifiedCurrency)
              : undefined,
          discountFormatted:
            verifiedDiscountCents > 0
              ? `-${formatExactCurrency(verifiedDiscountCents, verifiedCurrency)}`
              : undefined,
          promoCode: verifiedPromoCode,
          promoDiscountFormatted:
            verifiedPromoCode && verifiedPromoDiscountCents > 0
              ? `-${formatExactCurrency(verifiedPromoDiscountCents, verifiedCurrency)}`
              : undefined,
          paymentPlanLabel,
          stripePaymentIntentId: paymentIntentId,
          installmentSummary: installmentSummaryLines,
          currency: verifiedCurrency,
          leadName: activeLeadName,
          leadEmail: activeLeadEmail,
          leadPhone: activeLeadPhone,
          leadNationality: activeLeadNationality,
          paymentMethod: 'Stripe (Card / Apple Pay / Google Pay / Klarna)',
          roomSummary: activeRoomSummary,
          specialRequests: fullSpecialRequests,
          travellerManifestSummary: manifestSummary,
          flightSummary,
        });
        setConfirmedEmailSent(notifyResult.travelerDelivered);

        try {
          sessionStorage.removeItem(`${STRIPE_DRAFT_PREFIX}${paymentIntentId}`);
        } catch {
          // ignore
        }

        if (draftOverride) {
          setLeadName(draftOverride.leadName);
          setLeadEmail(draftOverride.leadEmail);
          setLeadPhone(draftOverride.leadPhone);
          setGuests(draftOverride.guests);
          if (draftOverride.travellers) setTravellers(draftOverride.travellers);
          if (draftOverride.flightDetails) setFlightDetails(draftOverride.flightDetails);
        }

        setConfirmedRemainingSeats(seatUpdate ? seatUpdate.remainingSeats : null);
        setConfirmedBooking(newBooking);
        setConfirmedBookingRef(newBooking.reference);
      } catch (err) {
        finalizedPiRef.current.delete(paymentIntentId);
        setAvailabilityError(
          `Your payment may have gone through, but we could not finish your booking. Please do not pay again. Email info@atlasglobaltours.com with this payment number: ${paymentIntentId}`
        );
      } finally {
        setIsSubmitting(false);
        setIsFinalizingReturn(false);
      }
    },
    [
      tour,
      isMultiDay,
      resolvedDepartureDate,
      guests,
      leadName,
      leadEmail,
      leadPhone,
      leadNationality,
      roomSummaryString,
      specialRequests,
      travellers,
      flightDetails,
      selectedDeparture,
      activeBreakdown,
      grossTotalCents,
      bookDepartureSeats,
      addBooking,
    ]
  );

  // Detect redirect return from Klarna / 3D Secure Stripe confirmation
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const piId = params.get('payment_intent');
    const redirectStatus = params.get('redirect_status');
    const isStripeReturn = params.get('stripe_return') === '1';

    if (!isStripeReturn || !piId) return;

    // Clean query params from URL bar without reloading
    window.history.replaceState({}, '', window.location.pathname);

    if (redirectStatus && redirectStatus !== 'succeeded' && redirectStatus !== 'processing') {
      setStep(3);
      setAvailabilityError('Your payment was not completed. Please try again or choose another payment method.');
      return;
    }

    let draft: PendingStripeDraft | undefined;
    try {
      const raw = sessionStorage.getItem(`${STRIPE_DRAFT_PREFIX}${piId}`);
      if (raw) {
        draft = JSON.parse(raw) as PendingStripeDraft;
      }
    } catch {
      // fallback to current state
    }

    setIsFinalizingReturn(true);
    finalizeStripeBooking(piId, draft);
  }, [finalizeStripeBooking]);

  // Bank Wire Transfer booking handler
  const handleWireTransferBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!agreeTerms || isSubmitting || paymentMethod !== 'wire') return;

    if (isSelectedDatePast || isPastDepartureDate(resolvedDepartureDate)) {
      setAvailabilityError('Cannot book a past departure date. Please choose an upcoming departure date.');
      return;
    }

    if (!bookingCutoff.instantBookingAllowed) {
      setAvailabilityError(bookingCutoff.reason);
      return;
    }

    if (selectedDeparture && (availableSeats <= 0 || guests > availableSeats)) {
      setAvailabilityError(
        availableSeats <= 0
          ? 'This departure date is now sold out. Please select another available date.'
          : `Only ${availableSeats} spot${availableSeats === 1 ? '' : 's'} remaining on this departure. Please adjust your passenger count or choose another date.`
      );
      return;
    }

    setIsSubmitting(true);
    setAvailabilityError(null);

    const fullSpecialRequests = [
      `Room Configuration: ${roomSummaryString}`,
      !cardPaymentAvailable && !fullPrices && promoInput.trim() ? `Promo code to check: ${promoInput.trim()}` : '',
      specialRequests ? `Special Requests: ${specialRequests}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const tourCode = resolveTourCode(tour);
    const activeTravellers = isMultiDay ? travellers : undefined;
    const activeFlightDetails = isMultiDay ? flightDetails : undefined;
    const combinedDietary = activeTravellers
      ?.map((t, i) =>
        t.dietaryNotes?.trim() ? `${i === 0 ? 'Lead' : `Traveller ${i + 1}`}: ${t.dietaryNotes.trim()}` : null
      )
      .filter(Boolean)
      .join('; ');

    const reference = generateBookingReference(tourCode, resolvedDepartureDate);

    const manifestSummary =
      isMultiDay && activeTravellers && activeTravellers.length > 0
        ? formatTravellerManifestSummary(activeTravellers, activeFlightDetails)
        : undefined;

    const flightSummary = isMultiDay
      ? hasFlightDetails(activeFlightDetails) || activeFlightDetails?.notes?.trim()
        ? `Arrival: ${formatFlightLegText(activeFlightDetails?.arrival)}\nDeparture: ${formatFlightLegText(
            activeFlightDetails?.departure
          )}${activeFlightDetails?.notes?.trim() ? `\nNotes: ${activeFlightDetails.notes.trim()}` : ''}`
        : 'Pending (traveller can complete later in Traveller Portal)'
      : undefined;

    const notifyResult = await sendAdminBookingNotification({
      reference,
      tourCode,
      tourTitle: tour.title,
      tourSlug: tour.slug,
      departureDate: resolvedDepartureDate,
      guests,
      totalPriceFormatted: formatExactCurrency(activeBreakdown.netTotalCents, tour.currency),
      depositFormatted: formatExactCurrency(activeBreakdown.chargeNowCents, tour.currency),
      discountFormatted:
        activeBreakdown.fullPayDiscountCents > 0
          ? `-${formatExactCurrency(activeBreakdown.fullPayDiscountCents, tour.currency)}`
          : undefined,
      promoCode: activeBreakdown.promoCode || undefined,
      promoDiscountFormatted:
        activeBreakdown.promoCode && activeBreakdown.promoDiscountCents > 0
          ? `-${formatExactCurrency(activeBreakdown.promoDiscountCents, tour.currency)}`
          : undefined,
      paymentPlanLabel:
        activeBreakdown.paymentPlan === 'full_pay'
          ? `Bank Wire — Full Payment${activeBreakdown.fullPayDiscountPercent > 0 ? ' (5% Multi-Day Discount)' : ''}`
          : `Bank Wire — 10% Deposit + ${activeBreakdown.installmentTerms} Installment${activeBreakdown.installmentTerms > 1 ? 's' : ''}`,
      currency: tour.currency,
      leadName,
      leadEmail,
      leadPhone,
      leadNationality,
      paymentMethod: 'Bank Wire Transfer (Invoice Requested)',
      roomSummary: roomSummaryString,
      specialRequests: fullSpecialRequests,
      travellerManifestSummary: manifestSummary,
      flightSummary,
    });
    // Nothing is reserved unless the team has the request.
    if (!notifyResult.delivered) {
      setAvailabilityError(
        'We could not send your booking request, so nothing has been reserved. Please try again, or email info@atlasglobaltours.com.'
      );
      setIsSubmitting(false);
      return;
    }

    trackLead('Booking Page: bank transfer booking', tour.title);
    if (selectedDeparture) {
      bookDepartureSeats(tour.id, selectedDeparture.id || selectedDeparture.start_date, guests);
    }
    const newBooking = addBooking({
      reference,
      tourCode,
      tourType: isMultiDay ? 'multi_day' : 'day',
      tourId: tour.id,
      tourSlug: tour.slug,
      tourTitle: tour.title,
      tourImage: tour.hero_image,
      departureDate: resolvedDepartureDate,
      guests,
      totalPriceCents: activeBreakdown.netTotalCents,
      grossTotalCents: activeBreakdown.grossTotalCents,
      promoCode: activeBreakdown.promoCode || undefined,
      promoDiscountCents: activeBreakdown.promoDiscountCents,
      fullPayDiscountCents: activeBreakdown.fullPayDiscountCents,
      paidAmountCents: 0,
      remainingBalanceCents: activeBreakdown.netTotalCents,
      currency: tour.currency,
      leadName,
      leadEmail,
      leadPhone,
      specialRequests: fullSpecialRequests,
      dietaryNotes: combinedDietary || undefined,
      emergencyContactName: activeTravellers?.[0]?.nextOfKinName || undefined,
      emergencyContactPhone: activeTravellers?.[0]?.nextOfKinPhone || undefined,
      travellers: activeTravellers,
      flightDetails: activeFlightDetails,
      paymentStatus: 'pending',
      paymentPlan: 'wire',
      installmentTerms: activeBreakdown.paymentPlan === 'deposit_installments' ? activeBreakdown.installmentTerms : undefined,
      installments: activeBreakdown.installmentSchedule,
    });

    setConfirmedEmailSent(notifyResult.travelerDelivered);
    setConfirmedRemainingSeats(null);
    setConfirmedBooking(newBooking);
    setConfirmedBookingRef(newBooking.reference);
    setIsSubmitting(false);
  };

  const handleCopyPaymentLink = async (url: string, idx: number) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLinkIndex(idx);
      window.setTimeout(() => setCopiedLinkIndex(null), 2000);
    } catch {
      // clipboard unavailable
    }
  };

  if (isFinalizingReturn) {
    return (
      <div className="min-h-screen py-20 bg-paper/40 flex items-center justify-center">
        <div className="rounded-2xl border border-border bg-card p-10 shadow-xl text-center max-w-md mx-4 space-y-4">
          <Loader2 className="size-10 animate-spin text-primary mx-auto" />
          <h2 className="font-display text-2xl font-bold text-foreground">
            Confirming Your Payment
          </h2>
          <p className="text-xs text-muted-foreground">
            Verifying your Stripe transaction and preparing your booking voucher & installment links...
          </p>
        </div>
      </div>
    );
  }

  if (confirmedBookingRef && confirmedBooking) {
    const confirmedCurrency = confirmedBooking.currency || tour.currency;
    const confirmedInstallments = confirmedBooking.installments || [];
    const showInstallments =
      confirmedBooking.paymentPlan === 'deposit_installments' &&
      confirmedBooking.paymentStatus !== 'pending' &&
      confirmedInstallments.length > 0;

    return (
      <div className="min-h-screen py-16 bg-paper/40 print:min-h-0 print:py-0 print:bg-transparent">
        <div className="container-page max-w-2xl print:max-w-none print:px-0">
          <div className="rounded-2xl border border-border bg-card p-8 sm:p-10 shadow-xl text-center print:border-0 print:p-0 print:shadow-none">
            <img src="/atlas-logo.png" alt="Atlas Global Tours" className="hidden h-8 w-auto print:mx-auto print:mb-4 print:block" />
            <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-success/20 text-success mb-6 print:hidden">
              <CheckCircle2 className="size-10" />
            </div>

            <span className="eyebrow text-primary">
              {confirmedBooking.paymentStatus === 'pending'
                ? 'Booking request received'
                : confirmedBooking.paymentStatus === 'deposit_paid'
                ? '10% Deposit Confirmed'
                : 'Booking Paid & Confirmed'}
            </span>
            <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-foreground">
              {confirmedBooking.paymentStatus === 'pending'
                ? 'Thank you, we have your request'
                : "You're heading on your journey!"}
            </h1>
            <p className="mt-3 text-sm text-muted-foreground max-w-md mx-auto">
              {confirmedBooking.paymentStatus === 'pending' ? (
                <>
                  We will check your places and email the bank transfer details to{' '}
                  <strong className="text-foreground">{confirmedBooking.leadEmail || leadEmail}</strong> within 24 hours. Your booking is confirmed once we have received your first payment. You have not been charged.
                  {confirmedEmailSent === false &&
                    ' We could not email you a copy of this request, so please note your booking code below.'}
                </>
              ) : confirmedEmailSent === false ? (
                <>
                  Your payment went through and your booking is confirmed. We could not email you a copy, so please note your booking code below.
                </>
              ) : (
                <>
                  Your booking is confirmed. We have sent a confirmation to{' '}
                  <strong className="text-foreground">{confirmedBooking.leadEmail || leadEmail}</strong>.
                </>
              )}
            </p>

            <div className="my-7 rounded-xl border border-primary/20 bg-primary/5 p-6 text-left space-y-3">
              <div className="flex items-center justify-between border-b border-border/80 pb-3">
                <span className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">
                  Booking Code
                </span>
                <span className="font-mono text-base font-bold text-primary">
                  {confirmedBookingRef}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs sm:text-sm">
                <span className="text-muted-foreground">Tour Code:</span>
                <span className="font-mono font-bold text-foreground bg-muted px-2 py-0.5 rounded">
                  {confirmedBooking.tourCode || resolveTourCode(tour)}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs sm:text-sm">
                <span className="text-muted-foreground">Journey:</span>
                <span className="font-semibold text-foreground truncate max-w-[280px]">
                  {confirmedBooking.tourTitle}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs sm:text-sm">
                <span className="text-muted-foreground">Departure:</span>
                <span className="font-semibold text-foreground">
                  {confirmedBooking.departureDate && confirmedBooking.departureDate !== 'Flexible'
                    ? new Date(`${confirmedBooking.departureDate}T00:00:00Z`).toLocaleDateString('en-US', {
                        weekday: 'short',
                        month: 'long',
                        day: 'numeric',
                        year: 'numeric',
                        timeZone: 'UTC',
                      })
                    : 'Flexible dates'}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs sm:text-sm">
                <span className="text-muted-foreground">Travellers:</span>
                <span className="font-semibold text-foreground">
                  {confirmedBooking.guests} guest{confirmedBooking.guests > 1 ? 's' : ''}
                </span>
              </div>

              {(confirmedBooking.tourType === 'multi_day' || (confirmedBooking.travellers && confirmedBooking.travellers.length > 0)) && (
                <div className="flex items-center justify-between text-xs sm:text-sm">
                  <span className="text-muted-foreground">Credentials &amp; Flights:</span>
                  <span className="font-semibold text-foreground text-right">
                    {confirmedBooking.paymentStatus === 'pending' ? 'Sent with your request' : 'Passport, Insurance & Next of Kin saved'} ·{' '}
                    {hasFlightDetails(confirmedBooking.flightDetails)
                      ? 'Flights recorded'
                      : confirmedBooking.paymentStatus === 'pending'
                      ? 'Flights can follow later'
                      : 'Flights editable in Traveller Portal'}
                  </span>
                </div>
              )}

              {confirmedBooking.stripePaymentIntentId && (
                <div className="flex items-center justify-between text-xs sm:text-sm">
                  <span className="text-muted-foreground">Stripe Receipt Ref:</span>
                  <span className="font-mono text-xs font-semibold text-foreground">
                    {confirmedBooking.stripePaymentIntentId}
                  </span>
                </div>
              )}

              {confirmedRemainingSeats !== null && (
                <div className="flex items-center justify-between text-xs sm:text-sm">
                  <span className="text-muted-foreground">Departure Availability:</span>
                  <span className="font-semibold text-foreground">
                    {confirmedRemainingSeats === 0
                      ? 'Now sold out (last seats reserved)'
                      : `${confirmedRemainingSeats} spot${confirmedRemainingSeats === 1 ? '' : 's'} remaining`}
                  </span>
                </div>
              )}

              {confirmedBooking.promoCode && (confirmedBooking.promoDiscountCents ?? 0) > 0 && (
                <div className="flex items-center justify-between text-xs sm:text-sm text-emerald-700 dark:text-emerald-400 font-semibold">
                  <span>Promo Code ({confirmedBooking.promoCode}):</span>
                  <span>
                    -{formatExactCurrency(confirmedBooking.promoDiscountCents || 0, confirmedCurrency)}
                  </span>
                </div>
              )}

              {(confirmedBooking.fullPayDiscountCents ?? 0) > 0 && (
                <div className="flex items-center justify-between text-xs sm:text-sm text-emerald-700 dark:text-emerald-400 font-semibold">
                  <span>Multi-Day Pay-in-Full Savings (5% OFF):</span>
                  <span>
                    -{formatExactCurrency(confirmedBooking.fullPayDiscountCents || 0, confirmedCurrency)}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between text-xs sm:text-sm pt-2 border-t border-border/80">
                <span className="text-muted-foreground">Total Tour Fare:</span>
                <span className="font-display text-lg font-bold text-foreground">
                  {formatExactCurrency(confirmedBooking.totalPriceCents, confirmedCurrency)}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs sm:text-sm">
                <span className="text-muted-foreground">
                  {confirmedBooking.paymentStatus === 'pending' ? 'First Payment by Bank Transfer:' : 'Paid Today via Stripe:'}
                </span>
                <span className="font-display text-base font-bold text-primary">
                  {confirmedBooking.paymentStatus === 'pending'
                    ? formatExactCurrency(activeBreakdown.chargeNowCents, confirmedCurrency)
                    : formatExactCurrency(confirmedBooking.paidAmountCents ?? confirmedBooking.totalPriceCents, confirmedCurrency)}
                </span>
              </div>

              {(confirmedBooking.remainingBalanceCents ?? 0) > 0 &&
                confirmedBooking.paymentStatus !== 'pending' && (
                  <div className="flex items-center justify-between text-xs sm:text-sm">
                    <span className="text-muted-foreground">Remaining Balance (90%):</span>
                    <span className="font-semibold text-foreground">
                      {formatExactCurrency(confirmedBooking.remainingBalanceCents || 0, confirmedCurrency)}
                    </span>
                  </div>
                )}
            </div>

            {/* Saved Installment Schedule & Direct Stripe Payment Links */}
            {showInstallments && (
              <div className="mb-7 rounded-xl border border-border bg-background p-5 text-left space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CalendarClock className="size-4 text-primary" />
                    <h3 className="text-sm font-bold text-foreground">
                      {confirmedInstallments.length === 1 ? 'Remaining payment' : `${confirmedInstallments.length} remaining payments`}
                    </h3>
                  </div>
                  <span className="text-[0.68rem] font-medium text-muted-foreground">
                    Also saved in Traveller Portal
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Use the secure Stripe payment link next to each installment whenever you are ready to pay it.
                </p>

                <div className="divide-y divide-border rounded-lg border border-border overflow-hidden">
                  {confirmedInstallments.map((inst, idx) => (
                    <div
                      key={inst.installmentNumber}
                      className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-3.5 py-2.5 bg-card text-xs"
                    >
                      <div>
                        <span className="font-semibold text-foreground">
                          Installment {inst.installmentNumber} of {inst.totalInstallments}
                        </span>
                        <span className="text-muted-foreground ml-2">
                          Due {formatShortUtcDate(inst.dueDate)}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-foreground">
                          {formatExactCurrency(inst.amountCents, inst.currency)}
                        </span>
                        {inst.paymentLinkUrl ? (
                          <>
                            <span className="hidden print:inline">{inst.paymentLinkUrl}</span>
                            <a
                              href={inst.paymentLinkUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-md bg-primary px-2.5 py-1 text-[0.7rem] font-semibold text-primary-foreground hover:bg-primary/90 transition-colors print:hidden"
                            >
                              <span>Pay Link</span>
                              <ExternalLink className="size-3" />
                            </a>
                            <button
                              type="button"
                              onClick={() => handleCopyPaymentLink(inst.paymentLinkUrl!, idx)}
                              className="inline-flex items-center gap-1 rounded-md border border-input bg-background px-2 py-1 text-[0.7rem] font-medium text-muted-foreground hover:text-foreground cursor-pointer print:hidden"
                              title="Copy Stripe Payment Link"
                            >
                              {copiedLinkIndex === idx ? (
                                <Check className="size-3 text-emerald-600" />
                              ) : (
                                <Copy className="size-3" />
                              )}
                            </button>
                          </>
                        ) : (
                          <span className="text-[0.68rem] text-muted-foreground">Scheduled</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 print:hidden">
              {confirmedBooking.paymentStatus === 'pending' ? (
                <button
                  onClick={() => onSelectTour(tour.slug)}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-md bg-primary px-6 py-2.5 text-xs font-semibold text-primary-foreground shadow hover:bg-primary/90 transition-colors cursor-pointer"
                >
                  Back to the tour
                </button>
              ) : (
                <>
                  <button
                    onClick={() => onNavigate('/account')}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-md bg-primary px-6 py-2.5 text-xs font-semibold text-primary-foreground shadow hover:bg-primary/90 transition-colors cursor-pointer"
                  >
                    View in Traveller Portal
                  </button>
                  <button
                    onClick={() => setShowVoucherModal(true)}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-md border border-input bg-background px-6 py-2.5 text-xs font-semibold text-foreground hover:bg-muted transition-colors cursor-pointer"
                  >
                    <Download className="size-3.5" />
                    View & Print Voucher
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        {showVoucherModal && (
          <AdvisorClientVoucher
            booking={confirmedBooking}
            onClose={() => setShowVoucherModal(false)}
          />
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen py-10 lg:py-14 bg-paper">
      <div className="container-page max-w-5xl">
        {/* Back Link */}
        <button
          onClick={() => onSelectTour(tour.slug)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:text-primary/80 transition-colors mb-6 cursor-pointer"
        >
          <ArrowLeft className="size-3.5" />
          Back to tour details
        </button>

        {/* Stepper Progress */}
        <div className="mb-8 flex items-center justify-between border-b border-border pb-4">
          <div className="flex items-center gap-2">
            <span
              className={`flex size-6 items-center justify-center rounded-full text-xs font-bold ${
                step >= 1 ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
              }`}
            >
              1
            </span>
            <span className={`text-xs font-semibold ${step >= 1 ? 'text-foreground' : 'text-muted-foreground'}`}>
              Departure & Guests
            </span>
          </div>

          <div className="h-0.5 flex-1 mx-4 bg-border" />

          <div className="flex items-center gap-2">
            <span
              className={`flex size-6 items-center justify-center rounded-full text-xs font-bold ${
                step >= 2 ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
              }`}
            >
              2
            </span>
            <span className={`text-xs font-semibold ${step >= 2 ? 'text-foreground' : 'text-muted-foreground'}`}>
              Traveller Details
            </span>
          </div>

          <div className="h-0.5 flex-1 mx-4 bg-border" />

          <div className="flex items-center gap-2">
            <span
              className={`flex size-6 items-center justify-center rounded-full text-xs font-bold ${
                step >= 3 ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
              }`}
            >
              3
            </span>
            <span className={`text-xs font-semibold ${step >= 3 ? 'text-foreground' : 'text-muted-foreground'}`}>
              {cardPaymentAvailable ? 'Payment & Checkout' : 'Payment Plan & Request'}
            </span>
          </div>
        </div>

        <div className="grid gap-6 lg:gap-8 lg:grid-cols-[minmax(0,1fr)_340px] items-start">
          {/* Main Form Steps */}
          <div className="space-y-6 min-w-0">
            {step === 1 && (
              <div className="rounded-xl border border-border bg-card p-5 sm:p-6 shadow-sm space-y-5 min-w-0">
                <div>
                  <h2 className="font-display text-xl font-bold text-foreground">
                    1. Choose Departure Date
                  </h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    All departures are guaranteed, even for one traveller. Booking for{' '}
                    <span className="font-semibold text-foreground">
                      {guests} {guests === 1 ? (isDayTour ? 'adult' : 'traveller') : (isDayTour ? 'adults' : 'travellers')}
                    </span>
                    . Small group limit is {tour.max_pax || 10} travellers.
                  </p>
                </div>

                {isDayTour ? (
                  <>
                    <DayTourCalendarPicker
                      departures={upcomingDepartures}
                      selectedDepartureId={selectedDeparture?.id}
                      onSelectDeparture={(depId) => setSelectedDepartureId(depId)}
                      currency={tour.currency}
                      label="Choose Tour Date"
                      departureTime={selectedDepartureTime || undefined}
                      timezoneOffsetMinutes={tourTzOffsetMinutes}
                    />

                    <DayTourPricingSelector
                      baseAdultPriceCents={pricePerPersonCents}
                      passengers={guests}
                      onChangePassengers={(count) => setGuests(Math.min(Math.max(1, availableSeats), count))}
                      currency={tour.currency}
                      maxPax={Math.max(1, availableSeats)}
                    />
                  </>
                ) : (
                  <>
                    <DepartureDropdown
                      departures={upcomingDepartures}
                      selectedDepartureId={selectedDeparture?.id}
                      onSelectDeparture={(depId) => setSelectedDepartureId(depId)}
                      currency={tour.currency}
                      label="Select Departure Date"
                      departureSchedule={tour.departure_days}
                    />

                    <div className="pt-2 border-t border-border">
                      <div className="flex items-center justify-between mb-2">
                        <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                          <Users className="size-3.5 text-primary" />
                          <span>Number of Travellers</span>
                        </label>
                        <span className={`text-xs font-semibold ${availableSeats <= 3 ? 'text-amber-700 dark:text-amber-400' : 'text-muted-foreground'}`}>
                          {availableSeats > 0
                            ? `${availableSeats} spot${availableSeats === 1 ? '' : 's'} remaining`
                            : 'Sold out'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between rounded-lg border border-border bg-background p-2.5">
                        <span className="text-sm font-medium pl-1">
                          {guests} {guests === 1 ? 'Guest' : 'Guests'}
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setGuests(Math.max(1, guests - 1))}
                            disabled={guests <= 1}
                            className="size-8 rounded-md border border-border bg-card text-foreground font-bold hover:bg-muted disabled:opacity-40 cursor-pointer flex items-center justify-center"
                          >
                            -
                          </button>
                          <span className="w-6 text-center text-sm font-bold">{guests}</span>
                          <button
                            type="button"
                            onClick={() => setGuests(Math.min(availableSeats, guests + 1))}
                            disabled={guests >= availableSeats || availableSeats <= 0}
                            className="size-8 rounded-md border border-border bg-card text-foreground font-bold hover:bg-muted disabled:opacity-40 cursor-pointer flex items-center justify-center"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-border">
                      <RoomingSelector
                        passengers={guests}
                        basePricePerPersonCents={pricePerPersonCents}
                        currency={tour.currency}
                        singleSupplementPercent={singleSupplementPercent}
                        singleSupplementCents={tour.single_supplement_cents}
                        policyNotes={tour.room_policy_notes}
                        selections={roomSelections}
                        onChange={setRoomSelections}
                      />
                    </div>
                  </>
                )}

                {availableSeats <= 0 && (
                  <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs font-medium text-destructive">
                    <AlertCircle className="size-4 shrink-0" />
                    <span>This departure date is sold out. Please select another available date to continue.</span>
                  </div>
                )}

                {isSelectedDatePast && (
                  <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs font-medium text-destructive">
                    <AlertCircle className="size-4 shrink-0" />
                    <span>Past dates cannot be booked. Please select an upcoming departure date.</span>
                  </div>
                )}

                {/* Cutoff Enforcement: <= 48h for Day Tours, <= 7 Days for Multi-Day -> Inquiry Contact Only */}
                {bookingCutoff.inquiryOnly && !isSelectedDatePast && !bookingCutoff.isPast ? (
                  <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-5 space-y-4">
                    <div className="flex items-start gap-3">
                      <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-amber-500/20 text-amber-700 dark:text-amber-300">
                        <Clock className="size-5" />
                      </div>
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-bold text-amber-950 dark:text-amber-100">
                            Last-Minute Departure — Inquiry Contact Only
                          </h3>
                          <span className="rounded bg-amber-600/20 px-2 py-0.5 text-[0.65rem] font-bold uppercase tracking-wider text-amber-900 dark:text-amber-200">
                            {isDayTour && bookingCutoff.hoursUntilDeparture !== null
                              ? `${bookingCutoff.hoursUntilDeparture} Hour${bookingCutoff.hoursUntilDeparture === 1 ? '' : 's'} to Departure`
                              : bookingCutoff.daysUntilDeparture === 0
                              ? 'Departs Today'
                              : `${bookingCutoff.daysUntilDeparture} Day${bookingCutoff.daysUntilDeparture === 1 ? '' : 's'} to Departure`}
                          </span>
                        </div>
                        <p className="text-xs leading-relaxed text-amber-900/90 dark:text-amber-200/90">
                          {bookingCutoff.reason}
                        </p>
                      </div>
                    </div>

                    {inquirySubmitted ? (
                      <div className="rounded-xl border border-emerald-500/35 bg-background p-5 text-center space-y-2.5">
                        <div className="mx-auto flex size-10 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="size-5" />
                        </div>
                        <h4 className="font-display text-base font-bold text-foreground">
                          Last-Minute Inquiry Sent!
                        </h4>
                        <p className="text-xs text-muted-foreground max-w-md mx-auto">
                          Thank you, <strong>{leadName}</strong>. Our operations desk has received your inquiry for{' '}
                          <strong>{tour.title}</strong> on <strong>{formatShortUtcDate(resolvedDepartureDate)}</strong>{' '}
                          ({guests} {guests === 1 ? 'guest' : 'guests'}) and will reply shortly to{' '}
                          <strong>{leadEmail}</strong>.
                        </p>
                        <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
                          {nextInstantBookableDeparture && (
                            <button
                              type="button"
                              onClick={() => setSelectedDepartureId(nextInstantBookableDeparture.id)}
                              className="inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary/90 transition-colors cursor-pointer"
                            >
                              <Calendar className="size-3.5" />
                              <span>
                                Switch to {formatShortUtcDate(nextInstantBookableDeparture.start_date)} {cardPaymentAvailable ? '(Instant Book)' : '(Book online)'}
                              </span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onNavigate('/contact')}
                            className="inline-flex items-center gap-1.5 rounded-md border border-input bg-background px-4 py-2 text-xs font-semibold text-foreground hover:bg-muted transition-colors cursor-pointer"
                          >
                            Visit Contact Page
                          </button>
                        </div>
                      </div>
                    ) : (
                      <form
                        onSubmit={handleCutoffInquirySubmit}
                        className="rounded-xl border border-border bg-card p-4 sm:p-5 space-y-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                          <div>
                            <h4 className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-1.5">
                              <MessageSquare className="size-3.5 text-amber-600 dark:text-amber-400" />
                              <span>Direct Inquiry Contact Form</span>
                            </h4>
                            <p className="text-[0.7rem] text-muted-foreground mt-0.5">
                              Online booking is closed within {isDayTour ? '48 hours' : '7 days'} of departure. Send your request directly to our team.
                            </p>
                          </div>
                          {nextInstantBookableDeparture && (
                            <button
                              type="button"
                              onClick={() => setSelectedDepartureId(nextInstantBookableDeparture.id)}
                              className="text-[0.7rem] font-semibold text-primary hover:underline cursor-pointer"
                            >
                              Or pick {formatShortUtcDate(nextInstantBookableDeparture.start_date)} {cardPaymentAvailable ? 'for instant booking' : 'to book online'} &rarr;
                            </button>
                          )}
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                          <div>
                            <label className="block text-[0.7rem] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                              Full Name *
                            </label>
                            <input
                              type="text"
                              required
                              value={leadName}
                              onChange={(e) => setLeadName(e.target.value)}
                              placeholder="Your full name"
                              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                            />
                          </div>
                          <div>
                            <label className="block text-[0.7rem] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                              Email Address *
                            </label>
                            <input
                              type="email"
                              required
                              value={leadEmail}
                              onChange={(e) => setLeadEmail(e.target.value)}
                              placeholder="you@example.com"
                              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                            />
                          </div>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                          <div>
                            <label className="block text-[0.7rem] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                              Phone / WhatsApp *
                            </label>
                            <input
                              type="tel"
                              required
                              value={leadPhone}
                              onChange={(e) => setLeadPhone(e.target.value)}
                              placeholder="+1 (555) 000-0000"
                              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                            />
                          </div>
                          <div>
                            <label className="block text-[0.7rem] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                              Requested Departure &amp; Party
                            </label>
                            <input
                              type="text"
                              readOnly
                              value={`${formatShortUtcDate(resolvedDepartureDate)} · ${guests} ${guests === 1 ? 'Guest' : 'Guests'}`}
                              className="w-full rounded-md border border-border bg-muted/40 px-3 py-2 text-sm text-muted-foreground"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-[0.7rem] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                            Message / Special Requests
                          </label>
                          <textarea
                            rows={3}
                            value={inquiryNotes}
                            onChange={(e) => setInquiryNotes(e.target.value)}
                            placeholder="Share arrival details, rooming preferences, or any questions for our last-minute booking team..."
                            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary resize-none"
                          />
                        </div>

                        {inquiryError && (
                          <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                            <AlertCircle className="size-4 shrink-0" />
                            <span>{inquiryError}</span>
                          </div>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border">
                          <button
                            type="button"
                            onClick={() => onNavigate('/contact')}
                            className="text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
                          >
                            Need phone or WhatsApp help? Contact desk
                          </button>
                          <button
                            type="submit"
                            disabled={inquirySubmitting}
                            className="inline-flex items-center gap-2 rounded-md bg-amber-600 px-6 py-2.5 text-xs font-bold text-white shadow hover:bg-amber-700 disabled:opacity-50 transition-colors cursor-pointer"
                          >
                            {inquirySubmitting ? (
                              <>
                                <Loader2 className="size-3.5 animate-spin" />
                                <span>Sending Inquiry...</span>
                              </>
                            ) : (
                              <>
                                <Send className="size-3.5" />
                                <span>Send Last-Minute Inquiry</span>
                              </>
                            )}
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                ) : (
                  <>
                    {/* Payment Plan & Installments Chooser directly on Step 1 */}
                    {availableSeats > 0 && !isSelectedDatePast && (
                      <div className="pt-4 border-t border-border space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                            <CalendarClock className="size-3.5 text-primary" />
                            <span>Choose Payment Plan &amp; Installments</span>
                          </label>
                          {bookingCutoff.cutoffDate && (
                            <span className="text-[0.7rem] font-medium text-muted-foreground bg-muted/60 px-2.5 py-0.5 rounded-full">
                              {bookingCutoff.cutoffLabel}: {formatCutoffDeadline(bookingCutoff)}
                            </span>
                          )}
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                          <button
                            type="button"
                            disabled={!installmentEligibility.eligible}
                            onClick={() => {
                              if (installmentEligibility.eligible) {
                                setPaymentPlan('deposit_installments');
                              }
                            }}
                            className={`text-left p-4 rounded-xl border transition-all ${
                              !installmentEligibility.eligible
                                ? 'border-border bg-muted/40 opacity-60 cursor-not-allowed'
                                : activeBreakdown.paymentPlan === 'deposit_installments'
                                ? 'border-primary bg-primary/5 ring-1 ring-primary cursor-pointer'
                                : 'border-border bg-background hover:bg-muted/40 cursor-pointer'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-sm text-foreground">
                                10% Deposit + Installments
                              </span>
                              <span className="text-[0.65rem] font-bold uppercase tracking-wider text-primary bg-primary/10 px-2 py-0.5 rounded">
                                Up to {installmentEligibility.maxAllowedTerms}{' '}
                                {installmentEligibility.maxAllowedTerms === 1 ? 'Term' : 'Terms'}
                              </span>
                            </div>
                            <p className="mt-1.5 text-xs text-muted-foreground">
                              Pay{' '}
                              <strong className="text-foreground">
                                {formatExactCurrency(depositPreview.chargeNowCents, tour.currency)}
                              </strong>{' '}
                              first, then split the remaining 90% into 1–{installmentEligibility.maxAllowedTerms}{' '}
                              scheduled payments
                              {installmentEligibility.finalDueDate
                                ? ` (final cutoff ${formatShortUtcDate(installmentEligibility.finalDueDate)}, 7 days before departure).`
                                : ' (final cutoff 7 days before departure).'}
                            </p>
                          </button>

                          <button
                            type="button"
                            onClick={() => setPaymentPlan('full_pay')}
                            className={`text-left p-4 rounded-xl border transition-all cursor-pointer ${
                              activeBreakdown.paymentPlan === 'full_pay'
                                ? 'border-primary bg-primary/5 ring-1 ring-primary'
                                : 'border-border bg-background hover:bg-muted/40'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-sm text-foreground">Pay in Full</span>
                              {isMultiDay && fullPayPreview.fullPayDiscountPercent > 0 && (
                                <span className="inline-flex items-center gap-1 text-[0.65rem] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 bg-emerald-500/15 px-2 py-0.5 rounded">
                                  <Sparkles className="size-3" />
                                  Save 5%
                                </span>
                              )}
                            </div>
                            <p className="mt-1.5 text-xs text-muted-foreground">
                              {isMultiDay && fullPayPreview.fullPayDiscountCents > 0 ? (
                                <>
                                  Pay{' '}
                                  <strong className="text-foreground">
                                    {formatExactCurrency(fullPayPreview.netTotalCents, tour.currency)}
                                  </strong>{' '}
                                  <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                                    (Save {formatExactCurrency(fullPayPreview.fullPayDiscountCents, tour.currency)})
                                  </span>
                                </>
                              ) : (
                                <>
                                  Pay{' '}
                                  <strong className="text-foreground">
                                    {formatExactCurrency(fullPayPreview.netTotalCents, tour.currency)}
                                  </strong>{' '}
                                  in one payment.
                                </>
                              )}
                            </p>
                          </button>
                        </div>

                        {activeBreakdown.paymentPlan === 'deposit_installments' && installmentEligibility.eligible && (
                          <div className="rounded-xl border border-border bg-paper/50 p-4 space-y-3">
                            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                              <div>
                                <span className="text-xs font-semibold text-foreground block">
                                  Choose Number of Installments (Remaining 90%:{' '}
                                  {formatExactCurrency(depositPreview.remainingBalanceCents, tour.currency)})
                                </span>
                                <span className="text-[0.7rem] text-muted-foreground">
                                  {installmentEligibility.reason}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                {([1, 2, 3, 4] as InstallmentTerms[]).map((termCount) => {
                                  const isAllowed = termCount <= installmentEligibility.maxAllowedTerms;
                                  return (
                                    <button
                                      key={termCount}
                                      type="button"
                                      disabled={!isAllowed}
                                      onClick={() => isAllowed && setInstallmentTerms(termCount)}
                                      title={
                                        isAllowed
                                          ? `Split remaining balance into ${termCount} ${termCount === 1 ? 'installment' : 'installments'}`
                                          : `Requires an earlier departure date (max ${installmentEligibility.maxAllowedTerms} terms for this date)`
                                      }
                                      className={`px-3 py-1.5 rounded-md text-xs font-bold border transition-colors ${
                                        !isAllowed
                                          ? 'bg-muted/50 text-muted-foreground/50 border-border/60 cursor-not-allowed line-through'
                                          : activeBreakdown.installmentTerms === termCount
                                          ? 'bg-primary text-primary-foreground border-primary shadow-xs cursor-pointer'
                                          : 'bg-background text-foreground border-border hover:bg-muted cursor-pointer'
                                      }`}
                                    >
                                      {termCount} {termCount === 1 ? 'Term' : 'Terms'}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            <div className="grid gap-2 sm:grid-cols-2">
                              {depositPreview.installmentSchedule.map((inst, index) => {
                                const isFinalTerm = index === depositPreview.installmentSchedule.length - 1;
                                return (
                                  <div
                                    key={inst.installmentNumber}
                                    className="flex items-center justify-between rounded-lg border border-border/80 bg-background px-3 py-2 text-xs"
                                  >
                                    <div>
                                      <span className="font-semibold text-foreground">
                                        Installment {inst.installmentNumber}/{inst.totalInstallments}
                                      </span>
                                      <span className="block text-[0.68rem] text-muted-foreground">
                                        Due {formatShortUtcDate(inst.dueDate)}
                                        {isFinalTerm && installmentEligibility.finalDueDate
                                          ? ' (7d cutoff)'
                                          : ''}
                                      </span>
                                    </div>
                                    <span className="font-mono font-bold text-foreground">
                                      {formatExactCurrency(inst.amountCents, inst.currency)}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    <div className="flex justify-end pt-4 border-t border-border">
                      <button
                        type="button"
                        disabled={availableSeats <= 0 || isSelectedDatePast || !bookingCutoff.instantBookingAllowed}
                        onClick={() => {
                          if (isSelectedDatePast || !bookingCutoff.instantBookingAllowed) return;
                          setStep(2);
                        }}
                        className="inline-flex items-center gap-2 rounded-md bg-primary px-6 py-2.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                      >
                        <span>Next: Traveller Details</span>
                        <ArrowRight className="size-3.5" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}

            {step === 2 && (
              <div className="rounded-xl border border-border bg-card p-6 shadow-sm space-y-6">
                <div>
                  <h2 className="font-display text-xl font-bold text-foreground">
                    {isMultiDay ? '2. Traveller Details & Mandatory Credentials' : '2. Lead Traveller Information'}
                  </h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {isMultiDay
                      ? 'Enter required passport, travel insurance, and next of kin details for every traveller. Arrival and departure flight details are optional and can also be completed anytime in your Traveller Portal.'
                      : 'Keep it quick — we will send your day tour voucher, pickup point, and licensed guide contact details to this email.'}
                  </p>
                </div>

                {isMultiDay ? (
                  <>
                    <MultiDayTravellersForm
                      travellers={travellers}
                      departureDate={resolvedDepartureDate}
                      flightDetails={flightDetails}
                      errors={multiDayValidation.errors}
                      showErrors={showStep2Errors}
                      onChangeTravellers={handleMultiDayTravellersChange}
                      onChangeFlightDetails={setFlightDetails}
                    />

                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                        General Group Rooming or Special Requests <span className="font-normal lowercase text-muted-foreground/80">(optional)</span>
                      </label>
                      <textarea
                        rows={2}
                        value={specialRequests}
                        onChange={(e) => setSpecialRequests(e.target.value)}
                        placeholder="e.g. Adjoining hotel rooms requested, anniversary celebration"
                        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary resize-none"
                      />
                    </div>

                    {showStep2Errors && !multiDayValidation.valid && multiDayValidation.firstErrorMessage && (
                      <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs font-medium text-destructive">
                        <AlertCircle className="size-4 shrink-0" />
                        <span>{multiDayValidation.firstErrorMessage}</span>
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                          Full Name *
                        </label>
                        <input
                          type="text"
                          required
                          value={leadName}
                          onChange={(e) => setLeadName(e.target.value)}
                          placeholder="e.g. Johnathan Smith"
                          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                          Email Address *
                        </label>
                        <input
                          type="email"
                          required
                          value={leadEmail}
                          onChange={(e) => setLeadEmail(e.target.value)}
                          placeholder="john@example.com"
                          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                          Phone Number (with country code) *
                        </label>
                        <input
                          type="tel"
                          required
                          value={leadPhone}
                          onChange={(e) => setLeadPhone(e.target.value)}
                          placeholder="+1 (555) 000-0000"
                          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                          Country / Nationality
                        </label>
                        <select
                          value={leadNationality}
                          onChange={(e) => setLeadNationality(e.target.value)}
                          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                        >
                          <option value="United States">United States</option>
                          <option value="United Kingdom">United Kingdom</option>
                          <option value="Canada">Canada</option>
                          <option value="Australia">Australia</option>
                          <option value="Germany">Germany</option>
                          <option value="France">France</option>
                          <option value="Other">Other Country</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                        Dietary Notes or Pickup Requests <span className="font-normal lowercase text-muted-foreground/80">(optional)</span>
                      </label>
                      <textarea
                        rows={2}
                        value={specialRequests}
                        onChange={(e) => setSpecialRequests(e.target.value)}
                        placeholder="e.g. Vegetarian lunch, hotel pickup location"
                        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary resize-none"
                      />
                    </div>
                  </>
                )}

                <div className="flex items-center justify-between pt-4 border-t border-border">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="rounded-md border border-input bg-background px-4 py-2 text-xs font-semibold text-foreground hover:bg-muted cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    disabled={isDayTour && (!leadName.trim() || !leadEmail.trim() || !leadPhone.trim())}
                    onClick={() => {
                      if (isMultiDay) {
                        if (!multiDayValidation.valid) {
                          setShowStep2Errors(true);
                          return;
                        }
                        setShowStep2Errors(false);
                      }
                      setStep(3);
                    }}
                    className="inline-flex items-center gap-2 rounded-md bg-primary px-6 py-2.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-40 transition-colors cursor-pointer"
                  >
                    <span>{cardPaymentAvailable ? 'Next: Payment & Checkout' : 'Next: Payment Plan & Request'}</span>
                    <ArrowRight className="size-3.5" />
                  </button>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="rounded-xl border border-border bg-card p-6 shadow-sm space-y-6">
                <div>
                  <h2 className="font-display text-xl font-bold text-foreground">
                    {cardPaymentAvailable ? '3. Choose Payment Plan & Complete Checkout' : '3. Choose Payment Plan & Send Your Request'}
                  </h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Reserve your seats with a 10% deposit and flexible installments, or pay in full
                    {isMultiDay && !fullPrices ? ' to unlock an automatic 5% multi-day discount.' : '.'} {!cardPaymentAvailable && 'You pay by bank transfer, after we have checked your places. No card is needed.'}
                  </p>
                </div>

                {/* Payment Plan Selector */}
                <div className="space-y-3">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Select Payment Plan
                  </label>

                  <div className="grid gap-3 sm:grid-cols-2">
                    {/* Option A: 10% Deposit + Departure-Date-Aware Installments */}
                    <button
                      type="button"
                      disabled={!installmentEligibility.eligible}
                      onClick={() => {
                        if (installmentEligibility.eligible) {
                          setPaymentPlan('deposit_installments');
                        }
                      }}
                      className={`text-left p-4 rounded-xl border transition-all ${
                        !installmentEligibility.eligible
                          ? 'border-border bg-muted/40 opacity-60 cursor-not-allowed'
                          : paymentPlan === 'deposit_installments'
                          ? 'border-primary bg-primary/5 ring-1 ring-primary cursor-pointer'
                          : 'border-border bg-background hover:bg-muted/40 cursor-pointer'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm text-foreground">
                          10% Deposit + Installments
                        </span>
                        {installmentEligibility.eligible ? (
                          <span className="text-[0.65rem] font-bold uppercase tracking-wider text-primary bg-primary/10 px-2 py-0.5 rounded">
                            Up to {installmentEligibility.maxAllowedTerms}{' '}
                            {installmentEligibility.maxAllowedTerms === 1 ? 'Term' : 'Terms'}
                          </span>
                        ) : (
                          <span className="text-[0.65rem] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300 bg-amber-500/15 px-2 py-0.5 rounded">
                            Unavailable
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 text-xs text-muted-foreground">
                        {installmentEligibility.eligible ? (
                          <>
                            Pay{' '}
                            <strong className="text-foreground">
                              {formatExactCurrency(depositPreview.chargeNowCents, tour.currency)}
                            </strong>{' '}
                            first, then split the remaining 90% into up to {installmentEligibility.maxAllowedTerms}{' '}
                            {installmentEligibility.maxAllowedTerms === 1 ? 'payment' : 'payments'}
                            {installmentEligibility.finalDueDate
                              ? ` (final cutoff ${formatShortUtcDate(installmentEligibility.finalDueDate)}, 7 days before departure).`
                              : ' (final cutoff 7 days before departure).'}
                          </>
                        ) : (
                          installmentEligibility.reason
                        )}
                      </p>
                    </button>

                    {/* Option B: Full Payment (+ 5% Discount on Multi-Day Tours) */}
                    <button
                      type="button"
                      onClick={() => setPaymentPlan('full_pay')}
                      className={`text-left p-4 rounded-xl border transition-all cursor-pointer ${
                        activeBreakdown.paymentPlan === 'full_pay'
                          ? 'border-primary bg-primary/5 ring-1 ring-primary'
                          : 'border-border bg-background hover:bg-muted/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm text-foreground">Pay in Full</span>
                        {isMultiDay && fullPayPreview.fullPayDiscountPercent > 0 && (
                          <span className="inline-flex items-center gap-1 text-[0.65rem] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 bg-emerald-500/15 px-2 py-0.5 rounded">
                            <Sparkles className="size-3" />
                            Save 5%
                          </span>
                        )}
                      </div>
                      <div className="mt-1.5 text-xs text-muted-foreground">
                        {isMultiDay && fullPayPreview.fullPayDiscountCents > 0 ? (
                          <>
                            Pay{' '}
                            <strong className="text-foreground">
                              {formatExactCurrency(fullPayPreview.netTotalCents, tour.currency)}
                            </strong>{' '}
                            <span className="line-through opacity-70">
                              {formatExactCurrency(
                                grossTotalCents - fullPayPreview.promoDiscountCents,
                                tour.currency
                              )}
                            </span>{' '}
                            <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                              (Save {formatExactCurrency(fullPayPreview.fullPayDiscountCents, tour.currency)})
                            </span>
                          </>
                        ) : (
                          <>
                            Pay{' '}
                            <strong className="text-foreground">
                              {formatExactCurrency(fullPayPreview.netTotalCents, tour.currency)}
                            </strong>{' '}
                            in one payment.
                          </>
                        )}
                      </div>
                    </button>
                  </div>

                  {/* Notice when departure is < 30 days away */}
                  {!installmentEligibility.eligible && (
                    <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-300">
                      <CalendarClock className="size-4 shrink-0 mt-0.5" />
                      <span>
                        <strong>Installments disabled for this departure:</strong> {installmentEligibility.reason}{' '}
                        Full payment is selected automatically
                        {isMultiDay && fullPayPreview.fullPayDiscountCents > 0
                          ? ' (including your 5% multi-day pay-in-full savings).'
                          : '.'}
                      </span>
                    </div>
                  )}

                  {/* Installment Term Selector (dynamically capped by departure date; payoff 14 days prior) */}
                  {activeBreakdown.paymentPlan === 'deposit_installments' && installmentEligibility.eligible && (
                    <div className="rounded-xl border border-border bg-paper/50 p-4 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                        <div>
                          <span className="text-xs font-semibold text-foreground block">
                            Split Remaining 90% Balance ({formatExactCurrency(depositPreview.remainingBalanceCents, tour.currency)})
                          </span>
                          <span className="text-[0.7rem] text-muted-foreground">
                            {installmentEligibility.reason}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {([1, 2, 3, 4] as InstallmentTerms[]).map((termCount) => {
                            const isAllowed = termCount <= installmentEligibility.maxAllowedTerms;
                            return (
                              <button
                                key={termCount}
                                type="button"
                                disabled={!isAllowed}
                                onClick={() => isAllowed && setInstallmentTerms(termCount)}
                                title={
                                  isAllowed
                                    ? `Split remaining balance into ${termCount} ${termCount === 1 ? 'payment' : 'payments'}`
                                    : `Requires an earlier departure date (max ${installmentEligibility.maxAllowedTerms} terms for this trip date)`
                                }
                                className={`px-3 py-1.5 rounded-md text-xs font-bold border transition-colors ${
                                  !isAllowed
                                    ? 'bg-muted/50 text-muted-foreground/50 border-border/60 cursor-not-allowed line-through'
                                    : activeBreakdown.installmentTerms === termCount
                                    ? 'bg-primary text-primary-foreground border-primary shadow-xs cursor-pointer'
                                    : 'bg-background text-foreground border-border hover:bg-muted cursor-pointer'
                                }`}
                              >
                                {termCount} {termCount === 1 ? 'Term' : 'Terms'}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="grid gap-2 sm:grid-cols-2">
                        {depositPreview.installmentSchedule.map((inst, index) => {
                          const isFinalTerm = index === depositPreview.installmentSchedule.length - 1;
                          return (
                            <div
                              key={inst.installmentNumber}
                              className="flex items-center justify-between rounded-lg border border-border/80 bg-background px-3 py-2 text-xs"
                            >
                              <div>
                                <span className="font-semibold text-foreground">
                                  Installment {inst.installmentNumber}/{inst.totalInstallments}
                                </span>
                                <span className="block text-[0.68rem] text-muted-foreground">
                                  Due {formatShortUtcDate(inst.dueDate)}
                                  {isFinalTerm && installmentEligibility.finalDueDate ? ' (7d cutoff before departure)' : ''}
                                </span>
                              </div>
                              <span className="font-mono font-bold text-foreground">
                                {formatExactCurrency(inst.amountCents, inst.currency)}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Promo Code Input (not for travel advisors) */}
                {!fullPrices && (
                <div className="space-y-2.5 pt-2 border-t border-border">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Promo Code (Optional)
                  </label>

                  {appliedPromo ? (
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Tag className="size-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-bold text-emerald-800 dark:text-emerald-300">
                              {appliedPromo.code}
                            </span>
                            <span className="rounded bg-emerald-600/15 px-1.5 py-0.5 text-[0.65rem] font-bold text-emerald-800 dark:text-emerald-300">
                              {formatPromoBenefitLabel(appliedPromo)}
                            </span>
                            {activeBreakdown.promoDiscountCents > 0 && (
                              <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                                (-{formatExactCurrency(activeBreakdown.promoDiscountCents, tour.currency)})
                              </span>
                            )}
                          </div>
                          <p className="text-[0.7rem] text-emerald-800/80 dark:text-emerald-300/80 truncate mt-0.5">
                            {appliedPromo.description}
                            {!appliedPromo.stackableWithFullPayDiscount && isMultiDay && activeBreakdown.paymentPlan === 'full_pay'
                              ? ' · Replaces 5% pay-in-full discount'
                              : ''}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleRemovePromoCode}
                        className="inline-flex items-center gap-1 rounded-md border border-emerald-600/30 bg-background px-2.5 py-1 text-[0.7rem] font-semibold text-foreground hover:bg-muted transition-colors cursor-pointer shrink-0"
                      >
                        <X className="size-3" />
                        <span>Remove</span>
                      </button>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <Tag className="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={promoInput}
                          onChange={(e) => {
                            setPromoInput(normalizePromoCode(e.target.value));
                            if (promoError) setPromoError(null);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              if (cardPaymentAvailable) handleApplyPromoCode();
                            }
                          }}
                          placeholder="Enter promo code"
                          className="w-full rounded-lg border border-input bg-background pl-9 pr-3 py-2 text-xs font-mono uppercase text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                        />
                      </div>
                      {cardPaymentAvailable && <button
                        type="button"
                        onClick={handleApplyPromoCode}
                        disabled={promoLoading || !promoInput.trim()}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-primary bg-primary/10 px-4 py-2 text-xs font-bold text-primary hover:bg-primary hover:text-primary-foreground disabled:opacity-40 transition-colors cursor-pointer shrink-0"
                      >
                        {promoLoading ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <span>Apply Code</span>
                        )}
                      </button>}
                    </div>
                  )}

                  {!cardPaymentAvailable && (
                    <p className="text-[0.7rem] text-muted-foreground">
                      We will check your code and take any discount off your invoice. The total shown here does not include it.
                    </p>
                  )}

                  {promoError && (
                    <div className="flex items-center gap-1.5 text-xs text-destructive">
                      <AlertCircle className="size-3.5 shrink-0" />
                      <span>{promoError}</span>
                    </div>
                  )}
                </div>
                )}

                {/* Payment Method Selector (only when card payment is available) */}
                {cardPaymentAvailable && (
                  <div className="space-y-3 pt-2 border-t border-border">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Payment Method
                    </label>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => setPaymentMethod('stripe')}
                        className={`p-3.5 rounded-xl border flex items-center justify-between text-left cursor-pointer transition-all ${
                          paymentMethod === 'stripe'
                            ? 'border-primary bg-primary/5 ring-1 ring-primary'
                            : 'border-border bg-background hover:bg-muted/50'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <CreditCard className="size-5 text-primary shrink-0" />
                          <div>
                            <span className="font-semibold text-sm block text-foreground">
                              Stripe Instant Pay
                            </span>
                            <span className="text-[0.7rem] text-muted-foreground">
                              Cards, Apple Pay, Google Pay, Klarna
                            </span>
                          </div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setPaymentMethod('wire')}
                        className={`p-3.5 rounded-xl border flex items-center justify-between text-left cursor-pointer transition-all ${
                          paymentMethod === 'wire'
                            ? 'border-primary bg-primary/5 ring-1 ring-primary'
                            : 'border-border bg-background hover:bg-muted/50'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <Building className="size-5 text-primary shrink-0" />
                          <div>
                            <span className="font-semibold text-sm block text-foreground">
                              Bank Wire Transfer
                            </span>
                            <span className="text-[0.7rem] text-muted-foreground">
                              US / EU invoice within 24h
                            </span>
                          </div>
                        </div>
                      </button>
                    </div>
                  </div>
                )}

                {/* Terms Agreement Checkbox */}
                <div className="rounded-lg bg-paper p-4 text-xs space-y-2">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={agreeTerms}
                      onChange={(e) => setAgreeTerms(e.target.checked)}
                      className="mt-0.5 rounded border-border text-primary focus:ring-primary"
                    />
                    <span className="text-muted-foreground">
                      I have reviewed the tour itinerary, payment plan terms, and cancellation policy (10% non-refundable deposit; full refund of the rest more than 61 days before departure, 50% at 30 to 60 days, none within 30 days), and agree to Atlas Global Tours terms and conditions.
                    </span>
                  </label>
                  {!agreeTerms && (
                    <p className="text-[0.7rem] text-amber-700 dark:text-amber-400 pl-6">
                      Please accept the booking terms above to enable checkout.
                    </p>
                  )}
                </div>

                {availabilityError && (
                  <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs font-medium text-destructive">
                    <AlertCircle className="size-4 shrink-0" />
                    <span>{availabilityError}</span>
                  </div>
                )}

                {/* Embedded Stripe Payment Element OR Wire Transfer Submit */}
                {paymentMethod === 'stripe' ? (
                  <div className="space-y-4">
                    <StripePaymentForm
                      tourId={tour.id}
                      tourSlug={tour.slug}
                      departureId={selectedDeparture?.id}
                      departureDate={resolvedDepartureDate}
                      guests={guests}
                      singleRoomsCount={singleRoomsCount}
                      roomSummary={roomSummaryString}
                      paymentPlan={activeBreakdown.paymentPlan}
                      installmentTerms={activeBreakdown.installmentTerms}
                      promoCode={appliedPromoInput?.code || null}
                      leadName={leadName}
                      leadEmail={leadEmail}
                      leadPhone={leadPhone}
                      agreeTerms={agreeTerms}
                      disabled={availableSeats <= 0 || isSubmitting || isSelectedDatePast || !bookingCutoff.instantBookingAllowed}
                      localBreakdown={activeBreakdown}
                      onBeforeRedirect={savePendingStripeDraft}
                      onPaymentSuccess={(piId) => finalizeStripeBooking(piId)}
                      fullPrices={fullPrices}
                    />

                    <div className="pt-2 border-t border-border">
                      <button
                        type="button"
                        onClick={() => setStep(2)}
                        disabled={isSubmitting}
                        className="rounded-md border border-input bg-background px-4 py-2 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-40 cursor-pointer"
                      >
                        Back to Traveller Details
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleWireTransferBooking} className="space-y-4">
                    <div className="rounded-lg border border-border bg-background p-4 text-xs text-muted-foreground space-y-1">
                      <p className="font-semibold text-foreground">Booking request by bank transfer</p>
                      <p>
                        Send us your request and we will check your places, then email the bank transfer details for your first payment of{' '}
                        <strong className="text-foreground">
                          {formatExactCurrency(activeBreakdown.chargeNowCents, tour.currency)}
                        </strong>{' '}
                        within 24 hours. Your booking is confirmed once we have received it.
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-4 border-t border-border">
                      <button
                        type="button"
                        onClick={() => setStep(2)}
                        disabled={isSubmitting}
                        className="rounded-md border border-input bg-background px-4 py-2 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-40 cursor-pointer"
                      >
                        Back
                      </button>
                      <button
                        type="submit"
                        disabled={!agreeTerms || isSubmitting || availableSeats <= 0 || !bookingCutoff.instantBookingAllowed}
                        className="inline-flex items-center gap-2 rounded-md bg-primary px-8 py-3 text-xs font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-40 transition-colors shadow-lg cursor-pointer"
                      >
                        {isSubmitting ? (
                          <>
                            <Loader2 className="size-3.5 animate-spin" />
                            <span>Sending your request...</span>
                          </>
                        ) : (
                          <>
                            <Lock className="size-3.5" />
                            <span>Send Booking Request</span>
                          </>
                        )}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </div>

          {/* Right Column: Order Summary Card */}
          <div className="h-fit min-w-0 rounded-xl border border-border bg-card p-5 shadow-sm space-y-4 lg:sticky lg:top-24">
            <h3 className="font-display text-base font-bold text-foreground border-b border-border pb-3">
              Journey Summary
            </h3>

            <div className="flex gap-3">
              <img
                src={tour.hero_image}
                alt={tour.title}
                className="size-16 rounded-md object-cover shrink-0"
              />
              <div className="min-w-0">
                <span className="eyebrow text-primary block text-[0.6rem]">
                  {tour.tour_type === 'day' ? 'Day Tour' : `${tour.days} Days / ${tour.nights} Nights`}
                </span>
                <h4 className="font-display text-xs font-bold text-foreground line-clamp-2 mt-0.5">
                  {tour.title}
                </h4>
              </div>
            </div>

            <div className="space-y-2 pt-2 text-xs text-muted-foreground border-t border-border">
              <div className="flex items-center justify-between">
                <span>Date:</span>
                <span className="font-semibold text-foreground">
                  {selectedDeparture?.start_date || 'Flexible'}
                </span>
              </div>
              {selectedDeparture?.season_label && (
                <div className="flex items-center justify-between">
                  <span>Season / Period:</span>
                  <span className="inline-flex items-center gap-1 rounded bg-indigo-500/15 px-1.5 py-0.5 text-[0.68rem] font-bold text-indigo-700 dark:text-indigo-300">
                    <Tag className="size-2.5" />
                    {selectedDeparture.season_label}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span>{isDayTour ? 'Adults:' : 'Travellers:'}</span>
                <span className="font-semibold text-foreground">
                  {guests} {isDayTour ? (guests === 1 ? 'Adult' : 'Adults') : (guests === 1 ? 'Guest' : 'Guests')}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>{isDayTour ? 'Lodging:' : 'Rooming:'}</span>
                <span
                  className={`font-semibold text-right max-w-[180px] truncate ${
                    isDayTour ? 'text-emerald-600 dark:text-emerald-400' : 'text-foreground'
                  }`}
                  title={roomSummaryString}
                >
                  {isDayTour ? 'Not required (Day Excursion)' : roomSummaryString}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>{isDayTour ? 'Adult Rate:' : 'Base per person:'}</span>
                <span className="font-semibold text-foreground">
                  {isDayTour
                    ? `${formatExactCurrency(dayTourPricing.pricePerPersonCents, tour.currency)} / adult`
                    : formatExactCurrency(pricePerPersonCents, tour.currency)}
                </span>
              </div>
              {isDayTour && dayTourPricing.isGroupDiscountApplied && (
                <div className="flex items-center justify-between text-emerald-600 dark:text-emerald-400 font-medium">
                  <span>Group Discount ({dayTourPricing.tierLabel}):</span>
                  <span>-{formatExactCurrency(dayTourPricing.totalSavingsCents, tour.currency)}</span>
                </div>
              )}
              {!isDayTour && totalSupplementCents > 0 && (
                <div className="flex items-center justify-between text-amber-700 dark:text-amber-400 font-medium">
                  <span>Single Supplement (+{singleSupplementPercent}%):</span>
                  <span>+{formatExactCurrency(totalSupplementCents, tour.currency)}</span>
                </div>
              )}
              {activeBreakdown.promoCode && activeBreakdown.promoDiscountCents > 0 && (
                <div className="flex items-center justify-between text-emerald-600 dark:text-emerald-400 font-semibold">
                  <span>Promo ({activeBreakdown.promoCode}):</span>
                  <span>-{formatExactCurrency(activeBreakdown.promoDiscountCents, tour.currency)}</span>
                </div>
              )}
              {activeBreakdown.fullPayDiscountCents > 0 && (
                <div className="flex items-center justify-between text-emerald-600 dark:text-emerald-400 font-semibold">
                  <span>Pay-in-Full Discount (5%):</span>
                  <span>-{formatExactCurrency(activeBreakdown.fullPayDiscountCents, tour.currency)}</span>
                </div>
              )}
            </div>

            <div className="border-t border-border pt-3 space-y-2">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Total Fare
                </span>
                <div className="text-right">
                  {(activeBreakdown.fullPayDiscountCents > 0 || activeBreakdown.promoDiscountCents > 0) && (
                    <span className="text-xs text-muted-foreground line-through block">
                      {formatExactCurrency(activeBreakdown.grossTotalCents, tour.currency)}
                    </span>
                  )}
                  <span className="font-display text-2xl font-bold text-primary">
                    {formatExactCurrency(activeBreakdown.netTotalCents, tour.currency)}
                  </span>
                </div>
              </div>

              {bookingCutoff.inquiryOnly ? (
                <div className="rounded-lg bg-amber-500/10 border border-amber-500/35 p-3 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900 dark:text-amber-200">
                    <Clock className="size-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                    <span>
                      Inquiry Only ({bookingCutoff.cutoffShortBadge} to Departure)
                    </span>
                  </div>
                  <p className="text-[0.68rem] text-amber-900/90 dark:text-amber-200/90 leading-relaxed">
                    Online booking closed on{' '}
                    {bookingCutoff.cutoffDate
                      ? formatCutoffDeadline(bookingCutoff)
                      : `the ${bookingCutoff.cutoffLabel.toLowerCase()}`}.
                    Submit the inquiry form to confirm availability with our desk.
                  </p>
                </div>
              ) : (
                <div className="rounded-lg bg-primary/5 border border-primary/15 p-3 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-foreground">
                      {activeBreakdown.paymentPlan === 'full_pay' ? `${paymentMethod === 'stripe' ? 'Due Today' : 'First Payment'} (100%):` : `${paymentMethod === 'stripe' ? 'Due Today' : 'First Payment'} (10% Deposit):`}
                    </span>
                    <span className="font-mono text-sm font-bold text-primary">
                      {formatExactCurrency(activeBreakdown.chargeNowCents, tour.currency)}
                    </span>
                  </div>

                  {activeBreakdown.paymentPlan === 'deposit_installments' && activeBreakdown.remainingBalanceCents > 0 && (
                    <>
                      <div className="flex items-center justify-between text-[0.72rem] text-muted-foreground">
                        <span>
                          Remaining (90% · {activeBreakdown.installmentTerms}{' '}
                          {activeBreakdown.installmentTerms === 1 ? 'term' : 'terms'}):
                        </span>
                        <span className="font-semibold text-foreground">
                          {formatExactCurrency(activeBreakdown.remainingBalanceCents, tour.currency)}
                        </span>
                      </div>
                      {installmentEligibility.finalDueDate && (
                        <p className="text-[0.65rem] text-muted-foreground">
                          Full balance due by {formatShortUtcDate(installmentEligibility.finalDueDate)} (7-day cutoff before departure).
                        </p>
                      )}
                    </>
                  )}

                  {displayCurrency !== tour.currency.toUpperCase() && (
                    <p className="text-[0.65rem] text-muted-foreground pt-1 border-t border-primary/10">
                      Approx. {formatPrice(activeBreakdown.chargeNowCents, tour.currency)} in {displayCurrency} · Paid in {tour.currency.toUpperCase()}.
                    </p>
                  )}
                </div>
              )}

              <p className="pt-1 text-[0.65rem] text-muted-foreground">
                {isDayTour
                  ? 'Includes licensed historian guide, skip-the-line admissions, audio headsets, and all taxes.'
                  : 'Includes all accommodations, licensed guide, transfers, and entrance fees.'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
