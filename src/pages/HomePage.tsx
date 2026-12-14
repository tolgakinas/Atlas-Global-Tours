import React, { useState, useMemo } from 'react';
import {
  ArrowRight,
  Search,
  MapPin,
  Users,
  Compass,
  ShieldCheck,
  HeartHandshake,
  ChevronDown,
  Star,
  BadgePercent,
} from 'lucide-react';
import { HeroVideo } from '../components/HeroVideo';
import { TourCard } from '../components/TourCard';
import { NewsletterModal } from '../components/NewsletterModal';
import {
  DESTINATION_COUNTRIES,
  DestinationCountry,
  tourMatchesCountry,
} from '../data/toursData';
import { useTours } from '../context/ToursContext';
import { destinationCountriesWithTours } from '../seo/routeMeta';
import { mixedDeals, toursOnSale } from '../utils/tourDeals';

interface HomePageProps {
  onNavigate: (path: string) => void;
  onSelectTour: (slug: string) => void;
  onSelectRegion?: (region: string, continent?: string) => void;
  onSelectContinent?: (continent: string) => void;
  onSelectCountry?: (country: string, continent?: string) => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  onNavigate,
  onSelectTour,
  onSelectContinent,
  onSelectCountry,
}) => {
  const { tours, siteContent, setSearchQuery, setSelectedActivityFilter } = useTours();
  const [selectedContinent, setSelectedContinent] = useState<string>('All');
  const turkiyeDeals = useMemo(
    () => toursOnSale(tours).filter(({ tour }) => (tour.countries || []).some((c) => /^t(ü|u)rk/i.test(c))),
    [tours]
  );
  const turkiyeDealsPercent = turkiyeDeals.reduce((max, d) => Math.max(max, d.deal.percentOff), 0);
  const [isNewsletterModalOpen, setIsNewsletterModalOpen] = useState<boolean | undefined>(undefined);

  // Hero "Find Your Tour" search controls
  const [heroQuery, setHeroQuery] = useState('');
  const [heroRegion, setHeroRegion] = useState('All');
  const [heroStyle, setHeroStyle] = useState<'multi_day' | 'day'>('multi_day');

  const multiDayTours = useMemo(
    () => tours.filter((t) => t.tour_type === 'multi_day' && t.is_published),
    [tours]
  );
  const dayTours = useMemo(
    () => tours.filter((t) => t.tour_type === 'day' && t.is_published),
    [tours]
  );

  const trustPillars = [
    {
      title: 'Small Groups, Max 10',
      description: 'Intimate departures guaranteed to run from just 2 travelers.',
      icon: Users,
    },
    {
      title: 'Licensed Local Guides',
      description: 'Every itinerary is led by resident historians and cultural specialists.',
      icon: Compass,
    },
    {
      title: 'Thoughtful Pacing',
      description: 'Longer stays, boutique hotels, home-hosted meals, and unhurried days.',
      icon: HeartHandshake,
    },
    {
      title: 'Direct Tour Operator',
      description: 'Operated directly by our own regional teams with zero middlemen.',
      icon: ShieldCheck,
    },
  ];

  const travelStyles = [
    {
      title: 'Small Group Explorations',
      kicker: 'Max 10 Travelers',
      description:
        'Culturally rich multi-day routes across Europe, Asia, and Africa with immersive local dining and boutique lodging.',
      image: '/countries/turkiye-europe.webp',
      cta: 'Explore Multi-Day',
      onClick: () => {
        setSelectedActivityFilter('All');
        onNavigate('/tours');
      },
    },
    {
      title: 'Cultural & Heritage Classics',
      kicker: 'UNESCO & Archaeology',
      description:
        'Ancient empires, living traditions, and architectural wonders decoded by licensed local historians.',
      image: '/countries/egypt.webp',
      cta: 'Browse Cultural Routes',
      onClick: () => {
        setSelectedActivityFilter('Cultural');
        onNavigate('/tours');
      },
    },
    {
      title: 'Guided Day Excursions',
      kicker: '2 to 6 Hours',
      description:
        'Zero-shopping city walks, skip-the-line palace visits, culinary tastings, and shore excursions.',
      image: '/countries/jordan.webp',
      cta: 'View Day Tours',
      onClick: () => onNavigate('/day-tours'),
    },
    {
      title: 'Private & Custom Journeys',
      kicker: 'Tailored to Your Dates',
      description:
        'Design a private route for your family, friends, or travel club with dedicated guides and handpicked stays.',
      image: '/countries/turkiye-europe.webp',
      cta: 'Plan a Custom Trip',
      onClick: () => onNavigate('/contact'),
    },
  ];

  const continents = ['All', 'Europe', 'Asia', 'Africa'];

  const filteredCountries = useMemo(() => {
    if (selectedContinent === 'All') return DESTINATION_COUNTRIES;
    return DESTINATION_COUNTRIES.filter((c) => c.continent === selectedContinent);
  }, [selectedContinent]);

  const handleHeroSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchQuery(heroQuery.trim());
    if (heroStyle === 'day') {
      onNavigate('/day-tours');
      return;
    }
    if (heroRegion !== 'All' && onSelectContinent) {
      onSelectContinent(heroRegion);
    } else {
      onNavigate('/tours');
    }
  };

  const destinationPageIds = useMemo(
    () => new Set(destinationCountriesWithTours(tours).map((c) => c.id)),
    [tours]
  );

  const handleCountryClick = (country: DestinationCountry) => {
    if (onSelectCountry) {
      onSelectCountry(country.name, country.continent);
    } else if (onSelectContinent) {
      onSelectContinent(country.continent);
    } else {
      onNavigate('/tours');
    }
  };

  const handleViewAllContinentTrips = (cont: string) => {
    if (onSelectContinent) {
      onSelectContinent(cont);
    } else {
      onNavigate('/tours');
    }
  };

  const fallbackImages: Record<string, string> = {
    Europe: '/countries/turkiye-europe.webp',
    Asia: '/countries/jordan.webp',
    Africa: '/countries/egypt.webp',
  };

  return (
    <div className="flex flex-col min-h-screen bg-background">
      {/* 1. Immersive Collette-Style Guided Travel Hero + Integrated Search Module */}
      <section className="relative w-full min-h-[78vh] lg:min-h-[84vh] overflow-hidden bg-ink flex items-end">
        <HeroVideo />
        <div
          className="absolute inset-0 z-[1] bg-gradient-to-t from-[#0B2545]/95 via-[#0B2545]/55 to-[#0B2545]/25"
          aria-hidden="true"
        />

        <div className="container-page relative z-10 flex w-full flex-col justify-end pb-14 pt-28 lg:pb-18">
          <div className="max-w-3xl">
            <p className="eyebrow text-sand">{siteContent.heroTagline}</p>
            <h1 className="mt-3 font-display font-bold text-white text-4xl sm:text-5xl lg:text-[3.75rem] leading-[1.08] tracking-tight">
              {siteContent.heroHeadline}
            </h1>
            <p className="mt-4 max-w-2xl text-white/88 text-base sm:text-lg leading-relaxed">
              {siteContent.heroSubtitle}
            </p>
          </div>

          {/* Signature Collette "Find Your Tour" Search Bar (Declarative WebMCP enabled) */}
          <form
            action="/tours"
            method="get"
            toolname="find_tour"
            tooldescription="Search Atlas Global Tours small-group multi-day journeys and guided day excursions by destination keyword, region (Europe, Asia, Africa), and tour type."
            onSubmit={handleHeroSearchSubmit}
            className="mt-8 w-full max-w-4xl rounded-xl bg-white p-2.5 sm:p-3 shadow-2xl border border-white/20"
            aria-label="Find your guided tour"
          >
            <div className="grid grid-cols-1 md:grid-cols-[1.5fr_1fr_1fr_auto] gap-2.5 items-stretch">
              {/* Destination / Keyword */}
              <div className="relative flex items-center rounded-lg border border-border bg-paper/60 px-3.5 h-12 focus-within:border-primary focus-within:bg-white focus-within:ring-2 focus-within:ring-primary/20 transition-all">
                <Search className="size-4 text-primary shrink-0 mr-2.5" />
                <div className="min-w-0 flex-1">
                  <label
                    htmlFor="hero-destination-search"
                    className="block text-[0.65rem] font-bold uppercase tracking-wider text-muted-foreground leading-none mb-0.5"
                  >
                    Where to?
                  </label>
                  <input
                    id="hero-destination-search"
                    name="q"
                    type="text"
                    value={heroQuery}
                    onChange={(e) => setHeroQuery(e.target.value)}
                    placeholder="Country, city, or theme..."
                    toolparamdescription="Destination, country, city, or travel theme keyword (for example Cappadocia, rail, Egypt, or hiking)."
                    className="w-full bg-transparent text-sm font-semibold text-ink placeholder:text-muted-foreground/75 focus:outline-none truncate"
                  />
                </div>
              </div>

              {/* Region Selector */}
              <div className="relative flex items-center rounded-lg border border-border bg-paper/60 px-3.5 h-12 focus-within:border-primary focus-within:bg-white focus-within:ring-2 focus-within:ring-primary/20 transition-all">
                <MapPin className="size-4 text-primary shrink-0 mr-2.5" />
                <div className="min-w-0 flex-1">
                  <label
                    htmlFor="hero-region-select"
                    className="block text-[0.65rem] font-bold uppercase tracking-wider text-muted-foreground leading-none mb-0.5"
                  >
                    Region
                  </label>
                  <select
                    id="hero-region-select"
                    name="region"
                    value={heroRegion}
                    onChange={(e) => setHeroRegion(e.target.value)}
                    toolparamdescription="Continent or region to filter by: All, Europe, Asia, or Africa."
                    className="w-full appearance-none bg-transparent text-sm font-semibold text-ink focus:outline-none pr-5 cursor-pointer truncate"
                  >
                    <option value="All">All Regions</option>
                    <option value="Europe">Europe</option>
                    <option value="Asia">Asia</option>
                    <option value="Africa">Africa</option>
                  </select>
                </div>
                <ChevronDown className="size-4 text-muted-foreground pointer-events-none absolute right-3" />
              </div>

              {/* Travel Style Selector */}
              <div className="relative flex items-center rounded-lg border border-border bg-paper/60 px-3.5 h-12 focus-within:border-primary focus-within:bg-white focus-within:ring-2 focus-within:ring-primary/20 transition-all">
                <Compass className="size-4 text-primary shrink-0 mr-2.5" />
                <div className="min-w-0 flex-1">
                  <label
                    htmlFor="hero-style-select"
                    className="block text-[0.65rem] font-bold uppercase tracking-wider text-muted-foreground leading-none mb-0.5"
                  >
                    Tour Type
                  </label>
                  <select
                    id="hero-style-select"
                    name="tour_type"
                    value={heroStyle}
                    onChange={(e) => setHeroStyle(e.target.value as 'multi_day' | 'day')}
                    toolparamdescription="Type of tour: multi_day for multi-day small-group expeditions or day for guided day excursions."
                    className="w-full appearance-none bg-transparent text-sm font-semibold text-ink focus:outline-none pr-5 cursor-pointer truncate"
                  >
                    <option value="multi_day">Multi-Day Tours ({multiDayTours.length})</option>
                    <option value="day">Day Excursions ({dayTours.length})</option>
                  </select>
                </div>
                <ChevronDown className="size-4 text-muted-foreground pointer-events-none absolute right-3" />
              </div>

              {/* Primary CTA Button (Collette Coral-Crimson) */}
              <button
                type="submit"
                className="h-12 px-6 rounded-lg bg-cta hover:bg-cta/90 text-cta-foreground font-bold text-sm tracking-wide transition-colors cursor-pointer whitespace-nowrap inline-flex items-center justify-center gap-2 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cta focus-visible:ring-offset-2"
              >
                <span>Find Your Tour</span>
                <ArrowRight className="size-4" />
              </button>
            </div>
          </form>

          {/* Quiet Direct Navigation Links & Verified Review Proof */}
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-white/85">
            <span className="inline-flex items-center gap-1.5 text-white font-semibold tabular-nums">
              <Star className="size-3.5 fill-sand text-sand" />
              <span>4.9 / 5 Verified Traveler Rating</span>
            </span>
            <span aria-hidden="true" className="text-white/35">·</span>
            <button
              type="button"
              onClick={() => onNavigate('/tours')}
              className="hover:text-sand underline underline-offset-4 transition-colors cursor-pointer"
            >
              All Multi-Day Tours ({multiDayTours.length})
            </button>
            <span aria-hidden="true" className="text-white/35">·</span>
            <button
              type="button"
              onClick={() => onNavigate('/day-tours')}
              className="hover:text-sand underline underline-offset-4 transition-colors cursor-pointer"
            >
              Day Tours ({dayTours.length})
            </button>
            <span aria-hidden="true" className="text-white/35">·</span>
            <button
              type="button"
              onClick={() => setIsNewsletterModalOpen(true)}
              className="text-sand hover:text-white underline underline-offset-4 font-semibold transition-colors cursor-pointer"
            >
              Claim USD 150 Welcome Credit
            </button>
          </div>
        </div>
      </section>

      {/* 2. Collette Heritage & Trust Strip */}
      <section className="border-b border-border bg-paper">
        <div className="container-page py-10 lg:py-12">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-0 lg:divide-x lg:divide-border">
            {trustPillars.map(({ title, description, icon: Icon }) => (
              <div key={title} className="lg:px-7 first:lg:pl-0 last:lg:pr-0">
                <div className="flex items-center gap-2.5 text-primary mb-2">
                  <Icon className="size-5 shrink-0" />
                  <h2 className="font-display text-lg font-bold text-ink">{title}</h2>
                </div>
                <p className="text-sm text-muted-foreground leading-relaxed">{description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Türkiye deals: the tours on sale, biggest saving first */}
      {turkiyeDeals.length > 0 && (
        <section className="bg-background py-16 lg:py-20 border-b border-border" aria-labelledby="home-deals-heading">
          <div className="container-page">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="max-w-2xl">
                <p className="eyebrow text-cta inline-flex items-center gap-1.5">
                  <BadgePercent className="size-4" aria-hidden="true" />
                  Türkiye Sale
                </p>
                <h2 id="home-deals-heading" className="mt-2 text-3xl sm:text-4xl font-display font-bold text-ink">
                  {turkiyeDealsPercent}% off {turkiyeDeals.length} Türkiye small-group tours
                </h2>
                <p className="mt-2.5 text-sm sm:text-base text-muted-foreground leading-relaxed">
                  Culinary and cultural journeys, Cappadocia and Lycian Way hikes, Kaş adventures and Türkiye by rail, led by
                  licensed local guides. The sale price applies to every departure.
                </p>
              </div>
              <a
                href="/deals"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/deals');
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cta px-4 py-2.5 text-sm font-bold text-cta-foreground hover:bg-cta/90 transition-colors self-start md:self-auto whitespace-nowrap shadow-sm"
              >
                <span>See all {turkiyeDeals.length} Türkiye deals</span>
                <ArrowRight className="size-4" aria-hidden="true" />
              </a>
            </div>

            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {mixedDeals(turkiyeDeals, 3).map(({ tour }) => (
                <TourCard key={tour.id} tour={tour} onSelect={() => onSelectTour(tour.slug)} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 3. Ways to Travel (Collette Discovery Pathways) */}
      <section className="bg-background py-16 lg:py-20 border-b border-border">
        <div className="container-page">
          <div className="max-w-2xl">
            <p className="eyebrow text-primary">Ways to Travel</p>
            <h2 className="mt-2 text-3xl sm:text-4xl font-display font-bold text-ink">
              Guided travel shaped around how you explore
            </h2>
            <p className="mt-3 text-sm sm:text-base text-muted-foreground leading-relaxed">
              From 10-traveler cross-border expeditions to private historian-led walking tours, every itinerary is crafted directly by our regional operations teams.
            </p>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {travelStyles.map((style) => (
              <button
                key={style.title}
                type="button"
                onClick={style.onClick}
                className="group flex flex-col text-left overflow-hidden rounded-xl border border-border bg-card transition-all duration-200 hover:-translate-y-1 hover:shadow-lg hover:border-primary/40 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-muted">
                  <img
                    src={style.image}
                    alt={style.title}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0B2545]/60 via-transparent to-transparent" />
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <span className="text-[0.7rem] font-bold uppercase tracking-wider text-primary">
                    {style.kicker}
                  </span>
                  <h3 className="mt-1.5 font-display text-lg font-bold text-ink group-hover:text-primary transition-colors">
                    {style.title}
                  </h3>
                  <p className="mt-2 text-xs sm:text-[0.84rem] text-muted-foreground leading-relaxed flex-1">
                    {style.description}
                  </p>
                  <span className="mt-4 pt-3 border-t border-border/80 inline-flex items-center gap-1.5 text-xs font-bold text-primary">
                    <span>{style.cta}</span>
                    <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-1" />
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Explore by Destination (Continents & Countries) */}
      <section className="bg-paper py-16 lg:py-20 border-b border-border">
        <div className="container-page">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="max-w-2xl">
              <p className="eyebrow text-primary">Global Destinations</p>
              <h2 className="mt-2 text-3xl sm:text-4xl font-display font-bold text-ink">
                Where in the world will you go next?
              </h2>
              <p className="mt-2.5 text-sm sm:text-base text-muted-foreground leading-relaxed">
                Browse small-group journeys by continent and country. Multi-country routes appear under every destination they visit.
              </p>
            </div>

            {/* Clean Interactive Segmented Continent Tabs */}
            <div
              className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-white border border-border p-1 self-start md:self-auto"
              role="tablist"
              aria-label="Filter destinations by continent"
            >
              {continents.map((cont) => {
                const countryCount =
                  cont === 'All'
                    ? DESTINATION_COUNTRIES.length
                    : DESTINATION_COUNTRIES.filter((c) => c.continent === cont).length;
                const isActive = selectedContinent === cont;
                return (
                  <button
                    key={cont}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setSelectedContinent(cont)}
                    className={`rounded-md px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-primary text-primary-foreground shadow-xs'
                        : 'text-muted-foreground hover:text-ink hover:bg-paper'
                    }`}
                  >
                    {cont === 'All' ? 'All Regions' : cont}{' '}
                    <span className="opacity-75 tabular-nums">({countryCount})</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredCountries.map((country) => {
              const matchingTours = tours.filter((t) =>
                tourMatchesCountry(t, country.name, country.continent)
              );
              const count = matchingTours.length;
              const fallback = fallbackImages[country.continent] || fallbackImages.Europe;
              const pagePath = destinationPageIds.has(country.id) ? `/destinations/${country.id}` : null;

              return (
                <a
                  key={country.id}
                  href={pagePath || '/tours'}
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                    e.preventDefault();
                    if (pagePath) onNavigate(pagePath);
                    else handleCountryClick(country);
                  }}
                  className="group relative flex flex-col justify-end text-left overflow-hidden rounded-xl border border-border bg-ink p-5 h-76 cursor-pointer transition-all duration-200 hover:-translate-y-1 hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <img
                    src={country.heroImage}
                    alt={country.name}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      const target = e.currentTarget;
                      if (target.src !== fallback) {
                        target.src = fallback;
                      }
                    }}
                    className="absolute inset-0 size-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0B2545]/95 via-[#0B2545]/45 to-[#0B2545]/10" />

                  <div className="relative z-10 text-white">
                    <div className="flex items-center gap-2 text-[0.7rem] font-semibold uppercase tracking-wider text-sand">
                      <span>{country.continent}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {count === 0 ? 'Coming soon' : `${count} ${count === 1 ? 'Tour' : 'Tours'}`}
                      </span>
                    </div>

                    <h3 className="mt-1 font-display text-2xl font-bold leading-tight text-white group-hover:text-sand transition-colors">
                      {country.name}
                    </h3>

                    <p className="mt-1 text-xs text-white/80 line-clamp-1">
                      {country.places.slice(0, 3).join(' · ')}
                    </p>

                    <div className="mt-3 pt-2.5 border-t border-white/20 flex items-center justify-between text-xs font-semibold text-white/90">
                      <span className="truncate pr-2">{country.subtitle}</span>
                      <ArrowRight className="size-3.5 shrink-0 text-sand transition-transform group-hover:translate-x-1" />
                    </div>
                  </div>
                </a>
              );
            })}
          </div>

          {selectedContinent !== 'All' && (
            <div className="mt-8 text-center">
              <button
                type="button"
                onClick={() => handleViewAllContinentTrips(selectedContinent)}
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-3 text-xs font-bold text-primary-foreground hover:bg-primary/90 transition-colors cursor-pointer"
              >
                <span>Browse all {selectedContinent} journeys</span>
                <ArrowRight className="size-3.5" />
              </button>
            </div>
          )}
        </div>
      </section>

      {/* 5. Featured Small-Group Multi-Day Journeys */}
      <section className="bg-background py-16 lg:py-20 border-b border-border">
        <div className="container-page">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p className="eyebrow text-primary">Signature Multi-Day Tours</p>
              <h2 className="mt-2 text-3xl sm:text-4xl font-display font-bold text-ink">
                Small-group journeys travelers love
              </h2>
              <p className="mt-2.5 text-sm sm:text-base text-muted-foreground leading-relaxed">
                Slow-paced itineraries designed around UNESCO landmarks, home-hosted dining, scenic routes, and handpicked boutique hotels.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/tours')}
              className="inline-flex items-center gap-1.5 text-sm font-bold text-primary hover:text-primary/80 transition-colors self-start md:self-auto cursor-pointer whitespace-nowrap"
            >
              <span>View all journeys ({multiDayTours.length})</span>
              <ArrowRight className="size-4" />
            </button>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {multiDayTours.slice(0, 6).map((tour) => (
              <TourCard
                key={tour.id}
                tour={tour}
                onSelect={() => onSelectTour(tour.slug)}
              />
            ))}
          </div>
        </div>
      </section>

      {/* 6. Guided Day Tours & Excursions */}
      <section className="bg-paper py-16 lg:py-20 border-b border-border">
        <div className="container-page">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p className="eyebrow text-primary">Guided Day Excursions</p>
              <h2 className="mt-2 text-3xl sm:text-4xl font-display font-bold text-ink">
                Istanbul, Ephesus & regional day tours
              </h2>
              <p className="mt-2.5 text-sm sm:text-base text-muted-foreground leading-relaxed">
                Single-day deep dives led by licensed resident historians — skip-the-line landmarks, culinary walks, and private shore excursions.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/day-tours')}
              className="inline-flex items-center gap-1.5 text-sm font-bold text-primary hover:text-primary/80 transition-colors self-start md:self-auto cursor-pointer whitespace-nowrap"
            >
              <span>View all day tours ({dayTours.length})</span>
              <ArrowRight className="size-4" />
            </button>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {dayTours.slice(0, 4).map((tour) => (
              <TourCard
                key={tour.id}
                tour={tour}
                onSelect={() => onSelectTour(tour.slug)}
              />
            ))}
          </div>
        </div>
      </section>

      {/* 7. Editorial Story Split ("Step Inside the Story") */}
      <section className="bg-background py-16 lg:py-24">
        <div className="container-page grid gap-12 lg:grid-cols-2 lg:items-stretch">
          <div className="flex flex-col justify-center">
            <p className="eyebrow text-primary">The Atlas Difference</p>
            <h2 className="mt-2 text-3xl sm:text-4xl font-display font-bold text-ink leading-tight">
              {siteContent.brandEthosTitle}
            </h2>
            <p className="mt-4 text-muted-foreground leading-relaxed text-sm sm:text-base">
              {siteContent.brandEthosText1}
            </p>
            <p className="mt-3 text-muted-foreground leading-relaxed text-sm sm:text-base">
              {siteContent.brandEthosText2}
            </p>

            <div className="mt-8 grid grid-cols-3 gap-6 border-t border-border pt-6">
              <div>
                <span className="font-display text-2xl sm:text-3xl font-bold text-primary tabular-nums">
                  2–10
                </span>
                <p className="text-xs text-muted-foreground mt-1">
                  Travelers per group
                </p>
              </div>
              <div>
                <span className="font-display text-2xl sm:text-3xl font-bold text-primary tabular-nums">
                  100%
                </span>
                <p className="text-xs text-muted-foreground mt-1">
                  Licensed local guides
                </p>
              </div>
              <div>
                <span className="font-display text-2xl sm:text-3xl font-bold text-primary tabular-nums">
                  4.9/5
                </span>
                <p className="text-xs text-muted-foreground mt-1">
                  Verified guest score
                </p>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onNavigate('/about')}
                className="inline-flex items-center gap-2 rounded-lg bg-ink px-6 py-3 text-xs font-bold text-white hover:bg-primary transition-colors cursor-pointer"
              >
                <span>Our Story & Licensed Guides</span>
                <ArrowRight className="size-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/blog')}
                className="inline-flex items-center gap-2 rounded-lg border border-border bg-white px-5 py-3 text-xs font-bold text-ink hover:bg-paper transition-colors cursor-pointer"
              >
                <span>Read Field Journal</span>
              </button>
            </div>
          </div>

          <div className="relative overflow-hidden rounded-2xl border border-border min-h-[360px] lg:h-full">
            <img
              src="/countries/turkiye-europe.webp"
              alt="Guided small group journey in Türkiye"
              referrerPolicy="no-referrer"
              className="size-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0B2545]/85 via-transparent to-transparent" />
            <div className="absolute bottom-6 left-6 right-6 text-white">
              <p className="text-xs font-bold uppercase tracking-wider text-sand">
                Direct Boutique Operator
              </p>
              <p className="mt-1 text-sm text-white/90">
                Türkiye Operations: {siteContent.officeIstanbul}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 8. Collette Maritime Navy Conversion Band */}
      <section className="container-page pb-16 lg:pb-20">
        <div className="relative overflow-hidden rounded-2xl bg-ink px-6 py-14 text-center sm:px-12 lg:py-16">
          <div className="relative z-10 max-w-2xl mx-auto">
            <p className="eyebrow text-sand">Guaranteed Departures & Custom Routes</p>
            <h2 className="mt-2.5 text-3xl sm:text-4xl font-display font-bold text-white">
              Ready to plan your next guided journey?
            </h2>
            <p className="mt-3.5 text-sm sm:text-base text-white/82 leading-relaxed">
              Join a guaranteed small-group departure or ask our travel specialists to craft a bespoke itinerary across Europe, Asia, Africa, and the Mediterranean.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3.5">
              <button
                type="button"
                onClick={() => onNavigate('/tours')}
                className="rounded-lg bg-cta px-6 py-3 text-sm font-bold text-cta-foreground shadow-sm hover:bg-cta/90 transition-colors cursor-pointer"
              >
                Explore All Guided Tours
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/contact')}
                className="rounded-lg border border-white/30 bg-white/10 px-6 py-3 text-sm font-semibold text-white hover:bg-white/20 transition-colors cursor-pointer"
              >
                Speak With a Specialist
              </button>
            </div>
            <button
              type="button"
              onClick={() => setIsNewsletterModalOpen(true)}
              className="mt-5 text-xs font-semibold text-sand hover:text-white underline underline-offset-4 transition-colors cursor-pointer"
            >
              Join the Atlas Explorer Circle for a USD 150 Welcome Credit
            </button>
          </div>
        </div>
      </section>

      {/* Interactive Newsletter Modal */}
      <NewsletterModal
        isOpen={isNewsletterModalOpen}
        onClose={() => setIsNewsletterModalOpen(false)}
      />
    </div>
  );
};
