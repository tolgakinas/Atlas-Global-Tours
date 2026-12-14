#!/usr/bin/env node
/**
 * Refresh src/data/news.json, the reads shown on /news, from the publishers'
 * own RSS/Atom feeds (sources in src/data/newsSources.json).
 *
 *   node scripts/fetch-news.mjs
 *   NEWS_FIXTURES_DIR=dir node scripts/fetch-news.mjs   # read <id>.xml files instead of fetching
 *
 * Run daily by .github/workflows/news-refresh.yml, which commits the file only
 * when it changed. Plain Node (18+), no dependencies, so the workflow needs
 * no npm install.
 *
 * Only what the feeds syndicate is kept: headline, the feed's own short
 * summary, author, publish date and link. Article text and images are never
 * copied; every read links to the original.
 *
 * - New reads get loadedAt = now; reads already stored keep their loadedAt.
 * - A read whose headline or summary changed upstream is updated in place
 *   (updatedAt is set).
 * - A source that fails keeps its stored reads; the run fails only when every
 *   source fails.
 * - Reads older than MAX_AGE_DAYS, beyond MAX_PER_SOURCE per source, or
 *   tagged as sponsored are dropped.
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCES_FILE = path.join(ROOT, 'src/data/newsSources.json');
const NEWS_FILE = path.join(ROOT, 'src/data/news.json');

const MAX_PER_SOURCE = 30;
const MAX_AGE_DAYS = 120;
const MAX_KEYWORDS = 6;
const SUMMARY_MAX = 300;
const USER_AGENT = 'AtlasGlobalToursNewsBot/1.0 (+https://atlasglobaltours.com/news)';

// ---------------------------------------------------------------------------
// Feed parsing (RSS 2.0 and Atom; regex is enough for these well-formed feeds)
// ---------------------------------------------------------------------------

const NAMED_ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', mdash: '—', ndash: '–', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“' };

export function decodeEntities(text) {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, code) => {
    if (code[0] === '#') {
      const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : m;
    }
    return NAMED_ENTITIES[code.toLowerCase()] ?? m;
  });
}

/** Text content of an XML fragment: CDATA unwrapped, tags stripped, entities decoded, whitespace collapsed. */
export function cleanText(raw) {
  if (!raw) return '';
  let s = raw.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
  s = decodeEntities(s); // escaped HTML inside RSS descriptions becomes real tags...
  s = s.replace(/<[^>]+>/g, ' '); // ...which are stripped here
  s = decodeEntities(s);
  return s.replace(/\s+/g, ' ').trim();
}

function tag(block, name) {
  const m = block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i'));
  return m ? m[1] : '';
}

function tags(block, name) {
  return [...block.matchAll(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'gi'))].map((m) => m[1]);
}

function atomLink(block) {
  const links = [...block.matchAll(/<link\b([^>]*)\/?>/gi)].map((m) => m[1]);
  const pick = links.find((a) => /rel="alternate"/i.test(a)) ?? links.find((a) => !/rel=/i.test(a)) ?? links[0];
  const href = pick?.match(/href="([^"]+)"/i);
  return href ? decodeEntities(href[1]) : '';
}

function isoDate(value) {
  const t = Date.parse(cleanText(value));
  return Number.isNaN(t) ? null : new Date(t).toISOString();
}

/** Parse an RSS or Atom document into raw entries. */
export function parseFeed(xml) {
  const isAtom = /<feed\b[^>]*xmlns="http:\/\/www\.w3\.org\/2005\/Atom"/i.test(xml) && !/<rss\b/i.test(xml);
  const blocks = isAtom ? tags(xml, 'entry') : tags(xml, 'item');
  return blocks.map((b) => ({
    title: cleanText(tag(b, 'title')),
    url: isAtom ? atomLink(b) : cleanText(tag(b, 'link')),
    summary: cleanText(isAtom ? tag(b, 'summary') || tag(b, 'content') : tag(b, 'description')),
    author: cleanText(isAtom ? tag(tag(b, 'author'), 'name') : tag(b, 'dc:creator') || tag(b, 'author')),
    publishedAt: isoDate(isAtom ? tag(b, 'published') || tag(b, 'updated') : tag(b, 'pubDate') || tag(b, 'dc:date')),
    categories: tags(b, 'category').map(cleanText).filter(Boolean),
  }));
}

/** Drop tracking parameters so the same article always has the same URL. */
export function canonicalUrl(raw) {
  try {
    const u = new URL(raw);
    for (const key of [...u.searchParams.keys()]) {
      if (/^(utm_|ocid$|at_|cmpid$|ref$|fbclid$|gclid$)/i.test(key)) u.searchParams.delete(key);
    }
    u.hash = '';
    return u.toString();
  } catch {
    return '';
  }
}

function truncate(text, max) {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  return `${cut.slice(0, cut.lastIndexOf(' ') > 0 ? cut.lastIndexOf(' ') : max).replace(/[\s,;:.-]+$/, '')}…`;
}

// ---------------------------------------------------------------------------
// Keywords: feed categories, places and travel themes found in the headline
// and summary, then significant headline words as a fallback.
// ---------------------------------------------------------------------------

const GENERIC_CATEGORIES = new Set(
  ['stories', 'guides', 'insider guides', 'hotlists', 'news', 'features', 'travel', 'uncategorized', 'sponsored content', 'sponsored', 'partner content', 'europe', 'asia', 'africa', 'americas']
);

/** Publisher categories renamed to this page's keyword names. */
const CATEGORY_LABELS = {
  'hotel reviews': 'Hotels',
  'places to stay': 'Hotels',
  art: 'Museums & Art',
  uk: 'United Kingdom',
  usa: 'United States',
  us: 'United States',
};

const COUNTRY_ALIASES = {
  'Türkiye': ['turkey', 'turkiye', 'türkiye', 'turkish', 'istanbul', 'cappadocia', 'anatolia'],
  'United States': ['united states', 'us', 'usa', 'u.s.'],
  'United Kingdom': ['united kingdom', 'uk', 'britain', 'british', 'england', 'scotland', 'wales'],
  'South Korea': ['south korea', 'korea', 'korean'],
  'Japan': ['japan', 'japanese'],
  'Sweden': ['sweden', 'swedish'],
  'Spain': ['spain', 'spanish'],
  'Italy': ['italy', 'italian'],
  'France': ['france', 'french'],
  'Greece': ['greece', 'greek'],
  'Peru': ['peru', 'peruvian'],
  'India': ['india', 'indian'],
  'Morocco': ['morocco', 'moroccan'],
  'Egypt': ['egypt', 'egyptian'],
  'Mexico': ['mexico', 'mexican'],
  'Ireland': ['ireland', 'irish'],
  'Germany': ['germany', 'german'],
  'Portugal': ['portugal', 'portuguese'],
  'Denmark': ['denmark', 'danish'],
  'Norway': ['norway', 'norwegian'],
  'Thailand': ['thailand', 'thai'],
  'Vietnam': ['vietnam', 'vietnamese'],
  'Turks & Caicos Islands': ['turks and caicos'],
};

/** Every country name ICU knows, so "Belize" or "Mozambique" in a headline becomes a keyword. */
function countryNames() {
  const names = new Map();
  const display = new Intl.DisplayNames(['en'], { type: 'region' });
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  for (const a of letters) {
    for (const b of letters) {
      const code = a + b;
      let name;
      try {
        name = display.of(code);
      } catch {
        continue;
      }
      if (!name || name === code || /unknown|outlying|pseudo|world|europe|union|nations/i.test(name)) continue;
      names.set(name.toLowerCase(), name);
    }
  }
  for (const [label, aliases] of Object.entries(COUNTRY_ALIASES)) for (const alias of aliases) names.set(alias, label);
  return names;
}

const PLACES = [
  'Amman', 'Petra', 'Wadi Rum', 'Cairo', 'Marrakech', 'Fez', 'Tunis', 'Sahara', 'Dubai', 'Jerusalem',
  'Athens', 'Rome', 'Venice', 'Florence', 'Milan', 'Naples', 'Sicily', 'Paris', 'Lyon', 'Provence', 'Madrid',
  'Barcelona', 'Seville', 'Asturias', 'Costa Brava', 'Lisbon', 'Porto', 'London', 'Cornwall', 'Edinburgh',
  'Dublin', 'Amsterdam', 'Brussels', 'Copenhagen', 'Stockholm', 'Oslo', 'Berlin', 'Munich', 'Vienna', 'Prague',
  'Budapest', 'Kraków', 'Dubrovnik', 'Kotor', 'Sarajevo', 'Mostar', 'Belgrade', 'Transylvania', 'Tbilisi',
  'Yerevan', 'Baku', 'Tokyo', 'Kyoto', 'Osaka', 'Seoul', 'Jeju', 'Bangkok', 'Bali', 'Singapore', 'Hong Kong',
  'Delhi', 'Mumbai', 'Kerala', 'Rajasthan', 'New York', 'Los Angeles', 'Washington', 'Utah', 'New Mexico',
  'Hawaii', 'Alaska', 'Florida', 'California', 'Patagonia', 'Caribbean', 'Mediterranean', 'Balkans',
  'Caucasus', 'Arctic', 'Antarctica', 'Scandinavia', 'Andes', 'Amazon', 'Himalayas', 'Alps',
];

const THEMES = {
  'Food & Drink': ['food', 'foodie', 'cuisine', 'dining', 'restaurant', 'restaurants', 'tapas', 'culinary', 'soda', 'cocktail', 'cocktails', 'wine', 'wineries', 'cider', 'feast', 'feasting', 'dish', 'eat', 'eating', 'market', 'markets', 'coffee', 'tea', 'bakery', 'chef'],
  'Hotels': ['hotel', 'hotels', 'resort', 'resorts', 'inn', 'lodge', 'bathhouse', 'ryokan', 'stay'],
  'Museums & Art': ['museum', 'museums', 'art museum', 'art scene', 'gallery', 'galleries', 'artisans', 'artists', 'frescoes', 'craft', 'maker'],
  'Architecture': ['architecture', 'architectural', 'design', 'palatial'],
  'History': ['ancient', 'history', 'historic', 'ruins', 'archaeology', 'archaeological', 'inca', 'maya', 'roman', 'year-old', 'mysteries', 'carved'],
  'Culture': ['culture', 'cultural', 'tradition', 'traditions', 'traditional', 'festival', 'flamenco', 'opera', 'music', 'language', 'lisp', 'christmas', 'holiday', 'cosiness'],
  'Nature & Wildlife': ['safari', 'wildlife', 'pangolin', 'pangolins', 'alligators', 'rainforest', 'wilderness', 'swamp', 'volcanic', 'icebergs', 'reef', 'reefs', 'waterfall', 'mountain', 'mountains', 'desert'],
  'Outdoors': ['hike', 'hikes', 'hiking', 'trail', 'trails', 'trek', 'trekking', 'camping', 'ski', 'skiing', 'slopes', 'snorkeling', 'diving', 'foraging', 'adventure'],
  'Beaches & Islands': ['beach', 'beaches', 'island', 'islands', 'coast', 'coastal', 'shore'],
  'Wellness': ['wellness', 'spa', 'sauna', 'retreat'],
  'Road Trips': ['road trip'],
  'Cruises': ['cruise', 'cruises', 'expedition cruise'],
  'Solo Travel': ['alone', 'solo'],
  'Sustainable Travel': ['sustainable', 'conservation', 'rescue', 'responsible'],
};

const STOPWORDS = new Set(
  ('a about after all also an and any are as at be been best beyond by can could do does each every for from get has have how in inside into ' +
    'is it its just like make many meet more most much new next not now of off on one or our out over own place places plan reasons ' +
    'should so some steps such than that the their them then there these they this those through to under unforgettable up visit ' +
    'was way ways we were what when where which while who why will with within without world would year you your ' +
    'guide guides things trip trips travel travelers explore discover escape escapes weekend long day days every season new spots add hitlist ' +
    'spectacular emerging people learn tie code rivals takes storm nation helping meets swagger grandeur intimate first look').split(/\s+/)
);

const COUNTRY_NAMES = countryNames();

function containsPhrase(haystack, phrase) {
  const escaped = phrase.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^\\p{L}])${escaped}(?=$|[^\\p{L}])`, 'iu').test(haystack);
}

export function extractKeywords({ title, summary, categories = [] }) {
  const text = `${title} ${summary}`.toLowerCase().replace(/[’']s\b/g, '');
  const out = [];
  const add = (k) => {
    if (k && !out.some((x) => x.toLowerCase() === k.toLowerCase())) out.push(k);
  };

  for (const c of categories) if (!GENERIC_CATEGORIES.has(c.toLowerCase())) add(CATEGORY_LABELS[c.toLowerCase()] ?? c);
  // US states and regions named after countries must not tag the country.
  const countryText = text.replace(/\bnew (mexico|jersey|south wales)\b|\b(south|latin|central|north) america\b/g, ' ');
  for (const [alias, country] of COUNTRY_NAMES) if (alias.length > 2 && containsPhrase(countryText, alias)) add(country);
  for (const alias of ['us', 'uk']) if (new RegExp(`\\b${alias}\\b`).test(`${title}`.toLowerCase()) && /\b(US|UK)\b/.test(title)) add(COUNTRY_NAMES.get(alias));
  for (const place of PLACES) if (containsPhrase(text, place)) add(place);
  for (const [theme, words] of Object.entries(THEMES)) if (words.some((w) => containsPhrase(text, w))) add(theme);

  if (out.length < 2) {
    const words = title
      .replace(/[’']s\b/g, '')
      .split(/[^\p{L}\d-]+/u)
      .filter((w) => w.length >= 5 && !STOPWORDS.has(w.toLowerCase()) && !/^\d/.test(w));
    for (const w of words) {
      if (out.length >= 3) break;
      add(w[0].toUpperCase() + w.slice(1).toLowerCase());
    }
  }
  return out.slice(0, MAX_KEYWORDS);
}

// ---------------------------------------------------------------------------
// Merge
// ---------------------------------------------------------------------------

function itemId(url) {
  return createHash('sha256').update(url).digest('hex').slice(0, 16);
}

function isSponsored(entry) {
  return entry.categories.some((c) => /sponsored|partner content|paid post/i.test(c));
}

export function toItems(source, entries) {
  return entries
    .filter((e) => e.title && e.url && !isSponsored(e))
    .map((e) => {
      const url = canonicalUrl(e.url);
      return {
        id: itemId(url),
        sourceId: source.id,
        title: e.title,
        url,
        summary: truncate(e.summary, SUMMARY_MAX),
        author: e.author || undefined,
        publishedAt: e.publishedAt,
        keywords: extractKeywords(e),
      };
    })
    .filter((i) => i.url);
}

const sameContent = (a, b) =>
  a.title === b.title && a.summary === b.summary && a.author === b.author && a.publishedAt === b.publishedAt && JSON.stringify(a.keywords) === JSON.stringify(b.keywords);

/** Merge fresh items for the sources that answered into the stored list. */
export function mergeNews(stored, freshBySource, now) {
  const byId = new Map((stored.items || []).map((i) => [i.id, i]));
  let added = 0;
  let updated = 0;
  for (const items of Object.values(freshBySource)) {
    for (const item of items) {
      const prev = byId.get(item.id);
      if (!prev) {
        byId.set(item.id, { ...item, loadedAt: now });
        added++;
      } else if (!sameContent(prev, item)) {
        byId.set(item.id, { ...item, loadedAt: prev.loadedAt, updatedAt: now });
        updated++;
      }
    }
  }

  const cutoff = Date.parse(now) - MAX_AGE_DAYS * 86400000;
  const perSource = new Map();
  const items = [...byId.values()]
    .filter((i) => Date.parse(i.publishedAt || i.loadedAt) >= cutoff)
    .sort((a, b) => (b.publishedAt || b.loadedAt).localeCompare(a.publishedAt || a.loadedAt))
    .filter((i) => {
      const n = (perSource.get(i.sourceId) || 0) + 1;
      perSource.set(i.sourceId, n);
      return n <= MAX_PER_SOURCE;
    })
    .map(({ id, sourceId, title, url, summary, author, publishedAt, loadedAt, updatedAt, keywords }) =>
      JSON.parse(JSON.stringify({ id, sourceId, title, url, summary, author, publishedAt, loadedAt, updatedAt, keywords }))
    );

  const removed = (stored.items || []).filter((i) => !items.some((x) => x.id === i.id)).length;
  const changed = added > 0 || updated > 0 || removed > 0;
  return { news: { updatedAt: changed ? now : stored.updatedAt || now, items }, added, updated, removed, changed };
}

// ---------------------------------------------------------------------------
// Run
// ---------------------------------------------------------------------------

async function loadFeed(source) {
  const fixtures = process.env.NEWS_FIXTURES_DIR;
  if (fixtures) return fs.readFileSync(path.join(fixtures, `${source.id}.xml`), 'utf8');
  const res = await fetch(source.feed, {
    headers: { 'user-agent': USER_AGENT, accept: 'application/rss+xml, application/atom+xml, application/xml;q=0.9, */*;q=0.5' },
    redirect: 'follow',
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

async function main() {
  const sources = JSON.parse(fs.readFileSync(SOURCES_FILE, 'utf8'));
  const stored = fs.existsSync(NEWS_FILE) ? JSON.parse(fs.readFileSync(NEWS_FILE, 'utf8')) : { items: [] };
  const now = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');

  const fresh = {};
  const failures = [];
  for (const source of sources) {
    try {
      const entries = parseFeed(await loadFeed(source));
      if (entries.length === 0) throw new Error('feed had no entries');
      fresh[source.id] = toItems(source, entries);
      console.log(`${source.name}: ${entries.length} entries, ${fresh[source.id].length} kept`);
    } catch (err) {
      failures.push(source.name);
      console.log(`::warning::${source.name} (${source.feed}) failed: ${err.message}. Its stored reads are kept.`);
    }
  }
  if (failures.length === sources.length) {
    console.error('::error::Every news source failed; news.json left unchanged.');
    process.exit(1);
  }

  const { news, added, updated, removed, changed } = mergeNews(stored, fresh, now);
  if (!changed && fs.existsSync(NEWS_FILE)) {
    console.log('No new or changed reads.');
    return;
  }
  fs.writeFileSync(NEWS_FILE, `${JSON.stringify(news, null, 2)}\n`);
  console.log(`news.json: ${added} added, ${updated} updated, ${removed} removed, ${news.items.length} total.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
