import React from 'react';
import { BadgePercent, Compass } from 'lucide-react';
import { useTours } from '../context/ToursContext';
import { useCurrency } from '../context/CurrencyContext';
import { TourCard } from '../components/TourCard';
import { SALE, SALE_NAME, SALE_TERMS, saleSummary, toursOnSale } from '../utils/tourDeals';

/** Every tour currently on sale, biggest saving first. */
export const DealsPage: React.FC<{ onSelectTour: (slug: string) => void; onNavigate: (path: string) => void }> = ({
  onSelectTour,
  onNavigate,
}) => {
  const { tours, fullPrices } = useTours();
  const { formatPrice } = useCurrency();
  const deals = toursOnSale(tours);
  const summary = saleSummary(tours);
  const biggest = deals.reduce((max, d) => Math.max(max, d.deal.savingsCents), 0);
  const currency = deals[0]?.tour.currency || 'USD';

  return (
    <div className="min-h-screen bg-background">
      <section className="bg-ink text-white border-b border-white/10">
        <div className="container-page py-12 lg:py-16">
          <div className="max-w-3xl">
            <p className="eyebrow text-sand inline-flex items-center gap-2">
              <BadgePercent className="size-4" aria-hidden="true" />
              Tour deals
            </p>
            <h1 className="mt-2.5 text-4xl font-display font-bold sm:text-5xl text-white leading-tight">
              {summary ? `${SALE_NAME}: ${summary.label}` : 'Tour deals'}
            </h1>
            <p className="mt-3 text-white/80 text-sm sm:text-base leading-relaxed">
              {summary
                ? `Small-group tours and day tours led by licensed local guides, ${SALE.percentOff}% off ${SALE_TERMS}. The full price is shown struck through next to the sale price${
                    biggest > 0 ? `, and you save up to ${formatPrice(biggest, currency)} per person` : ''
                  }. Sale prices are rounded up to a whole amount.`
                : fullPrices
                  ? 'Sale prices are for travelers who book directly. As a travel advisor you work with our full tour prices.'
                  : 'There are no tours on sale right now. Have a look at our full collection of small-group tours.'}
            </p>
          </div>
        </div>
      </section>

      <div className="container-page py-8 lg:py-12">
        {deals.length > 0 ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {deals.map(({ tour }) => (
              <TourCard key={tour.slug} tour={tour} onSelect={onSelectTour} />
            ))}
          </div>
        ) : (
          <a
            href="/tours"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/tours');
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground hover:bg-primary/90"
          >
            <Compass className="size-4" aria-hidden="true" />
            See all tours
          </a>
        )}
      </div>
    </div>
  );
};
