import React, { useMemo, useState } from 'react';
import { INITIAL_REVIEWS, type Review } from '../../data/reviewsData';
import { saveSite, type AdminSiteData } from '../../utils/siteData';
import { StarRating } from '../StarRating';
import { CARD, DeleteButton, Empty, FIELD, FormModal, LABEL, SECONDARY } from '../ops/OpsUi';

type Status = 'pending' | 'published' | 'hidden';
interface Row {
  review: Review;
  status: Status;
  builtIn: boolean;
}

const TABS: Array<{ id: Status; label: string; empty: string }> = [
  { id: 'pending', label: 'To read', empty: 'No review is waiting. New ones from the website appear here first.' },
  { id: 'published', label: 'On the website', empty: 'No review is on the website.' },
  { id: 'hidden', label: 'Hidden', empty: 'Nothing is hidden.' },
];

interface ReviewsPanelProps {
  records: AdminSiteData['reviews'];
  tourTitle: (slug: string) => string;
  /** Loads the reviews again after a change. */
  onChanged: () => Promise<void>;
  onBanner: (message: string) => void;
}

export const ReviewsPanel: React.FC<ReviewsPanelProps> = ({ records, tourTitle, onChanged, onBanner }) => {
  const rows = useMemo<Row[]>(() => {
    const byId = new Map(records.map((r) => [r.id, r]));
    return [
      ...records.filter((r) => !r.builtIn).map((r) => ({ review: r as unknown as Review, status: r.status, builtIn: false })),
      ...INITIAL_REVIEWS.map((review) => {
        const own = byId.get(review.id);
        const hostReply = own?.hostReply === false ? undefined : own?.hostReply || review.hostReply;
        return { review: { ...review, hostReply }, status: own?.status || ('published' as const), builtIn: true };
      }),
    ].sort((a, b) => b.review.createdAt.localeCompare(a.review.createdAt));
  }, [records]);

  const [tab, setTab] = useState<Status>(rows.some((r) => r.status === 'pending') ? 'pending' : 'published');
  const [replyTo, setReplyTo] = useState<Row | null>(null);
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const change = async (row: Row, data: { status?: Status; reply?: string } | null, done: string) => {
    setBusy(true);
    setError('');
    const result = await saveSite({ kind: 'review', id: row.review.id, builtIn: row.builtIn, ...(data ? { data } : { remove: true }) });
    if (result.ok) {
      await onChanged();
      onBanner(done);
      setReplyTo(null);
    } else setError(result.error || '');
    setBusy(false);
  };

  const shown = rows.filter((r) => r.status === tab);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Which reviews">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-pressed={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`${SECONDARY} ${tab === t.id ? 'border-slate-900 dark:border-white' : ''}`}
          >
            {t.label} ({rows.filter((r) => r.status === t.id).length})
          </button>
        ))}
      </div>
      {error && !replyTo && (
        <p role="alert" className="text-xs font-medium text-red-600">
          {error}
        </p>
      )}
      {shown.length === 0 && <Empty>{TABS.find((t) => t.id === tab)?.empty}</Empty>}
      <ul className="space-y-3">
        {shown.map((row) => {
          const r = row.review;
          return (
            <li key={r.id} className={`${CARD} space-y-2 p-4 text-xs`}>
              <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                <div className="min-w-0">
                  <p className="break-words font-semibold text-slate-900 dark:text-white">{tourTitle(r.tourSlug)}</p>
                  <p className="break-words text-slate-500">
                    {[r.authorName, r.authorLocation, r.travelMonth, r.authorEmail].filter(Boolean).join(' · ')}
                  </p>
                </div>
                <StarRating rating={r.rating} size="xs" showValue />
              </div>
              <div className="break-words text-slate-700 dark:text-slate-300">
                <p className="font-semibold text-slate-900 dark:text-white">{r.title}</p>
                <p className="mt-0.5 whitespace-pre-line">{r.comment}</p>
              </div>
              {!row.builtIn && (
                <p className={r.isVerified ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}>
                  {r.isVerified
                    ? 'This email address has a booking on this tour that has started or finished.'
                    : 'No past booking on this tour has this email address. It shows without the “Verified Traveler” mark.'}
                </p>
              )}
              {r.hostReply && (
                <p className="break-words rounded-lg bg-slate-50 dark:bg-slate-800/60 px-3 py-2 text-slate-600 dark:text-slate-300">
                  <span className="font-semibold">{r.hostReply.author}:</span> {r.hostReply.comment}
                </p>
              )}
              <div className="flex flex-wrap gap-1.5">
                {row.status !== 'published' && (
                  <button type="button" disabled={busy} onClick={() => void change(row, { status: 'published' }, 'The review is on the website.')} className={SECONDARY}>
                    Publish
                  </button>
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setError('');
                    setReply(r.hostReply?.comment || '');
                    setReplyTo(row);
                  }}
                  className={SECONDARY}
                >
                  {r.hostReply ? 'Edit answer' : 'Answer'}
                </button>
                {row.status !== 'hidden' && (
                  <button type="button" disabled={busy} onClick={() => void change(row, { status: 'hidden' }, 'The review is hidden.')} className={SECONDARY}>
                    Hide
                  </button>
                )}
                {!row.builtIn && <DeleteButton label="Delete" disabled={busy} onDelete={() => void change(row, null, 'The review is deleted.')} />}
              </div>
            </li>
          );
        })}
      </ul>
      {replyTo && (
        <FormModal
          title="Answer this review"
          intro={`Everyone reads it under the review of ${replyTo.review.authorName}. It carries your name.`}
          error={error}
          saving={busy}
          saveLabel="Save answer"
          onClose={() => setReplyTo(null)}
          onSubmit={() => void change(replyTo, { reply }, reply.trim() ? 'Your answer is saved.' : 'The answer is removed.')}
        >
          <label className={LABEL}>
            Answer
            <textarea rows={6} value={reply} onChange={(e) => setReply(e.target.value)} className={FIELD} autoFocus />
          </label>
          <p className="text-xs text-slate-500">Leave it empty to remove the answer.</p>
        </FormModal>
      )}
    </div>
  );
};
