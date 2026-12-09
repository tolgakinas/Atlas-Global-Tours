import { useEffect } from 'react';
import { Tour, filterUpcomingDepartures } from '../data/toursData';
import type { JournalPost } from './journalPosts';

export interface TourSeoData {
  title: string;
  description: string;
  imageUrl: string;
  pageUrl: string;
  siteName: string;
  priceFormatted?: string;
  currency?: string;
  ratingValue?: number;
  reviewCount?: number;
}

export interface SchemaFaqItem {
  question: string;
  answer: string;
}

export interface PageSeoOptions {
  path: string;
  title: string;
  description: string;
  pageType?: 'WebPage' | 'CollectionPage' | 'AboutPage' | 'ContactPage';
  breadcrumbs?: Array<{ name: string; path: string }>;
  imageUrl?: string;
  itemList?: Array<{ name: string; url: string }>;
  noindex?: boolean;
}

const DEFAULT_ORIGIN = 'https://www.atlasglobaltours.com';

const DEFAULT_SEO = {
  title: 'Atlas Global Tours | Authentic Small Group Journeys Worldwide',
  description:
    'Small group multi-day expeditions and day tours worldwide across Europe, Asia, Africa, the Mediterranean, and the Americas — run exclusively by licensed local guides.',
  imageUrl:
    'https://images.unsplash.com/photo-1541432901042-2d8bd64b4a9b?auto=format&fit=crop&w=1200&q=80',
  siteName: 'Atlas Global Tours',
};

function getOrigin(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin.replace(/\/+$/, '');
  }
  return DEFAULT_ORIGIN;
}

function getOrganizationSchema(origin: string) {
  return {
    '@type': 'TravelAgency',
    '@id': `${origin}/#organization`,
    name: 'Atlas Global Tours',
    url: origin,
    logo: {
      '@type': 'ImageObject',
      url: `${origin}/atlas-logo.png`,
    },
    telephone: '+1-505-581-6707',
    email: 'bookings@atlasglobaltours.com',
    address: {
      '@type': 'PostalAddress',
      streetAddress: '1209 Mountain Road Pl NE Ste N',
      addressLocality: 'Albuquerque',
      addressRegion: 'NM',
      postalCode: '87110',
      addressCountry: 'US',
    },
    sameAs: [
      'https://facebook.com/atlasglobaltours',
      'https://instagram.com/atlasglobaltours',
      'https://www.tiktok.com/@atlasglobaltours',
      'https://www.linkedin.com/company/atlasglobaltours',
      'https://www.pinterest.com/atlasglobaltours',
      'https://x.com/atlasglobaltours',
      'https://youtube.com/@atlasglobaltours',
      'https://www.trustpilot.com/review/atlasglobaltours.com',
    ],
  };
}

function stripMarkup(raw: string): string {
  return (raw || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&[a-z0-9#]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function clampMetaDescription(raw: string, fallback: string): string {
  const clean = stripMarkup(raw) || fallback;
  if (clean.length <= 160) return clean;
  const cut = clean.slice(0, 155);
  const lastSpace = cut.lastIndexOf(' ');
  return (lastSpace > 100 ? cut.slice(0, lastSpace) : cut) + '...';
}

/**
 * Extracts and formats clean, social-optimized Open Graph and Twitter card meta tag data for a tour.
 */
export function getTourSeoData(
  tour: Tour,
  ratingStats?: { averageRating: number; totalReviews: number }
): TourSeoData {
  const origin = getOrigin();
  const pageUrl = `${origin}/tours/${tour.slug}`;
  const title = `${tour.title} | Atlas Global Tours`;

  const tourTypeLabel =
    tour.tour_type === 'day' ? 'guided day tour' : `${tour.days}-day small group expedition`;
  const fallbackDesc = `Experience ${tour.title} — an authentic ${tourTypeLabel} led by licensed local guides. Guaranteed departures and curated boutique itineraries.`;
  const rawDesc = stripMarkup(tour.summary || tour.description || '');
  const description =
    rawDesc.length < 50 ? fallbackDesc : clampMetaDescription(rawDesc, fallbackDesc);

  const imageUrl =
    tour.hero_image ||
    (tour.gallery && tour.gallery.length > 0 ? tour.gallery[0] : DEFAULT_SEO.imageUrl);

  return {
    title,
    description,
    imageUrl,
    pageUrl,
    siteName: 'Atlas Global Tours',
    priceFormatted: (tour.price_cents / 100).toFixed(0),
    currency: tour.currency || 'USD',
    ratingValue: ratingStats?.averageRating || 4.9,
    reviewCount: ratingStats?.totalReviews || 12,
  };
}

function setMetaTag(selector: string, attrName: string, attrValue: string, content: string) {
  if (typeof document === 'undefined') return;
  let element = document.head.querySelector(selector) as HTMLMetaElement | null;
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attrName, attrValue);
    document.head.appendChild(element);
  }
  element.setAttribute('content', content);
}

function removeMetaTag(selector: string) {
  if (typeof document === 'undefined') return;
  const element = document.head.querySelector(selector);
  if (element && element.parentNode) {
    element.parentNode.removeChild(element);
  }
}

function setLinkTag(rel: string, href: string) {
  if (typeof document === 'undefined') return;
  let element = document.head.querySelector(`link[rel="${rel}"]`) as HTMLLinkElement | null;
  if (!element) {
    element = document.createElement('link');
    element.setAttribute('rel', rel);
    document.head.appendChild(element);
  }
  element.setAttribute('href', href);
}

function setJsonLdScript(id: string, schemaData: object) {
  if (typeof document === 'undefined') return;
  let script = document.getElementById(id) as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement('script');
    script.id = id;
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(schemaData, null, 2);
}

function removeJsonLdScript(id: string) {
  if (typeof document === 'undefined') return;
  const script = document.getElementById(id);
  if (script && script.parentNode) {
    script.parentNode.removeChild(script);
  }
}

function buildBreadcrumbSchema(origin: string, items: Array<{ name: string; path: string }>) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: item.path.startsWith('http') ? item.path : `${origin}${item.path}`,
    })),
  };
}

/**
 * Updates Open Graph, Twitter card, canonical, and Schema.org JSON-LD (@graph) for a tour page.
 */
export function updateTourSEO(
  tour: Tour,
  ratingStats?: { averageRating: number; totalReviews: number },
  faqItems?: SchemaFaqItem[]
) {
  if (typeof document === 'undefined' || !tour) return;

  const origin = getOrigin();
  const data = getTourSeoData(tour, ratingStats);

  document.title = data.title;
  setMetaTag('meta[name="description"]', 'name', 'description', data.description);
  removeMetaTag('meta[name="robots"]');

  setMetaTag('meta[property="og:title"]', 'property', 'og:title', data.title);
  setMetaTag('meta[property="og:description"]', 'property', 'og:description', data.description);
  setMetaTag('meta[property="og:image"]', 'property', 'og:image', data.imageUrl);
  setMetaTag('meta[property="og:image:secure_url"]', 'property', 'og:image:secure_url', data.imageUrl);
  setMetaTag('meta[property="og:image:alt"]', 'property', 'og:image:alt', tour.title);
  setMetaTag('meta[property="og:image:width"]', 'property', 'og:image:width', '1200');
  setMetaTag('meta[property="og:image:height"]', 'property', 'og:image:height', '630');
  setMetaTag('meta[property="og:url"]', 'property', 'og:url', data.pageUrl);
  setMetaTag('meta[property="og:type"]', 'property', 'og:type', 'website');
  setMetaTag('meta[property="og:site_name"]', 'property', 'og:site_name', data.siteName);
  setMetaTag('meta[property="og:locale"]', 'property', 'og:locale', 'en_US');

  setMetaTag('meta[name="twitter:card"]', 'name', 'twitter:card', 'summary_large_image');
  setMetaTag('meta[name="twitter:title"]', 'name', 'twitter:title', data.title);
  setMetaTag('meta[name="twitter:description"]', 'name', 'twitter:description', data.description);
  setMetaTag('meta[name="twitter:image"]', 'name', 'twitter:image', data.imageUrl);
  setMetaTag('meta[name="twitter:image:alt"]', 'name', 'twitter:image:alt', tour.title);
  setMetaTag('meta[name="twitter:site"]', 'name', 'twitter:site', '@atlasglobaltours');
  setMetaTag('meta[name="twitter:creator"]', 'name', 'twitter:creator', '@atlasglobaltours');

  setLinkTag('canonical', data.pageUrl);

  // Compute seasonal departure price range across upcoming departures
  const upcoming = filterUpcomingDepartures(tour.departuresList);
  const priceCandidatesCents = upcoming
    .map((d) => d.price_cents)
    .filter((p) => typeof p === 'number' && p > 0);
  if (priceCandidatesCents.length === 0) {
    priceCandidatesCents.push(tour.price_cents);
  }
  const minPriceCents = Math.min(...priceCandidatesCents);
  const maxPriceCents = Math.max(...priceCandidatesCents);

  const offersSchema =
    maxPriceCents > minPriceCents
      ? {
          '@type': 'AggregateOffer',
          lowPrice: (minPriceCents / 100).toFixed(2),
          highPrice: (maxPriceCents / 100).toFixed(2),
          priceCurrency: data.currency,
          offerCount: upcoming.length || 1,
          availability: 'https://schema.org/InStock',
          url: data.pageUrl,
        }
      : {
          '@type': 'Offer',
          price: (minPriceCents / 100).toFixed(2),
          priceCurrency: data.currency,
          availability: 'https://schema.org/InStock',
          url: data.pageUrl,
        };

  const itineraryItems =
    Array.isArray(tour.itinerary) && tour.itinerary.length > 0
      ? tour.itinerary.slice(0, 20).map((day, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: `Day ${day.day || idx + 1}: ${day.title}`,
          description: stripMarkup(day.body || day.description || '').slice(0, 240),
        }))
      : undefined;

  const isDay = tour.tour_type === 'day' || tour.days <= 1;
  const breadcrumbItems = [
    { name: 'Home', path: '/' },
    {
      name: isDay ? 'Day Tours & Excursions' : 'Multi-Day Expeditions',
      path: isDay ? '/day-tours' : '/tours',
    },
    { name: tour.title, path: `/tours/${tour.slug}` },
  ];

  const graph: object[] = [
    {
      '@type': 'TouristTrip',
      '@id': `${data.pageUrl}#trip`,
      name: tour.title,
      description: data.description,
      url: data.pageUrl,
      image: [data.imageUrl, ...(tour.gallery || []).slice(0, 4)],
      touristType: 'Small Group Travel',
      ...(tour.country || tour.region || tour.continent
        ? {
            subjectOf: {
              '@type': 'WebPage',
              '@id': data.pageUrl,
            },
          }
        : {}),
      ...(itineraryItems
        ? {
            itinerary: {
              '@type': 'ItemList',
              numberOfItems: itineraryItems.length,
              itemListElement: itineraryItems,
            },
          }
        : {}),
      offers: offersSchema,
      aggregateRating: {
        '@type': 'AggregateRating',
        ratingValue: data.ratingValue?.toFixed(1) || '4.9',
        reviewCount: data.reviewCount || 15,
        bestRating: '5',
        worstRating: '1',
      },
      provider: getOrganizationSchema(origin),
    },
    buildBreadcrumbSchema(origin, breadcrumbItems),
  ];

  if (Array.isArray(faqItems) && faqItems.length > 0) {
    graph.push({
      '@type': 'FAQPage',
      '@id': `${data.pageUrl}#faq`,
      mainEntity: faqItems.map((item) => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: stripMarkup(item.answer),
        },
      })),
    });
  }

  removeJsonLdScript('page-seo-schema-jsonld');
  removeJsonLdScript('blog-seo-schema-jsonld');
  setJsonLdScript('tour-seo-schema-jsonld', {
    '@context': 'https://schema.org',
    '@graph': graph,
  });
}

/**
 * Updates meta tags and injects BlogPosting + BreadcrumbList JSON-LD for individual journal posts.
 */
export function updateBlogPostSEO(post: JournalPost) {
  if (typeof document === 'undefined' || !post) return;

  const origin = getOrigin();
  const pageUrl = `${origin}/blog/${post.slug}`;
  const title = `${post.title} | Atlas Global Tours Journal`;
  const description = clampMetaDescription(
    post.metaDescription || post.excerpt || post.body,
    DEFAULT_SEO.description
  );
  const imageUrl = post.cover_image || DEFAULT_SEO.imageUrl;
  const wordCount = stripMarkup(post.body).split(/\s+/).filter(Boolean).length;

  document.title = title;
  setMetaTag('meta[name="description"]', 'name', 'description', description);
  removeMetaTag('meta[name="robots"]');

  setMetaTag('meta[property="og:title"]', 'property', 'og:title', title);
  setMetaTag('meta[property="og:description"]', 'property', 'og:description', description);
  setMetaTag('meta[property="og:image"]', 'property', 'og:image', imageUrl);
  setMetaTag('meta[property="og:url"]', 'property', 'og:url', pageUrl);
  setMetaTag('meta[property="og:type"]', 'property', 'og:type', 'article');
  setMetaTag('meta[property="og:site_name"]', 'property', 'og:site_name', DEFAULT_SEO.siteName);

  setMetaTag('meta[name="twitter:card"]', 'name', 'twitter:card', 'summary_large_image');
  setMetaTag('meta[name="twitter:title"]', 'name', 'twitter:title', title);
  setMetaTag('meta[name="twitter:description"]', 'name', 'twitter:description', description);
  setMetaTag('meta[name="twitter:image"]', 'name', 'twitter:image', imageUrl);

  setLinkTag('canonical', pageUrl);

  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BlogPosting',
        '@id': `${pageUrl}#article`,
        headline: post.title,
        description,
        image: [imageUrl],
        datePublished: post.published_at || post.created_at,
        dateModified: post.updated_at || post.published_at || post.created_at,
        ...(wordCount > 0 ? { wordCount } : {}),
        ...(post.readingTimeMinutes ? { timeRequired: `PT${post.readingTimeMinutes}M` } : {}),
        ...(post.category ? { articleSection: post.category } : {}),
        ...(post.tags && post.tags.length > 0 ? { keywords: post.tags.join(', ') } : {}),
        author: {
          '@type': 'Organization',
          name: post.authorName || 'Atlas Global Tours Editorial',
          url: origin,
        },
        publisher: getOrganizationSchema(origin),
        mainEntityOfPage: {
          '@type': 'WebPage',
          '@id': pageUrl,
        },
      },
      buildBreadcrumbSchema(origin, [
        { name: 'Home', path: '/' },
        { name: 'Journal & Field Notes', path: '/blog' },
        { name: post.title, path: `/blog/${post.slug}` },
      ]),
    ],
  };

  removeJsonLdScript('page-seo-schema-jsonld');
  removeJsonLdScript('tour-seo-schema-jsonld');
  setJsonLdScript('blog-seo-schema-jsonld', schema);
}

/**
 * Updates SEO meta tags and injects route-level Schema.org JSON-LD for standard pages.
 */
export function updatePageSEO(options: PageSeoOptions) {
  if (typeof document === 'undefined') return;

  const origin = getOrigin();
  const normalizedPath = options.path === '/' ? '/' : options.path.replace(/\/+$/, '');
  const pageUrl = `${origin}${normalizedPath}`;
  const description = clampMetaDescription(options.description, DEFAULT_SEO.description);
  const imageUrl = options.imageUrl || DEFAULT_SEO.imageUrl;

  document.title = options.title;
  setMetaTag('meta[name="description"]', 'name', 'description', description);
  if (options.noindex) {
    setMetaTag('meta[name="robots"]', 'name', 'robots', 'noindex, nofollow');
  } else {
    removeMetaTag('meta[name="robots"]');
  }

  setMetaTag('meta[property="og:title"]', 'property', 'og:title', options.title);
  setMetaTag('meta[property="og:description"]', 'property', 'og:description', description);
  setMetaTag('meta[property="og:image"]', 'property', 'og:image', imageUrl);
  setMetaTag('meta[property="og:url"]', 'property', 'og:url', pageUrl);
  setMetaTag('meta[property="og:type"]', 'property', 'og:type', 'website');
  setMetaTag('meta[property="og:site_name"]', 'property', 'og:site_name', DEFAULT_SEO.siteName);

  setMetaTag('meta[name="twitter:card"]', 'name', 'twitter:card', 'summary_large_image');
  setMetaTag('meta[name="twitter:title"]', 'name', 'twitter:title', options.title);
  setMetaTag('meta[name="twitter:description"]', 'name', 'twitter:description', description);
  setMetaTag('meta[name="twitter:image"]', 'name', 'twitter:image', imageUrl);

  setLinkTag('canonical', pageUrl);

  const webPageNode: Record<string, unknown> = {
    '@type': options.pageType || 'WebPage',
    '@id': `${pageUrl}#webpage`,
    url: pageUrl,
    name: options.title,
    description,
    isPartOf: {
      '@id': `${origin}/#website`,
    },
    about: {
      '@id': `${origin}/#organization`,
    },
  };

  if (options.itemList && options.itemList.length > 0) {
    webPageNode.mainEntity = {
      '@type': 'ItemList',
      numberOfItems: options.itemList.length,
      itemListElement: options.itemList.slice(0, 50).map((item, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: item.name,
        url: item.url.startsWith('http') ? item.url : `${origin}${item.url}`,
      })),
    };
  }

  const graph: object[] = [webPageNode];

  if (options.pageType === 'ContactPage' || options.pageType === 'AboutPage') {
    graph.push(getOrganizationSchema(origin));
  }

  if (options.breadcrumbs && options.breadcrumbs.length > 0) {
    graph.push(buildBreadcrumbSchema(origin, options.breadcrumbs));
  }

  removeJsonLdScript('tour-seo-schema-jsonld');
  removeJsonLdScript('blog-seo-schema-jsonld');
  setJsonLdScript('page-seo-schema-jsonld', {
    '@context': 'https://schema.org',
    '@graph': graph,
  });
}

/**
 * Resets document title and Open Graph / Twitter meta tags back to default brand values
 */
export function resetDefaultSEO() {
  if (typeof document === 'undefined') return;

  const origin = getOrigin();
  document.title = DEFAULT_SEO.title;
  setMetaTag('meta[name="description"]', 'name', 'description', DEFAULT_SEO.description);

  setMetaTag('meta[property="og:title"]', 'property', 'og:title', DEFAULT_SEO.title);
  setMetaTag('meta[property="og:description"]', 'property', 'og:description', DEFAULT_SEO.description);
  setMetaTag('meta[property="og:image"]', 'property', 'og:image', DEFAULT_SEO.imageUrl);
  setMetaTag('meta[property="og:url"]', 'property', 'og:url', origin);
  setMetaTag('meta[property="og:type"]', 'property', 'og:type', 'website');
  setMetaTag('meta[property="og:site_name"]', 'property', 'og:site_name', DEFAULT_SEO.siteName);

  setMetaTag('meta[name="twitter:card"]', 'name', 'twitter:card', 'summary_large_image');
  setMetaTag('meta[name="twitter:title"]', 'name', 'twitter:title', DEFAULT_SEO.title);
  setMetaTag('meta[name="twitter:description"]', 'name', 'twitter:description', DEFAULT_SEO.description);
  setMetaTag('meta[name="twitter:image"]', 'name', 'twitter:image', DEFAULT_SEO.imageUrl);

  setLinkTag('canonical', origin);

  removeJsonLdScript('tour-seo-schema-jsonld');
  removeJsonLdScript('blog-seo-schema-jsonld');
}

/**
 * React hook to synchronize Open Graph, Twitter Card tags, and Schema.org JSON-LD with the currently viewed tour
 */
export function useTourSEO(
  tour: Tour | undefined,
  ratingStats?: { averageRating: number; totalReviews: number },
  faqItems?: SchemaFaqItem[]
) {
  useEffect(() => {
    if (!tour) return;

    updateTourSEO(tour, ratingStats, faqItems);

    return () => {
      resetDefaultSEO();
    };
  }, [tour, ratingStats, faqItems]);
}
