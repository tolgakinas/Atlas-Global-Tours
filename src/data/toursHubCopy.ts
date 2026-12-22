/**
 * Heading, opening and comparison section for the multi-day tours hub (/tours),
 * shared by the page (src/pages/ToursPage.tsx), its prerendered HTML
 * (server/staticSite.ts) and its Markdown (server/pageMarkdown.ts).
 */
export const TOURS_HUB_COPY = {
  heading: 'Small Group Tours',
  intro:
    'Every tour on this page has a maximum of 10 travelers, with an average of 6 to 8. Our small-group cultural tours are multi-day trips across Europe, Asia, Africa and the Middle East, led by licensed local guides. Tours are organized by continent and country; multi-country routes appear under every destination they visit.',
  compare: {
    heading: 'Which small group tours have a maximum of 10 travelers?',
    answer:
      'All of ours do. Atlas Global Tours caps every multi-day departure at 10 travelers, and groups average 6 to 8. The limit is the same on every date, in every destination.',
    tableNote: 'The table lists each tour with its length, starting price per person and group limit.',
  },
};
