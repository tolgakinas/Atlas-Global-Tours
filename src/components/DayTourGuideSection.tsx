import React from 'react';
import { DAY_TOUR_GUIDES, DAY_TOUR_GUIDE_SECTIONS, guideSegments } from '../data/dayTourGuides';

interface DayTourGuideSectionProps {
  tourSlug: string;
  onNavigate: (path: string) => void;
}

/** "Good to know before you go" for day tours that have one (src/data/dayTourGuides.ts). */
export const DayTourGuideSection: React.FC<DayTourGuideSectionProps> = ({ tourSlug, onNavigate }) => {
  const guide = DAY_TOUR_GUIDES[tourSlug];
  if (!guide) return null;
  return (
    <section id="good-to-know" aria-labelledby="good-to-know-heading" className="mt-12">
      <h2 id="good-to-know-heading" className="text-2xl font-display font-bold text-foreground">
        Good to know before you go
      </h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {DAY_TOUR_GUIDE_SECTIONS.map(({ key, heading }) => (
          <div key={key} className="rounded-xl border border-border bg-card p-6">
            <h3 className="font-semibold text-foreground">{heading}</h3>
            <p className="mt-2 text-sm leading-relaxed text-foreground/85">
              {guideSegments(guide[key]).map((seg, i) =>
                seg.href ? (
                  <a
                    key={i}
                    href={seg.href}
                    onClick={(e) => {
                      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                      e.preventDefault();
                      onNavigate(seg.href as string);
                    }}
                    className="font-medium text-primary underline-offset-2 hover:underline"
                  >
                    {seg.text}
                  </a>
                ) : (
                  <React.Fragment key={i}>{seg.text}</React.Fragment>
                )
              )}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
};
