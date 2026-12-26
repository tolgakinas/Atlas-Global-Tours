import React, { createContext, useContext, useState, useEffect, useMemo, useCallback, useSyncExternalStore } from 'react';
import { HERO_POSTER_URL } from '../data/heroMedia';
import {
  Tour,
  TOURS_DATA,
  isPastDepartureDate,
} from '../data/toursData';
import { loadTourDetails, onTourDetails, tourDetailsVersion } from '../data/tourDetails';
import { mergeTourCatalogue } from '../utils/tourCatalogue';
import { extractDepartureDeltas, followBasePrice } from '../utils/departurePricing';
import { withSale } from '../utils/tourDeals';
import { paymentChanges } from '../utils/paymentEntry';
import { useAuth } from './AuthContext';
import { loadSiteData, saveSite, type AdminSiteData, type SaveResult, type SiteData, type TourChange } from '../utils/siteData';

export interface SiteContent {
  heroTagline: string;
  heroHeadline: string;
  heroSubtitle: string;
  heroVideoUrl?: string;
  heroVideoMobileUrl?: string;
  vimeoId: string;
  vimeoPoster: string;
  brandEthosTitle: string;
  brandEthosText1: string;
  brandEthosText2: string;
  licensedGuideStat: string;
  maxPaxStat: string;
  officeIstanbul: string;
  officeUS: string;
  contactEmail: string;
  contactPhone: string;
  emergencyPhone: string;
  defaultSingleSupplementPercent?: number;
  roomPolicyNoteDouble?: string;
  roomPolicyNoteTwin?: string;
  roomPolicyNoteSingle?: string;
  tiktokUrl?: string;
  linkedinUrl?: string;
  facebookUrl?: string;
  instagramUrl?: string;
  xUrl?: string;
  youtubeUrl?: string;
  pinterestUrl?: string;
  whatsappUrl?: string;
  astaLogoUrl?: string;
  irsLogoUrl?: string;
  tourRadarUrl?: string;
  tourhubUrl?: string;
  travelstrideUrl?: string;
  viatorUrl?: string;
  getYourGuideUrl?: string;
  trustpilotUrl?: string;
  responsibleTravelUrl?: string;
  tripadvisorUrl?: string;
  bookmundiUrl?: string;
  trustedSiteUrl?: string;
  trustedSiteLogoUrl?: string;
}

export const DEFAULT_SITE_CONTENT: SiteContent = {
  heroTagline: 'Türkiye specialists & Worldwide Journeys · Since 2012',
  heroHeadline: 'Small group immersive tours run by locals.',
  heroSubtitle: 'Multi-day journeys categorized regarding continents & places — spanning Europe (Istanbul, Aegean, Balkans), Asia (Cappadocia, Mesopotamia, Caucasus, Middle East, Vietnam), and Africa (Egypt, Morocco, Kenya).',
  heroVideoUrl: 'https://d25tul17qsylcj.cloudfront.net/asw_public_landscape_20241029.mp4',
  heroVideoMobileUrl: 'https://d25tul17qsylcj.cloudfront.net/asw_public_portrait_20241029.mp4',
  vimeoId: '347747035',
  vimeoPoster: HERO_POSTER_URL,
  brandEthosTitle: 'Travel designed like you are visiting old friends.',
  brandEthosText1: 'We started Atlas Global Tours with one principle: skip the megaphone bus tours. Instead, we travel in small groups of up to 10 guests with local guides who grew up in the cities, coastlines, and regions they share with you.',
  brandEthosText2: 'Across continents, you will share meals at family tables, linger in historic old-town squares and local cafés, and explore iconic trails long after the day-tripper coaches have departed.',
  licensedGuideStat: '100% Licensed Ministry Guides',
  maxPaxStat: 'Max 10 Travellers per group',
  officeIstanbul: 'Blackout 211-67 Sisli ISTANBUL',
  officeUS: '1209 MOUNTAIN ROAD PL NE STE N., NM 87110, ALBUQUERQUE',
  contactEmail: 'info@atlasglobaltours.com',
  contactPhone: '+1(505) 581 6707',
  emergencyPhone: '+1(505) 581 6707',
  defaultSingleSupplementPercent: 15,
  roomPolicyNoteDouble: 'Double room for couples (1 large bed).',
  roomPolicyNoteTwin: 'Twin share can be shared by two same-gender travellers or friends (2 single beds).',
  roomPolicyNoteSingle: 'Single room for solo travelers (subject to apply single supplement: trip price + 15% more).',
  tiktokUrl: 'https://www.tiktok.com/@atlasglobaltours',
  linkedinUrl: 'https://www.linkedin.com/company/atlas-global-tours',
  facebookUrl: 'https://facebook.com/atlasglobaltours',
  instagramUrl: 'https://instagram.com/atlasglobaltours',
  xUrl: 'https://x.com/atlasglobaltours',
  youtubeUrl: 'https://youtube.com/@atlasglobaltours',
  pinterestUrl: 'https://www.pinterest.com/atlasglobaltours',
  whatsappUrl: 'https://wa.me/15055816707',
  astaLogoUrl: 'https://www.astanyc.com/uploads/1/3/1/3/131383421/astalogonew_4.png',
  irsLogoUrl: 'https://1000logos.net/wp-content/uploads/2022/03/IRS-Logo-1862-500x281.png',
  tourRadarUrl: 'https://www.tourradar.com/o/atlas-global-tours',
  tourhubUrl: 'https://tourhub.co/search/operator/Atlas%20Global%20Tours',
  travelstrideUrl: 'https://www.travelstride.com/tour-operators/atlas-global-tours',
  viatorUrl: 'https://www.viator.com/operator/5592559',
  getYourGuideUrl: 'https://www.getyourguide.com/atlas-global-tours-s644611/',
  trustpilotUrl: 'https://www.trustpilot.com/review/atlasglobaltours.com',
  responsibleTravelUrl: 'https://www.responsibletravel.com/',
  tripadvisorUrl: 'https://www.tripadvisor.com/Attraction_Review-g293974-d33351920-Reviews-Atlas_Global_Tours-Istanbul.html',
  bookmundiUrl: 'https://www.bookmundi.com/o/atlas-global-tours',
  trustedSiteUrl: 'https://www.trustedsite.com/verify?host=atlasglobaltours.com',
  trustedSiteLogoUrl: '/logos/trustedsite-certified-secure.svg',
};

export type FilterCategory = 'all' | 'name' | 'destination' | 'activity';

interface ToursContextType {
  tours: Tour[];
  /** An advisor is signed in: `tours` has the full prices and no sales. */
  fullPrices: boolean;
  /** The tours without the sale, whoever is signed in. */
  fullPriceTours: Tour[];
  siteContent: SiteContent;
  getTourBySlug: (slug: string) => Tour | undefined;
  /** The tours as saved, without closed dates and this browser's own bookings: what the admin panel edits. */
  editableTours: Tour[];
  /** What the team changed, per tour. */
  tourChanges: TourChange[];
  saveTour: (tour: Tour) => Promise<SaveResult>;
  /** Takes a tour off the site. One that comes with the site can be put back with undoTourChanges. */
  removeTour: (tour: Tour) => Promise<SaveResult>;
  undoTourChanges: (tourId: string) => Promise<SaveResult>;
  saveSiteContent: (content: SiteContent) => Promise<SaveResult>;
  /** Shows an admin the drafts as well. */
  showAdminSite: (data: AdminSiteData) => void;
  bookDepartureSeats: (
    tourIdOrSlug: string,
    departureIdOrStartDate: string,
    passengers: number
  ) => { remainingSeats: number; capacity: number; departureId: string } | null;
  releaseDepartureSeats: (
    tourIdOrSlug: string,
    departureIdOrStartDate: string,
    passengers: number
  ) => void;
  // Search & Filter State
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  selectedDestinationFilter: string;
  setSelectedDestinationFilter: (destination: string) => void;
  selectedActivityFilter: string;
  setSelectedActivityFilter: (activity: string) => void;
  filterMode: FilterCategory;
  setFilterMode: (mode: FilterCategory) => void;
  clearFilters: () => void;
  filteredTours: Tour[];
}

const ToursContext = createContext<ToursContextType | undefined>(undefined);

/** Set while an advisor is signed in, so the next page does not start with sale prices. */
const FULL_PRICES_KEY = 'agt_full_prices';

const SEAT_BOOKINGS_KEY = 'agt_seat_bookings_v1';

type SeatBookings = Record<string, Record<string, number>>;

/** What is left of a changed tour once everything equal to the published tour is taken out. */
function tourDifferences(tour: Tour, published: Tour): Partial<Tour> {
  const skip = new Set(['departuresList', 'departure_price_overrides', 'custom_departures', 'removed_departure_ids', 'created_at', 'updated_at']);
  const next = tour as unknown as Record<string, unknown>;
  const before = published as unknown as Record<string, unknown>;
  const changes: Record<string, unknown> = {};
  for (const key of new Set([...Object.keys(before), ...Object.keys(next)])) {
    if (!skip.has(key) && JSON.stringify(next[key]) !== JSON.stringify(before[key])) changes[key] = next[key] ?? null;
  }
  const dates = followBasePrice(published.departuresList || [], published.price_cents, tour.price_cents);
  for (const [key, value] of Object.entries(extractDepartureDeltas(tour, { ...published, departuresList: dates }))) {
    if (value !== undefined) changes[key] = value;
  }
  return changes as Partial<Tour>;
}

/** A tour added in the admin panel; its dates already have their final prices. */
function ownTour(tour: Tour): Tour {
  const { departure_price_overrides: _prices, custom_departures: _added, removed_departure_ids: _removed, ...rest } = tour;
  return rest;
}

export const ToursProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // TOURS_DATA gains the tours' details when they load; everything built from it follows.
  const details = useSyncExternalStore(onTourDetails, tourDetailsVersion);
  const publishedById = useMemo(() => new Map(mergeTourCatalogue(TOURS_DATA, [], []).map((t) => [t.id, t])), [details]);

  const [tourChanges, setTourChanges] = useState<TourChange[]>([]);
  const [closedDates, setClosedDates] = useState<NonNullable<SiteData['closedDates']>>([]);
  const [siteContent, setSiteContent] = useState<SiteContent>(DEFAULT_SITE_CONTENT);
  // Places taken by bookings made in this browser.
  const [seatBookings, setSeatBookings] = useState<SeatBookings>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(SEAT_BOOKINGS_KEY) || '{}');
      return saved && typeof saved === 'object' ? saved : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      if (Object.keys(seatBookings).length > 0) localStorage.setItem(SEAT_BOOKINGS_KEY, JSON.stringify(seatBookings));
      else localStorage.removeItem(SEAT_BOOKINGS_KEY);
    } catch {
      // Storage may be off; the places are only a hint in this browser.
    }
  }, [seatBookings]);

  // What the team changed since the site was published.
  useEffect(() => {
    let active = true;
    void loadSiteData().then((data) => {
      if (!active || !data) return;
      if (data.siteContent) setSiteContent({ ...DEFAULT_SITE_CONTENT, ...data.siteContent });
      if (data.tourOverrides?.length) setTourChanges(data.tourOverrides);
      if (data.closedDates?.length) setClosedDates(data.closedDates);
    });
    return () => {
      active = false;
    };
  }, []);

  const editableTours = useMemo(() => mergeTourCatalogue(TOURS_DATA, tourChanges, []), [tourChanges, details]);

  const { user, authLoading } = useAuth();
  const [startedFull] = useState(() => {
    try {
      return localStorage.getItem(FULL_PRICES_KEY) === '1';
    } catch {
      return false;
    }
  });
  const fullPrices = user ? user.role === 'advisor' : authLoading && startedFull;
  useEffect(() => {
    if (authLoading) return;
    try {
      if (fullPrices) localStorage.setItem(FULL_PRICES_KEY, '1');
      else localStorage.removeItem(FULL_PRICES_KEY);
    } catch {
      // Without storage the full prices show once the sign-in has loaded.
    }
  }, [authLoading, fullPrices]);

  const fullPriceTours = useMemo(() => {
    const byId = new Map(tourChanges.map((c) => [c.tourId, c]));
    const withSeats = Object.entries(seatBookings).map(([tourId, seats]) => ({ ...byId.get(tourId), tourId, seatOverridesJson: seats }));
    const merged =
      withSeats.length > 0
        ? mergeTourCatalogue(TOURS_DATA, [...tourChanges.filter((c) => !seatBookings[c.tourId]), ...withSeats], [])
        : editableTours;
    if (closedDates.length === 0) return merged;
    const closed = new Set(closedDates.map((c) => `${c.slug} ${c.date}`));
    return merged.map((t) =>
      closedDates.some((c) => c.slug === t.slug)
        ? { ...t, departuresList: t.departuresList?.map((d) => (closed.has(`${t.slug} ${d.start_date}`) ? { ...d, status: 'sold_out' } : d)) }
        : t
    );
  }, [editableTours, tourChanges, seatBookings, closedDates]);
  const tours = useMemo(() => (fullPrices ? fullPriceTours : fullPriceTours.map((t) => withSale(t))), [fullPriceTours, fullPrices]);

  const showAdminSite = useCallback((data: AdminSiteData) => {
    setTourChanges(data.tours.map((t) => ({ tourId: t.id, deleted: t.deleted, dataJson: t.data })));
    setSiteContent({ ...DEFAULT_SITE_CONTENT, ...data.content });
  }, []);

  const setChange = (tourId: string, change: TourChange | null) =>
    setTourChanges((prev) => [...(change ? [change] : []), ...prev.filter((c) => c.tourId !== tourId)]);

  const saveTour = async (tour: Tour): Promise<SaveResult> => {
    if (tour.is_published && (!tour.title.trim() || tour.price_cents < 100 || !tour.hero_image)) {
      return { ok: false, error: 'A tour on the website needs at least a title, a price and a main photo.' };
    }
    const published = publishedById.get(tour.id);
    const data: Partial<Tour> = published ? tourDifferences(tour, published) : ownTour(tour);
    if (Object.keys(data).length === 0) return undoTourChanges(tour.id);
    const result = await saveSite({ kind: 'tour', id: tour.id, slug: tour.slug, data, pay: paymentChanges(tour, published) });
    if (result.ok) setChange(tour.id, { tourId: tour.id, dataJson: data });
    return result;
  };

  const removeTour = async (tour: Tour): Promise<SaveResult> => {
    const published = publishedById.has(tour.id);
    const result = await saveSite(
      published ? { kind: 'tour', id: tour.id, slug: tour.slug, deleted: true, pay: { off: true } } : { kind: 'tour', id: tour.id, remove: true }
    );
    if (result.ok) setChange(tour.id, published ? { tourId: tour.id, deleted: true } : null);
    return result;
  };

  const undoTourChanges = async (tourId: string): Promise<SaveResult> => {
    const result = await saveSite({ kind: 'tour', id: tourId, remove: true });
    if (result.ok) setChange(tourId, null);
    return result;
  };

  const saveSiteContent = async (content: SiteContent): Promise<SaveResult> => {
    const data = Object.fromEntries(
      Object.entries(content).filter(([key, value]) => value !== DEFAULT_SITE_CONTENT[key as keyof SiteContent])
    );
    const result = await saveSite({ kind: 'content', id: 'site', data });
    if (result.ok) setSiteContent({ ...DEFAULT_SITE_CONTENT, ...data });
    return result;
  };

  // Helper
  const getTourBySlug = (slug: string) => {
    return tours.find((t) => t.slug === slug);
  };

  // Decrement available seats on a specific tour departure when a booking is completed
  const bookDepartureSeats = (
    tourIdOrSlug: string,
    departureIdOrStartDate: string,
    passengers: number
  ): { remainingSeats: number; capacity: number; departureId: string } | null => {
    const pax = Math.max(1, Math.floor(passengers));
    let result: { remainingSeats: number; capacity: number; departureId: string } | null = null;

    if (isPastDepartureDate(departureIdOrStartDate)) {
      return null;
    }

    const currentTour = tours.find((t) => t.id === tourIdOrSlug || t.slug === tourIdOrSlug);
    const currentDep = currentTour?.departuresList?.find(
      (d) => d.id === departureIdOrStartDate || d.start_date === departureIdOrStartDate
    );
    if (currentDep) {
      if (isPastDepartureDate(currentDep.start_date)) {
        return null;
      }
      const nextBooked = Math.min(currentDep.capacity, currentDep.seats_booked + pax);
      result = {
        remainingSeats: Math.max(0, currentDep.capacity - nextBooked),
        capacity: currentDep.capacity,
        departureId: currentDep.id,
      };
    }

    if (currentTour && currentDep) {
      const booked = Math.min(currentDep.capacity, currentDep.seats_booked + pax);
      setSeatBookings((prev) => ({ ...prev, [currentTour.id]: { ...prev[currentTour.id], [currentDep.id]: booked } }));
    }

    return result;
  };

  // Restore seats if a booking is cancelled
  const releaseDepartureSeats = (
    tourIdOrSlug: string,
    departureIdOrStartDate: string,
    passengers: number
  ) => {
    const pax = Math.max(1, Math.floor(passengers));
    const currentTour = tours.find((t) => t.id === tourIdOrSlug || t.slug === tourIdOrSlug);
    const currentDep = currentTour?.departuresList?.find(
      (d) => d.id === departureIdOrStartDate || d.start_date === departureIdOrStartDate
    );
    if (!currentTour || !currentDep) return;
    const booked = Math.max(0, currentDep.seats_booked - pax);
    setSeatBookings((prev) => ({ ...prev, [currentTour.id]: { ...prev[currentTour.id], [currentDep.id]: booked } }));
  };

  // 5. Search & Filter State
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedDestinationFilter, setSelectedDestinationFilter] = useState<string>('All');
  const [selectedActivityFilter, setSelectedActivityFilter] = useState<string>('All');
  const [filterMode, setFilterMode] = useState<FilterCategory>('all');

  // The search also looks in the long descriptions.
  const searching = searchQuery.trim() !== '';
  useEffect(() => {
    if (searching) loadTourDetails().catch(() => {});
  }, [searching]);

  const clearFilters = () => {
    setSearchQuery('');
    setSelectedDestinationFilter('All');
    setSelectedActivityFilter('All');
    setFilterMode('all');
  };

  const filteredTours = useMemo(() => {
    return tours.filter((tour) => {
      if (!tour.is_published) return false;

      // 1. Text Search filtering (by name, destination, activity type, summary)
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();

        const matchesName =
          tour.title.toLowerCase().includes(q) ||
          (tour.code && tour.code.toLowerCase().includes(q));

        const matchesDestination =
          (tour.place && tour.place.toLowerCase().includes(q)) ||
          (tour.region && tour.region.toLowerCase().includes(q)) ||
          (tour.continent && tour.continent.toLowerCase().includes(q)) ||
          tour.countries.some((c) => c.toLowerCase().includes(q));

        const matchesActivity =
          tour.themes.some((t) => t.toLowerCase().includes(q)) ||
          (tour.activity_level && tour.activity_level.toLowerCase().includes(q)) ||
          (tour.travel_style && tour.travel_style.toLowerCase().includes(q)) ||
          (tour.difficulty && tour.difficulty.toLowerCase().includes(q));

        const matchesSummary =
          (tour.summary && tour.summary.toLowerCase().includes(q)) ||
          (tour.description && tour.description.toLowerCase().includes(q));

        if (filterMode === 'name') {
          if (!matchesName) return false;
        } else if (filterMode === 'destination') {
          if (!matchesDestination) return false;
        } else if (filterMode === 'activity') {
          if (!matchesActivity) return false;
        } else {
          // 'all' mode: matches any of name, destination, activity, or summary
          if (!matchesName && !matchesDestination && !matchesActivity && !matchesSummary) {
            return false;
          }
        }
      }

      // 2. Destination filter
      if (selectedDestinationFilter && selectedDestinationFilter !== 'All') {
        const dest = selectedDestinationFilter.toLowerCase();
        const matchesDest =
          (tour.continent && tour.continent.toLowerCase() === dest) ||
          tour.countries.some((c) => c.toLowerCase() === dest) ||
          (tour.region && tour.region.toLowerCase().includes(dest)) ||
          (tour.place && tour.place.toLowerCase().includes(dest));
        if (!matchesDest) return false;
      }

      // 3. Activity type filter
      if (selectedActivityFilter && selectedActivityFilter !== 'All') {
        const act = selectedActivityFilter.toLowerCase();
        const matchesAct =
          tour.themes.some((t) => t.toLowerCase() === act) ||
          (tour.activity_level && tour.activity_level.toLowerCase() === act) ||
          (tour.travel_style && tour.travel_style.toLowerCase() === act);
        if (!matchesAct) return false;
      }

      return true;
    });
  }, [tours, searchQuery, selectedDestinationFilter, selectedActivityFilter, filterMode]);

  return (
    <ToursContext.Provider
      value={{
        tours,
        fullPrices,
        fullPriceTours,
        siteContent,
        getTourBySlug,
        editableTours,
        tourChanges,
        saveTour,
        removeTour,
        undoTourChanges,
        saveSiteContent,
        showAdminSite,
        bookDepartureSeats,
        releaseDepartureSeats,
        searchQuery,
        setSearchQuery,
        selectedDestinationFilter,
        setSelectedDestinationFilter,
        selectedActivityFilter,
        setSelectedActivityFilter,
        filterMode,
        setFilterMode,
        clearFilters,
        filteredTours,
      }}
    >
      {children}
    </ToursContext.Provider>
  );
};

/** Like useTours, but returns undefined outside a ToursProvider (used when pages are prerendered at build time). */
export const useOptionalTours = () => useContext(ToursContext);

export const useTours = () => {
  const context = useContext(ToursContext);
  if (!context) {
    throw new Error('useTours must be used within a ToursProvider');
  }
  return context;
};
