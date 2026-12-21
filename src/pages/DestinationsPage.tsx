import React from 'react';
import { useTours } from '../context/ToursContext';
import { DestinationCard } from '../components/DestinationCard';
import { tourMatchesCountry } from '../data/toursData';
import { DESTINATIONS_HUB_COPY, DESTINATION_CONTINENTS } from '../data/destinationsHubCopy';
import { destinationCountriesWithTours } from '../seo/routeMeta';

interface DestinationsPageProps {
  onNavigate: (path: string) => void;
}

/** Destinations hub (/destinations): every country with a page, by continent. */
export const DestinationsPage: React.FC<DestinationsPageProps> = ({ onNavigate }) => {
  const { tours } = useTours();
  const published = tours.filter((t) => t.is_published !== false);
  const countries = destinationCountriesWithTours(tours);

  return (
    <div className="min-h-screen bg-background">
      <section className="bg-ink text-white border-b border-white/10">
        <div className="container-page py-12 lg:py-16">
          <div className="max-w-2xl">
            <span className="eyebrow text-sand">{countries.length} countries</span>
            <h1 className="mt-2.5 text-4xl font-display font-bold sm:text-5xl text-white leading-tight">
              {DESTINATIONS_HUB_COPY.heading}
            </h1>
            <p className="mt-3 text-white/80 text-sm sm:text-base leading-relaxed">{DESTINATIONS_HUB_COPY.intro}</p>
          </div>
        </div>
      </section>

      <div className="container-page py-12 lg:py-16 space-y-14">
        {DESTINATION_CONTINENTS.map((continent) => {
          const listed = countries.filter((c) => c.continent === continent);
          if (!listed.length) return null;
          const headingId = `destinations-${continent.toLowerCase()}`;
          return (
            <section key={continent} aria-labelledby={headingId}>
              <h2 id={headingId} className="text-3xl font-display font-bold text-ink">{continent}</h2>
              <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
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
          );
        })}
      </div>
    </div>
  );
};
