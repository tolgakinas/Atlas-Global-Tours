import React, { useEffect, useState } from 'react';
import { ArrowRight, BadgePercent, X } from 'lucide-react';
import { useTours } from '../context/ToursContext';
import { saleSummary } from '../utils/tourDeals';

const DISMISS_KEY = 'agt-deals-banner-dismissed';

/**
 * Site-wide strip above the header announcing the current sale. Built from the
 * tours on sale, so it disappears by itself when no tour is discounted.
 * Dismissing it hides it until the sale changes.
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

  if (!summary || dismissed === summary.label || currentPath.replace(/\/$/, '') === '/deals') return null;

  const dismiss = () => {
    setDismissed(summary.label);
    try {
      window.localStorage.setItem(DISMISS_KEY, summary.label);
    } catch {
      /* storage unavailable */
    }
  };

  return (
    <div className="bg-cta text-cta-foreground">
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
          <span className="truncate">
            <span className="font-bold uppercase tracking-wider">Sale</span>
            <span aria-hidden="true"> · </span>
            {summary.label}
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
