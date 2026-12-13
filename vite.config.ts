import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import fs from 'fs';
import {defineConfig, Plugin} from 'vite';
import {TOURS_DATA} from './src/data/toursData.ts';
import {POSTS_DATA} from './src/data/postsData.ts';
import {
  buildHomeMarkdown,
  buildHtaccess,
  buildLlmsTxt,
  buildRobotsTxt,
  buildSitemapXml,
} from './server/agentFiles.ts';
import {buildMcpServerCard, buildStaticMcpBundle} from './server/mcpServer.ts';
import {buildPageMarkdown, markdownFileName} from './server/pageMarkdown.ts';
import {buildRedirectRules, renderStaticPage, routeFileName, staticRoutePaths} from './server/staticSite.ts';
import {getBundledArticles} from './server/journalBundle.ts';
import {toJournalSummary, type JournalPost} from './src/utils/journalPosts.ts';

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
      const seenSlugs = new Set<string>();
      const posts = [
        ...POSTS_DATA.filter((p) => p.status === 'published' || p.status === 'publish'),
        ...getBundledArticles().map((a) => a.post),
      ].filter((p) => {
        const key = p.slug.toLowerCase();
        if (seenSlugs.has(key)) return false;
        seenSlugs.add(key);
        return true;
      });
      const input = {tours: TOURS_DATA, posts};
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

      // Markdown version of every page (the homepage's is index.md, below).
      for (const route of staticRoutePaths(input)) {
        const markdown = buildPageMarkdown(route, input);
        if (markdown !== null) write(markdownFileName(route), markdown);
      }

      write('robots.txt', buildRobotsTxt());
      write('sitemap.xml', buildSitemapXml(input));
      write('llms.txt', buildLlmsTxt(input));
      write('index.md', buildHomeMarkdown(input));
      write('.htaccess', buildHtaccess(buildRedirectRules(input)));

      // MCP: server card (SEP-1649) + the PHP endpoint and the catalogue it serves.
      write('.well-known/mcp/server-card.json', `${JSON.stringify(buildMcpServerCard(), null, 2)}\n`);
      write('mcp-data.json', JSON.stringify(buildStaticMcpBundle(TOURS_DATA)));
      fs.copyFileSync(path.resolve(__dirname, 'server/static/mcp.php'), path.join(outDir, 'mcp.php'));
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
        const image = tour.hero_image || 'https://images.unsplash.com/photo-1541432901042-2d8bd64b4a9b?auto=format&fit=crop&w=1200&q=80';

        let res = html;
        res = res.replace(/<title>.*?<\/title>/, `<title>${title}</title>`);
        res = res.replace(/<meta name="description" content=".*?" \/>/, `<meta name="description" content="${desc}" />`);
        res = res.replace(/<meta property="og:title" content=".*?" \/>/, `<meta property="og:title" content="${title}" />`);
        res = res.replace(/<meta property="og:description" content=".*?" \/>/, `<meta property="og:description" content="${desc}" />`);
        res = res.replace(/<meta property="og:image" content=".*?" \/>/, `<meta property="og:image" content="${image}" />`);
        res = res.replace(/<meta name="twitter:title" content=".*?" \/>/, `<meta name="twitter:title" content="${title}" />`);
        res = res.replace(/<meta name="twitter:description" content=".*?" \/>/, `<meta name="twitter:description" content="${desc}" />`);
        res = res.replace(/<meta name="twitter:image" content=".*?" \/>/, `<meta name="twitter:image" content="${image}" />`);
        return res;
      } catch {
        return html;
      }
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), tourSeoPlugin(), agentFilesPlugin()],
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
