import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import fs from 'fs';
import { buildPaymentDataPhp } from './server/paymentData';
import {defineConfig, Plugin} from 'vite';
import {TOURS_DATA} from './src/data/toursData.ts';
import {
  buildApiCatalog,
  buildHomeMarkdown,
  buildHtaccess,
  buildLlmsTxt,
  buildRobotsTxt,
  buildSitemapXml,
} from './server/agentFiles.ts';
import {buildPinterestBulkPinsCsv, buildPinterestCatalogCsv} from './server/pinterestCatalog.ts';
import {buildMcpServerCard, buildStaticMcpBundle} from './server/mcpServer.ts';
import {AGENT_SKILLS_BASE_PATH, buildAgentSkillsIndex, loadAgentSkills} from './server/agentSkills.ts';
import {ARD_MANIFEST_PATHS, buildArdManifest} from './server/ardManifest.ts';
import {buildPageMarkdown, markdownFileName} from './server/pageMarkdown.ts';
import {buildRedirectRules, renderStaticPage, routeFileName, staticRoutePaths} from './server/staticSite.ts';
import {staticSiteInput} from './server/siteInput.ts';
import {stalePagePaths} from './server/pageFingerprint.ts';
import {staleTourSlugs} from './server/tourContentDates.ts';
import {itineraryIssues} from './server/itineraryCheck.ts';
import {ensureGoogleTagInDist, withGoogleTag} from './server/googleTag.ts';
import {toJournalSummary, type JournalPost} from './src/utils/journalPosts.ts';
import {journalPostsByTour} from './src/utils/tourJournal.ts';

/**
 * The live site is a static deployment of dist/ (no Express), so the files the
 * server would generate on request are written into dist/ at build time.
 */
function agentFilesPlugin(): Plugin {
  let outDir = 'dist';
  return {
    name: 'agent-files',
    apply: 'build',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const input = staticSiteInput();
      const {posts} = input;
      const write = (name: string, content: string) => {
        const file = path.join(outDir, name);
        fs.mkdirSync(path.dirname(file), {recursive: true});
        fs.writeFileSync(file, content, 'utf8');
      };

      // Prerendered routes (with their own <head> and a no-JS body) and the 404 page.
      const template = fs.readFileSync(path.join(outDir, 'index.html'), 'utf8');
      for (const route of staticRoutePaths(input)) {
        write(routeFileName(route), renderStaticPage(template, route, input));
      }
      write('404.html', renderStaticPage(template, null, input));

      // Journal data for the client (src/utils/journalData.ts): the same JSON the
      // Express /api/journal routes return, since the static host has no API.
      const journal = (posts as JournalPost[])
        .slice()
        .sort((a, b) => (b.published_at || '').localeCompare(a.published_at || ''));
      const tagCounts: Record<string, number> = {};
      for (const p of journal) for (const t of p.tags || []) tagCounts[t] = (tagCounts[t] || 0) + 1;
      write(
        'journal-data/posts.json',
        JSON.stringify({
          ok: true,
          total: journal.length,
          totalPublished: journal.length,
          lastSyncedAt: null,
          tagCounts,
          posts: journal.map(toJournalSummary),
        })
      );
      for (const post of journal) {
        const related = journal
          .filter((p) => p.slug !== post.slug)
          .map((p) => ({p, overlap: (p.tags || []).filter((t) => (post.tags || []).includes(t)).length}))
          .sort((a, b) => b.overlap - a.overlap)
          .slice(0, 3)
          .map(({p}) => toJournalSummary(p));
        write(`journal-data/posts/${post.slug}.json`, JSON.stringify({ok: true, post, related}));
      }

      // Journal posts to link from each tour page (src/utils/tourJournal.ts),
      // keyed by tour slug; the tour page reads it (fetchTourJournalLinks).
      write('journal-data/tour-posts.json', JSON.stringify(journalPostsByTour(input.tours, posts)));

      // GET /api/db/bootstrap (rewritten here by .htaccess): what the Express
      // route returns to an anonymous visitor with nothing stored, since the
      // static host has no database.
      write(
        'api-data/bootstrap.json',
        JSON.stringify({
          ok: true,
          user: null,
          siteContent: null,
          tourOverrides: [],
          departures: [],
          reviews: [],
          bookings: [],
          inquiries: [],
          guides: [],
          advisors: [],
        })
      );

      // Markdown version of every page (the homepage's is index.md, below).
      for (const route of staticRoutePaths(input)) {
        const markdown = buildPageMarkdown(route, input);
        if (markdown !== null) write(markdownFileName(route), markdown);
      }

      write('robots.txt', buildRobotsTxt());
      write('sitemap.xml', buildSitemapXml(input));
      write('pinterest-catalog.csv', buildPinterestCatalogCsv(input.tours));
      write('pinterest-bulk-pins.csv', buildPinterestBulkPinsCsv(input.tours));
      const stale = stalePagePaths(input);
      if (stale.length) {
        console.warn(
          `[seo] ${stale.length} page(s) changed since their date in src/data/pageDates.json; run "npm run seo:dates" and commit: ${stale.slice(0, 10).join(', ')}${stale.length > 10 ? ', ...' : ''}`
        );
      }
      const staleTours = staleTourSlugs(input.tours);
      if (staleTours.length) {
        console.warn(
          `[seo] ${staleTours.length} tour(s) changed since their date in src/data/tourContentDates.json; run "npm run seo:dates" and commit: ${staleTours.slice(0, 10).join(', ')}${staleTours.length > 10 ? ', ...' : ''}`
        );
      }
      const badStops = itineraryIssues(input.tours);
      if (badStops.length) {
        console.warn(
          `[itinerary] ${badStops.length} placeholder stop(s) in src/data/toursData.ts daysList; give each a real title and body:`
        );
        for (const issue of badStops.slice(0, 20)) {
          console.warn(`  ${issue.slug} stop ${issue.day} "${issue.title.slice(0, 60)}": ${issue.problems.join(', ')}`);
        }
        if (badStops.length > 20) console.warn(`  ... and ${badStops.length - 20} more`);
      }
      write('llms.txt', buildLlmsTxt(input));
      write('index.md', buildHomeMarkdown(input));
      write('.htaccess', buildHtaccess(buildRedirectRules(input)));

      // MCP: server card (SEP-1649) + the PHP endpoint and the catalogue it serves.
      write('.well-known/mcp/server-card.json', `${JSON.stringify(buildMcpServerCard(), null, 2)}\n`);
      // RFC 9727 API catalog, advertised from the homepage Link header.
      write('.well-known/api-catalog', `${JSON.stringify(buildApiCatalog(), null, 2)}\n`);

      // Agent Skills discovery (RFC v0.2.0): each SKILL.md plus an index with its SHA-256.
      const skills = loadAgentSkills();
      for (const skill of skills) write(skill.path.slice(1), skill.content.toString('utf8'));
      write(`${AGENT_SKILLS_BASE_PATH.slice(1)}/index.json`, `${JSON.stringify(buildAgentSkillsIndex(skills), null, 2)}\n`);
      // ARD manifest at the current and the predecessor well-known paths.
      const ardManifest = `${JSON.stringify(buildArdManifest(skills), null, 2)}\n`;
      for (const ardPath of ARD_MANIFEST_PATHS) write(ardPath.slice(1), ardManifest);
      // Any agent may fetch these cross-origin.
      write(
        `${AGENT_SKILLS_BASE_PATH.slice(1)}/.htaccess`,
        '<IfModule mod_headers.c>\n  Header set Access-Control-Allow-Origin "*"\n</IfModule>\n'
      );
      write('mcp-data.json', JSON.stringify(buildStaticMcpBundle(TOURS_DATA)));
      fs.copyFileSync(path.resolve(__dirname, 'server/static/mcp.php'), path.join(outDir, 'mcp.php'));
      // Form notifications via Hostinger SMTP, and card payments via Stripe.
      for (const file of ['atlas-lib.php', 'notify.php', 'payments.php', 'booking-store.php', 'bookings.php']) {
        fs.copyFileSync(path.resolve(__dirname, 'server/static', file), path.join(outDir, file));
      }
      write('payment-data.php', buildPaymentDataPhp(TOURS_DATA));

      // Last: every HTML page gets exactly one Google tag right after <head>
      // (new static pages included); the build fails if a page can't.
      const tag = ensureGoogleTagInDist(outDir);
      console.log(
        `[google-tag] ${tag.pages} page(s) checked` +
          (tag.added.length ? `; tag added to ${tag.added.length}: ${tag.added.slice(0, 10).join(', ')}` : '')
      );
    },
  };
}

/**
 * The browser only needs alt text for photos the catalogue actually shows.
 * src/data/galleryAlts.json also describes photos that are no longer used, so
 * when src/utils/imageAlt.ts imports it for the client bundle this serves only
 * the entries for the heroes and galleries in TOURS_DATA (after stock photos are
 * filled in). The prerender reads the full file through Node, unchanged.
 */
function galleryAltsInUsePlugin(): Plugin {
  const virtualId = '\0gallery-alts-in-use';
  const altsFile = path.resolve(__dirname, 'src/data/galleryAlts.json');
  return {
    name: 'agt-gallery-alts-in-use',
    enforce: 'pre',
    resolveId(source, importer) {
      if (source.endsWith('/data/galleryAlts.json') && importer?.replace(/\\/g, '/').endsWith('/src/utils/imageAlt.ts')) {
        return virtualId;
      }
      return null;
    },
    load(id) {
      if (id !== virtualId) return null;
      this.addWatchFile(altsFile);
      const all = JSON.parse(fs.readFileSync(altsFile, 'utf8')) as Record<string, string>;
      const shown = new Set<string>();
      for (const tour of TOURS_DATA) {
        if (tour.hero_image) shown.add(tour.hero_image);
        for (const url of tour.gallery || []) shown.add(url);
      }
      const inUse = Object.fromEntries(Object.entries(all).filter(([url]) => shown.has(url)));
      return `export default ${JSON.stringify(inUse)};`;
    },
  };
}

/** Puts the Google tag (server/googleTag.ts) right after <head> in index.html, in dev and build. */
function googleTagPlugin(): Plugin {
  return {
    name: 'google-tag',
    transformIndexHtml: {
      order: 'pre',
      handler: (html) => withGoogleTag(html.replace(/\n\s*<!-- The Google tag is injected here[^>]*-->/, '')),
    },
  };
}

function tourSeoPlugin(): Plugin {
  return {
    name: 'tour-seo-meta-injector',
    transformIndexHtml(html, ctx) {
      const url = ctx.originalUrl || ctx.path || '';
      const match = url.match(/^\/tours\/([a-zA-Z0-9_-]+)/);
      if (!match) return html;

      const slug = match[1];
      try {
        const seoMapPath = path.resolve(__dirname, 'src/data/toursSeoMap.json');
        if (!fs.existsSync(seoMapPath)) return html;
        const seoMap = JSON.parse(fs.readFileSync(seoMapPath, 'utf-8'));
        const tour = seoMap[slug];
        if (!tour) return html;

        const title = `${tour.title} | Atlas Global Tours`;
        let desc = (tour.summary || '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
        if (desc.length > 158) {
          desc = desc.slice(0, 155).trim() + '...';
        } else if (!desc) {
          desc = `Small group boutique journey "${tour.title}" worldwide with licensed local guides.`;
        }

        let res = html;
        res = res.replace(/<title>.*?<\/title>/, `<title>${title}</title>`);
        res = res.replace(/<meta name="description" content=".*?" \/>/, `<meta name="description" content="${desc}" />`);
        res = res.replace(/<meta property="og:title" content=".*?" \/>/, `<meta property="og:title" content="${title}" />`);
        res = res.replace(/<meta property="og:description" content=".*?" \/>/, `<meta property="og:description" content="${desc}" />`);
        res = res.replace(/<meta name="twitter:title" content=".*?" \/>/, `<meta name="twitter:title" content="${title}" />`);
        res = res.replace(/<meta name="twitter:description" content=".*?" \/>/, `<meta name="twitter:description" content="${desc}" />`);
        return res;
      } catch {
        return html;
      }
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [googleTagPlugin(), galleryAltsInUsePlugin(), react(), tailwindcss(), tourSeoPlugin(), agentFilesPlugin()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
