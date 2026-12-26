/**
 * The site's Google tag (Google Tag Manager container), in one place.
 *
 * - vite.config.ts injects it as the first element of <head> in index.html, so
 *   every page built from the template (all prerendered routes, 404.html, and
 *   the dev / Express server) carries it.
 * - After each build, ensureGoogleTagInDist() adds it to any other HTML page
 *   in dist/ that has a <head> but no tag (for example a static page added to
 *   public/), and fails the build if any page ends up without exactly one tag
 *   or with another container.
 *
 * To change containers, edit GOOGLE_TAG_ID only. See
 * .claude/skills/google-tag/SKILL.md.
 */
import fs from 'node:fs';
import path from 'node:path';

export const GOOGLE_TAG_ID = 'GTM-PLW5W82T';

export const GOOGLE_TAG_SRC = `https://www.googletagmanager.com/gtm.js?id=${GOOGLE_TAG_ID}`;

/** The GA4 property in the container. Analytics is switched off for it until the visitor accepts. */
export const GA_MEASUREMENT_ID = 'G-GK15LKMN0M';

/**
 * Runs before the container loads: reads the visitor's cookie choice (saved by
 * src/utils/cookieConsent.ts, valid for a year) and keeps analytics off
 * without a yes. Advertising storage is always denied: the site has no ad tags.
 */
export const GOOGLE_TAG_INLINE = `
      window.dataLayer = window.dataLayer || [];
      function gtag(){dataLayer.push(arguments);}
      (function () {
        var saved = [];
        try { saved = (localStorage.getItem('agt_cookie_consent') || '').split(':'); } catch (e) {}
        var valid = /^(granted|denied)$/.test(saved[0]) && Date.now() - Number(saved[1]) < 31536000000;
        window.agtConsent = valid ? saved[0] : '';
        var ok = window.agtConsent === 'granted';
        window['ga-disable-${GA_MEASUREMENT_ID}'] = !ok;
        gtag('consent', 'default', {
          ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied',
          analytics_storage: ok ? 'granted' : 'denied'
        });
        // Stripe returns some customers with their payment's client secret in the address: keep it out of analytics.
        if (location.search.indexOf('client_secret') >= 0) {
          gtag('set', { page_location: location.origin + location.pathname });
        }
      })();
      gtag('js', new Date());
    `;

/** Google's snippet. The inline part comes first, because the consent defaults must be set before the container loads. */
export const GOOGLE_TAG_SNIPPET =
  `<!-- Google tag (Google Tag Manager container ${GOOGLE_TAG_ID}) -->\n` +
  `    <script>${GOOGLE_TAG_INLINE}</script>\n` +
  `    <script async src="${GOOGLE_TAG_SRC}"></script>`;

const ANY_TAG_RE = /googletagmanager\.com\/(?:gtm\.js|gtag\/js)\?id=([A-Z]+-[A-Z0-9-]+)/g;
const HEAD_OPEN_RE = /<head(\s[^>]*)?>/i;

/** Container ids a page loads (one entry per tag). */
export function googleTagIds(html: string): string[] {
  return [...html.matchAll(ANY_TAG_RE)].map((m) => m[1]);
}

/** Problems with a page's Google tag, or [] when it is correct. */
export function googleTagProblems(html: string): string[] {
  const ids = googleTagIds(html);
  const problems: string[] = [];
  if (ids.length === 0) problems.push('no Google tag');
  if (ids.length > 1) problems.push(`${ids.length} Google tags (only one allowed)`);
  const others = ids.filter((id) => id !== GOOGLE_TAG_ID);
  if (others.length) problems.push(`other container(s): ${[...new Set(others)].join(', ')}`);
  const head = html.match(HEAD_OPEN_RE);
  if (head && ids.length) {
    const afterHead = html.slice(head.index! + head[0].length).replace(/^\s*(<!--[\s\S]*?-->\s*)*/, '');
    if (!afterHead.startsWith(GOOGLE_TAG_SNIPPET.slice(GOOGLE_TAG_SNIPPET.indexOf('<script>')))) {
      problems.push('Google tag (with its consent defaults) is not the first element after <head>');
    }
  }
  return problems;
}

/** Adds the snippet right after <head> when the page has a <head> and no Google tag. */
export function withGoogleTag(html: string): string {
  if (googleTagIds(html).length > 0) return html;
  return html.replace(HEAD_OPEN_RE, (open) => `${open}\n    ${GOOGLE_TAG_SNIPPET}`);
}

function htmlFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...htmlFiles(full));
    else if (entry.name.endsWith('.html')) out.push(full);
  }
  return out;
}

/**
 * Makes every HTML page in dist/ carry exactly one Google tag right after
 * <head>. Files without a <head> (HTML fragments, e.g. uploaded article
 * bodies) are not pages and are skipped. Throws, failing the build, when a
 * page cannot be fixed automatically.
 */
export function ensureGoogleTagInDist(outDir: string): { pages: number; added: string[] } {
  const added: string[] = [];
  const errors: string[] = [];
  let pages = 0;
  for (const file of htmlFiles(outDir)) {
    const html = fs.readFileSync(file, 'utf8');
    if (!HEAD_OPEN_RE.test(html)) continue;
    pages++;
    const fixed = withGoogleTag(html);
    if (fixed !== html) {
      fs.writeFileSync(file, fixed, 'utf8');
      added.push(path.relative(outDir, file));
    }
    const problems = googleTagProblems(fixed);
    if (problems.length) errors.push(`${path.relative(outDir, file)}: ${problems.join('; ')}`);
  }
  if (errors.length) {
    throw new Error(
      `[google-tag] ${errors.length} page(s) do not have exactly one ${GOOGLE_TAG_ID} tag right after <head>:\n  ` +
        errors.slice(0, 20).join('\n  ')
    );
  }
  return { pages, added };
}
