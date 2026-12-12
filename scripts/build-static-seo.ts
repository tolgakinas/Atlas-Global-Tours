/**
 * Post-build step for static hosting (Hostinger serves `dist/` as plain files,
 * without server.ts). Writes into dist/:
 *
 *   robots.txt, sitemap.xml, llms.txt
 *   index.html + <path>.html   every public page with its own <head> tags,
 *                              JSON-LD and a crawler-visible <h1> and summary
 *   index.md + <path>.md       Markdown version of every public page
 *   app-shell.html             SPA fallback for any other client route
 *   .htaccess                  rewrites: www → bare domain, legacy WordPress
 *                              redirects, Markdown for `Accept: text/markdown`,
 *                              prerendered pages, then the SPA fallback
 *
 * Run after `vite build`: `tsx scripts/build-static-seo.ts`.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { TOURS_DATA } from '../src/data/toursData.ts';
import { ROUTE_ALIASES, STATIC_ROUTES, notFoundMeta } from '../src/seo/routeMeta.ts';
import { SITE_ORIGIN } from '../src/seo/siteConfig.ts';
import { getPublishedJournalPostsForSeo } from '../server/journalStore.ts';
import { LEGACY_PATH_REDIRECTS, LEGACY_POST_SLUGS, LEGACY_PREFIX_REDIRECTS } from '../server/legacyUrls.ts';
import {
  buildRobotsTxt,
  buildSitemapXml,
  getRouteMetaForRequest,
  injectRouteMeta,
  type SeoDeps,
} from '../server/seo.ts';
import { buildLlmsTxt, buildPageDoc, injectBodyFallback, listPublicPaths } from '../server/agentReady.ts';
import {
  MCP_INSTRUCTIONS,
  MCP_PROTOCOL_VERSIONS,
  MCP_SERVER_INFO,
  MCP_TOOLS,
  buildCatalog,
  buildServerCard,
} from '../server/mcp.ts';
import { CONTACT_EMAIL } from '../src/seo/siteConfig.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const templatePath = path.join(dist, 'index.html');

if (!fs.existsSync(templatePath)) {
  console.error('dist/index.html not found: run `vite build` first.');
  process.exit(1);
}

// Re-runs must start from the unprocessed template: once this script has run,
// index.html is the prerendered homepage and app-shell.html the clean shell.
const shellPath = path.join(dist, 'app-shell.html');
const template = fs.readFileSync(
  fs.existsSync(shellPath) && fs.readFileSync(templatePath, 'utf8').includes('data-prerender') ? shellPath : templatePath,
  'utf8'
);
const deps: SeoDeps = { getPosts: getPublishedJournalPostsForSeo, getTours: () => TOURS_DATA };

function write(rel: string, content: string) {
  const file = path.join(dist, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}

/** `/` → `index`, `/tours/x` → `tours/x` */
function fileBase(p: string): string {
  return p === '/' ? 'index' : p.replace(/^\//, '');
}

// Public pages: HTML with route meta + body fallback, and Markdown.
const publicPaths = listPublicPaths(deps);
let pages = 0;
for (const p of publicPaths) {
  const meta = getRouteMetaForRequest(p, deps);
  const doc = buildPageDoc(p, deps);
  if (meta.status !== 200 || !doc) {
    console.warn(`skip ${p}: no page content`);
    continue;
  }
  write(`${fileBase(p)}.html`, injectBodyFallback(injectRouteMeta(template, meta), doc));
  write(`${fileBase(p)}.md`, doc.markdown);
  pages++;
}

// Utility pages (login, account, admin…): own title, noindex, no body content.
for (const [p, route] of Object.entries(STATIC_ROUTES)) {
  if (!route.noindex) continue;
  write(`${fileBase(p)}.html`, injectRouteMeta(template, getRouteMetaForRequest(p, deps)));
}

// Any other client route (e.g. /tours/<slug>/book): app shell, noindex, no canonical.
write(
  'app-shell.html',
  injectRouteMeta(template, {
    ...notFoundMeta(),
    status: 200,
    title: STATIC_ROUTES['/'].title,
    description: STATIC_ROUTES['/'].description,
  })
);

write('robots.txt', buildRobotsTxt());
write('sitemap.xml', buildSitemapXml(deps));
write('llms.txt', buildLlmsTxt(deps));
write('.htaccess', buildHtaccess());

// MCP server for static hosting: mcp.php (copied from public/) reads these.
write('.well-known/mcp/server-card.json', `${JSON.stringify(buildServerCard(), null, 2)}\n`);
write(
  'mcp-data/server.json',
  JSON.stringify({
    serverInfo: { ...MCP_SERVER_INFO, websiteUrl: `${SITE_ORIGIN}/` },
    protocolVersions: MCP_PROTOCOL_VERSIONS,
    instructions: MCP_INSTRUCTIONS,
    contactEmail: CONTACT_EMAIL,
    tools: MCP_TOOLS,
  })
);
write('mcp-data/catalog.json', JSON.stringify(buildCatalog(TOURS_DATA)));

console.log(`static SEO: ${pages} pages (HTML + Markdown), robots.txt, sitemap.xml, llms.txt, .htaccess, MCP server data`);

// ---------------------------------------------------------------------------

function rx(p: string): string {
  return p.replace(/^\//, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildHtaccess(): string {
  const host = new URL(SITE_ORIGIN).host;
  const redirects = new Map<string, string>();
  for (const [from, to] of Object.entries({ ...LEGACY_PATH_REDIRECTS, ...ROUTE_ALIASES })) redirects.set(from, to);
  const postSlugs = new Set([...LEGACY_POST_SLUGS, ...deps.getPosts().map((p) => p.slug.toLowerCase())]);
  for (const slug of postSlugs) {
    if (!STATIC_ROUTES[`/${slug}`] && !redirects.has(`/${slug}`)) redirects.set(`/${slug}`, `/blog/${slug}`);
  }
  const tourSlugs = new Set(TOURS_DATA.filter((t) => t.is_published !== false).map((t) => t.slug));

  const lines = [
    '# Generated by scripts/build-static-seo.ts: edit that script, not this file.',
    'Options -MultiViews -Indexes',
    'DirectoryIndex index.html',
    // /tours is both a page (tours.html) and a folder (tours/<slug>.html):
    // don't let mod_dir redirect it to /tours/.
    'DirectorySlash Off',
    '',
    'AddType "text/markdown; charset=utf-8" .md',
    'AddType "text/plain; charset=utf-8" .txt',
    '',
    '<IfModule mod_headers.c>',
    '  <FilesMatch "\\.(html|md)$">',
    '    Header set Cache-Control "no-cache"',
    '    Header merge Vary "Accept"',
    '  </FilesMatch>',
    '  <FilesMatch "\\.md$">',
    '    Header set X-Robots-Tag "noindex"',
    '  </FilesMatch>',
    '  <FilesMatch "^server-card\\.json$">',
    '    Header set Access-Control-Allow-Origin "*"',
    '    Header set Cache-Control "public, max-age=3600"',
    '  </FilesMatch>',
    '  <FilesMatch "^app-shell\\.html$">',
    '    Header set X-Robots-Tag "noindex"',
    '  </FilesMatch>',
    '</IfModule>',
    '',
    'RewriteEngine On',
    '',
    '# Rules below apply to the original request only: after an internal',
    '# rewrite (e.g. /sitemap → sitemap.html) serve the file as is.',
    'RewriteCond %{ENV:REDIRECT_STATUS} 200',
    'RewriteRule ^ - [L]',
    '',
    '# MCP server (mcp.php); its data files are not served directly',
    'RewriteRule ^mcp/?$ /mcp.php [L]',
    'RewriteRule ^mcp-data/ - [F,L]',
    '',
    '# Canonical host',
    `RewriteCond %{HTTP_HOST} ^www\\.${rx(host)}$ [NC]`,
    `RewriteRule ^(.*)$ ${SITE_ORIGIN}/$1 [R=301,L]`,
    '',
    '# Legacy WordPress URLs and route aliases',
    ...[...redirects].map(([from, to]) => `RewriteRule ^${rx(from)}/?$ ${to} [R=301,L,NC]`),
    ...[...tourSlugs].map((slug) => `RewriteRule ^trip/${rx(slug)}/?$ /tours/${slug} [R=301,L,NC]`),
    'RewriteRule ^trip/ /tours [R=301,L,NC]',
    ...LEGACY_PREFIX_REDIRECTS.map(([prefix, to]) => `RewriteRule ^${rx(prefix)} ${to} [R=301,L,NC]`),
    '',
    '# Trailing slash → canonical path',
    'RewriteRule ^(.+)/$ /$1 [R=301,L]',
    '',
    '# Markdown for agents that ask for it',
    'RewriteCond %{HTTP_ACCEPT} text/markdown [NC]',
    'RewriteRule ^$ /index.md [L]',
    'RewriteCond %{HTTP_ACCEPT} text/markdown [NC]',
    'RewriteCond %{DOCUMENT_ROOT}/$1.md -f',
    'RewriteRule ^(.+)$ /$1.md [L]',
    '',
    '# Prerendered pages',
    'RewriteRule ^$ /index.html [L]',
    '# (match the whole URL path: /tours/x/book must not pick up tours/x.html)',
    'RewriteCond %{REQUEST_FILENAME} !-f',
    'RewriteCond %{DOCUMENT_ROOT}/$1.html -f',
    'RewriteRule ^(.+)$ /$1.html [L]',
    '',
    '# Everything else: the single-page app',
    'RewriteCond %{REQUEST_FILENAME} !-f',
    'RewriteRule ^ /app-shell.html [L]',
    '',
  ];
  return lines.join('\n');
}
