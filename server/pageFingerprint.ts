/**
 * Content fingerprints for src/data/pageDates.json (see src/seo/pageDates.ts).
 *
 * A page's fingerprint covers what a reader or crawler sees change:
 * - its no-JS content (tour text, itinerary, destination guide, page lists);
 * - its title and meta description;
 * - for pages written as React components (About, Contact, policies...), the
 *   component's source file.
 * Upcoming departures are left out: that list shrinks every day as dates pass,
 * which is not a content change. So are the "Updated" dates shown on pages.
 */
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { resolveRouteMeta } from '../src/seo/routeMeta.ts';
import { PAGE_DATES } from '../src/seo/pageDates.ts';
import { routeContentHtml, staticRoutePaths, type StaticSiteInput } from './staticSite.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Pages whose visible content is mostly in a React component rather than in data. */
export const PAGE_SOURCE_FILES: Record<string, string[]> = {
  '/': ['src/pages/HomePage.tsx'],
  '/about': ['src/pages/AboutPage.tsx', 'src/components/SocialLinksCard.tsx'],
  '/contact': ['src/pages/ContactPage.tsx'],
  '/advisor': ['src/pages/AdvisorPage.tsx'],
  '/terms': ['src/pages/PoliciesPage.tsx'],
  '/privacy': ['src/pages/PoliciesPage.tsx'],
  '/modern-slavery-act': ['src/pages/PoliciesPage.tsx'],
  '/sustainable-tourism': ['src/pages/PoliciesPage.tsx'],
  '/responsible-travel': ['src/pages/PoliciesPage.tsx'],
  '/atlas-cares': ['src/pages/PoliciesPage.tsx'],
  '/balkans-tours': ['src/pages/LandingPage.tsx'],
  '/north-africa-tours': ['src/pages/LandingPage.tsx'],
  '/solo-travel-tours-for-women': ['src/pages/LandingPage.tsx'],
  '/gobekli-tepe-tours': ['src/pages/LandingPage.tsx'],
  '/turkey-train-tours': ['src/pages/LandingPage.tsx'],
  '/seven-churches-tours': ['src/pages/LandingPage.tsx'],
};

const DEPARTURES_RE = /<section><h2>Upcoming departures<\/h2>[\s\S]*?<\/section>/g;
/** Dates shown on pages ("Updated ...") come from pageDates.json itself, so they are not content. */
const TIME_RE = /<time\b[^>]*>[\s\S]*?<\/time>/g;

function readSource(rel: string): string {
  try {
    return fs.readFileSync(path.join(ROOT, rel), 'utf8');
  } catch {
    return '';
  }
}

export function pageFingerprint(routePath: string, input: StaticSiteInput): string {
  const meta = resolveRouteMeta(routePath, { tours: input.tours, posts: input.posts });
  const content = routeContentHtml(routePath, input).replace(DEPARTURES_RE, '').replace(TIME_RE, '');
  const sources = (PAGE_SOURCE_FILES[routePath] || []).map(readSource).join('\n');
  return crypto
    .createHash('sha256')
    .update(`${meta?.title ?? ''}\n${meta?.description ?? ''}\n${content}\n${sources}`)
    .digest('hex')
    .slice(0, 16);
}

/** Pages tracked in pageDates.json: every indexable page except journal posts, which carry their own dates. */
export function trackedPagePaths(input: StaticSiteInput): string[] {
  return staticRoutePaths(input).filter((p) => {
    // /news changes daily via the news bot; its sitemap date is the feed's last update.
    if (p.startsWith('/blog/') || p.endsWith('/book') || p === '/news') return false;
    const meta = resolveRouteMeta(p, { tours: input.tours, posts: input.posts });
    return !!meta && meta.status === 200 && !meta.noindex;
  });
}

/** Tracked pages whose content no longer matches the fingerprint recorded with their date. */
export function stalePagePaths(input: StaticSiteInput): string[] {
  return trackedPagePaths(input).filter((p) => PAGE_DATES[p]?.hash !== pageFingerprint(p, input));
}
