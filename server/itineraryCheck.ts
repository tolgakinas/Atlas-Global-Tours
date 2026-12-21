/**
 * Build-time check for placeholder itinerary stops.
 *
 * Tour itineraries come from the booking system, where stops are sometimes
 * entered as street addresses, "Stop 2", legend rows or symbols. Those end up
 * on the tour page, in its Markdown version and in the TouristTrip schema.
 * vite.config.ts prints a warning for every stop this finds, so a bad import
 * is caught before it goes live. Named streets that are real stops, such as
 * Soğukçeşme Sokak, are not flagged: only house numbers, district (Mahallesi)
 * and avenue (Caddesi) names and postcodes count as an address.
 */

type ItineraryDay = {title?: string | null; body?: string | null};
type CheckedTour = {slug: string; daysList?: ItineraryDay[] | null};

export type ItineraryIssue = {slug: string; day: number; title: string; problems: string[]};

const plain = (value: unknown) =>
  String(value ?? '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** The reasons a stop looks like a placeholder; empty when it looks real. */
export function itineraryStopProblems(day: ItineraryDay): string[] {
  const title = plain(day.title);
  const body = plain(day.body);
  const problems: string[] = [];

  if (!title) problems.push('empty title');
  else if (!/\p{L}/u.test(title)) problems.push('title has no letters');
  else {
    if (/^[^\p{L}\p{N}"“(]/u.test(title)) problems.push('title starts with a symbol');
    if (/\*\s*$/.test(title)) problems.push('title ends in "*" (write "(seen from outside)")');
    if (/\bNo:|\bMahallesi\b|\bCaddesi\b|\b\d{5}\b/u.test(title)) {
      problems.push('street address as title');
    }
    if (/^stop\s*\d+$/i.test(title)) problems.push('"Stop N" placeholder title');
    if (title.length > 90) problems.push('title is a sentence (over 90 characters)');
  }

  if (!body) problems.push('empty body');
  else if (title && body.toLowerCase() === title.toLowerCase()) problems.push('body only repeats the title');

  return problems;
}

/** Every placeholder stop across the given tours, in catalogue order. */
export function itineraryIssues(tours: readonly CheckedTour[]): ItineraryIssue[] {
  const issues: ItineraryIssue[] = [];
  for (const tour of tours) {
    (tour.daysList ?? []).forEach((day, index) => {
      const problems = itineraryStopProblems(day);
      if (problems.length) {
        issues.push({slug: tour.slug, day: index + 1, title: plain(day.title), problems});
      }
    });
  }
  return issues;
}
