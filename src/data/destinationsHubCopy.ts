/**
 * Heading and opening for the destinations hub (/destinations), shared by the
 * page (src/pages/DestinationsPage.tsx), its prerendered HTML
 * (server/staticSite.ts) and its Markdown version (server/pageMarkdown.ts).
 */
export const DESTINATIONS_HUB_COPY = {
  heading: 'Tour Destinations',
  intro:
    'Choose a country to see its small-group cultural tours, the best time to visit and practical travel advice. Every tour takes no more than 10 guests and is led by licensed local guides. Tours that cross borders appear under each country they visit.',
};

export const DESTINATION_CONTINENTS = ['Europe', 'Asia', 'Africa'] as const;

export function tourCountLabel(count: number): string {
  return count === 0 ? 'Coming soon' : `${count} ${count === 1 ? 'Tour' : 'Tours'}`;
}
