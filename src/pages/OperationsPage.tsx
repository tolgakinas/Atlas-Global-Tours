import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { PanelNav, usePanelSections } from '../components/PanelNav';
import {
  Calendar,
  Users,
  Compass,
  MessageSquare,
  Search,
  Plus,
  CheckCircle2,
  Printer,
  Shield,
  X,
  ArrowRight,
  Bell,
  Send,
  LayoutDashboard,
  Lock,
  Menu,
  ExternalLink,
  ShieldAlert,
  Download,
} from 'lucide-react';
import { useAuth, Booking, Departure } from '../context/AuthContext';
import { useTours } from '../context/ToursContext';
import { useCurrency } from '../context/CurrencyContext';
import { AdvisorClientVoucher } from '../components/AdvisorClientVoucher';
import { BookingPaymentsModal } from '../components/BookingPaymentsModal';
import { TripDetailsModal } from '../components/TripDetailsModal';
import { BookingsList, type BookingAction } from '../components/ops/BookingsList';
import { DeparturesList } from '../components/ops/DeparturesList';
import { MessageModal } from '../components/ops/MessageModal';
import { openAnswer, TODO_TEMPLATE } from '../utils/emailTemplates';
import { DEPARTURE_STATUS, DepartureModal } from '../components/ops/DepartureModal';
import { GuidesPanel } from '../components/ops/GuidesPanel';
import { InquiriesPanel } from '../components/ops/InquiriesPanel';
import { TodoPanel } from '../components/ops/TodoPanel';
import { buildDepartures, buildTodo, localToday, type TodoItem } from '../utils/opsDesk';
import { useBookingSync } from '../utils/useBookingSync';
import { calculateDayTourPricing } from '../utils/dayTourPricing';
import { resolveTourCode } from '../utils/bookingReference';
import {
  OperationsCockpitGate,
  type VerifiedOpsSession,
} from '../components/OperationsCockpitGate';
import {
  clearAdminSessionToken,
  clearOpsSessionToken,
  clearUserSessionToken,
} from '../utils/adminSession';
import {
  printDepartureManifest,
  downloadDepartureManifest,
  printBookingManifest,
  downloadBookingManifest,
} from '../utils/manifestPrint';

interface OperationsPageProps {
  onNavigate: (path: string) => void;
  onSelectTour: (slug: string) => void;
}

type OpsSectionId = 'overview' | 'departures' | 'bookings' | 'inquiries' | 'guides';

const SECTION_TITLES: Record<OpsSectionId, string> = {
  overview: 'Operations Overview',
  departures: 'Departures Schedule',
  bookings: 'Bookings & Manifests',
  inquiries: 'Enquiries',
  guides: 'Guides',
};

const IDLE_LOCK_MS = 30 * 60 * 1000; // 30 minutes inactivity lock

export const OperationsPage: React.FC<OperationsPageProps> = ({ onNavigate, onSelectTour }) => {
  const {
    desk,
    removeDeskItem,
    trips,
    refreshBookings,
    bookings,
    updateBooking,
    addBooking,
    notifyFinanceForBooking,
    refreshFromDatabase,
    logout,
  } = useAuth();
  const { tours } = useTours();
  const { formatPrice } = useCurrency();

  // Separate High-Security Operations Desk Session State
  const [opsSession, setOpsSession] = useState<VerifiedOpsSession | null>(null);
  const [lockedNotice, setLockedNotice] = useState<string | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [activeTab, setActiveTab, steps] = usePanelSections<OpsSectionId>('overview');

  // Search & Filters
  const [depSearch, setDepSearch] = useState('');
  const [depStatusFilter, setDepStatusFilter] = useState('All');
  const [depPeriod, setDepPeriod] = useState<'upcoming' | 'past'>('upcoming');
  const [depError, setDepError] = useState('');
  const [bookingSearch, setBookingSearch] = useState('');
  const [bookingStatusFilter, setBookingStatusFilter] = useState('All');
  const [bookingChannelFilter, setBookingChannelFilter] = useState<'All' | 'advisor' | 'direct'>('All');
  const [inquirySearch, setInquirySearch] = useState('');


  // Modals
  const [selectedManifestDep, setSelectedManifestDep] = useState<Departure | null>(null);
  /** The departure being edited, or 'new' for one being added. */
  const [departureForm, setDepartureForm] = useState<Departure | 'new' | null>(null);
  const [showAddBookingModal, setShowAddBookingModal] = useState(false);
  const [editingBooking, setEditingBooking] = useState<Booking | null>(null);
  const [editBkDietary, setEditBkDietary] = useState('');
  const [editBkSpecial, setEditBkSpecial] = useState('');
  const [financeModalBooking, setFinanceModalBooking] = useState<Booking | null>(null);
  const [financeNotes, setFinanceNotes] = useState('');
  const [manifestModalBooking, setManifestModalBooking] = useState<Booking | null>(null);
  const [voucherModalBooking, setVoucherModalBooking] = useState<Booking | null>(null);
  const [emailTo, setEmailTo] = useState<{ booking: Booking; templateId?: string } | null>(null);
  const [paymentsBooking, setPaymentsBooking] = useState<Booking | null>(null);
  const [tripModal, setTripModal] = useState<{
    tourSlug: string;
    tourTitle: string;
    departureDate: string;
    suggestedGuide?: string | null;
  } | null>(null);
  const [manifestFeedback, setManifestFeedback] = useState<string | null>(null);
  const [printingManifest, setPrintingManifest] = useState(false);

  // Form states for Add Manual Booking
  const [newBkTourSlug, setNewBkTourSlug] = useState(tours[0]?.slug || '');
  const [newBkDate, setNewBkDate] = useState('');
  const [newBkGuests, setNewBkGuests] = useState(2);
  const [newBkName, setNewBkName] = useState('');
  const [newBkEmail, setNewBkEmail] = useState('');
  const [newBkPhone, setNewBkPhone] = useState('');
  const [newBkDietary, setNewBkDietary] = useState('');
  const [newBkSpecial, setNewBkSpecial] = useState('');

  const departures = useMemo(
    () => buildDepartures(desk.departures, bookings, trips, tours),
    [desk.departures, bookings, trips, tours]
  );
  const seesMoney = opsSession?.permissions.canModifyPayments;
  const todo = useMemo(
    () =>
      buildTodo(bookings, departures, desk.inquiries, trips, (cents, currency) =>
        seesMoney ? formatPrice(cents, currency) : ''
      ),
    [bookings, departures, desk.inquiries, trips, formatPrice, seesMoney]
  );

  useBookingSync(opsSession !== null);

  const handleOpsAuthorized = useCallback(
    (session: VerifiedOpsSession) => {
      setLockedNotice(null);
      setOpsSession(session);
      void refreshFromDatabase();
    },
    [refreshFromDatabase]
  );

  const handleLockOpsDesk = useCallback(
    async (reason?: string) => {
      const currentMethod = opsSession?.method;
      const currentRole = opsSession?.role;
      await clearOpsSessionToken();
      await clearUserSessionToken();
      if (currentRole === 'admin' && currentMethod === 'passcode') {
        await clearAdminSessionToken();
      }
      if (currentMethod === 'google') {
        await logout();
      }
      setOpsSession(null);
      setMobileNavOpen(false);
      setLockedNotice(reason || 'Operations Desk locked. Sign in again to resume.');
    },
    [opsSession?.method, opsSession?.role, logout]
  );

  // Auto-lock Operations Desk after 30 minutes of inactivity
  useEffect(() => {
    if (!opsSession) return;
    let timerId = window.setTimeout(() => {
      void handleLockOpsDesk('Session automatically locked after 30 minutes of inactivity.');
    }, IDLE_LOCK_MS);

    const resetIdleTimer = () => {
      window.clearTimeout(timerId);
      timerId = window.setTimeout(() => {
        void handleLockOpsDesk('Session automatically locked after 30 minutes of inactivity.');
      }, IDLE_LOCK_MS);
    };

    const events: Array<keyof WindowEventMap> = ['pointerdown', 'keydown', 'scroll'];
    events.forEach((evt) => window.addEventListener(evt, resetIdleTimer, { passive: true }));
    return () => {
      window.clearTimeout(timerId);
      events.forEach((evt) => window.removeEventListener(evt, resetIdleTimer));
    };
  }, [opsSession, handleLockOpsDesk]);

  // Filtered Departures
  const filteredDepartures = useMemo(() => {
    const q = depSearch.trim().toLowerCase();
    const today = localToday();
    const found = departures.filter(
      (d) =>
        (d.endDate < today) === (depPeriod === 'past') &&
        (depStatusFilter === 'All' || d.status === depStatusFilter) &&
        [d.tourTitle, d.tourCode, d.startDate, d.assignedGuide].some((v) => v?.toLowerCase().includes(q))
    );
    return depPeriod === 'past' ? found.reverse() : found;
  }, [departures, depSearch, depStatusFilter, depPeriod]);

  /** The trip is over: a done job. */
  const isFinished = useCallback(
    (b: Booking) => {
      const departure = departures.find((d) => d.tourSlug === b.tourSlug && d.startDate === b.departureDate);
      return b.status !== 'cancelled' && (departure?.endDate || b.departureDate) < localToday();
    },
    [departures]
  );

  // Filtered Bookings
  const filteredBookings = useMemo(() => {
    const q = bookingSearch.toLowerCase();
    return bookings.filter((b) => {
      const code = (b.tourCode || resolveTourCode(b)).toLowerCase();
      const matchSearch =
        b.reference.toLowerCase().includes(q) ||
        code.includes(q) ||
        b.leadName.toLowerCase().includes(q) ||
        b.leadEmail.toLowerCase().includes(q) ||
        b.tourTitle.toLowerCase().includes(q) ||
        (b.advisorDetails?.agencyName && b.advisorDetails.agencyName.toLowerCase().includes(q)) ||
        (b.advisorDetails?.advisorName && b.advisorDetails.advisorName.toLowerCase().includes(q));
      const finished = isFinished(b);
      const matchStatus =
        bookingStatusFilter === 'All' ||
        (bookingStatusFilter === 'finished' ? finished : b.status === bookingStatusFilter && !finished);
      const matchChannel =
        bookingChannelFilter === 'All' ||
        (bookingChannelFilter === 'advisor' && b.isAdvisorBooking) ||
        (bookingChannelFilter === 'direct' && !b.isAdvisorBooking);
      return matchSearch && matchStatus && matchChannel;
    });
  }, [bookings, isFinished, bookingSearch, bookingStatusFilter, bookingChannelFilter]);

  const upcomingDepartures = departures.filter((d) => d.endDate >= localToday() && d.status !== 'cancelled');
  const totalBookedTravelers = upcomingDepartures.reduce((sum, d) => sum + d.bookedSeats, 0);
  const confirmedBookingsCount = bookings.filter((b) => b.status === 'confirmed').length;
  const openInquiriesCount = desk.inquiries.filter((i) => (i.status !== 'booked' && i.status !== 'archived') || openAnswer({ inquiry: i })).length;
  const newInquiriesCount = desk.inquiries.filter((i) => i.status === 'new' || openAnswer({ inquiry: i })).length;

  // Travelers booked on selected manifest departure
  const manifestTravelers = useMemo(() => {
    if (!selectedManifestDep) return [];
    return bookings.filter(
      (b) =>
        b.tourSlug === selectedManifestDep.tourSlug &&
        b.departureDate === selectedManifestDep.startDate &&
        b.status === 'confirmed'
    );
  }, [selectedManifestDep, bookings]);

  // Separate High-Security Gate: never render workspace until server-verified
  if (!opsSession) {
    return (
      <OperationsCockpitGate
        onAuthorized={handleOpsAuthorized}
        onNavigate={onNavigate}
        lockedNotice={lockedNotice}
      />
    );
  }

  const perms = opsSession.permissions;
  const isAdminSupervisor = opsSession.role === 'admin';

  const openTrip = (dep: Departure) =>
    setTripModal({ tourSlug: dep.tourSlug, tourTitle: dep.tourTitle, departureDate: dep.startDate });

  const openTodo = (item: TodoItem) => {
    if (item.inquiry) {
      setInquirySearch(item.inquiry.email || item.inquiry.name);
      selectSection('inquiries');
    } else if (item.departure) {
      if (item.id.startsWith('trip-')) openTrip(item.departure);
      else setDepartureForm(item.departure);
    } else if (item.booking) {
      if (item.kind === 'inquiry') {
        setEmailTo({ booking: item.booking });
      } else if (item.kind === 'payment' && perms.canModifyPayments) {
        setPaymentsBooking(item.booking);
      } else {
        setBookingSearch(item.booking.reference);
        setBookingStatusFilter('All');
        setBookingChannelFilter('All');
        selectSection('bookings');
      }
    }
  };

  const handleCreateManualBooking = (e: React.FormEvent) => {
    e.preventDefault();
    const tour = tours.find((t) => t.slug === newBkTourSlug) || tours[0];
    const isDayTour = tour.tour_type === 'day' || tour.days === 1;
    const priceCents = isDayTour
      ? calculateDayTourPricing(tour.price_cents, newBkGuests).totalCents
      : tour.price_cents * newBkGuests;

    addBooking({
      tourCode: resolveTourCode(tour),
      tourId: tour.id,
      tourSlug: tour.slug,
      tourTitle: tour.title,
      tourImage: tour.hero_image,
      departureDate: newBkDate,
      guests: newBkGuests,
      totalPriceCents: priceCents,
      currency: tour.currency,
      leadName: newBkName,
      leadEmail: newBkEmail,
      leadPhone: newBkPhone,
      paymentStatus: 'pending',
      dietaryNotes: newBkDietary,
      specialRequests: isDayTour
        ? newBkSpecial
          ? `[Day Excursion · No Lodging] ${newBkSpecial}`
          : '[Day Excursion · No Lodging]'
        : newBkSpecial,
    });

    setShowAddBookingModal(false);
    setNewBkName('');
    setNewBkEmail('');
    setNewBkPhone('');
    setNewBkDietary('');
    setNewBkSpecial('');
  };

  const openEditBookingModal = (b: Booking) => {
    setEditingBooking(b);
    setEditBkDietary(b.dietaryNotes || '');
    setEditBkSpecial(b.specialRequests || '');
  };

  const handleSaveBookingNotes = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBooking) return;
    updateBooking(editingBooking.reference, {
      dietaryNotes: editBkDietary.trim(),
      specialRequests: editBkSpecial.trim(),
    });
    setEditingBooking(null);
  };

  const handleBookingAction = (action: BookingAction, b: Booking) => {
    if (action === 'manifest') {
      setManifestFeedback(null);
      setManifestModalBooking(b);
    } else if (action === 'trip') {
      setTripModal({
        tourSlug: b.tourSlug,
        tourTitle: b.tourTitle,
        departureDate: b.departureDate,
        suggestedGuide: b.assignedGuide,
      });
    } else if (action === 'voucher') {
      setVoucherModalBooking(b);
    } else if (action === 'email') {
      setEmailTo({ booking: b });
    } else if (action === 'payments') {
      setPaymentsBooking(b);
    } else if (action === 'notes') {
      openEditBookingModal(b);
    } else if (action === 'finance') {
      setFinanceModalBooking(b);
      setFinanceNotes('');
    } else if (b.status !== 'confirmed') {
      updateBooking(b.reference, { status: 'confirmed' });
    } else if (window.confirm(`Cancel booking ${b.reference} for ${b.leadName}?`)) {
      updateBooking(b.reference, { status: 'cancelled' });
    }
  };

  const selectSection = (id: OpsSectionId) => {
    setActiveTab(id);
    setMobileNavOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navGroups: Array<{
    label: string;
    items: Array<{
      id: OpsSectionId;
      label: string;
      icon: React.ReactNode;
      count?: number;
    }>;
  }> = [
    {
      label: 'Dispatch',
      items: [
        { id: 'overview', label: 'Operations Overview', icon: <LayoutDashboard className="size-4" /> },
      ],
    },
    {
      label: 'Field Operations',
      items: [
        { id: 'departures', label: 'Departures Schedule', icon: <Calendar className="size-4" />, count: upcomingDepartures.length },
        { id: 'bookings', label: 'Bookings & Manifests', icon: <Users className="size-4" />, count: bookings.length },
        { id: 'inquiries', label: 'Enquiries', icon: <MessageSquare className="size-4" />, count: openInquiriesCount },
        { id: 'guides', label: 'Guides', icon: <Compass className="size-4" />, count: desk.guides.length },
      ],
    },
  ];

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col justify-between bg-slate-950 text-slate-200">
      <div>
        {/* Operations Desk Brand Header */}
        <div className="flex h-16 items-center justify-between px-5 border-b border-slate-800/80">
          <button
            type="button"
            onClick={() => selectSection('overview')}
            className="flex items-center gap-2.5 text-left cursor-pointer"
          >
            <img
              src="/atlas-logo.png"
              alt="Atlas Global Tours"
              className="h-6 w-auto object-contain brightness-0 invert"
            />
            <span className="text-xs font-semibold tracking-wider text-slate-300 whitespace-nowrap">
              Operations Desk
            </span>
          </button>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="lg:hidden rounded-md p-1 text-slate-400 hover:text-white cursor-pointer"
            aria-label="Close navigation"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Grouped Navigation */}
        <nav className="p-4 space-y-6 overflow-y-auto">
          {navGroups.map((group) => (
            <div key={group.label}>
              <p className="px-3 mb-2 text-[0.68rem] font-semibold tracking-wider text-slate-500 uppercase">
                {group.label}
              </p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => selectSection(item.id)}
                      className={`w-full flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        isActive
                          ? 'bg-slate-800 text-white font-semibold'
                          : 'text-slate-400 hover:bg-slate-900 hover:text-slate-100'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 truncate">
                        {item.icon}
                        <span className="truncate">{item.label}</span>
                      </span>
                      {typeof item.count === 'number' && (
                        <span className="text-[0.68rem] font-mono tabular-nums text-slate-500">
                          {item.count}
                        </span>
                      )}
                    </button>
                  );
                })}

                {group.label === 'Dispatch' && perms.canAccessMasterAdmin && (
                  <button
                    type="button"
                    onClick={() => onNavigate('/admin')}
                    className="w-full flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-400 hover:bg-slate-900 hover:text-slate-100 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <Shield className="size-4" />
                      <span className="truncate">Master Cockpit</span>
                    </span>
                    <ExternalLink className="size-3 text-slate-600" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </nav>
      </div>

      {/* Operator Session Footer */}
      <div className="border-t border-slate-800/80 p-4 space-y-3">
        <div className="px-2">
          <p className="text-xs font-semibold text-white truncate">{opsSession.displayName}</p>
          <p className="text-[0.7rem] text-slate-400 truncate">
            {opsSession.email || 'Dept Passcode Session'} ·{' '}
            <span>{isAdminSupervisor ? 'Admin Supervisor' : 'Operations Dept'}</span>
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            <ExternalLink className="size-3.5" />
            <span>Live Site</span>
          </button>
          <button
            type="button"
            onClick={() => void handleLockOpsDesk()}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-2 text-xs font-medium text-amber-400 hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Lock className="size-3.5" />
            <span>Lock</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950 text-foreground">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-800 sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="relative z-10 w-64 max-w-[82vw] h-full shadow-2xl">
            {renderSidebarContent()}
          </div>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Executive Header */}
        <header className="sticky top-0 z-30 h-16 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden rounded-md p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Open navigation"
            >
              <Menu className="size-5" />
            </button>
            <PanelNav onNavigate={onNavigate} steps={steps} />
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="hidden sm:inline">Operations Desk</span>
                <span className="hidden sm:inline">/</span>
                <span className="font-semibold text-slate-900 dark:text-white truncate">
                  {SECTION_TITLES[activeTab]}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden sm:inline text-xs text-slate-500 dark:text-slate-400">
              {isAdminSupervisor ? 'Supervisory Admin Access' : 'Scoped Operations Access'}
            </span>
            <button
              type="button"
              onClick={() => void handleLockOpsDesk()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Lock className="size-3.5" />
              <span className="sr-only sm:not-sr-only">Lock Desk</span>
            </button>
          </div>
        </header>

        {/* Active Workspace Content */}
        <main className="flex-1 px-4 sm:px-8 py-8 max-w-7xl w-full mx-auto">
          {(desk.status === 'denied' || desk.status === 'offline') && (
            <div
              role="alert"
              className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 text-xs text-amber-900 dark:text-amber-200"
            >
              <p>
                {desk.status === 'denied'
                  ? 'The server does not see this sign-in as a staff account, so bookings and enquiries cannot be shown. Please lock the desk and sign in again.'
                  : `The latest changes could not be loaded.${
                      desk.updatedAt ? ` You are seeing the state from ${new Date(desk.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.` : ''
                    }`}
              </p>
              <button type="button" onClick={() => void refreshBookings()} className="cursor-pointer font-semibold underline">
                Try again
              </button>
            </div>
          )}
          {/* ============================================================== */}
          {/* TAB 0: OPERATIONS OVERVIEW                                     */}
          {/* ============================================================== */}
          {activeTab === 'overview' && (
            <div className="space-y-8">
              <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
                    Operations Overview
                  </h1>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    What needs doing now, and the next departures.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('departures');
                      setDepartureForm('new');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-white px-3.5 py-2 text-xs font-semibold text-white dark:text-slate-900 hover:opacity-90 transition-opacity cursor-pointer"
                  >
                    <Plus className="size-3.5" />
                    Add Departure
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('bookings');
                      setShowAddBookingModal(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <Plus className="size-3.5" />
                    Manual Booking
                  </button>
                </div>
              </div>

              {/* 4 Operational KPI Cards */}
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                  <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
                    <span className="text-xs font-medium">Upcoming Departures</span>
                    <Calendar className="size-4 text-slate-400" />
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-display text-3xl font-semibold tabular-nums text-slate-900 dark:text-white">
                      {upcomingDepartures.length}
                    </span>
                    <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium tabular-nums">
                      {upcomingDepartures.filter((d) => d.bookedSeats > 0).length} with bookings
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                  <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
                    <span className="text-xs font-medium">Travellers Booked</span>
                    <Users className="size-4 text-slate-400" />
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-display text-3xl font-semibold tabular-nums text-slate-900 dark:text-white">
                      {totalBookedTravelers}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      On upcoming trips
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                  <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
                    <span className="text-xs font-medium">Confirmed Bookings</span>
                    <CheckCircle2 className="size-4 text-slate-400" />
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-display text-3xl font-semibold tabular-nums text-slate-900 dark:text-white">
                      {confirmedBookingsCount}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {bookings.length} total
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                  <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
                    <span className="text-xs font-medium">Open Enquiries</span>
                    <MessageSquare className="size-4 text-slate-400" />
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-display text-3xl font-semibold tabular-nums text-slate-900 dark:text-white">
                      {openInquiriesCount}
                    </span>
                    <span className="text-xs text-amber-600 dark:text-amber-400 font-medium">
                      {newInquiriesCount} to answer
                    </span>
                  </div>
                </div>
              </div>

              <TodoPanel
                items={todo}
                loading={desk.status === 'loading'}
                onOpen={openTodo}
                onRemind={(item) => item.booking && setEmailTo({ booking: item.booking, templateId: TODO_TEMPLATE[item.kind] })}
              />

              {/* Dispatch Queue + Department Scope */}
              <div className="grid gap-6 lg:grid-cols-12">
                <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
                  <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
                    <div>
                      <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                        Next departures
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Places are counted from the bookings.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => selectSection('departures')}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white cursor-pointer"
                    >
                      <span>View all</span>
                      <ArrowRight className="size-3.5" />
                    </button>
                  </div>

                  <DeparturesList
                    short
                    departures={upcomingDepartures.slice(0, 6)}
                    empty="No departures scheduled yet."
                    canDelete={false}
                    onManifest={setSelectedManifestDep}
                    onTrip={openTrip}
                    onOpenTour={onSelectTour}
                  />
                </div>

                {/* Department Access Scope Card */}
                <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between space-y-5">
                  <div>
                    <div className="flex items-center gap-2 text-slate-900 dark:text-white">
                      <ShieldAlert className="size-4 text-slate-500" />
                      <h2 className="font-display text-base font-semibold">
                        Department Access Scope
                      </h2>
                    </div>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      {isAdminSupervisor
                        ? 'You are signed in as a Master Admin Supervisor with unrestricted oversight across dispatch and finance.'
                        : 'Operations Department accounts are scoped strictly to field execution and guest logistics.'}
                    </p>

                    <div className="mt-5 space-y-4 text-xs">
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white mb-1.5">
                          Active in Operations Desk
                        </p>
                        <ul className="space-y-1 text-slate-600 dark:text-slate-400">
                          <li>· Departure scheduling, status, and guide assignment</li>
                          <li>· Passenger manifests, passports, flights & vouchers</li>
                          <li>· Manual booking intake & dietary / special notes</li>
                          <li>· Custom inquiry triage & licensed guide roster</li>
                        </ul>
                      </div>

                      {!isAdminSupervisor && (
                        <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
                          <p className="font-semibold text-slate-900 dark:text-white mb-1.5">
                            Restricted to Master Admin
                          </p>
                          <ul className="space-y-1 text-slate-500 dark:text-slate-400">
                            <li>· Payment status overrides & advisor commissions</li>
                            <li>· Cancelling paid or deposit-paid bookings</li>
                            <li>· Permanent deletion of departures or inquiries</li>
                            <li>· Tour pricing, CMS content, media & team roles</li>
                          </ul>
                        </div>
                      )}
                    </div>
                  </div>

                  {perms.canAccessMasterAdmin && (
                    <button
                      type="button"
                      onClick={() => onNavigate('/admin')}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      <Shield className="size-3.5" />
                      <span>Return to Master Cockpit</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 1: DEPARTURES SCHEDULE & TRACKER                           */}
          {/* ============================================================== */}
          {activeTab === 'departures' && (
            <div className="space-y-6">
              {/* Filter Bar */}
              <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                <div className="relative flex-1 max-w-md">
                  <Search className="absolute left-3 top-2.5 size-4 text-slate-400" />
                  <input
                    type="text"
                    value={depSearch}
                    onChange={(e) => setDepSearch(e.target.value)}
                    placeholder="Filter departures by tour, code, guide, or date..."
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-9 pr-3 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-400"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <select
                    value={depPeriod}
                    onChange={(e) => setDepPeriod(e.target.value as 'upcoming' | 'past')}
                    aria-label="Period"
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-medium text-foreground"
                  >
                    <option value="upcoming">Upcoming</option>
                    <option value="past">Past</option>
                  </select>
                  <select
                    aria-label="Status"
                    value={depStatusFilter}
                    onChange={(e) => setDepStatusFilter(e.target.value)}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-medium text-foreground"
                  >
                    <option value="All">All statuses</option>
                    {Object.entries(DEPARTURE_STATUS).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => setDepartureForm('new')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-white px-3.5 py-2 text-xs font-semibold text-white dark:text-slate-900 hover:opacity-90 transition-opacity cursor-pointer"
                  >
                    <Plus className="size-3.5" />
                    Add Departure
                  </button>
                </div>
              </div>

              {depError && (
                <p role="alert" className="text-xs font-medium text-red-600">
                  {depError}
                </p>
              )}

              <DeparturesList
                departures={filteredDepartures}
                empty={desk.status === 'loading' ? 'Loading…' : 'No departures here. Those with a booking appear by themselves.'}
                canDelete={perms.canDeleteDepartures}
                onManifest={setSelectedManifestDep}
                onTrip={openTrip}
                onEdit={setDepartureForm}
                onDelete={(dep) => {
                  setDepError('');
                  void removeDeskItem('departure', dep).then((x) => setDepError(x.error || ''));
                }}
                onOpenTour={onSelectTour}
              />
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 2: BOOKINGS & MANIFESTS                                    */}
          {/* ============================================================== */}
          {activeTab === 'bookings' && (
            <div className="space-y-6">
              {/* Filter Bar */}
              <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                <div className="relative flex-1 max-w-md">
                  <Search className="absolute left-3 top-2.5 size-4 text-slate-400" />
                  <input
                    type="text"
                    value={bookingSearch}
                    onChange={(e) => setBookingSearch(e.target.value)}
                    placeholder="Search by reference, traveler name, email, or tour..."
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-9 pr-3 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-400"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <select
                    value={bookingChannelFilter}
                    onChange={(e) => setBookingChannelFilter(e.target.value as 'All' | 'advisor' | 'direct')}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-medium text-foreground"
                  >
                    <option value="All">All Channels</option>
                    <option value="advisor">Travel Advisor / B2B Only</option>
                    <option value="direct">Direct Consumer Only</option>
                  </select>

                  <select
                    value={bookingStatusFilter}
                    onChange={(e) => setBookingStatusFilter(e.target.value)}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-medium text-foreground"
                  >
                    <option value="All">All Statuses</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="pending">Pending</option>
                    <option value="finished">Finished</option>
                    <option value="cancelled">Cancelled</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => setShowAddBookingModal(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-white px-3.5 py-2 text-xs font-semibold text-white dark:text-slate-900 hover:opacity-90 transition-opacity cursor-pointer"
                  >
                    <Plus className="size-3.5" />
                    Manual Booking
                  </button>
                </div>
              </div>

              <BookingsList
                bookings={filteredBookings}
                departures={departures}
                perms={perms}
                loading={desk.status === 'loading'}
                onAction={handleBookingAction}
              />
            </div>
          )}

          {activeTab === 'inquiries' && (
            <InquiriesPanel
              me={opsSession.displayName}
              canDelete={perms.canDeleteInquiries}
              search={inquirySearch}
              onSearch={setInquirySearch}
            />
          )}

          {activeTab === 'guides' && <GuidesPanel departures={departures} />}
        </main>
      </div>

      {/* ============================================================== */}
      {/* MODAL 1: DEPARTURE PASSENGER MANIFEST                          */}
      {/* ============================================================== */}
      {emailTo && (
        <MessageModal
          to={{ booking: emailTo.booking }}
          templateId={emailTo.templateId}
          staff={opsSession.displayName}
          onClose={() => setEmailTo(null)}
        />
      )}
      {selectedManifestDep && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="relative w-full max-w-3xl rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-2xl my-8">
            <button
              type="button"
              onClick={() => setSelectedManifestDep(null)}
              className="absolute right-4 top-4 rounded-md p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              <X className="size-5" />
            </button>

            <div className="border-b border-slate-200 dark:border-slate-800 pb-4 mb-4">
              <span className="text-xs font-semibold text-slate-500">Official Operations Dispatch</span>
              <h2 className="text-xl sm:text-2xl font-display font-semibold text-slate-900 dark:text-white mt-1">
                Departure Passenger Manifest
              </h2>
              <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <span className="text-[0.68rem] text-slate-500 block">Tour</span>
                  <strong className="text-slate-900 dark:text-white">{selectedManifestDep.tourTitle}</strong>
                </div>
                <div>
                  <span className="text-[0.68rem] text-slate-500 block">Departure Date</span>
                  <strong className="font-mono tabular-nums text-slate-900 dark:text-white">
                    {selectedManifestDep.startDate}
                  </strong>
                </div>
                <div>
                  <span className="text-[0.68rem] text-slate-500 block">Lead Guide</span>
                  <strong className="text-slate-900 dark:text-white">
                    {selectedManifestDep.assignedGuide || 'TBA'}
                  </strong>
                </div>
                <div>
                  <span className="text-[0.68rem] text-slate-500 block">Vehicle</span>
                  <strong className="text-slate-900 dark:text-white">
                    {selectedManifestDep.driverVehicle || 'TBA'}
                  </strong>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white tabular-nums">
                Confirmed Passengers ({manifestTravelers.reduce((s, b) => s + b.guests, 0)} pax /{' '}
                {selectedManifestDep.capacity} max)
              </h3>

              {manifestTravelers.length > 0 ? (
                <div className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800">
                  <table className="w-full text-left text-xs max-sm:block max-sm:[&_tbody]:block max-sm:[&_td]:block max-sm:[&_td]:break-words max-sm:[&_thead]:hidden max-sm:[&_tr]:block max-sm:[&_tr]:py-2">
                    <thead className="bg-slate-50 dark:bg-slate-950 font-medium text-slate-500 border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="px-3 py-2">Ref</th>
                        <th className="px-3 py-2">Lead Traveler & Passports</th>
                        <th className="px-3 py-2">Phone</th>
                        <th className="px-3 py-2">Guests</th>
                        <th className="px-3 py-2">Dietary & Requests</th>
                        <th className="px-3 py-2">Emergency</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {manifestTravelers.map((t) => (
                        <tr key={t.id}>
                          <td className="px-3 py-2 font-mono font-semibold text-slate-900 dark:text-white align-top">
                            {t.reference}
                          </td>
                          <td className="px-3 py-2 align-top">
                            <div className="font-semibold text-slate-900 dark:text-white">{t.leadName}</div>
                            {t.travellers && t.travellers.length > 0 && (
                              <div className="mt-1 space-y-0.5 text-[0.68rem] text-slate-500">
                                {t.travellers.map((pax, idx) => (
                                  <div key={pax.id || idx}>
                                    {idx + 1}. {pax.fullName} · PP:{' '}
                                    <span className="font-mono">{pax.passportNumber}</span> (Exp {pax.passportExpiry}) ·
                                    Ins: {pax.insuranceProvider} #{pax.insurancePolicyNumber}
                                  </div>
                                ))}
                              </div>
                            )}
                            {t.flightDetails?.arrival?.airlineFlightNumber && (
                              <div className="mt-1 text-[0.68rem] text-sky-700 dark:text-sky-400 font-medium">
                                Arr: {t.flightDetails.arrival.airlineFlightNumber} {t.flightDetails.arrival.date}{' '}
                                {t.flightDetails.arrival.time}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-2 font-mono tabular-nums align-top">{t.leadPhone}</td>
                          <td className="px-3 py-2 tabular-nums align-top">{t.guests} pax</td>
                          <td className="px-3 py-2 text-slate-700 dark:text-slate-300 align-top">
                            {t.dietaryNotes || t.specialRequests || 'Standard'}
                          </td>
                          <td className="px-3 py-2 text-slate-500 text-[0.7rem] align-top">
                            {t.emergencyContactName
                              ? `${t.emergencyContactName} (${t.emergencyContactPhone})`
                              : 'On file'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-6 text-center rounded-lg border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                  No confirmed bookings on this departure yet. Scheduled seats available:{' '}
                  {selectedManifestDep.capacity}.
                </div>
              )}
            </div>

            {manifestFeedback && (
              <div className="mt-4 rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 px-3.5 py-2.5 text-xs text-emerald-800 dark:text-emerald-200">
                {manifestFeedback}
              </div>
            )}

            <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <span className="text-[0.7rem] text-slate-500">
                Manifest generated for field operations.
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setManifestFeedback(null);
                    setSelectedManifestDep(null);
                  }}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const filename = downloadDepartureManifest(
                      selectedManifestDep,
                      manifestTravelers
                    );
                    setManifestFeedback(
                      `Downloaded printable manifest "${filename}". Open it to print or save as PDF.`
                    );
                  }}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer flex items-center gap-1.5"
                >
                  <Download className="size-3.5" />
                  Download
                </button>
                <button
                  type="button"
                  disabled={printingManifest}
                  onClick={async () => {
                    setPrintingManifest(true);
                    setManifestFeedback(null);
                    try {
                      const result = await printDepartureManifest(
                        selectedManifestDep,
                        manifestTravelers
                      );
                      setManifestFeedback(
                        result.mode === 'printed'
                          ? 'Print dialog opened for Departure Passenger Manifest.'
                          : `Browser preview blocked direct printing — downloaded printable manifest "${result.filename}". Open it to print or save as PDF.`
                      );
                    } finally {
                      setPrintingManifest(false);
                    }
                  }}
                  className="rounded-lg bg-slate-900 dark:bg-white px-4 py-1.5 text-xs font-semibold text-white dark:text-slate-900 hover:opacity-90 disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
                >
                  <Printer className="size-3.5" />
                  {printingManifest ? 'Preparing...' : 'Print Manifest'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {departureForm && (
        <DepartureModal departure={departureForm === 'new' ? null : departureForm} onClose={() => setDepartureForm(null)} />
      )}

      {/* ============================================================== */}
      {/* MODAL 3: MANUAL BOOKING ENTRY                                  */}
      {/* ============================================================== */}
      {showAddBookingModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="relative w-full max-w-lg rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-2xl my-8">
            <button
              type="button"
              onClick={() => setShowAddBookingModal(false)}
              className="absolute right-4 top-4 rounded-md p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              <X className="size-5" />
            </button>

            <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white mb-1">
              Add Manual Booking
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Record a phone or walk-in reservation and generate a confirmed reference.
            </p>

            <form onSubmit={handleCreateManualBooking} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Tour</label>
                <select
                  required
                  value={newBkTourSlug}
                  onChange={(e) => {
                    setNewBkTourSlug(e.target.value);
                    const chosen = tours.find((t) => t.slug === e.target.value);
                    if (chosen && (chosen.tour_type === 'day' || chosen.days === 1)) {
                      setNewBkGuests((g) => Math.min(12, g));
                    }
                  }}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2.5 text-foreground font-medium"
                >
                  {tours.map((t) => (
                    <option key={t.id} value={t.slug}>
                      {t.title} ({t.tour_type === 'day' ? 'Day Tour' : `${t.days} Days`})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Departure Date
                  </label>
                  <input
                    type="date"
                    required
                    value={newBkDate}
                    onChange={(e) => setNewBkDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2 text-foreground font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Guests Count
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={(() => {
                      const chosen = tours.find((t) => t.slug === newBkTourSlug);
                      return chosen?.tour_type === 'day' || chosen?.days === 1 ? 12 : 24;
                    })()}
                    value={newBkGuests}
                    onChange={(e) => setNewBkGuests(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2 text-foreground font-semibold tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Lead Passenger Name
                </label>
                <input
                  type="text"
                  required
                  value={newBkName}
                  onChange={(e) => setNewBkName(e.target.value)}
                  placeholder="Full Name"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2 text-foreground"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={newBkEmail}
                    onChange={(e) => setNewBkEmail(e.target.value)}
                    placeholder="email@example.com"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2 text-foreground"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Phone Number
                  </label>
                  <input
                    type="text"
                    required
                    value={newBkPhone}
                    onChange={(e) => setNewBkPhone(e.target.value)}
                    placeholder="+1 (555) 000-0000"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2 text-foreground"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Dietary Notes
                  </label>
                  <input
                    type="text"
                    value={newBkDietary}
                    onChange={(e) => setNewBkDietary(e.target.value)}
                    placeholder="e.g. Vegetarian, Halal"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2 text-foreground"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Special Requests
                  </label>
                  <input
                    type="text"
                    value={newBkSpecial}
                    onChange={(e) => setNewBkSpecial(e.target.value)}
                    placeholder="e.g. Airport pickup"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2 text-foreground"
                  />
                </div>
              </div>

              <div className="pt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddBookingModal(false)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 dark:bg-white px-5 py-2 font-semibold text-white dark:text-slate-900 hover:opacity-90 cursor-pointer"
                >
                  Create Booking
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 3B: EDIT BOOKING OPERATIONAL NOTES                       */}
      {/* ============================================================== */}
      {editingBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <div className="relative w-full max-w-md rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl">
            <button
              type="button"
              onClick={() => setEditingBooking(null)}
              className="absolute right-4 top-4 rounded-md p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="size-5" />
            </button>

            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-1">
              Edit Operational Notes
            </h3>
            <p className="text-xs text-slate-500 mb-4 font-mono">
              {editingBooking.reference} · {editingBooking.leadName}
            </p>

            <form onSubmit={handleSaveBookingNotes} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Dietary Requirements
                </label>
                <input
                  type="text"
                  value={editBkDietary}
                  onChange={(e) => setEditBkDietary(e.target.value)}
                  placeholder="e.g. Gluten-free, vegetarian, allergies"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2.5 text-foreground"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Special Requests / Dispatch Notes
                </label>
                <textarea
                  rows={3}
                  value={editBkSpecial}
                  onChange={(e) => setEditBkSpecial(e.target.value)}
                  placeholder="Airport transfer notes, accessibility needs, guide remarks..."
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2.5 text-foreground"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingBooking(null)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 dark:bg-white px-4 py-2 font-semibold text-white dark:text-slate-900 hover:opacity-90 cursor-pointer"
                >
                  Save Notes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 6: NOTIFY FINANCE DEPARTMENT (ADMIN SUPERVISOR ONLY)     */}
      {/* ============================================================== */}
      {perms.canDispatchFinance && financeModalBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs overflow-y-auto">
          <div className="relative w-full max-w-xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl my-auto">
            <button
              type="button"
              onClick={() => setFinanceModalBooking(null)}
              className="absolute right-4 top-4 rounded-md p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="size-5" />
            </button>

            <div className="flex items-center gap-2.5 mb-2">
              <div className="flex size-9 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 border border-amber-500/20">
                <Bell className="size-5" />
              </div>
              <div>
                <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  Notify Finance Department
                </h3>
                <span className="text-[0.7rem] text-slate-500">
                  B2B Advisor Commission & Net Remittance Notice (Admin Supervisor)
                </span>
              </div>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-2.5">
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
                  <span className="font-mono font-semibold text-slate-900 dark:text-white text-sm">
                    Ref: {financeModalBooking.reference}
                  </span>
                  <span className="text-[0.7rem] text-slate-500">
                    To: <strong>finance@atlasglobaltours.com</strong>
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-1 tabular-nums">
                  <div>
                    <span className="text-slate-500 text-[0.65rem] block">Gross Retail</span>
                    <strong className="text-sm block">
                      {formatPrice(financeModalBooking.totalPriceCents, financeModalBooking.currency)}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500 text-[0.65rem] block">
                      Comm ({financeModalBooking.advisorDetails?.commissionRatePercent}%)
                    </span>
                    <strong className="text-sm block">
                      {formatPrice(
                        financeModalBooking.advisorDetails?.commissionAmountCents || 0,
                        financeModalBooking.currency
                      )}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500 text-[0.65rem] block">Net Remitted</span>
                    <strong className="text-sm text-emerald-600 block">
                      {formatPrice(
                        financeModalBooking.advisorDetails?.netOperatorAmountCents || 0,
                        financeModalBooking.currency
                      )}
                    </strong>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Audit Remarks / Accounting Instructions
                </label>
                <textarea
                  rows={3}
                  value={financeNotes}
                  onChange={(e) => setFinanceNotes(e.target.value)}
                  placeholder="Optional settlement or contract remarks..."
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2.5 text-xs text-foreground"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setFinanceModalBooking(null)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    notifyFinanceForBooking(financeModalBooking.reference, financeNotes);
                    setFinanceModalBooking(null);
                  }}
                  className="rounded-lg bg-amber-600 hover:bg-amber-700 px-4 py-2 font-semibold text-white transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <Send className="size-3.5" />
                  <span>Transmit Notice & Mark Audited</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 7: BOOKING PASSENGER MANIFEST & CREDENTIALS              */}
      {/* ============================================================== */}
      {manifestModalBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs overflow-y-auto">
          <div className="relative w-full max-w-3xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl my-auto space-y-4">
            <button
              type="button"
              onClick={() => setManifestModalBooking(null)}
              className="absolute right-4 top-4 rounded-md p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="size-5" />
            </button>

            <div className="flex items-center gap-2.5">
              <Users className="size-5 text-slate-600 dark:text-slate-300" />
              <div>
                <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  Passenger Manifest — Ref #{manifestModalBooking.reference}
                </h3>
                <span className="text-xs text-slate-500">
                  {manifestModalBooking.tourTitle} · {manifestModalBooking.departureDate} ({manifestModalBooking.guests} pax)
                </span>
              </div>
            </div>

            {manifestModalBooking.advisorDetails?.clients &&
            manifestModalBooking.advisorDetails.clients.length > 0 ? (
              <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left text-xs max-sm:block max-sm:[&_tbody]:block max-sm:[&_td]:block max-sm:[&_td]:break-words max-sm:[&_thead]:hidden max-sm:[&_tr]:block max-sm:[&_tr]:py-2">
                  <thead className="bg-slate-50 dark:bg-slate-950 font-medium text-slate-500 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="px-3.5 py-2.5">Passenger Name</th>
                      <th className="px-3.5 py-2.5">DOB & Gender</th>
                      <th className="px-3.5 py-2.5">Passport & Expiry</th>
                      <th className="px-3.5 py-2.5">Dietary Notes</th>
                      <th className="px-3.5 py-2.5">Medical Conditions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {manifestModalBooking.advisorDetails.clients.map((c, idx) => (
                      <tr key={c.id || idx}>
                        <td className="px-3.5 py-2.5 font-semibold text-slate-900 dark:text-white">
                          {idx + 1}. {c.firstName} {c.middleName ? `${c.middleName} ` : ''}
                          {c.lastName}
                          {c.phone && <span className="block text-[0.65rem] text-slate-500">{c.phone}</span>}
                        </td>
                        <td className="px-3.5 py-2.5">
                          <span className="font-mono tabular-nums">{c.dob}</span>
                          <span className="block text-[0.65rem] text-slate-500">{c.gender}</span>
                        </td>
                        <td className="px-3.5 py-2.5">
                          <span className="font-mono font-semibold text-slate-900 dark:text-white">
                            {c.passportNumber}
                          </span>
                          <span className="block text-[0.65rem] text-slate-500">Exp: {c.passportExpiry}</span>
                        </td>
                        <td className="px-3.5 py-2.5 text-emerald-700 dark:text-emerald-400 font-medium">
                          {c.dietaryRequirements || 'Standard'}
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-500">
                          {c.medicalConditions || 'None reported'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs">
                <strong className="block text-slate-900 dark:text-white">{manifestModalBooking.leadName}</strong>
                <span>
                  Contact: {manifestModalBooking.leadEmail} · {manifestModalBooking.leadPhone}
                </span>
                <span className="block mt-1">Dietary: {manifestModalBooking.dietaryNotes || 'Standard'}</span>
              </div>
            )}

            {manifestFeedback && (
              <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 px-3.5 py-2.5 text-xs text-emerald-800 dark:text-emerald-200">
                {manifestFeedback}
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setManifestFeedback(null);
                  setManifestModalBooking(null);
                }}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  const isDay =
                    tours.find(
                      (t) =>
                        t.slug === manifestModalBooking.tourSlug ||
                        t.id === manifestModalBooking.tourId
                    )?.tour_type === 'day' ||
                    manifestModalBooking.tourTitle.toLowerCase().includes('day') ||
                    manifestModalBooking.tourSlug.includes('day');
                  const filename = downloadBookingManifest(manifestModalBooking, isDay);
                  setManifestFeedback(
                    `Downloaded printable manifest "${filename}". Open it to print or save as PDF.`
                  );
                }}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer flex items-center gap-1.5"
              >
                <Download className="size-3.5" />
                Download
              </button>
              <button
                type="button"
                disabled={printingManifest}
                onClick={async () => {
                  setPrintingManifest(true);
                  setManifestFeedback(null);
                  try {
                    const isDay =
                      tours.find(
                        (t) =>
                          t.slug === manifestModalBooking.tourSlug ||
                          t.id === manifestModalBooking.tourId
                      )?.tour_type === 'day' ||
                      manifestModalBooking.tourTitle.toLowerCase().includes('day') ||
                      manifestModalBooking.tourSlug.includes('day');
                    const result = await printBookingManifest(manifestModalBooking, isDay);
                    setManifestFeedback(
                      result.mode === 'printed'
                        ? 'Print dialog opened for Passenger Manifest.'
                        : `Browser preview blocked direct printing — downloaded printable manifest "${result.filename}". Open it to print or save as PDF.`
                    );
                  } finally {
                    setPrintingManifest(false);
                  }
                }}
                className="rounded-lg bg-slate-900 dark:bg-white px-4 py-2 text-xs font-semibold text-white dark:text-slate-900 hover:opacity-90 disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
              >
                <Printer className="size-3.5" />
                {printingManifest ? 'Preparing...' : 'Print Manifest'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 8: TRAVEL VOUCHER                                        */}
      {/* ============================================================== */}
      {voucherModalBooking && (
        <AdvisorClientVoucher
          booking={voucherModalBooking}
          onClose={() => setVoucherModalBooking(null)}
        />
      )}
      {tripModal && <TripDetailsModal {...tripModal} onClose={() => setTripModal(null)} />}
      {paymentsBooking && <BookingPaymentsModal booking={paymentsBooking} onClose={() => setPaymentsBooking(null)} />}
    </div>
  );
};
