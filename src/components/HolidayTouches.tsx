import React from 'react';
import { playHolidayJingle } from '../utils/holidayJingle';
import { isHolidaySeason } from '../utils/holidaySeason';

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

/** A Santa hat on the top right corner of a card; a click plays the jingle. Its parent has to be `relative`. */
export const SantaHat: React.FC = () => {
  if (!isHolidaySeason()) return null;
  return (
    <button
      type="button"
      onClick={playHolidayJingle}
      aria-label="Play a holiday jingle"
      title="Play a holiday jingle"
      className="absolute -right-4 -top-8 z-10 w-16 rotate-[20deg] cursor-pointer rounded-full drop-shadow-md transition-transform hover:rotate-[12deg] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white lg:-right-9 lg:-top-14 lg:w-28"
      data-santa-hat
    >
    <svg className="block w-full" viewBox="0 0 120 92" aria-hidden="true">
      <path d="M16 68 C20 34 40 8 66 8 C90 8 106 26 109 52 C101 43 95 41 89 42 C95 50 98 59 99 68 Z" fill="#D3202F" />
      <path d="M89 42 C82 32 74 27 64 25 C76 33 84 46 86 68 L99 68 C98 59 95 50 89 42 Z" fill="#A81522" />
      <circle cx="109" cy="57" r="10" fill="#fff" />
      <path d="M103 62 A10 10 0 0 0 118 61 A12 12 0 0 1 103 62 Z" fill="#DCE5EE" />
      <rect x="6" y="63" width="102" height="21" rx="10.5" fill="#fff" />
      <path d="M8 77 Q57 86 106 77 A10.5 10.5 0 0 1 97.500 84 H16.500 A10.500 10.500 0 0 1 8 77 Z" fill="#DCE5EE" />
    </svg>
    </button>
  );
};
