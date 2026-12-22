import React, { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { useAuth, type EmailTemplate } from '../../context/AuthContext';
import { allTemplates, DEFAULT_TEMPLATES, PLACEHOLDERS } from '../../utils/emailTemplates';
import { DeleteButton, FIELD, FormModal, LABEL, SECONDARY } from './OpsUi';

/** The team's email templates: change those that come with the site, or add your own. */
export const TemplatesModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { desk, saveDeskItem, removeDeskItem } = useAuth();
  const [draft, setDraft] = useState<EmailTemplate | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const templates = allTemplates(desk.templates);

  const finish = async (work: Promise<{ ok: boolean; error?: string }>) => {
    setSaving(true);
    const result = await work;
    setSaving(false);
    if (result.ok) setDraft(null);
    else setError(result.error || '');
  };
  const edit = (template: EmailTemplate) => {
    setError('');
    setDraft(template);
  };

  if (draft) {
    const builtIn = DEFAULT_TEMPLATES.some((d) => d.id === draft.id);
    return (
      <FormModal
        wide
        title={templates.some((t) => t.id === draft.id) ? 'Edit template' : 'New template'}
        intro={`Filled in for you: ${PLACEHOLDERS[draft.use].join(' ')}. Write [square brackets] around what staff must fill in before sending.`}
        saveLabel="Save template"
        saving={saving}
        error={error}
        onClose={() => setDraft(null)}
        onSubmit={() => void finish(saveDeskItem('template', draft))}
        extra={
          desk.templates.some((t) => t.id === draft.id) && (
            <DeleteButton
              label={builtIn ? 'Use the original again' : 'Delete template'}
              confirm={builtIn ? 'Yes, use the original' : undefined}
              disabled={saving}
              onDelete={() => void finish(removeDeskItem('template', { id: draft.id }))}
            />
          )
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={LABEL}>
            Name
            <input required maxLength={80} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} className={FIELD} />
          </label>
          <label className={LABEL}>
            For
            <select
              value={draft.use}
              disabled={builtIn}
              onChange={(e) => setDraft({ ...draft, use: e.target.value as EmailTemplate['use'] })}
              className={FIELD}
            >
              <option value="inquiry">Enquiries</option>
              <option value="booking">Bookings</option>
            </select>
          </label>
        </div>
        <label className={LABEL}>
          Subject
          <input required maxLength={200} value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} className={FIELD} />
        </label>
        <label className={LABEL}>
          Message
          <textarea
            required
            rows={14}
            maxLength={4000}
            value={draft.body}
            onChange={(e) => setDraft({ ...draft, body: e.target.value })}
            className={`${FIELD} text-sm leading-relaxed`}
          />
        </label>
      </FormModal>
    );
  }

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/70 p-4 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Email templates"
        className="mx-auto my-4 w-full max-w-lg space-y-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 text-xs shadow-2xl sm:p-7"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">Email templates</h2>
            <p className="mt-1 text-slate-500">The whole team uses these.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="cursor-pointer rounded-md p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="size-5" />
          </button>
        </div>
        {(['inquiry', 'booking'] as const).map((use) => (
          <section key={use}>
            <h3 className="mb-1 font-semibold text-slate-900 dark:text-white">{use === 'inquiry' ? 'Enquiries' : 'Bookings'}</h3>
            <ul className="divide-y divide-slate-200 dark:divide-slate-800">
              {templates
                .filter((t) => t.use === use)
                .map((t) => (
                  <li key={t.id} className="flex items-center justify-between gap-3 py-2">
                    <span className="min-w-0 break-words text-slate-700 dark:text-slate-300">{t.name}</span>
                    <button type="button" onClick={() => edit(t)} className={SECONDARY}>
                      Edit
                    </button>
                  </li>
                ))}
            </ul>
          </section>
        ))}
        <button
          type="button"
          onClick={() =>
            edit({ id: `own-${crypto.randomUUID().slice(0, 18)}`, name: '', use: 'inquiry', subject: '', body: 'Dear {name},\n\n\n\nKind regards,\n{staff}\nAtlas Global Tours' })
          }
          className={SECONDARY}
        >
          <Plus className="size-3" /> New template
        </button>
      </div>
    </div>
  );
};
