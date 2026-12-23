import React, { useState, useMemo } from 'react';
import { PanelNav, usePanelSections } from '../components/PanelNav';
import { finalizeCardPayment, StripePaymentForm } from '../components/StripePaymentForm';
import { useCardPayment } from '../utils/cardPayment';
import {
  Briefcase,
  User,
  Shield,
  Percent,
  Calendar,
  Users,
  Printer,
  CheckCircle,
  FileText,
  Search,
  Sparkles,
  Phone,
  Mail,
  Building2,
  Lock,
  ArrowRight,
  LogOut,
  ChevronRight,
  Info,
  DollarSign,
  Compass,
  AlertCircle,
  Clock,
  Eye,
  EyeOff,
  Loader2,
  Tag,
  X,
} from 'lucide-react';
import { useAuth, RegisteredAdvisor, ClientPassengerInfo, Booking } from '../context/AuthContext';
import { useTours } from '../context/ToursContext';
import { useCurrency } from '../context/CurrencyContext';
import { useBookingSync } from '../utils/useBookingSync';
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
    currentAdvisor,
    registeredAdvisors,
    advisorLogin,
    advisorLogout,
    signInWithEmailPassword,
    logout,
    bookings,
    createAdvisorBooking,
    cancelBooking,
  } = useAuth();

  const { tours, siteContent, bookDepartureSeats } = useTours();
  const { formatPrice, currency, rates } = useCurrency();

  // Login & Registration state
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loginPendingNotice, setLoginPendingNotice] = useState('');

  // Active Dashboard Tab
  const [activeTab, setActiveTab, steps] = usePanelSections<'book' | 'bookings' | 'terms'>('book');

  // Booking Flow State
  const [selectedTourSlug, setSelectedTourSlug] = useState<string>(tours[0]?.slug || '');
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [guestCount, setGuestCount] = useState<number>(2);
  const [commissionRate, setCommissionRate] = useState<number>(20); // 0 to 20%
  const [commissionAgreed, setCommissionAgreed] = useState<boolean>(true);
  const [specialRequests, setSpecialRequests] = useState<string>('');
  const [applyFullPayDiscount, setApplyFullPayDiscount] = useState<boolean>(false);
  const [promoInput, setPromoInput] = useState<string>('');
  const [appliedPromo, setAppliedPromo] = useState<PublicPromoSummary | null>(null);
  const [promoLoading, setPromoLoading] = useState<boolean>(false);
  const [promoError, setPromoError] = useState<string | null>(null);

  // Clients / Passenger Manifest (Array of length guestCount)
  const [clients, setClients] = useState<ClientPassengerInfo[]>([
    {
      id: 'pax-1',
      firstName: '',
      middleName: '',
      lastName: '',
      gender: 'Female',
      dob: '1985-06-12',
      passportNumber: '',
      passportExpiry: '2031-10-15',
      passportCountry: 'United States',
      phone: '',
      email: '',
      dietaryRequirements: 'None',
      medicalConditions: 'None',
      emergencyContactName: '',
      emergencyContactPhone: '',
      roomPreference: 'Double',
    },
    {
      id: 'pax-2',
      firstName: '',
      middleName: '',
      lastName: '',
      gender: 'Male',
      dob: '1982-03-24',
      passportNumber: '',
      passportExpiry: '2030-05-20',
      passportCountry: 'United States',
      phone: '',
      email: '',
      dietaryRequirements: 'None',
      medicalConditions: 'None',
      emergencyContactName: '',
      emergencyContactPhone: '',
      roomPreference: 'Double',
    },
  ]);

  // Agency contact name
  const [cardholderName, setCardholderName] = useState('');

  // Newly Created Booking for Voucher Modal
  const [createdBooking, setCreatedBooking] = useState<Booking | null>(null);
  const [viewingVoucherBooking, setViewingVoucherBooking] = useState<Booking | null>(null);
  const [bookingSuccessMsg, setBookingSuccessMsg] = useState(false);
  const [bookingError, setBookingError] = useState('');

  // Card payment, once it is set up and advisor payment codes exist
  const cardPayment = useCardPayment();
  const [payByCard, setPayByCard] = useState(true);
  const [advisorCode, setAdvisorCode] = useState('');
  const [cardCheckoutKey, setCardCheckoutKey] = useState<string | null>(null);
  const [createdPaid, setCreatedPaid] = useState(false);

  // Sync clients array when guestCount changes
  const handleGuestCountChange = (newCount: number) => {
    setGuestCount(newCount);
    setClients((prev) => {
      const updated = [...prev];
      if (newCount > prev.length) {
        for (let i = prev.length; i < newCount; i++) {
          updated.push({
            id: `pax-${Date.now()}-${i + 1}`,
            firstName: '',
            middleName: '',
            lastName: '',
            gender: 'Female',
            dob: '1988-01-01',
            passportNumber: '',
            passportExpiry: '2030-01-01',
            passportCountry: currentAdvisor?.country || 'United States',
            phone: '',
            email: '',
            dietaryRequirements: 'None',
            medicalConditions: 'None',
            roomPreference: 'Twin',
          });
        }
      } else if (newCount < prev.length) {
        return updated.slice(0, newCount);
      }
      return updated;
    });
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

  // Net operator amount stays fixed at 20% off the published website retail price (80% of published retail).
  // Adjusting the 0%-20% slider reduces the advisor's retained commission and passes that discount directly to the Gross Retail Price.
  const standardMaxCommissionCents = Math.round(publishedWebsiteRetailCents * 0.2);
  const netOperatorPayableCents = publishedWebsiteRetailCents - standardMaxCommissionCents;

  const commissionPercent = Math.min(20, Math.max(0, commissionRate));
  const advisorClientDiscountPercent = 20 - commissionPercent;
  const advisorClientDiscountCents = Math.round(
    publishedWebsiteRetailCents * (advisorClientDiscountPercent / 100)
  );
  const commissionAmountCents = standardMaxCommissionCents - advisorClientDiscountCents;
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

  useBookingSync(currentAdvisor !== null && activeTab === 'bookings');

  // Filter bookings created by current advisor
  const advisorBookings = useMemo(() => {
    if (!currentAdvisor) return [];
    return bookings.filter(
      (b) =>
        b.isAdvisorBooking &&
        (b.advisorDetails?.advisorEmail.toLowerCase() === currentAdvisor.email.toLowerCase() ||
          b.advisorDetails?.advisorId === currentAdvisor.id)
    );
  }, [bookings, currentAdvisor]);

  // Overall Advisor Statistics (normalized accurately to active display currency)
  const advisorStats = useMemo(() => {
    const toDisplayCents = (amountCents: number, origCurrency?: string) => {
      const orig = (origCurrency || 'USD').toUpperCase() as keyof typeof rates;
      const baseRate = rates[orig] || rates.USD || 1.0;
      const targetRate = rates[currency] || 1.0;
      return Math.round((amountCents / baseRate) * targetRate);
    };

    const totalBookings = advisorBookings.length;
    const grossVolume = advisorBookings.reduce(
      (sum, b) => sum + toDisplayCents(b.totalPriceCents, b.currency),
      0
    );
    const earnedCommission = advisorBookings.reduce(
      (sum, b) => sum + toDisplayCents(b.advisorDetails?.commissionAmountCents || 0, b.currency),
      0
    );
    const paxCount = advisorBookings.reduce((sum, b) => sum + b.guests, 0);

    return { totalBookings, grossVolume, earnedCommission, paxCount };
  }, [advisorBookings, currency, rates]);

  // Handle Login (server-verified email + password; also supports legacy pre-seeded partner roster)
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoginPendingNotice('');

    const trimmedEmail = loginEmail.trim();
    if (!trimmedEmail) {
      setLoginError('Please enter your advisor email address.');
      return;
    }

    if (loginPassword) {
      setLoginLoading(true);
      try {
        const result = await signInWithEmailPassword(trimmedEmail, loginPassword, 'advisor');
        if (result.ok) {
          setLoginPassword('');
          if (result.advisor) {
            setCardholderName(`${result.advisor.name} (${result.advisor.agencyName})`);
          }
          return;
        }
        if (result.approvalStatus === 'pending') {
          setLoginPendingNotice(result.error);
        } else {
          setLoginError(result.error);
        }
        return;
      } finally {
        setLoginLoading(false);
      }
    }

    const advisor = advisorLogin(trimmedEmail);
    if (!advisor) {
      setLoginError(
        'Enter your account password to sign in, or apply below to register your travel agency for Master Admin approval.'
      );
    } else {
      setCardholderName(`${advisor.name} (${advisor.agencyName})`);
    }
  };

  // The card form stays open only while the booking it was opened for is unchanged
  const checkoutKey = JSON.stringify([selectedTour?.id, selectedDate, guestCount, clients, activePromoCode, applyFullPayDiscount, commissionRate, advisorCode, specialRequests]);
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
    // Validate that passenger 1 has a name
    if (!clients[0]?.firstName || !clients[0]?.lastName) {
      return;
    }

    const departureDateStr = selectedDate || getTodayIsoDate();
    if (isPastDepartureDate(departureDateStr)) {
      return;
    }

    // Decrement live tour departure availability by number of passengers
    const seatUpdate = bookDepartureSeats(selectedTour.id, departureDateStr, guestCount);

    const tourCode = resolveTourCode(selectedTour);
    const newBooking = createAdvisorBooking({
      reference: paid?.reference,
      tourCode,
      tourId: selectedTour.id,
      tourSlug: selectedTour.slug,
      tourTitle: selectedTour.title,
      tourImage: selectedTour.hero_image,
      departureDate: departureDateStr,
      guests: guestCount,
      totalPriceCents: grossTotalCents,
      currency: tourCurrency,
      commissionRatePercent: commissionPercent,
      clients,
      paymentMethod: 'credit_card',
      cardLast4: '',
      cardholderName: cardholderName || currentAdvisor?.name || 'Authorized Advisor',
      specialRequests,
      promoCode: activePromoCode || undefined,
      promoDiscountCents: promoDiscountCents > 0 ? promoDiscountCents : undefined,
      fullPayDiscountCents: fullPayDiscountCents > 0 ? fullPayDiscountCents : undefined,
      grossTotalBeforeDiscountCents: standardGrossBeforeDiscountsCents,
      publishedRetailCents: publishedWebsiteRetailCents,
      commissionAmountCents,
      netOperatorAmountCents: netOperatorPayableCents,
    });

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
      totalPriceFormatted: formatPrice(grossTotalCents, tourCurrency),
      discountFormatted:
        fullPayDiscountCents > 0
          ? `-${formatPrice(fullPayDiscountCents, tourCurrency)} (5% Pay-in-Full)`
          : undefined,
      promoCode: activePromoCode || undefined,
      promoDiscountFormatted:
        promoDiscountCents > 0
          ? `-${formatPrice(promoDiscountCents, tourCurrency)}`
          : undefined,
      currency: tourCurrency,
      leadName: `${clients[0].firstName} ${clients[0].lastName}`.trim(),
      leadEmail: clients[0].email || currentAdvisor?.email || 'bookings@atlasglobaltours.com',
      leadPhone: clients[0].phone || currentAdvisor?.phone || '',
      paymentMethod: paid ? 'Card (Stripe)' : 'Bank Transfer (Invoice Requested)',
      stripePaymentIntentId: paid?.paymentIntentId,
      specialRequests,
      isAdvisorBooking: true,
      advisorName: currentAdvisor?.name || cardholderName,
      agencyName: currentAdvisor?.agencyName,
      commissionRatePercent: commissionPercent,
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
  if (!currentAdvisor) {
    return (
      <div className="min-h-screen py-16 lg:py-24 bg-paper/60">
        <div className="container-page max-w-2xl">
          <div className="mb-6">
            <PanelNav onNavigate={onNavigate} />
          </div>
          {/* Header */}
          <div className="text-center space-y-3 mb-10">
            <div className="inline-flex items-center justify-center size-14 rounded-2xl bg-primary/10 text-primary mb-2 shadow-xs border border-primary/20">
              <Briefcase className="size-7" />
            </div>
            <span className="eyebrow text-primary">B2B Trade Portal</span>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-foreground">
              Travel Consultant & Advisor Panel
            </h1>
            <p className="text-sm text-muted-foreground max-w-lg mx-auto leading-relaxed">
              Direct access for authorized travel advisors and retail consultants. Earn up to 20% flexible commission, customize client pricing, and generate white-label price-free traveler vouchers.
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
                    Sign in with your approved agency account credentials, or use one of the demo partner accounts below.
                  </p>
                </div>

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

                {/* Pre-Registered Quick Demo Credentials */}
                <div className="rounded-xl border border-border/80 bg-muted/40 p-3.5 space-y-2">
                  <span className="text-[0.68rem] font-bold uppercase tracking-wider text-muted-foreground block">
                    Quick Sign-In with Demo Partner Accounts:
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {registeredAdvisors.slice(0, 3).map((adv) => (
                      <button
                        key={adv.id}
                        type="button"
                        onClick={() => {
                          setLoginEmail(adv.email);
                          setLoginPassword('');
                          setLoginError('');
                          setLoginPendingNotice('');
                          advisorLogin(adv.email);
                        }}
                        className="rounded-md border border-border bg-background px-2.5 py-1 text-xs font-semibold text-foreground hover:bg-primary/10 hover:border-primary/40 transition-colors cursor-pointer text-left"
                      >
                        <span className="font-bold block">{adv.name}</span>
                        <span className="text-[0.65rem] text-muted-foreground">{adv.agencyName}</span>
                      </button>
                    ))}
                  </div>
                </div>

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

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                advisorLogout();
                logout();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3.5 py-2 text-xs font-semibold text-muted-foreground hover:text-destructive hover:border-destructive/30 transition-colors cursor-pointer"
            >
              <LogOut className="size-3.5" />
              <span>Log out</span>
            </button>
          </div>
        </div>

        {/* 4 Stats Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
            <span className="text-[0.68rem] font-bold uppercase tracking-wider text-muted-foreground block">
              Client Bookings
            </span>
            <span className="text-2xl font-display font-bold text-foreground mt-1 block">
              {advisorStats.totalBookings}
            </span>
            <span className="text-[0.7rem] text-muted-foreground">
              {advisorStats.paxCount} travelers hosted
            </span>
          </div>

          <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
            <span className="text-[0.68rem] font-bold uppercase tracking-wider text-muted-foreground block">
              Gross Client Volume
            </span>
            <span className="text-2xl font-display font-bold text-foreground mt-1 block">
              {formatPrice(advisorStats.grossVolume, currency)}
            </span>
            <span className="text-[0.7rem] text-muted-foreground">Retail booking value</span>
          </div>

          <div className="rounded-xl border border-border bg-card p-4 shadow-xs bg-primary/5 border-primary/20">
            <span className="text-[0.68rem] font-bold uppercase tracking-wider text-primary block">
              Commissions Earned
            </span>
            <span className="text-2xl font-display font-bold text-primary mt-1 block">
              {formatPrice(advisorStats.earnedCommission, currency)}
            </span>
            <span className="text-[0.7rem] text-muted-foreground">Retained by agency</span>
          </div>

          <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
            <span className="text-[0.68rem] font-bold uppercase tracking-wider text-muted-foreground block">
              Standard B2B Tier
            </span>
            <span className="text-2xl font-display font-bold text-foreground mt-1 block">
              20% Max
            </span>
            <span className="text-[0.7rem] text-muted-foreground">0% – 20% adjustable</span>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex flex-wrap border-b border-border gap-x-6 gap-y-3">
          <button
            onClick={() => setActiveTab('book')}
            className={`pb-3 text-sm font-bold transition-all cursor-pointer border-b-2 flex items-center gap-2 ${
              activeTab === 'book'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <Compass className="size-4" />
            <span>Book for Clients & Set Commission</span>
          </button>

          <button
            onClick={() => setActiveTab('bookings')}
            className={`pb-3 text-sm font-bold transition-all cursor-pointer border-b-2 flex items-center gap-2 ${
              activeTab === 'bookings'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <FileText className="size-4" />
            <span>My Bookings & Price-Free Vouchers ({advisorBookings.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('terms')}
            className={`pb-3 text-sm font-bold transition-all cursor-pointer border-b-2 flex items-center gap-2 ${
              activeTab === 'terms'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <Percent className="size-4" />
            <span>Commission Rules & Payout</span>
          </button>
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

              {/* Published Website Rate Sync Strip */}
              <div className="rounded-xl border border-border/80 bg-muted/30 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <span className="font-bold uppercase tracking-wider text-[0.68rem] text-foreground">
                    Published Website Rate:
                  </span>
                  <span className="font-mono font-bold text-primary">
                    {formatPrice(pricePerPersonCents, tourCurrency)} / person
                  </span>
                  {selectedDeparture?.season_label && (
                    <span className="rounded-full bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 px-2 py-0.5 text-[0.65rem] font-semibold">
                      {selectedDeparture.season_label}
                    </span>
                  )}
                </div>
                <span className="text-[0.68rem] text-muted-foreground">
                  Synced directly from live website tour & seasonal departure rates ({tourCurrency})
                </span>
              </div>
            </div>

            {/* Step 2: COMMISSION ADJUSTMENT SLIDER (0% – 20%) */}
            <div className="rounded-2xl border border-primary/30 bg-primary/5 p-6 shadow-sm space-y-5">
              <div className="flex items-center justify-between border-b border-primary/20 pb-3">
                <div className="flex items-center gap-2">
                  <span className="flex size-6 items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-bold">
                    2
                  </span>
                  <h2 className="font-display text-lg font-bold text-foreground">
                    Advisor Commission Rate (0% – 20% Flexible Slider)
                  </h2>
                </div>
                <span className="rounded-full bg-primary text-primary-foreground px-3 py-1 text-sm font-bold">
                  {commissionPercent}% Commission
                </span>
              </div>

              <div className="space-y-4">
                <p className="text-xs text-muted-foreground leading-relaxed">
                  As an authorized travel consultant, your net operator rate is fixed at <strong>20% off</strong> the published website retail price. Adjust your retained commission between 0% and 20% to pass savings directly onto the Gross Retail Price for preferred clients while the Net Operator Amount stays fixed.
                </p>

                {/* Slider Input */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-foreground">
                    <span>0% (Net Only)</span>
                    <span className="text-primary font-mono text-base font-extrabold">{commissionPercent}%</span>
                    <span>20% (Full B2B Partner Rate)</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="20"
                    step="1"
                    value={commissionRate}
                    onChange={(e) => setCommissionRate(Number(e.target.value))}
                    className="w-full h-2.5 bg-border rounded-lg appearance-none cursor-pointer accent-primary"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    {[0, 5, 10, 12, 15, 18, 20].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setCommissionRate(preset)}
                        className={`rounded-md px-2.5 py-1 text-xs font-bold transition-all cursor-pointer ${
                          commissionRate === preset
                            ? 'bg-primary text-primary-foreground'
                            : 'bg-card border border-border text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        {preset}%
                      </button>
                    ))}
                  </div>
                </div>

                {/* Website Discounts & Price Adjustments (Reflected Directly on Gross Retail Price) */}
                <div className="rounded-xl border border-border bg-card/80 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[0.7rem] font-bold uppercase tracking-wider text-foreground flex items-center gap-1.5">
                      <Tag className="size-3.5 text-primary" />
                      Website Discounts & Rate Adjustments
                    </span>
                    <span className="text-[0.68rem] text-muted-foreground">
                      Any applied promo or website discount reduces Gross Retail Price directly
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
                                (-{formatPrice(promoDiscountCents, tourCurrency)})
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
                                ? `Saves -${formatPrice(fullPayDiscountCents, tourCurrency)} on Gross Retail Price`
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
                              ? `Group discount (-${dayTourPricing?.discountPercent}%): -${formatPrice(dayTourGroupDiscountCents, tourCurrency)} applied to Gross Retail Price`
                              : '4+ guests automatically unlock 10%–20% tiered website discounts'}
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
                        ? 'Gross Retail Price (Client Adjusted)'
                        : 'Gross Retail Price (Website Published)'}
                    </span>
                    <div className="flex items-baseline gap-2 mt-0.5">
                      <span className="font-display text-xl font-bold text-foreground">
                        {formatPrice(grossTotalCents, tourCurrency)}
                      </span>
                      {totalAppliedDiscountsCents > 0 && (
                        <span className="text-xs font-mono text-muted-foreground line-through">
                          {formatPrice(standardGrossBeforeDiscountsCents, tourCurrency)}
                        </span>
                      )}
                    </div>
                    <span className="text-[0.65rem] text-muted-foreground block mt-0.5">
                      {isDayTour && dayTourPricing
                        ? `${guestCount} pax · ${dayTourPricing.tier.label} (${formatPrice(dayTourPricing.effectivePricePerPersonCents, tourCurrency)}/pax, No Rooming)`
                        : `${guestCount} pax @ ${formatPrice(pricePerPersonCents, tourCurrency)}${
                            totalSingleSupplementCents > 0
                              ? ` + ${singlePaxCount} Single (${formatPrice(totalSingleSupplementCents, tourCurrency)})`
                              : ''
                          }`}
                    </span>
                    {totalAppliedDiscountsCents > 0 && (
                      <div className="mt-1 space-y-0.5 text-[0.64rem] font-semibold text-emerald-700 dark:text-emerald-400">
                        {dayTourGroupDiscountCents > 0 && (
                          <div>
                            Group Discount (-{dayTourPricing?.discountPercent}%): -{formatPrice(dayTourGroupDiscountCents, tourCurrency)}
                          </div>
                        )}
                        {promoDiscountCents > 0 && activePromoCode && (
                          <div>
                            Promo ({activePromoCode}): -{formatPrice(promoDiscountCents, tourCurrency)}
                          </div>
                        )}
                        {fullPayDiscountCents > 0 && (
                          <div>
                            Pay-in-Full (-5%): -{formatPrice(fullPayDiscountCents, tourCurrency)}
                          </div>
                        )}
                        {advisorClientDiscountCents > 0 && (
                          <div>
                            Advisor Client Discount (-{advisorClientDiscountPercent}%): -{formatPrice(advisorClientDiscountCents, tourCurrency)}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="border-t sm:border-t-0 sm:border-l border-border sm:pl-4 pt-2 sm:pt-0">
                    <span className="text-primary block text-[0.7rem] uppercase font-bold">
                      Your Advisor Commission ({commissionPercent}%)
                    </span>
                    <span className="font-display text-xl font-bold text-primary mt-0.5 block">
                      {formatPrice(commissionAmountCents, tourCurrency)}
                    </span>
                    <span className="text-[0.65rem] text-muted-foreground">
                      {advisorClientDiscountPercent > 0
                        ? `Retained by ${currentAdvisor.agencyName} (${advisorClientDiscountPercent}% passed to client)`
                        : `Retained / earned by ${currentAdvisor.agencyName}`}
                    </span>
                  </div>

                  <div className="border-t sm:border-t-0 sm:border-l border-border sm:pl-4 pt-2 sm:pt-0">
                    <span className="text-muted-foreground block text-[0.7rem] uppercase font-bold">
                      Net Operator Amount to Pay
                    </span>
                    <span className="font-display text-xl font-bold text-foreground mt-0.5 block">
                      {formatPrice(netOperatorPayableCents, tourCurrency)}
                    </span>
                    <span className="text-[0.65rem] text-muted-foreground">
                      Fixed at 20% off published retail · Charged today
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
                    I confirm and agree with the commission rate of <strong>{commissionPercent}%</strong> ({formatPrice(commissionAmountCents, tourCurrency)} retained{advisorClientDiscountCents > 0 ? `, ${advisorClientDiscountPercent}% passed as client discount` : ''}). The fixed operator net remittance of <strong>{formatPrice(netOperatorPayableCents, tourCurrency)}</strong> (20% off published retail) will be charged to the agency payment method below.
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
                    Client & Traveler Manifest ({guestCount} Passenger{guestCount !== 1 ? 's' : ''})
                  </h2>
                </div>
                <span className="text-xs text-muted-foreground">
                  Required for permits, room allocations & flight vouchers
                </span>
              </div>

              {clients.map((client, idx) => (
                <div
                  key={client.id || idx}
                  className="rounded-xl border border-border/80 bg-muted/20 p-5 space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display font-bold text-sm text-foreground flex items-center gap-2">
                      <User className="size-4 text-primary" />
                      Passenger {idx + 1} {idx === 0 ? '(Lead Client)' : ''}
                    </span>
                    <span className="text-[0.65rem] uppercase font-bold text-muted-foreground">
                      Passenger #{idx + 1}
                    </span>
                  </div>

                  {/* Names */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[0.7rem] uppercase font-bold text-muted-foreground mb-1">
                        First Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={client.firstName}
                        onChange={(e) => {
                          const val = e.target.value;
                          setClients((prev) =>
                            prev.map((c, i) => (i === idx ? { ...c, firstName: val } : c))
                          );
                        }}
                        placeholder="e.g. Alistair"
                        className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                      />
                    </div>

                    <div>
                      <label className="block text-[0.7rem] uppercase font-bold text-muted-foreground mb-1">
                        Middle Name
                      </label>
                      <input
                        type="text"
                        value={client.middleName || ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          setClients((prev) =>
                            prev.map((c, i) => (i === idx ? { ...c, middleName: val } : c))
                          );
                        }}
                        placeholder="e.g. James"
                        className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                      />
                    </div>

                    <div>
                      <label className="block text-[0.7rem] uppercase font-bold text-muted-foreground mb-1">
                        Last Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={client.lastName}
                        onChange={(e) => {
                          const val = e.target.value;
                          setClients((prev) =>
                            prev.map((c, i) => (i === idx ? { ...c, lastName: val } : c))
                          );
                        }}
                        placeholder="e.g. Harrington"
                        className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                      />
                    </div>
                  </div>

                  {/* DOB, Gender & Contact */}
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[0.7rem] uppercase font-bold text-muted-foreground mb-1">
                        Date of Birth (DOB) *
                      </label>
                      <input
                        type="date"
                        required
                        value={client.dob}
                        onChange={(e) => {
                          const val = e.target.value;
                          setClients((prev) =>
                            prev.map((c, i) => (i === idx ? { ...c, dob: val } : c))
                          );
                        }}
                        className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-xs text-foreground"
                      />
                    </div>

                    <div>
                      <label className="block text-[0.7rem] uppercase font-bold text-muted-foreground mb-1">
                        Gender *
                      </label>
                      <select
                        value={client.gender}
                        onChange={(e) => {
                          const val = e.target.value as any;
                          setClients((prev) =>
                            prev.map((c, i) => (i === idx ? { ...c, gender: val } : c))
                          );
                        }}
                        className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-xs text-foreground"
                      >
                        <option value="Female">Female</option>
                        <option value="Male">Male</option>
                        <option value="Other">Non-binary / Other</option>
                        <option value="Prefer not to say">Prefer not to say</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[0.7rem] uppercase font-bold text-muted-foreground mb-1">
                        Client Phone Number
                      </label>
                      <input
                        type="tel"
                        value={client.phone || ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          setClients((prev) =>
                            prev.map((c, i) => (i === idx ? { ...c, phone: val } : c))
                          );
                        }}
                        placeholder="+1 555-0199"
                        className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-xs text-foreground"
                      />
                    </div>

                    <div>
                      <label className="block text-[0.7rem] uppercase font-bold text-muted-foreground mb-1">
                        Client Email Address
                      </label>
                      <input
                        type="email"
                        value={client.email || ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          setClients((prev) =>
                            prev.map((c, i) => (i === idx ? { ...c, email: val } : c))
                          );
                        }}
                        placeholder="client@email.com"
                        className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-xs text-foreground"
                      />
                    </div>
                  </div>

                  {/* Passport Details */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[0.7rem] uppercase font-bold text-muted-foreground mb-1">
                        Passport Number *
                      </label>
                      <input
                        type="text"
                        required
                        value={client.passportNumber}
                        onChange={(e) => {
                          const val = e.target.value;
                          setClients((prev) =>
                            prev.map((c, i) => (i === idx ? { ...c, passportNumber: val } : c))
                          );
                        }}
                        placeholder="e.g. US94820194"
                        className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-xs font-mono font-bold text-foreground"
                      />
                    </div>

                    <div>
                      <label className="block text-[0.7rem] uppercase font-bold text-muted-foreground mb-1">
                        Passport Expiry Date *
                      </label>
                      <input
                        type="date"
                        required
                        value={client.passportExpiry}
                        onChange={(e) => {
                          const val = e.target.value;
                          setClients((prev) =>
                            prev.map((c, i) => (i === idx ? { ...c, passportExpiry: val } : c))
                          );
                        }}
                        className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-xs font-mono text-foreground"
                      />
                    </div>

                    <div>
                      <label className="block text-[0.7rem] uppercase font-bold text-muted-foreground mb-1">
                        Issuing Country / Nationality
                      </label>
                      <input
                        type="text"
                        value={client.passportCountry}
                        onChange={(e) => {
                          const val = e.target.value;
                          setClients((prev) =>
                            prev.map((c, i) => (i === idx ? { ...c, passportCountry: val } : c))
                          );
                        }}
                        placeholder="e.g. United States"
                        className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-xs text-foreground"
                      />
                    </div>
                  </div>

                  {/* Food & Dietary Requirements + Medical Requirements */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[0.7rem] uppercase font-bold text-muted-foreground mb-1">
                        Food & Dietary Requirements *
                      </label>
                      <input
                        type="text"
                        value={client.dietaryRequirements}
                        onChange={(e) => {
                          const val = e.target.value;
                          setClients((prev) =>
                            prev.map((c, i) => (i === idx ? { ...c, dietaryRequirements: val } : c))
                          );
                        }}
                        placeholder="e.g. Strict Vegetarian, Gluten-Free, Halal, Nut Allergy"
                        className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-xs text-foreground"
                      />
                    </div>

                    <div>
                      <label className="block text-[0.7rem] uppercase font-bold text-muted-foreground mb-1">
                        Medical & Health Notes *
                      </label>
                      <input
                        type="text"
                        value={client.medicalConditions}
                        onChange={(e) => {
                          const val = e.target.value;
                          setClients((prev) =>
                            prev.map((c, i) => (i === idx ? { ...c, medicalConditions: val } : c))
                          );
                        }}
                        placeholder="e.g. Mild asthma (inhaler), knee mobility, none"
                        className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-xs text-foreground"
                      />
                    </div>

                    <div>
                      <label className="block text-[0.7rem] uppercase font-bold text-muted-foreground mb-1">
                        {isDayTour ? 'Excursion Type' : 'Bedding / Room Preference'}
                      </label>
                      {isDayTour ? (
                        <div className="p-2 rounded border border-emerald-500/20 bg-emerald-500/10 text-xs text-emerald-800 dark:text-emerald-300 font-medium">
                          Day Excursion · No rooming required
                        </div>
                      ) : (
                        <select
                          value={client.roomPreference || 'Double'}
                          onChange={(e) => {
                            const val = e.target.value as any;
                            setClients((prev) =>
                              prev.map((c, i) => (i === idx ? { ...c, roomPreference: val } : c))
                            );
                          }}
                          className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-xs text-foreground"
                        >
                          <option value="Double">Double Room (Couples - 1 Bed)</option>
                          <option value="Twin">Twin Share (Friends / Companions - 2 Beds)</option>
                          <option value="Single">Single Room (Solo - +{singleSupplementPercent}% Supplement)</option>
                        </select>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Step 4: AGENCY PAYMENT BY BANK TRANSFER */}
            <div className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-5">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div className="flex items-center gap-2">
                  <span className="flex size-6 items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-bold">
                    4
                  </span>
                  <h2 className="font-display text-lg font-bold text-foreground">
                    {cardPayment.advisors && payByCard ? 'Agency Card Payment' : 'Agency Payment by Bank Transfer'} (Net Remittance: {formatPrice(netOperatorPayableCents, tourCurrency)})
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

              {cardPayment.advisors && payByCard ? (
                <div>
                  <label htmlFor="advisor-payment-code" className="block text-xs font-bold text-foreground mb-1">
                    Advisor payment code *
                  </label>
                  <input
                    id="advisor-payment-code"
                    type="password"
                    autoComplete="off"
                    required
                    value={advisorCode}
                    onChange={(e) => setAdvisorCode(e.target.value.trim())}
                    className="w-full max-w-sm rounded-lg border border-input bg-background px-3.5 py-2 text-sm text-foreground"
                  />
                  <p className="mt-1 text-xs text-muted-foreground">
                    Our team gives this code to approved advisors. It lets you pay the net price by card.
                  </p>
                </div>
              ) : (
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
                    {formatPrice(netOperatorPayableCents, tourCurrency)}
                  </span>
                  <span className="text-[0.7rem] text-primary block mt-0.5 font-medium">
                    (Gross {formatPrice(grossTotalCents, tourCurrency)} minus {commissionPercent}% Retained Commission: {formatPrice(commissionAmountCents, tourCurrency)} · Fixed Net 20% off published retail)
                  </span>
                </div>

                {!cardCheckoutOpen && <button
                  type="submit"
                  className="rounded-xl bg-primary px-8 py-3.5 text-sm font-bold text-primary-foreground hover:bg-primary/90 transition-all cursor-pointer shadow-lg flex items-center justify-center gap-2 self-start sm:self-auto"
                >
                  <CheckCircle className="size-4" />
                  <span>{cardPayment.advisors && payByCard ? 'Continue to Card Payment' : 'Send Booking Request'}</span>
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
                  advisor={{ code: advisorCode, applyFullPayDiscount }}
                />
              )}
            </div>
          </form>
        )}

        {/* ================================================================= */}
        {/* TAB 2: MY ADVISOR BOOKINGS & WHITE-LABEL PRICE-FREE VOUCHERS     */}
        {/* ================================================================= */}
        {activeTab === 'bookings' && (
          <div className="space-y-6">
            <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
              <h2 className="font-display text-xl font-bold text-foreground">
                Agency Client Manifest & Price-Free Vouchers
              </h2>
              <p className="text-xs text-muted-foreground mt-1">
                All trips booked through your travel advisor account. Generate, view, and print white-label expedition vouchers without prices on them for your clients.
              </p>
            </div>

            {advisorBookings.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border p-12 text-center bg-card">
                <FileText className="size-12 text-muted-foreground/40 mx-auto mb-3" />
                <h3 className="font-display text-base font-bold text-foreground">No bookings recorded yet</h3>
                <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
                  Create your first client booking above to take advantage of up to 20% commission and download official traveler vouchers.
                </p>
                <button
                  onClick={() => setActiveTab('book')}
                  className="mt-4 rounded-lg bg-primary px-4 py-2 text-xs font-bold text-primary-foreground hover:bg-primary/90 transition-colors cursor-pointer"
                >
                  Create New Client Booking
                </button>
              </div>
            ) : (
              <div className="grid gap-4">
                {advisorBookings.map((b) => (
                  <div
                    key={b.id}
                    className="rounded-xl border border-border bg-card p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-5 hover:border-primary/40 transition-colors"
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-mono font-bold text-primary text-sm">
                          {b.reference}
                        </span>
                        <span className="font-mono text-[0.68rem] font-bold text-foreground bg-muted px-2 py-0.5 rounded border border-border">
                          {b.tourCode || resolveTourCode(b)}
                        </span>
                        <span className="rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 px-2 py-0.5 text-[0.65rem] font-bold uppercase tracking-wider">
                          Confirmed & Paid
                        </span>
                        <span className="text-[0.7rem] text-muted-foreground">
                          {new Date(b.createdAt).toLocaleDateString()}
                        </span>
                      </div>

                      <h3 className="font-display text-lg font-bold text-foreground">
                        {b.tourTitle}
                      </h3>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs text-muted-foreground">
                        <div>
                          <span className="block text-[0.68rem] uppercase font-bold text-muted-foreground/80">Lead Client</span>
                          <span className="font-semibold text-foreground">{b.leadName}</span>
                        </div>
                        <div>
                          <span className="block text-[0.68rem] uppercase font-bold text-muted-foreground/80">Departure</span>
                          <span className="font-semibold font-mono text-foreground">{b.departureDate}</span>
                        </div>
                        <div>
                          <span className="block text-[0.68rem] uppercase font-bold text-muted-foreground/80">Commission Retained</span>
                          <span className="font-semibold text-primary font-mono">
                            {b.advisorDetails?.commissionRatePercent ?? 20}% ({formatPrice(b.advisorDetails?.commissionAmountCents || 0, b.currency || 'USD')})
                          </span>
                        </div>
                        <div>
                          <span className="block text-[0.68rem] uppercase font-bold text-muted-foreground/80">Finance Status</span>
                          <span className={b.advisorDetails?.financeNotified ? 'text-emerald-600 font-bold' : 'text-amber-600 font-medium'}>
                            {b.advisorDetails?.financeNotified ? '✓ Finance Audited' : 'Pending Operations Audit'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0 pt-3 md:pt-0 border-t md:border-t-0 border-border">
                      <button
                        onClick={() => setViewingVoucherBooking(b)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-bold text-primary-foreground hover:bg-primary/90 transition-colors cursor-pointer shadow-xs"
                      >
                        <Printer className="size-3.5" />
                        <span>View Client Voucher (No Prices)</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ================================================================= */}
        {/* TAB 3: COMMISSION POLICIES & B2B RULES                            */}
        {/* ================================================================= */}
        {activeTab === 'terms' && (
          <div className="rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-sm space-y-6">
            <div>
              <span className="eyebrow text-primary">Official Terms of Representation</span>
              <h2 className="font-display text-2xl font-bold text-foreground mt-1">
                Travel Consultant Commission Structure
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs text-muted-foreground leading-relaxed">
              <div className="rounded-xl border border-border p-4 bg-muted/20 space-y-2">
                <strong className="text-foreground text-sm block">1. Commission Scale (0% – 20%)</strong>
                <p>
                  Travel consultants are entitled to up to 20% standard trade commission across all multi-day and day tour journeys.
                </p>
                <p>
                  You hold full discretion to dial down commission (e.g. 10%, 5%, or 0% net) when creating quotes for VIP travelers or corporate incentives.
                </p>
              </div>

              <div className="rounded-xl border border-border p-4 bg-muted/20 space-y-2">
                <strong className="text-foreground text-sm block">2. White-Label Price-Free Vouchers</strong>
                <p>
                  Client vouchers generated through this portal strictly omit wholesale costs, net amounts, and advisor commissions.
                </p>
                <p>
                  You can print or download the PDF voucher directly to hand over to clients with your own agency retail markup.
                </p>
              </div>

              <div className="rounded-xl border border-border p-4 bg-muted/20 space-y-2">
                <strong className="text-foreground text-sm block">3. Finance Auditing & Direct Remittance</strong>
                <p>
                  When you settle net operator amounts by bank transfer, the Operations and Admin desks automatically audit the dispatch notice.
                </p>
                <p>
                  The finance department is formally notified with transaction receipts and client manifest verification.
                </p>
              </div>
            </div>
          </div>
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
