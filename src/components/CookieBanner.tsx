import React, { useEffect, useState } from 'react';
import { consentChoice, onOpenCookieSettings, saveConsent, type ConsentChoice } from '../utils/cookieConsent';

const BUTTON =
  'min-h-11 flex-1 cursor-pointer rounded-lg border border-primary bg-background px-5 text-sm font-semibold text-primary transition-colors hover:bg-primary hover:text-primary-foreground sm:flex-none';

/** Asks once a year whether we may count visits. Nothing is counted before the visitor accepts. */
export const CookieBanner: React.FC<{ onNavigate: (path: string) => void }> = ({ onNavigate }) => {
  const [open, setOpen] = useState(() => consentChoice() === '');
  useEffect(() => onOpenCookieSettings(() => setOpen(true)), []);
  if (!open) return null;

  const choose = (choice: ConsentChoice) => {
    saveConsent(choice);
    setOpen(false);
  };

  return (
    <section
      aria-label="Cookie settings"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-border bg-card shadow-2xl print:hidden"
    >
      <div className="container-page flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-8">
        <p className="text-sm leading-relaxed text-foreground">
          May we count your visit? With your permission, Google Analytics and Metricool show us how people find and use this
          website. The site works the same if you decline.{' '}
          <a
            href="/privacy"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/privacy');
            }}
            className="font-semibold text-primary underline underline-offset-2"
          >
            Privacy policy
          </a>
        </p>
        <div className="flex shrink-0 gap-3">
          <button type="button" onClick={() => choose('denied')} className={BUTTON}>
            Decline
          </button>
          <button type="button" onClick={() => choose('granted')} className={BUTTON}>
            Accept
          </button>
        </div>
      </div>
    </section>
  );
};
