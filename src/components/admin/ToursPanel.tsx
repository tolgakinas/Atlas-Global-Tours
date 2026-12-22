import React, { useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { TOURS_DATA, type Tour } from '../../data/toursData';
import { getTourPriceRange } from '../../utils/departurePricing';
import { money } from '../../utils/salesReport';
import type { SaveResult, TourChange } from '../../utils/siteData';
import { CARD, DeleteButton, Empty, FIELD, PRIMARY, SECONDARY } from '../ops/OpsUi';

interface ToursPanelProps {
  tours: Tour[];
  changes: TourChange[];
  onNew: () => void;
  onEdit: (tour: Tour) => void;
  onPrices: (tour: Tour) => void;
  onView: (slug: string) => void;
  /** Saves something and says what happened. */
  run: (action: Promise<SaveResult>, done: string) => Promise<void>;
  saveTour: (tour: Tour) => Promise<SaveResult>;
  removeTour: (tour: Tour) => Promise<SaveResult>;
  undoTourChanges: (tourId: string) => Promise<SaveResult>;
}

const PUBLISHED_IDS = new Set(TOURS_DATA.map((t) => t.id));

export const ToursPanel: React.FC<ToursPanelProps> = ({ tours, changes, onNew, onEdit, onPrices, onView, run, saveTour, removeTour, undoTourChanges }) => {
  const [search, setSearch] = useState('');
  const [show, setShow] = useState<'all' | 'multi_day' | 'day' | 'changed' | 'draft'>('all');
  const [busy, setBusy] = useState(false);
  const changed = new Map(changes.map((c) => [c.tourId, c]));
  const removed = TOURS_DATA.filter((t) => changed.get(t.id)?.deleted);

  const act = async (action: () => Promise<SaveResult>, done: string) => {
    setBusy(true);
    await run(action(), done);
    setBusy(false);
  };

  const q = search.trim().toLowerCase();
  const shown = tours.filter(
    (t) =>
      (!q || [t.title, t.slug, t.place, t.region, ...t.countries].some((v) => v?.toLowerCase().includes(q))) &&
      (show === 'all' || (show === 'changed' ? changed.has(t.id) : show === 'draft' ? !t.is_published : t.tour_type === show))
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-48 flex-1">
          <Search className="absolute left-3 top-1/2 mt-0.5 size-4 -translate-y-1/2 text-slate-400" />
          <input type="search" aria-label="Search tours" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name, country or place" className={`${FIELD} pl-9`} />
        </div>
        <select aria-label="Which tours" value={show} onChange={(e) => setShow(e.target.value as typeof show)} className={`${FIELD} w-auto!`}>
          <option value="all">All tours</option>
          <option value="multi_day">Multi-day tours</option>
          <option value="day">Day tours</option>
          <option value="changed">Changed here</option>
          <option value="draft">Not on the website</option>
        </select>
        <button type="button" onClick={onNew} className={`${PRIMARY} mt-1`}>
          <Plus className="size-3.5" /> New tour
        </button>
      </div>
      <p className="text-xs text-slate-500">
        {shown.length} of {tours.length} tours. Visitors see a saved change the next time they open a page, and card payments use the same price.
        Google, AI assistants and link previews read the published page, which follows when the website is next updated from these changes.
      </p>

      {shown.length === 0 && <Empty>No tour matches.</Empty>}
      <ul className="space-y-3">
        {shown.map((t) => {
          const range = getTourPriceRange(t);
          const own = !PUBLISHED_IDS.has(t.id);
          const price = money(range.minPriceCents, t.currency) + (range.hasSeasonalVariation ? ` to ${money(range.maxPriceCents, t.currency)}` : '');
          return (
            <li key={t.id} className={`${CARD} flex flex-col gap-3 p-4 text-xs sm:flex-row sm:items-center`}>
              <img src={t.hero_image} alt="" loading="lazy" className="hidden size-14 shrink-0 rounded-lg object-cover sm:block" />
              <div className="min-w-0 flex-1">
                <p className="break-words text-sm font-semibold text-slate-900 dark:text-white">{t.title}</p>
                <p className="text-slate-500">
                  {t.tour_type === 'day' ? `Day tour, ${t.duration_hours || 4} hours` : `${t.days} days`} · {t.countries.join(', ')} · {price} ·{' '}
                  {range.upcomingCount} {range.upcomingCount === 1 ? 'date' : 'dates'}
                </p>
                <p className="mt-0.5 font-medium">
                  <span className={t.is_published ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}>
                    {t.is_published ? 'On the website' : 'Not on the website'}
                  </span>
                  {own && <span className="text-slate-500"> · Added here</span>}
                  {!own && changed.has(t.id) && <span className="text-slate-500"> · Changed here</span>}
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5 sm:max-w-72 sm:justify-end">
                <button type="button" disabled={busy} onClick={() => onEdit(structuredClone(t))} className={SECONDARY}>
                  Edit
                </button>
                <button type="button" disabled={busy} onClick={() => onPrices(structuredClone(t))} className={SECONDARY}>
                  Dates and prices
                </button>
                <button type="button" onClick={() => onView(t.slug)} className={SECONDARY}>
                  View
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void act(
                      () => saveTour({ ...t, is_published: !t.is_published }),
                      t.is_published ? `“${t.title}” is off the website.` : `“${t.title}” is on the website.`
                    )
                  }
                  className={SECONDARY}
                >
                  {t.is_published ? 'Take off the website' : 'Put on the website'}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    const id = `tour-${crypto.randomUUID().slice(0, 8)}`;
                    void act(
                      () => saveTour({ ...t, id, slug: `${t.slug}-${id.slice(5)}`, title: `${t.title} (copy)`, code: null, is_published: false }),
                      'The copy is in the list. It is not on the website yet.'
                    );
                  }}
                  className={SECONDARY}
                >
                  Copy
                </button>
                {!own && changed.has(t.id) && (
                  <DeleteButton
                    label="Undo changes"
                    confirm="Yes, back to the original"
                    disabled={busy}
                    onDelete={() => void act(() => undoTourChanges(t.id), `“${t.title}” is as it was.`)}
                  />
                )}
                <DeleteButton label="Delete" disabled={busy} onDelete={() => void act(() => removeTour(t), `“${t.title}” is deleted.`)} />
              </div>
            </li>
          );
        })}
      </ul>

      {removed.length > 0 && (
        <section aria-label="Deleted tours" className={`${CARD} p-4 text-xs`}>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Deleted tours</h3>
          <ul className="mt-2 space-y-2">
            {removed.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-2">
                <span className="min-w-0 break-words">{t.title}</span>
                <button type="button" disabled={busy} onClick={() => void act(() => undoTourChanges(t.id), `“${t.title}” is back.`)} className={SECONDARY}>
                  Put back
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};
