import React from 'react';
import { ArrowRight } from 'lucide-react';
import type { DestinationCountry, Tour } from '../data/toursData';
import { destinationGuide } from '../data/destinationGuides';
import { TOURS_HUB_COPY } from '../data/toursHubCopy';
import {
  DESTINATION_COMPARE_COLUMNS,
  HUB_COMPARE_COLUMNS,
  destinationCompareRows,
  hubCompareRows,
  publishedPicks,
} from '../data/tourComparison';
import { useCurrency } from '../context/CurrencyContext';
import { followLink } from '../utils/followLink';
import { TourCompareTable } from './TourCompareTable';

/** Comparison table and first-trip suggestions on a destination page. */
export const DestinationComparisonSection: React.FC<{ destination: DestinationCountry; tours: Tour[] }> = ({
  destination,
  tours,
}) => {
  const { formatPrice } = useCurrency();
  const comparison = destinationGuide(destination.id)?.comparison;
  if (!comparison) return null;
  const rows = destinationCompareRows(comparison, tours, formatPrice);
  if (!rows.length) return null;
  const picks = publishedPicks(comparison, tours);

  return (
    <section aria-labelledby="destination-compare-heading" className="mt-20 border-t border-border pt-14">
      <h2 id="destination-compare-heading" className="text-3xl font-display font-bold text-foreground">
        {comparison.heading}
      </h2>
      <p className="mt-4 max-w-3xl text-sm sm:text-base leading-relaxed text-foreground/85">{comparison.intro}</p>
      <TourCompareTable
        labelledBy="destination-compare-heading"
        columns={DESTINATION_COMPARE_COLUMNS}
        rows={rows}
        minWidth="min-w-[68rem]"
      />

      {comparison.picks && picks.length > 0 && (
        <>
          <h2 className="mt-14 text-3xl font-display font-bold text-foreground">{comparison.picks.heading}</h2>
          <p className="mt-4 max-w-3xl text-sm sm:text-base leading-relaxed text-foreground/85">{comparison.picks.intro}</p>
          <ul className="mt-6 grid gap-4 lg:grid-cols-3">
            {picks.map((pick) => (
              <li key={pick.slug}>
                <a
                  href={`/tours/${pick.slug}`}
                  onClick={(e) => followLink(e, `/tours/${pick.slug}`)}
                  className="group flex h-full flex-col rounded-xl border border-border bg-card p-5 hover:border-primary hover:shadow-sm"
                >
                  <span className="flex items-center justify-between gap-2 font-semibold text-foreground group-hover:text-primary">
                    {pick.label}
                    <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
                  </span>
                  <span className="mt-1 text-sm text-muted-foreground leading-relaxed">{pick.text}</span>
                </a>
              </li>
            ))}
          </ul>
        </>
      )}

      {(comparison.sections || []).map((section) => (
        <React.Fragment key={section.heading}>
          <h2 className="mt-14 text-3xl font-display font-bold text-foreground">{section.heading}</h2>
          <p className="mt-4 max-w-3xl text-sm sm:text-base leading-relaxed text-foreground/85">{section.intro}</p>
          <dl className="mt-6 max-w-4xl divide-y divide-border rounded-xl border border-border bg-card px-5">
            {section.items.map((item) => (
              <div key={item.name} className="grid gap-1 py-4 text-sm sm:grid-cols-[13rem_minmax(0,1fr)] sm:gap-6">
                <dt className="font-semibold text-foreground">{item.name}</dt>
                <dd className="leading-relaxed text-foreground/85">{item.text}</dd>
              </div>
            ))}
          </dl>
          {section.link && (
            <p className="mt-4 text-sm sm:text-base">
              <a
                href={section.link.href}
                onClick={(e) => followLink(e, section.link!.href)}
                className="font-medium text-primary underline underline-offset-2"
              >
                {section.link.label}
              </a>
            </p>
          )}
        </React.Fragment>
      ))}

      {comparison.guide && (
        <p className="mt-6 text-sm sm:text-base text-foreground/85">
          Still deciding? Read{' '}
          <a
            href={comparison.guide.href}
            onClick={(e) => followLink(e, comparison.guide!.href)}
            className="font-medium text-primary underline underline-offset-2"
          >
            {comparison.guide.label}
          </a>
          .
        </p>
      )}
    </section>
  );
};

/** Every multi-day tour with its group limit, at the end of /tours. */
export const ToursHubComparison: React.FC<{ tours: Tour[] }> = ({ tours }) => {
  const { formatPrice } = useCurrency();
  const rows = hubCompareRows(tours, formatPrice);
  if (!rows.length) return null;
  return (
    <section aria-labelledby="tours-compare-heading" className="mt-20 border-t border-border pt-14">
      <h2 id="tours-compare-heading" className="text-3xl font-display font-bold text-foreground">
        {TOURS_HUB_COPY.compare.heading}
      </h2>
      <p className="mt-4 max-w-3xl text-sm sm:text-base leading-relaxed text-foreground/85">
        {TOURS_HUB_COPY.compare.answer} {TOURS_HUB_COPY.compare.tableNote}
      </p>
      <TourCompareTable
        labelledBy="tours-compare-heading"
        columns={HUB_COMPARE_COLUMNS}
        rows={rows}
        minWidth="min-w-[46rem]"
      />
    </section>
  );
};
