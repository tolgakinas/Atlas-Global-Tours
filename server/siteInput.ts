/**
 * The tours and journal posts the static build renders (vite.config.ts) and
 * that page fingerprints are computed from (scripts/update-page-dates.ts).
 */
import { TOURS_DATA } from '../src/data/toursData.ts';
import { withSale } from '../src/utils/tourDeals.ts';
import { POSTS_DATA } from '../src/data/postsData.ts';
import { getBundledArticles } from './journalBundle.ts';

export function staticSiteInput() {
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
  return { tours: TOURS_DATA.map((t) => withSale(t)), posts };
}
