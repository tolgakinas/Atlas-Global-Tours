import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowRight, BadgePercent, X } from 'lucide-react';
import { useTours } from '../context/ToursContext';
import { SALE_NAME, saleSummary } from '../utils/tourDeals';

const DISMISS_KEY = 'agt-deals-banner-dismissed';

/**
 * Site-wide strip above the header announcing the current sale. It stays at the
 * top of the window while the page scrolls. Built from the
 * tours on sale, so it disappears by itself when no tour is discounted.
 * Dismissing it hides it until the sale changes. It flashes three times when
 * the page opens (see `.sale-flash` in index.css).
 */
export const DealsBanner: React.FC<{ currentPath: string; onNavigate: (path: string) => void }> = ({
  currentPath,
  onNavigate,
}) => {
  const { tours } = useTours();
  const summary = saleSummary(tours);
  const [dismissed, setDismissed] = useState<string | null>(null);

  useEffect(() => {
    try {
      setDismissed(window.localStorage.getItem(DISMISS_KEY));
    } catch {
      /* storage unavailable */
    }
  }, []);

  const saleKey = summary ? `${SALE_NAME}: ${summary.label}` : '';
  // The sale is for travellers, so it is not announced on the advisor and staff pages.
  const hiddenHere = /^\/(deals|advisor|consultant|admin|operations)(\/|$)/.test(currentPath);
  const visible = summary !== null && dismissed !== saleKey && !hiddenHere;

  // Tell the other sticky bars how much room this one takes (see index.css).
  const barRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const bar = barRef.current;
    const root = document.documentElement;
    if (!visible || !bar) return;
    const measure = () => root.style.setProperty('--sale-bar', `${bar.offsetHeight}px`);
    measure();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    observer?.observe(bar);
    return () => {
      observer?.disconnect();
      root.style.removeProperty('--sale-bar');
    };
  }, [visible]);

  if (!summary || !visible) return null;

  const dismiss = () => {
    setDismissed(saleKey);
    try {
      window.localStorage.setItem(DISMISS_KEY, saleKey);
    } catch {
      /* storage unavailable */
    }
  };

  return (
    <div ref={barRef} data-sticky-header className="sale-flash sticky top-0 z-50 bg-cta text-cta-foreground">
      <div className="container-page flex items-center justify-center gap-3 py-2 text-xs sm:text-sm">
        <a
          href="/deals"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('/deals');
          }}
          className="inline-flex min-w-0 items-center gap-2 font-semibold hover:underline underline-offset-2"
        >
          <BadgePercent className="size-4 shrink-0" aria-hidden="true" />
          <span className="min-w-0">
            <span className="font-bold uppercase sm:tracking-wider">{SALE_NAME}</span>
            <span aria-hidden="true"> · </span>
            <span>{summary.label}</span>
            <span aria-hidden="true"> · </span>
            <span className="sm:hidden">{summary.shortDeadline}</span>
            <span className="hidden sm:inline">{summary.deadline}</span>
          </span>
          <span className="hidden sm:inline-flex items-center gap-1 whitespace-nowrap font-bold">
            See the deals <ArrowRight className="size-3.5" aria-hidden="true" />
          </span>
        </a>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Hide the sale announcement"
          className="ml-auto shrink-0 rounded p-1 hover:bg-white/15 cursor-pointer sm:ml-2"
        >
          <X className="size-3.5" />
        </button>
      </div>
    </div>
  );
};
