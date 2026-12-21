/**
 * Server-side SEO: canonical host + legacy WordPress redirects, robots.txt,
 * a dynamic sitemap.xml, and per-route <head> injection with correct HTTP
 * status codes so crawlers and link-preview bots get real titles,
 * descriptions, canonicals and structured data without running JavaScript.
 */
import {
  PINTEREST_BULK_PINS_PATH,
  PINTEREST_CATALOG_PATH,
  buildPinterestBulkPinsCsv,
  buildPinterestCatalogCsv,
} from './pinterestCatalog.ts';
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
import {
  SHARE_IMAGE_ALT,
  SHARE_IMAGE_HEIGHT,
  SHARE_IMAGE_PATH,
  SHARE_IMAGE_WIDTH,
  SITE_NAME,
  SITE_ORIGIN,
  TWITTER_HANDLE,
  absoluteUrl,
} from '../src/seo/siteConfig.ts';
import {
  API_CATALOG_CONTENT_TYPE,
  API_CATALOG_PATH,
  HOME_LINK_HEADER,
  buildApiCatalog,
  buildHomeMarkdown,
  buildLlmsTxt,
  buildRobotsTxt as buildAgentRobotsTxt,
  buildSitemapXml as buildAgentSitemapXml,
  type AgentFileInput,
} from './agentFiles.ts';
import { AGENT_SKILLS_INDEX_PATH, buildAgentSkillsIndex, loadAgentSkills } from './agentSkills.ts';
import { ARD_MANIFEST_PATHS, buildArdManifest } from './ardManifest.ts';
import { buildPageMarkdown } from './pageMarkdown.ts';
import { LEGACY_PATH_REDIRECTS, LEGACY_POST_SLUGS, LEGACY_PREFIX_REDIRECTS } from './legacyUrls.ts';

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

function agentInput(deps: SeoDeps): AgentFileInput {
  return { tours: deps.getTours?.() ?? TOURS_DATA, posts: deps.getPosts() };
}

export function buildRobotsTxt(): string {
  return buildAgentRobotsTxt();
}

export function buildSitemapXml(deps: SeoDeps): string {
  return buildAgentSitemapXml(agentInput(deps));
}

/** True when the client prefers Markdown (e.g. `Accept: text/markdown`). */
function wantsMarkdown(req: Request): boolean {
  return /\btext\/markdown\b/i.test(req.get('accept') || '');
}

export function registerSeoFileRoutes(app: Express, deps: SeoDeps) {
  const cache = 'public, max-age=3600';
  app.get('/robots.txt', (_req, res) => {
    res.type('text/plain').set('Cache-Control', cache).send(buildRobotsTxt());
  });
  // RFC 9727 API catalog (GET and HEAD; Express answers HEAD from the GET route).
  app.get(API_CATALOG_PATH, (_req, res) => {
    res
      .set('Content-Type', API_CATALOG_CONTENT_TYPE)
      .set('Access-Control-Allow-Origin', '*')
      .set('Cache-Control', cache)
      .send(`${JSON.stringify(buildApiCatalog(), null, 2)}\n`);
  });
  // Agent Skills discovery index and the SKILL.md files it lists (read once at startup).
  const agentSkills = loadAgentSkills();
  const agentSkillsIndex = `${JSON.stringify(buildAgentSkillsIndex(agentSkills), null, 2)}\n`;
  app.get(AGENT_SKILLS_INDEX_PATH, (_req, res) => {
    res
      .set('Content-Type', 'application/json; charset=utf-8')
      .set('Access-Control-Allow-Origin', '*')
      .set('Cache-Control', cache)
      .send(agentSkillsIndex);
  });
  for (const skill of agentSkills) {
    app.get(skill.path, (_req, res) => {
      res
        .set('Content-Type', 'text/markdown; charset=utf-8')
        .set('Access-Control-Allow-Origin', '*')
        .set('Cache-Control', cache)
        .send(skill.content);
    });
  }
  // ARD manifest (current and predecessor paths, same document).
  const ardManifest = `${JSON.stringify(buildArdManifest(agentSkills), null, 2)}\n`;
  app.get([...ARD_MANIFEST_PATHS], (_req, res) => {
    res
      .set('Content-Type', 'application/json; charset=utf-8')
      .set('Access-Control-Allow-Origin', '*')
      .set('Cache-Control', cache)
      .send(ardManifest);
  });
  app.get('/sitemap.xml', (_req, res) => {
    res.type('application/xml').set('Cache-Control', cache).send(buildSitemapXml(deps));
  });
  app.get(PINTEREST_CATALOG_PATH, (_req, res) => {
    res.type('text/csv; charset=utf-8').set('Cache-Control', cache).send(buildPinterestCatalogCsv(agentInput(deps).tours));
  });
  app.get(PINTEREST_BULK_PINS_PATH, (_req, res) => {
    res.type('text/csv; charset=utf-8').set('Cache-Control', cache).send(buildPinterestBulkPinsCsv(agentInput(deps).tours));
  });
  app.get('/llms.txt', (_req, res) => {
    res.type('text/plain; charset=utf-8').set('Cache-Control', cache).send(buildLlmsTxt(agentInput(deps)));
  });
  const sendHomeMarkdown = (_req: Request, res: Response) => {
    res
      .set('Content-Type', 'text/markdown; charset=utf-8')
      .set('Cache-Control', cache)
      .set('Vary', 'Accept')
      .set('Link', HOME_LINK_HEADER)
      .send(buildHomeMarkdown(agentInput(deps)));
  };
  app.get('/index.md', sendHomeMarkdown);
  app.get(['/', '/index.html'], (req: Request, res: Response, next: NextFunction) => {
    res.vary('Accept');
    res.set('Link', HOME_LINK_HEADER);
    if (wantsMarkdown(req)) sendHomeMarkdown(req, res);
    else next();
  });
  // Every other page: <page>.md, or the page URL with Accept: text/markdown.
  const sendPageMarkdown = (path: string, res: Response): boolean => {
    const markdown = buildPageMarkdown(path, { tours: deps.getTours?.() ?? TOURS_DATA, posts: deps.getPosts() });
    if (markdown === null) return false;
    res
      .set('Content-Type', 'text/markdown; charset=utf-8')
      .set('Cache-Control', cache)
      .set('Vary', 'Accept')
      .set('Link', `<${absoluteUrl(normalizePath(path))}>; rel="canonical"`)
      .send(markdown);
    return true;
  };
  app.get(/^\/.+\.md$/, (req: Request, res: Response, next: NextFunction) => {
    if (!sendPageMarkdown(req.path.slice(0, -3), res)) next();
  });
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    if (req.path === '/' || /\.[a-z0-9]+$/i.test(req.path) || req.path.startsWith('/api/')) return next();
    res.vary('Accept');
    if (wantsMarkdown(req) && sendPageMarkdown(req.path, res)) return;
    next();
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
    .replace(/<!--\s*(OpenGraph Social Cards|Twitter \/ X Social Cards)\s*-->\s*/gi, '');
}

export function renderHeadTags(meta: RouteMeta): string {
  const e = escapeHtml;
  const pageImage = meta.shareImage;
  const shareImage = pageImage ? pageImage.url : absoluteUrl(SHARE_IMAGE_PATH);
  const shareAlt = pageImage ? pageImage.alt : SHARE_IMAGE_ALT;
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
    `<meta property="og:image" content="${e(shareImage)}" />`,
    // Type and size are known only for the logo card; page photos vary.
    pageImage ? '' : '<meta property="og:image:type" content="image/png" />',
    pageImage ? '' : `<meta property="og:image:width" content="${SHARE_IMAGE_WIDTH}" />`,
    pageImage ? '' : `<meta property="og:image:height" content="${SHARE_IMAGE_HEIGHT}" />`,
    `<meta property="og:image:alt" content="${e(shareAlt)}" />`,
    '<meta name="twitter:card" content="summary_large_image" />',
    `<meta name="twitter:site" content="${e(TWITTER_HANDLE)}" />`,
    `<meta name="twitter:title" content="${e(meta.title)}" />`,
    `<meta name="twitter:description" content="${e(meta.description)}" />`,
    `<meta name="twitter:image" content="${e(shareImage)}" />`,
    `<meta name="twitter:image:alt" content="${e(shareAlt)}" />`,
    ...meta.jsonLd.map((s) => `<script type="application/ld+json" data-seo-jsonld>${safeJsonForScript(s)}</script>`),
  ];
  return tags.filter(Boolean).map((t) => `    ${t}`).join('\n');
}

/** True when the route's own JSON-LD already describes the organization. */
function describesOrganization(meta: RouteMeta): boolean {
  return meta.jsonLd.some((node) => (node as { '@id'?: string })['@id'] === `${SITE_ORIGIN}/#organization`);
}

export function injectRouteMeta(templateHtml: string, meta: RouteMeta): string {
  let html = stripDefaultHeadTags(templateHtml);
  // The template's fallback Organization/WebSite graph would duplicate the
  // route's own nodes (homepage), so drop it there.
  if (describesOrganization(meta)) {
    html = html.replace(/<script\s+id="atlas-base-schema-jsonld"[^>]*>[\s\S]*?<\/script>\s*/i, '');
  }
  const tags = `\n${renderHeadTags(meta)}\n`;
  const viewport = html.match(/<meta\s+name="viewport"[^>]*>/i);
  if (viewport && viewport.index !== undefined) {
    const at = viewport.index + viewport[0].length;
    return html.slice(0, at) + tags + html.slice(at);
  }
  return html.replace(/<\/head>/i, `${tags}</head>`);
}
