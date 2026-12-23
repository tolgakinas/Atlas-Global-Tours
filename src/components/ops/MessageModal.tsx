import React, { useState } from 'react';
import { useAuth, type EmailTemplate, type StaffMessage } from '../../context/AuthContext';
import { allTemplates, fillTemplate, openAnswer, recipientOf, replyTemplate, type Recipient } from '../../utils/emailTemplates';
import { FIELD, FormModal, LABEL, SECONDARY } from './OpsUi';

/** Unsent emails, so that closing the window by accident loses nothing. */
const drafts = new Map<string, { templateId: string; subject: string; body: string }>();

export const MessageLog: React.FC<{ entries: StaffMessage[] }> = ({ entries }) => (
  <ul className="space-y-2 text-xs">
    {entries.map((n) => {
      const when = new Date(n.at).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
      return (
        <li key={n.at + n.text} className="break-words text-slate-700 dark:text-slate-300">
          {n.in ? (
            <details open>
              <summary className="cursor-pointer">
                <strong className="text-sky-700 dark:text-sky-400">Answer from {n.by}:</strong> {n.subject}{' '}
                <span className="text-slate-500">
                  · {n.from}, {when}
                </span>
              </summary>
              <div className="mt-1 rounded-lg border-l-2 border-sky-600 bg-sky-50 dark:bg-sky-950/40 p-3">
                <p className="whitespace-pre-line">{n.text}</p>
                {n.spam && (
                  <p className="mt-2 font-medium text-amber-700 dark:text-amber-400">
                    This was in your spam folder. Please check the address before you trust it.
                  </p>
                )}
                {n.files && <p className="mt-2 text-slate-500">Attached, in your mailbox: {n.files.join(', ')}</p>}
              </div>
            </details>
          ) : n.subject ? (
            <details>
              <summary className="cursor-pointer">
                <strong>Email sent:</strong> {n.subject}{' '}
                <span className="text-slate-500">
                  · {n.by}, {when}
                </span>
              </summary>
              <p className="mt-1 whitespace-pre-line rounded-lg bg-slate-50 dark:bg-slate-950 p-3">{n.text}</p>
            </details>
          ) : (
            <p className="whitespace-pre-line">
              {n.text}{' '}
              <span className="text-slate-500">
                · {n.by}, {when}
              </span>
            </p>
          )}
        </li>
      );
    })}
  </ul>
);

interface MessageModalProps {
  to: Recipient;
  staff: string;
  templateId?: string;
  onClose: () => void;
}

/** Writes an email to the person of an enquiry or booking, starting from a template. */
export const MessageModal: React.FC<MessageModalProps> = ({ to, staff, templateId, onClose }) => {
  const { desk, sendStaffMessage, closeAnswer } = useAuth();
  const answer = openAnswer(to);
  const use: EmailTemplate['use'] = to.inquiry ? 'inquiry' : 'booking';
  const templates = allTemplates(desk.templates).filter((t) => t.use === use);
  const key = `${to.inquiry?.id || to.booking?.reference}-${templateId || ''}-${answer?.at || ''}`;
  const start = (id?: string) => {
    const template = templates.find((t) => t.id === id) || (answer && !id ? replyTemplate(answer, use) : templates[0]);
    return { templateId: template.id, ...fillTemplate(template, to, staff) };
  };
  const [draft, setDraft] = useState(() => drafts.get(key) || start(templateId));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const recipient = recipientOf(to);
  const log = to.booking?.staffMessages || to.inquiry?.noteLog || [];

  const change = (next: typeof draft) => {
    drafts.set(key, next);
    setError('');
    setDraft(next);
  };
  const pick = (id: string) => {
    const current = templates.find((t) => t.id === draft.templateId) || (answer && !draft.templateId ? replyTemplate(answer, use) : undefined);
    const untouched = !draft.body.trim() || (current && fillTemplate(current, to, staff).body === draft.body);
    if (untouched || window.confirm('Replace the text you have written with this template?')) {
      change(id || answer ? start(id) : { templateId: '', subject: draft.subject, body: '' });
    }
  };
  const send = async () => {
    const gap = `${draft.subject}\n${draft.body}`.match(/\[[^\]\n]+\]/);
    if (gap) {
      setError(`Please fill in or remove ${gap[0]} first.`);
      return;
    }
    setError('');
    setSaving(true);
    const result = await sendStaffMessage(to, draft.subject, draft.body);
    setSaving(false);
    if (result.ok) {
      drafts.delete(key);
      onClose();
    } else {
      setError(result.error || '');
    }
  };

  return (
    <FormModal
      wide
      title={to.inquiry ? `Reply to ${recipient.name}` : `Email ${recipient.name}`}
      intro={`To ${recipient.email}. Answers show here and in your mailbox.`}
      saveLabel="Send email"
      saving={saving}
      error={error}
      onClose={onClose}
      onSubmit={() => void send()}
      extra={
        answer && (
          <button
            type="button"
            disabled={saving}
            onClick={() => {
              setSaving(true);
              void closeAnswer(to).then((result) => {
                setSaving(false);
                if (result.ok) onClose();
                else setError(result.error || '');
              });
            }}
            className={SECONDARY}
          >
            No reply needed
          </button>
        )
      }
    >
      {to.inquiry && (
        <p className="max-h-28 overflow-y-auto whitespace-pre-line break-words border-l-2 border-slate-200 dark:border-slate-700 pl-3 text-xs text-slate-600 dark:text-slate-300">
          {to.inquiry.message}
        </p>
      )}
      {log.length > 0 && (
        <div className="max-h-64 overflow-y-auto">
          <MessageLog entries={log} />
        </div>
      )}
      <label className={LABEL}>
        Template
        <select value={draft.templateId} onChange={(e) => pick(e.target.value)} className={FIELD}>
          {templates.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
          <option value="">Empty email</option>
        </select>
      </label>
      <label className={LABEL}>
        Subject
        <input required maxLength={200} value={draft.subject} onChange={(e) => change({ ...draft, subject: e.target.value })} className={FIELD} />
      </label>
      <label className={LABEL}>
        Message
        <textarea
          required
          rows={14}
          maxLength={6000}
          value={draft.body}
          onChange={(e) => change({ ...draft, body: e.target.value })}
          className={`${FIELD} text-sm leading-relaxed`}
        />
      </label>
    </FormModal>
  );
};
