import React from 'react';

/** December 1 to January 6, every year, by the visitor's own date. */
export function isHolidaySeason(now: Date = new Date()): boolean {
  const month = now.getMonth();
  return month === 11 || (month === 0 && now.getDate() <= 6);
}

// Spread evenly but not in a visible pattern, and the same on every visit.
const FLAKES = Array.from({ length: 36 }, (_, i) => {
  const size = 3 + ((i * 7) % 5);
  const fall = 11 + ((i * 5) % 9);
  return {
    left: `${(i * 37.7 + 3) % 100}%`,
    width: size,
    height: size,
    opacity: 0.45 + ((i * 3) % 5) / 10,
    '--drift': `${((i * 23) % 70) - 35}px`,
    animationDuration: `${fall}s`,
    animationDelay: `${-((i * 3.3) % fall)}s`,
  } as React.CSSProperties;
});

const BULBS = ['#E8B04B', '#D9412E', '#3E9B62', '#F6EBD2'];
const BULB_COUNT = 24;

/**
 * Light snow and a string of small lights over the homepage video. Decoration
 * only: behind the text, not clickable, and still for visitors who ask for
 * reduced motion (see index.css).
 */
export const HolidayTouches: React.FC = () => {
  if (!isHolidaySeason()) return null;
  return (
    <div className="pointer-events-none absolute inset-0 z-[2] overflow-hidden" aria-hidden="true" data-holiday>
      {FLAKES.map((style, i) => (
        <span key={i} className={`snowflake ${i % 2 ? 'max-sm:hidden' : ''}`} style={style} />
      ))}
      <div className="absolute inset-x-0 top-0 flex">
        {Array.from({ length: BULB_COUNT }, (_, i) => (
          <span key={i} className={`relative h-5 flex-1 ${i >= BULB_COUNT / 2 ? 'max-sm:hidden' : ''}`}>
            <svg className="absolute inset-0 size-full" viewBox="0 0 100 20" preserveAspectRatio="none">
              <path d="M0 1 Q50 17 100 1" fill="none" stroke="#fff" strokeOpacity="0.45" strokeWidth="1" vectorEffect="non-scaling-stroke" />
            </svg>
            <span
              className="holiday-bulb"
              style={{ color: BULBS[i % BULBS.length], animationDelay: `${-(i % 4) * 0.9}s` }}
            />
          </span>
        ))}
      </div>
    </div>
  );
};

/** A little snow lying on the top edge of a card. The card has to be `relative`. */
export const SnowCap: React.FC = () => {
  if (!isHolidaySeason()) return null;
  return (
    <svg
      className="pointer-events-none absolute inset-x-2 -top-2 h-5 w-[calc(100%-1rem)]"
      viewBox="0 0 280 20"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path
        d="M4 10 C10 3 30 4 48 4 C80 1 110 5 140 3 C175 1 210 5 236 3 C256 3 272 4 276 10 C277 15 268 15 264 12 C258 9 252 18 243 17 C234 16 234 10 224 11 C212 12 212 15 200 14 C190 13 186 10 174 11 C162 12 162 19 150 18 C139 17 140 10 126 11 C112 12 112 14 100 14 C88 14 88 10 76 11 C64 12 64 18 53 17 C42 16 44 11 32 11 C22 11 20 15 12 15 C4 15 2 13 4 10 Z"
        fill="#fff"
      />
    </svg>
  );
};
