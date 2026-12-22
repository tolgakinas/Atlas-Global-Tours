import React, { useState } from 'react';
import { CARD, DeleteButton, SECONDARY } from '../ops/OpsUi';

/** Where the admin panel used to keep its edits: only in the browser they were made in. */
const OLD_KEYS = ['agt_tours_overrides_v11', 'agt_site_content_v2', 'agt_destinations_data_v4', 'agt_posts_overrides_v3', 'agt_tour_reviews_v1'];

function readOldEdits() {
  const found: Record<string, unknown> = {};
  const names: string[] = [];
  for (const key of OLD_KEYS) {
    try {
      const saved = JSON.parse(localStorage.getItem(key) || 'null');
      if (!saved) continue;
      if (key === 'agt_tour_reviews_v1') {
        // It also held every review of the site; only the ones written or answered here matter.
        const own = (saved as Array<{ id: string; title?: string }>).filter((r) => r.id.startsWith('rev-user-'));
        if (own.length === 0) continue;
        found[key] = own;
        names.push(...own.map((r) => `review “${r.title}”`));
        continue;
      }
      found[key] = saved;
      if (key === 'agt_site_content_v2') names.push('homepage and contact texts');
      else if (key === 'agt_destinations_data_v4') names.push('destination regions');
      else names.push(...Object.values((saved.updated || {}) as Record<string, { title?: string }>).map((x) => `“${x.title}”`));
    } catch {
      // Not readable, so nothing to save.
    }
  }
  return { found, names };
}

/** Offers the edits of the old panel for download, since they never reached the website. */
export const OldEdits: React.FC = () => {
  const [old, setOld] = useState(readOldEdits);
  if (Object.keys(old.found).length === 0) return null;
  return (
    <section aria-label="Older edits" className={`${CARD} space-y-2 p-4 text-xs`}>
      <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Older edits in this browser</h2>
      <p className="text-slate-600 dark:text-slate-300">
        Until now the admin panel kept edits only in this browser, so visitors never saw them: {old.names.slice(0, 12).join(', ') || 'deleted tours or articles'}
        {old.names.length > 12 && ` and ${old.names.length - 12} more`}. Please make the ones you still want again. You can download a copy first.
      </p>
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => {
            const link = document.createElement('a');
            link.href = URL.createObjectURL(new Blob([JSON.stringify(old.found, null, 2)], { type: 'application/json' }));
            link.download = 'atlas-old-admin-edits.json';
            link.click();
            URL.revokeObjectURL(link.href);
          }}
          className={SECONDARY}
        >
          Download a copy
        </button>
        <DeleteButton
          label="Remove from this browser"
          confirm="Yes, remove"
          onDelete={() => {
            OLD_KEYS.forEach((k) => localStorage.removeItem(k));
            setOld({ found: {}, names: [] });
          }}
        />
      </div>
    </section>
  );
};
