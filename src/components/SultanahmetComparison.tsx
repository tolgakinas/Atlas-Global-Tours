import React from 'react';
import {
  SULTANAHMET_COLUMNS,
  SULTANAHMET_HEADING,
  SULTANAHMET_INTRO,
  SULTANAHMET_TOURS,
  isSultanahmetTour,
} from '../data/sultanahmetTours';

interface SultanahmetComparisonProps {
  tourSlug: string;
  onNavigate: (path: string) => void;
}

/** "Which Sultanahmet tour is right for me?" table on the seven overlapping Istanbul day tours. */
export const SultanahmetComparison: React.FC<SultanahmetComparisonProps> = ({ tourSlug, onNavigate }) => {
  if (!isSultanahmetTour(tourSlug)) return null;
  return (
    <section id="sultanahmet-comparison" aria-labelledby="sultanahmet-comparison-heading" className="mt-12">
      <h2 id="sultanahmet-comparison-heading" className="text-2xl font-display font-bold text-foreground">
        {SULTANAHMET_HEADING}
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-foreground/80">{SULTANAHMET_INTRO}</p>
      <div className="mt-4 overflow-x-auto rounded-xl border border-border">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="bg-muted/60 text-foreground">
            <tr>
              {SULTANAHMET_COLUMNS.map((c) => (
                <th key={c.key} scope="col" className="px-4 py-3 font-semibold">
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {SULTANAHMET_TOURS.map((row) => {
              const current = row.slug === tourSlug;
              const path = `/tours/${row.slug}`;
              return (
                <tr
                  key={row.slug}
                  aria-current={current ? 'page' : undefined}
                  className={`border-t border-border align-top ${current ? 'bg-primary/5' : ''}`}
                >
                  <th scope="row" className="px-4 py-3 font-medium text-foreground">
                    {current ? (
                      <>
                        {row.name} <span className="font-normal text-foreground/60">(this tour)</span>
                      </>
                    ) : (
                      <a
                        href={path}
                        onClick={(e) => {
                          if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                          e.preventDefault();
                          onNavigate(path);
                        }}
                        className="text-primary underline-offset-2 hover:underline"
                      >
                        {row.name}
                      </a>
                    )}
                  </th>
                  <td className="px-4 py-3 text-foreground/85">{row.hours}</td>
                  <td className="px-4 py-3 text-foreground/85">{row.inside}</td>
                  <td className="px-4 py-3 text-foreground/85">{row.outside}</td>
                  <td className="px-4 py-3 text-foreground/85">{row.bestFor}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
};
