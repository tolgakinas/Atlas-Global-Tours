import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';

/** What a panel keeps in the browser history, so that the browser's own Back button works too. */
interface PanelEntry {
  section?: string;
  step?: number;
  /** Opened from another page of this site (set in App.tsx). */
  inSite?: boolean;
}

const entry = (): PanelEntry => window.history.state || {};

export interface PanelSteps {
  step: number;
  last: number;
}

/** The open section of a panel. Each change is a step that Back and Forward follow. */
export function usePanelSections<T extends string>(first: T): [T, (section: T) => void, PanelSteps] {
  const [section, setSection] = useState<T>(first);
  const [steps, setSteps] = useState<PanelSteps>({ step: 0, last: 0 });

  useEffect(() => {
    const path = window.location.pathname;
    const follow = () => {
      if (window.location.pathname !== path) return;
      const { section: saved, step = 0 } = entry();
      setSection((saved as T) || first);
      setSteps((prev) => ({ step, last: Math.max(prev.last, step) }));
    };
    follow();
    window.addEventListener('popstate', follow);
    return () => window.removeEventListener('popstate', follow);
  }, [first]);

  const open = (next: T) => {
    if (next === section) return;
    const step = steps.step + 1;
    window.history.pushState({ section: next, step }, '');
    setSection(next);
    setSteps({ step, last: step });
  };
  return [section, open, steps];
}

const BUTTON =
  'inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:cursor-default disabled:opacity-40';

interface PanelNavProps {
  onNavigate: (path: string) => void;
  /** Left out by a panel without sections, which then has no Forward button. */
  steps?: PanelSteps;
}

/** Back and Forward through the sections of a panel. From the first one, Back leaves the panel. */
export const PanelNav: React.FC<PanelNavProps> = ({ onNavigate, steps }) => (
  <div className="flex shrink-0 gap-1.5">
    <button
      type="button"
      onClick={() => (steps?.step || entry().inSite ? window.history.back() : onNavigate('/'))}
      className={`${BUTTON} px-2.5`}
    >
      <ArrowLeft className="size-4" /> Back
    </button>
    {steps && (
      <button
        type="button"
        aria-label="Forward"
        title="Forward"
        disabled={steps.step >= steps.last}
        onClick={() => window.history.forward()}
        className={`${BUTTON} w-9`}
      >
        <ArrowRight className="size-4" />
      </button>
    )}
  </div>
);
