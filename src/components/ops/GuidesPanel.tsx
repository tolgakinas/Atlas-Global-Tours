import React, { useState } from 'react';
import { Mail, Phone, Plus } from 'lucide-react';
import { useAuth, type Departure, type Guide } from '../../context/AuthContext';
import { localToday } from '../../utils/opsDesk';
import { CARD, DeleteButton, Empty, FIELD, FormModal, LABEL, PRIMARY, SECONDARY } from './OpsUi';

const STATUS: Record<Guide['status'], { label: string; tone: string }> = {
  available: { label: 'Available', tone: 'text-emerald-700 dark:text-emerald-400' },
  on_tour: { label: 'On tour', tone: 'text-sky-700 dark:text-sky-400' },
  unavailable: { label: 'Not available', tone: 'text-slate-500' },
};
const FIELDS: Array<['name' | 'phone' | 'email' | 'licenseNo' | 'speciality', string, string]> = [
  ['name', 'Name', 'text'],
  ['phone', 'Phone', 'tel'],
  ['email', 'Email', 'email'],
  ['licenseNo', 'Licence number', 'text'],
  ['speciality', 'Regions and subjects', 'text'],
];

/** The team's guides, and the trips each one is on. */
export const GuidesPanel: React.FC<{ departures: Departure[] }> = ({ departures }) => {
  const { desk, saveDeskItem, removeDeskItem } = useAuth();
  const [draft, setDraft] = useState<Guide | null>(null);
  const [languages, setLanguages] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const today = localToday();

  const open = (guide: Guide) => {
    setError('');
    setLanguages((guide.languages || []).join(', '));
    setDraft(guide);
  };
  const finish = async (work: Promise<{ ok: boolean; error?: string }>) => {
    setSaving(true);
    const result = await work;
    setSaving(false);
    if (result.ok) setDraft(null);
    else setError(result.error || '');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <p className="max-w-xl text-xs text-slate-500 dark:text-slate-400">
          Add your guides here. You can then choose them in “Trip details” of a departure, and their name and phone number
          appear on the vouchers.
        </p>
        <button
          type="button"
          onClick={() => open({ id: `guide-${crypto.randomUUID().slice(0, 18)}`, name: '', status: 'available' })}
          className={PRIMARY}
        >
          <Plus className="size-3.5" /> Add guide
        </button>
      </div>

      {desk.guides.length === 0 ? (
        <Empty>No guides yet.</Empty>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[...desk.guides]
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((g) => {
              const trips = departures.filter(
                (d) => d.assignedGuide?.trim().toLowerCase() === g.name.trim().toLowerCase() && d.endDate >= today && d.status !== 'cancelled'
              );
              const onTour = trips.some((d) => d.startDate <= today);
              const status = STATUS[onTour ? 'on_tour' : g.status];
              return (
                <li key={g.id} className={`${CARD} flex min-w-0 flex-col justify-between gap-3 p-5 text-xs`}>
                  <div className="space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">{g.name}</h3>
                      <span className={`shrink-0 font-semibold ${status.tone}`}>{status.label}</span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-400">{g.speciality}</p>
                    <p className="text-slate-500">{(g.languages || []).join(' · ')}</p>
                    {g.licenseNo && <p className="text-slate-500">Licence {g.licenseNo}</p>}
                    {g.phone && (
                      <p className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                        <Phone className="size-3 shrink-0" /> {g.phone}
                      </p>
                    )}
                    {g.email && (
                      <p className="flex min-w-0 items-center gap-1.5 text-slate-600 dark:text-slate-400">
                        <Mail className="size-3 shrink-0" /> <span className="truncate">{g.email}</span>
                      </p>
                    )}
                  </div>
                  <div className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-3">
                    {trips.length === 0 && <p className="text-slate-500">No trips planned</p>}
                    {trips.slice(0, 3).map((d) => (
                      <p key={d.id} className="text-slate-700 dark:text-slate-300">
                        <span className="tabular-nums">
                          {d.startDate}
                          {d.endDate !== d.startDate && ` to ${d.endDate}`}
                        </span>{' '}
                        · {d.tourTitle}
                      </p>
                    ))}
                    {trips.length > 3 && <p className="text-slate-500">and {trips.length - 3} more</p>}
                    <button type="button" onClick={() => open(g)} className={SECONDARY}>
                      Edit
                    </button>
                  </div>
                </li>
              );
            })}
        </ul>
      )}

      {draft && (
        <FormModal
          title={desk.guides.some((g) => g.id === draft.id) ? 'Edit guide' : 'Add guide'}
          saveLabel="Save guide"
          saving={saving}
          error={error}
          onClose={() => setDraft(null)}
          onSubmit={() =>
            void finish(
              saveDeskItem('guide', { ...draft, languages: languages.split(',').map((l) => l.trim()).filter(Boolean) })
            )
          }
          extra={
            desk.guides.some((g) => g.id === draft.id) && (
              <DeleteButton label="Delete guide" disabled={saving} onDelete={() => void finish(removeDeskItem('guide', { id: draft.id }))} />
            )
          }
        >
          <div className="grid gap-3 sm:grid-cols-2">
            {FIELDS.map(([name, label, type]) => (
              <label key={name} className={LABEL}>
                {label}
                <input
                  type={type}
                  required={name === 'name'}
                  value={draft[name] || ''}
                  onChange={(e) => setDraft({ ...draft, [name]: e.target.value })}
                  className={FIELD}
                />
              </label>
            ))}
            <label className={LABEL}>
              Languages, separated by commas
              <input value={languages} onChange={(e) => setLanguages(e.target.value)} className={FIELD} />
            </label>
            <label className={LABEL}>
              Status
              <select
                value={draft.status}
                onChange={(e) => setDraft({ ...draft, status: e.target.value as Guide['status'] })}
                className={FIELD}
              >
                {Object.entries(STATUS).map(([value, { label }]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </FormModal>
      )}
    </div>
  );
};
