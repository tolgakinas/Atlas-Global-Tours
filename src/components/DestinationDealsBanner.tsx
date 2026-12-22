import React from 'react';
import { ArrowRight, BadgePercent } from 'lucide-react';
import { DestinationCountry, tourMatchesCountry } from '../data/toursData';
import { useTours } from '../context/ToursContext';
import { useCurrency } from '../context/CurrencyContext';
import { SALE_NAME, toursOnSale } from '../utils/tourDeals';

/**
 * Sale callout on a destination page: shown only when tours in that country are
 * on sale, so it disappears by itself when the sale ends.
 */
export const DestinationDealsBanner: React.FC<{
  destination: DestinationCountry;
  onNavigate?: (path: string) => void;
}> = ({ destination, onNavigate }) => {
  const { tours } = useTours();
  const { formatPrice } = useCurrency();
  const deals = toursOnSale(tours).filter(({ tour }) =>
    tourMatchesCountry(tour, destination.name, destination.continent)
  );
  if (deals.length === 0) return null;

  const maxPercent = Math.max(...deals.map((d) => d.deal.percentOff));
  const minPercent = Math.min(...deals.map((d) => d.deal.percentOff));
  const biggest = deals.reduce((best, d) => (d.deal.savingsCents > best.deal.savingsCents ? d : best), deals[0]);
  const off = minPercent === maxPercent ? `${maxPercent}% off` : `Up to ${maxPercent}% off`;

  return (
    <aside
      aria-label={`${destination.name} ${SALE_NAME}`}
      className="mb-8 flex flex-col gap-4 rounded-xl border border-cta/30 bg-cta/5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"
    >
      <div className="flex items-start gap-3.5">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-cta text-cta-foreground">
          <BadgePercent className="size-6" aria-hidden="true" />
        </span>
        <div>
          <p className="eyebrow text-cta">{destination.name} {SALE_NAME}</p>
          <h2 className="mt-1 font-display text-xl font-bold text-ink sm:text-2xl">
            {off} {deals.length} {destination.name} small-group tours
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Early booking prices on every departure. Save up to {formatPrice(biggest.deal.savingsCents, biggest.tour.currency)} per
            person. Look for the {maxPercent}% off tag on the tours below.
          </p>
        </div>
      </div>
      <a
        href="/deals"
        onClick={(e) => {
          if (!onNavigate) return;
          e.preventDefault();
          onNavigate('/deals');
        }}
        className="inline-flex shrink-0 items-center justify-center gap-1.5 self-start rounded-lg bg-cta px-4 py-2.5 text-sm font-bold text-cta-foreground shadow-sm transition-colors hover:bg-cta/90 sm:self-auto whitespace-nowrap"
      >
        See the {destination.name} deals
        <ArrowRight className="size-4" aria-hidden="true" />
      </a>
    </aside>
  );
};
