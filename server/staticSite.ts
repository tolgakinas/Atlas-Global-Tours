/**
 * Build-time rendering for the static Hostinger deployment (no Express).
 *
 * - One HTML file per known route (/tours → tours.html, /tours/x → tours/x.html,
 *   / → index.html), each with that route's <head> tags and JSON-LD, plus a
 *   plain-HTML version of the page inside #root for crawlers and agents that
 *   do not run JavaScript (tour pages carry the full overview, itinerary,
 *   inclusions, departures and photos). React's createRoot replaces
 *   it on load, so visitors see the app as before.
 * - 404.html for everything else; .htaccess serves it with a real 404 status.
 * - Apache/LiteSpeed 301 rules mirroring resolveRedirect() in server/seo.ts.
 *
 * Used only by vite.config.ts. The Express server renders the same meta on
 * request (server/seo.ts), so both deployments answer alike.
 */
import { ADVISOR_PAGE_COPY } from '../src/data/advisorPageContent.ts';
import { PDF_PAGE_COPY } from '../src/data/pdfPageContent.ts';
import { BOOKING_FAQS, BOOKING_FAQ_HEADING, BOOKING_RESOURCES_COPY, RESOURCE_CARDS, RESOURCE_SECTIONS } from '../src/data/bookingResources.ts';
import { articlePdfPath, byPdfUpdate } from '../src/utils/articlePdf.ts';
import { HERO_POSTER_URL, HERO_SIZES, heroSrcSet } from '../src/data/heroMedia.ts';
import type { Tour } from '../src/data/toursData.ts';
import { filterUpcomingDepartures, tourMatchesCountry } from '../src/data/toursData.ts';
import { tourGalleryAlt, tourHeroAlt } from '../src/utils/imageAlt.ts';
import { articleDestinationIds, destinationArticles, destinationFaqs, destinationGuide } from '../src/data/destinationGuides.ts';
import { DESTINATIONS_HUB_COPY, groupByRegion, tourCountLabel } from '../src/data/destinationsHubCopy.ts';
import { TOURS_HUB_COPY } from '../src/data/toursHubCopy.ts';
import { DESTINATIONS_HUB_FAQS, HUB_FAQ_HEADING, TOURS_HUB_FAQS, type HubFaq } from '../src/data/hubFaqs.ts';
import { tourQuestions } from '../src/data/tourQuestions.ts';
import { destinationTravelAdvice, tourTravelAdvice, type TourTravelAdvice } from '../src/data/tourTravelAdvice.ts';
import { LANDING_COMPARE_COLUMNS, LANDING_PAGES, findLandingPage, landingCompareRows, landingPagesForDestination, landingPagesForTour, landingTours, type LandingPage } from '../src/data/landingPages.ts';
import {
  DESTINATION_COMPARE_COLUMNS,
  HUB_COMPARE_COLUMNS,
  destinationCompareRows,
  hubCompareRows,
  publishedPicks,
  type TourCompareRow,
} from '../src/data/tourComparison.ts';
import { formatDay, pageUpdatedDay, tourUpdatedDay } from '../src/seo/pageDates.ts';
import type { DestinationCountry } from '../src/data/toursData.ts';
import type { Post } from '../src/data/postsData.ts';
import { sanitizeJournalHtml } from '../src/utils/journalPosts.ts';
import {
  HOME_FAQS,
  ROUTE_ALIASES,
  STATIC_ROUTES,
  destinationCountriesWithTours,
  notFoundMeta,
  resolveRouteMeta,
  type RouteMeta,
} from '../src/seo/routeMeta.ts';
import { policyBodyHtml } from './policyPages.tsx';
import { CONTACT_EMAIL, CONTACT_PHONE, POSTAL_ADDRESS, SITE_NAME, SOCIAL_PROFILES } from '../src/seo/siteConfig.ts';
import {
  ABOUT_CULTURE,
  ABOUT_HERO,
  ABOUT_PILLARS,
  ABOUT_RESPONSIBLE,
  ABOUT_STORY,
  ABOUT_TESTIMONIALS,
  type RichText,
} from '../src/data/aboutContent.ts';
import {
  EXTERNAL_REVIEWS,
  HOME_REVIEWS,
  REVIEW_SOURCE_NAMES,
  externalReviewsForCountry,
  externalReviewsForTour,
  reviewMonth,
  type ExternalReview,
} from '../src/data/externalReviews.ts';
import {
  BOOKINGS_EMAIL,
  CONTACT_COPY,
  OFFICE_MAP_URL,
  PHONE_DISPLAY,
  PHONE_HREF,
  WHATSAPP_HREF,
} from '../src/data/contactContent.ts';
import { NEWS_ITEMS, NEWS_SOURCES, NEWS_UPDATED_AT, newsCredit, newsDate, newsKeywordCounts } from '../src/data/news.ts';
import { newsLinks } from '../src/data/newsLinks.ts';
import { SALE, SALE_NAME, SALE_TERMS, getTourDeal, mixedDeals, saleSummary, toursOnSale } from '../src/utils/tourDeals.ts';
import { journalPostsForTour } from '../src/utils/tourJournal.ts';
import { tourAtAGlance } from '../src/seo/tourAtAGlance.ts';
import {
  SULTANAHMET_COLUMNS,
  SULTANAHMET_HEADING,
  SULTANAHMET_INTRO,
  SULTANAHMET_TOURS,
  isSultanahmetTour,
} from '../src/data/sultanahmetTours.ts';
import { DAY_TOUR_GUIDES, DAY_TOUR_GUIDE_SECTIONS, guideSegments } from '../src/data/dayTourGuides.ts';
import { injectRouteMeta } from './seo.ts';
import { LEGACY_PATH_REDIRECTS, LEGACY_POST_SLUGS, LEGACY_PREFIX_REDIRECTS, TOUR_SLUG_RENAMES } from './legacyUrls.ts';
import { formatCentsWithCode } from '../src/utils/currencyFormat.ts';
import { addImageDimensions, localImageSize } from './imageSize.ts';

export interface StaticSiteInput {
  tours: Tour[];
  posts: Post[];
}

/** Matches the homepage hero <h1> (heroHeadline in src/context/ToursContext.tsx). */
const HOME_HEADING = 'Small group immersive tours run by locals.';

const MAIN_NAV: Array<[string, string]> = [
  ['/tours', 'Multi-day tours'],
  ['/day-tours', 'Day tours'],
  ['/destinations', 'Destinations'],
  ['/deals', 'Deals'],
  ['/blog', 'Journal'],
  ['/pdf', 'PDF'],
  ['/about', 'About us'],
  ['/contact', 'Contact'],
];

const BOOKING_RESOURCES_LINK: [string, string] = ['/booking-resources', 'Booking Resources'];

/** Pages linked under Journeys in the app's footer (src/components/Footer.tsx). */
const JOURNEYS_NAV: Array<[string, string]> = [
  ['/solo-travel-tours-for-women', 'Solo Tours for Women'],
  BOOKING_RESOURCES_LINK,
];

const LEGAL_NAV: Array<[string, string]> = [
  ['/about', 'About us'],
  ['/contact', 'Contact'],
  ['/terms', 'Terms & Conditions'],
  ['/privacy', 'Privacy Policy'],
  ['/modern-slavery-act', 'Modern Slavery Act'],
  ['/sustainable-tourism', 'Sustainable Tourism'],
  ['/responsible-travel', 'Responsible Travel'],
  ['/sitemap', 'Sitemap'],
];

/** Images in the no-JS page keep a reserved 16:9 box, so loading them never shifts the layout. */
const SHELL_IMG_STYLE = 'display:block;width:100%;max-width:100%;height:auto;aspect-ratio:16/9;object-fit:cover';

function esc(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function plain(raw: string | undefined | null, max = 300): string {
  let text = (raw || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&[a-z0-9#]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (text.length > max) text = `${text.slice(0, max - 1).replace(/\s+\S*$/, '')}…`;
  return text;
}

function published(input: StaticSiteInput): Tour[] {
  return input.tours.filter((t) => t.is_published !== false);
}

function tourFacts(tour: Tour): string {
  const facts: string[] = [];
  if (tour.tour_type === 'day') {
    if (tour.duration_hours) facts.push(`${tour.duration_hours} hours`);
  } else if (tour.days) {
    facts.push(`${tour.days} days`);
  }
  if (tour.countries?.length) facts.push(tour.countries.join(', '));
  if (tour.price_cents) {
    facts.push(`from ${formatCentsWithCode(tour.price_cents, tour.currency)}`);
    const deal = getTourDeal(tour);
    if (deal) {
      facts.push(`${deal.percentOff}% off, was ${formatCentsWithCode(deal.originalCents, tour.currency)}`);
    }
  }
  return facts.join(' · ');
}

function tourList(tours: Tour[], opts: { groupSize?: boolean } = {}): string {
  if (!tours.length) return '';
  const items = tours
    .map((t) => {
      const facts = [tourFacts(t), opts.groupSize ? `max ${t.max_pax || 10} guests` : ''].filter(Boolean).join(' · ');
      return `<li><a href="/tours/${esc(t.slug)}">${esc(t.title)}</a>${facts ? ` — ${esc(facts)}` : ''}</li>`;
    })
    .join('');
  return `<ul>${items}</ul>`;
}

function navList(links: Array<[string, string]>, label: string): string {
  const items = links.map(([href, text]) => `<a href="${href}">${esc(text)}</a>`).join(' · ');
  return `<nav aria-label="${esc(label)}">${items}</nav>`;
}

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------

/** Every path that renders a real page (status 200), canonical spelling. */
export function staticRoutePaths(input: StaticSiteInput): string[] {
  const tours = published(input);
  return [
    ...Object.keys(STATIC_ROUTES),
    ...tours.flatMap((t) => [`/tours/${t.slug}`, `/tours/${t.slug}/book`]),
    ...input.posts.map((p) => `/blog/${p.slug}`),
    ...destinationCountriesWithTours(tours).map((c) => `/destinations/${c.id}`),
    ...LANDING_PAGES.map((p) => `/${p.slug}`),
  ];
}

/** Where a route's HTML is written inside dist/. */
export function routeFileName(path: string): string {
  return path === '/' ? 'index.html' : `${path.slice(1)}.html`;
}

/** Heading + body of the no-JavaScript version of a route. */
function newestFirst(posts: Post[]): Post[] {
  return [...posts].sort((a, b) => (b.published_at || '').localeCompare(a.published_at || ''));
}

function displayDate(iso: string | undefined): string {
  if (!iso || Number.isNaN(Date.parse(iso))) return '';
  return new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
}

/**
 * The full article for crawlers and agents that do not run JavaScript: dates,
 * summary, cover and body. HTML bodies go through sanitizeJournalHtml; plain-text
 * bodies are escaped paragraph by paragraph.
 */
function articleBody(post: Post, tours: Tour[]): string {
  const published = displayDate(post.published_at);
  const updated = displayDate(post.updated_at);
  const dates = published
    ? `<p><time datetime="${esc(post.published_at)}">Published ${esc(published)}</time>` +
      (updated && updated !== published
        ? ` · <time datetime="${esc(post.updated_at || '')}">Updated ${esc(updated)}</time>`
        : '') +
      '</p>'
    : '';
  const summary = `<p><strong>${esc(plain(post.metaDescription || post.excerpt, 600))}</strong></p>`;
  // The cover's real size where the file is ours (Journal covers are 1600x900 or 1280x720).
  const coverSize = localImageSize(post.cover_image) ?? { width: 1600, height: 900 };
  const cover = post.cover_image
    ? `<p><img src="${esc(post.cover_image)}" alt="${esc(post.title)}" width="${coverSize.width}" height="${coverSize.height}" fetchpriority="high" decoding="async" style="max-width:100%;height:auto"></p>`
    : '';
  const body = (post.body || '').trim();
  const isHtml = post.contentFormat === 'html' || /^<(p|h[1-6]|ul|ol|div|figure|blockquote)\b/i.test(body);
  const bodyHtml = isHtml
    ? addImageDimensions(sanitizeJournalHtml(body))
    : body
        .split(/\n{2,}/)
        .map((para) => para.trim())
        .filter(Boolean)
        .map((para) => `<p>${esc(para)}</p>`)
        .join('');
  const destinations = destinationCountriesWithTours(tours);
  const ids = articleDestinationIds(post.tags, destinations);
  const destinationLinks = destinations
    .filter((c) => ids.includes(c.id))
    .map((c) => `<p><a href="/destinations/${esc(c.id)}">${esc(c.name)} tours &amp; travel guide</a></p>`)
    .join('');
  return dates + summary + cover + bodyHtml + destinationLinks +
    `<p><a href="${esc(articlePdfPath(post.slug))}">Download this article as a PDF</a></p>` +
    '<p><a href="/blog">More from the Travel Journal</a></p>';
}

// ---------------------------------------------------------------------------
// Tour detail page (no-JS body): the same sections the React page shows
// ---------------------------------------------------------------------------

const MAX_DEPARTURES = 8;
const MAX_GALLERY = 8;

function paragraphs(raw: string | undefined | null): string {
  return (raw || '')
    .split(/\n\s*\n/)
    .map((para) => plain(para, 5000))
    .filter(Boolean)
    .map((para) => `<p>${esc(para)}</p>`)
    .join('');
}

function money(cents: number, currency: string | undefined): string {
  return formatCentsWithCode(cents, currency);
}

function longDate(iso: string): string {
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
}

function tourKeyFacts(tour: Tour): string {
  const isDay = tour.tour_type === 'day';
  const rows: Array<[string, string]> = [];
  if (isDay) {
    if (tour.duration_hours) rows.push(['Duration', `${tour.duration_hours} hours`]);
  } else if (tour.days) {
    rows.push(['Duration', tour.nights ? `${tour.days} days, ${tour.nights} nights` : `${tour.days} days`]);
  }
  if (tour.countries?.length) rows.push([tour.countries.length > 1 ? 'Countries' : 'Country', tour.countries.join(', ')]);
  if (tour.price_cents) {
    const deal = getTourDeal(tour);
    rows.push([
      'Price',
      deal
        ? `From ${money(tour.price_cents, tour.currency)} per person, ${deal.percentOff}% off ${SALE_TERMS} (full price ${money(deal.originalCents, tour.currency)})`
        : `From ${money(tour.price_cents, tour.currency)} per person`,
    ]);
  }
  if (tour.max_pax) rows.push(['Group size', tour.min_pax ? `${tour.min_pax} to ${tour.max_pax} travelers` : `Up to ${tour.max_pax} travelers`]);
  if (tour.difficulty) rows.push(['Difficulty', tour.difficulty]);
  if (tour.activity_level) rows.push(['Activity level', tour.activity_level]);
  if (tour.travel_style) rows.push(['Travel style', tour.travel_style]);
  if (tour.themes?.length) rows.push(['Themes', tour.themes.join(', ')]);
  const meals = [
    tour.meals_breakfasts ? `${tour.meals_breakfasts} breakfasts` : '',
    tour.meals_lunches ? `${tour.meals_lunches} ${tour.meals_lunches === 1 ? 'lunch' : 'lunches'}` : '',
    tour.meals_dinners ? `${tour.meals_dinners} ${tour.meals_dinners === 1 ? 'dinner' : 'dinners'}` : '',
  ].filter(Boolean);
  if (meals.length) rows.push(['Meals included', meals.join(', ')]);
  if (tour.best_time) rows.push(['Best time to go', plain(tour.best_time, 200)]);
  if (tour.meeting_point) rows.push(['Meeting point', plain(tour.meeting_point, 200)]);
  if (isDay && tour.departure_days) {
    rows.push(['Runs', tour.departure_time ? `${tour.departure_days}, ${tour.departure_time}` : tour.departure_days]);
  }
  if (!rows.length) return '';
  return `<dl>${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`;
}

function travelAdviceSection(advice: TourTravelAdvice | undefined): string {
  if (!advice) return '';
  return (
    `<section><h2>${esc(advice.title)}</h2>` +
    advice.paragraphs.map((p) => `<p>${esc(p)}</p>`).join('') +
    `<ul>${advice.links.map((l) => `<li><a href="${esc(l.href)}">${esc(l.label)}</a></li>`).join('')}</ul></section>`
  );
}

function itinerarySection(tour: Tour): string {
  const days = [...(tour.daysList || [])].sort((a, b) => a.day_number - b.day_number);
  if (!days.length) return '';
  const isDay = tour.tour_type === 'day';
  const items = days
    .map((d) => {
      const label = isDay ? `Stop ${d.day_number}` : `Day ${d.day_number}`;
      const title = plain(d.title, 200);
      return `<h3>${esc(title ? `${label}: ${title}` : label)}</h3>${paragraphs(d.body)}`;
    })
    .join('');
  return `<section><h2>${isDay ? 'What you will see' : 'Day-by-day itinerary'}</h2>${items}</section>`;
}

function listSection(heading: string, items: string[] | undefined): string {
  const clean = (items || []).map((i) => plain(i, 300)).filter(Boolean);
  if (!clean.length) return '';
  return `<h3>${esc(heading)}</h3><ul>${clean.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>`;
}

function departuresSection(tour: Tour): string {
  if (tour.tour_type === 'day') return '';
  const upcoming = filterUpcomingDepartures(tour.departuresList)
    .filter((d) => d.status !== 'cancelled')
    .sort((a, b) => a.start_date.localeCompare(b.start_date))
    .slice(0, MAX_DEPARTURES);
  if (!upcoming.length) return '';
  const rows = upcoming
    .map((d) => {
      const left = Math.max(0, (d.capacity || 0) - (d.seats_booked || 0));
      const status = d.status === 'guaranteed' ? 'Guaranteed' : left > 0 ? `${left} places left` : 'Full';
      const price = d.price_cents || tour.price_cents;
      return (
        `<tr><td>${esc(longDate(d.start_date))}</td><td>${esc(longDate(d.end_date))}</td>` +
        `<td>${price ? esc(money(price, tour.currency)) : ''}</td><td>${esc(status)}</td></tr>`
      );
    })
    .join('');
  return (
    '<section><h2>Upcoming departures</h2><table><thead><tr><th>Starts</th><th>Ends</th><th>Price per person</th><th>Availability</th></tr></thead>' +
    `<tbody>${rows}</tbody></table>` +
    `<p><a href="/tours/${esc(tour.slug)}/book">See all dates and book</a></p></section>`
  );
}

function heroImage(tour: Tour): string {
  if (!tour.hero_image) return '';
  // A fixed box (16:9, cropped) so the photo arriving does not push the text down (layout shift).
  return `<img src="${esc(tour.hero_image)}" alt="${esc(tourHeroAlt(tour))}" width="1600" height="900" style="${SHELL_IMG_STYLE}" fetchpriority="high" decoding="async" referrerpolicy="no-referrer" />`;
}

function gallerySection(tour: Tour): string {
  const gallery = (tour.gallery || []).slice(0, MAX_GALLERY);
  if (!gallery.length) return '';
  const figures = gallery
    .map((url, i) => {
      const alt = tourGalleryAlt(tour, url, i);
      return `<figure><img src="${esc(url)}" alt="${esc(alt)}" width="1600" height="900" style="${SHELL_IMG_STYLE}" loading="lazy" decoding="async" referrerpolicy="no-referrer" /></figure>`;
    })
    .join('');
  return `<section><h2>Tour gallery</h2>${figures}</section>`;
}

function relatedTours(tour: Tour, tours: Tour[]): Tour[] {
  const others = tours.filter((t) => t.slug !== tour.slug);
  const samePlace = others.filter((t) => (tour.region && t.region === tour.region) || (tour.place && t.place === tour.place));
  if (samePlace.length >= 3) return samePlace.slice(0, 3);
  const sameType = others.filter((t) => !samePlace.includes(t) && t.tour_type === tour.tour_type);
  return [...samePlace, ...sameType].slice(0, 3);
}

function journalSection(tour: Tour, posts: Post[]): string {
  const links = journalPostsForTour(tour, posts);
  if (!links.length) return '';
  const items = links
    .map((l) => `<li><a href="/blog/${esc(l.slug)}">${esc(l.title)}</a>${l.excerpt ? ` — ${esc(plain(l.excerpt, 200))}` : ''}</li>`)
    .join('');
  return `<section><h2>Read before you go</h2><ul>${items}</ul></section>`;
}

function dayTourGuideSection(tour: Tour): string {
  const guide = DAY_TOUR_GUIDES[tour.slug];
  if (!guide) return '';
  const html = (text: string) =>
    guideSegments(text)
      .map((seg) => (seg.href ? `<a href="${esc(seg.href)}">${esc(seg.text)}</a>` : esc(seg.text)))
      .join('');
  return (
    '<section><h2>Good to know before you go</h2>' +
    DAY_TOUR_GUIDE_SECTIONS.map(({ key, heading }) => `<h3>${esc(heading)}</h3><p>${html(guide[key])}</p>`).join('') +
    '</section>'
  );
}

/** Reviews from other sites: the prerendered form of src/components/ExternalReviews.tsx. */
function externalReviewList(reviews: ExternalReview[]): string {
  return reviews
    .map((r) => {
      const source = REVIEW_SOURCE_NAMES[r.source];
      const when = r.traveled ? `traveled ${r.traveled}` : `reviewed ${reviewMonth(r.date)}`;
      return (
        `<figure><blockquote>${r.title ? `<p><strong>${esc(r.title)}</strong></p>` : ''}${paragraphs(r.text)}</blockquote>` +
        `<figcaption>${esc(r.author)}, ${esc(when)}, ${r.rating} out of 5, ` +
        `<a href="${esc(r.url)}" rel="noopener nofollow">review on ${esc(source)}</a>` +
        `${r.translatedFrom ? ` (translated from ${esc(r.translatedFrom)})` : ''}</figcaption></figure>`
      );
    })
    .join('');
}

function externalReviewSection(reviews: ExternalReview[]): string {
  return reviews.length ? `<section><h2>Traveler reviews</h2>${externalReviewList(reviews)}</section>` : '';
}

/** /booking-resources: the same cards, sections and questions as src/pages/BookingResourcesPage.tsx. */
function bookingResourcesBody(): string {
  const link = (l: { label: string; href: string }) => `<li><a href="${esc(l.href)}">${esc(l.label)}</a></li>`;
  const { intro, hero, help } = BOOKING_RESOURCES_COPY;
  const sections = RESOURCE_SECTIONS.map(
    (s) =>
      `<section id="${s.id}"><h2>${esc(s.heading)}</h2>${s.paragraphs.map((p) => `<p>${esc(p)}</p>`).join('')}` +
      (s.table
        ? `<table><thead><tr>${s.table.head.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>` +
          s.table.rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('') +
          '</tbody></table>'
        : '') +
      `<ul>${s.links.map(link).join('')}</ul></section>`
  ).join('');
  return (
    `<p>${esc(intro)}</p><img src="${hero.image}" alt="${esc(hero.alt)}" width="1600" height="500" fetchpriority="high">` +
    `<ul>${RESOURCE_CARDS.map((c) => `<li><a href="${esc(c.href)}">${esc(c.title)}</a>: ${esc(c.text)}</li>`).join('')}</ul>` +
    sections +
    `<section id="faqs"><h2>${esc(BOOKING_FAQ_HEADING)}</h2><dl>` +
    BOOKING_FAQS.map((f) => `<dt><strong>${esc(f.question)}</strong></dt><dd>${esc(f.answer)}</dd>`).join('') +
    `</dl></section><h2>${esc(help.heading)}</h2><p>${esc(help.text)} <a href="/contact">Contact us</a></p>`
  );
}

function faqSection(faqs: HubFaq[]): string {
  if (!faqs.length) return '';
  return (
    `<section><h2>${esc(HUB_FAQ_HEADING)}</h2><dl>` +
    faqs.map((f) => `<dt><strong>${esc(f.question)}</strong></dt><dd>${esc(f.answer)}</dd>`).join('') +
    '</dl></section>'
  );
}

function sultanahmetSection(tour: Tour): string {
  if (!isSultanahmetTour(tour.slug)) return '';
  const head = SULTANAHMET_COLUMNS.map((c) => `<th scope="col">${esc(c.label)}</th>`).join('');
  const rows = SULTANAHMET_TOURS.map((row) => {
    const current = row.slug === tour.slug;
    const name = current
      ? `${esc(row.name)} (this tour)`
      : `<a href="/tours/${esc(row.slug)}">${esc(row.name)}</a>`;
    const cells = SULTANAHMET_COLUMNS.filter((c) => c.key !== 'name')
      .map((c) => `<td>${esc(row[c.key])}</td>`)
      .join('');
    return `<tr${current ? ' aria-current="page"' : ''}><th scope="row">${name}</th>${cells}</tr>`;
  }).join('');
  return (
    `<section><h2>${esc(SULTANAHMET_HEADING)}</h2><p>${esc(SULTANAHMET_INTRO)}</p>` +
    `<table><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></section>`
  );
}

function tourDetailBody(tour: Tour, tours: Tour[], posts: Post[]): string {
  const isDay = tour.tour_type === 'day';
  const destinations = destinationCountriesWithTours(tours).filter((c) => tourMatchesCountry(tour, c.name, c.continent));
  const crumbs =
    `<nav aria-label="Breadcrumb"><a href="/">Home</a> › ` +
    (isDay ? '<a href="/day-tours">Day tours</a>' : '<a href="/tours">Multi-day tours</a>') +
    destinations.map((c) => ` › <a href="/destinations/${esc(c.id)}">${esc(c.name)}</a>`).join('') +
    '</nav>';
  const summary = plain(tour.summary, 1000);
  const related = relatedTours(tour, tours);
  const updated = tourUpdatedDay(tour);
  return (
    crumbs +
    (summary ? `<p><strong>${esc(summary)}</strong></p>` : '') +
    heroImage(tour) +
    tourKeyFacts(tour) +
    (updated ? `<p>Last updated: <time datetime="${updated}">${esc(formatDay(updated))}</time></p>` : '') +
    `<p><a href="/tours/${esc(tour.slug)}/book">Check dates and book</a></p>` +
    (tourAtAGlance(tour.slug) ? `<section><h2>Trip at a glance</h2><p>${esc(tourAtAGlance(tour.slug) || '')}</p></section>` : '') +
    (tour.description ? `<section><h2>Tour overview</h2>${paragraphs(tour.description)}</section>` : '') +
    landingPagesForTour(tour.slug)
      .map((p) => `<p><a href="/${esc(p.slug)}">${esc(p.heading)}: travel guide &amp; FAQ</a></p>`)
      .join('') +
    travelAdviceSection(tourTravelAdvice(tour.slug)) +
    itinerarySection(tour) +
    (tour.includes?.length || tour.excludes?.length
      ? `<section><h2>Inclusions</h2>${listSection("What's included", tour.includes)}${listSection('Not included', tour.excludes)}</section>`
      : '') +
    dayTourGuideSection(tour) +
    sultanahmetSection(tour) +
    externalReviewSection(externalReviewsForTour(tour.slug)) +
    faqSection(tourQuestions(tour.slug)) +
    departuresSection(tour) +
    gallerySection(tour) +
    journalSection(tour, posts) +
    (related.length ? `<section><h2>You might also like</h2>${tourList(related)}</section>` : '')
  );
}

/** Tours side by side: the prerendered form of src/components/TourCompareTable.tsx. */
function compareTable(columns: string[], rows: TourCompareRow[]): string {
  return (
    `<table><thead><tr>${['Tour', ...columns].map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>` +
    rows
      .map(
        (r) =>
          `<tr><th scope="row"><a href="/tours/${esc(r.slug)}">${esc(r.title)}</a></th>` +
          `${r.cells.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`
      )
      .join('') +
    '</tbody></table>'
  );
}

/** Comparison table and suggested tours on a destination page. */
function destinationComparisonBody(country: DestinationCountry, tours: Tour[]): string {
  const comparison = destinationGuide(country.id)?.comparison;
  if (!comparison) return '';
  const rows = destinationCompareRows(comparison, tours, formatCentsWithCode);
  if (!rows.length) return '';
  const picks = publishedPicks(comparison, tours);
  return (
    `<section><h2>${esc(comparison.heading)}</h2><p>${esc(comparison.intro)}</p>` +
    compareTable(DESTINATION_COMPARE_COLUMNS, rows) +
    (comparison.picks && picks.length
      ? `<h2>${esc(comparison.picks.heading)}</h2><p>${esc(comparison.picks.intro)}</p><ul>${picks
          .map((p) => `<li><a href="/tours/${esc(p.slug)}">${esc(p.label)}</a>: ${esc(p.text)}</li>`)
          .join('')}</ul>`
      : '') +
    (comparison.sections || [])
      .map(
        (s) =>
          `<h2>${esc(s.heading)}</h2><p>${esc(s.intro)}</p><ul>${s.items
            .map((i) => `<li><strong>${esc(i.name)}</strong>: ${esc(i.text)}</li>`)
            .join('')}</ul>` +
          (s.link ? `<p><a href="${esc(s.link.href)}">${esc(s.link.label)}</a></p>` : '')
      )
      .join('') +
    (comparison.guide
      ? `<p>Still deciding? Read <a href="${esc(comparison.guide.href)}">${esc(comparison.guide.label)}</a>.</p>`
      : '') +
    '</section>'
  );
}

function destinationGuideBody(country: DestinationCountry, posts: Post[]): string {
  const guide = destinationGuide(country.id);
  if (!guide) return '';
  const name = esc(country.name);
  const facts: Array<[string, string]> = [
    ['Capital', guide.capital],
    ['Currency', guide.currency],
    ['Languages', guide.languages],
    ['Time zone', guide.timeZone],
    ['Best time to visit', guide.bestTime],
  ];
  return (
    `<section><h2>Visiting ${name}</h2>` +
    guide.overview.map((p) => `<p>${esc(p)}</p>`).join('') +
    `<p><strong>When to go:</strong> ${esc(guide.bestTimeDetail)}</p>` +
    `<h3>${name} at a glance</h3><dl>${facts.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>` +
    (guide.offer
      ? `<h3>${esc(guide.offer.heading)}</h3><ul>${guide.offer.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>`
      : '') +
    `<h3>Top places to visit in ${name}</h3><ul>${guide.highlights
      .map(
        (h) =>
          `<li><strong>${esc(h.name)}</strong>: ${esc(h.text)}` +
          (h.tours?.length
            ? ` Tours here: ${h.tours.map((t) => `<a href="/tours/${esc(t.slug)}">${esc(t.label)}</a>`).join(', ')}.`
            : '') +
          (h.image
            ? `<br><img src="${esc(h.image.src)}" alt="${esc(h.image.alt)}" width="800" height="450" loading="lazy" style="max-width:100%;height:auto">`
            : '') +
          '</li>'
      )
      .join('')}</ul>` +
    (() => {
      const themed = landingPagesForDestination(country.id);
      return themed.length
        ? `<h3>Themed tours in ${name}</h3><ul>${themed
            .map((p) => `<li><a href="/${esc(p.slug)}">${esc(p.heading)}</a>: ${esc(p.description)}</li>`)
            .join('')}</ul>`
        : '';
    })() +
    `<h3>Food to try</h3><ul>${guide.food.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>` +
    `<h3>Good to know</h3><ul>${guide.tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` +
    (() => {
      const articles = destinationArticles(country.id, country.name, posts).slice(0, 12);
      return articles.length
        ? `<h3>${name} travel articles</h3><ul>${articles
            .map((p) => `<li><a href="/blog/${esc(p.slug)}">${esc(p.title)}</a></li>`)
            .join('')}</ul>`
        : '';
    })() +
    `<h3>${name} travel FAQ</h3><dl>${destinationFaqs(country.name, guide)
      .map((f) => `<dt><strong>${esc(f.question)}</strong></dt><dd>${esc(f.answer)}</dd>`)
      .join('')}</dl></section>`
  );
}

/** No-JS body of a topic landing page (/gobekli-tepe-tours and the like). */
function landingBody(page: LandingPage, tours: Tour[]): string {
  const crumbs =
    `<nav aria-label="Breadcrumb"><a href="/">Home</a> › <a href="/tours">Tours</a> › ${esc(page.heading)}</nav>`;
  const sections = page.sections
    .map(
      (s) =>
        `<h2>${esc(s.heading)}</h2>` +
        (s.paragraphs || []).map((p) => `<p>${esc(p)}</p>`).join('') +
        (s.items?.length
          ? `<ul>${s.items.map((i) => `<li><strong>${esc(i.name)}</strong>: ${esc(i.text)}</li>`).join('')}</ul>`
          : '')
    )
    .join('');
  const listed = landingTours(page, tours);
  const rows = landingCompareRows(page, tours);
  const compare =
    page.compare && rows.length
      ? `<h2>${esc(page.compare.heading)}</h2><p>${esc(page.compare.intro)}</p>` +
        `<table><thead><tr><th scope="col">Tour</th>${LANDING_COMPARE_COLUMNS.map((c) => `<th scope="col">${esc(c.label)}</th>`).join('')}</tr></thead>` +
        `<tbody>${rows
          .map(
            (r) =>
              `<tr><th scope="row"><a href="/tours/${esc(r.slug)}">${esc(r.title)}</a></th>` +
              `${LANDING_COMPARE_COLUMNS.map((c) => `<td>${esc(r[c.key])}</td>`).join('')}</tr>`
          )
          .join('')}</tbody></table>`
      : '';
  return (
    crumbs +
    page.intro.map((p) => `<p>${esc(p)}</p>`).join('') +
    `<h2>${esc(page.toursHeading)}</h2>` +
    (listed.length ? tourList(listed) : '<p>No departures are listed right now. <a href="/contact">Contact us</a> for upcoming dates.</p>') +
    compare +
    sections +
    `<h2>Frequently asked questions</h2><dl>${page.faqs
      .map((f) => `<dt><strong>${esc(f.question)}</strong></dt><dd>${esc(f.answer)}</dd>`)
      .join('')}</dl>` +
    `<h2>Plan your trip</h2><ul>${page.related
      .map((l) => `<li><a href="${esc(l.href)}">${esc(l.label)}</a></li>`)
      .join('')}</ul>`
  );
}

function datedLink(href: string, text: string, day: string | null): string {
  const date = day ? ` <small>(updated <time datetime="${day}">${esc(formatDay(day, true))}</time>)</small>` : '';
  return `<li><a href="${esc(href)}">${esc(text)}</a>${date}</li>`;
}

/** The HTML sitemap: every page with the date its content last changed. */
function sitemapBody(input: StaticSiteInput): string {
  const tours = published(input);
  const pageLinks = [...MAIN_NAV, BOOKING_RESOURCES_LINK, ...LEGAL_NAV].filter(
    ([href], i, all) => href !== '/sitemap' && all.findIndex(([h]) => h === href) === i
  );
  const postDay = (p: Post) => p.updated_at || p.published_at;
  const posts = newestFirst(input.posts);
  const all = [
    ...pageLinks.map(([href]) => pageUpdatedDay(href)),
    ...tours.map((t) => tourUpdatedDay(t)),
    ...posts.map((p) => postDay(p)),
  ];
  const newest = all.filter((d): d is string => !!d).map((d) => d.slice(0, 10)).sort().pop();
  const section = (heading: string, items: string[]) => (items.length ? `<h2>${esc(heading)}</h2><ul>${items.join('')}</ul>` : '');
  return (
    (newest ? `<p>Last updated: <time datetime="${newest}">${esc(formatDay(newest))}</time></p>` : '') +
    section('Pages', pageLinks.map(([href, text]) => datedLink(href, text, pageUpdatedDay(href)))) +
    section(
      'Multi-day tours',
      tours.filter((t) => t.tour_type !== 'day').map((t) => datedLink(`/tours/${t.slug}`, t.title, tourUpdatedDay(t)))
    ) +
    section(
      'Day tours',
      tours.filter((t) => t.tour_type === 'day').map((t) => datedLink(`/tours/${t.slug}`, t.title, tourUpdatedDay(t)))
    ) +
    section(
      'Destinations',
      destinationCountriesWithTours(tours).map((c) =>
        datedLink(`/destinations/${c.id}`, `${c.name} tours & travel guide`, pageUpdatedDay(`/destinations/${c.id}`))
      )
    ) +
    section(
      'Tour guides',
      LANDING_PAGES.map((p) => datedLink(`/${p.slug}`, p.heading, pageUpdatedDay(`/${p.slug}`)))
    ) +
    section(
      'Travel journal',
      posts.map((p) => datedLink(`/blog/${p.slug}`, p.title, (postDay(p) || '').slice(0, 10) || null))
    )
  );
}

function richText(text: RichText): string {
  return text.map((part) => (typeof part === 'string' ? esc(part) : `<strong>${esc(part.strong)}</strong>`)).join('');
}

/** Social profile label from its URL (facebook.com/x → Facebook). */
function profileLabel(url: string): string {
  const host = new URL(url).hostname.replace(/^www\./, '');
  const names: Record<string, string> = {
    'facebook.com': 'Facebook',
    'instagram.com': 'Instagram',
    'tiktok.com': 'TikTok',
    'linkedin.com': 'LinkedIn',
    'pinterest.com': 'Pinterest',
    'x.com': 'X (Twitter)',
    'youtube.com': 'YouTube',
    'trustpilot.com': 'Trustpilot reviews',
    'tripadvisor.com': 'Tripadvisor',
  };
  return names[host] ?? host;
}

function aboutBody(): string {
  const story =
    `<p>${esc(ABOUT_HERO.tagline)}</p>` +
    `<h2>${esc(ABOUT_STORY.eyebrow)}</h2>` +
    ABOUT_STORY.paragraphs.map((p) => `<p>${richText(p)}</p>`).join('') +
    `<p>${esc(ABOUT_STORY.turn)}</p><p>${esc(ABOUT_STORY.community)}</p><p><strong>${esc(ABOUT_STORY.closing)}</strong></p>` +
    '<p><a href="/tours">Explore all journeys</a> · <a href="/contact">Contact our team</a></p>';
  const pillars =
    '<h2>How we travel</h2>' +
    ABOUT_PILLARS.map((p) => `<h3>${esc(p.title)}</h3><p>${esc(p.text)}</p>`).join('');
  const culture =
    `<h2>${esc(ABOUT_CULTURE.eyebrow)}: ${esc(ABOUT_CULTURE.heading)}</h2>` +
    `<p><strong>${esc(ABOUT_CULTURE.statement)}</strong></p><p>${esc(ABOUT_CULTURE.text)}</p>` +
    ABOUT_CULTURE.photos
      .map((p) => `<figure><img src="${p.src}" alt="${esc(p.alt)}" width="1600" height="1067" loading="lazy"><figcaption>${esc(p.caption)}</figcaption></figure>`)
      .join('') +
    `<h3>${esc(ABOUT_CULTURE.valuesHeading)}</h3><dl>${ABOUT_CULTURE.values.map((v) => `<dt>${esc(v.name)}</dt><dd>${esc(v.text)}</dd>`).join('')}</dl>` +
    `<h3>Our mission</h3><p>${esc(ABOUT_CULTURE.mission)}</p>` +
    `<h3>Our vision</h3><p>${esc(ABOUT_CULTURE.vision)}</p>`;
  const testimonials =
    `<h2>${esc(ABOUT_TESTIMONIALS.eyebrow)}: ${esc(ABOUT_TESTIMONIALS.heading)}</h2><p>${esc(ABOUT_TESTIMONIALS.intro)}</p>` +
    externalReviewList(EXTERNAL_REVIEWS);
  const responsible =
    `<h2>${esc(ABOUT_RESPONSIBLE.heading)}</h2><p>${richText(ABOUT_RESPONSIBLE.text)}</p>` +
    `<ul>${ABOUT_RESPONSIBLE.links.map((l) => `<li><a href="${l.href}">${esc(l.label)}</a></li>`).join('')}</ul>`;
  const follow =
    '<h2>Follow our community</h2><ul>' +
    SOCIAL_PROFILES.map((url) => `<li><a href="${esc(url)}" rel="noopener">${esc(profileLabel(url))}</a></li>`).join('') +
    '</ul>';
  return story + pillars + culture + testimonials + responsible + follow;
}

function newsBody(intro: string, tours: Tour[]): string {
  const sources = NEWS_SOURCES.map((s) => `<a href="${esc(s.homepage)}" rel="noopener">${esc(s.name)}</a>`).join(', ');
  const items = NEWS_ITEMS.map((item) => {
    const credit = newsCredit(item);
    const published = item.publishedAt ? ` · Published <time datetime="${esc(item.publishedAt)}">${esc(newsDate(item.publishedAt))}</time>` : '';
    return (
      `<li><article>` +
      (item.image
        ? `<img src="${esc(item.image)}" alt="${esc(item.imageAlt ?? '')}" loading="lazy" referrerpolicy="no-referrer" width="624" height="351">`
        : '') +
      `<h2><a href="${esc(item.url)}" rel="noopener">${esc(item.title)}</a></h2>` +
      `<p>${esc(credit.name)}${published} · Loaded <time datetime="${esc(item.loadedAt)}">${esc(newsDate(item.loadedAt))}</time></p>` +
      (item.summary ? `<p>${esc(item.summary)}</p>` : '') +
      (item.keywords.length ? `<p>Keywords: ${item.keywords.map(esc).join(', ')}</p>` : '') +
      (() => {
        const links = newsLinks(item, tours);
        return links.length
          ? `<p>Travel there with us: ${links.map((l) => `<a href="${esc(l.path)}">${esc(l.label)}</a>`).join(' · ')}</p>`
          : '';
      })() +
      '</article></li>'
    );
  }).join('');
  const keywords = newsKeywordCounts()
    .map(({ keyword, count }) => `<li>${esc(keyword)} (${count})</li>`)
    .join('');
  return (
    intro +
    `<p>Last updated ${esc(newsDate(NEWS_UPDATED_AT))}. Sources: ${sources}. Checked every 24 hours; each headline links to the original article.</p>` +
    `<ul>${items}</ul>` +
    `<h2>Browse by keyword</h2><ul>${keywords}</ul>`
  );
}

function contactBody(): string {
  const address = `${POSTAL_ADDRESS.streetAddress}, ${POSTAL_ADDRESS.addressLocality}, ${POSTAL_ADDRESS.addressRegion} ${POSTAL_ADDRESS.postalCode}, USA`;
  return (
    `<p>${esc(CONTACT_COPY.intro)}</p>` +
    `<h2>${esc(CONTACT_COPY.directHeading)}</h2><dl>` +
    `<dt>${esc(CONTACT_COPY.emailLabel)}</dt><dd><a href="mailto:${BOOKINGS_EMAIL}">${BOOKINGS_EMAIL}</a></dd>` +
    `<dt>${esc(CONTACT_COPY.phoneLabel)}</dt><dd><a href="${PHONE_HREF}">${esc(PHONE_DISPLAY)}</a> · <a href="${WHATSAPP_HREF}" rel="noopener">Message on WhatsApp</a></dd>` +
    `<dt>${esc(CONTACT_COPY.addressLabel)}</dt><dd>AGT Group LLC, <a href="${esc(OFFICE_MAP_URL)}" rel="noopener">${esc(address)}</a></dd>` +
    '<dt>Office hours</dt><dd>Monday to Friday, 09:00–18:00 (Albuquerque time)</dd>' +
    '</dl>' +
    `<h2>${esc(CONTACT_COPY.responseHeading)}</h2><p>${esc(CONTACT_COPY.responseText)}</p>` +
    `<h2>${esc(CONTACT_COPY.formHeading)}</h2><p>${esc(CONTACT_COPY.formIntro)} The inquiry form needs JavaScript; without it, email <a href="mailto:${BOOKINGS_EMAIL}">${BOOKINGS_EMAIL}</a> with your preferred region, dates and group size.</p>` +
    `<h2>${esc(CONTACT_COPY.channelsHeading)}</h2><p>${esc(CONTACT_COPY.channelsIntro)}</p><ul>` +
    SOCIAL_PROFILES.map((url) => `<li><a href="${esc(url)}" rel="noopener">${esc(profileLabel(url))}</a></li>`).join('') +
    '</ul>'
  );
}

function routeBody(path: string, meta: RouteMeta, input: StaticSiteInput): { heading: string; content: string } {
  const tours = published(input);
  const segments = path.split('/').filter(Boolean);
  const titleHeading = meta.title.replace(/\s*\|\s*Atlas Global Tours$/, '');
  const intro = `<p>${esc(meta.description)}</p>`;

  if (path === '/') {
    const recentPosts = [...input.posts]
      .filter((p) => p.status === 'published' || p.status === 'publish')
      .sort((a, b) => (b.published_at || '').localeCompare(a.published_at || ''))
      .slice(0, 6);
    const journalHtml = recentPosts.length
      ? `<h2>Travel Journal</h2><ul>${recentPosts
          .map((p) => `<li><a href="/blog/${esc(p.slug)}">${esc(p.title)}</a></li>`)
          .join('')}</ul>`
      : '';
    const sale = saleSummary(tours);
    const dealsHtml = sale
      ? `<h2>${SALE_NAME}: ${sale.label}</h2><p>${SALE.percentOff}% off ${SALE_TERMS}.</p>` +
        tourList(mixedDeals(toursOnSale(tours), 3).map((d) => d.tour)) +
        `<p><a href="/deals">See all deals</a></p>`
      : '';
    const faqHtml =
      `<h2>Frequently Asked Questions</h2><dl>` +
      HOME_FAQS.map((f) => `<dt><strong>${esc(f.question)}</strong></dt><dd>${esc(f.answer)}</dd>`).join('') +
      `</dl>`;
    const searchFormHtml =
      '<form action="/tours" method="get" toolname="find_tour" tooldescription="Search Atlas Global Tours small-group multi-day journeys and guided day excursions by destination keyword, region, and tour type.">' +
      '<label for="static-tour-search">Search tours</label> ' +
      '<input id="static-tour-search" name="q" type="search" placeholder="Country, city, or theme..." toolparamdescription="Destination, country, city, or travel theme keyword." /> ' +
      '<select name="region" aria-label="Region" toolparamdescription="Continent to filter by: All, Europe, Asia, or Africa.">' +
      '<option value="All">All Regions</option><option value="Europe">Europe</option><option value="Asia">Asia</option><option value="Africa">Africa</option>' +
      '</select> ' +
      '<button type="submit">Find Your Tour</button></form>';
    return {
      heading: HOME_HEADING,
      content:
        intro +
        searchFormHtml +
        dealsHtml +
        `<h2>Multi-day small group tours</h2>${tourList(tours.filter((t) => t.tour_type !== 'day'))}` +
        `<h2>Day tours</h2>${tourList(tours.filter((t) => t.tour_type === 'day'))}` +
        externalReviewSection(HOME_REVIEWS) +
        journalHtml +
        faqHtml,
    };
  }
  if (path === '/tours')
    return {
      heading: TOURS_HUB_COPY.heading,
      content: `<p>${esc(TOURS_HUB_COPY.intro)}</p>` + 
        tourList(tours.filter((t) => t.tour_type !== 'day'), { groupSize: true }) +
        `<section><h2>${esc(TOURS_HUB_COPY.compare.heading)}</h2><p>${esc(TOURS_HUB_COPY.compare.answer)} ${esc(TOURS_HUB_COPY.compare.tableNote)}</p>` +
        `${compareTable(HUB_COMPARE_COLUMNS, hubCompareRows(tours, formatCentsWithCode))}</section>` +
        faqSection(TOURS_HUB_FAQS),
    };
  if (path === '/day-tours') return { heading: titleHeading, content: intro + tourList(tours.filter((t) => t.tour_type === 'day')) };
  if (path === '/destinations') {
    const countries = destinationCountriesWithTours(tours);
    const lists = groupByRegion(countries).map((group) => {
      const items = group.countries.map((c) => {
          const count = tours.filter((t) => tourMatchesCountry(t, c.name, c.continent)).length;
          return `<li><a href="/destinations/${esc(c.id)}">${esc(c.name)}</a> (${esc(tourCountLabel(count))}): ${esc(c.subtitle)}</li>`;
        });
      return `<h2>${esc(group.name)}</h2><ul>${items.join('')}</ul>`;
    }).join('');
    return { heading: DESTINATIONS_HUB_COPY.heading, content: `<p>${esc(DESTINATIONS_HUB_COPY.eyebrow)}</p><p>${esc(DESTINATIONS_HUB_COPY.intro)}</p>${lists}${faqSection(DESTINATIONS_HUB_FAQS)}` };
  }
  if (path === '/sitemap') return { heading: titleHeading, content: intro + sitemapBody(input) };
  if (path === '/deals') {
    const onSale = toursOnSale(tours).map((x) => x.tour);
    return {
      heading: titleHeading,
      content: intro + (onSale.length ? tourList(onSale) : '<p>There are no tours on sale right now. <a href="/tours">See all tours</a>.</p>'),
    };
  }
  if (path === '/news') return { heading: 'The latest reads from the travel world', content: newsBody(intro, tours) };
  if (path === '/about') return { heading: ABOUT_HERO.heading, content: aboutBody() };
  if (path === '/contact') return { heading: CONTACT_COPY.heading, content: contactBody() };
  if (path === '/blog') {
    const items = newestFirst(input.posts).map((p) => `<li><a href="/blog/${esc(p.slug)}">${esc(p.title)}</a></li>`).join('');
    return { heading: titleHeading, content: intro + (items ? `<ul>${items}</ul>` : '') };
  }
  if (path === '/booking-resources') return { heading: BOOKING_RESOURCES_COPY.heading, content: bookingResourcesBody() };
  if (path === '/advisor') {
    return { heading: ADVISOR_PAGE_COPY.heading, content: `<p>${esc(ADVISOR_PAGE_COPY.intro)}</p><p>${esc(ADVISOR_PAGE_COPY.register)}</p>` };
  }
  if (path === '/pdf') {
    const items = [...input.posts].sort(byPdfUpdate)
      .map((p) => {
        const updated = displayDate(p.updated_at || p.published_at);
        const date = updated ? ` · <time datetime="${esc(p.updated_at || p.published_at || '')}">Updated ${esc(updated)}</time>` : '';
        return `<li><a href="${esc(articlePdfPath(p.slug))}">${esc(p.title)} (PDF)</a>${date} · <a href="/blog/${esc(p.slug)}">Read online</a></li>`;
      })
      .join('');
    return { heading: PDF_PAGE_COPY.heading, content: `<p>${esc(PDF_PAGE_COPY.intro)}</p><ul>${items}</ul>` };
  }
  if (segments[0] === 'tours' && segments[1]) {
    const tour = tours.find((t) => t.slug === segments[1]);
    if (tour) {
      const book = segments[2] === 'book';
      if (book) {
        const facts = tourFacts(tour);
        return {
          heading: `Book ${tour.title}`,
          content:
            (facts ? `<p>${esc(facts)}</p>` : '') +
            `<p>${esc(plain(tour.summary || tour.description, 600))}</p>` +
            `<p><a href="/tours/${esc(tour.slug)}">Tour details and itinerary</a></p>`,
        };
      }
      return { heading: tour.title, content: tourDetailBody(tour, tours, input.posts) };
    }
  }
  if (segments[0] === 'blog' && segments[1]) {
    const post = input.posts.find((p) => p.slug === segments[1]);
    if (post) return { heading: post.title, content: articleBody(post, tours) };
  }
  if (segments[0] === 'destinations' && segments[1]) {
    const country = destinationCountriesWithTours(tours).find((c) => c.id === segments[1]);
    if (country) {
      const matching = tours.filter((t) => tourMatchesCountry(t, country.name, country.continent));
      const saleHtml = toursOnSale(matching).length
        ? `<p><strong>${esc(country.name)} ${SALE_NAME}: ${SALE.percentOff}% off ${esc(country.name)} tours</strong> ` +
          `${SALE_TERMS}. <a href="/deals">See all deals</a>.</p>`
        : '';
      const toursHtml = matching.length
        ? saleHtml + tourList(matching)
        : `<p><strong>${esc(country.name)} tours are coming soon.</strong> We are preparing small group itineraries in ${esc(country.name)}. <a href="/contact">Contact us</a> to hear first when dates open.</p>`;
      const guide = destinationGuide(country.id);
      const opening = guide?.intro ? guide.intro.map((p) => `<p>${esc(p)}</p>`).join('') : intro;
      return { heading: guide?.heading || titleHeading, content: opening + travelAdviceSection(destinationTravelAdvice(country.id)) + toursHtml + destinationComparisonBody(country, tours) + externalReviewSection(externalReviewsForCountry(country.id)) + destinationGuideBody(country, input.posts) };
    }
  }
  if (segments.length === 1) {
    const landing = findLandingPage(segments[0]);
    if (landing) return { heading: landing.heading, content: landingBody(landing, tours) };
  }
  const policy = policyBodyHtml(path);
  if (policy) return { heading: titleHeading, content: policy };
  return { heading: titleHeading, content: intro };
}

/**
 * The no-JS heading and content for a route, without the shared header and
 * footer. Used to fingerprint a page's content (server/pageFingerprint.ts).
 */
export function routeContentHtml(path: string, input: StaticSiteInput): string {
  const meta = resolveRouteMeta(path, { tours: input.tours, posts: input.posts }) ?? notFoundMeta();
  const { heading, content } = routeBody(path, meta, input);
  return `<h1>${esc(heading)}</h1>${content}`;
}

/** Photos below the first one wait until they are near the screen, so they don't compete with the app's code. */
function lazyImages(html: string): string {
  return html.replace(/<img\b(?![^>]*\b(?:loading|fetchpriority)=)/g, '<img loading="lazy" decoding="async"');
}

/** The page visitors see until the app starts. Its look is under [data-prerendered] in src/index.css. */
function shellBody(heading: string, content: string): string {
  const address = `${POSTAL_ADDRESS.streetAddress}, ${POSTAL_ADDRESS.addressLocality}, ${POSTAL_ADDRESS.addressRegion} ${POSTAL_ADDRESS.postalCode}, USA`;
  return (
    '<div data-prerendered>' +
    `<header><a href="/"><img src="/atlas-logo.png" alt="${esc(SITE_NAME)}" height="37" decoding="async"></a> ${navList(MAIN_NAV, 'Main')}</header>` +
    `<main><h1>${esc(heading)}</h1>${lazyImages(content)}</main>` +
    `<footer>${navList(JOURNEYS_NAV, 'Journeys')}${navList(LEGAL_NAV, 'Company and legal')}` +
    `<p>AGT Group LLC · ${esc(address)} · <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a> · <a href="tel:${CONTACT_PHONE.replace(/[^+\d]/g, '')}">${CONTACT_PHONE}</a></p>` +
    '</footer></div>'
  );
}

const ROOT_OPEN = '<div id="root">';
const PRERENDERED_ROOT_RE = /<div id="root"><div data-prerendered\b[\s\S]*?<\/footer><\/div><\/div>/;

function withBody(html: string, body: string): string {
  if (html.includes(`${ROOT_OPEN}</div>`)) {
    return html.replace(`${ROOT_OPEN}</div>`, `${ROOT_OPEN}${body}</div>`);
  }
  return html.replace(PRERENDERED_ROOT_RE, `${ROOT_OPEN}${body}</div>`);
}

/** Render full HTML (route <head> meta + semantic no-JS body) from a pre-resolved RouteMeta. */
export function renderPageWithMeta(
  template: string,
  path: string | null,
  meta: RouteMeta,
  input: StaticSiteInput
): string {
  if (path === null || meta.status === 404) {
    const body = shellBody(
      'Page not found',
      '<p>Sorry, this page could not be found. Browse our <a href="/tours">small group tours</a> and <a href="/day-tours">day tours</a> instead.</p>'
    );
    return withBody(injectRouteMeta(template, meta), body);
  }
  const { heading, content } = routeBody(path, meta, input);
  return withBody(withRoutePreloads(injectRouteMeta(template, meta), path), shellBody(heading, content));
}

/**
 * What the app asks for as soon as it starts, announced in <head> so the
 * browser fetches it early: the homepage's hero poster, and on an article the
 * JSON that src/utils/journalData.ts reads.
 */
function withRoutePreloads(html: string, path: string): string {
  const article = path.match(/^\/blog\/([^/]+)$/);
  if (article) {
    const href = `/journal-data/posts/${encodeURIComponent(article[1])}.json`;
    return html.replace('</head>', `    <link rel="preload" as="fetch" href="${esc(href)}" crossorigin="anonymous" />\n  </head>`);
  }
  if (path !== '/') return html;
  const srcset = heroSrcSet(HERO_POSTER_URL);
  const link =
    `<link rel="preload" as="image" href="${esc(HERO_POSTER_URL)}" fetchpriority="high"` +
    (srcset ? ` imagesrcset="${esc(srcset)}" imagesizes="${HERO_SIZES}"` : '') +
    ' />';
  return html.replace('</head>', `    ${link}\n  </head>`);
}

/** HTML for one route, or the 404 page when `path` is null. */
export function renderStaticPage(template: string, path: string | null, input: StaticSiteInput): string {
  if (path === null) {
    return renderPageWithMeta(template, null, notFoundMeta(), input);
  }
  const meta = resolveRouteMeta(path, { tours: input.tours, posts: input.posts }) ?? notFoundMeta();
  return renderPageWithMeta(template, path, meta, input);
}

// ---------------------------------------------------------------------------
// Redirects (.htaccess)
// ---------------------------------------------------------------------------

function regexEscape(path: string): string {
  return path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * mod_rewrite rules equivalent to resolveRedirect() for the static host.
 * Paths are matched case-insensitively, with or without a trailing slash.
 */
export function buildRedirectRules(input: StaticSiteInput): string {
  const tours = published(input);
  const exact = new Map<string, string>();
  for (const [from, to] of Object.entries(ROUTE_ALIASES)) exact.set(from, to);
  for (const [from, to] of Object.entries(LEGACY_PATH_REDIRECTS)) if (!exact.has(from)) exact.set(from, to);

  const postSlugs = new Set(input.posts.map((p) => p.slug.toLowerCase()));
  for (const slug of LEGACY_POST_SLUGS) {
    const from = `/${slug}`;
    if (STATIC_ROUTES[from] || exact.has(from)) continue;
    // Only send visitors to an article this deployment can show.
    exact.set(from, postSlugs.has(slug) ? `/blog/${slug}` : '/blog');
  }
  for (const slug of postSlugs) {
    const from = `/${slug}`;
    if (!STATIC_ROUTES[from] && !exact.has(from)) exact.set(from, `/blog/${slug}`);
  }

  const lines: string[] = [];
  for (const [from, to] of exact) {
    lines.push(`RewriteRule ^${regexEscape(from.slice(1))}/?$ ${to} [NC,R=301,L]`);
  }
  for (const t of tours) {
    lines.push(`RewriteRule ^trip/${regexEscape(t.slug)}/?$ /tours/${t.slug} [NC,R=301,L]`);
  }
  // Renamed tours: the old slug (any case) → the new one, with or without /book.
  for (const [from, to] of Object.entries(TOUR_SLUG_RENAMES)) {
    lines.push(`RewriteRule ^tours/${regexEscape(from)}(/book)?/?$ /tours/${to}$1 [NC,R=301,L]`);
    lines.push(`RewriteRule ^trip/${regexEscape(from)}/?$ /tours/${to} [NC,R=301,L]`);
  }
  // Tour URLs typed with capitals (/tours/Immersive-Egypt, /TOURS) → the lowercase page.
  // The [A-Z] condition is case-sensitive, so lowercase requests never match.
  lines.push('RewriteCond %{REQUEST_URI} [A-Z]', 'RewriteRule ^tours/?$ /tours [NC,R=301,L]');
  for (const t of tours) {
    lines.push(
      'RewriteCond %{REQUEST_URI} [A-Z]',
      `RewriteRule ^tours/${regexEscape(t.slug)}(/book)?/?$ /tours/${t.slug}$1 [NC,R=301,L]`
    );
  }
  lines.push('RewriteRule ^trip/[^/]+/?$ /tours [NC,R=301,L]');
  for (const [prefix, to] of LEGACY_PREFIX_REDIRECTS) {
    lines.push(`RewriteRule ^${regexEscape(prefix.slice(1))} ${to} [NC,R=301,L]`);
  }
  return lines.map((l) => `  ${l}`).join('\n');
}
