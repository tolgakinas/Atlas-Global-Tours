import React, { useState, useMemo } from 'react';
import { PanelNav, usePanelSections } from '../components/PanelNav';
import { finalizeCardPayment, StripePaymentForm } from '../components/StripePaymentForm';
import { useCardPayment } from '../utils/cardPayment';
import {
  AlertCircle,
  Briefcase,
  Building2,
  CheckCircle,
  Clock,
  Compass,
  Eye,
  EyeOff,
  FileText,
  Loader2,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  Pencil,
  Percent,
  Printer,
  Tag,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth, ClientPassengerInfo, Booking } from '../context/AuthContext';
import { useTours } from '../context/ToursContext';
import { useBookingSync } from '../utils/useBookingSync';
import { withoutDeal } from '../utils/tourDeals';
import { advisorSplit, advisorTotals, commissionState } from '../utils/advisorMoney';
import { AdvisorEarnings } from '../components/advisor/AdvisorEarnings';
import { ChangePasswordModal } from '../components/advisor/ChangePasswordModal';
import { ClientFields, emptyClient } from '../components/advisor/ClientFields';
import { EditClientsModal } from '../components/advisor/EditClientsModal';
import { AdvisorClientVoucher } from '../components/AdvisorClientVoucher';
import { AccountRegistrationForm } from '../components/AccountRegistrationForm';
import { DepartureDropdown } from '../components/DepartureDropdown';
import { calculateDayTourPricing } from '../utils/dayTourPricing';
import {
  computePromoDiscountCents,
  formatExactCurrency,
  MULTI_DAY_FULL_PAY_DISCOUNT_PERCENT,
  type AppliedPromoInput,
  calculatePaymentPlan,
  evaluateBookingCutoff,
  resolveDayTourDepartureTime,
  resolveTourTimezoneOffsetMinutes,
} from '../utils/paymentPlans';
import {
  formatPromoBenefitLabel,
  normalizePromoCode,
  type PublicPromoSummary,
} from '../utils/promoCodes';
import { sendAdminBookingNotification } from '../utils/bookingNotifications';
import { generateBookingReference, resolveTourCode } from '../utils/bookingReference';
import {
  filterUpcomingDepartures,
  getTodayIsoDate,
  isPastDepartureDate,
} from '../data/toursData';

interface AdvisorPageProps {
  onNavigate: (path: string) => void;
  onSelectTour?: (slug: string) => void;
}

export const AdvisorPage: React.FC<AdvisorPageProps> = ({ onNavigate, onSelectTour }) => {
  const {
    user,
    authLoading,
    currentAdvisor,
    desk,
    refreshBookings,
    signInWithEmailPassword,
    sendPasswordReset,
    logout,
    bookings,
    createAdvisorBooking,
    cancelBooking,
  } = useAuth();

  const { tours: siteTours, siteContent, bookDepartureSeats } = useTours();
  // Always the full prices, also for an admin who opens this page.
  const tours = useMemo(() => siteTours.map(withoutDeal), [siteTours]);

  // Login & Registration state
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loginPendingNotice, setLoginPendingNotice] = useState('');

  // Active Dashboard Tab
  const [activeTab, setActiveTab, steps] = usePanelSections<'book' | 'bookings' | 'earnings' | 'terms'>('book');

  // Booking Flow State
  const [selectedTourSlug, setSelectedTourSlug] = useState<string>(tours[0]?.slug || '');
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [guestCount, setGuestCount] = useState<number>(2);
  const [commissionRate, setCommissionRate] = useState<number | null>(null); // the full rate until changed
  const [commissionAgreed, setCommissionAgreed] = useState<boolean>(true);
  const [specialRequests, setSpecialRequests] = useState<string>('');
  const [applyFullPayDiscount, setApplyFullPayDiscount] = useState<boolean>(false);
  const [promoInput, setPromoInput] = useState<string>('');
  const [appliedPromo, setAppliedPromo] = useState<PublicPromoSummary | null>(null);
  const [promoLoading, setPromoLoading] = useState<boolean>(false);
  const [promoError, setPromoError] = useState<string | null>(null);

  // Clients / Passenger Manifest (Array of length guestCount)
  const [clients, setClients] = useState<ClientPassengerInfo[]>(() => [emptyClient(0), emptyClient(1)]);

  // Newly Created Booking for Voucher Modal
  const [createdBooking, setCreatedBooking] = useState<Booking | null>(null);
  const [viewingVoucherBooking, setViewingVoucherBooking] = useState<Booking | null>(null);
  const [bookingSuccessMsg, setBookingSuccessMsg] = useState(false);
  const [bookingError, setBookingError] = useState('');
  const [sending, setSending] = useState(false);
  const [editingClients, setEditingClients] = useState<Booking | null>(null);
  const [notice, setNotice] = useState('');
  const [loginNotice, setLoginNotice] = useState('');
  const [password, setPassword] = useState<'closed' | 'open' | 'saved'>('closed');

  // Card payment, once it is set up
  const cardPayment = useCardPayment();
  const [payByCard, setPayByCard] = useState(true);
  const [cardCheckoutKey, setCardCheckoutKey] = useState<string | null>(null);
  const [createdPaid, setCreatedPaid] = useState(false);

  // Sync clients array when guestCount changes
  const handleGuestCountChange = (newCount: number) => {
    setGuestCount(newCount);
    setClients((prev) => Array.from({ length: newCount }, (_, i) => prev[i] || emptyClient(i)));
  };

  const selectedTour = useMemo(() => {
    return tours.find((t) => t.slug === selectedTourSlug) || tours[0];
  }, [tours, selectedTourSlug]);

  const availableDepartures = useMemo(() => {
    return filterUpcomingDepartures(selectedTour?.departuresList);
  }, [selectedTour]);

  // Set default date when tour changes (never a past date)
  React.useEffect(() => {
    if (availableDepartures.length > 0) {
      const timezoneOffsetMinutes = resolveTourTimezoneOffsetMinutes(selectedTour);
      const isDay = selectedTour.tour_type === 'day' || selectedTour.days === 1;
      const firstOpen = availableDepartures.find(
        (d) =>
          evaluateBookingCutoff(d.start_date, new Date(), {
            isDayTour: isDay,
            departureTime: isDay ? resolveDayTourDepartureTime(selectedTour, d) : null,
            timezoneOffsetMinutes,
          }).instantBookingAllowed
      );
      setSelectedDate((firstOpen || availableDepartures[0]).start_date);
    } else {
      setSelectedDate(getTodayIsoDate());
    }
  }, [availableDepartures]);

  const selectedDeparture = useMemo(() => {
    if (availableDepartures.length === 0) return undefined;
    return availableDepartures.find((d) => d.start_date === selectedDate) || availableDepartures[0];
  }, [availableDepartures, selectedDate]);

  // Financial calculations (synchronized 1:1 with published website pricing, currency & discounts)
  const isDayTour = selectedTour?.tour_type === 'day' || selectedTour?.days === 1;
  const isMultiDay = !isDayTour;
  const maxGuestOption = isDayTour ? 12 : Math.max(10, selectedTour?.max_pax || 10);

  React.useEffect(() => {
    if (guestCount > maxGuestOption) {
      handleGuestCountChange(maxGuestOption);
    }
  }, [maxGuestOption, guestCount]);
  const tourCurrency = (selectedTour?.currency || 'USD').toUpperCase();
  const pricePerPersonCents = selectedDeparture?.price_cents || selectedTour?.price_cents || 210000;
  const dayTourPricing = useMemo(() => {
    return isDayTour ? calculateDayTourPricing(pricePerPersonCents, guestCount) : null;
  }, [isDayTour, pricePerPersonCents, guestCount]);

  const singleSupplementPercent =
    selectedTour?.single_supplement_percent ?? siteContent.defaultSingleSupplementPercent ?? 15;
  const singleSupplementAmountPerPersonCents =
    typeof selectedTour?.single_supplement_cents === 'number' && selectedTour.single_supplement_cents > 0
      ? selectedTour.single_supplement_cents
      : Math.round(pricePerPersonCents * (singleSupplementPercent / 100));
  const singlePaxCount = isDayTour
    ? 0
    : clients.slice(0, guestCount).filter((c) => c.roomPreference === 'Single').length;
  const totalSingleSupplementCents = isDayTour ? 0 : singlePaxCount * singleSupplementAmountPerPersonCents;

  const standardGrossBeforeDiscountsCents = isDayTour
    ? pricePerPersonCents * guestCount
    : pricePerPersonCents * guestCount + totalSingleSupplementCents;

  const dayTourGroupDiscountCents =
    isDayTour && dayTourPricing ? dayTourPricing.totalSavingsCents : 0;

  const subtotalAfterTierCents =
    isDayTour && dayTourPricing
      ? dayTourPricing.totalPriceCents
      : standardGrossBeforeDiscountsCents;

  const appliedPromoInput: AppliedPromoInput | null = useMemo(() => {
    if (!appliedPromo) return null;
    return {
      code: appliedPromo.code,
      discountType: appliedPromo.discountType,
      discountValue: appliedPromo.discountValue,
      currency: appliedPromo.currency,
      stackableWithFullPayDiscount: appliedPromo.stackableWithFullPayDiscount,
    };
  }, [appliedPromo]);

  const promoDiscountCents = useMemo(
    () => computePromoDiscountCents(subtotalAfterTierCents, tourCurrency, appliedPromoInput),
    [subtotalAfterTierCents, tourCurrency, appliedPromoInput]
  );

  const activePromoCode =
    promoDiscountCents > 0 && appliedPromoInput ? appliedPromoInput.code.toUpperCase() : null;

  const subtotalAfterPromoCents = Math.max(100, subtotalAfterTierCents - promoDiscountCents);

  const canApplyFullPayDiscount =
    isMultiDay &&
    applyFullPayDiscount &&
    (!activePromoCode || Boolean(appliedPromoInput?.stackableWithFullPayDiscount));

  const fullPayDiscountCents = canApplyFullPayDiscount
    ? Math.round(subtotalAfterPromoCents * (MULTI_DAY_FULL_PAY_DISCOUNT_PERCENT / 100))
    : 0;

  const publishedWebsiteRetailCents = Math.max(100, subtotalAfterPromoCents - fullPayDiscountCents);
  const totalWebsiteDiscountsCents =
    dayTourGroupDiscountCents + promoDiscountCents + fullPayDiscountCents;

  // We get the published price less the advisor's full rate. What they give up of it lowers the client's price.
  const fullRate = currentAdvisor?.commissionRate ?? 0;
  const split = advisorSplit(publishedWebsiteRetailCents, fullRate, commissionRate ?? fullRate);
  const netOperatorPayableCents = split.netCents;
  const commissionPercent = split.rate;
  const advisorClientDiscountPercent = fullRate - split.rate;
  const advisorClientDiscountCents = split.clientDiscountCents;
  const commissionAmountCents = split.commissionCents;
  const grossTotalCents = netOperatorPayableCents + commissionAmountCents;
  const totalAppliedDiscountsCents = totalWebsiteDiscountsCents + advisorClientDiscountCents;

  // Clear applied promo if cart subtotal drops below minimum order or tour scope changes
  React.useEffect(() => {
    if (!appliedPromo) return;
    if (appliedPromo.minOrderCents && subtotalAfterTierCents < appliedPromo.minOrderCents) {
      setAppliedPromo(null);
      setPromoError(
        `Promo code ${appliedPromo.code} requires a minimum booking total of ${formatExactCurrency(
          appliedPromo.minOrderCents,
          tourCurrency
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
  }, [appliedPromo, subtotalAfterTierCents, isMultiDay, tourCurrency]);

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
          tourId: selectedTour.id,
          tourSlug: selectedTour.slug,
          departureId: selectedDeparture?.id,
          departureDate: selectedDeparture?.start_date || selectedDate,
          guests: guestCount,
          singleRoomsCount: singlePaxCount,
          paymentPlan: applyFullPayDiscount ? 'full_pay' : 'deposit_installments',
          installmentTerms: 1,
          fullPrices: true,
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

  // Also loads the advisor's details and commission after signing in.
  const mayBeAdvisor = user?.role === 'advisor' || user?.role === 'admin';
  useBookingSync(mayBeAdvisor);

  // Filter bookings created by current advisor
  const advisorBookings = useMemo(() => {
    if (!currentAdvisor) return [];
    return bookings.filter(
      (b) =>
        b.isAdvisorBooking && b.advisorDetails?.advisorEmail.toLowerCase() === currentAdvisor.email.toLowerCase()
    );
  }, [bookings, currentAdvisor]);

  const totals = useMemo(() => advisorTotals(advisorBookings), [advisorBookings]);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoginPendingNotice('');

    const trimmedEmail = loginEmail.trim();
    if (!trimmedEmail) {
      setLoginError('Please enter your advisor email address.');
      return;
    }

    setLoginLoading(true);
    try {
      const result = await signInWithEmailPassword(trimmedEmail, loginPassword, 'advisor');
      setLoginPassword('');
      // `=== false` because the project does not compile in strict mode.
      if (result.ok === false) {
        if (result.approvalStatus === 'pending') setLoginPendingNotice(result.error);
        else setLoginError(result.error);
      }
    } finally {
      setLoginLoading(false);
    }
  };

  const forgotPassword = async () => {
    setLoginError('');
    setLoginNotice('');
    const email = loginEmail.trim();
    if (!email) return setLoginError('Enter your email address first, then choose "Forgot password?" again.');
    const result = await sendPasswordReset(email);
    if (result.ok === false) setLoginError(result.error);
    else setLoginNotice(`If there is an account for ${email}, we have sent it a link to choose a new password.`);
  };

  // The card form stays open only while the booking it was opened for is unchanged
  const checkoutKey = JSON.stringify([selectedTour?.id, selectedDate, guestCount, clients, activePromoCode, applyFullPayDiscount, commissionRate, specialRequests]);
  const cardCheckoutOpen = cardPayment.advisors && payByCard && cardCheckoutKey === checkoutKey;

  // Handle Booking Submission
  const handleBookSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setBookingError('');
    if (!commissionAgreed || !clients[0]?.firstName || !clients[0]?.lastName) return;
    if (cardPayment.advisors && payByCard) {
      setCardCheckoutKey(checkoutKey);
      return;
    }
    void submitBooking();
  };

  // Paid by card first: the server has already charged the net price.
  const finishCardBooking = async (paymentIntentId: string) => {
    const problem = `Your payment may have gone through, but we could not finish the booking. Please do not pay again. Email info@atlasglobaltours.com with this payment number: ${paymentIntentId}`;
    try {
      const wanted = generateBookingReference(resolveTourCode(selectedTour), selectedDate || getTodayIsoDate());
      const { ok, data } = await finalizeCardPayment(paymentIntentId, wanted);
      if (!ok || !data.verified) {
        setBookingError(data.verified === false && typeof data.error === 'string' ? data.error : problem);
        return;
      }
      await submitBooking({ paymentIntentId, reference: String(data.bookingReference || wanted) });
    } catch {
      setBookingError(problem);
    }
  };

  const submitBooking = async (paid?: { paymentIntentId: string; reference: string }) => {
    if (sending) return;
    setSending(true);
    try {
      await sendBooking(paid);
    } finally {
      setSending(false);
    }
  };

  const sendBooking = async (paid?: { paymentIntentId: string; reference: string }) => {
    // Validate that passenger 1 has a name
    if (!clients[0]?.firstName || !clients[0]?.lastName) {
      return;
    }

    const departureDateStr = selectedDate || getTodayIsoDate();
    if (isPastDepartureDate(departureDateStr)) {
      return;
    }

    const tourCode = resolveTourCode(selectedTour);
    const { booking: newBooking, error } = await createAdvisorBooking({
      reference: paid?.reference,
      stripePaymentIntentId: paid?.paymentIntentId,
      tourCode,
      tourId: selectedTour.id,
      tourSlug: selectedTour.slug,
      tourTitle: selectedTour.title,
      tourImage: selectedTour.hero_image,
      departureDate: departureDateStr,
      guests: guestCount,
      currency: tourCurrency,
      commissionRatePercent: commissionPercent,
      clients,
      specialRequests,
      promoCode: activePromoCode || undefined,
      promoDiscountCents: promoDiscountCents > 0 ? promoDiscountCents : undefined,
      fullPayDiscountCents: fullPayDiscountCents > 0 ? fullPayDiscountCents : undefined,
      grossTotalBeforeDiscountCents: standardGrossBeforeDiscountsCents,
      publishedRetailCents: publishedWebsiteRetailCents,
    });
    // A paid booking still goes to the team by email, even if it could not be saved.
    if (error && !paid) {
      setBookingSuccessMsg(false);
      setBookingError(error);
      return;
    }
    const seatUpdate = bookDepartureSeats(selectedTour.id, departureDateStr, guestCount);
    const terms = newBooking.advisorDetails!;
    const exact = (cents: number) => formatExactCurrency(cents, tourCurrency);

    // Notify admin email (bookings@atlasglobaltours.com)
    const notifyResult = await sendAdminBookingNotification({
      reference: newBooking.reference,
      tourCode,
      tourTitle: selectedTour.title,
      tourSlug: selectedTour.slug,
      departureDate: departureDateStr,
      guests: guestCount,
      remainingSeats: seatUpdate?.remainingSeats,
      capacity: seatUpdate?.capacity,
      totalPriceFormatted: exact(newBooking.totalPriceCents),
      discountFormatted:
        fullPayDiscountCents > 0
          ? `-${formatExactCurrency(fullPayDiscountCents, tourCurrency)} (5% Pay-in-Full)`
          : undefined,
      promoCode: activePromoCode || undefined,
      promoDiscountFormatted:
        promoDiscountCents > 0
          ? `-${formatExactCurrency(promoDiscountCents, tourCurrency)}`
          : undefined,
      currency: tourCurrency,
      leadName: `${clients[0].firstName} ${clients[0].lastName}`.trim(),
      // The team answers the advisor, never the client.
      leadEmail: currentAdvisor!.email,
      leadPhone: currentAdvisor!.phone,
      paymentMethod: paid ? 'Card (Stripe)' : 'Bank Transfer (Invoice Requested)',
      stripePaymentIntentId: paid?.paymentIntentId,
      specialRequests,
      isAdvisorBooking: true,
      advisorName: currentAdvisor!.name,
      agencyName: currentAdvisor!.agencyName,
      advisorTerms: `Full tour price ${exact(terms.publishedRetailCents || 0)}. Client pays ${exact(newBooking.totalPriceCents)}. Commission ${terms.commissionRatePercent}%: ${exact(terms.commissionAmountCents)}. Net price to us: ${exact(terms.netOperatorAmountCents)}.`,
    });

    if (!notifyResult.delivered && !paid) {
      cancelBooking(newBooking.reference);
      setBookingSuccessMsg(false);
      setBookingError(
        `We could not send booking ${newBooking.reference} to our team, so it is not reserved. Please email info@atlasglobaltours.com.`
      );
      return;
    }

    setCreatedBooking(newBooking);
    setCreatedPaid(Boolean(paid));
    setCardCheckoutKey(null);
    if (paid) setViewingVoucherBooking(newBooking);
    setBookingSuccessMsg(true);
  };

  // =========================================================================
  // VIEW 1: AUTHENTICATION (AUTHORIZED OR REGISTERED ADVISOR LOGIN)
  // =========================================================================
  if (authLoading || (mayBeAdvisor && !currentAdvisor)) {
    const failed = !authLoading && desk.status === 'offline';
    return (
      <div className="container-page min-h-screen space-y-6 py-10">
        <PanelNav onNavigate={onNavigate} />
        <div className="rounded-2xl border border-border bg-card p-10 text-center text-sm text-muted-foreground" role="status">
          {failed ? (
            <>
              <p>Your account could not be loaded. Please check your connection.</p>
              <button
                type="button"
                onClick={() => void refreshBookings()}
                className="mt-4 cursor-pointer rounded-lg bg-primary px-4 py-2 text-xs font-bold text-primary-foreground"
              >
                Try again
              </button>
            </>
          ) : (
            <p className="inline-flex items-center gap-2">
              <Loader2 className="size-4 animate-spin" /> Opening the advisor panel...
            </p>
          )}
        </div>
      </div>
    );
  }

  if (!currentAdvisor) {
    return (
      <div className="min-h-screen py-16 lg:py-24 bg-paper/60">
        <div className="mx-auto w-full max-w-2xl px-4 sm:px-6">
          <div className="mb-6">
            <PanelNav onNavigate={onNavigate} />
          </div>
          {/* Header */}
          <div className="text-center space-y-3 mb-10">
            <div className="mx-auto flex items-center justify-center size-14 rounded-2xl bg-primary/10 text-primary mb-2 shadow-xs border border-primary/20">
              <Briefcase className="size-7" />
            </div>
            <p className="eyebrow text-primary">For travel agencies</p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-foreground">
              Travel Consultant & Advisor Panel
            </h1>
            <p className="text-sm text-muted-foreground max-w-lg mx-auto leading-relaxed">
              For approved travel advisors. Book for your clients, choose how much commission you keep, follow your earnings and print vouchers without prices.
            </p>
          </div>

          {/* Login / Register Card */}
          <div className="rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-xl">
            {/* Tab switch */}
            <div className="flex border-b border-border pb-4 mb-6 gap-4">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  setLoginError('');
                  setLoginPendingNotice('');
                }}
                className={`text-sm font-bold pb-2 transition-colors cursor-pointer border-b-2 ${
                  authMode === 'login'
                    ? 'border-primary text-primary'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                }`}
              >
                Advisor Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('register');
                  setLoginError('');
                  setLoginPendingNotice('');
                }}
                className={`text-sm font-bold pb-2 transition-colors cursor-pointer border-b-2 ${
                  authMode === 'register'
                    ? 'border-primary text-primary'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                }`}
              >
                Register New Agency / Advisor
              </button>
            </div>

            {authMode === 'login' && user && (
              <p className="mb-4 rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
                You are signed in as <strong className="text-foreground">{user.email}</strong>, which is not an advisor account.
              </p>
            )}
            {authMode === 'login' ? (
              /* LOGIN FORM */
              <form onSubmit={(e) => void handleLoginSubmit(e)} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-foreground mb-1.5 uppercase tracking-wider">
                    Authorized Consultant Email
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-3 size-4 text-muted-foreground" />
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="e.g. sarah@luxetravel.com"
                      className="w-full rounded-lg border border-input bg-background pl-10 pr-3.5 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-foreground mb-1.5 uppercase tracking-wider">
                    Account Password
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-3 size-4 text-muted-foreground" />
                    <input
                      type={showLoginPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Enter your approved advisor password"
                      className="w-full rounded-lg border border-input bg-background pl-10 pr-10 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPassword((v) => !v)}
                      aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground cursor-pointer"
                    >
                      {showLoginPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </button>
                  </div>
                  <p className="mt-1 text-[0.7rem] text-muted-foreground">
                    New here? Register your agency first. When we approve it, we email you your username and password.
                  </p>
                  <button
                    type="button"
                    onClick={() => void forgotPassword()}
                    className="mt-1 cursor-pointer text-xs font-semibold text-primary hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>

                {loginNotice && (
                  <p role="status" className="rounded-lg border border-border bg-muted/40 p-3 text-xs text-foreground">
                    {loginNotice}
                  </p>
                )}

                {loginPendingNotice && (
                  <div className="rounded-lg bg-amber-500/10 border border-amber-500/30 p-3.5 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2.5">
                    <Clock className="size-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                    <div>
                      <p className="font-bold">Agency Application Pending Approval</p>
                      <p className="mt-0.5 leading-relaxed">{loginPendingNotice}</p>
                    </div>
                  </div>
                )}

                {loginError && (
                  <div className="rounded-lg bg-destructive/10 border border-destructive/20 p-3 text-xs text-destructive flex items-start gap-2">
                    <AlertCircle className="size-4 shrink-0 mt-0.5" />
                    <span>{loginError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loginLoading}
                  className="w-full rounded-lg bg-primary py-3 text-sm font-bold text-primary-foreground hover:bg-primary/90 transition-colors cursor-pointer shadow-md flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {loginLoading ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      <span>Verifying Credentials...</span>
                    </>
                  ) : (
                    <>
                      <Lock className="size-4" />
                      <span>Access Advisor Panel</span>
                    </>
                  )}
                </button>
              </form>
            ) : (
              /* REGISTRATION FORM (Requires Master Admin Approval) */
              <AccountRegistrationForm
                role="advisor"
                onBackToSignIn={() => {
                  setAuthMode('login');
                  setLoginError('');
                  setLoginPendingNotice('');
                }}
              />
            )}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: LOGGED-IN TRAVEL ADVISOR DASHBOARD
  // =========================================================================
  return (
    <div className="min-h-screen py-10 lg:py-14 bg-background">
      <div className="container-page space-y-8">
        <PanelNav onNavigate={onNavigate} steps={steps} />
        {/* Top Profile Banner */}
        <div className="rounded-2xl border border-border bg-card p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start sm:items-center gap-4">
            <div className="flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary border border-primary/20 shrink-0">
              <Building2 className="size-7" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-primary/15 text-primary border border-primary/30 px-2.5 py-0.5 text-[0.65rem] font-bold uppercase tracking-wider">
                  Verified Travel Advisor
                </span>
                {currentAdvisor.iataClia && (
                  <span className="text-[0.65rem] font-mono text-muted-foreground">
                    {currentAdvisor.iataClia}
                  </span>
                )}
              </div>
              <h1 className="text-2xl sm:text-3xl font-display font-bold text-foreground mt-1">
                {currentAdvisor.agencyName}
              </h1>
              <p className="text-xs text-muted-foreground">
                Consultant: <strong className="text-foreground">{currentAdvisor.name}</strong> · {currentAdvisor.email}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {password === 'saved' && (
              <span role="status" className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                Password changed
              </span>
            )}
            <button
              type="button"
              onClick={() => setPassword('open')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3.5 py-2 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            >
              <KeyRound className="size-3.5" /> Change password
            </button>
            <button
              type="button"
              onClick={() => {
                logout();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3.5 py-2 text-xs font-semibold text-muted-foreground hover:text-destructive hover:border-destructive/30 transition-colors cursor-pointer"
            >
              <LogOut className="size-3.5" />
              <span>Log out</span>
            </button>
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[
            { label: 'Your commission', values: [`${currentAdvisor.commissionRate}%`], note: 'Of the full tour price' },
            {
              label: 'Bookings',
              values: [String(totals.reduce((sum, t) => sum + t.bookings, 0))],
              note: 'Without cancelled ones',
            },
            {
              label: 'Earned',
              values: totals.filter((t) => t.earnedCents > 0).map((t) => formatExactCurrency(t.earnedCents, t.currency)),
              note: 'Net price received',
            },
            {
              label: 'Expected',
              values: totals.filter((t) => t.expectedCents > 0).map((t) => formatExactCurrency(t.expectedCents, t.currency)),
              note: 'Once the net price is paid',
            },
          ].map((card) => (
            <div key={card.label} className="flex min-w-0 flex-col rounded-xl border border-border bg-card p-4 shadow-xs">
              <dt className="text-xs font-semibold text-muted-foreground">{card.label}</dt>
              <dd className="mt-1 break-words font-display text-xl font-bold tabular-nums text-foreground sm:text-2xl">
                {card.values.length > 0 ? card.values.map((v) => <span key={v} className="block">{v}</span>) : '0'}
              </dd>
              <dd className="text-[0.7rem] text-muted-foreground">{card.note}</dd>
            </div>
          ))}
        </dl>

        {/* Tab Navigation */}
        <div className="flex flex-wrap border-b border-border gap-x-6 gap-y-3">
          {([
            ['book', 'New booking', Compass],
            ['bookings', `My bookings (${advisorBookings.length})`, FileText],
            ['earnings', 'Earnings', Wallet],
            ['terms', 'How it works', Percent],
          ] as const).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              aria-current={activeTab === id ? 'page' : undefined}
              onClick={() => setActiveTab(id)}
              className={`pb-3 text-sm font-bold transition-all cursor-pointer border-b-2 flex items-center gap-2 ${
                activeTab === id ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              <Icon className="size-4" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {bookingError && (
          <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm font-medium text-destructive">
            {bookingError}
          </p>
        )}

        {/* Success Alert if booking created */}
        {bookingSuccessMsg && createdBooking && (
          <div className="rounded-xl border border-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <CheckCircle className="size-6 text-emerald-600 shrink-0" />
              <div>
                <strong className="text-emerald-900 dark:text-emerald-200 text-sm block">
                  {createdPaid ? 'Booking paid and confirmed.' : 'Booking request sent.'} Ref: {createdBooking.reference}
                </strong>
                <p className="text-xs text-emerald-700 dark:text-emerald-300">
                  {createdPaid
                    ? 'The net price was charged to your card. The client voucher shows no prices.'
                    : 'No card has been charged. Our team will confirm the places and send you the payment details.'}
                </p>
              </div>
            </div>

            <button
              onClick={() => setViewingVoucherBooking(createdBooking)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 text-white px-4 py-2 text-xs font-bold hover:bg-emerald-900 transition-colors cursor-pointer shadow-xs whitespace-nowrap self-start sm:self-auto"
            >
              <Printer className="size-3.5" />
              <span>View & Print Client Voucher</span>
            </button>
          </div>
        )}

        {/* ================================================================= */}
        {/* TAB 1: BOOK FOR CLIENTS (WITH COMMISSION ADJUSTER & CLIENT SPECS) */}
        {/* ================================================================= */}
        {activeTab === 'book' && (
          <form onSubmit={handleBookSubmit} className="space-y-8">
            {/* Step 1: Tour & Departure Selection */}
            <div className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-4">
              <div className="flex items-center gap-2 border-b border-border pb-3">
                <span className="flex size-6 items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-bold">
                  1
                </span>
                <h2 className="font-display text-lg font-bold text-foreground">
                  Select Tour Expedition & Departure Date
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-xs font-bold text-foreground mb-1.5 uppercase tracking-wider">
                    Tour Itinerary
                  </label>
                  <select
                    value={selectedTourSlug}
                    onChange={(e) => setSelectedTourSlug(e.target.value)}
                    className="w-full rounded-lg border border-input bg-background px-3.5 py-2.5 text-sm font-semibold text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  >
                    {tours
                      .filter((t) => t.is_published)
                      .map((t) => (
                        <option key={t.id} value={t.slug}>
                          {t.title} ({t.days} Days · {t.continent || 'Europe'})
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-foreground mb-1.5 uppercase tracking-wider">
                    Number of Guests
                  </label>
                  <select
                    value={guestCount}
                    onChange={(e) => handleGuestCountChange(Number(e.target.value))}
                    className="w-full rounded-lg border border-input bg-background px-3.5 py-2.5 text-sm font-bold text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  >
                    {Array.from(
                      { length: isDayTour ? 12 : Math.max(10, selectedTour?.max_pax || 10) },
                      (_, idx) => idx + 1
                    ).map((num) => (
                      <option key={num} value={num}>
                        {num} Guest{num !== 1 ? 's' : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                {availableDepartures.length > 0 ? (
                  <DepartureDropdown
                    departures={availableDepartures}
                    selectedDepartureId={
                      availableDepartures.find((d) => d.start_date === selectedDate)?.id ||
                      availableDepartures[0]?.id
                    }
                    onSelectDeparture={(depId) => {
                      const dep = availableDepartures.find((d) => d.id === depId);
                      if (dep) {
                        setSelectedDate(dep.start_date);
                      }
                    }}
                    currency={tourCurrency}
                    label="Select Departure Date"
                    departureSchedule={selectedTour?.departure_days}
                    isDayTour={selectedTour?.tour_type === 'day' || selectedTour?.days === 1}
                    departureTime={
                      selectedTour?.tour_type === 'day' || selectedTour?.days === 1
                        ? resolveDayTourDepartureTime(selectedTour, selectedDeparture)
                        : undefined
                    }
                    timezoneOffsetMinutes={resolveTourTimezoneOffsetMinutes(selectedTour)}
                  />
                ) : (
                  <div>
                    <label className="block text-xs font-bold text-foreground mb-1.5 uppercase tracking-wider">
                      Select Departure Date
                    </label>
                    <input
                      type="date"
                      min={getTodayIsoDate()}
                      value={selectedDate}
                      onChange={(e) => {
                        const nextVal = e.target.value;
                        if (nextVal && isPastDepartureDate(nextVal)) return;
                        setSelectedDate(nextVal);
                      }}
                      className="w-full rounded-lg border border-input bg-background px-3.5 py-2.5 text-sm font-mono text-foreground"
                    />
                  </div>
                )}
              </div>

              {/* Full tour price, without website sales */}
              <div className="rounded-xl border border-border/80 bg-muted/30 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <span className="font-bold uppercase tracking-wider text-[0.68rem] text-foreground">
                    Full tour price:
                  </span>
                  <span className="font-mono font-bold text-primary">
                    {formatExactCurrency(pricePerPersonCents, tourCurrency)} / person
                  </span>
                  {selectedDeparture?.season_label && (
                    <span className="rounded-full bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 px-2 py-0.5 text-[0.65rem] font-semibold">
                      {selectedDeparture.season_label}
                    </span>
                  )}
                </div>
                <span className="text-[0.68rem] text-muted-foreground">
                  Sale prices on the website do not apply to advisor bookings
                </span>
              </div>
            </div>

            {/* Step 2: COMMISSION */}
            <div className="rounded-2xl border border-primary/30 bg-primary/5 p-6 shadow-sm space-y-5">
              <div className="flex items-center justify-between border-b border-primary/20 pb-3">
                <div className="flex items-center gap-2">
                  <span className="flex size-6 items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-bold">
                    2
                  </span>
                  <h2 className="font-display text-lg font-bold text-foreground">
                    Your commission
                  </h2>
                </div>
                <span className="rounded-full bg-primary text-primary-foreground px-3 py-1 text-sm font-bold">
                  {commissionPercent}% of {fullRate}%
                </span>
              </div>

              <div className="space-y-4">
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Your commission is <strong>{fullRate}%</strong> of the full tour price. You can keep less of it to give your client a lower price. The net price you pay us stays the same.
                </p>

                {/* Slider Input */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-foreground">
                    <span>0%</span>
                    <span className="text-primary font-mono text-base font-extrabold">{commissionPercent}%</span>
                    <span>{fullRate}% (all of it)</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max={fullRate}
                    step="1"
                    aria-label="Commission you keep"
                    value={commissionPercent}
                    onChange={(e) => setCommissionRate(Number(e.target.value))}
                    className="w-full h-2.5 bg-border rounded-lg appearance-none cursor-pointer accent-primary"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    {[0, 5, 10, 12, 15, 18].filter((p) => p < fullRate).concat(fullRate).map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setCommissionRate(preset)}
                        className={`rounded-md px-2.5 py-1 text-xs font-bold transition-all cursor-pointer ${
                          commissionPercent === preset
                            ? 'bg-primary text-primary-foreground'
                            : 'bg-card border border-border text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        {preset}%
                      </button>
                    ))}
                  </div>
                </div>

                {/* Website Discounts & Price Adjustments (Reflected Directly on the client price) */}
                <div className="rounded-xl border border-border bg-card/80 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[0.7rem] font-bold uppercase tracking-wider text-foreground flex items-center gap-1.5">
                      <Tag className="size-3.5 text-primary" />
                      Discounts
                    </span>
                    <span className="text-[0.68rem] text-muted-foreground">
                      Any promo or pay-in-full discount lowers the client price
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-start">
                    {/* Promo Code Input */}
                    <div className="space-y-1.5">
                      <label className="block text-[0.68rem] font-bold uppercase tracking-wider text-muted-foreground">
                        Website Promo Code
                      </label>
                      {appliedPromo ? (
                        <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300">
                              {appliedPromo.code}
                            </span>
                            <span className="rounded bg-emerald-600/15 px-1.5 py-0.5 text-[0.65rem] font-bold text-emerald-700 dark:text-emerald-300">
                              {formatPromoBenefitLabel(appliedPromo)}
                            </span>
                            {promoDiscountCents > 0 && (
                              <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                                (-{formatExactCurrency(promoDiscountCents, tourCurrency)})
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={handleRemovePromoCode}
                            className="p-1 text-muted-foreground hover:text-destructive cursor-pointer shrink-0"
                            title="Remove promo code"
                          >
                            <X className="size-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={promoInput}
                            onChange={(e) => {
                              setPromoInput(e.target.value.toUpperCase());
                              if (promoError) setPromoError(null);
                            }}
                            placeholder="Enter promo code (e.g. ATLAS10)"
                            className="flex-1 rounded-lg border border-input bg-background px-3 py-1.5 text-xs font-mono text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                          />
                          <button
                            type="button"
                            disabled={promoLoading}
                            onClick={() => void handleApplyPromoCode()}
                            className="rounded-lg border border-primary/40 bg-primary/10 px-3 py-1.5 text-xs font-bold text-primary hover:bg-primary hover:text-primary-foreground transition-colors cursor-pointer disabled:opacity-50"
                          >
                            {promoLoading ? 'Checking...' : 'Apply'}
                          </button>
                        </div>
                      )}
                      {promoError && (
                        <p className="text-[0.68rem] text-destructive font-medium">{promoError}</p>
                      )}
                    </div>

                    {/* Multi-Day 5% Website Pay-in-Full Discount Toggle */}
                    {isMultiDay ? (
                      <div className="space-y-1.5">
                        <span className="block text-[0.68rem] font-bold uppercase tracking-wider text-muted-foreground">
                          Website Full-Payment Rate
                        </span>
                        <label
                          className={`flex items-start gap-2.5 rounded-lg border px-3 py-2 text-xs transition-colors ${
                            activePromoCode && !appliedPromoInput?.stackableWithFullPayDiscount
                              ? 'border-border/60 bg-muted/40 opacity-60 cursor-not-allowed'
                              : applyFullPayDiscount
                              ? 'border-emerald-500/40 bg-emerald-500/10 cursor-pointer'
                              : 'border-border bg-background hover:bg-muted/30 cursor-pointer'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={applyFullPayDiscount}
                            disabled={Boolean(activePromoCode && !appliedPromoInput?.stackableWithFullPayDiscount)}
                            onChange={(e) => setApplyFullPayDiscount(e.target.checked)}
                            className="rounded border-input text-primary mt-0.5 size-3.5"
                          />
                          <div className="flex-1">
                            <span className="font-bold text-foreground block">
                              Apply Website Pay-in-Full Discount (-5%)
                            </span>
                            <span className="text-[0.66rem] text-muted-foreground">
                              {activePromoCode && !appliedPromoInput?.stackableWithFullPayDiscount
                                ? `Not stackable with promo ${activePromoCode}`
                                : fullPayDiscountCents > 0
                                ? `Saves -${formatExactCurrency(fullPayDiscountCents, tourCurrency)} on the client price`
                                : 'Mirrors the 5% full-payment discount shown on the tour checkout page'}
                            </span>
                          </div>
                        </label>
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        <span className="block text-[0.68rem] font-bold uppercase tracking-wider text-muted-foreground">
                          Day Tour Group Tier Pricing
                        </span>
                        <div className="rounded-lg border border-border bg-background px-3 py-2 text-xs">
                          <span className="font-semibold text-foreground block">
                            {dayTourPricing?.tier.label} · {dayTourPricing?.tier.badge}
                          </span>
                          <span className="text-[0.66rem] text-muted-foreground">
                            {dayTourGroupDiscountCents > 0
                              ? `Group discount (-${dayTourPricing?.discountPercent}%): -${formatExactCurrency(dayTourGroupDiscountCents, tourCurrency)} applied`
                              : '4+ guests automatically unlock 10%–20% group discounts'}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Real-Time Transparent Pricing Breakdown */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl border border-border bg-card p-4 text-xs">
                  <div>
                    <span className="text-muted-foreground block text-[0.7rem] uppercase font-bold">
                      {advisorClientDiscountCents > 0
                        ? 'Client price, with your discount'
                        : 'Client price, full tour price'}
                    </span>
                    <div className="flex items-baseline gap-2 mt-0.5">
                      <span className="font-display text-xl font-bold text-foreground">
                        {formatExactCurrency(grossTotalCents, tourCurrency)}
                      </span>
                      {totalAppliedDiscountsCents > 0 && (
                        <span className="text-xs font-mono text-muted-foreground line-through">
                          {formatExactCurrency(standardGrossBeforeDiscountsCents, tourCurrency)}
                        </span>
                      )}
                    </div>
                    <span className="text-[0.65rem] text-muted-foreground block mt-0.5">
                      {isDayTour && dayTourPricing
                        ? `${guestCount} pax · ${dayTourPricing.tier.label} (${formatExactCurrency(dayTourPricing.effectivePricePerPersonCents, tourCurrency)}/pax, No Rooming)`
                        : `${guestCount} pax @ ${formatExactCurrency(pricePerPersonCents, tourCurrency)}${
                            totalSingleSupplementCents > 0
                              ? ` + ${singlePaxCount} Single (${formatExactCurrency(totalSingleSupplementCents, tourCurrency)})`
                              : ''
                          }`}
                    </span>
                    {totalAppliedDiscountsCents > 0 && (
                      <div className="mt-1 space-y-0.5 text-[0.64rem] font-semibold text-emerald-700 dark:text-emerald-400">
                        {dayTourGroupDiscountCents > 0 && (
                          <div>
                            Group Discount (-{dayTourPricing?.discountPercent}%): -{formatExactCurrency(dayTourGroupDiscountCents, tourCurrency)}
                          </div>
                        )}
                        {promoDiscountCents > 0 && activePromoCode && (
                          <div>
                            Promo ({activePromoCode}): -{formatExactCurrency(promoDiscountCents, tourCurrency)}
                          </div>
                        )}
                        {fullPayDiscountCents > 0 && (
                          <div>
                            Pay-in-Full (-5%): -{formatExactCurrency(fullPayDiscountCents, tourCurrency)}
                          </div>
                        )}
                        {advisorClientDiscountCents > 0 && (
                          <div>
                            Advisor Client Discount (-{advisorClientDiscountPercent}%): -{formatExactCurrency(advisorClientDiscountCents, tourCurrency)}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="border-t sm:border-t-0 sm:border-l border-border sm:pl-4 pt-2 sm:pt-0">
                    <span className="text-primary block text-[0.7rem] uppercase font-bold">
                      Your commission ({commissionPercent}%)
                    </span>
                    <span className="font-display text-xl font-bold text-primary mt-0.5 block">
                      {formatExactCurrency(commissionAmountCents, tourCurrency)}
                    </span>
                    <span className="text-[0.65rem] text-muted-foreground">
                      {advisorClientDiscountPercent > 0
                        ? `Retained by ${currentAdvisor.agencyName} (${advisorClientDiscountPercent}% passed to client)`
                        : `Retained / earned by ${currentAdvisor.agencyName}`}
                    </span>
                  </div>

                  <div className="border-t sm:border-t-0 sm:border-l border-border sm:pl-4 pt-2 sm:pt-0">
                    <span className="text-muted-foreground block text-[0.7rem] uppercase font-bold">
                      Net price you pay us
                    </span>
                    <span className="font-display text-xl font-bold text-foreground mt-0.5 block">
                      {formatExactCurrency(netOperatorPayableCents, tourCurrency)}
                    </span>
                    <span className="text-[0.65rem] text-muted-foreground">
                      {cardPayment.advisors && payByCard ? 'Charged to your card today' : 'By bank transfer, after we confirm the places'}
                    </span>
                  </div>
                </div>

                {/* Agreement Checkbox */}
                <label className="flex items-start gap-2 text-xs text-foreground cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    required
                    checked={commissionAgreed}
                    onChange={(e) => setCommissionAgreed(e.target.checked)}
                    className="rounded border-input text-primary mt-0.5 size-4"
                  />
                  <span>
                    I agree: my client pays <strong>{formatExactCurrency(grossTotalCents, tourCurrency)}</strong>, I keep <strong>{formatExactCurrency(commissionAmountCents, tourCurrency)}</strong> and pay Atlas Global Tours the net price of <strong>{formatExactCurrency(netOperatorPayableCents, tourCurrency)}</strong>.
                  </span>
                </label>
              </div>
            </div>

            {/* Step 3: CLIENT PASSENGER INFORMATION ENTRY */}
            <div className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-6">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div className="flex items-center gap-2">
                  <span className="flex size-6 items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-bold">
                    3
                  </span>
                  <h2 className="font-display text-lg font-bold text-foreground">
                    Client details ({guestCount} {guestCount === 1 ? 'traveler' : 'travelers'})
                  </h2>
                </div>
                <span className="text-xs text-muted-foreground">
                  Only the lead name is needed now. You can add the rest later.
                </span>
              </div>

              {clients.map((client, idx) => (
                <ClientFields
                  key={client.id}
                  client={client}
                  index={idx}
                  onChange={(changed) => setClients((prev) => prev.map((c, i) => (i === idx ? { ...c, ...changed } : c)))}
                >
                  {!isDayTour && (
                    <label className="block min-w-0 text-xs font-semibold text-muted-foreground">
                      Room
                      <select
                        value={client.roomPreference || 'Double'}
                        onChange={(e) => {
                          const roomPreference = e.target.value as ClientPassengerInfo['roomPreference'];
                          setClients((prev) => prev.map((c, i) => (i === idx ? { ...c, roomPreference } : c)));
                        }}
                        className="mt-1 w-full min-w-0 rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
                      >
                        <option value="Double">Double (one bed)</option>
                        <option value="Twin">Twin (two beds)</option>
                        <option value="Single">Single (+{singleSupplementPercent}%)</option>
                      </select>
                    </label>
                  )}
                </ClientFields>
              ))}

              <label className="block text-xs font-semibold text-muted-foreground">
                Requests for this booking
                <textarea
                  rows={2}
                  value={specialRequests}
                  onChange={(e) => setSpecialRequests(e.target.value)}
                  className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </label>
            </div>

            {/* Step 4: AGENCY PAYMENT BY BANK TRANSFER */}
            <div className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-5">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div className="flex items-center gap-2">
                  <span className="flex size-6 items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-bold">
                    4
                  </span>
                  <h2 className="font-display text-lg font-bold text-foreground">
                    {cardPayment.advisors && payByCard ? 'Agency Card Payment' : 'Agency Payment by Bank Transfer'} ({formatExactCurrency(netOperatorPayableCents, tourCurrency)})
                  </h2>
                </div>
              </div>

              {cardPayment.advisors && (
                <div className="grid gap-3 sm:grid-cols-2">
                  {[
                    { card: true, label: 'Pay by card', note: 'Booking confirmed at once' },
                    { card: false, label: 'Bank transfer', note: 'Payment details within 24 hours' },
                  ].map((option) => (
                    <button
                      key={option.label}
                      type="button"
                      aria-pressed={payByCard === option.card}
                      onClick={() => setPayByCard(option.card)}
                      className={`rounded-xl border p-3.5 text-left cursor-pointer transition-all ${
                        payByCard === option.card
                          ? 'border-primary bg-primary/5 ring-1 ring-primary'
                          : 'border-border bg-background hover:bg-muted/50'
                      }`}
                    >
                      <span className="block text-sm font-semibold text-foreground">{option.label}</span>
                      <span className="text-[0.7rem] text-muted-foreground">{option.note}</span>
                    </button>
                  ))}
                </div>
              )}

              {!(cardPayment.advisors && payByCard) && (
                <p className="text-sm text-muted-foreground">
                  No card is needed. We check the places first, then email you the bank transfer details within 24 hours. The booking is confirmed once we have received your payment.
                </p>
              )}

              <div className="rounded-xl border border-border bg-muted/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <span className="text-xs text-muted-foreground block">
                    {cardPayment.advisors && payByCard ? 'Amount to Pay by Card:' : 'Amount to Pay by Bank Transfer:'}
                  </span>
                  <span className="font-display text-2xl font-bold text-foreground">
                    {formatExactCurrency(netOperatorPayableCents, tourCurrency)}
                  </span>
                  <span className="text-[0.7rem] text-primary block mt-0.5 font-medium">
                    Client price {formatExactCurrency(grossTotalCents, tourCurrency)}, less your commission of {formatExactCurrency(commissionAmountCents, tourCurrency)}
                  </span>
                </div>

                {!cardCheckoutOpen && <button
                  type="submit"
                  disabled={sending}
                  className="rounded-xl bg-primary px-8 py-3.5 text-sm font-bold text-primary-foreground hover:bg-primary/90 transition-all cursor-pointer shadow-lg flex items-center justify-center gap-2 self-start sm:self-auto disabled:opacity-50"
                >
                  <CheckCircle className="size-4" />
                  <span>{cardPayment.advisors && payByCard ? 'Continue to Card Payment' : sending ? 'Sending...' : 'Send Booking Request'}</span>
                </button>}
              </div>

              {cardCheckoutOpen && (
                <StripePaymentForm
                  tourId={selectedTour.id}
                  tourSlug={selectedTour.slug}
                  departureId={selectedDeparture?.id}
                  departureDate={selectedDate}
                  guests={guestCount}
                  singleRoomsCount={singlePaxCount}
                  roomSummary={isDayTour ? '' : `${singlePaxCount} single, ${guestCount - singlePaxCount} sharing`}
                  paymentPlan="full_pay"
                  installmentTerms={1}
                  promoCode={activePromoCode}
                  leadName={`${clients[0].firstName} ${clients[0].lastName}`.trim()}
                  leadEmail={currentAdvisor?.email || ''}
                  leadPhone={currentAdvisor?.phone || clients[0].phone || ''}
                  agreeTerms={commissionAgreed}
                  localBreakdown={calculatePaymentPlan({
                    grossTotalCents: netOperatorPayableCents,
                    currency: tourCurrency,
                    isMultiDay: false,
                    paymentPlan: 'full_pay',
                  })}
                  onBeforeRedirect={() => {}}
                  onPaymentSuccess={finishCardBooking}
                  advisor={{ applyFullPayDiscount }}
                />
              )}
            </div>
          </form>
        )}

        {/* ================================================================= */}
        {/* TAB 2: MY ADVISOR BOOKINGS & WHITE-LABEL PRICE-FREE VOUCHERS     */}
        {/* ================================================================= */}
        {activeTab === 'bookings' && (
          <div className="space-y-5">
            <div>
              <h2 className="font-display text-xl font-bold text-foreground">My bookings</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Add passports and other client details here at any time before departure. The voucher shows no prices.
              </p>
            </div>
            {notice && (
              <p role="status" className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-sm font-medium text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
                {notice}
              </p>
            )}

            {advisorBookings.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-card p-12 text-center">
                <FileText className="mx-auto mb-3 size-12 text-muted-foreground/40" />
                <h3 className="font-display text-base font-bold text-foreground">No bookings yet</h3>
                <button
                  type="button"
                  onClick={() => setActiveTab('book')}
                  className="mt-4 cursor-pointer rounded-lg bg-primary px-4 py-2 text-xs font-bold text-primary-foreground hover:bg-primary/90"
                >
                  Book for a client
                </button>
              </div>
            ) : (
              <ul className="grid gap-4">
                {advisorBookings.map((b) => {
                  const state = commissionState(b);
                  const [status, tone] =
                    b.status === 'cancelled'
                      ? ['Cancelled', 'text-red-700 dark:text-red-400']
                      : b.paymentStatus === 'refunded'
                        ? ['Refunded', 'text-muted-foreground']
                        : state === 'earned'
                          ? ['Confirmed and paid', 'text-emerald-700 dark:text-emerald-400']
                          : ['Waiting for the net price', 'text-amber-700 dark:text-amber-400'];
                  const people = b.advisorDetails?.clients || [];
                  const upcoming = b.status !== 'cancelled' && b.departureDate >= getTodayIsoDate();
                  const tour = tours.find((t) => t.slug === b.tourSlug);
                  const isDay = tour?.tour_type === 'day' || tour?.days === 1;
                  const missing = b.guests - people.filter((c) => c.firstName && c.lastName && (isDay || c.passportNumber)).length;
                  return (
                    <li key={b.id} className="space-y-4 rounded-xl border border-border bg-card p-5 shadow-xs">
                      <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
                        <div className="min-w-0 break-words">
                          <p className="font-mono text-xs font-bold text-primary">{b.reference}</p>
                          <h3 className="font-display text-lg font-bold text-foreground">{b.tourTitle}</h3>
                          <p className="text-xs text-muted-foreground">
                            Departs {b.departureDate} · {b.guests} {b.guests === 1 ? 'traveler' : 'travelers'} · booked {b.createdAt.slice(0, 10)}
                          </p>
                        </div>
                        <div className="min-w-0 break-words text-sm">
                          <p className="font-semibold text-foreground">{b.leadName}</p>
                          <p className={`text-xs font-semibold ${tone}`}>{status}</p>
                          {upcoming && missing > 0 && (
                            <p className="text-xs text-amber-700 dark:text-amber-400">
                              {isDay ? 'Name' : 'Name or passport'} missing for {missing} of {b.guests}
                            </p>
                          )}
                        </div>
                        <div className="min-w-0 text-xs tabular-nums text-muted-foreground">
                          <p>Client price {formatExactCurrency(b.totalPriceCents, b.currency)}</p>
                          <p>Net price {formatExactCurrency(b.advisorDetails?.netOperatorAmountCents || 0, b.currency)}</p>
                          <p className="font-semibold text-foreground">
                            Commission {formatExactCurrency(state === 'none' ? 0 : b.advisorDetails?.commissionAmountCents || 0, b.currency)}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {upcoming && (
                          <button
                            type="button"
                            onClick={() => {
                              setNotice('');
                              setEditingClients(b);
                            }}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-background px-3.5 py-2 text-xs font-bold text-foreground hover:bg-muted"
                          >
                            <Pencil className="size-3.5" /> Client details
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setViewingVoucherBooking(b)}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-bold text-primary-foreground hover:bg-primary/90"
                        >
                          <Printer className="size-3.5" /> Voucher without prices
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}

        {activeTab === 'earnings' && <AdvisorEarnings bookings={advisorBookings} />}

        {activeTab === 'terms' && (
          <div className="space-y-5 rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
            <h2 className="font-display text-2xl font-bold text-foreground">How it works</h2>
            <ol className="max-w-2xl list-decimal space-y-3 pl-5 text-sm leading-relaxed text-muted-foreground">
              <li>
                Your commission is <strong className="text-foreground">{currentAdvisor.commissionRate}%</strong> of the full tour price. You can keep less of it to give your client a lower price.
              </li>
              <li>Your prices are our full tour prices. Sale prices on the website are for travelers who book directly.</li>
              <li>Your client pays you. You pay us the net price, which is the full tour price less your {currentAdvisor.commissionRate}%.</li>
              <li>After you send a booking request, we check the places and email you the payment details within 24 hours.</li>
              <li>Your commission counts as earned once we have received the net price. A cancelled booking earns no commission.</li>
              <li>You can add or correct client details until departure. The client voucher never shows a price or your commission.</li>
            </ol>
            <p className="text-sm text-muted-foreground">
              Questions, or changes to rooms, dates or travelers? Write to{' '}
              <a className="font-semibold text-primary hover:underline" href="mailto:info@atlasglobaltours.com">
                info@atlasglobaltours.com
              </a>
              .
            </p>
          </div>
        )}

        {password === 'open' && <ChangePasswordModal onClose={() => setPassword('closed')} onSaved={() => setPassword('saved')} />}

        {editingClients && (
          <EditClientsModal
            booking={editingClients}
            onClose={() => setEditingClients(null)}
            onSaved={() => {
              setNotice(`Client details for ${editingClients.reference} are saved.`);
              setEditingClients(null);
            }}
          />
        )}

        {/* PRICE-FREE CLIENT VOUCHER MODAL */}
        {viewingVoucherBooking && (
          <AdvisorClientVoucher
            booking={viewingVoucherBooking}
            onClose={() => setViewingVoucherBooking(null)}
          />
        )}
      </div>
    </div>
  );
};
