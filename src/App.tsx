/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { CurrencyProvider } from './context/CurrencyContext';
import { AuthProvider } from './context/AuthContext';
import { ToursProvider } from './context/ToursContext';
import { ReviewsProvider } from './context/ReviewsContext';
import { ComparisonProvider, useComparison } from './context/ComparisonContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ScrollUpDown } from './components/ScrollUpDown';
import { TourComparisonBar } from './components/TourComparisonBar';
import { TourComparisonModal } from './components/TourComparisonModal';
import { StickyInquiryBar } from './components/StickyInquiryBar';
import { HomePage } from './pages/HomePage';
import { ToursPage } from './pages/ToursPage';
import { DayToursPage } from './pages/DayToursPage';
import { TourDetailPage } from './pages/TourDetailPage';
import { BookTourPage } from './pages/BookTourPage';
import type { InstallmentTerms, PaymentPlanType } from './utils/paymentPlans';
import { BlogPage } from './pages/BlogPage';
import { BlogPostPage } from './pages/BlogPostPage';
import { AboutPage } from './pages/AboutPage';
import { ContactPage } from './pages/ContactPage';
import { TravelerLoginPage } from './pages/TravelerLoginPage';
import { AccountPage } from './pages/AccountPage';
import { OperationsPage } from './pages/OperationsPage';
import { AdminPage } from './pages/AdminPage';
import { AdvisorPage } from './pages/AdvisorPage';
import { PoliciesPage, PolicyTab } from './pages/PoliciesPage';
import { SitemapPage } from './pages/SitemapPage';
import { ComparePage } from './pages/ComparePage';
import { RoomingSelection } from './data/toursData';
import { updatePageSEO } from './utils/tourSeo';

// Inner layout component to access comparison context
const AppLayout: React.FC<{
  currentPath: string;
  navigate: (path: string) => void;
  renderCurrentPage: () => React.ReactNode;
  handleSelectTour: (slug: string) => void;
  handleBookTour: (slug: string) => void;
}> = ({ currentPath, navigate, renderCurrentPage, handleSelectTour, handleBookTour }) => {
  const { isComparisonModalOpen, closeComparisonModal } = useComparison();

  const isBookingFlow = currentPath.includes('/book');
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
        {renderCurrentPage()}
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <Navbar currentPath={currentPath} onNavigate={navigate} />
      {!isBookingFlow && <StickyInquiryBar />}
      <main className="flex-1">{renderCurrentPage()}</main>
      <Footer onNavigate={navigate} />
      <ScrollUpDown />

      {/* Floating Bottom Comparison Tray */}
      <TourComparisonBar onNavigateCompare={() => navigate('/compare')} />

      {/* Side-by-Side Comparison Modal */}
      <TourComparisonModal
        isOpen={isComparisonModalOpen}
        onClose={closeComparisonModal}
        onSelectTour={handleSelectTour}
        onBookTour={handleBookTour}
      />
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

  useEffect(() => {
    // Tour detail & blog post detail pages manage their own richer entity Schema.org JSON-LD
    if (
      (currentPath.startsWith('/tours/') && currentPath !== '/tours/') ||
      (currentPath.startsWith('/blog/') && currentPath !== '/blog/')
    ) {
      return;
    }

    const clean = currentPath === '/' ? '/' : currentPath.replace(/\/+$/, '');
    switch (clean) {
      case '/tours':
        updatePageSEO({
          path: '/tours',
          title: 'Multi-Day Small Group Expeditions | Atlas Global Tours',
          description:
            'Explore small-group multi-day journeys across Europe, Asia, Africa, and the Middle East led exclusively by licensed local guides.',
          pageType: 'CollectionPage',
          breadcrumbs: [
            { name: 'Home', path: '/' },
            { name: 'Multi-Day Expeditions', path: '/tours' },
          ],
        });
        break;
      case '/day-tours':
        updatePageSEO({
          path: '/day-tours',
          title: 'Day Tours & Guided Excursions | Atlas Global Tours',
          description:
            'Small-group day tours and cultural walking excursions led by licensed local historians with skip-the-line access.',
          pageType: 'CollectionPage',
          breadcrumbs: [
            { name: 'Home', path: '/' },
            { name: 'Day Tours & Excursions', path: '/day-tours' },
          ],
        });
        break;
      case '/compare':
        updatePageSEO({
          path: '/compare',
          title: 'Compare Small Group Tours Side by Side | Atlas Global Tours',
          description:
            'Compare itineraries, group sizes, departure dates, inclusions, and seasonal pricing side by side.',
          pageType: 'WebPage',
          breadcrumbs: [
            { name: 'Home', path: '/' },
            { name: 'Compare Tours', path: '/compare' },
          ],
        });
        break;
      case '/blog':
        updatePageSEO({
          path: '/blog',
          title: 'Travel Journal & Field Notes | Atlas Global Tours',
          description:
            'Seasonal guides, hiking notes, culinary stories, and expedition dispatches from Atlas Global Tours field leaders.',
          pageType: 'CollectionPage',
          breadcrumbs: [
            { name: 'Home', path: '/' },
            { name: 'Journal & Field Notes', path: '/blog' },
          ],
        });
        break;
      case '/about':
        updatePageSEO({
          path: '/about',
          title: 'About Our Mission & Licensed Local Guides | Atlas Global Tours',
          description:
            'Founded in 2012, Atlas Global Tours operates small-group journeys of up to 10 guests with 100% licensed local guides.',
          pageType: 'AboutPage',
          breadcrumbs: [
            { name: 'Home', path: '/' },
            { name: 'About Us', path: '/about' },
          ],
        });
        break;
      case '/contact':
        updatePageSEO({
          path: '/contact',
          title: 'Contact & Custom Trip Inquiry | Atlas Global Tours',
          description:
            'Speak directly with our expedition specialists by email, phone, or WhatsApp for tailored itineraries and group departures.',
          pageType: 'ContactPage',
          breadcrumbs: [
            { name: 'Home', path: '/' },
            { name: 'Contact', path: '/contact' },
          ],
        });
        break;
      case '/advisor':
      case '/consultant':
        updatePageSEO({
          path: '/advisor',
          title: 'Travel Advisor & Agent Portal | Atlas Global Tours',
          description:
            'Partner with Atlas Global Tours: dedicated travel advisor portal with competitive commissions and direct support.',
          pageType: 'WebPage',
          breadcrumbs: [
            { name: 'Home', path: '/' },
            { name: 'Advisor Portal', path: '/advisor' },
          ],
        });
        break;
      case '/sustainable-tourism':
      case '/sustainability':
        updatePageSEO({
          path: '/sustainable-tourism',
          title: 'Sustainable Tourism Policy | Atlas Global Tours',
          description:
            'Our commitment to low-impact small-group travel, heritage preservation, and local community partnerships.',
          pageType: 'WebPage',
          breadcrumbs: [
            { name: 'Home', path: '/' },
            { name: 'Sustainable Tourism', path: '/sustainable-tourism' },
          ],
        });
        break;
      case '/responsible-travel':
      case '/responsibletravel':
      case '/fairtravels':
      case '/fair-travels':
        updatePageSEO({
          path: '/responsible-travel',
          title: 'Responsible Travel Charter | Atlas Global Tours',
          description:
            'Fair wages for licensed local guides, micro-economy support, and ethical wildlife and cultural practices.',
          pageType: 'WebPage',
          breadcrumbs: [
            { name: 'Home', path: '/' },
            { name: 'Responsible Travel', path: '/responsible-travel' },
          ],
        });
        break;
      case '/atlas-cares':
      case '/cares':
        updatePageSEO({
          path: '/atlas-cares',
          title: 'Atlas Cares Community Initiative | Atlas Global Tours',
          description:
            'Direct community giveback supporting local education, artisans, and regional conservation initiatives.',
          pageType: 'WebPage',
          breadcrumbs: [
            { name: 'Home', path: '/' },
            { name: 'Atlas Cares', path: '/atlas-cares' },
          ],
        });
        break;
      case '/modern-slavery':
      case '/modern-slavery-act':
        updatePageSEO({
          path: '/modern-slavery-act',
          title: 'Modern Slavery & Human Trafficking Statement | Atlas Global Tours',
          description:
            'Transparency statement on ethical labor standards and human rights across our global supply chain.',
          pageType: 'WebPage',
          breadcrumbs: [
            { name: 'Home', path: '/' },
            { name: 'Modern Slavery Act', path: '/modern-slavery-act' },
          ],
        });
        break;
      case '/terms':
      case '/bookingterms':
      case '/booking-terms':
      case '/terms-and-conditions':
        updatePageSEO({
          path: '/terms',
          title: 'Booking Terms & Conditions | Atlas Global Tours',
          description:
            'Review deposit schedules, installment terms, cancellation windows, and traveler responsibilities.',
          pageType: 'WebPage',
          breadcrumbs: [
            { name: 'Home', path: '/' },
            { name: 'Terms & Conditions', path: '/terms' },
          ],
        });
        break;
      case '/privacy':
      case '/privacypolicy':
      case '/privacy-policy':
        updatePageSEO({
          path: '/privacy',
          title: 'Privacy & Cookie Policy | Atlas Global Tours',
          description:
            'How Atlas Global Tours safeguards traveler personal data, encrypted bookings, and privacy rights.',
          pageType: 'WebPage',
          breadcrumbs: [
            { name: 'Home', path: '/' },
            { name: 'Privacy Policy', path: '/privacy' },
          ],
        });
        break;
      case '/policies':
        updatePageSEO({
          path: '/policies',
          title: 'Policies, Ethics & Legal Charters | Atlas Global Tours',
          description:
            'Booking terms, privacy policy, sustainable tourism, responsible travel, and compliance standards.',
          pageType: 'WebPage',
          breadcrumbs: [
            { name: 'Home', path: '/' },
            { name: 'Policies', path: '/policies' },
          ],
        });
        break;
      case '/login':
      case '/auth':
      case '/account':
      case '/operations':
      case '/operations/login':
      case '/admin':
      case '/admin/login':
        updatePageSEO({
          path: clean,
          title: 'Account & Portal Access | Atlas Global Tours',
          description: 'Secure sign-in portal for Atlas Global Tours.',
          pageType: 'WebPage',
          noindex: true,
        });
        break;
      case '/sitemap':
      case '/sitemap.html':
        // SitemapPage manages its own CollectionPage + ItemList schema once tours & posts hydrate
        break;
      case '/':
      default:
        updatePageSEO({
          path: '/',
          title: 'Atlas Global Tours | Authentic Small Group Journeys Worldwide',
          description:
            'Small group multi-day expeditions and day tours worldwide across Europe, Asia, Africa, the Mediterranean, and the Americas — run exclusively by licensed local guides.',
          pageType: 'WebPage',
          breadcrumbs: [{ name: 'Home', path: '/' }],
        });
        break;
    }
  }, [currentPath]);

  const navigate = (path: string) => {
    if (path !== currentPath) {
      window.history.pushState({}, '', path);
      setCurrentPath(path);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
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
      return (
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
      );
    }

    // Dynamic tour detail: /tours/:slug
    if (currentPath.startsWith('/tours/')) {
      const slug = currentPath.replace('/tours/', '').split('/')[0];
      return (
        <TourDetailPage
          slug={slug}
          onNavigate={navigate}
          onSelectTour={handleSelectTour}
          onBookTour={handleBookTour}
        />
      );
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
      default:
        return (
          <HomePage
            onNavigate={navigate}
            onSelectTour={handleSelectTour}
            onSelectRegion={handleSelectRegion}
            onSelectContinent={handleSelectContinent}
            onSelectCountry={handleSelectCountry}
          />
        );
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
                />
              </ComparisonProvider>
            </CurrencyProvider>
          </ReviewsProvider>
        </ToursProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
