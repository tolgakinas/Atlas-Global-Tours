/**
 * Refresh src/data/pageDates.json: a page whose content fingerprint changed
 * gets today's date; unchanged pages keep theirs. Then refresh
 * src/data/tourContentDates.json the same way for each tour's own details
 * (the "Updated" date shown on tour pages; see server/tourContentDates.ts).
 *
 *   npm run seo:dates
 *
 * Run it before committing content changes (tours, destination guides, page
 * text, titles). The build warns when it was forgotten.
 *
 * A page seen for the first time takes the date of the last git commit to its
 * source files when it has any (src/pages/AboutPage.tsx...), otherwise today.
 */
import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { PAGE_SOURCE_FILES, pageFingerprint, trackedPagePaths } from '../server/pageFingerprint.ts';
import { staticSiteInput } from '../server/siteInput.ts';
import type { PageDateEntry } from '../src/seo/pageDates.ts';
import { currentTourFingerprint } from '../server/tourContentDates.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FILE = path.join(ROOT, 'src/data/pageDates.json');
const today = new Date().toISOString().slice(0, 10);

function lastCommitDay(files: string[]): string | null {
  try {
    const out = execFileSync('git', ['log', '-1', '--format=%cs', '--', ...files], { cwd: ROOT, encoding: 'utf8' }).trim();
    return /^\d{4}-\d{2}-\d{2}$/.test(out) ? out : null;
  } catch {
    return null;
  }
}

const current: Record<string, PageDateEntry> = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
const input = staticSiteInput();
const next: Record<string, PageDateEntry> = {};
const changed: string[] = [];
const added: string[] = [];

for (const route of trackedPagePaths(input)) {
  const hash = pageFingerprint(route, input);
  const prev = current[route];
  if (prev && prev.hash === hash) {
    next[route] = prev;
  } else if (prev) {
    next[route] = { updated: today, hash };
    changed.push(route);
  } else {
    const sources = PAGE_SOURCE_FILES[route];
    next[route] = { updated: (sources && lastCommitDay(sources)) || today, hash };
    added.push(route);
  }
}

const removed = Object.keys(current).filter((route) => !(route in next));
fs.writeFileSync(FILE, `${JSON.stringify(next, null, 2)}\n`);
console.log(
  `pageDates.json: ${changed.length} updated, ${added.length} added, ${removed.length} removed, ${Object.keys(next).length} pages.`
);
for (const route of changed) console.log(`  updated ${route}`);
for (const route of added) console.log(`  added   ${route} (${next[route].updated})`);
for (const route of removed) console.log(`  removed ${route}`);

// Tour details (src/data/tourContentDates.json): the date shown as "Updated" on tours.
const TOUR_FILE = path.join(ROOT, 'src/data/tourContentDates.json');
const tourCurrent: Record<string, PageDateEntry> = fs.existsSync(TOUR_FILE) ? JSON.parse(fs.readFileSync(TOUR_FILE, 'utf8')) : {};
const tourNext: Record<string, PageDateEntry> = {};
const tourChanged: string[] = [];
for (const tour of [...input.tours].sort((a, b) => a.slug.localeCompare(b.slug))) {
  const hash = currentTourFingerprint(tour);
  const prev = tourCurrent[tour.slug];
  if (prev && prev.hash === hash) tourNext[tour.slug] = prev;
  else {
    tourNext[tour.slug] = { updated: today, hash };
    tourChanged.push(tour.slug);
  }
}
fs.writeFileSync(TOUR_FILE, `${JSON.stringify(tourNext, null, 2)}\n`);
console.log(`tourContentDates.json: ${tourChanged.length} updated, ${Object.keys(tourNext).length} tours.`);
for (const slug of tourChanged) console.log(`  updated ${slug}`);
