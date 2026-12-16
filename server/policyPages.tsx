/**
 * Build-time HTML for the policy pages (/terms, /privacy, /modern-slavery-act,
 * /sustainable-tourism, /responsible-travel, /atlas-cares).
 *
 * The policy text lives in one place, src/pages/PoliciesPage.tsx. Here that
 * component is rendered on the server and the active policy's <article> is
 * reduced to plain semantic HTML, so the prerendered page carries the full
 * policy text instead of a one-line description. Editing the component
 * updates both the app and the prerendered HTML.
 */
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PoliciesPage, type PolicyTab } from '../src/pages/PoliciesPage';

export const POLICY_ROUTE_TABS: Record<string, PolicyTab> = {
  '/terms': 'terms',
  '/privacy': 'privacy',
  '/modern-slavery-act': 'modern-slavery',
  '/sustainable-tourism': 'sustainable-tourism',
  '/responsible-travel': 'responsible-travel',
  '/atlas-cares': 'atlas-cares',
};

const KEEP_ATTRS: Record<string, string[]> = {
  a: ['href'],
  img: ['src', 'alt', 'width', 'height'],
};

/** Strip a rendered React tree down to semantic HTML: no icons, buttons, classes or inline handlers. */
export function toSemanticHtml(markup: string): string {
  return (
    markup
      .replace(/<svg\b[\s\S]*?<\/svg>/gi, '')
      .replace(/<button\b[\s\S]*?<\/button>/gi, '')
      // One <h1> per page: the shell already prints the page heading.
      .replace(/<(\/?)h1\b/gi, '<$1h2')
      .replace(/<([a-z][a-z0-9]*)\b([^>]*?)(\/?)>/gi, (_m, tag: string, attrs: string, selfClose: string) => {
        const keep = KEEP_ATTRS[tag.toLowerCase()] ?? [];
        const kept = keep
          .map((name) => {
            const match = attrs.match(new RegExp(`\\s${name}="([^"]*)"`, 'i'));
            return match ? ` ${name}="${match[1]}"` : '';
          })
          .join('');
        return `<${tag}${kept}${selfClose}>`;
      })
      // Wrappers left empty by the removals above.
      .replace(/<(div|span|p)>\s*<\/\1>/gi, '')
      .replace(/\s{2,}/g, ' ')
      .trim()
  );
}

const cache = new Map<string, string | null>();

/** The prerendered policy text for a route, or null if the route is not a policy page. */
export function policyBodyHtml(path: string): string | null {
  const tab = POLICY_ROUTE_TABS[path];
  if (!tab) return null;
  if (cache.has(path)) return cache.get(path) ?? null;

  const markup = renderToStaticMarkup(<PoliciesPage initialTab={tab} onNavigate={() => {}} />);
  const article = markup.match(/<article\b[\s\S]*<\/article>/i)?.[0] ?? null;
  const html = article ? toSemanticHtml(article) : null;
  cache.set(path, html);
  return html;
}
