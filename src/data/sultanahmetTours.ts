/**
 * "Which Sultanahmet tour is right for me?" — one comparison shown on each of the
 * seven Istanbul day tours that cover the old city around Sultanahmet.
 * Facts come from each tour's itinerary, inclusions and the day tour guides.
 */
export interface SultanahmetTourRow {
  slug: string;
  name: string;
  hours: string;
  inside: string;
  outside: string;
  bestFor: string;
}

export const SULTANAHMET_HEADING = 'Which Sultanahmet tour is right for me?';

export const SULTANAHMET_INTRO =
  'Seven of our Istanbul day tours cover the old city around Sultanahmet. They differ in length, in which sights you go inside, and in who they suit. Groups are small on all of them, with no more than 10 people, and every guide is a professional, officially licensed tour guide.';

export const SULTANAHMET_TOURS: SultanahmetTourRow[] = [
  {
    slug: 'istanbul-kick-start-tour-first-time-visitor-essentials',
    name: 'Istanbul Kick-Start Tour',
    hours: '2',
    inside: 'None',
    outside: 'Hippodrome, Blue Mosque, Hagia Sophia',
    bestFor: 'Your first morning: transport, customs and local tips',
  },
  {
    slug: 'istanbul-topkapi-palace-and-harem-guided-tour',
    name: 'Topkapı Palace and Harem',
    hours: '2',
    inside: 'Topkapı Palace and the Harem',
    outside: 'Soğukçeşme Sokak, Gülhane Park',
    bestFor: 'The Ottoman palace alone, in a short visit (ages 13+)',
  },
  {
    slug: 'byzantium-hagia-sophia-and-basilica-cistern-shared-tour',
    name: 'Hagia Sophia and Basilica Cistern',
    hours: '2.5',
    inside: 'Hagia Sophia (upper gallery), Basilica Cistern',
    outside: 'None',
    bestFor: 'Byzantine Istanbul, with time inside both sites',
  },
  {
    slug: 'best-of-istanbul-basilica-cistern-blue-mosque-grand-bazaar',
    name: 'Best of Istanbul',
    hours: '3',
    inside: 'Basilica Cistern, Blue Mosque, Grand Bazaar',
    outside: 'Hagia Sophia, Hippodrome',
    bestFor: 'The main highlights in one half day',
  },
  {
    slug: 'topkapi-palace-with-harem-blue-mosque-guided-tour',
    name: 'Topkapı Palace with Harem and Blue Mosque',
    hours: '4',
    inside: 'Blue Mosque, Topkapı Palace and the Harem',
    outside: 'Hagia Sophia, Soğukçeşme Sokak',
    bestFor: 'Ottoman Istanbul in depth',
  },
  {
    slug: 'istanbul-small-group-city-and-secret-streets-tour-with-guide',
    name: 'City and Secret Streets Tour',
    hours: '5',
    inside: 'Spice Bazaar (a walk through the market)',
    outside: 'Hagia Sophia, Topkapı, Blue Mosque, Hippodrome, Basilica Cistern',
    bestFor: 'A long walk with back streets and the Spice Bazaar',
  },
  {
    slug: 'sunrise-walking-tour-of-istanbul-with-traditional-breakfast',
    name: 'Sunrise Walking Tour with Breakfast',
    hours: '6',
    inside: 'None',
    outside: 'Hippodrome, Blue Mosque, Hagia Sophia',
    bestFor: 'Quiet squares at dawn, a ferry to Asia and breakfast',
  },
];

export const SULTANAHMET_COLUMNS: Array<{ key: keyof SultanahmetTourRow; label: string }> = [
  { key: 'name', label: 'Tour' },
  { key: 'hours', label: 'Hours' },
  { key: 'inside', label: 'Goes inside' },
  { key: 'outside', label: 'Seen from outside' },
  { key: 'bestFor', label: 'Best for' },
];

export function isSultanahmetTour(slug: string): boolean {
  return SULTANAHMET_TOURS.some((row) => row.slug === slug);
}

/** Markdown table; the current tour is bold and unlinked, the others link with link(label, path). */
export function sultanahmetMarkdown(currentSlug: string, link: (label: string, path: string) => string): string[] {
  const head = SULTANAHMET_COLUMNS.map((c) => c.label);
  const rows = SULTANAHMET_TOURS.map((row) =>
    SULTANAHMET_COLUMNS.map((c) => {
      if (c.key !== 'name') return row[c.key];
      return row.slug === currentSlug ? `**${row.name} (this tour)**` : link(row.name, `/tours/${row.slug}`);
    })
  );
  return [
    `## ${SULTANAHMET_HEADING}`,
    '',
    SULTANAHMET_INTRO,
    '',
    `| ${head.join(' | ')} |`,
    `| ${head.map(() => '---').join(' | ')} |`,
    ...rows.map((r) => `| ${r.join(' | ')} |`),
    '',
  ];
}
