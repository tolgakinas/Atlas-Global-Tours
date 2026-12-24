import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { PanelNav, usePanelSections } from '../components/PanelNav';
import {
  Layers,
  Calendar,
  Users,
  CheckCircle,
  Plus,
  Trash2,
  Image as ImageIcon,
  FileText,
  Settings,
  Sparkles,
  Check,
  X,
  ExternalLink,
  Briefcase,
  AlertCircle,
  Printer,
  Star,
  Bed,
  Tag,
  BellRing,
  LayoutDashboard,
  Lock,
  Menu,
  UserCog,
  Download,
} from 'lucide-react';
import { DESTINATION_REGIONS, Tour, TourDay } from '../data/toursData';
import { useTours, SiteContent } from '../context/ToursContext';
import { calculateDayTourPricing, DAY_TOUR_GROUP_TIERS } from '../utils/dayTourPricing';
import { useCurrency } from '../context/CurrencyContext';
import { useAuth, Booking } from '../context/AuthContext';
import {
  TikTokIcon,
  LinkedInIcon,
  FacebookIcon,
  InstagramIcon,
  PinterestIcon,
  XIcon,
  YouTubeIcon,
} from '../components/Footer';
import { AdminEmailDiagnosticsCard } from '../components/AdminEmailDiagnosticsCard';
import { useReviews } from '../context/ReviewsContext';
import { useBookingSync } from '../utils/useBookingSync';
import { AdvisorClientVoucher } from '../components/AdvisorClientVoucher';
import { AdvisorsPanel } from '../components/admin/AdvisorsPanel';
import { commissionState } from '../utils/advisorMoney';
import { AdminSoroJournalPanel } from '../components/AdminSoroJournalPanel';
import { AdminMediaLibraryCard } from '../components/AdminMediaLibraryCard';
import { AdminTeamRolesCard } from '../components/AdminTeamRolesCard';
import { DeparturePricingManager } from '../components/DeparturePricingManager';
import { followBasePrice } from '../utils/departurePricing';
import { loadAdminSite, type AdminSiteData, type SaveResult } from '../utils/siteData';
import { SalesOverview } from '../components/admin/SalesOverview';
import { ReviewsPanel } from '../components/admin/ReviewsPanel';
import { RemindersPanel } from '../components/admin/RemindersPanel';
import { PromoCodesPanel } from '../components/admin/PromoCodesPanel';
import { ToursPanel } from '../components/admin/ToursPanel';
import { OldEdits } from '../components/admin/OldEdits';
import { Empty, PRIMARY, SECONDARY } from '../components/ops/OpsUi';
import { AdminCockpitGate, type VerifiedAdminSession } from '../components/AdminCockpitGate';
import { clearAdminSessionToken } from '../utils/adminSession';
import { printBookingManifest, downloadBookingManifest } from '../utils/manifestPrint';

interface AdminPageProps {
  onSelectTour: (slug: string) => void;
  onNavigate: (path: string) => void;
}

type AdminSectionId =
  | 'overview'
  | 'tours'
  | 'media'
  | 'site_content'
  | 'blog'
  | 'promo_codes'
  | 'reminders'
  | 'advisor_bookings'
  | 'reviews'
  | 'team_access'
  | 'settings';

const SECTION_TITLES: Record<AdminSectionId, string> = {
  overview: 'Sales and payments',
  tours: 'Tours',
  media: 'Media & Image Library',
  site_content: 'Homepage and contact details',
  blog: 'Journal & Soro Dispatches',
  promo_codes: 'Promo codes',
  reminders: 'Reminder emails',
  advisor_bookings: 'Advisors & Finance',
  reviews: 'Reviews',
  team_access: 'Team & Access Control',
  settings: 'System & Email',
};

const IDLE_LOCK_MS = 30 * 60 * 1000; // 30 minutes inactivity lock

const symbolOf = (tour: Tour) => (tour.currency?.toUpperCase() === 'EUR' ? '€' : '$');

export const AdminPage: React.FC<AdminPageProps> = ({ onSelectTour, onNavigate }) => {
  const {
    editableTours: tours,
    tourChanges,
    siteContent: savedContent,
    saveTour,
    removeTour,
    undoTourChanges,
    saveSiteContent,
    showAdminSite,
  } = useTours();

  const { formatPrice } = useCurrency();
  const {
    bookings,
    desk,
    refreshFromDatabase,
    logout,
  } = useAuth();

  const { showAdminReviews } = useReviews();

  // High-Security Separate Master Cockpit Session State
  const [cockpitSession, setCockpitSession] = useState<VerifiedAdminSession | null>(null);
  const [lockedNotice, setLockedNotice] = useState<string | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Saved changes, drafts and waiting reviews, as the server has them
  const [site, setSite] = useState<AdminSiteData | null>(null);
  const [siteProblem, setSiteProblem] = useState(false);
  const loadSite = useCallback(async () => {
    const data = await loadAdminSite();
    setSiteProblem(!data);
    if (!data) return;
    setSite(data);
    showAdminSite(data);
    showAdminReviews(data.reviews);
  }, [showAdminSite, showAdminReviews]);
  useEffect(() => {
    if (cockpitSession) void loadSite();
  }, [cockpitSession, loadSite]);

  // Texts typed but not saved yet
  const [contentEdits, setContentEdits] = useState<Partial<SiteContent>>({});
  const [contentError, setContentError] = useState('');
  const [saving, setSaving] = useState(false);
  const siteContent: SiteContent = { ...savedContent, ...contentEdits };
  const updateSiteContent = (updated: Partial<SiteContent>) => setContentEdits((prev) => ({ ...prev, ...updated }));
  const hasContentEdits = Object.entries(contentEdits).some(([key, value]) => value !== savedContent[key as keyof SiteContent]);

  // Admin Workspace Section
  const [activeTab, setActiveTab, steps] = usePanelSections<AdminSectionId>('overview');

  useBookingSync(cockpitSession !== null);

  const handleCockpitAuthorized = useCallback(
    (session: VerifiedAdminSession) => {
      setLockedNotice(null);
      setCockpitSession(session);
      void refreshFromDatabase();
    },
    [refreshFromDatabase]
  );

  const handleLockCockpit = useCallback(
    async (reason?: string) => {
      const currentMethod = cockpitSession?.method;
      await clearAdminSessionToken();
      if (currentMethod === 'google') {
        await logout();
      }
      setCockpitSession(null);
      setMobileNavOpen(false);
      setLockedNotice(reason || 'Master Cockpit locked. Sign in again to resume.');
    },
    [cockpitSession?.method, logout]
  );

  // Auto-lock Master Cockpit after 30 minutes of inactivity
  useEffect(() => {
    if (!cockpitSession) return;
    let timerId = window.setTimeout(() => {
      void handleLockCockpit('Session automatically locked after 30 minutes of inactivity.');
    }, IDLE_LOCK_MS);

    const resetIdleTimer = () => {
      window.clearTimeout(timerId);
      timerId = window.setTimeout(() => {
        void handleLockCockpit('Session automatically locked after 30 minutes of inactivity.');
      }, IDLE_LOCK_MS);
    };

    const events: Array<keyof WindowEventMap> = ['pointerdown', 'keydown', 'scroll'];
    events.forEach((evt) => window.addEventListener(evt, resetIdleTimer, { passive: true }));
    return () => {
      window.clearTimeout(timerId);
      events.forEach((evt) => window.removeEventListener(evt, resetIdleTimer));
    };
  }, [cockpitSession, handleLockCockpit]);

  const [manifestModalBooking, setManifestModalBooking] = useState<Booking | null>(null);
  const [adminManifestFeedback, setAdminManifestFeedback] = useState<string | null>(null);
  const [adminPrintingManifest, setAdminPrintingManifest] = useState(false);
  const [voucherModalBooking, setVoucherModalBooking] = useState<Booking | null>(null);
  const advisorsUnpaid = useMemo(
    () => bookings.filter((b) => b.isAdvisorBooking && commissionState(b) === 'expected').length,
    [bookings]
  );

  // Modals state
  const [editingTour, setEditingTour] = useState<Tour | null>(null);
  const [isNewTourModal, setIsNewTourModal] = useState(false);
  const [pricingTour, setPricingTour] = useState<Tour | null>(null);
  const [tourError, setTourError] = useState('');

  // Success Notification banner
  const [saveBanner, setSaveBanner] = useState('');
  const [bannerOk, setBannerOk] = useState(true);

  const bannerTimer = useRef(0);
  const triggerBanner = (msg: string, ok = true) => {
    setBannerOk(ok);
    setSaveBanner(msg);
    window.clearTimeout(bannerTimer.current);
    if (ok) bannerTimer.current = window.setTimeout(() => setSaveBanner(''), 5000);
  };

  /** Runs a save and says how it ended. */
  const runSave = async (action: Promise<SaveResult>, done: string) => {
    const result = await action;
    triggerBanner(result.ok ? done : result.error || 'This could not be saved.', result.ok);
  };

  const handleSaveTour = async (tour: Tour, close: () => void) => {
    setSaving(true);
    setTourError('');
    const before = tours.find((t) => t.id === tour.id);
    const result = await saveTour({
      ...tour,
      departuresList: followBasePrice(tour.departuresList || [], before?.price_cents ?? tour.price_cents, tour.price_cents),
    });
    setSaving(false);
    if (!result.ok) {
      setTourError(result.error || 'This could not be saved.');
      return;
    }
    triggerBanner(`“${tour.title}” is saved.`);
    close();
  };

  const startNewTour = () => {
    const id = `tour-${crypto.randomUUID().slice(0, 8)}`;
    // It starts off the website, so an unfinished tour never shows.
    const blankTour: Tour = {
      id,
      slug: `new-tour-${id.slice(5)}`,
      title: '',
      code: '',
      summary: '',
      description: '',
      hero_image: '',
      gallery: [],
      days: 7,
      nights: 6,
      price_cents: 0,
      deposit_cents: 0,
      currency: 'USD',
      min_pax: 1,
      max_pax: 12,
      difficulty: 'Moderate',
      continent: 'Europe',
      region: 'Istanbul & Marmara',
      place: '',
      themes: [],
      countries: ['Türkiye'],
      includes: [],
      excludes: [],
      adventure_level: 3,
      culture_level: 3,
      relaxation_level: 3,
      is_featured: false,
      is_published: false,
      tour_type: 'multi_day',
      duration_hours: null,
      meeting_point: '',
      activity_level: 'Moderate',
      travel_style: 'Small Group',
      best_time: '',
      meals_breakfasts: 0,
      meals_lunches: 0,
      meals_dinners: 0,
      single_supplement_percent: 15,
      single_supplement_cents: null,
      double_room_supplement_percent: 0,
      twin_room_supplement_percent: 0,
      room_policy_notes: {},
      daysList: [{ id: 'day-1', tour_id: id, day_number: 1, title: '', body: '' }],
      departuresList: [],
    };

    setTourError('');
    setEditingTour(blankTour);
    setIsNewTourModal(true);
  };

  const openInquiries = desk.inquiries.filter((i) => ['new', 'contacted', 'quoted'].includes(i.status)).length;
  const pendingReviews = site?.reviews.filter((x) => x.status === 'pending').length || 0;
  // The media library, journal and email settings need the Node server, which the live site does not run.
  const fullServer = Boolean(cockpitSession?.fullServer);
  const siteMissing = (
    <Empty>{siteProblem ? 'This could not be loaded. Please check your connection and try again.' : 'Loading...'}</Empty>
  );

  // Separate High-Security Gate: never render admin workspace until server-verified
  if (!cockpitSession) {
    return (
      <AdminCockpitGate
        onAuthorized={handleCockpitAuthorized}
        onNavigate={onNavigate}
        lockedNotice={lockedNotice}
      />
    );
  }

  const navGroups: Array<{
    label: string;
    items: Array<{
      id: AdminSectionId;
      label: string;
      icon: React.ReactNode;
      count?: number;
    }>;
  }> = [
    {
      label: 'Business',
      items: [
        { id: 'overview', label: 'Sales and payments', icon: <LayoutDashboard className="size-4" /> },
        { id: 'promo_codes', label: 'Promo codes', icon: <Tag className="size-4" /> },
        { id: 'reminders', label: 'Reminder emails', icon: <BellRing className="size-4" /> },
        { id: 'reviews', label: 'Reviews', icon: <Star className="size-4" />, count: pendingReviews || undefined },
        {
          id: 'advisor_bookings',
          label: 'Advisors and finance',
          icon: <Briefcase className="size-4" />,
          count: advisorsUnpaid || undefined,
        },
      ],
    },
    {
      label: 'Website',
      items: [
        { id: 'tours', label: 'Tours', icon: <Layers className="size-4" />, count: tours.length },
        { id: 'site_content', label: 'Homepage and contact', icon: <Sparkles className="size-4" /> },
        ...(fullServer
          ? [
              { id: 'media' as const, label: 'Media library', icon: <ImageIcon className="size-4" /> },
              { id: 'blog' as const, label: 'Journal', icon: <FileText className="size-4" /> },
            ]
          : []),
      ],
    },
    {
      label: 'Access',
      items: [
        { id: 'team_access', label: 'Team and access', icon: <UserCog className="size-4" /> },
        ...(fullServer ? [{ id: 'settings' as const, label: 'Email', icon: <Settings className="size-4" /> }] : []),
      ],
    },
  ];

  const selectSection = (id: AdminSectionId) => {
    setActiveTab(id);
    setSaveBanner('');
    setMobileNavOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col justify-between bg-slate-950 text-slate-200">
      <div>
        {/* Cockpit Brand Header */}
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
              Master Cockpit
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
                {group.label === 'Business' && (
                  <button
                    type="button"
                    onClick={() => onNavigate('/operations')}
                    className="w-full flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-400 hover:bg-slate-900 hover:text-slate-100 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <Calendar className="size-4" />
                      <span className="truncate">Operations Desk</span>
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
          <p className="text-xs font-semibold text-white truncate">{cockpitSession.displayName}</p>
          <p className="text-[0.7rem] text-slate-400 truncate">
            {cockpitSession.email || 'Master Passcode Session'} ·{' '}
            <span className="capitalize">{cockpitSession.role}</span>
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
            onClick={() => void handleLockCockpit()}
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
          <aside className="relative z-10 w-68 max-w-[82vw] h-full border-r border-slate-800">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Master Cockpit Viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Contextual Breadcrumb Bar */}
        <header className="sticky top-0 z-30 h-16 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm px-5 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open cockpit menu"
              className="lg:hidden inline-flex size-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
            >
              <Menu className="size-4" />
            </button>
            <PanelNav onNavigate={onNavigate} steps={steps} />
            <div className="flex items-center gap-2 text-xs sm:text-sm truncate">
              <span className="text-slate-400 dark:text-slate-500 hidden sm:inline">
                Master Cockpit
              </span>
              <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">/</span>
              <span className="font-semibold text-slate-900 dark:text-white truncate">
                {SECTION_TITLES[activeTab]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => void handleLockCockpit()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Lock className="size-3.5" />
              <span className="hidden sm:inline">Lock Cockpit</span>
            </button>
          </div>
        </header>

        {/* Main Content Workspace */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1600px] w-full mx-auto">
          {/* Save Banner Alert */}
          {saveBanner && (
            <div
              role="status"
              className={`mb-6 rounded-lg border px-4 py-3 text-xs font-medium flex items-center justify-between gap-3 ${
                bannerOk
                  ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200'
                  : 'border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-200'
              }`}
            >
              <span className="flex items-center gap-2">
                {bannerOk ? <CheckCircle className="size-4 shrink-0" /> : <AlertCircle className="size-4 shrink-0" />}
                {saveBanner}
              </span>
              <button
                type="button"
                onClick={() => setSaveBanner('')}
                className="cursor-pointer p-0.5 hover:opacity-75"
              >
                <X className="size-4" />
              </button>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB: MASTER OVERVIEW                                           */}
          {/* ============================================================== */}
          {siteProblem && (
            <div role="alert" className="mb-6 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs text-red-800 dark:text-red-200">
              The saved changes could not be loaded, so please do not edit yet.
              <button type="button" onClick={() => void loadSite()} className={SECONDARY}>
                Try again
              </button>
            </div>
          )}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <OldEdits />
              <SalesOverview
                bookings={bookings}
                pendingReviews={pendingReviews}
                openInquiries={openInquiries}
                onOpenReviews={() => selectSection('reviews')}
                onOpenOperations={() => onNavigate('/operations')}
              />
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB: MEDIA & IMAGE LIBRARY (DEDICATED TOP-LEVEL WORKSPACE)     */}
          {/* ============================================================== */}
          {activeTab === 'media' && <AdminMediaLibraryCard onBanner={triggerBanner} />}

          {/* ============================================================== */}
          {/* TAB: TEAM ACCOUNTS & ROLE ACCESS (DEDICATED TOP-LEVEL VIEW)    */}
          {/* ============================================================== */}
          {activeTab === 'team_access' && (
            <AdminTeamRolesCard
              onBanner={triggerBanner}
              currentOperatorUid={cockpitSession.uid}
            />
          )}

          {/* ============================================================== */}
          {/* TAB: PROMO CODES MANAGEMENT & GENERATOR                        */}
          {/* ============================================================== */}
          {activeTab === 'reminders' && <RemindersPanel onBanner={triggerBanner} />}
          {activeTab === 'promo_codes' && (
            site ? <PromoCodesPanel promos={site.promos} bookings={bookings} onChanged={loadSite} onBanner={triggerBanner} /> : siteMissing
          )}

          {/* ============================================================== */}
          {/* TAB 1: TOURS & TRIPS CMS                                      */}
          {/* ============================================================== */}
          {activeTab === 'tours' &&
            (site ? (
              <ToursPanel
                tours={tours}
                changes={tourChanges}
                onNew={startNewTour}
                onEdit={(t) => {
                  setTourError('');
                  setEditingTour(t);
                  setIsNewTourModal(false);
                }}
                onPrices={(t) => {
                  setTourError('');
                  setPricingTour(t);
                }}
                onView={onSelectTour}
                run={runSave}
                saveTour={saveTour}
                removeTour={removeTour}
                undoTourChanges={undoTourChanges}
              />
            ) : (
              siteMissing
            ))}

        {/* ============================================================== */}
        {/* TAB 3: HOMEPAGE & BRAND CONTENT CMS                            */}
        {/* ============================================================== */}
        {activeTab === 'site_content' && (
          <div className="mt-6 space-y-8 max-w-4xl">
            <div className="rounded-xl border border-border bg-card p-6 shadow-xs space-y-6">
              <h3 className="font-display text-lg font-bold text-foreground border-b border-border pb-3">
                Hero Section Copy & Video
              </h3>

              <div className="space-y-4 text-xs">
                <div>
                  <label className="block uppercase font-bold text-muted-foreground mb-1">
                    Announcement / Eyebrow Tagline
                  </label>
                  <input
                    type="text"
                    value={siteContent.heroTagline}
                    onChange={(e) => updateSiteContent({ heroTagline: e.target.value })}
                    className="w-full rounded-md border border-input bg-background p-2.5 text-foreground font-medium"
                  />
                </div>

                <div>
                  <label className="block uppercase font-bold text-muted-foreground mb-1">
                    Main Hero Headline
                  </label>
                  <input
                    type="text"
                    value={siteContent.heroHeadline}
                    onChange={(e) => updateSiteContent({ heroHeadline: e.target.value })}
                    className="w-full rounded-md border border-input bg-background p-2.5 text-foreground font-bold text-sm"
                  />
                </div>

                <div>
                  <label className="block uppercase font-bold text-muted-foreground mb-1">
                    Hero Subtitle
                  </label>
                  <textarea
                    rows={2}
                    value={siteContent.heroSubtitle}
                    onChange={(e) => updateSiteContent({ heroSubtitle: e.target.value })}
                    className="w-full rounded-md border border-input bg-background p-2.5 text-foreground leading-relaxed"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block uppercase font-bold text-muted-foreground mb-1">
                      Hero Video URL — Desktop / Landscape (MP4)
                    </label>
                    <input
                      type="url"
                      value={
                        siteContent.heroVideoUrl ??
                        'https://d25tul17qsylcj.cloudfront.net/asw_public_landscape_20241029.mp4'
                      }
                      onChange={(e) => updateSiteContent({ heroVideoUrl: e.target.value })}
                      placeholder="https://d25tul17qsylcj.cloudfront.net/asw_public_landscape_20241029.mp4"
                      className="w-full rounded-md border border-input bg-background p-2 text-foreground font-mono"
                    />
                  </div>
                  <div>
                    <label className="block uppercase font-bold text-muted-foreground mb-1">
                      Hero Video URL — Mobile / Portrait (MP4)
                    </label>
                    <input
                      type="url"
                      value={
                        siteContent.heroVideoMobileUrl ??
                        'https://d25tul17qsylcj.cloudfront.net/asw_public_portrait_20241029.mp4'
                      }
                      onChange={(e) => updateSiteContent({ heroVideoMobileUrl: e.target.value })}
                      placeholder="https://d25tul17qsylcj.cloudfront.net/asw_public_portrait_20241029.mp4"
                      className="w-full rounded-md border border-input bg-background p-2 text-foreground font-mono"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block uppercase font-bold text-muted-foreground mb-1">
                      Video Poster Fallback Image URL
                    </label>
                    <input
                      type="text"
                      value={siteContent.vimeoPoster}
                      onChange={(e) => updateSiteContent({ vimeoPoster: e.target.value })}
                      className="w-full rounded-md border border-input bg-background p-2 text-foreground font-mono"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Brand Ethos & Stats */}
            <div className="rounded-xl border border-border bg-card p-6 shadow-xs space-y-6">
              <h3 className="font-display text-lg font-bold text-foreground border-b border-border pb-3">
                Brand Ethos & Value Propositions
              </h3>

              <div className="space-y-4 text-xs">
                <div>
                  <label className="block uppercase font-bold text-muted-foreground mb-1">
                    Ethos Headline
                  </label>
                  <input
                    type="text"
                    value={siteContent.brandEthosTitle}
                    onChange={(e) => updateSiteContent({ brandEthosTitle: e.target.value })}
                    className="w-full rounded-md border border-input bg-background p-2.5 text-foreground font-bold"
                  />
                </div>

                <div>
                  <label className="block uppercase font-bold text-muted-foreground mb-1">
                    Ethos Body Paragraph 1
                  </label>
                  <textarea
                    rows={2}
                    value={siteContent.brandEthosText1}
                    onChange={(e) => updateSiteContent({ brandEthosText1: e.target.value })}
                    className="w-full rounded-md border border-input bg-background p-2 text-foreground"
                  />
                </div>

                <div>
                  <label className="block uppercase font-bold text-muted-foreground mb-1">
                    Ethos Body Paragraph 2
                  </label>
                  <textarea
                    rows={2}
                    value={siteContent.brandEthosText2}
                    onChange={(e) => updateSiteContent({ brandEthosText2: e.target.value })}
                    className="w-full rounded-md border border-input bg-background p-2 text-foreground"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block uppercase font-bold text-muted-foreground mb-1">
                      Stat Label 1
                    </label>
                    <input
                      type="text"
                      value={siteContent.licensedGuideStat}
                      onChange={(e) => updateSiteContent({ licensedGuideStat: e.target.value })}
                      className="w-full rounded-md border border-input bg-background p-2 text-foreground font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block uppercase font-bold text-muted-foreground mb-1">
                      Stat Label 2
                    </label>
                    <input
                      type="text"
                      value={siteContent.maxPaxStat}
                      onChange={(e) => updateSiteContent({ maxPaxStat: e.target.value })}
                      className="w-full rounded-md border border-input bg-background p-2 text-foreground font-semibold"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Offices and Contact Channels */}
            <div className="rounded-xl border border-border bg-card p-6 shadow-xs space-y-6">
              <h3 className="font-display text-lg font-bold text-foreground border-b border-border pb-3">
                Company Details & Official Contact Information
              </h3>

              <div className="space-y-4 text-xs">
                <div>
                  <label className="block uppercase font-bold text-muted-foreground mb-1">
                    Türkiye Operation Office
                  </label>
                  <input
                    type="text"
                    value={siteContent.officeIstanbul}
                    onChange={(e) => updateSiteContent({ officeIstanbul: e.target.value })}
                    className="w-full rounded-md border border-input bg-background p-2 text-foreground"
                  />
                </div>

                <div>
                  <label className="block uppercase font-bold text-muted-foreground mb-1">
                    USA Headquarter Office
                  </label>
                  <input
                    type="text"
                    value={siteContent.officeUS}
                    onChange={(e) => updateSiteContent({ officeUS: e.target.value })}
                    className="w-full rounded-md border border-input bg-background p-2 text-foreground"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block uppercase font-bold text-muted-foreground mb-1">
                      Support Email
                    </label>
                    <input
                      type="text"
                      value={siteContent.contactEmail}
                      onChange={(e) => updateSiteContent({ contactEmail: e.target.value })}
                      className="w-full rounded-md border border-input bg-background p-2 text-foreground font-mono"
                    />
                  </div>
                  <div>
                    <label className="block uppercase font-bold text-muted-foreground mb-1">
                      Main Phone
                    </label>
                    <input
                      type="text"
                      value={siteContent.contactPhone}
                      onChange={(e) => updateSiteContent({ contactPhone: e.target.value })}
                      className="w-full rounded-md border border-input bg-background p-2 text-foreground font-mono"
                    />
                  </div>
                  <div>
                    <label className="block uppercase font-bold text-muted-foreground mb-1">
                      24/7 Duty Emergency Phone
                    </label>
                    <input
                      type="text"
                      value={siteContent.emergencyPhone}
                      onChange={(e) => updateSiteContent({ emergencyPhone: e.target.value })}
                      className="w-full rounded-md border border-input bg-background p-2 text-foreground font-mono"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Social Media & Regarding Channels */}
            <div className="rounded-xl border border-border bg-card p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div>
                  <h4 className="font-display text-base font-bold text-foreground">
                    Social Media & Channels (Regarding Brand, TikTok & LinkedIn)
                  </h4>
                  <p className="text-xs text-muted-foreground">
                    Configure official links for TikTok, LinkedIn, Instagram, and Facebook shown across the site footer, contact page, and expedition dispatches.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded bg-primary/10 px-2 py-0.5 text-[0.68rem] font-bold text-primary">
                    Live Synced
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                {/* TikTok */}
                <div className="space-y-1 rounded-lg border border-border/80 bg-background/50 p-3">
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-1.5 font-bold uppercase text-foreground">
                      <TikTokIcon className="size-3.5 text-[#25F4EE]" />
                      <span>TikTok Channel Link</span>
                    </label>
                    {siteContent.tiktokUrl && (
                      <a
                        href={siteContent.tiktokUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[0.68rem] text-primary hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        Preview <ExternalLink className="size-2.5" />
                      </a>
                    )}
                  </div>
                  <input
                    type="url"
                    value={siteContent.tiktokUrl ?? ''}
                    placeholder="https://www.tiktok.com/@atlasglobaltours"
                    onChange={(e) => updateSiteContent({ tiktokUrl: e.target.value })}
                    className="w-full rounded-md border border-input bg-background p-2 text-foreground font-mono text-xs"
                  />
                  <p className="text-[0.65rem] text-muted-foreground">
                    Official company handle for guide field clips & short video journeys.
                  </p>
                </div>

                {/* LinkedIn */}
                <div className="space-y-1 rounded-lg border border-border/80 bg-background/50 p-3">
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-1.5 font-bold uppercase text-foreground">
                      <LinkedInIcon className="size-3.5 text-[#0A66C2]" />
                      <span>LinkedIn Company Page Link</span>
                    </label>
                    {siteContent.linkedinUrl && (
                      <a
                        href={siteContent.linkedinUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[0.68rem] text-primary hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        Preview <ExternalLink className="size-2.5" />
                      </a>
                    )}
                  </div>
                  <input
                    type="url"
                    value={siteContent.linkedinUrl ?? ''}
                    placeholder="https://www.linkedin.com/company/atlas-global-tours"
                    onChange={(e) => updateSiteContent({ linkedinUrl: e.target.value })}
                    className="w-full rounded-md border border-input bg-background p-2 text-foreground font-mono text-xs"
                  />
                  <p className="text-[0.65rem] text-muted-foreground">
                    Corporate presence, guide partnership announcements & B2B advisor relations.
                  </p>
                </div>

                {/* Instagram */}
                <div className="space-y-1 rounded-lg border border-border/80 bg-background/50 p-3">
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-1.5 font-bold uppercase text-foreground">
                      <InstagramIcon className="size-3.5 text-[#dc2743]" />
                      <span>Instagram Profile Link</span>
                    </label>
                    {siteContent.instagramUrl && (
                      <a
                        href={siteContent.instagramUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[0.68rem] text-primary hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        Preview <ExternalLink className="size-2.5" />
                      </a>
                    )}
                  </div>
                  <input
                    type="url"
                    value={siteContent.instagramUrl ?? ''}
                    placeholder="https://instagram.com/atlasglobaltours"
                    onChange={(e) => updateSiteContent({ instagramUrl: e.target.value })}
                    className="w-full rounded-md border border-input bg-background p-2 text-foreground font-mono text-xs"
                  />
                </div>

                {/* Facebook */}
                <div className="space-y-1 rounded-lg border border-border/80 bg-background/50 p-3">
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-1.5 font-bold uppercase text-foreground">
                      <FacebookIcon className="size-3.5 text-[#1877F2]" />
                      <span>Facebook Page Link</span>
                    </label>
                    {siteContent.facebookUrl && (
                      <a
                        href={siteContent.facebookUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[0.68rem] text-primary hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        Preview <ExternalLink className="size-2.5" />
                      </a>
                    )}
                  </div>
                  <input
                    type="url"
                    value={siteContent.facebookUrl ?? ''}
                    placeholder="https://facebook.com/atlasglobaltours"
                    onChange={(e) => updateSiteContent({ facebookUrl: e.target.value })}
                    className="w-full rounded-md border border-input bg-background p-2 text-foreground font-mono text-xs"
                  />
                </div>

                {/* Pinterest */}
                <div className="space-y-1 rounded-lg border border-border/80 bg-background/50 p-3">
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-1.5 font-bold uppercase text-foreground">
                      <PinterestIcon className="size-3.5 text-[#E60023]" />
                      <span>Pinterest Profile Link</span>
                    </label>
                    {siteContent.pinterestUrl && (
                      <a
                        href={siteContent.pinterestUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[0.68rem] text-primary hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        Preview <ExternalLink className="size-2.5" />
                      </a>
                    )}
                  </div>
                  <input
                    type="url"
                    value={siteContent.pinterestUrl ?? ''}
                    placeholder="https://www.pinterest.com/atlasglobaltours"
                    onChange={(e) => updateSiteContent({ pinterestUrl: e.target.value })}
                    className="w-full rounded-md border border-input bg-background p-2 text-foreground font-mono text-xs"
                  />
                </div>

                {/* X (Twitter) */}
                <div className="space-y-1 rounded-lg border border-border/80 bg-background/50 p-3">
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-1.5 font-bold uppercase text-foreground">
                      <XIcon className="size-3.5 text-foreground" />
                      <span>X (Twitter) Profile Link</span>
                    </label>
                    {siteContent.xUrl && (
                      <a
                        href={siteContent.xUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[0.68rem] text-primary hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        Preview <ExternalLink className="size-2.5" />
                      </a>
                    )}
                  </div>
                  <input
                    type="url"
                    value={siteContent.xUrl ?? ''}
                    placeholder="https://x.com/atlasglobaltours"
                    onChange={(e) => updateSiteContent({ xUrl: e.target.value })}
                    className="w-full rounded-md border border-input bg-background p-2 text-foreground font-mono text-xs"
                  />
                </div>

                {/* YouTube */}
                <div className="space-y-1 rounded-lg border border-border/80 bg-background/50 p-3 md:col-span-2">
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-1.5 font-bold uppercase text-foreground">
                      <YouTubeIcon className="size-3.5 text-[#FF0000]" />
                      <span>YouTube Channel Link</span>
                    </label>
                    {siteContent.youtubeUrl && (
                      <a
                        href={siteContent.youtubeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[0.68rem] text-primary hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        Preview <ExternalLink className="size-2.5" />
                      </a>
                    )}
                  </div>
                  <input
                    type="url"
                    value={siteContent.youtubeUrl ?? ''}
                    placeholder="https://youtube.com/@atlasglobaltours"
                    onChange={(e) => updateSiteContent({ youtubeUrl: e.target.value })}
                    className="w-full rounded-md border border-input bg-background p-2 text-foreground font-mono text-xs"
                  />
                </div>
              </div>
            </div>

            {/* Accreditations & Regulatory Compliance Logos (ASTA & IRS) */}
            <div className="rounded-xl border border-border bg-card p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div>
                  <h4 className="font-display text-base font-bold text-foreground">
                    Accreditations & Regulatory Compliance Logos (Footer Badges)
                  </h4>
                  <p className="text-xs text-muted-foreground">
                    Manage the official ASTA (American Society of Travel Advisors), IRS (Internal Revenue Service), and TrustedSite Certified SECURE compliance badges displayed prominently on the website footer.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded bg-primary/10 px-2 py-0.5 text-[0.68rem] font-bold text-primary">
                    Live Synced
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                {/* ASTA Logo */}
                <div className="space-y-2 rounded-lg border border-border/80 bg-background/50 p-3">
                  <div className="flex items-center justify-between">
                    <label className="font-bold uppercase text-foreground">
                      ASTA Member Logo Image URL
                    </label>
                    <a
                      href="https://www.asta.org"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[0.68rem] text-primary hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      ASTA Website <ExternalLink className="size-2.5" />
                    </a>
                  </div>
                  <input
                    type="url"
                    value={siteContent.astaLogoUrl ?? ''}
                    placeholder="https://www.astanyc.com/uploads/1/3/1/3/131383421/astalogonew_4.png"
                    onChange={(e) => updateSiteContent({ astaLogoUrl: e.target.value })}
                    className="w-full rounded-md border border-input bg-background p-2 text-foreground font-mono text-xs"
                  />
                  <div className="flex items-center gap-3 pt-1">
                    <div className="rounded-md bg-white border border-border p-2 flex items-center justify-center h-12 w-28 shrink-0">
                      <img
                        src={siteContent.astaLogoUrl || "https://www.astanyc.com/uploads/1/3/1/3/131383421/astalogonew_4.png"}
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).src = '/logos/asta-logo.webp';
                        }}
                        alt="ASTA Preview"
                        className="max-h-8 max-w-full object-contain"
                      />
                    </div>
                    <p className="text-[0.65rem] text-muted-foreground leading-relaxed">
                      American Society of Travel Advisors credential verified on the footer banner & brand column.
                    </p>
                  </div>
                </div>

                {/* IRS Logo */}
                <div className="space-y-2 rounded-lg border border-border/80 bg-background/50 p-3">
                  <div className="flex items-center justify-between">
                    <label className="font-bold uppercase text-foreground">
                      IRS Entity Logo Image URL
                    </label>
                    <a
                      href="https://www.irs.gov"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[0.68rem] text-primary hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      IRS.gov <ExternalLink className="size-2.5" />
                    </a>
                  </div>
                  <input
                    type="url"
                    value={siteContent.irsLogoUrl ?? ''}
                    placeholder="https://1000logos.net/wp-content/uploads/2022/03/IRS-Logo-1862-500x281.png"
                    onChange={(e) => updateSiteContent({ irsLogoUrl: e.target.value })}
                    className="w-full rounded-md border border-input bg-background p-2 text-foreground font-mono text-xs"
                  />
                  <div className="flex items-center gap-3 pt-1">
                    <div className="rounded-md bg-white border border-border p-2 flex items-center justify-center h-12 w-28 shrink-0">
                      <img
                        src={siteContent.irsLogoUrl || "https://1000logos.net/wp-content/uploads/2022/03/IRS-Logo-1862-500x281.png"}
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).src = '/logos/irs-logo.webp';
                        }}
                        alt="IRS Preview"
                        className="max-h-8 max-w-full object-contain"
                      />
                    </div>
                    <p className="text-[0.65rem] text-muted-foreground leading-relaxed">
                      Internal Revenue Service regulatory registered business entity verification.
                    </p>
                  </div>
                </div>

                {/* TrustedSite Security Seal */}
                <div className="space-y-2 rounded-lg border border-border/80 bg-background/50 p-3">
                  <div className="flex items-center justify-between">
                    <label className="font-bold uppercase text-foreground">
                      TrustedSite Verification URL
                    </label>
                    <a
                      href={siteContent.trustedSiteUrl || "https://www.trustedsite.com/verify?host=atlasglobaltours.com"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[0.68rem] text-primary hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      Verify Site <ExternalLink className="size-2.5" />
                    </a>
                  </div>
                  <input
                    type="url"
                    value={siteContent.trustedSiteUrl ?? ''}
                    placeholder="https://www.trustedsite.com/verify?host=atlasglobaltours.com"
                    onChange={(e) => updateSiteContent({ trustedSiteUrl: e.target.value })}
                    className="w-full rounded-md border border-input bg-background p-2 text-foreground font-mono text-xs"
                  />
                  <div className="flex items-center gap-3 pt-1">
                    <div className="rounded-md bg-white border border-border p-2 flex items-center justify-center h-12 w-28 shrink-0">
                      <img
                        src={siteContent.trustedSiteLogoUrl || "/logos/trustedsite-certified-secure.svg"}
                        alt="TrustedSite Preview"
                        className="max-h-8 max-w-full object-contain"
                      />
                    </div>
                    <p className="text-[0.65rem] text-muted-foreground leading-relaxed">
                      TrustedSite / McAfee SECURE verified badge loaded via <code className="text-primary font-mono text-[0.6rem]">cdn.ywxi.net/js/1.js</code>.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* "As Seen On" Partner Marketplaces (TourRadar, tourhub, Travelstride, Viator, GetYourGuide) */}
            <div className="rounded-xl border border-border bg-card p-6 shadow-xs space-y-4">
              <div>
                <h3 className="text-sm font-bold text-foreground">
                  "As Seen On" Partner Marketplaces
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Manage external profile & booking partner links displayed in the footer "As seen on" banner.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                {/* TourRadar */}
                <div className="space-y-1.5 rounded-lg border border-border/60 bg-muted/20 p-3.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                      <span className="size-2 rounded-full bg-[#177FA4]"></span>
                      TourRadar Profile URL
                    </label>
                    <a
                      href={siteContent.tourRadarUrl || "https://www.tourradar.com/o/atlas-global-tours"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[0.68rem] text-primary hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      Test Link <ExternalLink className="size-2.5" />
                    </a>
                  </div>
                  <input
                    type="url"
                    value={siteContent.tourRadarUrl ?? ''}
                    placeholder="https://www.tourradar.com/o/atlas-global-tours"
                    onChange={(e) => updateSiteContent({ tourRadarUrl: e.target.value })}
                    className="w-full rounded-md border border-input bg-background p-2 text-foreground font-mono text-xs"
                  />
                  <div className="flex items-center gap-3 pt-1">
                    <div className="rounded-md bg-white border border-border p-2 flex items-center justify-center h-10 w-28 shrink-0">
                      <img
                        src="/logos/tourradar-logo.svg"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).src = '/logos/tourradar-logo.webp';
                        }}
                        alt="TourRadar Preview"
                        className="max-h-6 max-w-full object-contain"
                      />
                    </div>
                    <p className="text-[0.65rem] text-muted-foreground leading-relaxed">
                      TourRadar verified operator listing & customer departure reviews.
                    </p>
                  </div>
                </div>

                {/* tourhub */}
                <div className="space-y-1.5 rounded-lg border border-border/60 bg-muted/20 p-3.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                      <span className="size-2 rounded-full bg-[#00bcb5]"></span>
                      tourhub Profile URL
                    </label>
                    <a
                      href={siteContent.tourhubUrl || "https://tourhub.co/search/operator/Atlas%20Global%20Tours"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[0.68rem] text-primary hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      Test Link <ExternalLink className="size-2.5" />
                    </a>
                  </div>
                  <input
                    type="url"
                    value={siteContent.tourhubUrl ?? ''}
                    placeholder="https://tourhub.co/search/operator/Atlas%20Global%20Tours"
                    onChange={(e) => updateSiteContent({ tourhubUrl: e.target.value })}
                    className="w-full rounded-md border border-input bg-background p-2 text-foreground font-mono text-xs"
                  />
                  <div className="flex items-center gap-3 pt-1">
                    <div className="rounded-md bg-white border border-border p-2 flex items-center justify-center h-10 w-28 shrink-0">
                      <img
                        src="/logos/tourhub-logo.svg"
                        alt="tourhub Preview"
                        className="max-h-6 max-w-full object-contain"
                      />
                    </div>
                    <p className="text-[0.65rem] text-muted-foreground leading-relaxed">
                      tourhub multi-day adventure tours marketplace catalog.
                    </p>
                  </div>
                </div>

                {/* Travelstride */}
                <div className="space-y-1.5 rounded-lg border border-border/60 bg-muted/20 p-3.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                      <span className="size-2 rounded-full bg-[#10b981]"></span>
                      Travelstride Profile URL
                    </label>
                    <a
                      href={siteContent.travelstrideUrl || "https://www.travelstride.com/tour-operators/atlas-global-tours"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[0.68rem] text-primary hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      Test Link <ExternalLink className="size-2.5" />
                    </a>
                  </div>
                  <input
                    type="url"
                    value={siteContent.travelstrideUrl ?? ''}
                    placeholder="https://www.travelstride.com/tour-operators/atlas-global-tours"
                    onChange={(e) => updateSiteContent({ travelstrideUrl: e.target.value })}
                    className="w-full rounded-md border border-input bg-background p-2 text-foreground font-mono text-xs"
                  />
                  <div className="flex items-center gap-3 pt-1">
                    <div className="rounded-md bg-white border border-border p-2 flex items-center justify-center h-10 w-28 shrink-0">
                      <img
                        src="/logos/travelstride-logo.svg"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).src = '/logos/travelstride-icon.webp';
                        }}
                        alt="Travelstride Preview"
                        className="max-h-6 max-w-full object-contain"
                      />
                    </div>
                    <p className="text-[0.65rem] text-muted-foreground leading-relaxed">
                      Travelstride premier operator ratings, verified traveler feedback.
                    </p>
                  </div>
                </div>

                {/* Viator */}
                <div className="space-y-1.5 rounded-lg border border-border/60 bg-muted/20 p-3.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                      <span className="size-2 rounded-full bg-[#004F32]"></span>
                      Viator Profile URL
                    </label>
                    <a
                      href={siteContent.viatorUrl || "https://www.viator.com/operator/5592559"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[0.68rem] text-primary hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      Test Link <ExternalLink className="size-2.5" />
                    </a>
                  </div>
                  <input
                    type="url"
                    value={siteContent.viatorUrl ?? ''}
                    placeholder="https://www.viator.com/operator/5592559"
                    onChange={(e) => updateSiteContent({ viatorUrl: e.target.value })}
                    className="w-full rounded-md border border-input bg-background p-2 text-foreground font-mono text-xs"
                  />
                  <div className="flex items-center gap-3 pt-1">
                    <div className="rounded-md bg-white border border-border p-2 flex items-center justify-center h-10 w-28 shrink-0">
                      <img
                        src="/logos/viator-logo.webp"
                        alt="Viator Preview"
                        className="max-h-6 max-w-full object-contain"
                      />
                    </div>
                    <p className="text-[0.65rem] text-muted-foreground leading-relaxed">
                      Viator (a Tripadvisor company) verified tour operator listing.
                    </p>
                  </div>
                </div>

                {/* GetYourGuide */}
                <div className="space-y-1.5 rounded-lg border border-border/60 bg-muted/20 p-3.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                      <span className="size-2 rounded-full bg-[#FF5533]"></span>
                      GetYourGuide Profile URL
                    </label>
                    <a
                      href={siteContent.getYourGuideUrl || "https://www.getyourguide.com/atlas-global-tours-s644611/"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[0.68rem] text-primary hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      Test Link <ExternalLink className="size-2.5" />
                    </a>
                  </div>
                  <input
                    type="url"
                    value={siteContent.getYourGuideUrl ?? ''}
                    placeholder="https://www.getyourguide.com/atlas-global-tours-s644611/"
                    onChange={(e) => updateSiteContent({ getYourGuideUrl: e.target.value })}
                    className="w-full rounded-md border border-input bg-background p-2 text-foreground font-mono text-xs"
                  />
                  <div className="flex items-center gap-3 pt-1">
                    <div className="rounded-md bg-white border border-border p-2 flex items-center justify-center h-10 w-28 shrink-0">
                      <img
                        src="/logos/getyourguide-logo.svg"
                        alt="GetYourGuide Preview"
                        className="max-h-7 max-w-full object-contain"
                      />
                    </div>
                    <p className="text-[0.65rem] text-muted-foreground leading-relaxed">
                      GetYourGuide certified supplier experiences & activity offerings.
                    </p>
                  </div>
                </div>

                {/* Trustpilot */}
                <div className="space-y-1.5 rounded-lg border border-border/60 bg-muted/20 p-3.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                      <span className="size-2 rounded-full bg-[#00b67a]"></span>
                      Trustpilot Profile URL
                    </label>
                    <a
                      href={siteContent.trustpilotUrl || "https://www.trustpilot.com/review/atlasglobaltours.com"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[0.68rem] text-primary hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      Test Link <ExternalLink className="size-2.5" />
                    </a>
                  </div>
                  <input
                    type="url"
                    value={siteContent.trustpilotUrl ?? ''}
                    placeholder="https://www.trustpilot.com/review/atlasglobaltours.com"
                    onChange={(e) => updateSiteContent({ trustpilotUrl: e.target.value })}
                    className="w-full rounded-md border border-input bg-background p-2 text-foreground font-mono text-xs"
                  />
                  <div className="flex items-center gap-3 pt-1">
                    <div className="rounded-md bg-white border border-border p-2 flex items-center justify-center h-10 w-28 shrink-0">
                      <img
                        src="/logos/trustpilot-logo.svg"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).src = '/logos/trustpilot-logo.webp';
                        }}
                        alt="Trustpilot Preview"
                        className="max-h-5 max-w-full object-contain"
                      />
                    </div>
                    <p className="text-[0.65rem] text-muted-foreground leading-relaxed">
                      Trustpilot verified consumer reviews, ratings, and traveler trust score.
                    </p>
                  </div>
                </div>

                {/* Tripadvisor */}
                <div className="space-y-1.5 rounded-lg border border-border/60 bg-muted/20 p-3.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                      <span className="size-2 rounded-full bg-[#34e0a1]"></span>
                      Tripadvisor Listing URL
                    </label>
                    <a
                      href={siteContent.tripadvisorUrl || "https://www.tripadvisor.com/Attraction_Review-g293974-d33351920-Reviews-Atlas_Global_Tours-Istanbul.html"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[0.68rem] text-primary hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      Test Link <ExternalLink className="size-2.5" />
                    </a>
                  </div>
                  <input
                    type="url"
                    value={siteContent.tripadvisorUrl ?? ''}
                    placeholder="https://www.tripadvisor.com/Attraction_Review-g293974-d33351920-Reviews-Atlas_Global_Tours-Istanbul.html"
                    onChange={(e) => updateSiteContent({ tripadvisorUrl: e.target.value })}
                    className="w-full rounded-md border border-input bg-background p-2 text-foreground font-mono text-xs"
                  />
                  <div className="flex items-center gap-3 pt-1">
                    <div className="rounded-md bg-white border border-border p-2 flex items-center justify-center h-10 w-28 shrink-0">
                      <img
                        src="/logos/tripadvisor-logo.svg"
                        alt="Tripadvisor Preview"
                        className="max-h-5 max-w-full object-contain"
                      />
                    </div>
                    <p className="text-[0.65rem] text-muted-foreground leading-relaxed">
                      Atlas Global Tours listing on Tripadvisor, linked from the footer logo.
                    </p>
                  </div>
                </div>

                {/* Bookmundi */}
                <div className="space-y-1.5 rounded-lg border border-border/60 bg-muted/20 p-3.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                      <span className="size-2 rounded-full bg-[#3da663]"></span>
                      Bookmundi Profile URL
                    </label>
                    <a
                      href={siteContent.bookmundiUrl || "https://www.bookmundi.com/o/atlas-global-tours"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[0.68rem] text-primary hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      Test Link <ExternalLink className="size-2.5" />
                    </a>
                  </div>
                  <input
                    type="url"
                    value={siteContent.bookmundiUrl ?? ''}
                    placeholder="https://www.bookmundi.com/o/atlas-global-tours"
                    onChange={(e) => updateSiteContent({ bookmundiUrl: e.target.value })}
                    className="w-full rounded-md border border-input bg-background p-2 text-foreground font-mono text-xs"
                  />
                  <div className="flex items-center gap-3 pt-1">
                    <div className="rounded-md bg-white border border-border p-2 flex items-center justify-center h-10 w-28 shrink-0">
                      <img
                        src="/logos/bookmundi-logo.webp"
                        alt="Bookmundi Preview"
                        className="max-h-5 max-w-full object-contain"
                      />
                    </div>
                    <p className="text-[0.65rem] text-muted-foreground leading-relaxed">
                      Bookmundi verified global tours &amp; travel marketplace partner.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Corporate Governance, Legal Policies & Sustainability Center */}
            <div className="rounded-xl border border-border bg-card p-6 shadow-xs space-y-4">
              <div>
                <h3 className="text-sm font-bold text-foreground">
                  Corporate Governance, Legal Policies & Sustainability Center
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Published legal policies, compliance statements, and sustainability protocols for AGT Group LLC & Atlas Global Tours.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate('/terms')}
                  className="rounded-lg border border-border/70 bg-muted/20 p-3 hover:bg-muted/50 hover:border-primary/50 text-left transition-all cursor-pointer group"
                >
                  <div className="flex items-center justify-between text-xs font-semibold text-foreground group-hover:text-primary">
                    <span>Terms & Conditions</span>
                    <ExternalLink className="size-3 text-muted-foreground group-hover:text-primary" />
                  </div>
                  <p className="text-[0.6875rem] text-muted-foreground mt-1">
                    Booking terms, payment milestones, cancellation schedule & New Mexico legal jurisdiction.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('/privacy')}
                  className="rounded-lg border border-border/70 bg-muted/20 p-3 hover:bg-muted/50 hover:border-primary/50 text-left transition-all cursor-pointer group"
                >
                  <div className="flex items-center justify-between text-xs font-semibold text-foreground group-hover:text-primary">
                    <span>Privacy Policy</span>
                    <ExternalLink className="size-3 text-muted-foreground group-hover:text-primary" />
                  </div>
                  <p className="text-[0.6875rem] text-muted-foreground mt-1">
                    GDPR & UK DPA data compliance, retention periods, zero raw card storage & rights management.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('/modern-slavery-act')}
                  className="rounded-lg border border-border/70 bg-muted/20 p-3 hover:bg-muted/50 hover:border-primary/50 text-left transition-all cursor-pointer group"
                >
                  <div className="flex items-center justify-between text-xs font-semibold text-foreground group-hover:text-primary">
                    <span>Modern Slavery Act</span>
                    <ExternalLink className="size-3 text-muted-foreground group-hover:text-primary" />
                  </div>
                  <p className="text-[0.6875rem] text-muted-foreground mt-1">
                    Zero-tolerance statement, supply chain vetting, fair wages & confidential whistleblowing.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('/sustainable-tourism')}
                  className="rounded-lg border border-border/70 bg-muted/20 p-3 hover:bg-muted/50 hover:border-primary/50 text-left transition-all cursor-pointer group"
                >
                  <div className="flex items-center justify-between text-xs font-semibold text-foreground group-hover:text-primary">
                    <span>Sustainable Tourism</span>
                    <ExternalLink className="size-3 text-muted-foreground group-hover:text-primary" />
                  </div>
                  <p className="text-[0.6875rem] text-muted-foreground mt-1">
                    The 7 Core Sustainability Pillars: heritage protection, small groups, waste reduction & eco suppliers.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('/responsible-travel')}
                  className="rounded-lg border border-border/70 bg-muted/20 p-3 hover:bg-muted/50 hover:border-primary/50 text-left transition-all cursor-pointer group"
                >
                  <div className="flex items-center justify-between text-xs font-semibold text-foreground group-hover:text-primary">
                    <span>Responsible Travel</span>
                    <ExternalLink className="size-3 text-muted-foreground group-hover:text-primary" />
                  </div>
                  <p className="text-[0.6875rem] text-muted-foreground mt-1">
                    Fair Travels protocols: fair to communities, fair wages, transparent pricing & mutual respect.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('/atlas-cares')}
                  className="rounded-lg border border-primary/30 bg-primary/5 p-3 hover:bg-primary/10 text-left transition-all cursor-pointer group"
                >
                  <div className="flex items-center justify-between text-xs font-semibold text-primary">
                    <span>Atlas Cares Initiative</span>
                    <ExternalLink className="size-3 text-primary" />
                  </div>
                  <p className="text-[0.6875rem] text-muted-foreground mt-1">
                    Direct community giveback: women's artisan co-ops, trail restoration, animal welfare & relief funds.
                  </p>
                </button>
              </div>
            </div>

            <div className="sticky bottom-0 -mx-1 flex flex-wrap items-center justify-end gap-3 border-t border-border bg-slate-50/95 dark:bg-slate-950/95 px-1 py-3 text-xs backdrop-blur-sm">
              {contentError ? (
                <p role="alert" className="font-medium text-red-600">
                  {contentError}
                </p>
              ) : (
                <p className="text-muted-foreground">{hasContentEdits ? 'You have changes that are not saved yet.' : 'Everything is saved.'}</p>
              )}
              {hasContentEdits && (
                <button type="button" onClick={() => setContentEdits({})} className={SECONDARY}>
                  Discard
                </button>
              )}
              <button
                type="button"
                disabled={saving || !hasContentEdits || !site}
                onClick={async () => {
                  setSaving(true);
                  setContentError('');
                  const result = await saveSiteContent(siteContent);
                  setSaving(false);
                  if (!result.ok) return setContentError(result.error || 'This could not be saved.');
                  setContentEdits({});
                  triggerBanner('The texts are saved and on the website.');
                }}
                className={PRIMARY}
              >
                {saving ? 'Saving...' : 'Save changes'}
              </button>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* TAB 4: BLOG & DISPATCHES CMS                                   */}
        {/* ============================================================== */}
        {activeTab === 'blog' && (
          <div className="mt-6 space-y-6">
            <AdminSoroJournalPanel
              onBanner={triggerBanner}
              onPreviewPost={(slug) => onNavigate(`/blog/${slug}`)}
            />
          </div>
        )}

        {/* ============================================================== */}
        {/* TAB 3: ADVISORS AND THEIR BOOKINGS */}
        {/* ============================================================== */}
        {activeTab === 'advisor_bookings' && (
          <AdvisorsPanel
            bookings={bookings}
            onBanner={triggerBanner}
            onOpenTeam={() => setActiveTab('team_access')}
            onVoucher={setVoucherModalBooking}
            onClients={setManifestModalBooking}
          />
        )}

        {/* ============================================================== */}
        {/* TAB 4: TRAVELER REVIEWS & RATINGS FEEDBACK CMS                */}
        {/* ============================================================== */}
        {activeTab === 'reviews' &&
          (site ? (
            <ReviewsPanel
              records={site.reviews}
              tourTitle={(slug) => tours.find((t) => t.slug === slug)?.title || slug}
              onChanged={loadSite}
              onBanner={triggerBanner}
            />
          ) : (
            siteMissing
          ))}

        {/* ============================================================== */}
        {/* TAB 5: SYSTEM & FACTORY RESET                                 */}
        {/* ============================================================== */}
        {activeTab === 'settings' && <AdminEmailDiagnosticsCard onBanner={triggerBanner} />}
        </main>
      </div>

      {/* ============================================================== */}
      {/* MODAL: FULL TOUR EDITOR (EVERY SINGLE FIELD + ITINERARY DAYS)  */}
      {/* ============================================================== */}
      {editingTour && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/75 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="relative w-full max-w-4xl rounded-2xl bg-card border border-border p-6 sm:p-8 shadow-2xl my-8 max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setEditingTour(null)}
              className="absolute right-4 top-4 rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer z-10"
            >
              <X className="size-5" />
            </button>

            <div className="border-b border-border pb-4 mb-6">
              <span className="eyebrow text-primary">Master Tour Editor</span>
              <h2 className="text-2xl font-display font-bold text-foreground mt-1">
                {isNewTourModal ? 'Create New Tour' : `Editing: ${editingTour.title}`}
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Saved changes show on the website and count for card payments.
              </p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSaveTour(editingTour, () => setEditingTour(null));
              }}
              className="space-y-6 text-xs">
              {/* 1. Basic Info */}
              <div className="rounded-xl border border-border p-4 bg-muted/20 space-y-4">
                <h4 className="font-display text-sm font-bold text-foreground">1. Core Information</h4>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-bold text-muted-foreground mb-1 uppercase">Tour Title</label>
                    <input
                      type="text"
                      required
                      value={editingTour.title}
                      onChange={(e) => setEditingTour({ ...editingTour, title: e.target.value })}
                      className="w-full rounded-md border border-input bg-background p-2 text-foreground font-semibold"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-muted-foreground mb-1 uppercase">URL Slug</label>
                    <input
                      type="text"
                      required
                      value={editingTour.slug}
                      readOnly={!isNewTourModal}
                      title={isNewTourModal ? undefined : 'The web address stays, so that links and Google keep working.'}
                      onChange={(e) => setEditingTour({ ...editingTour, slug: e.target.value })}
                      className="w-full rounded-md border border-input bg-background p-2 text-foreground font-mono"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block font-bold text-muted-foreground mb-1 uppercase">Continent</label>
                    <select
                      value={editingTour.continent || 'Europe'}
                      onChange={(e) => setEditingTour({ ...editingTour, continent: e.target.value as any })}
                      className="w-full rounded-md border border-input bg-background p-2 text-foreground"
                    >
                      <option value="Europe">Europe</option>
                      <option value="Asia">Asia</option>
                      <option value="Africa">Africa</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-muted-foreground mb-1 uppercase">Destination Region</label>
                    <select
                      value={editingTour.region || 'Istanbul & Marmara'}
                      onChange={(e) => setEditingTour({ ...editingTour, region: e.target.value })}
                      className="w-full rounded-md border border-input bg-background p-2 text-foreground"
                    >
                      {DESTINATION_REGIONS.map((r) => (
                        <option key={r.id} value={r.name}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-muted-foreground mb-1 uppercase">Place / Sub-location</label>
                    <input
                      type="text"
                      value={editingTour.place || ''}
                      onChange={(e) => setEditingTour({ ...editingTour, place: e.target.value })}
                      placeholder="e.g. Göbeklitepe & Urfa"
                      className="w-full rounded-md border border-input bg-background p-2 text-foreground"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-muted-foreground mb-1 uppercase">Tour Type</label>
                    <select
                      value={editingTour.tour_type}
                      onChange={(e) => {
                        const newType = e.target.value as any;
                        setEditingTour({
                          ...editingTour,
                          tour_type: newType,
                          nights: newType === 'day' ? 0 : (editingTour.nights || 1),
                          days: newType === 'day' ? 1 : Math.max(1, editingTour.days),
                          currency: isNewTourModal ? (newType === 'day' ? 'EUR' : 'USD') : editingTour.currency,
                          max_pax: newType === 'day' ? Math.min(12, editingTour.max_pax || 12) : (editingTour.max_pax || 12),
                        });
                      }}
                      className="w-full rounded-md border border-input bg-background p-2 text-foreground font-semibold"
                    >
                      <option value="multi_day">Multi-day Expedition</option>
                      <option value="day">Day Tour</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* 2. Duration & Commercial Pricing */}
              <div className="rounded-xl border border-border p-4 bg-muted/20 space-y-4">
                <h4 className="font-display text-sm font-bold text-foreground">2. Duration, Pricing & Group Sizes</h4>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  <div>
                    <label className="block font-bold text-muted-foreground mb-1 uppercase">Days</label>
                    <input
                      type="number"
                      min={1}
                      disabled={editingTour.tour_type === 'day'}
                      value={editingTour.tour_type === 'day' ? 1 : editingTour.days}
                      onChange={(e) => setEditingTour({ ...editingTour, days: Number(e.target.value) })}
                      className="w-full rounded-md border border-input bg-background p-2 text-foreground font-mono disabled:opacity-60"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-muted-foreground mb-1 uppercase">Nights</label>
                    <input
                      type="number"
                      min={0}
                      disabled={editingTour.tour_type === 'day'}
                      value={editingTour.tour_type === 'day' ? 0 : editingTour.nights}
                      onChange={(e) => setEditingTour({ ...editingTour, nights: Number(e.target.value) })}
                      className="w-full rounded-md border border-input bg-background p-2 text-foreground font-mono disabled:opacity-60"
                    />
                    {editingTour.tour_type === 'day' && (
                      <span className="text-[0.62rem] text-muted-foreground mt-0.5 block">0 Nights (Day Tour)</span>
                    )}
                  </div>

                  <div>
                    <label className="block font-bold text-muted-foreground mb-1 uppercase">Price ({symbolOf(editingTour)} per person)</label>
                    <input
                      type="number"
                      min={10}
                      value={Math.round(editingTour.price_cents / 100)}
                      onChange={(e) => setEditingTour({ ...editingTour, price_cents: Math.round(Number(e.target.value) * 100) })}
                      className="w-full rounded-md border border-input bg-background p-2 text-foreground font-bold font-mono"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-muted-foreground mb-1 uppercase">
                      Max Group {editingTour.tour_type === 'day' ? '(Max 12)' : ''}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={editingTour.tour_type === 'day' ? 12 : 24}
                      value={editingTour.max_pax || 12}
                      onChange={(e) => setEditingTour({ ...editingTour, max_pax: Number(e.target.value) })}
                      className="w-full rounded-md border border-input bg-background p-2 text-foreground"
                    />
                    {editingTour.tour_type === 'day' && (
                      <span className="text-[0.62rem] text-primary mt-0.5 block font-semibold">Capped at 12 pax</span>
                    )}
                  </div>

                  <div>
                    <label className="block font-bold text-muted-foreground mb-1 uppercase">Difficulty</label>
                    <select
                      value={editingTour.difficulty || 'Moderate'}
                      onChange={(e) => setEditingTour({ ...editingTour, difficulty: e.target.value })}
                      className="w-full rounded-md border border-input bg-background p-2 text-foreground"
                    >
                      <option value="Easy">Easy</option>
                      <option value="Moderate">Moderate</option>
                      <option value="Challenging">Challenging</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* 2.5 Pricing & Policy: Group Tiers for Day Tours vs Rooming Types for Multi-Day */}
              {editingTour.tour_type === 'day' || editingTour.days === 1 ? (
                <div className="rounded-xl border border-emerald-500/30 p-4 bg-emerald-500/5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="font-display text-sm font-bold text-foreground flex items-center gap-2">
                      <Users className="size-4 text-emerald-600" />
                      2.5 Day Tour Group Pricing Tiers (No Accommodation / Rooming)
                    </h4>
                    <span className="text-[0.7rem] bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 font-bold px-2 py-0.5 rounded">
                      Rooming Options Removed
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Day Tours do NOT include overnight hotel accommodation (guests remain at their own hotel or apartment in the city). Rooming options, twin/double configurations, and single supplements are completely disabled. Pricing is based on Adult fares and automatic tiered group discounts for parties up to 12 guests.
                  </p>

                  <div className="rounded-lg border border-border bg-card p-3 space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold text-foreground pb-1 border-b border-border">
                      <span>Group Discount Tiers (Calculated from Adult Base Fare)</span>
                      <span className="text-primary font-mono">Adult Fare: {symbolOf(editingTour)}{Math.round(editingTour.price_cents / 100)} / pax</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
                      {DAY_TOUR_GROUP_TIERS.map((tier: (typeof DAY_TOUR_GROUP_TIERS)[number]) => {
                        const calculated = calculateDayTourPricing(editingTour.price_cents, tier.minGuests);
                        return (
                          <div key={tier.label} className="p-2.5 rounded-lg border border-border bg-muted/30 space-y-1">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-foreground text-[0.75rem]">{tier.label}</span>
                              {tier.discountPercent > 0 ? (
                                <span className="text-[0.65rem] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 px-1.5 py-0.2 rounded">
                                  -{tier.discountPercent}% OFF
                                </span>
                              ) : (
                                <span className="text-[0.65rem] font-semibold text-muted-foreground">Standard</span>
                              )}
                            </div>
                            <span className="text-[0.65rem] text-muted-foreground block">
                              {tier.minGuests}–{tier.maxGuests} Guests
                            </span>
                            <span className="font-mono font-bold text-foreground text-sm block">
                              {symbolOf(editingTour)}{Math.round(calculated.effectivePricePerPersonCents / 100)}
                              <span className="text-[0.65rem] font-normal text-muted-foreground"> / pax</span>
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="p-3 rounded-lg border border-border bg-muted/20 text-xs flex items-start gap-2.5">
                    <Sparkles className="size-4 text-primary shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold text-foreground block">Day Tour Rules:</span>
                      <span className="text-muted-foreground text-[0.72rem] leading-relaxed block mt-0.5">
                        • Interactive calendar view replaces the date dropdown for direct date selection.
                        • Only Adult & Group tickets are booked (up to 12 people per booking).
                        • No room selection or lodging supplement is collected or transmitted to field operations.
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-border p-4 bg-muted/20 space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="font-display text-sm font-bold text-foreground flex items-center gap-2">
                      <Bed className="size-4 text-primary" />
                      2.5 Rooming Types & Single Supplement Rates
                    </h4>
                    <span className="text-[0.7rem] bg-primary/10 text-primary font-semibold px-2 py-0.5 rounded">
                      Editable Room Rates
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Configure room types and rates for this tour. Double rooms for couples and Twin share for friends/same-gender travellers use the standard base price. Solo travellers in single rooms are subject to the single supplement (+15% standard).
                  </p>

                  <div className="grid gap-4 sm:grid-cols-3">
                    <div>
                      <label className="block font-bold text-muted-foreground mb-1 uppercase text-xs">
                        Single Supplement (%)
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={editingTour.single_supplement_percent ?? 15}
                          onChange={(e) =>
                            setEditingTour({
                              ...editingTour,
                              single_supplement_percent: Number(e.target.value),
                            })
                          }
                          className="w-full rounded-md border border-input bg-background p-2 pr-7 text-foreground font-mono font-bold"
                        />
                        <span className="absolute right-2.5 top-2 text-xs font-bold text-muted-foreground">%</span>
                      </div>
                      <span className="text-[0.65rem] text-muted-foreground mt-0.5 block">
                        Default: +15% of trip price
                      </span>
                    </div>

                    <div>
                      <label className="block font-bold text-muted-foreground mb-1 uppercase text-xs">
                        Single room extra ({symbolOf(editingTour)})
                      </label>
                      <input
                        type="number"
                        min={0}
                        placeholder={`Auto: ${symbolOf(editingTour)}${Math.round((editingTour.price_cents / 100) * ((editingTour.single_supplement_percent ?? 15) / 100))}`}
                        value={
                          editingTour.single_supplement_cents != null
                            ? Math.round(editingTour.single_supplement_cents / 100)
                            : ''
                        }
                        onChange={(e) =>
                          setEditingTour({
                            ...editingTour,
                            single_supplement_cents:
                              e.target.value === '' ? null : Math.round(Number(e.target.value) * 100),
                          })
                        }
                        className="w-full rounded-md border border-input bg-background p-2 text-foreground font-mono"
                      />
                      <span className="text-[0.65rem] text-muted-foreground mt-0.5 block">
                        Optional flat override (leave empty for %)
                      </span>
                    </div>

                    <div>
                      <label className="block font-bold text-muted-foreground mb-1 uppercase text-xs">
                        Double & Twin Share Rate
                      </label>
                      <div className="p-2 rounded-md border border-border bg-background text-xs font-mono font-bold text-emerald-600 flex items-center justify-between">
                        <span>Standard Base</span>
                        <span>{symbolOf(editingTour)}{Math.round(editingTour.price_cents / 100)} / Pax</span>
                      </div>
                      <span className="text-[0.65rem] text-muted-foreground mt-0.5 block">
                        Included (0% supplement)
                      </span>
                    </div>
                  </div>

                  {/* Live Preview Card */}
                  <div className="p-3 rounded-lg border border-border bg-card text-xs space-y-1.5">
                    <span className="font-bold text-foreground block">Customer Pricing Preview:</span>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[0.72rem]">
                      <div className="p-2 rounded bg-muted/40">
                        <span className="font-semibold block text-foreground">Double Room (Couples):</span>
                        <span className="text-muted-foreground">{symbolOf(editingTour)}{Math.round(editingTour.price_cents / 100)} / person (1 bed)</span>
                      </div>
                      <div className="p-2 rounded bg-muted/40">
                        <span className="font-semibold block text-foreground">Twin Share (Friends):</span>
                        <span className="text-muted-foreground">{symbolOf(editingTour)}{Math.round(editingTour.price_cents / 100)} / person (2 beds)</span>
                      </div>
                      <div className="p-2 rounded bg-amber-500/10 border border-amber-500/20">
                        <span className="font-semibold block text-amber-800 dark:text-amber-300">
                          Single Room (Solo):
                        </span>
                        <span className="text-amber-900 dark:text-amber-200 font-bold">
                          {symbolOf(editingTour)}{
                            Math.round(editingTour.price_cents / 100) +
                            (editingTour.single_supplement_cents != null
                              ? Math.round(editingTour.single_supplement_cents / 100)
                              : Math.round(
                                  (editingTour.price_cents / 100) *
                                    ((editingTour.single_supplement_percent ?? 15) / 100)
                                ))
                          }{' '}
                          (+{symbolOf(editingTour)}{
                            editingTour.single_supplement_cents != null
                              ? Math.round(editingTour.single_supplement_cents / 100)
                              : Math.round(
                                  (editingTour.price_cents / 100) *
                                    ((editingTour.single_supplement_percent ?? 15) / 100)
                                )
                          })
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Custom room policy notes */}
                  <div className="space-y-2 pt-2 border-t border-border/60">
                    <span className="text-xs font-bold text-muted-foreground uppercase">
                      Custom Rooming Descriptions & Policy Notes
                    </span>
                    <div className="grid gap-2 sm:grid-cols-3 text-xs">
                      <div>
                        <label className="block text-[0.7rem] text-muted-foreground mb-1">Double Room Note</label>
                        <input
                          type="text"
                          value={editingTour.room_policy_notes?.double ?? ''}
                          placeholder="Double room for couples (1 large bed)"
                          onChange={(e) =>
                            setEditingTour({
                              ...editingTour,
                              room_policy_notes: {
                                ...editingTour.room_policy_notes,
                                double: e.target.value,
                              },
                            })
                          }
                          className="w-full rounded border border-input bg-background p-1.5 text-xs text-foreground"
                        />
                      </div>
                      <div>
                        <label className="block text-[0.7rem] text-muted-foreground mb-1">Twin Share Note</label>
                        <input
                          type="text"
                          value={editingTour.room_policy_notes?.twin ?? ''}
                          placeholder="Twin share for 2 same-gender or friends"
                          onChange={(e) =>
                            setEditingTour({
                              ...editingTour,
                              room_policy_notes: {
                                ...editingTour.room_policy_notes,
                                twin: e.target.value,
                              },
                            })
                          }
                          className="w-full rounded border border-input bg-background p-1.5 text-xs text-foreground"
                        />
                      </div>
                      <div>
                        <label className="block text-[0.7rem] text-muted-foreground mb-1">Single Room Note</label>
                        <input
                          type="text"
                          value={editingTour.room_policy_notes?.single ?? ''}
                          placeholder="Single room for solo travelers (+15%)"
                          onChange={(e) =>
                            setEditingTour({
                              ...editingTour,
                              room_policy_notes: {
                                ...editingTour.room_policy_notes,
                                single: e.target.value,
                              },
                            })
                          }
                          className="w-full rounded border border-input bg-background p-1.5 text-xs text-foreground"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* 2.6 Per-Departure & Seasonal / Holiday Pricing */}
              <DeparturePricingManager
                tour={editingTour}
                departures={editingTour.departuresList || []}
                onChangeDepartures={(nextDepartures) =>
                  setEditingTour({ ...editingTour, departuresList: nextDepartures })
                }
              />

              {/* 3. Hero Image & Descriptions */}
              <div className="rounded-xl border border-border p-4 bg-muted/20 space-y-4">
                <h4 className="font-display text-sm font-bold text-foreground">3. Imagery & Story</h4>

                <div>
                  <label className="block font-bold text-muted-foreground mb-1 uppercase">Hero Image URL</label>
                  <div className="flex gap-3 items-center">
                    <input
                      type="text"
                      required
                      value={editingTour.hero_image}
                      onChange={(e) => setEditingTour({ ...editingTour, hero_image: e.target.value })}
                      className="flex-1 rounded-md border border-input bg-background p-2 text-foreground font-mono"
                    />
                    <img
                      src={editingTour.hero_image}
                      alt="Preview"
                      className="size-10 rounded object-cover border border-border shrink-0"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-muted-foreground mb-1 uppercase">Short Summary (2-3 sentences)</label>
                  <textarea
                    rows={2}
                    value={editingTour.summary || ''}
                    onChange={(e) => setEditingTour({ ...editingTour, summary: e.target.value })}
                    className="w-full rounded-md border border-input bg-background p-2 text-foreground"
                  />
                </div>

                <div>
                  <label className="block font-bold text-muted-foreground mb-1 uppercase">Complete Trip Description</label>
                  <textarea
                    rows={4}
                    value={editingTour.description || ''}
                    onChange={(e) => setEditingTour({ ...editingTour, description: e.target.value })}
                    className="w-full rounded-md border border-input bg-background p-2 text-foreground"
                  />
                </div>
              </div>

              {/* 4. Day-by-Day Itineraries Editor */}
              <div className="rounded-xl border border-border p-4 bg-muted/20 space-y-4">
                <div className="flex items-center justify-between border-b border-border pb-2">
                  <h4 className="font-display text-sm font-bold text-foreground">
                    4. Day-by-Day Itinerary ({editingTour.daysList?.length || 0} Days)
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      const currentDays = editingTour.daysList || [];
                      const nextNum = currentDays.length + 1;
                      const newDayItem: TourDay = {
                        id: `day-${nextNum}-${Math.random().toString(36).substring(2, 6)}`,
                        tour_id: editingTour.id,
                        day_number: nextNum,
                        title: `Day ${nextNum} Highlights`,
                        body: 'Description of the route, visits, and cultural experiences.'
                      };
                      setEditingTour({
                        ...editingTour,
                        days: nextNum,
                        daysList: [...currentDays, newDayItem]
                      });
                    }}
                    className="inline-flex items-center gap-1 rounded bg-primary/10 text-primary px-2.5 py-1 text-xs font-bold hover:bg-primary hover:text-primary-foreground cursor-pointer"
                  >
                    <Plus className="size-3" />
                    Add Itinerary Day
                  </button>
                </div>

                <div className="space-y-4">
                  {(editingTour.daysList || []).map((day, idx) => (
                    <div key={day.id || idx} className="rounded-lg border border-border bg-card p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-primary">Day {day.day_number}:</span>
                        <button
                          type="button"
                          onClick={() => {
                            const filtered = (editingTour.daysList || []).filter((_, i) => i !== idx).map((d, i) => ({ ...d, day_number: i + 1 }));
                            setEditingTour({
                              ...editingTour,
                              days: filtered.length,
                              daysList: filtered
                            });
                          }}
                          className="text-muted-foreground hover:text-destructive p-1 cursor-pointer"
                          title="Remove Day"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>

                      <div>
                        <input
                          type="text"
                          value={day.title}
                          onChange={(e) => {
                            const updated = [...(editingTour.daysList || [])];
                            updated[idx] = { ...updated[idx], title: e.target.value };
                            setEditingTour({ ...editingTour, daysList: updated });
                          }}
                          placeholder="Day Title (e.g. Istanbul | Old Town Heritage)"
                          className="w-full rounded border border-input bg-background p-1.5 text-xs font-semibold text-foreground"
                        />
                      </div>

                      <div>
                        <textarea
                          rows={2}
                          value={day.body}
                          onChange={(e) => {
                            const updated = [...(editingTour.daysList || [])];
                            updated[idx] = { ...updated[idx], body: e.target.value };
                            setEditingTour({ ...editingTour, daysList: updated });
                          }}
                          placeholder="Day description..."
                          className="w-full rounded border border-input bg-background p-1.5 text-xs text-foreground"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {tourError && (
                <p role="alert" className="font-medium text-red-600">
                  {tourError}
                </p>
              )}
              {/* Form Actions */}
              <div className="pt-4 border-t border-border flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditingTour(null)}
                  className="rounded-md border border-input px-4 py-2 font-semibold text-foreground hover:bg-muted cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-md bg-primary px-6 py-2 font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-60 cursor-pointer shadow-sm"
                >
                  {saving ? 'Saving...' : isNewTourModal ? 'Create tour' : 'Save changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: PASSENGER & CLIENT MANIFEST                             */}
      {/* ============================================================== */}
      {manifestModalBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/75 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="relative w-full max-w-3xl rounded-2xl bg-card border border-border p-6 shadow-2xl my-8 max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setManifestModalBooking(null)}
              className="absolute right-4 top-4 rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer z-10"
            >
              <X className="size-5" />
            </button>

            <div className="border-b border-border pb-3 mb-4">
              <span className="eyebrow text-primary">Traveler Manifest</span>
              <h3 className="font-display text-lg font-bold text-foreground mt-0.5">
                Client Manifest — Booking {manifestModalBooking.reference}
              </h3>
              <p className="text-xs text-muted-foreground">
                {manifestModalBooking.tourTitle} · {manifestModalBooking.departureDate} ({manifestModalBooking.guests} Passengers)
              </p>
            </div>

            {/* Clients List */}
            <div className="space-y-4 text-xs">
              {(manifestModalBooking.advisorDetails?.clients || []).length > 0 ? (
                manifestModalBooking.advisorDetails!.clients.map((pax, idx) => (
                  <div
                    key={pax.id || idx}
                    className="rounded-xl border border-border bg-muted/20 p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between border-b border-border/60 pb-2">
                      <span className="font-bold text-foreground text-sm flex items-center gap-2">
                        <Users className="size-4 text-primary" />
                        Passenger {idx + 1}: {pax.firstName} {pax.middleName ? `${pax.middleName} ` : ''}{pax.lastName}
                      </span>
                      {(() => {
                        const isDayTourBooking =
                          tours.find((t) => t.slug === manifestModalBooking.tourSlug || t.id === manifestModalBooking.tourId)?.tour_type === 'day' ||
                          manifestModalBooking.tourTitle.toLowerCase().includes('day') ||
                          manifestModalBooking.tourSlug.includes('day');
                        return isDayTourBooking ? (
                          <span className="rounded bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 font-semibold text-[0.68rem] text-emerald-700 dark:text-emerald-300">
                            Day Excursion (No Rooming)
                          </span>
                        ) : (
                          <span className="rounded bg-muted px-2 py-0.5 font-mono text-[0.68rem] text-muted-foreground">
                            {pax.roomPreference || 'Double'} Room
                          </span>
                        );
                      })()}
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      <div>
                        <span className="text-muted-foreground block text-[0.65rem] uppercase font-bold">DOB</span>
                        <span className="font-mono text-foreground font-semibold">{pax.dob || 'Not given'}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground block text-[0.65rem] uppercase font-bold">Gender</span>
                        <span className="text-foreground">{pax.gender || 'Not given'}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground block text-[0.65rem] uppercase font-bold">Passport Number</span>
                        <span className="font-mono font-bold text-foreground">{pax.passportNumber || 'Not given'}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground block text-[0.65rem] uppercase font-bold">Passport Expiry</span>
                        <span className="font-mono text-foreground">
                          {pax.passportExpiry || 'not given'} ({pax.passportCountry || 'country not given'})
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 border-t border-border/40">
                      <div>
                        <span className="text-muted-foreground block text-[0.65rem] uppercase font-bold">Food & Dietary Requirements</span>
                        <span className="text-primary font-semibold">{pax.dietaryRequirements || 'Not given'}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground block text-[0.65rem] uppercase font-bold">Medical & Health Notes</span>
                        <span className="text-foreground">{pax.medicalConditions || 'Not given'}</span>
                      </div>
                    </div>

                    {(pax.phone || pax.email) && (
                      <div className="flex flex-wrap gap-4 text-[0.7rem] text-muted-foreground pt-1">
                        {pax.phone && <span>Phone: <strong className="text-foreground">{pax.phone}</strong></span>}
                        {pax.email && <span>Email: <strong className="text-foreground">{pax.email}</strong></span>}
                      </div>
                    )}
                  </div>
                ))
              ) : (
                <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-2">
                  <span className="font-bold text-foreground block">Lead Traveler: {manifestModalBooking.leadName}</span>
                  <div className="text-muted-foreground">
                    Email: {manifestModalBooking.leadEmail} · Phone: {manifestModalBooking.leadPhone}
                  </div>
                  {manifestModalBooking.dietaryNotes && (
                    <div className="text-primary font-semibold">
                      Dietary: {manifestModalBooking.dietaryNotes}
                    </div>
                  )}
                </div>
              )}
            </div>

            {adminManifestFeedback && (
              <div className="mt-4 rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 px-3.5 py-2.5 text-xs text-emerald-800 dark:text-emerald-200">
                {adminManifestFeedback}
              </div>
            )}

            <div className="mt-6 flex flex-wrap justify-end gap-2 pt-3 border-t border-border">
              <button
                type="button"
                onClick={() => {
                  setAdminManifestFeedback(null);
                  setManifestModalBooking(null);
                }}
                className="rounded-md bg-muted px-4 py-2 text-xs font-semibold text-foreground hover:bg-muted/80 cursor-pointer"
              >
                Close Manifest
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
                  setAdminManifestFeedback(
                    `Downloaded printable manifest "${filename}". Open it to print or save as PDF.`
                  );
                }}
                className="rounded-md border border-input bg-card px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-muted cursor-pointer inline-flex items-center gap-1.5"
              >
                <Download className="size-3.5" />
                Download
              </button>
              <button
                type="button"
                disabled={adminPrintingManifest}
                onClick={async () => {
                  setAdminPrintingManifest(true);
                  setAdminManifestFeedback(null);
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
                    setAdminManifestFeedback(
                      result.mode === 'printed'
                        ? 'Print dialog opened for Client Manifest.'
                        : `Browser preview blocked direct printing — downloaded printable manifest "${result.filename}". Open it to print or save as PDF.`
                    );
                  } finally {
                    setAdminPrintingManifest(false);
                  }
                }}
                className="rounded-md bg-slate-900 dark:bg-white px-4 py-2 text-xs font-semibold text-white dark:text-slate-900 hover:opacity-90 disabled:opacity-50 cursor-pointer inline-flex items-center gap-1.5"
              >
                <Printer className="size-3.5" />
                {adminPrintingManifest ? 'Preparing...' : 'Print Manifest'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: PRICE-FREE CLIENT VOUCHER (FOR TRAVEL CONSULTANTS)      */}
      {/* ============================================================== */}
      {voucherModalBooking && (
        <AdvisorClientVoucher
          booking={voucherModalBooking}
          onClose={() => setVoucherModalBooking(null)}
        />
      )}

      {/* Focused Modal: Per-Departure & Seasonal / Holiday Pricing */}
      {pricingTour && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/75 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-4xl rounded-2xl border border-border bg-card shadow-2xl overflow-hidden my-8">
            <div className="flex items-center justify-between gap-4 border-b border-border bg-muted/30 px-6 py-4">
              <div className="min-w-0">
                <span className="eyebrow text-primary text-[0.65rem]">Dates and prices</span>
                <h3 className="font-display text-lg font-bold text-foreground truncate">
                  {pricingTour.title}
                </h3>
                <p className="text-xs text-muted-foreground">
                  Price of the tour: <strong className="font-mono text-foreground">{formatPrice(pricingTour.price_cents, pricingTour.currency)}</strong> · Give a date its own price below.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPricingTour(null)}
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
              >
                <X className="size-5" />
              </button>
            </div>

            <div className="p-6 max-h-[75vh] overflow-y-auto custom-scrollbar">
              <DeparturePricingManager
                tour={pricingTour}
                departures={pricingTour.departuresList || []}
                onChangeDepartures={(nextDepartures) =>
                  setPricingTour({ ...pricingTour, departuresList: nextDepartures })
                }
              />
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-border bg-muted/20 px-6 py-3.5 text-xs">
              <span className="text-muted-foreground">
                {tourError ? <span role="alert" className="font-medium text-red-600">{tourError}</span> : 'Saved prices show on the website and count for card payments.'}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setPricingTour(null)}
                  className="rounded-md border border-input bg-background px-4 py-2 font-semibold text-foreground hover:bg-muted cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSaveTour(pricingTour, () => setPricingTour(null))}
                  className="inline-flex items-center gap-1.5 rounded-md bg-primary px-5 py-2 font-bold text-primary-foreground hover:bg-primary/90 shadow-xs cursor-pointer"
                >
                  <Check className="size-3.5" />
                  <span>Save Departure Prices</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
