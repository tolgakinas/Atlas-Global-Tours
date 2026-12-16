/**
 * Date choices worked out from today's date, so menus never offer a season or
 * month that has already gone. Pure functions: pass `today` to test them.
 */

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

interface SeasonDef {
  name: string;
  /** First month, 0-based. Winter starts in December and runs into the next year. */
  startMonth: number;
  /** Number of months in the season. */
  length: number;
  range: string;
}

// Seasons as the travel team quotes them.
const SEASONS: SeasonDef[] = [
  { name: 'Spring', startMonth: 3, length: 3, range: 'Apr – Jun' },
  { name: 'Summer', startMonth: 6, length: 2, range: 'Jul – Aug' },
  { name: 'Autumn', startMonth: 8, length: 3, range: 'Sep – Nov' },
  { name: 'Winter', startMonth: 11, length: 4, range: 'Dec – Mar' },
];

export interface SeasonOption {
  label: string;
  start: Date;
  end: Date;
}

function seasonOccurrence(def: SeasonDef, year: number): SeasonOption {
  const start = new Date(year, def.startMonth, 1);
  const end = new Date(year, def.startMonth + def.length, 0, 23, 59, 59);
  const label =
    def.name === 'Winter'
      ? `Winter ${year} / ${year + 1} (${def.range})`
      : `${def.name} ${year} (${def.range})`;
  return { label, start, end };
}

/**
 * The next `count` travel seasons. The season under way is included while at
 * least `minDaysLeft` days of it remain; after that it drops off.
 */
export function upcomingSeasons(today: Date = new Date(), count = 4, minDaysLeft = 30): SeasonOption[] {
  const all: SeasonOption[] = [];
  for (let year = today.getFullYear() - 1; year <= today.getFullYear() + 2; year++) {
    for (const def of SEASONS) all.push(seasonOccurrence(def, year));
  }
  const cutoff = new Date(today.getTime() + minDaysLeft * 86_400_000);
  return all
    .filter((s) => s.end >= cutoff)
    .sort((a, b) => a.start.getTime() - b.start.getTime())
    .slice(0, count);
}

/** The first season that has not started yet: a sensible default for planning. */
export function nextSeasonLabel(today: Date = new Date()): string {
  const next = upcomingSeasons(today, 5, 0).find((s) => s.start > today);
  return next ? next.label : upcomingSeasons(today, 1)[0].label;
}

/** Month labels like "December 2026", newest first, starting with the current month. */
export function recentMonths(today: Date = new Date(), count = 12): string[] {
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
    out.push(`${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}`);
  }
  return out;
}
