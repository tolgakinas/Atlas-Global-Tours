import React, { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { SantaHat, SnowCap } from './HolidayTouches';
import { SALE, SALE_NAME, saleTimeLeft } from '../utils/tourDeals';

/**
 * The sale, large, over the homepage video, with a live countdown to the end of
 * the sale. The page shows it only while tours are on sale.
 */
export const HeroSale: React.FC<{ onNavigate: (path: string) => void }> = ({ onNavigate }) => {
  const [left, setLeft] = useState(() => saleTimeLeft());
  useEffect(() => {
    const timer = window.setInterval(() => setLeft(saleTimeLeft()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  if (!left) return null;

  const units: Array<[string, number]> = [
    ['Days', left.days],
    ['Hours', left.hours],
    ['Min', left.minutes],
    ['Sec', left.seconds],
  ];
  return (
    <div className="relative w-full shrink-0 sm:w-fit lg:w-72">
    <SantaHat />
    <a
      href="/deals"
      onClick={(e) => {
        e.preventDefault();
        onNavigate('/deals');
      }}
      className="group relative flex w-full items-center gap-4 max-[374px]:flex-col max-[374px]:items-stretch max-[374px]:gap-3 rounded-2xl bg-cta p-4 text-cta-foreground shadow-2xl ring-1 ring-white/25 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white sm:gap-6 sm:p-5 lg:flex-col lg:items-stretch lg:gap-3 lg:p-6"
    >
      <SnowCap />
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
      <span className="min-w-0 flex-1">
        <span className="block text-[0.7rem] font-bold uppercase tracking-wider lg:hidden">{SALE_NAME}</span>
        <span className="block text-lg font-bold leading-tight sm:text-xl lg:text-2xl">All {SALE.year} tours</span>
        <span className="mt-1 block text-sm font-medium leading-snug">
          Book by {SALE.bookByLabel}
        </span>
        {/* Screen readers get the deadline above, not a number that changes every second. */}
        <span className="mt-2.5 grid max-w-64 grid-cols-4 gap-1.5 lg:mt-3" aria-hidden="true" data-sale-countdown>
          {units.map(([label, value]) => (
            <span key={label} className="rounded-md bg-black/25 px-1 py-1.5 text-center lg:py-2">
              <span className="block text-lg font-bold leading-none tabular-nums lg:text-2xl">
                {String(value).padStart(2, '0')}
              </span>
              <span className="mt-1 block text-[0.65rem] font-semibold uppercase leading-none">{label}</span>
            </span>
          ))}
        </span>
        <span className="mt-2 inline-flex items-center gap-1.5 text-sm font-bold underline-offset-4 group-hover:underline lg:mt-4 lg:flex lg:h-11 lg:justify-center lg:rounded-lg lg:bg-white lg:text-cta">
          See the deals <ArrowRight className="size-4" aria-hidden="true" />
        </span>
      </span>
    </a>
    </div>
  );
};
