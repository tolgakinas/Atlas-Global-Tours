import React, { useEffect, useState } from 'react';
import { ArrowRight, BookOpen } from 'lucide-react';
import { fetchTourJournalLinks } from '../utils/journalData';
import type { TourJournalLink } from '../utils/tourJournal';

type LinksBySlug = Record<string, TourJournalLink[]>;

// One fetch per page load, shared by every tour page the visitor opens.
let linksPromise: Promise<LinksBySlug | null> | null = null;
function loadLinks(): Promise<LinksBySlug | null> {
  if (!linksPromise) linksPromise = fetchTourJournalLinks<LinksBySlug>();
  return linksPromise;
}

interface TourJournalLinksProps {
  tourSlug: string;
  onNavigate: (path: string) => void;
}

/** "Read before you go": journal posts picked for this tour at build time (src/utils/tourJournal.ts). */
export const TourJournalLinks: React.FC<TourJournalLinksProps> = ({ tourSlug, onNavigate }) => {
  const [links, setLinks] = useState<TourJournalLink[]>([]);

  useEffect(() => {
    let cancelled = false;
    loadLinks().then((all) => {
      if (!cancelled) setLinks(all?.[tourSlug] || []);
    });
    return () => {
      cancelled = true;
    };
  }, [tourSlug]);

  if (!links.length) return null;

  return (
    <section aria-labelledby="tour-journal-heading" className="container-page mt-16 pt-16 border-t border-border">
      <p className="eyebrow text-primary">From our travel journal</p>
      <h2 id="tour-journal-heading" className="text-3xl font-display font-bold text-foreground">
        Read before you go
      </h2>
      <ul className="mt-8 grid gap-4 sm:grid-cols-2">
        {links.map((link) => (
          <li key={link.slug}>
            <a
              href={`/blog/${link.slug}`}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                e.preventDefault();
                onNavigate(`/blog/${link.slug}`);
              }}
              className="group flex h-full gap-3 rounded-xl border border-border bg-card p-5 hover:border-primary/40 hover:bg-primary/5"
            >
              <BookOpen className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
              <span className="min-w-0">
                <span className="block font-semibold text-foreground group-hover:text-primary">{link.title}</span>
                {link.excerpt && (
                  <span className="mt-1 block text-sm text-foreground/75 line-clamp-2">{link.excerpt}</span>
                )}
                <span className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-primary">
                  Read the guide
                  <ArrowRight className="size-4" aria-hidden="true" />
                </span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
};
