/**
 * Text and regions of the destinations hub (/destinations), shared by the page
 * (src/pages/DestinationsPage.tsx), its prerendered HTML
 * (server/staticSite.ts) and its Markdown version (server/pageMarkdown.ts).
 */
export const DESTINATIONS_HUB_COPY = {
  eyebrow: 'Small-group tour destinations',
  heading: 'Where we can take you…',
  intro:
    'Choose a country to see its small-group cultural tours, the best time to visit and practical travel advice. Every tour takes no more than 10 guests and is led by licensed local guides. Tours that cross borders appear under each country they visit.',
};

export interface DestinationRegion {
  id: string;
  name: string;
  /** DESTINATION_COUNTRIES ids. */
  countries: string[];
  /** Where the label sits on /images/world-map.svg, in percent of its width and height. */
  map: { x: number; y: number };
}

export const DESTINATION_REGIONS: DestinationRegion[] = [
  { id: 'europe', name: 'Europe & Türkiye', countries: ['turkiye', 'hungary', 'romania', 'bosnia', 'montenegro', 'croatia', 'serbia'], map: { x: 50, y: 32 } },
  { id: 'caucasus', name: 'The Caucasus', countries: ['georgia', 'armenia', 'azerbaijan'], map: { x: 61.5, y: 39.5 } },
  { id: 'middle-east', name: 'The Middle East', countries: ['jordan', 'oman', 'uae'], map: { x: 61.5, y: 49.5 } },
  { id: 'north-africa', name: 'North Africa', countries: ['egypt', 'morocco', 'tunisia'], map: { x: 48, y: 48.5 } },
  { id: 'east-africa', name: 'East Africa', countries: ['kenya'], map: { x: 57.5, y: 64 } },
  { id: 'indian-ocean', name: 'The Indian Ocean', countries: ['sri-lanka'], map: { x: 71, y: 61 } },
  { id: 'southeast-asia', name: 'Southeast Asia', countries: ['vietnam'], map: { x: 79, y: 53.5 } },
  { id: 'east-asia', name: 'East Asia', countries: ['japan'], map: { x: 84, y: 42 } },
];

/** The regions with their countries, in order. A country in no region is listed under "More destinations". */
export function groupByRegion<T extends { id: string }>(countries: T[]): Array<{ region: DestinationRegion | null; id: string; name: string; countries: T[] }> {
  const groups: Array<{ region: DestinationRegion | null; id: string; name: string; countries: T[] }> = DESTINATION_REGIONS.map((region) => ({
    region,
    id: region.id,
    name: region.name,
    countries: region.countries.map((id) => countries.find((c) => c.id === id)).filter((c): c is T => !!c),
  }));
  const placed = new Set(DESTINATION_REGIONS.flatMap((r) => r.countries));
  groups.push({ region: null, id: 'more', name: 'More destinations', countries: countries.filter((c) => !placed.has(c.id)) });
  return groups.filter((g) => g.countries.length > 0);
}

/** Countries grouped by first letter, A to Z. */
export function groupByLetter<T extends { name: string }>(countries: T[]): Array<{ letter: string; countries: T[] }> {
  const groups: Array<{ letter: string; countries: T[] }> = [];
  for (const country of [...countries].sort((a, b) => a.name.localeCompare(b.name, 'en'))) {
    const letter = country.name.charAt(0).toUpperCase();
    const last = groups[groups.length - 1];
    if (last?.letter === letter) last.countries.push(country);
    else groups.push({ letter, countries: [country] });
  }
  return groups;
}

export function tourCountLabel(count: number): string {
  return count === 0 ? 'Coming soon' : `${count} ${count === 1 ? 'Tour' : 'Tours'}`;
}
