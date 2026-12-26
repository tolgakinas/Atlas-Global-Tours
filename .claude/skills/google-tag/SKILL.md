---
name: google-tag
description: Keep the Google tag (Google Tag Manager container GTM-PLW5W82T) on every page of atlasglobaltours.com. Use whenever a page, route, landing page, destination, tour, blog post or static HTML file is added or changed, when index.html or vite.config.ts is edited, when the Google tag / GTM / Google Analytics container is changed, or when checking that the live site loads the tag.
---

# Google tag on every page

The site loads exactly one Google tag: Google Tag Manager container
**GTM-PLW5W82T**. Google's rule is one tag per page, as the first element
right after `<head>`.

## Where it lives

- `server/googleTag.ts`: `GOOGLE_TAG_ID` is the **only** place the
  container id is written. It also holds the snippet and the checks.
- `vite.config.ts`:
  - `googleTagPlugin()` injects the snippet right after `<head>` in
    `index.html`, in dev and build.
  - Every prerendered route, `404.html` and the Express server use that
    template.
- `vite.config.ts`, at the end of `agentFilesPlugin().closeBundle()`:
  `ensureGoogleTagInDist(outDir)` runs after every build over every
  `.html` file in `dist/`:
  - **Adds the tag:** a page that has a `<head>` but no Google tag (for
    example a static page added to `public/`) gets the snippet right after
    `<head>`.
  - **Fails the build:** if any page has no tag, more than one tag, another
    container id, or the tag is not the first element after `<head>`.
  - **Skips fragments:** files without a `<head>` (HTML fragments such as
    uploaded article bodies under `public/assets/`) are not pages.
  - **Log line:** `[google-tag] N page(s) checked` (plus `tag added to …`
    when it inserted one).

Do **not** paste the snippet into `index.html`, page components or new
HTML files by hand; the build adds it. A hand-pasted copy with a different
id makes the build fail on purpose.

## Cookie consent

The snippet starts with an inline script that reads the visitor's cookie
choice and keeps Google Analytics off (consent denied and `ga-disable-<id>`)
until they accept; `gtm.js` comes right after it. Never move `gtm.js` above
it. The banner is `src/components/CookieBanner.tsx`, the choice is saved in
`src/utils/cookieConsent.ts`, and Metricool in `index.html` follows the same
choice. If the GA4 measurement id changes, update `GA_MEASUREMENT_ID` in
`server/googleTag.ts` and `GA_DISABLE` in `cookieConsent.ts`. Before adding
another tag to the container (ads, pixels), extend the banner and the privacy
policy, because the banner only asks about statistics.

## When adding new pages

New routes (`STATIC_ROUTES`, tours, destinations, landing pages, blog
posts) are rendered from `index.html` and get the tag automatically.
Static `.html` files in `public/` get it at build time. After adding pages:

1. Run `npm run build` and confirm the log shows
   `[google-tag] N page(s) checked` with N covering the new pages, and that
   the build did not fail.
2. Spot-check one new page:
   `grep -A25 '<head>' dist/<page>.html` shows the GTM comment, the consent
   script and `gtm.js?id=GTM-PLW5W82T` first.
3. After the deploy, run the live check below on the new URLs.

## Changing the container

Edit `GOOGLE_TAG_ID` in `server/googleTag.ts` and nothing else. Then build;
the check confirms every page switched. Tags configured only in the old
container stop firing, so remind the owner to recreate them in the new one.

## Live check (after a deploy)

Every URL in the live sitemap should load exactly one tag with the right id:

```bash
curl -s https://atlasglobaltours.com/sitemap.xml | grep -oE '<loc>[^<]+' | sed 's/<loc>//' \
  | xargs -P 12 -I{} sh -c 'c=$(curl -s "{}" | grep -o "gtm.js?id=GTM-[A-Z0-9]*" | sort | uniq -c | tr -s " " | tr "\n" ";"); echo "$c {}"' \
  | sort | awk '{print $1, $2}' | uniq -c
```

The expected output is one line: `<N> 1 gtm.js?id=GTM-PLW5W82T;`, where N
is the number of URLs. Any other line names pages to fix.

To confirm the container is published and has tags, fetch
`https://www.googletagmanager.com/gtm.js?id=GTM-PLW5W82T` (the host must be
allowed in the environment):
- **Published:** a 200 response.
- **Has a GA4 tag:** the file contains the measurement id (`G-GK15LKMN0M`
  as of Dec 2026) and `"function":"__gct"` / `"function":"__dest_ga"`
  entries. A container with only `__e`/`__f`/`__u` entries is published but
  has no tags, so nothing reaches Google Analytics.

```bash
curl -s "https://www.googletagmanager.com/gtm.js?id=GTM-PLW5W82T" \
  | grep -oE '"version":"[0-9]+"|"function":"__(gct|dest_ga)"|G-[A-Z0-9]{8,12}' | sort | uniq -c
```

Only one container may be on the site. If the owner sets up another
container that sends to the same GA4 property, switch to it (Changing the
container); never load both, or every visit is counted twice.
