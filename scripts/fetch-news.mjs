#!/usr/bin/env node
/**
 * Refresh src/data/news.json, the reads shown on /news, from the publishers'
 * own RSS/Atom feeds or latest-articles page (sources in src/data/newsSources.json).
 *
 *   node scripts/fetch-news.mjs
 *   NEWS_FIXTURES_DIR=dir node scripts/fetch-news.mjs
 *     # reads <id>.xml / <id>.html instead of fetching, and article-page meta
 *     # from pages.json ({ url: { image, imageAlt, description, sponsored } })
 *
 * Only reads about the site's own destinations are kept: a read must name one
 * of them (src/data/newsDestinations.json: country names, demonyms in the
 * headline, cities and sights). Each kept read records which destinations
 * and places it mentions; the page uses them to link to matching
 * destination pages and tours.
 *
 * Run daily by .github/workflows/news-refresh.yml, which commits the file only
 * when it changed. Plain Node (18+), no dependencies, so the workflow needs
 * no npm install.
 *
 * Only what publishers syndicate for sharing is kept: headline, the short
 * summary, author, publish date, link, and the address of the article's own
 * share image (og:image), which the page shows from the publisher's server.
 * Article text is never copied and no image is downloaded or re-hosted;
 * every read links to the original.
 *
 * When a feed entry has no image or summary, the article page's share tags
 * (og:image, og:description) fill them in, once per new read. That page is
 * also checked for a sponsored label, since some feeds do not mark paid posts.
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
const DESTINATIONS_FILE = path.join(ROOT, 'src/data/newsDestinations.json');
const NEWS_FILE = path.join(ROOT, 'src/data/news.json');

const MAX_PER_SOURCE = 30;
// Reads about the site's destinations are scarce, so they stay up to a year.
const MAX_AGE_DAYS = 365;
const MAX_KEYWORDS = 6;
const SUMMARY_MAX = 300;
const USER_AGENT = 'AtlasGlobalToursNewsBot/1.0 (+https://atlasglobaltours.com/news)';
/** Article pages fetched per run to fill in images and summaries. */
const MAX_PAGE_FETCHES = 45;
/** Google News links looked up per run (separate from the article pages above). */
const MAX_GOOGLE_RESOLVES = 40;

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

function attr(attrs, name) {
  const m = attrs.match(new RegExp(`\\b${name}=(?:"([^"]*)"|'([^']*)')`, 'i'));
  return m ? decodeEntities(m[1] ?? m[2]) : '';
}

/** First image the feed attaches to an entry (media:content/thumbnail, enclosure, Atom enclosure link). */
export function feedImage(block) {
  for (const m of block.matchAll(/<(media:thumbnail|media:content|enclosure|link)\b([^>]*)>/gi)) {
    const [, name, attrs] = m;
    const url = attr(attrs, 'url') || attr(attrs, 'href');
    if (!url) continue;
    const type = attr(attrs, 'type');
    // Some feeds put video clips in media:thumbnail.
    if (/^(video|audio)\//i.test(type) || /^(video|audio)$/i.test(attr(attrs, 'medium')) || /\.(mp4|m4v|webm|mov|m3u8|mp3)(\?|$)/i.test(url)) continue;
    if (name.toLowerCase() === 'link' && !/enclosure/i.test(attr(attrs, 'rel'))) continue;
    if (name.toLowerCase() === 'media:thumbnail' || /^image\//i.test(type) || attr(attrs, 'medium') === 'image' || (!type && /\.(jpe?g|png|webp|gif)(\?|$)/i.test(url))) return url;
  }
  return '';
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
    categories: feedCategories(b),
    image: feedImage(b),
    ...feedPublisher(b),
  }));
}

/** <category> tags, or the comma-separated <dc:subject> some feeds use instead (Breaking Travel News). */
function feedCategories(block) {
  const categories = tags(block, 'category').map(cleanText).filter(Boolean);
  if (categories.length > 0) return categories;
  return cleanText(tag(block, 'dc:subject')).split(',').map((c) => c.trim()).filter(Boolean);
}

/** An RSS <source url="...">Name</source> (Google News puts the real publisher there). */
function feedPublisher(block) {
  const m = block.match(/<source\b([^>]*)>([\s\S]*?)<\/source>/i);
  if (!m) return {};
  return { publisher: cleanText(m[2]), publisherUrl: attr(m[1], 'url') };
}

// ---------------------------------------------------------------------------
// Latest-articles page (Brightspot "PagePromo" cards, used by AFAR, whose
// Atom feed carries only partner content)
// ---------------------------------------------------------------------------

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

function zoneOffsetMinutes(timeZone, t) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
      .formatToParts(t)
      .map((p) => [p.type, p.value])
  );
  return (Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute) - t) / 60000;
}

/** "December 11, 2026 03:15 PM" in the publisher's time zone, as an ISO instant. */
export function localDateToIso(text, timeZone = 'UTC') {
  const m = text.match(/([A-Za-z]+)\.? (\d{1,2}), (\d{4})(?:,? (\d{1,2}):(\d{2}) ?([AP]M)?)?/i);
  if (!m) return null;
  const month = MONTHS.indexOf(m[1].slice(0, 3).toLowerCase());
  if (month < 0) return null;
  let hour = m[4] ? +m[4] : 12;
  if (m[6]) hour = (hour % 12) + (m[6].toUpperCase() === 'PM' ? 12 : 0);
  const asUtc = Date.UTC(+m[3], month, +m[2], hour, m[5] ? +m[5] : 0);
  const t = asUtc - zoneOffsetMinutes(timeZone, asUtc) * 60000;
  return new Date(t).toISOString().replace(/\.\d{3}Z$/, 'Z');
}

/** Parse a Brightspot listing page's promo cards into raw entries. */
export function parsePromoListing(html, { baseUrl, timeZone } = {}) {
  const abs = (u) => {
    if (!u || /^data:/i.test(u)) return '';
    try {
      return new URL(decodeEntities(u), baseUrl).toString();
    } catch {
      return '';
    }
  };
  const seen = new Set();
  const entries = [];
  // No space is required after the class: AFAR writes class="PagePromoB"data-align-top.
  for (const block of html.split(/(?=<div class="PagePromo[A-Z]?")/)) {
    if (!block.startsWith('<div class="PagePromo')) continue;
    const card = block.slice(0, 20000);
    const link = card.match(/class="PagePromo-title"[\s\S]*?<a\b([^>]*)>([\s\S]*?)<\/a>/);
    if (!link) continue;
    const url = abs(attr(link[1], 'href'));
    if (!url || seen.has(url)) continue;
    seen.add(url);
    // Attribute values may contain ">" (AFAR alt texts carry <br/>), so match quoted values whole.
    const imgTags = [...card.matchAll(/<img\b(?:[^>"']|"[^"]*"|'[^']*')*>/g)].map((m) => m[0]);
    const img = imgTags.find((t) => /class="Image"/.test(t)) ?? imgTags[0];
    const sponsored = /^<div class="PagePromo[A-Z]?"[^>]*data-sponsored="true"/.test(card) || /PagePromo-sponsoredBy/.test(card);
    entries.push({
      title: cleanText(link[2]),
      url,
      summary: cleanText(card.match(/class="PagePromo-description"[^>]*>([\s\S]*?)<\/div>/)?.[1]),
      author: cleanText(card.match(/class="PagePromo-author"[^>]*>([\s\S]*?)<\/div>/)?.[1]),
      publishedAt: localDateToIso(cleanText(card.match(/class="PagePromo-date"[^>]*>([\s\S]*?)<\/div>/)?.[1]), timeZone),
      categories: [cleanText(card.match(/class="PagePromo-category"[^>]*>([\s\S]*?)<\/div>/)?.[1])].filter(Boolean),
      image: img ? abs(attr(img, 'src')) || abs(attr(img, 'data-src')) : '',
      imageAlt: img ? cleanText(attr(img, 'alt')) : '',
      sponsored,
    });
  }
  return entries;
}

// ---------------------------------------------------------------------------
// Section pages (format "section-listing"), for publishers without a working
// feed: CNN Travel, whose RSS stopped in 2022. The page gives article links and
// headlines; the share image, summary and exact publish time come from the
// article page.
// ---------------------------------------------------------------------------

/** "/2026/11/23/travel/..." -> that day at noon UTC, or null when the address has no date. */
export function dateFromUrl(url) {
  const m = String(url).match(/\/(20\d{2})\/(\d{2})\/(\d{2})\//);
  return m ? `${m[1]}-${m[2]}-${m[3]}T12:00:00Z` : null;
}

/** Links on a section page whose path matches articlePath, one entry per article. */
export function parseSectionListing(html, { baseUrl, articlePath }) {
  const wanted = new RegExp(articlePath);
  const byUrl = new Map();
  for (const [, attrs, inner] of html.matchAll(/<a\b((?:[^>"']|"[^"]*"|'[^']*')*)>([\s\S]*?)<\/a>/g)) {
    let u;
    try {
      u = new URL(attr(attrs, 'href'), baseUrl);
    } catch {
      continue;
    }
    if (u.host !== new URL(baseUrl).host || !wanted.test(u.pathname)) continue;
    const url = u.origin + u.pathname; // the query only says which section the link was on
    const headline = inner.match(/<span\b[^>]*data-editable="headline"[^>]*>([\s\S]*?)<\/span>/);
    const title = cleanText(headline?.[1]) || cleanText(attr(attrs, 'title'));
    const entry = byUrl.get(url) ?? { title: '', url, summary: '', author: '', publishedAt: dateFromUrl(url), categories: [], image: '', slugText: slugText(url) };
    entry.title ||= title;
    byUrl.set(url, entry);
  }
  return [...byUrl.values()].filter((e) => e.title);
}

/** "/travel/hagia-sophia-tunnels" -> "Hagia Sophia Tunnels": the address often names the place when the headline does not. */
export function slugText(url) {
  const slug = new URL(url).pathname.split('/').filter(Boolean).pop() ?? '';
  return slug
    .split('-')
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(' ');
}

/**
 * Tour companies promoting their own trips, which trade news carries as
 * stories ("Just You unveils trio of new tours"). Left out of every source:
 * this page should not advertise other operators' tours.
 */
const TOUR_COMPANY_PROMO =
  /\b(tour (operators?|compan(y|ies))|(escorted|small[- ]group) (tours?|travel|journeys?)|new (tours|itineraries)|tours? for 20\d\d|fam trips?|safari (specialist|operator|company)|river cruise (line|company)|dmcs?|destination management compan(y|ies)|takes guests|trafalgar|insight vacations|intrepid travel|g adventures|globus|collette|abercrombie & kent|tauck|exodus (travels|adventure)|explore worldwide|wendy wu|riviera travel|jet2holidays|just you|amawaterways|viking cruises|uniworld|audley travel|cox & kings|railbookers|contiki|country walkers)\b/i;

export function isTourCompanyPromo({ title = '', summary = '' }) {
  return TOUR_COMPANY_PROMO.test(`${title}\n${summary}`);
}

// ---------------------------------------------------------------------------
// Google News search feeds (format "google-news")
//
// A search feed names stories from many publishers. Each entry links to a
// news.google.com redirect page; the read stores the publisher's own article
// URL, name and share image instead, so it credits and links the original.
// Searches like "travel Turkey" also match Thanksgiving travel and politics,
// so a read is kept only when its headline is about travel or tourism.
// ---------------------------------------------------------------------------

export const isGoogleNews = (source) => source.format === 'google-news';

/** Headline words that make a story about travel or tourism. */
const TRAVEL_TOPIC =
  /\b(travel(s|led|ling|ler|lers|ed|ing|er|ers)?|touris(m|t|ts)|holiday(s|makers?)?|vacation(s|ers)?|trip(s)?|itinerar(y|ies)|things to do|sightseeing|hotel(s)?|resort(s)?|flight(s)?|airline(s)?|airport(s)?|visa(s)?(-free)?|cruise(s)?|destination(s)?|beach(es)?|museum(s)?|archaeolog\w*|ancient|ruins|cuisine|dish(es)?|buffet(s)?|food|train|rail|balloon(s)?|bazaar|hike|hiking|trek(king)?|ski(ing)?|guide)\b/i;

/** Headline words for stories that are not travel reads, or are travel-industry business, whatever they say about travel. */
const OFF_TOPIC =
  /\b(thanksgiving|turkey (trot|day|drop|dinner|night|chaos)|turkey trots?|arrest(s|ed)?|raids?|travel bans?|watchlist|terroris[mt]|military|delegation|minister meets|haftar|hegseth|court(house)?|probe|lawsuit|football|soccer|galatasaray|beşiktaş|besiktas|fenerbahçe|fenerbahce|fans|pitch|dental|surgery|hair transplant|election|sanctions?|steal(ing|s)?|stole|busted|jailed|sentenced|fraud(ster)?|investors?|CBI|time travel|medical (travel|tourism)|travel aid|pope|l[ée]on? xiv|travel trade|partnerships?|(diamond|tourism|travel) awards?)(?![\p{L}])/iu;

export function isTravelStory(title) {
  return TRAVEL_TOPIC.test(title) && !OFF_TOPIC.test(title);
}

/** Old pages that search feeds list as new: the only years the headline names are at least two years back. */
export function isOldStory(title, now = new Date()) {
  const years = [...title.matchAll(/\b20\d\d\b/g)].map((m) => +m[0]);
  return years.length > 0 && Math.max(...years) <= now.getUTCFullYear() - 2;
}

const STORY_STOPWORDS = new Set(['turke', 'türki', 'turki', 'trave', 'touri', 'visit', 'about', 'their', 'there', 'which', 'after', 'years', 'thing', 'where', 'great', 'guide']);

/** Distinctive word stems of a headline (first five letters of each longer word). */
function storyStems(title) {
  return new Set(
    title
      .toLowerCase()
      .split(/[^\p{L}\d-]+/u)
      .filter((w) => w.length >= 5)
      .map((w) => w.slice(0, 5))
      .filter((w) => !STORY_STOPWORDS.has(w))
  );
}

/**
 * One read per story: several outlets often carry the same news ("Türkiye
 * suspends visa-free travel for Montenegrins"). Headlines sharing two or more
 * distinctive stems count as one story; the earliest report is kept.
 */
export function dropDuplicateStories(entries) {
  const kept = [];
  const oldestFirst = [...entries].sort((a, b) => (a.publishedAt || '').localeCompare(b.publishedAt || ''));
  for (const e of oldestFirst) {
    const stems = storyStems(e.title);
    const dup = kept.some((k) => [...k.stems].filter((x) => stems.has(x)).length >= 2);
    if (!dup) kept.push({ e, stems });
  }
  const keep = new Set(kept.map((k) => k.e));
  return entries.filter((e) => keep.has(e));
}

/** "Headline - Publisher" -> "Headline". */
export function stripPublisherSuffix(title, publisher) {
  if (!publisher) return title;
  const suffix = ` - ${publisher}`;
  return title.endsWith(suffix) ? title.slice(0, -suffix.length).trim() : title;
}

/** The article id in a news.google.com/rss/articles/<id> link. */
export function googleNewsId(url) {
  const m = String(url).match(/^https:\/\/news\.google\.com\/(?:rss\/)?(?:articles|read)\/([A-Za-z0-9_-]+)/);
  return m ? m[1] : '';
}

/**
 * The publisher URL behind a Google News article id. Older ids carry it in
 * their base64 payload; newer ("AU_yqL") ids are looked up the way the
 * news.google.com redirect page does, with the signature that page holds.
 */
async function resolveGoogleNewsUrl(id) {
  const payload = Buffer.from(id.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('latin1');
  const direct = payload.match(/https?:\/\/[\x21-\x7e]+/);
  if (direct && !payload.includes('AU_yqL')) return direct[0];

  const page = await fetchText(`https://news.google.com/rss/articles/${id}`, 'text/html');
  const sig = page.match(/data-n-a-sg="([^"]+)"/)?.[1];
  const ts = page.match(/data-n-a-ts="([^"]+)"/)?.[1];
  if (!sig || !ts) throw new Error('no redirect signature');
  const inner = `["garturlreq",[["X","X",["X","X"],null,null,1,1,"US:en",null,1,null,null,null,null,null,0,1],"X","X",1,[1,1,1],1,1,null,0,0,null,0],"${id}",${ts},"${sig}"]`;
  const res = await fetch('https://news.google.com/_/DotsSplashUi/data/batchexecute', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded;charset=UTF-8', 'user-agent': USER_AGENT },
    body: new URLSearchParams({ 'f.req': JSON.stringify([[['Fbv4je', inner]]]) }),
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const text = await res.text();
  const m = text.match(/\\"garturlres\\",\\"(https?:[^"\\]+)/) ?? text.match(/"garturlres","(https?:[^"]+)/);
  if (!m) throw new Error('no article URL in response');
  return m[1].replace(/\\u0026/g, '&').replace(/\\\//g, '/');
}

// ---------------------------------------------------------------------------
// Article page share tags
// ---------------------------------------------------------------------------

/** og:image, og:description and sponsored labels from an article page. */
export function parseArticleMeta(html, pageUrl) {
  const end = html.search(/<\/head>/i);
  const head = end > 0 ? html.slice(0, end) : html.slice(0, 300000);
  const meta = {};
  const articleTags = [];
  for (const [tagText] of head.matchAll(/<meta\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi)) {
    const key = (attr(tagText, 'property') || attr(tagText, 'name')).toLowerCase();
    const content = attr(tagText, 'content');
    if (!key || !content) continue;
    if (key === 'article:tag') articleTags.push(content);
    if (!(key in meta)) meta[key] = content;
  }
  let image = meta['og:image'] || meta['og:image:url'] || meta['twitter:image'] || '';
  try {
    image = image ? new URL(image, pageUrl).toString() : '';
  } catch {
    image = '';
  }
  const published = meta['article:published_time'] || html.match(/"datePublished"\s*:\s*"([^"]+)"/)?.[1];
  return {
    image,
    publishedAt: published ? isoDate(published) : null,
    imageAlt: cleanText(meta['og:image:alt'] || meta['twitter:image:alt'] || ''),
    description: cleanText(meta['og:description'] || meta['twitter:description'] || meta.description || ''),
    sponsored:
      articleTags.some((t) => /sponsored|paid (post|partnership)|partner content/i.test(t)) ||
      /"sponsor"\s*:\s*"true"/.test(head) ||
      /sponsored|partner content/i.test(meta['article:section'] || ''),
  };
}

/** Use a larger size of known publisher CDN thumbnails (BBC's feed images are 144x81). */
export function preferredImage(url) {
  if (!url || !/^https:\/\//i.test(url)) return '';
  return url
    .replace(/^(https:\/\/ychef\.files\.bbci\.co\.uk\/)\d+x\d+\//i, '$1624x351/')
    // Condé Nast feeds link full-size originals (up to 9600px); ask for a 16:9 crop 1280px wide.
    .replace(/^(https:\/\/media\.cntraveler\.com\/photos\/[0-9a-f]+\/)master\/pass\//i, '$116:9/w_1280,c_limit/');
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
// Keywords: feed categories, plus places and travel themes found in the
// headline and summary.
// ---------------------------------------------------------------------------

const GENERIC_CATEGORIES = new Set(
  ['stories', 'guides', 'insider guides', 'hotlists', 'news', 'features', 'travel', 'uncategorized', 'sponsored content', 'sponsored', 'partner content', 'europe', 'asia', 'africa', 'americas',
    'trending news', 'travel news', 'where to travel next', 'where to go in winter', 'in the magazine', 'tips + news', 'inspiration',
    'destinations', 'news & advice', "readers' choice awards", 'organisations & operators', 'tourism', 'events', 'technology', 'ai']
);

/** Publisher categories renamed to this page's keyword names. */
const CATEGORY_LABELS = {
  'hotel reviews': 'Hotels',
  'places to stay': 'Hotels',
  art: 'Museums & Art',
  uk: 'United Kingdom',
  usa: 'United States',
  us: 'United States',
  'food + drink': 'Food & Drink',
  'outdoor adventure': 'Outdoors',
  'art + culture': 'Culture',
  'museums + galleries': 'Museums & Art',
  'u.s. beaches': 'Beaches & Islands',
  beaches: 'Beaches & Islands',
  'hotels we love': 'Hotels',
  'stay here next': 'Hotels',
  'air travel news': 'Air Travel',
  'loyalty + rewards': 'Points & Miles',
  'packing tips + gear': 'Packing & Gear',
  'travel tips + etiquette': 'Travel Tips',
  'wellness & spas': 'Wellness',
  'train journeys': 'Train Travel',
  hotel: 'Hotels',
  airline: 'Air Travel',
  cruise: 'Cruises',
  rail: 'Train Travel',
  spa: 'Wellness',
  'food & beverage': 'Food & Drink',
};

// Country names and common short forms only: nationality adjectives ("German
// Christmas market", "Italian restaurant") too often describe something
// elsewhere.
const COUNTRY_ALIASES = {
  'Türkiye': ['turkey', 'turkiye', 'türkiye', 'istanbul', 'cappadocia', 'anatolia'],
  'United States': ['united states', 'usa', 'u.s.'],
  'United Kingdom': ['united kingdom', 'britain', 'england', 'scotland', 'wales'],
  'South Korea': ['south korea', 'korea'],
  'Turks & Caicos Islands': ['turks and caicos'],
};

/** Nationality words count only in the headline, where they almost always mean the place ("Swedish holiday soda"). */
const DEMONYMS = {
  turkish: 'Türkiye', american: 'United States', british: 'United Kingdom', korean: 'South Korea', japanese: 'Japan', swedish: 'Sweden',
  spanish: 'Spain', italian: 'Italy', french: 'France', greek: 'Greece', peruvian: 'Peru', indian: 'India', moroccan: 'Morocco',
  egyptian: 'Egypt', mexican: 'Mexico', irish: 'Ireland', german: 'Germany', portuguese: 'Portugal', danish: 'Denmark',
  norwegian: 'Norway', finnish: 'Finland', thai: 'Thailand', vietnamese: 'Vietnam', chinese: 'China', canadian: 'Canada',
  australian: 'Australia', icelandic: 'Iceland', austrian: 'Austria', swiss: 'Switzerland', dutch: 'Netherlands', scottish: 'United Kingdom',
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
  'Dublin', 'Amsterdam', 'Brussels', 'Antwerp', 'Copenhagen', 'Stockholm', 'Oslo', 'Berlin', 'Munich', 'Vienna', 'Prague',
  'Budapest', 'Kraków', 'Dubrovnik', 'Kotor', 'Sarajevo', 'Mostar', 'Belgrade', 'Transylvania', 'Tbilisi',
  'Yerevan', 'Baku', 'Tokyo', 'Kyoto', 'Osaka', 'Seoul', 'Jeju', 'Bangkok', 'Bali', 'Singapore', 'Hong Kong',
  'Delhi', 'Mumbai', 'Kerala', 'Rajasthan', 'New York', 'Los Angeles', 'Washington', 'Utah', 'New Mexico',
  'Hawaii', 'Alaska', 'Florida', 'California', 'Colorado', 'Aspen', 'Denver', 'Taos', 'Miami', 'Dallas', 'Chicago',
  'San Francisco', 'New Orleans', 'Québec City', 'Montreal', 'Vancouver', 'Salzburg', 'Abu Dhabi', 'Tahiti', 'Manila',
  'São Paulo', 'Rio de Janeiro', 'Buenos Aires', 'Mexico City', 'Kathmandu', 'Sydney', 'Melbourne', 'Cape Town', 'Marrakesh',
  'Patagonia', 'Caribbean', 'Balkans',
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
  'Road Trips': ['road trip', 'road trips'],
  'Air Travel': ['airport', 'airports', 'airline', 'airlines', 'flight', 'flights', 'fliers', 'flyers', 'terminal', 'tsa', 'layover', 'nonstop'],
  'Winter Travel': ['winter', 'snow', 'snowshoe', 'christmas market', 'christmas markets'],
  'Trip Ideas': ['best places to travel', 'where to travel', 'where to go', 'places to go', 'places to travel'],
  'Festivals': ['festival', 'festivals', 'lantern'],
  'Cruises': ['cruise', 'cruises', 'expedition cruise'],
  'Train Travel': ['train', 'trains', 'rail', 'railway', 'sleeper train', 'eurostar'],
  'Family Travel': ['family', 'families', 'kids', 'children'],
  'Solo Travel': ['alone', 'solo'],
  'Sustainable Travel': ['sustainable', 'conservation', 'rescue', 'responsible'],
};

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

  for (const raw of categories) {
    const c = raw.split(' / ').pop().trim(); // "Inspiration / Food & Drink" -> "Food & Drink"
    if (!GENERIC_CATEGORIES.has(c.toLowerCase())) add(CATEGORY_LABELS[c.toLowerCase()] ?? c.replace(/\s\+\s/g, ' & '));
  }
  // US states and regions named after countries must not tag the country.
  const countryText = text.replace(/\bnew (mexico|jersey|south wales)\b|\b(south|latin|central|north) america\b/g, ' ');
  for (const [alias, country] of COUNTRY_NAMES) if (alias.length > 2 && containsPhrase(countryText, alias)) add(country);
  for (const [word, country] of Object.entries(DEMONYMS)) if (containsPhrase(title.toLowerCase(), word)) add(country);
  for (const alias of ['us', 'uk']) if (new RegExp(`\\b${alias}\\b`).test(`${title}`.toLowerCase()) && /\b(US|UK)\b/.test(title)) add(COUNTRY_NAMES.get(alias));
  for (const place of PLACES) if (containsPhrase(text, place)) add(place);
  for (const [theme, words] of Object.entries(THEMES)) if (words.some((w) => containsPhrase(text, w))) add(theme);

  return out.slice(0, MAX_KEYWORDS);
}

// ---------------------------------------------------------------------------
// The site's destinations
// ---------------------------------------------------------------------------

const DESTINATIONS = JSON.parse(fs.readFileSync(DESTINATIONS_FILE, 'utf8'));

/** Case-sensitive whole-word match: these are proper nouns ("Turkey", not "turkey"). */
function namesIn(text, term) {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^\\p{L}])${escaped}(?=$|[^\\p{L}])`, 'u').test(text);
}

/**
 * Which of the site's destinations a read is about: country names, cities
 * and sights anywhere in the headline, summary or categories; nationality
 * words ("Japanese") only in the headline.
 */
const OUR_NAMES = new Set(DESTINATIONS.flatMap((d) => [...d.names, ...d.places]).map((n) => n.toLowerCase()));
OUR_NAMES.add('türkiye').add('united arab emirates').add('bosnia & herzegovina').add('georgia');

/** Does the text name a country or major place that is not one of ours ("Japanese restaurants in New York")? */
function namesOtherPlace(text) {
  const lower = text.toLowerCase();
  for (const [alias, label] of COUNTRY_NAMES) {
    if (alias.length > 3 && !OUR_NAMES.has(label.toLowerCase()) && containsPhrase(lower, alias)) return true;
  }
  return PLACES.some((p) => !OUR_NAMES.has(p.toLowerCase()) && containsPhrase(lower, p));
}

export function matchDestinations({ title = '', summary = '', categories = [], slugText: slug = '' }) {
  const text = `${title}\n${summary}\n${slug}\n${categories.join('\n')}`.replace(/[’']s\b/g, '');
  const destinations = [];
  const places = [];
  let elsewhere;
  for (const d of DESTINATIONS) {
    const placeHits = d.places.filter((p) => namesIn(text, p));
    const named = placeHits.length > 0 || d.names.some((n) => namesIn(text, n));
    // A nationality word alone counts only when no other country or city is named.
    const byDemonym = !named && d.demonyms.some((n) => namesIn(title, n)) && !(elsewhere ??= namesOtherPlace(text));
    const hit = named || byDemonym;
    if (!hit) continue;
    destinations.push(d.id);
    for (const p of placeHits) if (!places.some((x) => x.toLowerCase() === p.toLowerCase())) places.push(p);
  }
  return { destinations, places };
}

// ---------------------------------------------------------------------------
// Merge
// ---------------------------------------------------------------------------

function itemId(url) {
  return createHash('sha256').update(url).digest('hex').slice(0, 16);
}

export function isSponsored(entry) {
  return Boolean(entry.sponsored) || entry.categories.some((c) => /sponsored|partner content|paid post/i.test(c));
}

export const idForUrl = (url) => itemId(canonicalUrl(url));

/** Entries in a source's excludeCategories (e.g. Condé Nast's coupon and gear "Shopping" posts). */
export function isExcluded(source, entry) {
  const excluded = (source.excludeCategories || []).map((c) => c.toLowerCase());
  return entry.categories.some((c) => excluded.includes(c.toLowerCase()));
}

export function toItems(source, entries) {
  return entries
    .filter((e) => e.title && e.url && !isSponsored(e) && !isExcluded(source, e) && !e.offTopic)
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
        ...matchDestinations(e),
        image: preferredImage(e.image) || undefined,
        imageAlt: (preferredImage(e.image) && e.imageAlt) || undefined,
        keywords: extractKeywords(e),
        // Aggregated sources (Google News) credit the article's own publisher.
        publisher: (isGoogleNews(source) && e.publisher) || undefined,
        publisherUrl: (isGoogleNews(source) && e.publisherUrl) || undefined,
        via: e.via || undefined,
      };
    })
    .filter((i) => i.url && i.destinations.length > 0 && !googleNewsId(i.url));
}

const sameContent = (a, b) =>
  a.title === b.title &&
  a.summary === b.summary &&
  a.author === b.author &&
  a.publishedAt === b.publishedAt &&
  a.image === b.image &&
  a.imageAlt === b.imageAlt &&
  a.publisher === b.publisher &&
  JSON.stringify(a.destinations) === JSON.stringify(b.destinations) &&
  JSON.stringify(a.places) === JSON.stringify(b.places) &&
  JSON.stringify(a.keywords) === JSON.stringify(b.keywords);

/**
 * Merge fresh items for the sources that answered into the stored list.
 * blockedIds: stored reads found to be sponsored, which are removed.
 * slugSources: section-listing sources, whose article addresses also name places.
 */
export function mergeNews(stored, freshBySource, now, blockedIds = new Set(), maxAgeDaysBySource = {}, slugSources = new Set()) {
  const byId = new Map(
    (stored.items || [])
      .filter((i) => !blockedIds.has(i.id))
      .map((i) => ({ ...i, ...matchDestinations(slugSources.has(i.sourceId) ? { ...i, slugText: slugText(i.url) } : i) }))
      .filter((i) => i.destinations.length > 0)
      .map((i) => [i.id, i])
  );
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

  const cutoff = (sourceId) => Date.parse(now) - (maxAgeDaysBySource[sourceId] ?? MAX_AGE_DAYS) * 86400000;
  const perSource = new Map();
  const items = [...byId.values()]
    .filter((i) => Date.parse(i.publishedAt || i.loadedAt) >= cutoff(i.sourceId))
    .sort((a, b) => (b.publishedAt || b.loadedAt).localeCompare(a.publishedAt || a.loadedAt))
    .filter((i) => {
      const n = (perSource.get(i.sourceId) || 0) + 1;
      perSource.set(i.sourceId, n);
      return n <= MAX_PER_SOURCE;
    })
    .map(({ id, sourceId, title, url, summary, author, publisher, publisherUrl, via, publishedAt, image, imageAlt, loadedAt, updatedAt, keywords, destinations, places }) =>
      JSON.parse(JSON.stringify({ id, sourceId, title, url, summary, author, publisher, publisherUrl, via, publishedAt, image, imageAlt, loadedAt, updatedAt, keywords, destinations, places }))
    );

  const removed = (stored.items || []).filter((i) => !items.some((x) => x.id === i.id)).length;
  const changed = added > 0 || updated > 0 || removed > 0;
  return { news: { updatedAt: changed ? now : stored.updatedAt || now, items }, added, updated, removed, changed };
}

// ---------------------------------------------------------------------------
// Run
// ---------------------------------------------------------------------------

const fixturesDir = () => process.env.NEWS_FIXTURES_DIR;

async function fetchText(url, accept) {
  const res = await fetch(url, {
    headers: { 'user-agent': USER_AGENT, accept },
    redirect: 'follow',
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

const isSection = (source) => source.format === 'section-listing';
const isListing = (source) => source.format === 'promo-listing' || isSection(source);

function parseSource(source, text) {
  if (isSection(source)) return parseSectionListing(text, { baseUrl: source.feed, articlePath: source.articlePath });
  if (isListing(source)) return parsePromoListing(text, { baseUrl: source.feed, timeZone: source.timeZone });
  return parseFeed(text);
}

async function loadSource(source) {
  if (fixturesDir()) return fs.readFileSync(path.join(fixturesDir(), `${source.id}.${isListing(source) ? 'html' : 'xml'}`), 'utf8');
  if (source.feeds) {
    // Several search feeds (e.g. US and UK editions): their items, one after another.
    const docs = await Promise.all(source.feeds.map((f) => fetchText(f, 'application/rss+xml, application/xml;q=0.9, */*;q=0.5')));
    return docs.join('\n');
  }
  return fetchText(
    source.feed,
    isListing(source) ? 'text/html,application/xhtml+xml' : 'application/rss+xml, application/atom+xml, application/xml;q=0.9, */*;q=0.5'
  );
}

let fixturePages;
async function loadArticleMeta(url) {
  if (fixturesDir()) {
    fixturePages ??= JSON.parse(fs.readFileSync(path.join(fixturesDir(), 'pages.json'), 'utf8'));
    const page = fixturePages[url];
    if (!page) throw new Error('no fixture');
    return page;
  }
  return parseArticleMeta(await fetchText(url, 'text/html,application/xhtml+xml'), url);
}

/**
 * Point Google News entries at the publisher's own article. Entries already
 * stored reuse the URL found on an earlier run (by their Google id, kept as
 * "via"); the rest are looked up within the page budget, and dropped when the
 * lookup fails (the next run tries again). Mutates and returns the entries.
 */
async function resolveGoogleNewsEntries(entries, stored, budget = { left: MAX_GOOGLE_RESOLVES }) {
  const byVia = new Map((stored.items || []).filter((i) => i.via).map((i) => [i.via, i.url]));
  const out = [];
  let failed = 0;
  for (const e of entries) {
    const id = googleNewsId(e.url);
    if (!id) continue;
    e.title = stripPublisherSuffix(e.title, e.publisher);
    e.summary = ''; // Google's description only repeats the headline; the article's own summary is read below.
    e.via = id;
    if (byVia.has(id)) {
      e.url = byVia.get(id);
      out.push(e);
      continue;
    }
    if (budget.left <= 0) continue;
    budget.left--;
    try {
      e.url = fixturesDir() ? (await loadArticleMeta(e.url)).url : await resolveGoogleNewsUrl(id);
      if (!e.url || googleNewsId(e.url)) throw new Error('unresolved');
      out.push(e);
    } catch {
      failed++;
    }
  }
  // The same story found by two searches resolves to one article.
  const seen = new Set();
  const unique = out.filter((e) => !seen.has(idForUrl(e.url)) && seen.add(idForUrl(e.url)));
  return { entries: unique, failed };
}

/**
 * Fill in missing images and summaries from stored reads or the article
 * pages, and flag pages labelled as sponsored. Mutates the entries.
 */
async function completeEntries(entries, storedById, budget) {
  const todo = [];
  for (const e of entries) {
    const prev = storedById.get(idForUrl(e.url));
    if (prev) {
      if (prev.image) {
        // Keep the image chosen on the first run so a read does not flip between
        // the listing thumbnail and the share image every day.
        e.image = prev.image;
        e.imageAlt = prev.imageAlt;
      }
      if (!e.summary && prev.summary) e.summary = prev.summary;
      if (e.slugText && prev.publishedAt) e.publishedAt = prev.publishedAt;
      if (prev.image) continue; // already complete (or checked) on an earlier run
    }
    if (!e.image || !e.summary || !e.publishedAt) todo.push(e);
  }
  const queue = todo.slice(0, Math.max(0, budget.left));
  const budgetUsed = queue.length;
  budget.left -= budgetUsed;
  let failed = 0;
  const worker = async () => {
    for (let e = queue.shift(); e; e = queue.shift()) {
      try {
        const page = await loadArticleMeta(e.url);
        if (page.sponsored) e.sponsored = true;
        if (page.image) {
          // The article's own share image is the publisher's chosen cover.
          e.image = page.image;
          e.imageAlt = page.imageAlt || e.imageAlt || '';
        }
        if (!e.summary && page.description) e.summary = page.description;
        if (e.slugText && page.publishedAt) e.publishedAt = page.publishedAt;
        // Search feeds: a headline like "Turkey Travel Trouble" may be about Thanksgiving.
        if (e.via && OFF_TOPIC.test(page.description || '')) e.offTopic = true;
      } catch {
        failed++;
      }
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  return { checked: budgetUsed - failed, failed, skipped: todo.length - budgetUsed };
}

async function main() {
  const sources = JSON.parse(fs.readFileSync(SOURCES_FILE, 'utf8'));
  const stored = fs.existsSync(NEWS_FILE) ? JSON.parse(fs.readFileSync(NEWS_FILE, 'utf8')) : { items: [] };
  const storedById = new Map((stored.items || []).map((i) => [i.id, i]));
  const now = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
  const budget = { left: MAX_PAGE_FETCHES };

  const fresh = {};
  const blocked = new Set();
  const failures = [];
  for (const source of sources) {
    try {
      const text = await loadSource(source);
      const entries = parseSource(source, text);
      if (entries.length === 0) throw new Error('no entries found');
      // Only the newest MAX_PER_SOURCE: an older one would be added and trimmed again on every run.
      // Only reads about our destinations (judged on what the feed gives, so no
      // article page is fetched for an unrelated read), newest MAX_PER_SOURCE:
      // an older one would be added and trimmed again on every run.
      const maxAgeCutoff = source.maxAgeDays ? Date.parse(now) - source.maxAgeDays * 86400000 : -Infinity;
      let listed = entries
        .filter((e) => e.title && e.url && !isSponsored(e) && !isExcluded(source, e))
        .filter((e) => !source.excludePublishers?.some((p) => (e.publisherUrl || '').includes(p)))
        .filter((e) => !isTourCompanyPromo(e))
        // A search limited to one travel publisher needs no check that the story is about travel.
        .filter((e) => !isGoogleNews(source) || source.headlinesOnly || isTravelStory(stripPublisherSuffix(e.title, e.publisher)))
        .filter((e) => !isGoogleNews(source) || !isOldStory(e.title))
        .filter((e) => !source.maxAgeDays || Date.parse(e.publishedAt || '') >= maxAgeCutoff)
        .filter((e) => {
          const { destinations } = matchDestinations(e);
          return source.destinations ? destinations.some((d) => source.destinations.includes(d)) : destinations.length > 0;
        })
        .sort((a, b) => (b.publishedAt || '').localeCompare(a.publishedAt || ''));
      if (isGoogleNews(source)) {
        listed = dropDuplicateStories(
          listed.map((e) => ({ ...e, title: stripPublisherSuffix(e.title, e.publisher) }))
        );
      }
      listed = listed.slice(0, MAX_PER_SOURCE);
      if (isGoogleNews(source)) {
        const resolved = await resolveGoogleNewsEntries(listed, stored);
        listed = resolved.entries;
        if (resolved.failed) console.log(`${source.name}: ${resolved.failed} Google News links could not be resolved; the next run tries again.`);
      }
      for (const e of entries) if (isSponsored(e) || isExcluded(source, e)) blocked.add(idForUrl(e.url));
      // headlinesOnly: the publisher's site turns automated readers away, so its article pages are not requested.
      const pages = await completeEntries(listed, storedById, source.headlinesOnly ? { left: 0 } : budget);
      // The article page's full summary can name a tour company the listing did not.
      for (const e of listed) if (e.sponsored || isTourCompanyPromo(e)) blocked.add(idForUrl(e.url));
      fresh[source.id] = toItems(source, listed.filter((e) => !blocked.has(idForUrl(e.url))));
      const withImage = fresh[source.id].filter((i) => i.image).length;
      console.log(
        `${source.name}: ${entries.length} entries, ${fresh[source.id].length} about our destinations, ${withImage} with images` +
          (pages.checked || pages.failed ? ` (${pages.checked} article pages read, ${pages.failed} failed)` : '') +
          (pages.skipped && !source.headlinesOnly ? `, ${pages.skipped} left for the next run` : '')
      );
    } catch (err) {
      failures.push(source.name);
      console.log(`::warning::${source.name} (${source.feed}) failed: ${err.message}. Its stored reads are kept.`);
    }
  }
  if (failures.length === sources.length) {
    console.error('::error::Every news source failed; news.json left unchanged.');
    process.exit(1);
  }

  // The rules above also apply to reads already stored, so a rule added later cleans up the page.
  for (const source of sources) {
    const own = (stored.items || []).filter((i) => i.sourceId === source.id);
    const search = isGoogleNews(source) && !source.headlinesOnly;
    for (const i of own) {
      const drop =
        source.excludePublishers?.some((p) => (i.publisherUrl || '').includes(p)) ||
        isTourCompanyPromo(i) ||
        (search && (!isTravelStory(i.title) || isOldStory(i.title)));
      if (drop) blocked.add(i.id);
    }
    if (search) {
      const all = new Map([...own, ...(fresh[source.id] || [])].filter((i) => !blocked.has(i.id)).map((i) => [i.id, i]));
      const kept = new Set(dropDuplicateStories([...all.values()]).map((i) => i.id));
      for (const id of all.keys()) if (!kept.has(id)) blocked.add(id);
      if (fresh[source.id]) fresh[source.id] = fresh[source.id].filter((i) => !blocked.has(i.id));
    }
  }

  const maxAgeDays = Object.fromEntries(sources.filter((s) => s.maxAgeDays).map((s) => [s.id, s.maxAgeDays]));
  const { news, added, updated, removed, changed } = mergeNews(stored, fresh, now, blocked, maxAgeDays, new Set(sources.filter(isSection).map((s) => s.id)));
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
