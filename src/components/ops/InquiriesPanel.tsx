import React, { useState } from 'react';
import { FileText, Mail, Phone, Plus, Search } from 'lucide-react';
import { useAuth, type Inquiry, type Mailbox } from '../../context/AuthContext';
import { openAnswer } from '../../utils/emailTemplates';
import { MessageLog, MessageModal } from './MessageModal';
import { TemplatesModal } from './TemplatesModal';
import { CARD, DeleteButton, Empty, FIELD, FormModal, LABEL, PRIMARY, SECONDARY } from './OpsUi';

const STATUS: Record<Inquiry['status'], { label: string; tone: string }> = {
  new: { label: 'New', tone: 'text-red-600 dark:text-red-400' },
  contacted: { label: 'Contacted', tone: 'text-sky-700 dark:text-sky-400' },
  quoted: { label: 'Quoted', tone: 'text-amber-700 dark:text-amber-400' },
  booked: { label: 'Booked', tone: 'text-emerald-700 dark:text-emerald-400' },
  archived: { label: 'Archived', tone: 'text-slate-500' },
};
/** Nothing more to do for these. */
const DONE: Array<Inquiry['status']> = ['booked', 'archived'];
const BLANK = { name: '', email: '', phone: '', destination: '', travelDate: '', guests: '', message: '' };
const NEW_FIELDS: Array<[keyof typeof BLANK, string, string]> = [
  ['name', 'Name', 'text'],
  ['email', 'Email', 'email'],
  ['phone', 'Phone', 'tel'],
  ['destination', 'Destination or tour', 'text'],
  ['travelDate', 'Travel dates', 'text'],
  ['guests', 'Travellers', 'text'],
];

const MAIL_PROBLEM: Record<NonNullable<Mailbox['problem']>, string> = {
  setup: 'Email is not set up on the server, so answers cannot show here.',
  connect: 'The mailbox could not be reached. It is tried again every minute; answers are safe in your mailbox.',
  login: 'did not accept the sign-in, so answers cannot show here. Please check the mailbox password in atlas-mail-config.php.',
  read: 'The mailbox could not be read just now. It is tried again every minute; answers are safe in your mailbox.',
};

const when = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

const InquiryCard: React.FC<{ inquiry: Inquiry; me: string; canDelete: boolean; onReply: () => void }> = ({
  inquiry: i,
  me,
  canDelete,
  onReply,
}) => {
  const { saveDeskItem, removeDeskItem, closeAnswer } = useAuth();
  const answer = openAnswer({ inquiry: i });
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const run = async (work: Promise<{ ok: boolean; error?: string }>) => {
    setBusy(true);
    setError('');
    const result = await work;
    setBusy(false);
    if (!result.ok) setError(result.error || 'This could not be saved.');
    return result.ok;
  };

  return (
    <li className={`${CARD} min-w-0 space-y-3 p-5 text-xs`}>
      <div className="flex items-center justify-between gap-2">
        <span className={`font-semibold ${STATUS[i.status].tone}`}>{STATUS[i.status].label}
          {answer && <span className="ml-2 rounded-full bg-sky-700 px-2 py-0.5 text-white">New answer</span>}
        </span>
        <time dateTime={i.createdAt} className="tabular-nums text-slate-500">
          {when(i.createdAt)}
        </time>
      </div>
      <div>
        <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">{i.name}</h3>
        <p className="break-words text-slate-500 dark:text-slate-400">{[i.email, i.phone].filter(Boolean).join(' · ')}</p>
        <p className="mt-1 font-medium text-slate-700 dark:text-slate-300">
          {[i.destination, i.travelDate, i.guests && `${i.guests} travelling`].filter(Boolean).join(' · ')}
        </p>
        <p className="text-slate-500">
          {[i.source, i.bookingReference && `Booking ${i.bookingReference}`].filter(Boolean).join(' · ')}
        </p>
      </div>
      <p className="max-h-48 overflow-y-auto whitespace-pre-line break-words border-l-2 border-slate-200 dark:border-slate-700 pl-3 leading-relaxed text-slate-700 dark:text-slate-300">
        {i.message}
      </p>

      <div className="flex flex-wrap items-center gap-2">
        {i.email && (
          <button type="button" onClick={onReply} className={PRIMARY}>
            <Mail className="size-3" /> Reply
          </button>
        )}
        {answer && (
          <button type="button" disabled={busy} onClick={() => void run(closeAnswer({ inquiry: i }))} className={SECONDARY}>
            No reply needed
          </button>
        )}
        {i.phone && (
          <a href={`tel:${i.phone.replace(/[^\d+]/g, '')}`} className={SECONDARY}>
            <Phone className="size-3" /> Call
          </a>
        )}
        <label className="flex items-center gap-1.5 text-slate-500">
          Status
          <select
            value={i.status}
            disabled={busy}
            onChange={(e) => void run(saveDeskItem('inquiry', { id: i.id, status: e.target.value }))}
            className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1.5 font-medium text-foreground"
          >
            {Object.entries(STATUS).map(([value, { label }]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-slate-500">
        <span>
          Handled by <strong className="text-slate-800 dark:text-slate-200">{i.assignedStaff || 'nobody yet'}</strong>
        </span>
        <button
          type="button"
          disabled={busy}
          onClick={() => void run(saveDeskItem('inquiry', { id: i.id, assignedStaff: i.assignedStaff === me ? '' : me }))}
          className={SECONDARY}
        >
          {i.assignedStaff === me ? 'Give back' : i.assignedStaff ? 'Take over' : 'I will handle it'}
        </button>
      </div>

      <div className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-3">
        <MessageLog entries={i.noteLog || []} />
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (note.trim()) void run(saveDeskItem('inquiry', { id: i.id }, note.trim())).then((ok) => ok && setNote(''));
          }}
          className="flex gap-2"
        >
          <input
            value={note}
            maxLength={1000}
            onChange={(e) => setNote(e.target.value)}
            aria-label={`Note about ${i.name}`}
            placeholder="Add a note for the team"
            className={`${FIELD} mt-0 min-w-0`}
          />
          <button type="submit" disabled={busy || !note.trim()} className={SECONDARY}>
            Add
          </button>
        </form>
        {error && (
          <p role="alert" className="font-medium text-red-600">
            {error}
          </p>
        )}
        {canDelete && (
          <DeleteButton label="Delete enquiry" disabled={busy} onDelete={() => void run(removeDeskItem('inquiry', { id: i.id }))} />
        )}
      </div>
    </li>
  );
};

interface InquiriesPanelProps {
  me: string;
  canDelete: boolean;
  search: string;
  onSearch: (value: string) => void;
}

/** Every enquiry sent through the website, plus those the team adds from calls and emails. */
export const InquiriesPanel: React.FC<InquiriesPanelProps> = ({ me, canDelete, search, onSearch }) => {
  const { desk, saveDeskItem } = useAuth();
  const [status, setStatus] = useState<'open' | 'done' | 'all' | Inquiry['status']>('open');
  const [replyTo, setReplyTo] = useState<Inquiry | null>(null);
  const [showTemplates, setShowTemplates] = useState(false);
  const [draft, setDraft] = useState<typeof BLANK | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const q = search.trim().toLowerCase();
  const shown = desk.inquiries
    .filter((i) =>
      // A search looks through everything, also what is finished.
      q
        ? [i.name, i.email, i.phone, i.destination, i.message, i.assignedStaff, i.bookingReference].some((v) =>
            v?.toLowerCase().includes(q)
          )
        : status === 'all' ||
          (status === 'open' ? !DONE.includes(i.status) || Boolean(openAnswer({ inquiry: i })) : status === 'done' ? DONE.includes(i.status) : i.status === status)
    )
    // Travellers waiting for a reply to their answer come first.
    .sort(
      (a, b) =>
        Number(Boolean(openAnswer({ inquiry: b }))) - Number(Boolean(openAnswer({ inquiry: a }))) || b.createdAt.localeCompare(a.createdAt)
    );

  const add = async () => {
    if (!draft) return;
    if (!draft.email.trim() && !draft.phone.trim()) {
      setError('Please enter an email address or a phone number.');
      return;
    }
    setSaving(true);
    const id = `staff-${crypto.randomUUID().slice(0, 18)}`;
    const result = await saveDeskItem('inquiry', { ...draft, id, assignedStaff: me });
    setSaving(false);
    if (result.ok) setDraft(null);
    else setError(result.error || '');
  };

  return (
    <div className="space-y-5">
      <div className={`${CARD} flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between`}>
        <div className="relative max-w-md flex-1">
          <Search className="absolute left-3 top-2.5 size-4 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => onSearch(e.target.value)}
            aria-label="Search enquiries"
            placeholder="Search by name, email, destination..."
            className={`${FIELD} mt-0 pl-9`}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as typeof status)}
            aria-label="Show"
            className={`${FIELD} mt-0 w-auto`}
          >
            <option value="open">Open</option>
            <option value="done">Done</option>
            {Object.entries(STATUS).map(([value, { label }]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
            <option value="all">All</option>
          </select>
          <button type="button" onClick={() => setShowTemplates(true)} className={SECONDARY}>
            <FileText className="size-3" /> Templates
          </button>
          <button
            type="button"
            onClick={() => {
              setError('');
              setDraft(BLANK);
            }}
            className={PRIMARY}
          >
            <Plus className="size-3.5" /> Add enquiry
          </button>
        </div>
      </div>

      {desk.mailbox && (
        <p className={`text-xs ${desk.mailbox.problem ? 'text-amber-700 dark:text-amber-400' : 'text-slate-500'}`}>
          {desk.mailbox.problem === 'login' && `${desk.mailbox.address} `}
          {desk.mailbox.problem
            ? MAIL_PROBLEM[desk.mailbox.problem]
            : `Answers sent to ${desk.mailbox.address} show here by themselves.${desk.mailbox.checkedAt ? ` Last checked ${when(desk.mailbox.checkedAt)}.` : ''}`}
        </p>
      )}

      {shown.length === 0 ? (
        <Empty>
          {q ? 'No enquiry matches your search.' : 'No enquiries here. New ones from the website appear by themselves.'}
        </Empty>
      ) : (
        <ul className="grid items-start gap-4 md:grid-cols-2">
          {shown.map((i) => (
            <InquiryCard key={i.id} inquiry={i} me={me} canDelete={canDelete} onReply={() => setReplyTo(i)} />
          ))}
        </ul>
      )}

      {replyTo && <MessageModal to={{ inquiry: replyTo }} staff={me} onClose={() => setReplyTo(null)} />}
      {showTemplates && <TemplatesModal onClose={() => setShowTemplates(false)} />}

      {draft && (
        <FormModal
          title="Add enquiry"
          intro="For enquiries by phone, email or in person."
          saveLabel="Save enquiry"
          saving={saving}
          error={error}
          onClose={() => setDraft(null)}
          onSubmit={() => void add()}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            {NEW_FIELDS.map(([name, label, type]) => (
              <label key={name} className={LABEL}>
                {label}
                <input
                  type={type}
                  required={name === 'name'}
                  value={draft[name]}
                  onChange={(e) => setDraft({ ...draft, [name]: e.target.value })}
                  className={FIELD}
                />
              </label>
            ))}
          </div>
          <label className={LABEL}>
            What they want
            <textarea
              required
              rows={4}
              value={draft.message}
              onChange={(e) => setDraft({ ...draft, message: e.target.value })}
              className={FIELD}
            />
          </label>
        </FormModal>
      )}
    </div>
  );
};
