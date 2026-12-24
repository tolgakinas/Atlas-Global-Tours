import React, { useState, useMemo, useEffect } from 'react';
import { Search, MapPin, SlidersHorizontal, RotateCcw, Compass, LayoutGrid, Layers, Globe, Sparkles } from 'lucide-react';
import { DESTINATION_COUNTRIES, DestinationCountry, tourMatchesCountry, Tour } from '../data/toursData';
import { useTours } from '../context/ToursContext';
import { useComparison } from '../context/ComparisonContext';
import { TourCard } from '../components/TourCard';
import { DestinationGuide } from '../components/DestinationGuide';
import { ExternalReviews } from '../components/ExternalReviews';
import { externalReviewsForCountry } from '../data/externalReviews';
import { destinationGuide } from '../data/destinationGuides';
import { destinationTravelAdvice } from '../data/tourTravelAdvice';
import { TourTravelAdviceNote } from '../components/TourTravelAdviceNote';
import { TOURS_HUB_COPY } from '../data/toursHubCopy';
import { HUB_FAQ_HEADING, TOURS_HUB_FAQS } from '../data/hubFaqs';
import { FAQAccordion } from '../components/FAQAccordion';
import { DestinationComparisonSection, ToursHubComparison } from '../components/TourComparisonSections';
import { DestinationDealsBanner } from '../components/DestinationDealsBanner';

interface ToursPageProps {
  onSelectTour: (slug: string) => void;
  initialContinent?: string;
  initialRegion?: string;
  initialCountry?: string;
  /** Set on /destinations/:country landing pages: pre-filters and gives the page its own heading. */
  destination?: DestinationCountry;
  onNavigate?: (path: string) => void;
}

export const ToursPage: React.FC<ToursPageProps> = ({
  onSelectTour,
  initialContinent,
  initialRegion,
  initialCountry,
  destination,
  onNavigate,
}) => {
  const {
    tours,
    searchQuery,
    setSearchQuery,
    selectedActivityFilter,
    setSelectedActivityFilter,
    clearFilters,
  } = useTours();
  const { comparedSlugs, openComparisonModal } = useComparison();
  const [selectedContinent, setSelectedContinent] = useState<string>(destination?.continent || initialContinent || 'All');
  const [selectedCountry, setSelectedCountry] = useState<string>(destination?.name || initialCountry || 'All');
  const [search, setSearch] = useState(searchQuery || '');
  const [selectedTheme, setSelectedTheme] = useState(
    selectedActivityFilter !== 'All' ? selectedActivityFilter : 'All'
  );
  const [selectedDuration, setSelectedDuration] = useState('All');
  const [selectedDifficulty, setSelectedDifficulty] = useState('All');
  const [viewMode, setViewMode] = useState<'grouped' | 'grid'>('grouped');

  // Sync when ToursContext search query changes (e.g. from header search bar)
  useEffect(() => {
    setSearch(searchQuery);
  }, [searchQuery]);

  // Apply URL query parameters (?q=...&region=...) from SearchAction or declarative WebMCP form submits
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const q = (params.get('q') || params.get('query') || '').trim();
    const region = (params.get('region') || '').trim();
    if (q) {
      setSearch(q);
      setSearchQuery(q);
    }
    if (region && ['Europe', 'Asia', 'Africa'].includes(region)) {
      setSelectedContinent(region);
    }
  }, [setSearchQuery]);

  useEffect(() => {
    if (selectedActivityFilter && selectedActivityFilter !== 'All') {
      setSelectedTheme(selectedActivityFilter);
    }
  }, [selectedActivityFilter]);

  useEffect(() => {
    if (initialContinent) {
      setSelectedContinent(initialContinent);
    }
  }, [initialContinent]);

  useEffect(() => {
    if (initialCountry) {
      setSelectedCountry(initialCountry);
      // Auto-set matching continent if known
      const match = DESTINATION_COUNTRIES.find(
        (c) => c.name.toLowerCase() === initialCountry.toLowerCase()
      );
      if (match) {
        setSelectedContinent(match.continent);
      }
    }
  }, [initialCountry]);

  const multiDayTours = useMemo(() => {
    return tours.filter((t) => t.tour_type === 'multi_day' && t.is_published);
  }, [tours]);

  const continents = ['All', 'Europe', 'Asia', 'Africa'];

  // Countries belonging to the active continent
  const availableCountries = useMemo(() => {
    if (selectedContinent === 'All') return DESTINATION_COUNTRIES;
    return DESTINATION_COUNTRIES.filter((c) => c.continent === selectedContinent);
  }, [selectedContinent]);

  // Available themes
  const themes = useMemo(() => {
    const set = new Set<string>();
    multiDayTours.forEach((t) => {
      t.themes.forEach((th) => set.add(th));
    });
    return ['All', ...Array.from(set).sort()];
  }, [multiDayTours]);

  // Counts by continent
  const continentCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    multiDayTours.forEach((t) => {
      const cont = t.continent || 'Europe';
      counts[cont] = (counts[cont] || 0) + 1;
    });
    return counts;
  }, [multiDayTours]);

  // Filtered tours for search/theme/duration/country
  const filteredTours = useMemo(() => {
    return multiDayTours.filter((tour) => {
      const matchSearch =
        tour.title.toLowerCase().includes(search.toLowerCase()) ||
        tour.summary?.toLowerCase().includes(search.toLowerCase()) ||
        tour.description?.toLowerCase().includes(search.toLowerCase()) ||
        tour.place?.toLowerCase().includes(search.toLowerCase()) ||
        tour.region?.toLowerCase().includes(search.toLowerCase()) ||
        (tour.continent && tour.continent.toLowerCase().includes(search.toLowerCase())) ||
        tour.countries.some((c) => c.toLowerCase().includes(search.toLowerCase()));

      const matchContinent =
        selectedContinent === 'All' || tour.continent === selectedContinent;

      const matchCountry =
        selectedCountry === 'All' || tourMatchesCountry(tour, selectedCountry, tour.continent);

      const matchTheme =
        selectedTheme === 'All' || tour.themes.includes(selectedTheme);

      const matchDifficulty =
        selectedDifficulty === 'All' ||
        tour.difficulty.toLowerCase() === selectedDifficulty.toLowerCase();

      let matchDuration = true;
      if (selectedDuration === 'short') matchDuration = tour.days <= 6;
      else if (selectedDuration === 'medium') matchDuration = tour.days >= 7 && tour.days <= 10;
      else if (selectedDuration === 'long') matchDuration = tour.days > 10;

      return (
        matchSearch &&
        matchContinent &&
        matchCountry &&
        matchTheme &&
        matchDifficulty &&
        matchDuration
      );
    });
  }, [
    multiDayTours,
    search,
    selectedContinent,
    selectedCountry,
    selectedTheme,
    selectedDifficulty,
    selectedDuration,
  ]);

  // Categorize by Continent -> then categorize according to Countries.
  // Rule: If any tour has multiple countries, show the same tour under every regarding country!
  const toursByContinentAndCountry = useMemo(() => {
    const activeContinents =
      selectedContinent === 'All' ? ['Europe', 'Asia', 'Africa'] : [selectedContinent];

    const result: Array<{
      continent: string;
      countries: Array<{ countryDef: DestinationCountry; tours: Tour[] }>;
    }> = [];

    activeContinents.forEach((cont) => {
      const countriesInCont = DESTINATION_COUNTRIES.filter((c) => c.continent === cont);
      const countryGroups: Array<{ countryDef: DestinationCountry; tours: Tour[] }> = [];

      countriesInCont.forEach((countryDef: DestinationCountry) => {
        if (selectedCountry !== 'All' && selectedCountry.toLowerCase() !== countryDef.name.toLowerCase()) {
          return;
        }

        // Multi-country rule: Any tour that includes this country will be present under this country!
        const matchingTours = filteredTours.filter((t) =>
          tourMatchesCountry(t, countryDef.name, cont)
        );

        if (matchingTours.length > 0) {
          countryGroups.push({ countryDef, tours: matchingTours });
        }
      });

      if (countryGroups.length > 0) {
        result.push({ continent: cont, countries: countryGroups });
      }
    });

    return result;
  }, [filteredTours, selectedContinent, selectedCountry]);

  // A destination page for a country whose tours are not published yet.
  const comingSoon =
    !!destination &&
    !tours.some((t) => t.is_published !== false && tourMatchesCountry(t, destination.name, destination.continent));

  const resetFilters = () => {
    setSearch('');
    clearFilters();
    setSelectedContinent('All');
    setSelectedCountry('All');
    setSelectedTheme('All');
    setSelectedDuration('All');
    setSelectedDifficulty('All');
  };

  const fallbackImages: Record<string, string> = {
    Europe: '/countries/turkiye-europe.webp',
    Asia: '/countries/jordan.webp',
    Africa: '/countries/egypt.webp',
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Collette-Style Architectural Navy Page Banner */}
      <section className="bg-ink text-white border-b border-white/10">
        <div className="container-page py-12 lg:py-16">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="max-w-2xl">
              {destination ? (
                <>
                  <span className="eyebrow text-sand">{destination.subtitle}</span>
                  <h1 className="mt-2.5 text-4xl font-display font-bold sm:text-5xl text-white leading-tight">
                    {destinationGuide(destination.id)?.heading || `${destination.name} small group tours`}
                  </h1>
                  {(destinationGuide(destination.id)?.intro || [
                    `${destination.description} Every tour is capped at 10 travelers, with an average of 6 to 8.`,
                  ]).map((para) => (
                    <p key={para.slice(0, 40)} className="mt-3 text-white/80 text-sm sm:text-base leading-relaxed">
                      {para}
                    </p>
                  ))}
                </>
              ) : (
                <>
                  <span className="eyebrow text-sand">Small Group Explorations</span>
                  <h1 className="mt-2.5 text-4xl font-display font-bold sm:text-5xl text-white leading-tight">
                    {TOURS_HUB_COPY.heading}
                  </h1>
                  <p className="mt-3 text-white/80 text-sm sm:text-base leading-relaxed">{TOURS_HUB_COPY.intro}</p>
                </>
              )}
            </div>

            {/* View Mode Switch */}
            <div className="flex items-center gap-1 rounded-lg border border-white/15 bg-white/10 p-1 self-start md:self-auto shrink-0 backdrop-blur-xs">
              <button
                type="button"
                onClick={() => setViewMode('grouped')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                  viewMode === 'grouped'
                    ? 'bg-white text-ink shadow-xs'
                    : 'text-white/80 hover:text-white hover:bg-white/10'
                }`}
                title="View trips organized by continents and countries"
              >
                <Layers className="size-3.5" />
                <span>By Country</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                  viewMode === 'grid'
                    ? 'bg-white text-ink shadow-xs'
                    : 'text-white/80 hover:text-white hover:bg-white/10'
                }`}
                title="View all trips in a standard catalog grid"
              >
                <LayoutGrid className="size-3.5" />
                <span>All Tours Grid</span>
              </button>
              {comparedSlugs.length > 0 && (
                <button
                  type="button"
                  onClick={openComparisonModal}
                  className="inline-flex items-center gap-1.5 rounded-md bg-sand text-ink hover:bg-sand/90 px-3 py-2 text-xs font-bold cursor-pointer transition-colors whitespace-nowrap"
                  title="Open side-by-side comparison"
                >
                  <SlidersHorizontal className="size-3.5" />
                  <span>Compare ({comparedSlugs.length})</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      <div className="container-page py-8 lg:py-10">
        {destination && <DestinationDealsBanner destination={destination} onNavigate={onNavigate} />}

        {/* 1. Continents Navigation Tabs */}
        <div className="border-b border-border pb-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {continents.map((cont) => {
                const count =
                  cont === 'All' ? multiDayTours.length : continentCounts[cont] || 0;
                const isSelected = selectedContinent === cont;

                return (
                  <button
                    key={cont}
                    type="button"
                    onClick={() => {
                      setSelectedContinent(cont);
                      setSelectedCountry('All');
                    }}
                    className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-primary text-primary-foreground shadow-xs'
                        : 'border border-border bg-white hover:bg-paper text-foreground'
                    }`}
                  >
                    <Globe className="size-3.5" />
                    <span>{cont === 'All' ? 'All Regions' : cont}</span>
                    <span className={`tabular-nums text-[0.7rem] ${isSelected ? 'text-white/80' : 'text-muted-foreground'}`}>
                      ({count})
                    </span>
                  </button>
                );
              })}
            </div>

            <span className="text-xs font-semibold text-muted-foreground tabular-nums">
              Showing <strong className="text-ink">{filteredTours.length}</strong> guided tour{filteredTours.length !== 1 ? 's' : ''}
            </span>
          </div>
        </div>

        {/* 2. Countries Selector under selected continent */}
        <div className="mt-4 flex items-center gap-1.5 overflow-x-auto pb-2 scrollbar-none">
          <span className="text-[0.7rem] uppercase font-bold tracking-wider text-muted-foreground shrink-0 flex items-center gap-1 mr-1.5">
            <MapPin className="size-3.5 text-primary" /> Country:
          </span>

          <button
            type="button"
            onClick={() => setSelectedCountry('All')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              selectedCountry === 'All'
                ? 'bg-ink text-white'
                : 'border border-border bg-white hover:bg-paper text-muted-foreground hover:text-ink'
            }`}
          >
            All {selectedContinent !== 'All' ? selectedContinent : ''} Countries
          </button>

          {availableCountries.map((country) => {
            const count = multiDayTours.filter((t) =>
              tourMatchesCountry(t, country.name, country.continent)
            ).length;
            if (count === 0) return null;
            const isSelected = selectedCountry.toLowerCase() === country.name.toLowerCase();

            return (
              <button
                key={country.id}
                type="button"
                onClick={() => setSelectedCountry(country.name)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                  isSelected
                    ? 'bg-ink text-white'
                    : 'border border-border bg-white hover:bg-paper text-muted-foreground hover:text-ink'
                }`}
              >
                <span>{country.flag}</span>
                <span>{country.name}</span>
                <span className="text-[0.68rem] opacity-75 tabular-nums">({count})</span>
              </button>
            );
          })}
        </div>

        {/* Filter Controls Bar */}
        <div className="mt-5 rounded-xl border border-border bg-paper/70 p-4 sm:p-5 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            {/* Search Input */}
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setSearchQuery(e.target.value);
                }}
                placeholder="Search places, countries, tours (e.g. Jordan, Transylvania, Cappadocia)..."
                className="w-full rounded-md border border-input bg-background pl-9 pr-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>

            {/* Reset button if filtered */}
            {(search ||
              selectedContinent !== 'All' ||
              selectedCountry !== 'All' ||
              selectedTheme !== 'All' ||
              selectedDuration !== 'All' ||
              selectedDifficulty !== 'All') && (
              <button
                onClick={resetFilters}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:text-primary/80 transition-colors cursor-pointer"
              >
                <RotateCcw className="size-3.5" />
                Reset all filters
              </button>
            )}
          </div>

          {/* Filter Selectors */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-border">
            <div>
              <label className="block text-[0.65rem] uppercase tracking-wider font-semibold text-muted-foreground mb-1">
                Theme / Travel Style
              </label>
              <select
                value={selectedTheme}
                onChange={(e) => setSelectedTheme(e.target.value)}
                className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-xs font-medium text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              >
                {themes.map((th) => (
                  <option key={th} value={th}>
                    {th}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[0.65rem] uppercase tracking-wider font-semibold text-muted-foreground mb-1">
                Duration
              </label>
              <select
                value={selectedDuration}
                onChange={(e) => setSelectedDuration(e.target.value)}
                className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-xs font-medium text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              >
                <option value="All">Any Duration</option>
                <option value="short">Short (1–6 Days)</option>
                <option value="medium">Standard (7–10 Days)</option>
                <option value="long">Grand Expeditions (11+ Days)</option>
              </select>
            </div>

            <div>
              <label className="block text-[0.65rem] uppercase tracking-wider font-semibold text-muted-foreground mb-1">
                Activity Level
              </label>
              <select
                value={selectedDifficulty}
                onChange={(e) => setSelectedDifficulty(e.target.value)}
                className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-xs font-medium text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              >
                <option value="All">All Levels</option>
                <option value="Easy">Easy / Leisurely</option>
                <option value="Moderate">Moderate</option>
                <option value="Challenging">Challenging / Active</option>
              </select>
            </div>
          </div>
        </div>

        {destination && <TourTravelAdviceNote advice={destinationTravelAdvice(destination.id)} />}

        {/* Empty State */}
        {comingSoon && destination && (
          <div className="mt-12 rounded-xl border border-primary/30 bg-primary/5 p-8 sm:p-10 text-center">
            <Sparkles className="mx-auto size-10 text-primary mb-3" aria-hidden="true" />
            <h2 className="font-display text-2xl font-bold text-foreground">{destination.name} tours are coming soon</h2>
            <p className="mt-2 text-sm sm:text-base text-muted-foreground max-w-xl mx-auto leading-relaxed">
              We are preparing small group itineraries in {destination.name}. Contact us to hear first when dates open, or
              to plan a private trip. Meanwhile, read our travel guide below.
            </p>
            <a
              href="/contact"
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                e.preventDefault();
                window.history.pushState({}, '', '/contact');
                window.dispatchEvent(new PopStateEvent('popstate'));
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
            >
              Ask about {destination.name}
            </a>
          </div>
        )}

        {filteredTours.length === 0 && !comingSoon && (
          <div className="mt-16 text-center rounded-xl border border-dashed border-border p-12 bg-card">
            <Compass className="mx-auto size-12 text-muted-foreground/60 mb-3" />
            <h3 className="font-display text-lg font-bold text-foreground">No journeys found</h3>
            <p className="mt-1 text-sm text-muted-foreground max-w-md mx-auto">
              We couldn't find any trips matching your criteria. Try resetting your search filters or select a different continent or country.
            </p>
            <button
              onClick={resetFilters}
              className="mt-5 inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary/90 transition-colors cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        )}

        {/* Content Presentation: Grouped by Continent & Country vs Standard Grid */}
        {viewMode === 'grouped' ? (
          <div className="mt-14 space-y-20">
            {toursByContinentAndCountry.map(({ continent, countries }) => (
              <section key={continent} className="space-y-12">
                {/* Continent Section Header */}
                <div className="flex items-center gap-3 border-b-2 border-primary/20 pb-3">
                  <div className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                    <Globe className="size-5" />
                  </div>
                  <div>
                    <span className="text-[0.65rem] font-bold uppercase tracking-widest text-primary">
                      Continent
                    </span>
                    <h2 className="text-2xl sm:text-3xl font-display font-bold text-foreground">
                      {continent}
                    </h2>
                  </div>
                  <span className="ml-auto text-xs font-semibold text-muted-foreground">
                    {countries.length} {countries.length === 1 ? 'country' : 'countries'}
                  </span>
                </div>

                {/* Countries in this Continent */}
                <div className="space-y-16">
                  {countries.map(({ countryDef, tours: countryTours }) => {
                    const fallback =
                      fallbackImages[countryDef.continent] || fallbackImages.Europe;
                    const multiCountryList = countryTours.filter(
                      (t) => (t.countries || []).length > 1
                    );

                    return (
                      <div key={countryDef.id} className="scroll-mt-20">
                        {/* Country Banner Card */}
                        <div className="relative overflow-hidden rounded-2xl border border-border bg-card shadow-sm mb-7">
                          <div className="relative h-56 sm:h-64 w-full overflow-hidden bg-muted">
                            <img
                              src={countryDef.heroImage}
                              alt={countryDef.name}
                              loading="lazy"
                              referrerPolicy="no-referrer"
                              onError={(e) => {
                                const target = e.currentTarget;
                                if (target.src !== fallback) {
                                  target.src = fallback;
                                }
                              }}
                              className="size-full object-cover"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-card via-card/80 to-transparent" />
                            <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8 flex flex-col justify-end">
                              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                                <span className="rounded-full bg-primary/20 text-primary px-2.5 py-0.5 text-[0.65rem] font-bold uppercase tracking-wider">
                                  {countryDef.continent}
                                </span>
                                {multiCountryList.length > 0 && (
                                  <span className="rounded-full bg-primary/15 text-primary border border-primary/30 px-2 py-0.5 text-[0.65rem] font-bold flex items-center gap-1">
                                    <Sparkles className="size-3" />
                                    Multi-Country Routes Included
                                  </span>
                                )}
                                <span className="text-xs uppercase tracking-widest font-semibold text-sand">
                                  {countryDef.subtitle}
                                </span>
                              </div>

                              <div className="flex items-center gap-2.5">
                                <span className="text-3xl leading-none">{countryDef.flag}</span>
                                <h3 className="text-2xl sm:text-3xl font-display font-bold text-foreground">
                                  {countryDef.name}
                                </h3>
                                <span className="text-xs font-semibold text-muted-foreground ml-2">
                                  ({countryTours.length} {countryTours.length === 1 ? 'journey' : 'journeys'})
                                </span>
                              </div>

                              <p className="mt-1.5 text-xs sm:text-sm text-muted-foreground max-w-2xl line-clamp-2">
                                {countryDef.description}
                              </p>

                              <div className="mt-3 flex flex-wrap gap-1.5">
                                {countryDef.places.map((placeName) => (
                                  <span
                                    key={placeName}
                                    className="rounded-full border border-border/80 bg-background/80 backdrop-blur-xs px-2.5 py-0.5 text-[0.65rem] font-medium text-foreground/85"
                                  >
                                    {placeName}
                                  </span>
                                ))}
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Tour Cards Grid (Featuring both single-country and multi-country tours visiting this country) */}
                        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                          {(() => {
                            const hasAnyMultiCountry = countryTours.some(
                              (t) => (t.countries || []).length > 1
                            );
                            return countryTours.map((tour) => {
                              const isMultiCountry = (tour.countries || []).length > 1;

                              return (
                                <div
                                  key={`${countryDef.id}-${tour.id}`}
                                  className="relative flex h-full min-w-0 flex-col"
                                >
                                  {hasAnyMultiCountry && (
                                    <div
                                      className={`mb-1.5 flex min-h-4 items-center gap-1 text-[0.68rem] font-semibold text-primary ${
                                        isMultiCountry ? '' : 'invisible select-none'
                                      }`}
                                      aria-hidden={!isMultiCountry}
                                    >
                                      <Sparkles className="size-3 shrink-0" aria-hidden="true" />
                                      <span className="truncate">
                                        {isMultiCountry
                                          ? `Cross-Border Itinerary: ${tour.countries.join(' · ')}`
                                          : 'Single-country'}
                                      </span>
                                    </div>
                                  )}
                                  <div className="flex-1">
                                    <TourCard tour={tour} onSelect={onSelectTour} />
                                  </div>
                                </div>
                              );
                            });
                          })()}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        ) : (
          /* Standard Catalog Grid View */
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredTours.map((tour) => (
              <TourCard key={tour.id} tour={tour} onSelect={onSelectTour} />
            ))}
          </div>
        )}

        {destination ? (
          <>
            <DestinationComparisonSection destination={destination} tours={tours} />
            {externalReviewsForCountry(destination.id).length > 0 && (
              <section aria-labelledby="destination-reviews-heading" className="mt-20 border-t border-border pt-14">
                <p className="eyebrow text-primary">Traveler reviews</p>
                <h2 id="destination-reviews-heading" className="mb-8 mt-1 text-3xl font-display font-bold text-foreground">
                  What travelers say about {destination.name}
                </h2>
                <ExternalReviews reviews={externalReviewsForCountry(destination.id)} columns={2} />
              </section>
            )}
            <DestinationGuide destination={destination} />
          </>
        ) : (
          <>
            <ToursHubComparison tours={tours} />
            <div className="mt-16">
              <FAQAccordion
                items={TOURS_HUB_FAQS.map((f) => ({ ...f, category: 'General' as const }))}
                title={HUB_FAQ_HEADING}
                subtitle="Short answers to help you choose a small-group cultural tour."
                badge="Choosing a tour"
                showContactCTA={false}
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
};
