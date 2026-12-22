import React, { useMemo, useState } from 'react';
import type { Booking } from '../../context/AuthContext';
import { localToday } from '../../utils/opsDesk';
import { cancelledWithMoney, money, salesByCurrency, type SalesLine } from '../../utils/salesReport';
import { CARD, Empty, SECONDARY } from '../ops/OpsUi';

interface SalesOverviewProps {
  bookings: Booking[];
  pendingReviews: number;
  openInquiries: number;
  onOpenReviews: () => void;
  onOpenOperations: () => void;
}

const monthName = (key: string) =>
  new Date(`${key}-15T00:00:00`).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
const dayName = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });

const Lines: React.FC<{ title: string; note: string; lines: SalesLine[]; currency: string; label: (line: SalesLine) => string }> = ({
  title,
  note,
  lines,
  currency,
  label,
}) => {
  const max = Math.max(1, ...lines.map((l) => l.bookedCents));
  return (
    <div className={`${CARD} p-4 sm:p-5`}>
      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{title}</h3>
      <p className="mt-0.5 text-xs text-slate-500">{note}</p>
      <ul className="mt-3 space-y-3 text-xs">
        {lines.map((line) => (
          <li key={line.key}>
            <div className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 break-words font-medium text-slate-900 dark:text-white">{label(line)}</span>
              <span className="shrink-0 font-semibold tabular-nums text-slate-900 dark:text-white">{money(line.bookedCents, currency)}</span>
            </div>
            <div className="mt-1 h-2 rounded-r bg-slate-100 dark:bg-slate-800">
              <div className="h-2 rounded-r bg-primary" style={{ width: `${Math.max(1, (line.bookedCents / max) * 100)}%` }} />
            </div>
            <p className="mt-1 tabular-nums text-slate-500">
              {line.bookings} {line.bookings === 1 ? 'booking' : 'bookings'} · {line.travellers}{' '}
              {line.travellers === 1 ? 'traveller' : 'travellers'} · {money(line.paidCents, currency)} paid so far
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
};

export const SalesOverview: React.FC<SalesOverviewProps> = ({ bookings, pendingReviews, openInquiries, onOpenReviews, onOpenOperations }) => {
  const [period, setPeriod] = useState<'year' | '12' | 'all'>('12');
  const today = localToday();
  const since = period === 'all' ? '' : period === 'year' ? `${today.slice(0, 4)}-01-01` : `${Number(today.slice(0, 4)) - 1}${today.slice(4)}`;
  const sales = useMemo(() => salesByCurrency(bookings, today, since), [bookings, today, since]);
  const cancelled = useMemo(() => cancelledWithMoney(bookings), [bookings]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">Sales and payments</h1>
          <p className="mt-1 text-xs text-slate-500">
            Confirmed and pending bookings, each in its own currency. For advisor bookings, the amount after commission.
          </p>
        </div>
        <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
          Booked in{' '}
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value as typeof period)}
            className="ml-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs text-foreground"
          >
            <option value="12">the last 12 months</option>
            <option value="year">this year</option>
            <option value="all">all time</option>
          </select>
        </label>
      </div>

      {(pendingReviews > 0 || openInquiries > 0 || cancelled.length > 0) && (
        <div className={`${CARD} space-y-2 p-4 text-xs`} aria-label="Needs you">
          {pendingReviews > 0 && (
            <p className="flex flex-wrap items-center justify-between gap-2">
              <span>
                {pendingReviews} {pendingReviews === 1 ? 'review is' : 'reviews are'} waiting for you to read.
              </span>
              <button type="button" onClick={onOpenReviews} className={SECONDARY}>
                Open reviews
              </button>
            </p>
          )}
          {openInquiries > 0 && (
            <p className="flex flex-wrap items-center justify-between gap-2">
              <span>
                {openInquiries} open {openInquiries === 1 ? 'enquiry' : 'enquiries'} in the operations desk.
              </span>
              <button type="button" onClick={onOpenOperations} className={SECONDARY}>
                Open operations
              </button>
            </p>
          )}
          {cancelled.length > 0 && (
            <p>
              Cancelled, but the payment is still with you: {cancelled.map((b) => `${b.reference} (${b.leadName})`).join(', ')}. Refund it in
              Stripe, or keep it if your terms allow.
            </p>
          )}
        </div>
      )}

      {sales.length === 0 && <Empty>No bookings in this period.</Empty>}

      {sales.map((s) => {
        const tiles = [
          { label: 'Booked', value: s.bookedCents, note: `${s.bookings} ${s.bookings === 1 ? 'booking' : 'bookings'}${s.advisorCents ? `, ${money(s.advisorCents, s.currency)} from advisors` : ''}` },
          { label: 'Paid so far', value: s.paidCents, note: `${Math.round((s.paidCents / Math.max(1, s.bookedCents)) * 100)}% of what is booked` },
          { label: 'Still to come', value: s.dueCents, note: 'Not paid yet' },
          { label: 'Overdue', value: s.overdueCents, note: s.overdueCents ? 'Due date has passed' : 'Nothing is late' },
        ];
        return (
          <section key={s.currency} aria-label={`Sales in ${s.currency}`} className="space-y-4">
            {sales.length > 1 && <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">{s.currency}</h2>}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {tiles.map((t) => (
                <div key={t.label} className={`${CARD} min-w-0 p-4`}>
                  <p className="text-xs font-medium text-slate-500">{t.label}</p>
                  <p
                    className={`mt-1 break-words text-lg font-semibold sm:text-2xl ${
                      t.label === 'Overdue' && t.value > 0 ? 'text-red-600' : 'text-slate-900 dark:text-white'
                    }`}
                  >
                    {money(t.value, s.currency)}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">{t.note}</p>
                </div>
              ))}
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <Lines title="By month" note="When the booking was made" lines={s.months.slice(0, 12)} currency={s.currency} label={(l) => monthName(l.key)} />
              <Lines
                title="By tour"
                note={s.tours.length > 8 ? `The best 8 of ${s.tours.length} tours sold` : 'Highest amount first'}
                lines={s.tours.slice(0, 8)}
                currency={s.currency}
                label={(l) => l.label}
              />
            </div>

            <div className={`${CARD} p-4 sm:p-5`}>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Next payments</h3>
              {s.payments.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500">Everything is paid.</p>
              ) : (
                <ul className="mt-2 divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {s.payments.slice(0, 12).map((p, i) => (
                    <li key={`${p.booking.reference}-${i}`} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 py-2">
                      <span className="min-w-0 break-words text-slate-700 dark:text-slate-300">
                        <span className="font-semibold text-slate-900 dark:text-white">{p.booking.leadName}</span> · {p.booking.reference} · {p.label}
                      </span>
                      <span className="tabular-nums">
                        <span className={p.overdue ? 'font-semibold text-red-600' : 'text-slate-500'}>
                          {p.overdue ? 'Late since' : 'Due'} {dayName(p.dueDate)}
                        </span>{' '}
                        · <span className="font-semibold text-slate-900 dark:text-white">{money(p.amountCents, s.currency)}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {s.payments.length > 12 && <p className="mt-2 text-xs text-slate-500">And {s.payments.length - 12} more later.</p>}
            </div>
          </section>
        );
      })}
    </div>
  );
};
