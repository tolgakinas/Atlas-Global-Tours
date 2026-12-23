import React, { useCallback, useEffect, useState } from 'react';
import { apiFetchJson } from '../../utils/apiClient';
import { formatShortUtcDate } from '../../utils/paymentPlans';
import { CARD, Empty, FIELD, FormModal, LABEL, PRIMARY, SECONDARY } from '../ops/OpsUi';

interface ReminderEmail {
  id: string;
  name: string;
  when: string;
  changed: boolean;
  subject: string;
  body: string;
}
interface Person {
  reference: string;
  name: string;
  email: string;
  kind: string;
}
interface RemindersData {
  on: boolean;
  canSend: boolean;
  emails: ReminderEmail[];
  next: Array<Person & { date: string; subject: string; text: string }>;
  sent: Array<Person & { at: string; failed: boolean }>;
}
type Answer = Partial<RemindersData> & { error?: string; sentTo?: string };

const PROBLEM = 'This did not work. Please check your connection and try again.';

async function ask(body: object): Promise<{ ok: boolean; data: Answer }> {
  try {
    const res = await apiFetchJson<Answer>('/api/db/reminders', { method: 'POST', body });
    return { ok: res.ok, data: res.ok ? res.data : { error: res.data.error || PROBLEM } };
  } catch {
    return { ok: false, data: { error: PROBLEM } };
  }
}

const words = (email: ReminderEmail) =>
  ['{name}', '{reference}', '{tour}', '{departure}', '{link}', ...(email.id.startsWith('payment') ? ['{amount}', '{due}'] : ['{missing}'])].join(', ');

const EditEmail: React.FC<{ email: ReminderEmail; onClose: () => void; onSaved: (data: RemindersData) => void }> = ({ email, onClose, onSaved }) => {
  const [subject, setSubject] = useState(email.subject);
  const [body, setBody] = useState(email.body);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const save = async (text: { subject: string; body: string } | null) => {
    setSaving(true);
    setError('');
    const { ok, data } = await ask({ save: { texts: { [email.id]: text } } });
    setSaving(false);
    if (ok) onSaved(data as RemindersData);
    else setError(data.error || PROBLEM);
  };
  return (
    <FormModal
      title={email.name}
      intro={`${email.when}. The site fills in these words: ${words(email)}`}
      error={error}
      saving={saving}
      saveLabel="Save text"
      onClose={onClose}
      onSubmit={() => void save({ subject, body })}
      wide
      extra={
        email.changed && (
          <button type="button" disabled={saving} onClick={() => void save(null)} className={SECONDARY}>
            Back to the original text
          </button>
        )
      }
    >
      <label className={LABEL}>
        Subject
        <input required maxLength={200} value={subject} onChange={(e) => setSubject(e.target.value)} className={FIELD} />
      </label>
      <label className={LABEL}>
        Text
        <textarea required rows={16} maxLength={6000} value={body} onChange={(e) => setBody(e.target.value)} className={FIELD} />
      </label>
    </FormModal>
  );
};

/** Automatic emails to travellers about payments and missing details: the switch, the texts and who gets one. */
export const RemindersPanel: React.FC<{ onBanner: (message: string) => void }> = ({ onBanner }) => {
  const [data, setData] = useState<RemindersData | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<ReminderEmail | null>(null);

  const run = useCallback(async (body: object): Promise<Answer | null> => {
    setBusy(true);
    setError('');
    const { ok, data: answer } = await ask(body);
    setBusy(false);
    if (!ok) {
      setError(answer.error || PROBLEM);
      return null;
    }
    if (answer.emails) setData(answer as RemindersData);
    return answer;
  }, []);
  useEffect(() => {
    void run({});
  }, [run]);

  if (!data) {
    return (
      <Empty>
        {error || 'Loading…'}{' '}
        {error && (
          <button type="button" onClick={() => void run({})} className="cursor-pointer font-semibold underline">
            Try again
          </button>
        )}
      </Empty>
    );
  }
  const nameOf = (kind: string) => data.emails.find((e) => e.id === kind)?.name || kind;
  const today = new Date().toISOString().slice(0, 10);

  const toggle = async () => {
    const dueNow = data.next.filter((n) => n.date === today).length;
    if (!data.on && !window.confirm(`Turn on the reminder emails? ${dueNow > 0 ? `${dueNow} can go out today.` : 'None are due today.'}`)) return;
    if (await run({ save: { on: !data.on } })) onBanner(data.on ? 'Reminder emails are off.' : 'Reminder emails are on.');
  };
  const test = async (email: ReminderEmail) => {
    const answer = await run({ test: email.id });
    if (answer?.sentTo) onBanner(`Test email sent to ${answer.sentTo}.`);
  };

  return (
    <div className="space-y-6 text-xs">
      <section className={`${CARD} flex flex-wrap items-center justify-between gap-4 p-5`}>
        <div className="min-w-0 flex-1 basis-64">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Reminder emails are{' '}
            <span className={data.on ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-500'}>{data.on ? 'on' : 'off'}</span>
          </h2>
          <p className="mt-1 text-slate-500">
            Each reminder goes out once per payment or trip. A booking gets none while a traveller waits for your answer, or within two days of an email from your team.
          </p>
          {!data.canSend && <p className="mt-1 font-medium text-red-600 dark:text-red-400">Email is not set up on the server, so nothing can be sent.</p>}
        </div>
        <button type="button" disabled={busy} onClick={() => void toggle()} className={data.on ? SECONDARY : PRIMARY}>
          {data.on ? 'Turn off' : 'Turn on'}
        </button>
      </section>
      {error && <p role="alert" className="font-medium text-red-600 dark:text-red-400">{error}</p>}

      <section>
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">The emails</h2>
        <ul className={`${CARD} mt-2 divide-y divide-slate-200 dark:divide-slate-800`}>
          {data.emails.map((e) => (
            <li key={e.id} className="flex flex-wrap items-start justify-between gap-3 p-4">
              <details className="min-w-0 flex-1 basis-64">
                <summary className="cursor-pointer font-semibold text-slate-900 dark:text-white">
                  {e.name} <span className="font-normal text-slate-500">· {e.when}</span>
                </summary>
                <p className="mt-2 break-words font-semibold">{e.subject}</p>
                <p className="mt-1 whitespace-pre-line break-words text-slate-600 dark:text-slate-300">{e.body}</p>
              </details>
              <div className="flex gap-1.5">
                <button type="button" onClick={() => setEditing(e)} className={SECONDARY}>
                  Edit
                </button>
                <button type="button" disabled={busy} onClick={() => void test(e)} className={SECONDARY}>
                  Send me a test
                </button>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
          {data.on ? 'Next two weeks' : 'Next two weeks, if you turn them on'} ({data.next.length})
        </h2>
        <p className="mt-0.5 text-slate-500">If the traveller pays or adds the details before then, the email is not sent.</p>
        {data.next.length > 0 ? (
          <ul className={`${CARD} mt-2 divide-y divide-slate-200 dark:divide-slate-800`}>
            {data.next.map((n) => (
              <li key={n.reference + n.kind + n.date} className="p-4">
                <details>
                  <summary className="cursor-pointer break-words">
                    <strong className="text-slate-900 dark:text-white">{n.name || n.email}</strong> · {n.reference} · {nameOf(n.kind)} ·{' '}
                    {n.date === today ? 'today' : formatShortUtcDate(n.date)}
                  </summary>
                  <p className="mt-2 break-words text-slate-500">To {n.email}</p>
                  <p className="mt-1 break-words font-semibold">{n.subject}</p>
                  <p className="mt-1 whitespace-pre-line break-words text-slate-600 dark:text-slate-300">{n.text}</p>
                </details>
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-2">
            <Empty>No reminders are due in the next two weeks.</Empty>
          </div>
        )}
      </section>

      {data.sent.length > 0 && (
        <section>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">Sent</h2>
          <ul className={`${CARD} mt-2 divide-y divide-slate-200 dark:divide-slate-800`}>
            {data.sent.map((s) => (
              <li key={s.reference + s.kind + s.at} className="break-words p-4">
                <strong className="text-slate-900 dark:text-white">{s.name || s.email}</strong> · {s.reference} · {nameOf(s.kind)} · {new Date(s.at).toLocaleString()}
                {s.failed && <span className="block font-medium text-red-600 dark:text-red-400">This email may not have gone out. Please write to the traveller from Operations.</span>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {editing && (
        <EditEmail
          email={editing}
          onClose={() => setEditing(null)}
          onSaved={(saved) => {
            setData(saved);
            setEditing(null);
            onBanner('The text is saved.');
          }}
        />
      )}
    </div>
  );
};
