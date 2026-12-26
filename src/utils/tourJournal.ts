/**
 * Journal posts to link from each tour page ("Read before you go").
 *
 * Run at build time (vite.config.ts writes the result to
 * /journal-data/tour-posts.json for the React page, and server/staticSite.ts
 * puts the same links in the prerendered HTML), so the full post bodies never
 * reach the browser.
 *
 * A post scores for a tour when it already links to that tour, or when its
 * title or excerpt names the tour's places, countries or themes. A post whose
 * title names a country the tour does not visit is never picked. Tours with
 * fewer than MIN_LINKS matches are topped up with general small-group guides.
 */
import type { Tour } from '../data/toursData';

export interface TourJournalPost {
  slug: string;
  title: string;
  excerpt?: string;
  body?: string;
  published_at?: string | null;
}

export interface TourJournalLink {
  slug: string;
  title: string;
  excerpt: string;
}

const MAX_LINKS = 4;
/** Tours whose country has many guides of its own: show only those, up to this many. */
const COUNTRY_GUIDES: Record<string, number> = { 'immersive-japan': 8 };
const MIN_LINKS = 3;
const MIN_SCORE = 3;

/** Words that name each country, in a post's title or excerpt. */
const COUNTRY_TERMS: Record<string, RegExp> = {
  Türkiye: /\b(t[uü]rkiye|turkey|turkish|istanbul|cappadocia|ephesus|g[oö]bekli|gaziantep|urfa|lycian|anatolia)/i,
  Egypt: /\b(egypt|cairo|nile|luxor|aswan|giza)/i,
  Jordan: /\b(jordan|petra|wadi rum)/i,
  Morocco: /\b(morocc|marrakech|riad)/i,
  Tunisia: /\btunisia/i,
  Oman: /\boman\b/i,
  'United Arab Emirates': /\b(emirates|dubai|abu dhabi|uae)\b/i,
  Hungary: /\b(hungary|budapest|balkan)/i,
  Serbia: /\b(serbia|belgrade|balkan)/i,
  Bosnia: /\b(bosnia|sarajevo|mostar|balkan)/i,
  Montenegro: /\b(montenegro|kotor|balkan)/i,
  Croatia: /\b(croatia|dubrovnik|split|balkan)/i,
  Romania: /\b(romania|transylvania|carpathian)/i,
  Georgia: /\b(georgia|tbilisi|caucasus)\b/i,
  Armenia: /\b(armenia|yerevan|caucasus)/i,
  Azerbaijan: /\b(azerbaijan|baku|caucasus)\b/i,
  Vietnam: /\b(vietnam|hanoi|hoi an|mekong)/i,
  Kenya: /\b(kenya|masai mara|safari)/i,
  'Sri Lanka': /\bsri lanka/i,
  Japan: /\b(japan|tokyo|kyoto|osaka|hiroshima)/i,
};

/** Countries no tour visits: a post about one of them is never picked. */
const OTHER_COUNTRIES = /\b(india|nepal)/i;

/** Wider regions a post may be written for. */
const REGION_TERMS: Array<{ pattern: RegExp; countries: string[] }> = [
  { pattern: /\bmiddle east/i, countries: ['Jordan', 'Oman', 'United Arab Emirates', 'Egypt'] },
  { pattern: /\bnorth africa/i, countries: ['Morocco', 'Tunisia', 'Egypt'] },
  { pattern: /\basia\b/i, countries: ['Vietnam', 'Sri Lanka', 'Japan'] },
];

/**
 * Specific places and themes. A tour has one when its own text names it; a post
 * that names it too scores higher than a country match alone.
 */
const TOPICS: Array<{ tour: RegExp; post: RegExp; place?: boolean }> = [
  { tour: /istanbul/i, post: /istanbul|mosque/i },
  { tour: /cappadocia/i, post: /cappadocia/i, place: true },
  { tour: /g[oö]bekli|urfa|gaziantep|mesopotamia/i, post: /g[oö]bekli|urfa|gaziantep|mesopotamia/i, place: true },
  { tour: /ephesus/i, post: /ephesus/i, place: true },
  { tour: /lycian/i, post: /lycian/i, place: true },
  { tour: /nile/i, post: /nile/i },
  { tour: /petra|wadi rum/i, post: /petra|wadi rum|archaeolog/i },
  { tour: /wadi rum|wahiba|sahara/i, post: /desert camp/i },
  { tour: /medina|morocco/i, post: /riad|medina/i },
  { tour: /monaster/i, post: /monaster/i },
  { tour: /carthage|roman/i, post: /roman|archaeolog/i },
  { tour: /culinary|food|baklava|street food/i, post: /food|culinary|flavou?rs|dining/i },
  { tour: /hik|trek/i, post: /hik|walking|valleys|trek/i },
  { tour: /\brail|\btrain/i, post: /\btrain|\brail/i },
  { tour: /unesco/i, post: /unesco/i },
];

/** Near-duplicate kinds of post: at most this many of each per tour, so the links vary. */
const REPEAT_CAPS: Array<{ pattern: RegExp; max: number }> = [
  { pattern: /unesco/i, max: 1 },
  { pattern: /best time to visit/i, max: 1 },
  { pattern: /small[- ]group/i, max: 1 },
  { pattern: /food|culinary|flavou?rs|dining/i, max: 2 },
];

function pickVaried(candidates: TourJournalPost[], picked: TourJournalPost[], limit: number, caps = REPEAT_CAPS): void {
  for (const post of candidates) {
    if (picked.length >= limit) return;
    if (picked.includes(post)) continue;
    const overCap = caps.some(
      (cap) => cap.pattern.test(post.title) && picked.filter((p) => cap.pattern.test(p.title)).length >= cap.max
    );
    if (!overCap) picked.push(post);
  }
}

/** General guides used to top up tours with few matches. */
const GENERAL_POST = /small[- ]group/i;

function tourText(tour: Tour): string {
  return [tour.title, tour.place, ...(tour.themes || []), tour.summary, ...(tour.daysList || []).map((d) => d.title)].filter(Boolean).join(' ');
}

function linksToTour(post: TourJournalPost, slug: string): boolean {
  return new RegExp(`href="(?:https?://(?:www\\.)?atlasglobaltours\\.com)?/tours/${slug}["/?#]`, 'i').test(post.body || '');
}

/** Places within a country (Cappadocia, Göbekli Tepe…) that a post's title names but the tour skips. */
function namesOtherPlace(title: string, text: string): boolean {
  return TOPICS.some((t) => t.place && t.post.test(title) && !t.tour.test(text));
}

function namesOtherCountry(title: string, countries: string[]): boolean {
  if (OTHER_COUNTRIES.test(title)) return true;
  if (REGION_TERMS.some((r) => r.pattern.test(title) && !r.countries.some((c) => countries.includes(c)))) return true;
  return Object.entries(COUNTRY_TERMS).some(([name, re]) => !countries.includes(name) && re.test(title) && !countries.some((c) => COUNTRY_TERMS[c]?.test(title)));
}

function scorePost(tour: Tour, post: TourJournalPost, text: string, topics: RegExp[], countries: string[]): number {
  const title = post.title || '';
  const excerpt = post.excerpt || '';
  if (namesOtherCountry(title, countries) || namesOtherPlace(title, text)) return 0;

  let score = linksToTour(post, tour.slug) ? 6 : 0;
  for (const re of topics) {
    if (re.test(title)) score += 4;
    else if (re.test(excerpt)) score += 2;
  }
  for (const c of countries) {
    const re = COUNTRY_TERMS[c];
    if (!re) continue;
    if (re.test(title)) score += 3;
    else if (re.test(excerpt)) score += 1;
  }
  for (const region of REGION_TERMS) {
    if (region.countries.some((c) => countries.includes(c)) && region.pattern.test(title)) score += 2;
  }
  return score;
}

function toLink(post: TourJournalPost): TourJournalLink {
  return { slug: post.slug, title: post.title, excerpt: (post.excerpt || '').trim() };
}

function newestFirst(a: TourJournalPost, b: TourJournalPost): number {
  return (b.published_at || '').localeCompare(a.published_at || '');
}

/** Up to four journal posts for one tour (more for COUNTRY_GUIDES), best match first. */
export function journalPostsForTour(tour: Tour, posts: TourJournalPost[]): TourJournalLink[] {
  const text = tourText(tour);
  const topics = TOPICS.filter((t) => t.tour.test(text)).map((t) => t.post);
  const countries = tour.countries || [];

  const ranked = posts
    .map((post) => ({ post, score: scorePost(tour, post, text, topics, countries) }))
    .filter((r) => r.score >= MIN_SCORE)
    .sort((a, b) => b.score - a.score || newestFirst(a.post, b.post))
    .map((r) => r.post);

  const picked: TourJournalPost[] = [];
  const guideLimit = COUNTRY_GUIDES[tour.slug];
  const pool = guideLimit ? ranked.filter((p) => countries.some((c) => COUNTRY_TERMS[c]?.test(p.title))) : ranked;
  pickVaried(pool, picked, guideLimit || MAX_LINKS);
  if (picked.length < MIN_LINKS) {
    const general = posts
      .filter((p) => GENERAL_POST.test(p.title) && !namesOtherCountry(p.title, []))
      .sort(newestFirst);
    // General guides all say "small group", so that cap does not apply here.
    pickVaried(general, picked, MIN_LINKS, REPEAT_CAPS.filter((c) => !c.pattern.test('small group')));
  }
  return picked.map(toLink);
}

/** Journal links for every tour, keyed by tour slug. */
export function journalPostsByTour(tours: Tour[], posts: TourJournalPost[]): Record<string, TourJournalLink[]> {
  const out: Record<string, TourJournalLink[]> = {};
  for (const tour of tours) out[tour.slug] = journalPostsForTour(tour, posts);
  return out;
}
