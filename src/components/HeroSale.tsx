import React from 'react';
import { ArrowRight } from 'lucide-react';
import { SALE, SALE_NAME, saleDaysLeft } from '../utils/tourDeals';

/** The sale, large, over the homepage video. The page shows it only while tours are on sale. */
export const HeroSale: React.FC<{ onNavigate: (path: string) => void }> = ({ onNavigate }) => {
  const days = saleDaysLeft();
  return (
    <a
      href="/deals"
      onClick={(e) => {
        e.preventDefault();
        onNavigate('/deals');
      }}
      className="group flex w-full shrink-0 items-center gap-4 rounded-2xl bg-cta p-4 text-cta-foreground shadow-2xl ring-1 ring-white/25 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white sm:w-fit sm:gap-6 sm:p-5 lg:w-72 lg:flex-col lg:items-stretch lg:gap-3 lg:p-6"
    >
      <span className="shrink-0">
        <span className="hidden text-xs font-bold uppercase tracking-widest lg:block">{SALE_NAME}</span>
        <span className="flex items-end gap-1.5 font-bold leading-none tracking-tight lg:mt-2">
          <span className="text-6xl sm:text-7xl lg:text-8xl">{SALE.percentOff}</span>
          <span className="flex flex-col gap-1 pb-1 lg:pb-2">
            <span className="text-2xl leading-none sm:text-3xl lg:text-4xl">%</span>
            <span className="text-base uppercase leading-none sm:text-lg lg:text-2xl">off</span>
          </span>
        </span>
      </span>
      <span className="min-w-0">
        <span className="block text-[0.7rem] font-bold uppercase tracking-wider lg:hidden">{SALE_NAME}</span>
        <span className="block text-lg font-bold leading-tight sm:text-xl lg:text-2xl">All {SALE.year} tours</span>
        <span className="mt-1 block text-sm font-medium leading-snug">
          Book by {SALE.bookByLabel}
          <span className="block font-bold">{days === 1 ? 'Last day to book' : `${days} days left`}</span>
        </span>
        <span className="mt-2 inline-flex items-center gap-1.5 text-sm font-bold underline-offset-4 group-hover:underline lg:mt-4 lg:flex lg:h-11 lg:justify-center lg:rounded-lg lg:bg-white lg:text-cta">
          See the deals <ArrowRight className="size-4" aria-hidden="true" />
        </span>
      </span>
    </a>
  );
};
