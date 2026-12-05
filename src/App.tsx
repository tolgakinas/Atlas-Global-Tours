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
    roomSelections?: RoomingSelection[]
  ) => {
    setBookingParams({ departureId, guests, roomSelections });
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
