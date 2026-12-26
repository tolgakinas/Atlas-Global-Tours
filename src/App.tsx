/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, Suspense } from 'react';
import { lazyPage } from './utils/lazyPage';
import { CurrencyProvider } from './context/CurrencyContext';
import { AuthProvider } from './context/AuthContext';
import { ToursProvider, useTours } from './context/ToursContext';
import { ReviewsProvider } from './context/ReviewsContext';
import { ComparisonProvider, useComparison } from './context/ComparisonContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ScrollUpDown } from './components/ScrollUpDown';
import { TourComparisonBar } from './components/TourComparisonBar';
import { LazyTourComparisonModal as TourComparisonModal } from './components/LazyModals';
import { StickyInquiryBar } from './components/StickyInquiryBar';
import type { InstallmentTerms, PaymentPlanType } from './utils/paymentPlans';
import { armHolidayJingle } from './utils/holidayJingle';
import { DealsBanner } from './components/DealsBanner';
import { CookieBanner } from './components/CookieBanner';
import type { PolicyTab } from './pages/PoliciesPage';
import { findLandingPage } from './data/landingPages';
import { RoomingSelection } from './data/toursData';
import { POSTS_DATA } from './data/postsData';
import { NotFoundPage } from './pages/NotFoundPage';
import { applyRouteMeta } from './seo/applyMeta';
import { findDestinationCountry, findTourBySlug, resolveRouteMeta } from './seo/routeMeta';
import { updateWebMcpBridge } from './utils/webMcp';
import { preloadJournalPost } from './utils/journalData';
import { loadTourDetails } from './data/tourDetails';

// Every page loads on demand, keeping the first download small. main.tsx preloads
// the chunk for the page the visitor lands on, so the prerendered HTML stays on
// screen until that page is ready, and the HTML names that chunk in its <head>
// (LANDING_MODULES in vite.config.ts: keep it in step with preloadRoute).
// The tour page carries the booking widgets (departures, rooming, day-tour
// calendar and pricing), reviews and its modals, so it loads as its own chunk.
/** For pages that show or edit a tour's itinerary, gallery, description or inclusions. */
const withTourDetails = <T,>(page: Promise<T>): Promise<T> => Promise.all([page, loadTourDetails()]).then(([m]) => m);
const TourDetailPage = lazyPage(() => withTourDetails(import('./pages/TourDetailPage')), 'TourDetailPage');
const BookTourPage = lazyPage(() => withTourDetails(import('./pages/BookTourPage')), 'BookTourPage');
const HomePage = lazyPage(() => import('./pages/HomePage'), 'HomePage');
const ToursPage = lazyPage(() => import('./pages/ToursPage'), 'ToursPage');
const DestinationsPage = lazyPage(() => import('./pages/DestinationsPage'), 'DestinationsPage');
const DayToursPage = lazyPage(() => import('./pages/DayToursPage'), 'DayToursPage');
const BlogPage = lazyPage(() => import('./pages/BlogPage'), 'BlogPage');
const BlogPostPage = lazyPage(() => import('./pages/BlogPostPage'), 'BlogPostPage');
const AboutPage = lazyPage(() => import('./pages/AboutPage'), 'AboutPage');
const ContactPage = lazyPage(() => import('./pages/ContactPage'), 'ContactPage');
const DealsPage = lazyPage(() => import('./pages/DealsPage'), 'DealsPage');
const LandingPage = lazyPage(() => import('./pages/LandingPage'), 'LandingPage');
const BookingResourcesPage = lazyPage(() => import('./pages/BookingResourcesPage'), 'BookingResourcesPage');
const PdfPage = lazyPage(() => import('./pages/PdfPage'), 'PdfPage');
const NewsPage = lazyPage(() => import('./pages/NewsPage'), 'NewsPage');
const TravelerLoginPage = lazyPage(() => import('./pages/TravelerLoginPage'), 'TravelerLoginPage');
const AccountPage = lazyPage(() => withTourDetails(import('./pages/AccountPage')), 'AccountPage');
const OperationsPage = lazyPage(() => withTourDetails(import('./pages/OperationsPage')), 'OperationsPage');
const AdminPage = lazyPage(() => withTourDetails(import('./pages/AdminPage')), 'AdminPage');
const AdvisorPage = lazyPage(() => withTourDetails(import('./pages/AdvisorPage')), 'AdvisorPage');
const PoliciesPage = lazyPage(() => import('./pages/PoliciesPage'), 'PoliciesPage');
const SitemapPage = lazyPage(() => import('./pages/SitemapPage'), 'SitemapPage');
const ComparePage = lazyPage(() => withTourDetails(import('./pages/ComparePage')), 'ComparePage');

const POLICY_PATHS =
  /^\/(terms|bookingterms|booking-terms|terms-and-conditions|privacy|privacypolicy|privacy-policy|modern-slavery|modern-slavery-act|sustainable-tourism|sustainability|responsible-travel|responsibletravel|fairtravels|fair-travels|atlas-cares|cares|policies)\/?$/;

/** Starts loading the code for a lazily loaded page, if the path needs one. */
/**
 * Fetches the code of the pages a visitor most likely opens next (a tour page,
 * from any listing) once the current page is idle, so client-side navigation
 * doesn't wait on a download.
 */
export function preloadLikelyRoutes(): void {
  for (const page of [TourDetailPage, ToursPage, DestinationsPage, DayToursPage, LandingPage, BlogPage, BlogPostPage, DealsPage, HomePage, AboutPage, ContactPage]) {
    page.preload().catch(() => {
      // A failed download is retried when the page is actually opened.
    });
  }
}

export function preloadRoute(path: string): Promise<unknown> {
  const p = path.toLowerCase();
  if (p.startsWith('/tours/') && p.endsWith('/book')) return BookTourPage.preload();
  if (/^\/tours\/[^/]+\/?$/.test(p)) return TourDetailPage.preload();
  if (/^\/pdf\/?$/.test(p)) return PdfPage.preload();
  if (/^\/booking-resources\/?$/.test(p)) return BookingResourcesPage.preload();
  if (/^\/news\/?$/.test(p)) return NewsPage.preload();
  if (/^\/(login|auth)\/?$/.test(p)) return TravelerLoginPage.preload();
  if (/^\/account\/?$/.test(p)) return AccountPage.preload();
  if (/^\/operations(\/login)?\/?$/.test(p)) return OperationsPage.preload();
  if (/^\/admin(\/login)?\/?$/.test(p)) return AdminPage.preload();
  if (/^\/(advisor|consultant)\/?$/.test(p)) return AdvisorPage.preload();
  if (/^\/sitemap(\/|\.html)?$/.test(p)) return SitemapPage.preload();
  if (/^\/compare\/?$/.test(p)) return ComparePage.preload();
  if (POLICY_PATHS.test(p)) return PoliciesPage.preload();
  const article = path.match(/^\/blog\/([^/]+)\/?$/);
  if (article) {
    // The prerendered article stays up meanwhile; don't hold the app back for long.
    const data = Promise.race([
      preloadJournalPost(decodeURIComponent(article[1])),
      new Promise((resolve) => setTimeout(resolve, 2500)),
    ]);
    return Promise.all([BlogPostPage.preload(), data]);
  }
  if (p === '/') return HomePage.preload();
  if (/^\/(tours|destinations\/[^/]+)\/?$/.test(p)) return ToursPage.preload();
  if (/^\/destinations\/?$/.test(p)) return DestinationsPage.preload();
  if (/^\/day-tours\/?$/.test(p)) return DayToursPage.preload();
  if (/^\/blog\/?$/.test(p)) return BlogPage.preload();
  if (/^\/deals\/?$/.test(p)) return DealsPage.preload();
  if (/^\/about\/?$/.test(p)) return AboutPage.preload();
  if (/^\/contact\/?$/.test(p)) return ContactPage.preload();
  if (findLandingPage(path)) return LandingPage.preload();
  return Promise.resolve();
}

const PageFallback: React.FC = () => (
  <div className="flex min-h-[60vh] items-center justify-center" role="status" aria-label="Loading">
    <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
  </div>
);

// Route guards: render a real 404 instead of silently falling back to
// another tour or the homepage (prevents duplicate-content soft 404s).
const TourRoute: React.FC<{ slug: string; children: React.ReactNode; onNavigate: (p: string) => void }> = ({
  slug,
  children,
  onNavigate,
}) => {
  const { tours } = useTours();
  return findTourBySlug(tours, slug) ? <>{children}</> : <NotFoundPage onNavigate={onNavigate} />;
};

const DestinationRoute: React.FC<{
  countryId: string;
  onNavigate: (p: string) => void;
  onSelectTour: (slug: string) => void;
}> = ({ countryId, onNavigate, onSelectTour }) => {
  const { tours } = useTours();
  const destination = findDestinationCountry(tours, countryId);
  if (!destination) return <NotFoundPage onNavigate={onNavigate} />;
  return (
    <ToursPage key={destination.id} destination={destination} onSelectTour={onSelectTour} onNavigate={onNavigate} />
  );
};

// Inner layout component to access comparison context
const AppLayout: React.FC<{
  currentPath: string;
  navigate: (path: string) => void;
  renderCurrentPage: () => React.ReactNode;
  handleSelectTour: (slug: string) => void;
  handleBookTour: (slug: string) => void;
  handleSelectContinent: (continent: string) => void;
  handleSelectCountry: (country: string, continent?: string) => void;
}> = ({
  currentPath,
  navigate,
  renderCurrentPage,
  handleSelectTour,
  handleBookTour,
  handleSelectContinent,
  handleSelectCountry,
}) => {
  const { isComparisonModalOpen, closeComparisonModal } = useComparison();
  const { tours, setSearchQuery } = useTours();

  // Keep WebMCP browser tools synced with the live catalogue and SPA router
  useEffect(() => {
    updateWebMcpBridge({
      getTours: () => tours,
      navigate,
      setSearchQuery,
      selectContinent: handleSelectContinent,
      selectCountry: handleSelectCountry,
    });
  }, [tours, navigate, setSearchQuery, handleSelectContinent, handleSelectCountry]);

  // Keep <head> (title, description, canonical, OG, JSON-LD) in sync during
  // in-app navigation. The server injects the same tags into the initial HTML.
  // Articles fetched from the journal API return null here; BlogPostPage
  // applies their meta once loaded.
  useEffect(() => {
    // Same for bundled articles whose text is fetched (the website build).
    const posts = currentPath.startsWith('/blog/') ? POSTS_DATA.filter((p) => p.body) : POSTS_DATA;
    const meta = resolveRouteMeta(currentPath, { tours, posts });
    if (meta) applyRouteMeta(meta);
  }, [currentPath, tours]);

  const isBookingFlow = currentPath.includes('/book');

  // A short jingle on a visitor's first visit in the holiday season; not while booking or on staff pages.
  const jingleAllowed = !isBookingFlow && !/^\/(admin|operations|advisor|consultant)(\/|$)/.test(currentPath);
  useEffect(() => (jingleAllowed ? armHolidayJingle() : undefined), [jingleAllowed]);
  const isCockpitRoute =
    currentPath === '/admin' ||
    currentPath === '/admin/' ||
    currentPath === '/admin/login' ||
    currentPath === '/admin/login/' ||
    currentPath === '/operations' ||
    currentPath === '/operations/' ||
    currentPath === '/operations/login' ||
    currentPath === '/operations/login/';

  if (isCockpitRoute) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-foreground">
        <Suspense fallback={<PageFallback />}>{renderCurrentPage()}</Suspense>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      {/* Printouts show the page itself, not the site's menus and footer */}
      <div className="contents print:hidden">
        {!isBookingFlow && <DealsBanner currentPath={currentPath} onNavigate={navigate} />}
        <Navbar currentPath={currentPath} onNavigate={navigate} />
        {!isBookingFlow && <StickyInquiryBar />}
      </div>
      <main className="flex-1">
        <Suspense fallback={<PageFallback />}>{renderCurrentPage()}</Suspense>
      </main>
      <div className="contents print:hidden">
        <Footer onNavigate={navigate} />
        <ScrollUpDown />

        {/* Floating Bottom Comparison Tray */}
        <TourComparisonBar onNavigateCompare={() => navigate('/compare')} />
      </div>

      {/* Side-by-Side Comparison Modal */}
      <TourComparisonModal
        isOpen={isComparisonModalOpen}
        onClose={closeComparisonModal}
        onSelectTour={handleSelectTour}
        onBookTour={handleBookTour}
      />

      <CookieBanner onNavigate={navigate} />
    </div>
  );
};

export default function App() {
  const [currentPath, setCurrentPath] = useState<string>(() => {
    return window.location.pathname || '/';
  });

  const [bookingParams, setBookingParams] = useState<{
    departureId?: string;
    guests?: number;
    roomSelections?: RoomingSelection[];
    paymentPlan?: PaymentPlanType;
    installmentTerms?: InstallmentTerms;
  }>({});

  const [selectedContinent, setSelectedContinent] = useState<string>('All');
  const [selectedRegion, setSelectedRegion] = useState<string>('All');
  const [selectedCountry, setSelectedCountry] = useState<string>('All');

  const handleSelectCountry = (country: string, continent?: string) => {
    setSelectedCountry(country);
    setSelectedRegion('All');
    if (continent) setSelectedContinent(continent);
    navigate('/tours');
  };

  const handleSelectRegion = (region: string, continent?: string) => {
    setSelectedRegion(region);
    setSelectedCountry('All');
    if (continent) setSelectedContinent(continent);
    navigate('/tours');
  };

  const handleSelectContinent = (continent: string) => {
    setSelectedContinent(continent);
    setSelectedRegion('All');
    setSelectedCountry('All');
    navigate('/tours');
  };

  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(window.location.pathname || '/');
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = (path: string) => {
    if (path !== currentPath) {
      window.history.pushState({ inSite: true }, '', path);
      setCurrentPath(path);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectTour = (slug: string) => {
    navigate(`/tours/${slug}`);
  };

  const handleBookTour = (
    slug: string,
    departureId?: string,
    guests?: number,
    roomSelections?: RoomingSelection[],
    paymentPlan?: PaymentPlanType,
    installmentTerms?: InstallmentTerms
  ) => {
    setBookingParams({ departureId, guests, roomSelections, paymentPlan, installmentTerms });
    navigate(`/tours/${slug}/book`);
  };

  const handleSelectPost = (slug: string) => {
    navigate(`/blog/${slug}`);
  };

  // Route matching helper
  const renderCurrentPage = () => {
    // Dynamic tour booking: /tours/:slug/book
    if (currentPath.startsWith('/tours/') && currentPath.endsWith('/book')) {
      const parts = currentPath.split('/');
      const slug = parts[2];
      if (parts.length !== 4) return <NotFoundPage onNavigate={navigate} />;
      return (
        <TourRoute slug={slug} onNavigate={navigate}>
        <BookTourPage
          slug={slug}
          initialDepartureId={bookingParams.departureId}
          initialGuests={bookingParams.guests}
          initialRoomSelections={bookingParams.roomSelections}
          initialPaymentPlan={bookingParams.paymentPlan}
          initialInstallmentTerms={bookingParams.installmentTerms}
          onNavigate={navigate}
          onSelectTour={handleSelectTour}
        />
        </TourRoute>
      );
    }

    // Dynamic tour detail: /tours/:slug
    if (currentPath.startsWith('/tours/')) {
      const rest = currentPath.replace('/tours/', '').replace(/\/+$/, '');
      const slug = rest.split('/')[0];
      if (!slug || rest.includes('/')) return <NotFoundPage onNavigate={navigate} />;
      return (
        <TourRoute slug={slug} onNavigate={navigate}>
          <TourDetailPage
            slug={slug}
            onNavigate={navigate}
            onSelectTour={handleSelectTour}
            onBookTour={handleBookTour}
          />
        </TourRoute>
      );
    }

    // Destination landing pages: /destinations/:country
    if (currentPath.startsWith('/destinations/') && currentPath !== '/destinations/') {
      const countryId = currentPath.replace('/destinations/', '').replace(/\/+$/, '');
      if (!countryId || countryId.includes('/')) return <NotFoundPage onNavigate={navigate} />;
      return <DestinationRoute countryId={countryId} onNavigate={navigate} onSelectTour={handleSelectTour} />;
    }

    // Topic landing pages: /gobekli-tepe-tours, /turkey-train-tours, /seven-churches-tours
    const landing = findLandingPage(currentPath);
    if (landing) {
      return <LandingPage key={landing.slug} page={landing} onNavigate={navigate} onSelectTour={handleSelectTour} />;
    }

    // Dynamic blog detail: /blog/:slug
    if (currentPath.startsWith('/blog/')) {
      const slug = currentPath.replace('/blog/', '').split('/')[0];
      return (
        <BlogPostPage
          slug={slug}
          onNavigate={navigate}
          onSelectPost={handleSelectPost}
        />
      );
    }

    switch (currentPath) {
      case '/tours':
      case '/tours/':
        return (
          <ToursPage
            onSelectTour={handleSelectTour}
            initialContinent={selectedContinent}
            initialRegion={selectedRegion}
            initialCountry={selectedCountry}
          />
        );
      case '/day-tours':
      case '/day-tours/':
        return <DayToursPage onSelectTour={handleSelectTour} />;
      case '/destinations':
      case '/destinations/':
        return <DestinationsPage onNavigate={navigate} />;
      case '/compare':
      case '/compare/':
        return (
          <ComparePage
            onNavigate={navigate}
            onSelectTour={handleSelectTour}
            onBookTour={handleBookTour}
          />
        );
      case '/blog':
      case '/blog/':
        return <BlogPage onSelectPost={handleSelectPost} onNavigate={navigate} />;
      case '/deals':
      case '/deals/':
        return <DealsPage onSelectTour={handleSelectTour} onNavigate={navigate} />;
      case '/pdf':
      case '/pdf/':
        return <PdfPage onNavigate={navigate} />;
      case '/booking-resources':
      case '/booking-resources/':
        return <BookingResourcesPage onNavigate={navigate} />;
      case '/news':
      case '/news/':
        return <NewsPage onNavigate={navigate} />;
      case '/about':
      case '/about/':
        return <AboutPage onNavigate={navigate} />;
      case '/contact':
      case '/contact/':
        return <ContactPage />;
      case '/login':
      case '/login/':
      case '/auth':
      case '/auth/':
        return <TravelerLoginPage onNavigate={navigate} />;
      case '/account':
      case '/account/':
        return <AccountPage onNavigate={navigate} onSelectTour={handleSelectTour} />;
      case '/operations':
      case '/operations/':
      case '/operations/login':
      case '/operations/login/':
        return <OperationsPage onNavigate={navigate} onSelectTour={handleSelectTour} />;
      case '/admin':
      case '/admin/':
      case '/admin/login':
      case '/admin/login/':
        return <AdminPage onSelectTour={handleSelectTour} onNavigate={navigate} />;
      case '/advisor':
      case '/advisor/':
      case '/consultant':
      case '/consultant/':
        return <AdvisorPage onNavigate={navigate} onSelectTour={handleSelectTour} />;
      case '/terms':
      case '/terms/':
      case '/bookingterms':
      case '/bookingterms/':
      case '/booking-terms':
      case '/booking-terms/':
      case '/terms-and-conditions':
      case '/terms-and-conditions/':
        return <PoliciesPage initialTab="terms" onNavigate={navigate} />;
      case '/privacy':
      case '/privacy/':
      case '/privacypolicy':
      case '/privacypolicy/':
      case '/privacy-policy':
      case '/privacy-policy/':
        return <PoliciesPage initialTab="privacy" onNavigate={navigate} />;
      case '/modern-slavery':
      case '/modern-slavery/':
      case '/modern-slavery-act':
      case '/modern-slavery-act/':
        return <PoliciesPage initialTab="modern-slavery" onNavigate={navigate} />;
      case '/sustainable-tourism':
      case '/sustainable-tourism/':
      case '/sustainability':
      case '/sustainability/':
        return <PoliciesPage initialTab="sustainable-tourism" onNavigate={navigate} />;
      case '/responsible-travel':
      case '/responsible-travel/':
      case '/responsibletravel':
      case '/responsibletravel/':
      case '/fairtravels':
      case '/fairtravels/':
      case '/fair-travels':
      case '/fair-travels/':
        return <PoliciesPage initialTab="responsible-travel" onNavigate={navigate} />;
      case '/atlas-cares':
      case '/atlas-cares/':
      case '/cares':
      case '/cares/':
        return <PoliciesPage initialTab="atlas-cares" onNavigate={navigate} />;
      case '/policies':
      case '/policies/':
        return <PoliciesPage initialTab="terms" onNavigate={navigate} />;
      case '/sitemap':
      case '/sitemap/':
      case '/sitemap.html':
        return (
          <SitemapPage
            onNavigate={navigate}
            onSelectTour={handleSelectTour}
            onSelectPost={handleSelectPost}
          />
        );
      case '/':
        return (
          <HomePage
            onNavigate={navigate}
            onSelectTour={handleSelectTour}
            onSelectRegion={handleSelectRegion}
            onSelectContinent={handleSelectContinent}
            onSelectCountry={handleSelectCountry}
          />
        );
      default:
        return <NotFoundPage onNavigate={navigate} />;
    }
  };

  return (
    <ErrorBoundary>
      <AuthProvider>
        <ToursProvider>
          <ReviewsProvider>
            <CurrencyProvider>
              <ComparisonProvider>
                <AppLayout
                  currentPath={currentPath}
                  navigate={navigate}
                  renderCurrentPage={renderCurrentPage}
                  handleSelectTour={handleSelectTour}
                  handleBookTour={handleBookTour}
                  handleSelectContinent={handleSelectContinent}
                  handleSelectCountry={handleSelectCountry}
                />
              </ComparisonProvider>
            </CurrencyProvider>
          </ReviewsProvider>
        </ToursProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
