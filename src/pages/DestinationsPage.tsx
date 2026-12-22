import React, { useRef, useState } from 'react';
import { useTours } from '../context/ToursContext';
import { FAQAccordion } from '../components/FAQAccordion';
import { DESTINATIONS_HUB_FAQS, HUB_FAQ_HEADING } from '../data/hubFaqs';
import { DestinationCard } from '../components/DestinationCard';
import { tourMatchesCountry } from '../data/toursData';
import { DESTINATIONS_HUB_COPY, groupByLetter, groupByRegion } from '../data/destinationsHubCopy';
import { destinationCountriesWithTours } from '../seo/routeMeta';

interface DestinationsPageProps {
  onNavigate: (path: string) => void;
}

type View = 'az' | 'region';

const VIEWS: Array<{ id: View; label: string }> = [
  { id: 'az', label: 'Destinations A-Z' },
  { id: 'region', label: 'By region' },
];

/** Destinations hub (/destinations): a world map of our regions, then every country A-Z or by region. */
export const DestinationsPage: React.FC<DestinationsPageProps> = ({ onNavigate }) => {
  const { tours } = useTours();
  const [view, setView] = useState<View>('az');
  const tabRefs = useRef<Partial<Record<View, HTMLButtonElement | null>>>({});

  const published = tours.filter((t) => t.is_published !== false);
  const countries = destinationCountriesWithTours(tours);
  const regions = groupByRegion(countries);

  const go = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(href);
  };

  const showRegion = (id: string) => {
    setView('region');
    // After the panel is shown: a hidden section has no position to scroll to.
    requestAnimationFrame(() => {
      const heading = document.getElementById(`region-${id}`);
      heading?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      heading?.focus({ preventScroll: true });
    });
  };

  const onTabKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const next: View = view === 'az' ? 'region' : 'az';
    setView(next);
    tabRefs.current[next]?.focus();
  };

  return (
    <div className="min-h-screen bg-background">
      <section className="relative overflow-hidden bg-[#c3cfcd]" aria-label="Regions we visit">
        <div className="relative mx-auto w-full max-w-[1200px] pb-28 pt-12 lg:aspect-[1200/600] lg:p-0">
          <img
            src="/images/world-map.svg"
            alt=""
            aria-hidden="true"
            width={1200}
            height={620}
            className="absolute inset-0 h-full w-full object-cover object-[62%_50%] lg:h-auto lg:object-fill"
          />

          <div className="relative px-5 sm:px-6 lg:absolute lg:left-8 lg:top-14 lg:max-w-sm lg:p-0">
            <p className="eyebrow text-ink/80">{DESTINATIONS_HUB_COPY.eyebrow}</p>
            <h1 className="mt-2.5 font-display text-4xl leading-tight text-ink sm:text-5xl">{DESTINATIONS_HUB_COPY.heading}</h1>
          </div>

          {/* On the map from lg; a wrapped row of labels on smaller screens, where they would overlap. */}
          <ul className="relative mt-8 flex flex-wrap gap-2.5 px-5 sm:px-6 lg:absolute lg:inset-x-0 lg:top-0 lg:mt-0 lg:block lg:aspect-[1200/620] lg:p-0">
            {regions.map(({ region, id, name }) => (
              <li
                key={id}
                className={region ? 'lg:absolute lg:left-(--map-x) lg:top-(--map-y) lg:-translate-x-1/2 lg:-translate-y-1/2' : 'lg:hidden'}
                style={region ? ({ '--map-x': `${region.map.x}%`, '--map-y': `${region.map.y}%` } as React.CSSProperties) : undefined}
              >
                <button
                  type="button"
                  onClick={() => showRegion(id)}
                  className="cursor-pointer whitespace-nowrap rounded-full bg-white/70 px-4 py-2 text-sm text-ink transition-colors hover:bg-ink hover:text-white focus-visible:bg-ink focus-visible:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary lg:bg-white/55 lg:py-1.5"
                >
                  {name}
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-background to-transparent" aria-hidden="true" />
      </section>

      <div className="container-page relative -mt-12 pb-16 lg:pb-20">
        <div role="tablist" aria-label="List destinations" className="mx-auto flex w-fit max-w-full" onKeyDown={onTabKeyDown}>
          {VIEWS.map(({ id, label }, i) => {
            const active = view === id;
            return (
              <button
                key={id}
                ref={(el) => { tabRefs.current[id] = el; }}
                type="button"
                role="tab"
                id={`destinations-tab-${id}`}
                aria-selected={active}
                aria-controls={`destinations-panel-${id}`}
                tabIndex={active ? 0 : -1}
                onClick={() => setView(id)}
                className={`relative cursor-pointer border border-ink px-4 py-3 text-xs font-semibold uppercase whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 sm:px-7 sm:text-sm ${
                  i === 0 ? 'rounded-l-md' : 'rounded-r-md border-l-0'
                } ${
                  active
                    ? "bg-ink text-white after:absolute after:left-1/2 after:top-full after:-translate-x-1/2 after:border-x-[10px] after:border-t-[10px] after:border-x-transparent after:border-t-ink after:content-['']"
                    : 'bg-paper text-ink/80 hover:bg-white hover:text-ink'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div role="tabpanel" id="destinations-panel-az" aria-labelledby="destinations-tab-az" hidden={view !== 'az'}>
          <div className="mt-14 columns-2 gap-8 md:columns-3 lg:columns-5">
            {groupByLetter(countries).map(({ letter, countries: listed }) => (
              <section key={letter} className="mb-8 break-inside-avoid" aria-label={letter}>
                <h2 className="font-display text-2xl text-ink">{letter}</h2>
                <ul className="mt-2">
                  {listed.map((c) => (
                    <li key={c.id}>
                      <a
                        href={`/destinations/${c.id}`}
                        onClick={(e) => go(e, `/destinations/${c.id}`)}
                        className="inline-block py-1.5 font-semibold text-primary underline-offset-4 hover:underline"
                      >
                        {c.name}
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </div>

        <div role="tabpanel" id="destinations-panel-region" aria-labelledby="destinations-tab-region" hidden={view !== 'region'}>
          {/* Single-country regions share a row; the others take the full width. */}
          <div className="mt-14 grid gap-x-5 gap-y-14 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {regions.map(({ id, name, countries: listed }) => (
              <section key={id} aria-labelledby={`region-${id}`} className={listed.length > 1 ? 'col-span-full' : undefined}>
                <h2 id={`region-${id}`} tabIndex={-1} className="scroll-mt-40 font-display text-2xl font-bold text-ink focus:outline-none">
                  {name}
                </h2>
                <div className={listed.length > 1 ? 'mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4' : 'mt-6'}>
                  {listed.map((country) => (
                    <DestinationCard
                      key={country.id}
                      country={country}
                      tourCount={published.filter((t) => tourMatchesCountry(t, country.name, country.continent)).length}
                      href={`/destinations/${country.id}`}
                      onSelect={() => onNavigate(`/destinations/${country.id}`)}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        </div>

        <p className="mt-10 max-w-3xl border-t border-border pt-8 text-sm leading-relaxed text-muted-foreground sm:text-base">
          {DESTINATIONS_HUB_COPY.intro}
        </p>

        <div className="mt-14">
          <FAQAccordion
            items={DESTINATIONS_HUB_FAQS.map((f) => ({ ...f, category: 'General' as const }))}
            title={HUB_FAQ_HEADING}
            subtitle="Short answers to help you choose a small-group cultural tour."
            badge="Choosing a tour"
            showContactCTA={false}
          />
        </div>
      </div>
    </div>
  );
};
