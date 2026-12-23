import React, { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import type { Booking } from '../../context/AuthContext';
import { advisorTotals, commissionState, netOf, type CommissionState } from '../../utils/advisorMoney';
import { formatExactCurrency as money } from '../../utils/paymentPlans';

const STATE: Record<CommissionState, [string, string]> = {
  earned: ['Earned', 'text-emerald-700 dark:text-emerald-400'],
  expected: ['Expected, net price not received yet', 'text-amber-700 dark:text-amber-400'],
  none: ['Cancelled, no commission', 'text-muted-foreground'],
};

function downloadCsv(bookings: Booking[], name: string) {
  // A leading = + - @ would make a spreadsheet read the text as a formula.
  const cell = (value: string | number) => `"${String(value).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
  const amount = (cents: number) => (cents / 100).toFixed(2);
  const rows = [
    ['Reference', 'Booked on', 'Tour', 'Departure', 'Client', 'Travelers', 'Currency', 'Client price', 'Commission %', 'Commission', 'Net price to us', 'Status'],
    ...bookings.map((b) => {
      const none = commissionState(b) === 'none';
      return [
        b.reference, b.createdAt.slice(0, 10), b.tourTitle, b.departureDate, b.leadName, b.guests, b.currency, amount(b.totalPriceCents),
        b.advisorDetails?.commissionRatePercent ?? 0, amount(none ? 0 : b.advisorDetails?.commissionAmountCents || 0),
        amount(none ? 0 : netOf(b)), STATE[commissionState(b)][0],
      ];
    }),
  ];
  const url = URL.createObjectURL(new Blob([`\uFEFF${rows.map((r) => r.map(cell).join(',')).join('\r\n')}`], { type: 'text/csv' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

/** What the advisor has earned, booking by booking, each in the currency it was sold in. */
export const AdvisorEarnings: React.FC<{ bookings: Booking[] }> = ({ bookings }) => {
  const [year, setYear] = useState('all');
  const years = useMemo(() => Array.from(new Set(bookings.map((b) => b.createdAt.slice(0, 4)))).sort().reverse(), [bookings]);
  const shown = useMemo(
    () =>
      bookings
        .filter((b) => year === 'all' || b.createdAt.startsWith(year))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [bookings, year]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="max-w-xl">
          <h2 className="font-display text-xl font-bold text-foreground">Your earnings</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Your client pays you the client price and you pay us the net price. The difference is your commission. It counts as earned once we have received the net price.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Year"
            value={year}
            onChange={(e) => setYear(e.target.value)}
            className="rounded-lg border border-input bg-background px-3 py-2 text-xs font-semibold text-foreground"
          >
            <option value="all">All years</option>
            {years.map((y) => (
              <option key={y} value={y}>
                Booked in {y}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={shown.length === 0}
            onClick={() => downloadCsv(shown, `atlas-earnings-${year}.csv`)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-background px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-50"
          >
            <Download className="size-3.5" /> Download for Excel
          </button>
        </div>
      </div>

      {advisorTotals(shown).map((t) => (
        <dl key={t.currency} className="grid grid-cols-2 gap-x-4 gap-y-5 rounded-2xl border border-border bg-card p-5 lg:grid-cols-4">
          {[
            ['Earned', t.earnedCents, 'text-emerald-700 dark:text-emerald-400'],
            ['Expected', t.expectedCents, 'text-amber-700 dark:text-amber-400'],
            ['Net price still to pay us', t.openCents, 'text-foreground'],
            ['Sold to clients', t.clientCents, 'text-foreground'],
          ].map(([label, cents, tone]) => (
            <div key={label as string} className="min-w-0">
              <dt className="text-xs text-muted-foreground">
                {label} ({t.currency})
              </dt>
              <dd className={`mt-0.5 break-words font-display text-xl font-bold tabular-nums sm:text-2xl ${tone}`}>{money(cents as number, t.currency)}</dd>
            </div>
          ))}
        </dl>
      ))}

      {shown.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
          Your commission appears here after your first booking.
        </p>
      ) : (
        <ul className="divide-y divide-border rounded-2xl border border-border bg-card text-sm">
          {shown.map((b) => {
            const state = commissionState(b);
            const [label, tone] = STATE[state];
            return (
              <li key={b.id} className="grid gap-x-4 gap-y-2 px-5 py-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1.6fr)_minmax(0,1.2fr)]">
                <div className="min-w-0 break-words">
                  <p className="font-mono text-xs font-bold text-primary">{b.reference}</p>
                  <p className="font-semibold text-foreground">{b.tourTitle}</p>
                  <p className="text-xs text-muted-foreground">
                    {b.leadName} · departs {b.departureDate} · booked {b.createdAt.slice(0, 10)}
                  </p>
                </div>
                <div className="min-w-0 text-xs tabular-nums text-muted-foreground">
                  <p>Client price {money(b.totalPriceCents, b.currency)}</p>
                  <p>Net price to us {money(netOf(b), b.currency)}</p>
                  <p>Commission {b.advisorDetails?.commissionRatePercent ?? 0}%</p>
                </div>
                <div className="min-w-0 lg:text-right">
                  <p className={`font-display text-lg font-bold tabular-nums ${tone}`}>
                    {money(state === 'none' ? 0 : b.advisorDetails?.commissionAmountCents || 0, b.currency)}
                  </p>
                  <p className={`text-xs ${tone}`}>{label}</p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
