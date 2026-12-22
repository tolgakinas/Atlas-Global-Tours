import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  Calendar,
  Users,
  Compass,
  MessageSquare,
  Search,
  Plus,
  CheckCircle2,
  Printer,
  FileText,
  Shield,
  Phone,
  Mail,
  Edit2,
  Trash2,
  X,
  ArrowRight,
  MapPin,
  Check,
  Briefcase,
  Building2,
  Bell,
  Send,
  LayoutDashboard,
  Lock,
  Menu,
  ExternalLink,
  ShieldAlert,
  Download,
} from 'lucide-react';
import { useAuth, Booking, Departure, Inquiry, Guide } from '../context/AuthContext';
import { useTours } from '../context/ToursContext';
import { useCurrency } from '../context/CurrencyContext';
import { AdvisorClientVoucher } from '../components/AdvisorClientVoucher';
import { BookingPaymentsModal } from '../components/BookingPaymentsModal';
import { TripDetailsModal } from '../components/TripDetailsModal';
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
  inquiries: 'Inquiries Pipeline',
  guides: 'Guides & Dispatch',
};

const IDLE_LOCK_MS = 30 * 60 * 1000; // 30 minutes inactivity lock

export const OperationsPage: React.FC<OperationsPageProps> = ({ onNavigate, onSelectTour }) => {
  const {
    departures,
    addDeparture,
    updateDeparture,
    deleteDeparture,
    bookings,
    updateBooking,
    addBooking,
    inquiries,
    updateInquiry,
    deleteInquiry,
    addInquiry,
    guides,
    updateGuide,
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

  const [activeTab, setActiveTab] = useState<OpsSectionId>('overview');

  // Search & Filters
  const [depSearch, setDepSearch] = useState('');
  const [depStatusFilter, setDepStatusFilter] = useState('All');
  const [bookingSearch, setBookingSearch] = useState('');
  const [bookingStatusFilter, setBookingStatusFilter] = useState('All');
  const [bookingChannelFilter, setBookingChannelFilter] = useState<'All' | 'advisor' | 'direct'>('All');
  const [inquirySearch, setInquirySearch] = useState('');
  const [inquiryStatusFilter, setInquiryStatusFilter] = useState('All');

  // Inline delete confirmations (Admin supervisor only)
  const [confirmDeleteDepId, setConfirmDeleteDepId] = useState<string | null>(null);
  const [confirmDeleteInqId, setConfirmDeleteInqId] = useState<string | null>(null);

  // Modals
  const [selectedManifestDep, setSelectedManifestDep] = useState<Departure | null>(null);
  const [showAddDepModal, setShowAddDepModal] = useState(false);
  const [showAddBookingModal, setShowAddBookingModal] = useState(false);
  const [showAddInquiryModal, setShowAddInquiryModal] = useState(false);
  const [editingBooking, setEditingBooking] = useState<Booking | null>(null);
  const [editBkDietary, setEditBkDietary] = useState('');
  const [editBkSpecial, setEditBkSpecial] = useState('');
  const [selectedInquiry, setSelectedInquiry] = useState<Inquiry | null>(null);
  const [financeModalBooking, setFinanceModalBooking] = useState<Booking | null>(null);
  const [financeNotes, setFinanceNotes] = useState('');
  const [manifestModalBooking, setManifestModalBooking] = useState<Booking | null>(null);
  const [voucherModalBooking, setVoucherModalBooking] = useState<Booking | null>(null);
  const [paymentsBooking, setPaymentsBooking] = useState<Booking | null>(null);
  const [tripModal, setTripModal] = useState<{
    tourSlug: string;
    tourTitle: string;
    departureDate: string;
    suggestedGuide?: string | null;
  } | null>(null);
  const [manifestFeedback, setManifestFeedback] = useState<string | null>(null);
  const [printingManifest, setPrintingManifest] = useState(false);

  // Form states for Add Departure
  const [newDepTourId, setNewDepTourId] = useState(tours[0]?.id || '');
  const [newDepStartDate, setNewDepStartDate] = useState('');
  const [newDepEndDate, setNewDepEndDate] = useState('');
  const [newDepCapacity, setNewDepCapacity] = useState(12);
  const [newDepPrice, setNewDepPrice] = useState(1800);
  const [newDepStatus, setNewDepStatus] = useState<Departure['status']>('guaranteed');
  const [newDepGuide, setNewDepGuide] = useState(guides[0]?.name || 'Serkan Yılmaz');
  const [newDepVehicle, setNewDepVehicle] = useState('Mercedes Sprinter VIP');
  const [newDepNotes, setNewDepNotes] = useState('');

  // Form states for Add Manual Booking
  const [newBkTourSlug, setNewBkTourSlug] = useState(tours[0]?.slug || '');
  const [newBkDate, setNewBkDate] = useState('');
  const [newBkGuests, setNewBkGuests] = useState(2);
  const [newBkName, setNewBkName] = useState('');
  const [newBkEmail, setNewBkEmail] = useState('');
  const [newBkPhone, setNewBkPhone] = useState('');
  const [newBkDietary, setNewBkDietary] = useState('');
  const [newBkSpecial, setNewBkSpecial] = useState('');

  // Form states for Add Inquiry
  const [newInqName, setNewInqName] = useState('');
  const [newInqEmail, setNewInqEmail] = useState('');
  const [newInqPhone, setNewInqPhone] = useState('');
  const [newInqDest, setNewInqDest] = useState('Worldwide Expeditions');
  const [newInqMsg, setNewInqMsg] = useState('');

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
    const q = depSearch.toLowerCase();
    return departures.filter((d) => {
      const code = (d.tourCode || resolveTourCode(d)).toLowerCase();
      const matchSearch =
        d.tourTitle.toLowerCase().includes(q) ||
        code.includes(q) ||
        d.startDate.includes(depSearch) ||
        (d.assignedGuide && d.assignedGuide.toLowerCase().includes(q));
      const matchStatus = depStatusFilter === 'All' || d.status === depStatusFilter;
      return matchSearch && matchStatus;
    });
  }, [departures, depSearch, depStatusFilter]);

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
      const matchStatus = bookingStatusFilter === 'All' || b.status === bookingStatusFilter;
      const matchChannel =
        bookingChannelFilter === 'All' ||
        (bookingChannelFilter === 'advisor' && b.isAdvisorBooking) ||
        (bookingChannelFilter === 'direct' && !b.isAdvisorBooking);
      return matchSearch && matchStatus && matchChannel;
    });
  }, [bookings, bookingSearch, bookingStatusFilter, bookingChannelFilter]);

  // Filtered Inquiries
  const filteredInquiries = useMemo(() => {
    const q = inquirySearch.toLowerCase();
    return inquiries.filter((i) => {
      const matchSearch =
        i.name.toLowerCase().includes(q) ||
        i.email.toLowerCase().includes(q) ||
        (i.destination && i.destination.toLowerCase().includes(q)) ||
        i.message.toLowerCase().includes(q);
      const matchStatus = inquiryStatusFilter === 'All' || i.status === inquiryStatusFilter;
      return matchSearch && matchStatus;
    });
  }, [inquiries, inquirySearch, inquiryStatusFilter]);

  // Operational KPIs (strictly operational — no financial totals)
  const guaranteedCount = departures.filter((d) => d.status === 'guaranteed').length;
  const totalBookedTravelers = departures.reduce((sum, d) => sum + d.bookedSeats, 0);
  const confirmedBookingsCount = bookings.filter((b) => b.status === 'confirmed').length;
  const openInquiriesCount = inquiries.filter((i) => i.status === 'new' || i.status === 'contacted').length;
  const upcomingDepartures = useMemo(
    () => [...departures].sort((a, b) => a.startDate.localeCompare(b.startDate)).slice(0, 6),
    [departures]
  );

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

  const handleCreateDeparture = (e: React.FormEvent) => {
    e.preventDefault();
    const tour = tours.find((t) => t.id === newDepTourId) || tours[0];
    const isDay = tour.tour_type === 'day' || tour.days === 1;
    const basePriceCents = perms.canModifyPayments
      ? newDepPrice * 100
      : tour.price_cents;
    const newDep: Departure = {
      id: 'dep-' + Math.random().toString(36).substring(2, 9),
      tourCode: resolveTourCode(tour),
      tourId: tour.id,
      tourTitle: tour.title,
      tourSlug: tour.slug,
      startDate: newDepStartDate,
      endDate: isDay ? newDepStartDate : newDepEndDate,
      capacity: newDepCapacity,
      bookedSeats: 0,
      priceCents: basePriceCents,
      depositCents: Math.round(basePriceCents * 0.2),
      status: newDepStatus,
      assignedGuide: newDepGuide || null,
      driverVehicle: newDepVehicle || null,
      notes: newDepNotes,
    };
    addDeparture(newDep);
    setShowAddDepModal(false);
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

  const handleCreateInquiry = (e: React.FormEvent) => {
    e.preventDefault();
    addInquiry({
      name: newInqName,
      email: newInqEmail,
      phone: newInqPhone,
      destination: newInqDest,
      message: newInqMsg,
    });
    setShowAddInquiryModal(false);
    setNewInqName('');
    setNewInqEmail('');
    setNewInqPhone('');
    setNewInqMsg('');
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
        { id: 'departures', label: 'Departures Schedule', icon: <Calendar className="size-4" />, count: departures.length },
        { id: 'bookings', label: 'Bookings & Manifests', icon: <Users className="size-4" />, count: bookings.length },
        { id: 'inquiries', label: 'Inquiries Pipeline', icon: <MessageSquare className="size-4" />, count: openInquiriesCount },
        { id: 'guides', label: 'Guides & Dispatch', icon: <Compass className="size-4" />, count: guides.length },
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
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span>Operations Desk</span>
                <span>/</span>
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
              <span>Lock Desk</span>
            </button>
          </div>
        </header>

        {/* Active Workspace Content */}
        <main className="flex-1 px-4 sm:px-8 py-8 max-w-7xl w-full mx-auto">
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
                    Live departure schedules, passenger counts, guide assignments, and custom itinerary dispatch.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('departures');
                      setShowAddDepModal(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-white px-3.5 py-2 text-xs font-semibold text-white dark:text-slate-900 hover:opacity-90 transition-opacity cursor-pointer"
                  >
                    <Plus className="size-3.5" />
                    Schedule Departure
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
                    <span className="text-xs font-medium">Scheduled Departures</span>
                    <Calendar className="size-4 text-slate-400" />
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-display text-3xl font-semibold tabular-nums text-slate-900 dark:text-white">
                      {departures.length}
                    </span>
                    <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium tabular-nums">
                      {guaranteedCount} guaranteed
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                  <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
                    <span className="text-xs font-medium">Travelers In Field</span>
                    <Users className="size-4 text-slate-400" />
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-display text-3xl font-semibold tabular-nums text-slate-900 dark:text-white">
                      {totalBookedTravelers}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      Across departures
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
                    <span className="text-xs font-medium">Open Inquiries</span>
                    <MessageSquare className="size-4 text-slate-400" />
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-display text-3xl font-semibold tabular-nums text-slate-900 dark:text-white">
                      {openInquiriesCount}
                    </span>
                    <span className="text-xs text-amber-600 dark:text-amber-400 font-medium">
                      Pending follow-up
                    </span>
                  </div>
                </div>
              </div>

              {/* Dispatch Queue + Department Scope */}
              <div className="grid gap-6 lg:grid-cols-12">
                <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
                  <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
                    <div>
                      <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                        Upcoming Departures Dispatch
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Next scheduled departures requiring guide verification or passenger manifests.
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

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400 font-medium">
                        <tr>
                          <th className="px-5 py-3">Date</th>
                          <th className="px-4 py-3">Expedition</th>
                          <th className="px-4 py-3">Load</th>
                          <th className="px-4 py-3">Lead Guide</th>
                          <th className="px-5 py-3 text-right">Dispatch</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                        {upcomingDepartures.map((dep) => (
                          <tr key={dep.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                            <td className="px-5 py-3 font-mono tabular-nums font-medium text-slate-900 dark:text-white whitespace-nowrap">
                              {dep.startDate}
                            </td>
                            <td className="px-4 py-3">
                              <span className="font-medium text-slate-900 dark:text-white line-clamp-1">
                                {dep.tourTitle}
                              </span>
                              <span className="text-[0.68rem] text-slate-500 dark:text-slate-400 font-mono">
                                {dep.tourCode || resolveTourCode(dep)} · {dep.status.replace('_', ' ')}
                              </span>
                            </td>
                            <td className="px-4 py-3 font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                              {dep.bookedSeats}/{dep.capacity} pax
                            </td>
                            <td className="px-4 py-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                              {dep.assignedGuide || 'Unassigned'}
                            </td>
                            <td className="px-5 py-3 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => setSelectedManifestDep(dep)}
                                className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-[0.7rem] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                              >
                                <FileText className="size-3" />
                                Manifest
                              </button>
                            </td>
                          </tr>
                        ))}
                        {upcomingDepartures.length === 0 && (
                          <tr>
                            <td colSpan={5} className="px-5 py-8 text-center text-xs text-slate-500">
                              No departures scheduled yet.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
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

                <div className="flex items-center gap-2.5">
                  <select
                    value={depStatusFilter}
                    onChange={(e) => setDepStatusFilter(e.target.value)}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-medium text-foreground"
                  >
                    <option value="All">All Statuses</option>
                    <option value="guaranteed">Guaranteed</option>
                    <option value="filling_fast">Filling Fast</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="sold_out">Sold Out</option>
                    <option value="cancelled">Cancelled</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => setShowAddDepModal(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-white px-3.5 py-2 text-xs font-semibold text-white dark:text-slate-900 hover:opacity-90 transition-opacity cursor-pointer"
                  >
                    <Plus className="size-3.5" />
                    Add Departure
                  </button>
                </div>
              </div>

              {/* Departures Table */}
              <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 font-medium text-slate-500 dark:text-slate-400">
                      <tr>
                        <th className="px-4 py-3">Dates</th>
                        <th className="px-4 py-3">Tour Expedition</th>
                        <th className="px-4 py-3">Seats & Capacity</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Guide & Driver</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-medium">
                      {filteredDepartures.map((dep) => {
                        const fillPct = dep.capacity > 0 ? Math.round((dep.bookedSeats / dep.capacity) * 100) : 0;

                        return (
                          <tr key={dep.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors">
                            <td className="px-4 py-3 whitespace-nowrap">
                              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white block">
                                {dep.startDate}
                              </span>
                              <span className="text-[0.68rem] font-mono tabular-nums text-slate-500">
                                until {dep.endDate}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-[0.68rem] font-semibold text-slate-600 dark:text-slate-300 shrink-0">
                                  {dep.tourCode || resolveTourCode(dep)}
                                </span>
                                <span className="text-slate-300 dark:text-slate-700">·</span>
                                <button
                                  type="button"
                                  onClick={() => onSelectTour(dep.tourSlug)}
                                  className="font-semibold text-slate-900 dark:text-white hover:text-primary transition-colors cursor-pointer text-left line-clamp-1"
                                >
                                  {dep.tourTitle}
                                </button>
                              </div>
                              {dep.notes && (
                                <span className="text-[0.68rem] text-slate-500 block line-clamp-1 mt-0.5">
                                  {dep.notes}
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3 min-w-[140px]">
                              <div className="flex items-center justify-between text-[0.7rem] mb-1 tabular-nums">
                                <span className="font-semibold text-slate-900 dark:text-white">
                                  {dep.bookedSeats} / {dep.capacity} seats
                                </span>
                                <span className="text-slate-500">{fillPct}%</span>
                              </div>
                              <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    fillPct >= 100
                                      ? 'bg-red-500'
                                      : fillPct >= 75
                                      ? 'bg-amber-500'
                                      : 'bg-slate-900 dark:bg-slate-300'
                                  }`}
                                  style={{ width: `${Math.min(100, fillPct)}%` }}
                                />
                              </div>
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              <span
                                className={`text-xs font-semibold capitalize ${
                                  dep.status === 'guaranteed'
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : dep.status === 'filling_fast'
                                    ? 'text-amber-700 dark:text-amber-400'
                                    : dep.status === 'sold_out' || dep.status === 'cancelled'
                                    ? 'text-red-600 dark:text-red-400'
                                    : 'text-slate-700 dark:text-slate-300'
                                }`}
                              >
                                {dep.status.replace('_', ' ')}
                              </span>
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap text-xs">
                              <span className="font-semibold text-slate-900 dark:text-white block">
                                {dep.assignedGuide || 'Unassigned'}
                              </span>
                              <span className="text-slate-500 text-[0.68rem]">
                                {dep.driverVehicle || 'No vehicle'}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right whitespace-nowrap">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setSelectedManifestDep(dep)}
                                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[0.7rem] font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                                  title="View Passenger Manifest"
                                >
                                  <FileText className="size-3" />
                                  Manifest
                                </button>

                                <button
                                  type="button"
                                  onClick={() =>
                                    setTripModal({
                                      tourSlug: dep.tourSlug,
                                      tourTitle: dep.tourTitle,
                                      departureDate: dep.startDate,
                                      suggestedGuide: dep.assignedGuide,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[0.7rem] font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                                >
                                  <MapPin className="size-3" />
                                  Trip details
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    const nextStatus: Record<Departure['status'], Departure['status']> = {
                                      confirmed: 'guaranteed',
                                      guaranteed: 'filling_fast',
                                      filling_fast: 'sold_out',
                                      sold_out: 'confirmed',
                                      cancelled: 'confirmed',
                                    };
                                    updateDeparture(dep.id, { status: nextStatus[dep.status] });
                                  }}
                                  className="rounded-md bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-[0.7rem] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                                  title="Cycle Departure Status"
                                >
                                  Cycle Status
                                </button>

                                {/* Delete Departure — Master Admin Supervisor Only */}
                                {perms.canDeleteDepartures && (
                                  confirmDeleteDepId === dep.id ? (
                                    <div className="inline-flex items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          deleteDeparture(dep.id);
                                          setConfirmDeleteDepId(null);
                                        }}
                                        className="rounded-md bg-red-600 px-2 py-1 text-[0.68rem] font-semibold text-white hover:bg-red-700 cursor-pointer"
                                      >
                                        Confirm
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteDepId(null)}
                                        className="rounded-md border border-slate-300 dark:border-slate-700 px-2 py-1 text-[0.68rem] font-medium text-slate-600 dark:text-slate-300 cursor-pointer"
                                      >
                                        Cancel
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteDepId(dep.id)}
                                      className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                                      title="Delete Departure (Admin only)"
                                    >
                                      <Trash2 className="size-3.5" />
                                    </button>
                                  )
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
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

              {/* Bookings Table */}
              <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 font-medium text-slate-500 dark:text-slate-400">
                      <tr>
                        <th className="px-4 py-3">Reference & Channel</th>
                        <th className="px-4 py-3">Client & Agency</th>
                        <th className="px-4 py-3">Tour Expedition</th>
                        <th className="px-4 py-3">Departure</th>
                        <th className="px-4 py-3">
                          {perms.canDispatchFinance ? 'Guests & Financials' : 'Guests & Rooming'}
                        </th>
                        <th className="px-4 py-3">Payment</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-medium">
                      {filteredBookings.map((b) => {
                        const isPaidOrDeposit =
                          b.paymentStatus === 'paid' || b.paymentStatus === 'deposit_paid';
                        const canToggleStatus =
                          b.status !== 'confirmed' || !isPaidOrDeposit || perms.canCancelPaidBookings;

                        return (
                          <tr key={b.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors">
                            <td className="px-4 py-3 whitespace-nowrap">
                              <span className="font-mono font-semibold text-slate-900 dark:text-white block">
                                {b.reference}
                              </span>
                              <span className="text-[0.68rem] text-slate-500 font-mono">
                                {b.tourCode || resolveTourCode(b)}
                                {b.isAdvisorBooking ? ' · Advisor B2B' : ' · Direct'}
                              </span>
                              <span className="text-[0.65rem] text-slate-400 block tabular-nums">
                                {new Date(b.createdAt).toLocaleDateString()}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <span className="font-semibold text-slate-900 dark:text-white block">
                                {b.leadName}
                              </span>
                              {b.isAdvisorBooking ? (
                                <div className="mt-0.5 space-y-0.5">
                                  <span className="text-[0.68rem] text-slate-700 dark:text-slate-300 font-medium flex items-center gap-1">
                                    <Building2 className="size-3 text-slate-400" />
                                    {b.advisorDetails?.agencyName}
                                  </span>
                                  <span className="text-[0.65rem] text-slate-500 block">
                                    Advisor: {b.advisorDetails?.advisorName}
                                  </span>
                                </div>
                              ) : (
                                <span className="text-[0.68rem] text-slate-500 block">
                                  {b.leadEmail} · {b.leadPhone}
                                </span>
                              )}
                              {b.dietaryNotes && (
                                <span className="text-[0.68rem] text-amber-700 dark:text-amber-400 block mt-0.5">
                                  Dietary: {b.dietaryNotes}
                                </span>
                              )}
                              {b.specialRequests && (
                                <span className="text-[0.68rem] text-slate-500 block mt-0.5 line-clamp-1">
                                  Note: {b.specialRequests}
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <span className="font-semibold text-slate-900 dark:text-white line-clamp-1">
                                {b.tourTitle}
                              </span>
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                              {b.departureDate}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              <span className="block font-semibold tabular-nums text-slate-900 dark:text-white">
                                {b.guests} pax
                              </span>
                              {(() => {
                                const isDay =
                                  tours.find((t) => t.slug === b.tourSlug || t.id === b.tourId)?.tour_type === 'day' ||
                                  b.tourTitle.toLowerCase().includes('day') ||
                                  b.tourSlug.includes('day');
                                return isDay ? (
                                  <span className="block text-[0.65rem] text-emerald-700 dark:text-emerald-400">
                                    Day Excursion (No Rooming)
                                  </span>
                                ) : null;
                              })()}
                              {perms.canDispatchFinance ? (
                                <>
                                  <span className="text-[0.68rem] text-slate-500 tabular-nums block">
                                    Gross: {formatPrice(b.totalPriceCents, b.currency)}
                                  </span>
                                  {b.isAdvisorBooking && (
                                    <div className="text-[0.65rem] tabular-nums">
                                      <span className="text-slate-700 dark:text-slate-300 font-medium block">
                                        {b.advisorDetails?.commissionRatePercent}% Comm:{' '}
                                        {formatPrice(b.advisorDetails?.commissionAmountCents || 0, b.currency)}
                                      </span>
                                      <span className="text-slate-500 font-mono block">
                                        Net: {formatPrice(b.advisorDetails?.netOperatorAmountCents || 0, b.currency)}
                                      </span>
                                    </div>
                                  )}
                                </>
                              ) : (
                                <span className="text-[0.65rem] text-slate-400 block">
                                  Financials · Admin only
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              <span
                                className={`text-xs font-semibold capitalize block ${
                                  b.paymentStatus === 'paid'
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : b.paymentStatus === 'deposit_paid'
                                    ? 'text-amber-700 dark:text-amber-400'
                                    : 'text-slate-500'
                                }`}
                              >
                                {b.paymentStatus.replace('_', ' ')}
                              </span>

                              {b.isAdvisorBooking && perms.canDispatchFinance && (
                                <div className="mt-1.5">
                                  {b.advisorDetails?.financeNotified ? (
                                    <span className="text-[0.65rem] font-medium text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1">
                                      <Check className="size-3" /> Finance Audited
                                    </span>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setFinanceModalBooking(b);
                                        setFinanceNotes('');
                                      }}
                                      className="inline-flex items-center gap-1 rounded-md bg-amber-600 hover:bg-amber-700 text-white px-2 py-1 text-[0.65rem] font-semibold transition-colors cursor-pointer"
                                      title="Dispatch notification to finance department"
                                    >
                                      <Bell className="size-2.5" /> Notify Finance
                                    </button>
                                  )}
                                </div>
                              )}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              <span
                                className={`text-xs font-semibold capitalize ${
                                  b.status === 'confirmed'
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : b.status === 'cancelled'
                                    ? 'text-red-600 dark:text-red-400'
                                    : 'text-amber-700 dark:text-amber-400'
                                }`}
                              >
                                {b.status}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right whitespace-nowrap">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setManifestFeedback(null);
                                    setManifestModalBooking(b);
                                  }}
                                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 px-2 py-1 text-[0.68rem] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                  title="View & Print Passenger Manifest"
                                >
                                  <Users className="size-3" />
                                  <span>Manifest</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() =>
                                    setTripModal({
                                      tourSlug: b.tourSlug,
                                      tourTitle: b.tourTitle,
                                      departureDate: b.departureDate,
                                      suggestedGuide: b.assignedGuide,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 px-2 py-1 text-[0.68rem] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                  title="Hotels, meeting point and guide"
                                >
                                  <MapPin className="size-3" />
                                  <span>Trip details</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => setVoucherModalBooking(b)}
                                  className="inline-flex items-center gap-1 rounded-md bg-slate-900 dark:bg-slate-700 text-white px-2 py-1 text-[0.68rem] font-semibold hover:opacity-90 cursor-pointer"
                                  title={b.isAdvisorBooking ? 'Voucher without prices' : 'Voucher with payments'}
                                >
                                  <Printer className="size-3" />
                                  <span>Voucher</span>
                                </button>

                                {/* Confirm / Cancel (Paid cancellations locked to Master Admin) */}
                                {canToggleStatus ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const newStatus = b.status === 'confirmed' ? 'cancelled' : 'confirmed';
                                      updateBooking(b.reference, { status: newStatus });
                                    }}
                                    className="rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-1 text-[0.68rem] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                                  >
                                    {b.status === 'confirmed' ? 'Cancel' : 'Confirm'}
                                  </button>
                                ) : (
                                  <span
                                    title="Cancelling paid bookings requires Master Admin approval"
                                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-800 px-2 py-1 text-[0.65rem] text-slate-400"
                                  >
                                    <Lock className="size-2.5" />
                                    Paid
                                  </span>
                                )}

                                {/* Payment Override — Master Admin Supervisor Only */}
                                {perms.canModifyPayments && (
                                  <button
                                    type="button"
                                    onClick={() => setPaymentsBooking(b)}
                                    className="rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-1 text-[0.68rem] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                                  >
                                    Payments
                                  </button>
                                )}

                                {/* Operational Notes Editor (Always available to Ops) */}
                                <button
                                  type="button"
                                  onClick={() => openEditBookingModal(b)}
                                  className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                  title="Edit Dietary & Operational Notes"
                                >
                                  <Edit2 className="size-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 3: INQUIRIES & CUSTOM REQUESTS PIPELINE                    */}
          {/* ============================================================== */}
          {activeTab === 'inquiries' && (
            <div className="space-y-6">
              {/* Filter Bar */}
              <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                <div className="relative flex-1 max-w-md">
                  <Search className="absolute left-3 top-2.5 size-4 text-slate-400" />
                  <input
                    type="text"
                    value={inquirySearch}
                    onChange={(e) => setInquirySearch(e.target.value)}
                    placeholder="Filter inquiries by name, email, destination..."
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-9 pr-3 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-400"
                  />
                </div>

                <div className="flex items-center gap-2.5">
                  <select
                    value={inquiryStatusFilter}
                    onChange={(e) => setInquiryStatusFilter(e.target.value)}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-medium text-foreground"
                  >
                    <option value="All">All Inquiries</option>
                    <option value="new">New</option>
                    <option value="contacted">Contacted</option>
                    <option value="quoted">Quoted</option>
                    <option value="booked">Booked</option>
                    <option value="archived">Archived</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => setShowAddInquiryModal(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-white px-3.5 py-2 text-xs font-semibold text-white dark:text-slate-900 hover:opacity-90 transition-opacity cursor-pointer"
                  >
                    <Plus className="size-3.5" />
                    New Request
                  </button>
                </div>
              </div>

              {/* Inquiries Grid */}
              <div className="grid gap-4 md:grid-cols-2">
                {filteredInquiries.map((inq) => (
                  <div
                    key={inq.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between space-y-4"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2 text-xs">
                        <span
                          className={`font-semibold capitalize ${
                            inq.status === 'new'
                              ? 'text-red-600 dark:text-red-400'
                              : inq.status === 'quoted'
                              ? 'text-amber-700 dark:text-amber-400'
                              : inq.status === 'booked'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-slate-500'
                          }`}
                        >
                          {inq.status}
                        </span>
                        <span className="text-[0.7rem] text-slate-400 tabular-nums">
                          {new Date(inq.createdAt).toLocaleDateString()}
                        </span>
                      </div>

                      <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                        {inq.name}
                      </h3>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mb-2">
                        <span>{inq.email}</span> · <span>{inq.phone || 'No phone'}</span>
                      </div>

                      {inq.destination && (
                        <div className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-2 flex items-center gap-1.5">
                          <MapPin className="size-3.5 text-slate-400" />
                          <span>
                            {inq.destination} {inq.travelDate ? `(${inq.travelDate})` : ''}
                          </span>
                        </div>
                      )}

                      <p className="text-xs text-slate-700 dark:text-slate-300 border-l-2 border-slate-200 dark:border-slate-700 pl-3 py-1 leading-relaxed">
                        {inq.message}
                      </p>

                      {inq.internalNotes && (
                        <p className="mt-3 text-[0.72rem] text-slate-500 dark:text-slate-400">
                          <strong className="text-slate-700 dark:text-slate-200">Dispatch note:</strong>{' '}
                          {inq.internalNotes}
                        </p>
                      )}
                    </div>

                    {/* Inquiry Status Actions */}
                    <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-[0.72rem] text-slate-500">
                        Assigned:{' '}
                        <strong className="text-slate-800 dark:text-slate-200">
                          {inq.assignedStaff || 'Unassigned'}
                        </strong>
                      </span>

                      <div className="flex items-center gap-1.5">
                        <select
                          value={inq.status}
                          onChange={(e) =>
                            updateInquiry(inq.id, { status: e.target.value as Inquiry['status'] })
                          }
                          className="rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-1 text-[0.7rem] font-medium text-foreground"
                        >
                          <option value="new">New</option>
                          <option value="contacted">Contacted</option>
                          <option value="quoted">Quoted</option>
                          <option value="booked">Booked</option>
                          <option value="archived">Archived</option>
                        </select>

                        <button
                          type="button"
                          onClick={() => setSelectedInquiry(inq)}
                          className="rounded-md border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-[0.7rem] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          Add Note
                        </button>

                        {/* Delete Inquiry — Master Admin Supervisor Only */}
                        {perms.canDeleteInquiries && (
                          confirmDeleteInqId === inq.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  deleteInquiry(inq.id);
                                  setConfirmDeleteInqId(null);
                                }}
                                className="rounded-md bg-red-600 px-2 py-1 text-[0.68rem] font-semibold text-white hover:bg-red-700 cursor-pointer"
                              >
                                Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteInqId(null)}
                                className="rounded-md border border-slate-300 dark:border-slate-700 px-2 py-1 text-[0.68rem] text-slate-600 dark:text-slate-300 cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteInqId(inq.id)}
                              className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                              title="Delete Inquiry (Admin only)"
                            >
                              <Trash2 className="size-3.5" />
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 4: GUIDES & DISPATCH ROSTER                                */}
          {/* ============================================================== */}
          {activeTab === 'guides' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
                <div>
                  <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
                    Licensed Guides Roster
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Direct operator team certified by the Ministry of Culture & Tourism. Update field availability in real time.
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {guides.map((g) => (
                  <div
                    key={g.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="font-mono text-[0.68rem] font-semibold text-slate-500">
                          {g.licenseNo}
                        </span>
                        <select
                          value={g.status}
                          onChange={(e) =>
                            updateGuide(g.id, { status: e.target.value as Guide['status'] })
                          }
                          aria-label={`Availability status for ${g.name}`}
                          className={`rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-0.5 text-[0.68rem] font-semibold cursor-pointer ${
                            g.status === 'available'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : g.status === 'on_tour'
                              ? 'text-sky-700 dark:text-sky-400'
                              : 'text-slate-500'
                          }`}
                        >
                          <option value="available">Available</option>
                          <option value="on_tour">On Tour</option>
                          <option value="unavailable">Unavailable</option>
                        </select>
                      </div>

                      <h4 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                        {g.name}
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-1">
                        {g.speciality}
                      </p>

                      <p className="mt-2.5 text-[0.7rem] text-slate-600 dark:text-slate-400">
                        {g.languages.join(' · ')}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-slate-200 dark:border-slate-800 text-[0.7rem] text-slate-500 space-y-1">
                      <div className="flex items-center gap-1.5">
                        <Phone className="size-3 text-slate-400" />
                        <span className="font-mono tabular-nums">{g.phone}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Mail className="size-3 text-slate-400" />
                        <span className="truncate">{g.email}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* ============================================================== */}
      {/* MODAL 1: DEPARTURE PASSENGER MANIFEST                          */}
      {/* ============================================================== */}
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
                  <table className="w-full text-left text-xs">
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

      {/* ============================================================== */}
      {/* MODAL 2: ADD NEW DEPARTURE                                     */}
      {/* ============================================================== */}
      {showAddDepModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="relative w-full max-w-lg rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-2xl my-8">
            <button
              type="button"
              onClick={() => setShowAddDepModal(false)}
              className="absolute right-4 top-4 rounded-md p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              <X className="size-5" />
            </button>

            <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white mb-1">
              Schedule New Tour Departure
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
              Add a departure date to the live reservation calendar.
            </p>

            <form onSubmit={handleCreateDeparture} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Select Tour</label>
                <select
                  required
                  value={newDepTourId}
                  onChange={(e) => {
                    setNewDepTourId(e.target.value);
                    const chosen = tours.find((t) => t.id === e.target.value);
                    if (chosen) {
                      setNewDepPrice(Math.round(chosen.price_cents / 100));
                      if (chosen.tour_type === 'day' || chosen.days === 1) {
                        setNewDepCapacity(Math.min(12, newDepCapacity));
                      }
                    }
                  }}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2.5 text-foreground font-medium"
                >
                  {tours.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title} ({t.tour_type === 'day' ? 'Day Tour' : `${t.days} Days`})
                    </option>
                  ))}
                </select>
              </div>

              {(() => {
                const chosen = tours.find((t) => t.id === newDepTourId);
                const isDay = chosen?.tour_type === 'day' || chosen?.days === 1;
                return (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        {isDay ? 'Excursion Date' : 'Start Date'}
                      </label>
                      <input
                        type="date"
                        required
                        value={newDepStartDate}
                        onChange={(e) => {
                          setNewDepStartDate(e.target.value);
                          if (isDay) setNewDepEndDate(e.target.value);
                        }}
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2 text-foreground font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        {isDay ? 'End Date (Same Day)' : 'End Date'}
                      </label>
                      <input
                        type="date"
                        required
                        disabled={isDay}
                        value={isDay ? newDepStartDate : newDepEndDate}
                        onChange={(e) => setNewDepEndDate(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2 text-foreground font-mono disabled:opacity-60"
                      />
                    </div>
                  </div>
                );
              })()}

              <div className={`grid ${perms.canModifyPayments ? 'grid-cols-3' : 'grid-cols-2'} gap-3`}>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Max Capacity
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={(() => {
                      const chosen = tours.find((t) => t.id === newDepTourId);
                      return chosen?.tour_type === 'day' || chosen?.days === 1 ? 12 : 24;
                    })()}
                    value={newDepCapacity}
                    onChange={(e) => setNewDepCapacity(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2 text-foreground tabular-nums"
                  />
                </div>
                {perms.canModifyPayments && (
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Price (€ / Pax)
                    </label>
                    <input
                      type="number"
                      min={10}
                      value={newDepPrice}
                      onChange={(e) => setNewDepPrice(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2 text-foreground font-mono tabular-nums"
                    />
                  </div>
                )}
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Status</label>
                  <select
                    value={newDepStatus}
                    onChange={(e) => setNewDepStatus(e.target.value as Departure['status'])}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2 text-foreground font-medium"
                  >
                    <option value="guaranteed">Guaranteed</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="filling_fast">Filling Fast</option>
                    <option value="sold_out">Sold Out</option>
                  </select>
                </div>
              </div>

              {!perms.canModifyPayments && (
                <p className="text-[0.68rem] text-slate-500">
                  Departure pricing automatically inherits the Master Admin catalog tariff.
                </p>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Lead Guide</label>
                  <select
                    value={newDepGuide}
                    onChange={(e) => setNewDepGuide(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2 text-foreground"
                  >
                    {guides.map((g) => (
                      <option key={g.id} value={g.name}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Vehicle / Transport
                  </label>
                  <input
                    type="text"
                    value={newDepVehicle}
                    onChange={(e) => setNewDepVehicle(e.target.value)}
                    placeholder="e.g. Mercedes Sprinter VIP"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2 text-foreground"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Operations Notes
                </label>
                <input
                  type="text"
                  value={newDepNotes}
                  onChange={(e) => setNewDepNotes(e.target.value)}
                  placeholder="e.g. Audio headsets reserved, hotel block confirmed..."
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2 text-foreground"
                />
              </div>

              <div className="pt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddDepModal(false)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 dark:bg-white px-5 py-2 font-semibold text-white dark:text-slate-900 hover:opacity-90 cursor-pointer"
                >
                  Schedule Departure
                </button>
              </div>
            </form>
          </div>
        </div>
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
      {/* MODAL 4: INQUIRY NOTE / DISPATCH                               */}
      {/* ============================================================== */}
      {selectedInquiry && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <div className="relative w-full max-w-md rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl">
            <button
              type="button"
              onClick={() => setSelectedInquiry(null)}
              className="absolute right-4 top-4 rounded-md p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="size-5" />
            </button>

            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-1">
              Add Dispatch Note to Inquiry
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Inquiry from {selectedInquiry.name} ({selectedInquiry.email})
            </p>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Assigned Staff
                </label>
                <input
                  type="text"
                  defaultValue={selectedInquiry.assignedStaff || 'Atlas Dispatch'}
                  id="inq-staff-input"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2 text-foreground"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Internal Operations Note
                </label>
                <textarea
                  rows={3}
                  defaultValue={selectedInquiry.internalNotes || ''}
                  id="inq-notes-input"
                  placeholder="Notes on client requirements, quotation status, guide suggestions..."
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2 text-foreground"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedInquiry(null)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-1.5 font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const staff = (document.getElementById('inq-staff-input') as HTMLInputElement)?.value;
                    const notes = (document.getElementById('inq-notes-input') as HTMLTextAreaElement)?.value;
                    updateInquiry(selectedInquiry.id, {
                      assignedStaff: staff,
                      internalNotes: notes,
                    });
                    setSelectedInquiry(null);
                  }}
                  className="rounded-lg bg-slate-900 dark:bg-white px-4 py-1.5 font-semibold text-white dark:text-slate-900 hover:opacity-90 cursor-pointer"
                >
                  Save Note
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 5: ADD INQUIRY MANUAL                                    */}
      {/* ============================================================== */}
      {showAddInquiryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <div className="relative w-full max-w-md rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl">
            <button
              type="button"
              onClick={() => setShowAddInquiryModal(false)}
              className="absolute right-4 top-4 rounded-md p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="size-5" />
            </button>

            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-1">
              Record Custom Tour Inquiry
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Enter inquiry details from phone call, email, or partner request.
            </p>

            <form onSubmit={handleCreateInquiry} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Client Name
                </label>
                <input
                  type="text"
                  required
                  value={newInqName}
                  onChange={(e) => setNewInqName(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2 text-foreground"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={newInqEmail}
                    onChange={(e) => setNewInqEmail(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2 text-foreground"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Phone</label>
                  <input
                    type="text"
                    value={newInqPhone}
                    onChange={(e) => setNewInqPhone(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2 text-foreground"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Requested Destination / Route
                </label>
                <input
                  type="text"
                  value={newInqDest}
                  onChange={(e) => setNewInqDest(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2 text-foreground"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Requirements / Inquiry
                </label>
                <textarea
                  rows={3}
                  required
                  value={newInqMsg}
                  onChange={(e) => setNewInqMsg(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2 text-foreground"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddInquiryModal(false)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-1.5 font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 dark:bg-white px-4 py-1.5 font-semibold text-white dark:text-slate-900 hover:opacity-90 cursor-pointer"
                >
                  Save Inquiry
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
                <table className="w-full text-left text-xs">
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
