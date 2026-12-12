/**
 * Server-side SEO: canonical host + legacy WordPress redirects, robots.txt,
 * a dynamic sitemap.xml, and per-route <head> injection with correct HTTP
 * status codes so crawlers and link-preview bots get real titles,
 * descriptions, canonicals and structured data without running JavaScript.
 */
import type { Express, NextFunction, Request, Response } from 'express';
import { TOURS_DATA } from '../src/data/toursData.ts';
import type { Tour } from '../src/data/toursData.ts';
import type { JournalPost } from '../src/utils/journalPosts.ts';
import {
  ROUTE_ALIASES,
  STATIC_ROUTES,
  findTourBySlug,
  normalizePath,
  notFoundMeta,
  resolveRouteMeta,
  type RouteMeta,
} from '../src/seo/routeMeta.ts';
import { SITE_NAME, SITE_ORIGIN, TWITTER_HANDLE, absoluteUrl } from '../src/seo/siteConfig.ts';
import { LEGACY_PATH_REDIRECTS, LEGACY_POST_SLUGS, LEGACY_PREFIX_REDIRECTS } from './legacyUrls.ts';
import { CONTENT_SIGNAL, buildLlmsTxt, buildPageDoc, lastmodFor, listPublicPaths } from './agentReady.ts';

export interface SeoDeps {
  getPosts: () => JournalPost[];
  getTours?: () => Tour[];
}

const CANONICAL_HOST = new URL(SITE_ORIGIN).host;

/** Paths the redirect layer must never touch (APIs, Soro connector, Vite dev assets). */
function isExcludedPath(path: string): boolean {
  return (
    path.startsWith('/api/') ||
    path.startsWith('/wp-json/') ||
    path.startsWith('/@') ||
    path.startsWith('/src/') ||
    path.startsWith('/node_modules/') ||
    path.startsWith('/assets/')
  );
}

function hasFileExtension(path: string): boolean {
  return /\.[a-z0-9]{2,5}$/i.test(path);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** JSON for a <script> block: neutralize `</script>` and HTML comment openers. */
function safeJsonForScript(data: object): string {
  return JSON.stringify(data).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
}

/**
 * Resolve where a legacy or alias path should permanently redirect, or null.
 * `rawPath` is the request path as received (may have a trailing slash).
 */
export function resolveRedirect(rawPath: string, deps: SeoDeps): string | null {
  const path = normalizePath(rawPath).toLowerCase();

  if (ROUTE_ALIASES[path]) return ROUTE_ALIASES[path];
  if (LEGACY_PATH_REDIRECTS[path]) return LEGACY_PATH_REDIRECTS[path];

  // WP Travel Engine trips: /trip/<slug>/ → /tours/<slug>
  const trip = path.match(/^\/trip\/([^/]+)$/);
  if (trip) {
    const tours = deps.getTours?.() ?? TOURS_DATA;
    return findTourBySlug(tours, trip[1]) ? `/tours/${trip[1]}` : '/tours';
  }

  for (const [prefix, target] of LEGACY_PREFIX_REDIRECTS) {
    if (path.startsWith(prefix)) return target;
  }

  // WordPress posts lived at the site root: /<slug>/ → /blog/<slug>
  const single = path.match(/^\/([a-z0-9][a-z0-9-]*)$/);
  if (single && !STATIC_ROUTES[path]) {
    const slug = single[1];
    if (LEGACY_POST_SLUGS.has(slug) || deps.getPosts().some((p) => p.slug.toLowerCase() === slug)) {
      return `/blog/${slug}`;
    }
  }

  // Trailing-slash and uppercase variants of real routes → canonical spelling
  const canonical = normalizePath(rawPath);
  if (canonical !== rawPath && rawPath !== '/') return canonical;

  return null;
}

export function registerSeoRedirects(app: Express, deps: SeoDeps, opts: { isProd: boolean }) {
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();

    const query = req.originalUrl.includes('?') ? req.originalUrl.slice(req.originalUrl.indexOf('?')) : '';

    // www → bare domain (production only; dev/staging hosts are left alone)
    const host = (req.headers.host || '').toLowerCase();
    if (opts.isProd && host === `www.${CANONICAL_HOST}`) {
      res.redirect(301, `${SITE_ORIGIN}${req.path}${query}`);
      return;
    }

    if (isExcludedPath(req.path)) return next();
    // Files are left alone except known legacy/alias names (wp-sitemap.xml, sitemap.html).
    const lower = req.path.toLowerCase();
    if (hasFileExtension(req.path) && !LEGACY_PATH_REDIRECTS[lower] && !ROUTE_ALIASES[lower]) return next();

    const target = resolveRedirect(req.path, deps);
    if (target && target !== req.path) {
      res.redirect(301, `${target}${query}`);
      return;
    }
    next();
  });
}

export function buildRobotsTxt(): string {
  return [
    '# Content Signals (https://contentsignals.org): search indexing and live AI',
    '# answers may use this content; AI model training may not.',
    'User-agent: *',
    `Content-Signal: ${CONTENT_SIGNAL}`,
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /operations',
    'Disallow: /account',
    'Disallow: /api/',
    '',
    `Sitemap: ${absoluteUrl('/sitemap.xml')}`,
    '',
    `# Site summary for AI agents: ${absoluteUrl('/llms.txt')}`,
    '',
  ].join('\n');
}

/** Every indexable URL with a <lastmod> date (see lastmodFor in agentReady.ts). */
export function buildSitemapXml(deps: SeoDeps): string {
  const body = listPublicPaths(deps)
    .map(
      (path) =>
        `  <url>\n    <loc>${escapeHtml(absoluteUrl(path))}</loc>\n    <lastmod>${lastmodFor(path, deps)}</lastmod>\n  </url>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}

/** True when the client prefers Markdown over HTML (e.g. `Accept: text/markdown`). */
export function wantsMarkdown(accept: string | undefined): boolean {
  if (!accept) return false;
  const quality = (type: string) => {
    for (const part of accept.toLowerCase().split(',')) {
      const [mime, ...params] = part.trim().split(';');
      if (mime.trim() !== type) continue;
      const q = params.map((p) => p.trim()).find((p) => p.startsWith('q='));
      return q ? Number(q.slice(2)) || 0 : 1;
    }
    return -1;
  };
  const md = quality('text/markdown');
  return md > 0 && md >= quality('text/html');
}

function sendMarkdown(res: Response, markdown: string, canonicalPath: string) {
  res
    .type('text/markdown; charset=utf-8')
    .set('Vary', 'Accept')
    .set('Cache-Control', 'public, max-age=300')
    .set('X-Robots-Tag', 'noindex')
    .set('Link', `<${absoluteUrl(canonicalPath)}>; rel="canonical"`)
    .send(markdown);
}

export function registerSeoFileRoutes(app: Express, deps: SeoDeps) {
  app.get('/robots.txt', (_req, res) => {
    res.type('text/plain').set('Cache-Control', 'public, max-age=3600').send(buildRobotsTxt());
  });
  app.get('/sitemap.xml', (_req, res) => {
    res.type('application/xml').set('Cache-Control', 'public, max-age=3600').send(buildSitemapXml(deps));
  });
  app.get('/llms.txt', (_req, res) => {
    res.type('text/plain; charset=utf-8').set('Cache-Control', 'public, max-age=3600').send(buildLlmsTxt(deps));
  });

  // Markdown for agents: `/<path>.md` (homepage: `/index.md`), or any page
  // requested with `Accept: text/markdown`.
  app.get(/\.md$/, (req, res, next) => {
    const pagePath = req.path === '/index.md' ? '/' : req.path.slice(0, -3);
    const doc = buildPageDoc(pagePath, deps);
    if (!doc) return next();
    sendMarkdown(res, doc.markdown, doc.path);
  });
  app.use((req: Request, res: Response, next: NextFunction) => {
    if ((req.method !== 'GET' && req.method !== 'HEAD') || isExcludedPath(req.path) || hasFileExtension(req.path)) {
      return next();
    }
    if (!wantsMarkdown(req.headers.accept)) {
      res.vary('Accept');
      return next();
    }
    const doc = buildPageDoc(req.path, deps);
    if (!doc) return next();
    sendMarkdown(res, doc.markdown, doc.path);
  });
}

export function getRouteMetaForRequest(pathname: string, deps: SeoDeps): RouteMeta {
  const meta = resolveRouteMeta(pathname, {
    tours: deps.getTours?.() ?? TOURS_DATA,
    posts: deps.getPosts(),
  });
  // The server has the full post list, so an unknown blog slug is a real 404.
  return meta ?? notFoundMeta();
}

/** Remove the template's default SEO tags so route-specific ones can replace them. */
function stripDefaultHeadTags(html: string): string {
  return html
    .replace(/<title>[\s\S]*?<\/title>\s*/i, '')
    .replace(/<meta\s+name="description"[^>]*>\s*/gi, '')
    .replace(/<meta\s+name="robots"[^>]*>\s*/gi, '')
    .replace(/<meta\s+property="og:[^"]*"[^>]*>\s*/gi, '')
    .replace(/<meta\s+name="twitter:[^"]*"[^>]*>\s*/gi, '')
    .replace(/<link\s+rel="canonical"[^>]*>\s*/gi, '')
    .replace(/<script\s+id="atlas-base-schema-jsonld"[\s\S]*?<\/script>\s*/gi, '')
    .replace(/<script\s+type="application\/ld\+json"\s+data-seo-jsonld>[\s\S]*?<\/script>\s*/gi, '')
    .replace(/<!--\s*(OpenGraph Social Cards|Twitter \/ X Social Cards)\s*-->\s*/gi, '');
}

export function renderHeadTags(meta: RouteMeta): string {
  const e = escapeHtml;
  const tags = [
    `<title>${e(meta.title)}</title>`,
    `<meta name="description" content="${e(meta.description)}" />`,
    meta.noindex ? '<meta name="robots" content="noindex, follow" />' : '',
    meta.canonical ? `<link rel="canonical" href="${e(meta.canonical)}" />` : '',
    `<meta property="og:type" content="${meta.ogType}" />`,
    `<meta property="og:site_name" content="${e(SITE_NAME)}" />`,
    '<meta property="og:locale" content="en_US" />',
    `<meta property="og:title" content="${e(meta.title)}" />`,
    `<meta property="og:description" content="${e(meta.description)}" />`,
    meta.canonical ? `<meta property="og:url" content="${e(meta.canonical)}" />` : '',
    `<meta property="og:image" content="${e(meta.image)}" />`,
    `<meta property="og:image:alt" content="${e(meta.imageAlt)}" />`,
    '<meta name="twitter:card" content="summary_large_image" />',
    `<meta name="twitter:site" content="${e(TWITTER_HANDLE)}" />`,
    `<meta name="twitter:title" content="${e(meta.title)}" />`,
    `<meta name="twitter:description" content="${e(meta.description)}" />`,
    `<meta name="twitter:image" content="${e(meta.image)}" />`,
    `<meta name="twitter:image:alt" content="${e(meta.imageAlt)}" />`,
    ...meta.jsonLd.map((s) => `<script type="application/ld+json" data-seo-jsonld>${safeJsonForScript(s)}</script>`),
  ];
  return tags.filter(Boolean).map((t) => `    ${t}`).join('\n');
}

export function injectRouteMeta(templateHtml: string, meta: RouteMeta): string {
  const html = stripDefaultHeadTags(templateHtml);
  const tags = `\n${renderHeadTags(meta)}\n`;
  const viewport = html.match(/<meta\s+name="viewport"[^>]*>/i);
  if (viewport && viewport.index !== undefined) {
    const at = viewport.index + viewport[0].length;
    return html.slice(0, at) + tags + html.slice(at);
  }
  return html.replace(/<\/head>/i, `${tags}</head>`);
}
