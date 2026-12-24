import React from 'react';
import type { TourTravelAdvice } from '../data/tourTravelAdvice';

/** Government travel advice that affects this tour's route, above its itinerary. */
export function TourTravelAdviceNote({ advice }: { advice?: TourTravelAdvice }) {
  if (!advice) return null;
  return (
    <section
      id="travel-advice"
      aria-labelledby="travel-advice-title"
      className="mt-12 rounded-lg border border-amber-300 bg-amber-50 p-5 text-amber-950"
    >
      <h2 id="travel-advice-title" className="font-display text-lg font-bold">
        {advice.title}
      </h2>
      {advice.paragraphs.map((text) => (
        <p key={text} className="mt-2 text-sm leading-relaxed">
          {text}
        </p>
      ))}
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold">
        {advice.links.map(({ label, href }) => (
          <li key={href}>
            <a
              href={href}
              className="underline underline-offset-2"
              {...(href.startsWith('/') ? {} : { target: '_blank', rel: 'noopener noreferrer' })}
            >
              {label}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
