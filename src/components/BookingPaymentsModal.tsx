import React, { useState } from 'react';
import { X } from 'lucide-react';
import { useAuth, type Booking } from '../context/AuthContext';
import { bookingPaymentRows, bookingPaymentTotals, markPayment } from '../utils/bookingPayments';
import { formatExactCurrency, formatShortUtcDate } from '../utils/paymentPlans';

/** Lets an admin record payments that did not come by card, such as bank transfers. */
export const BookingPaymentsModal: React.FC<{ booking: Booking; onClose: () => void }> = ({ booking: opened, onClose }) => {
  const { bookings, updateBooking } = useAuth();
  const booking = bookings.find((b) => b.reference === opened.reference && b.leadEmail === opened.leadEmail) || opened;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const totals = bookingPaymentTotals(booking);
  const money = (cents: number) => formatExactCurrency(cents, booking.currency);

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/70 p-4 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Payments of ${booking.reference}`}
        className="mx-auto my-8 w-full max-w-lg space-y-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-xs shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">Payments</h2>
            <p className="mt-1 text-slate-500">
              {booking.reference} · {booking.leadName}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="cursor-pointer rounded-md p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="size-5" />
          </button>
        </div>
        <p className="text-slate-600 dark:text-slate-300">
          Total {money(totals.totalCents)} · paid {money(totals.paidCents)} · still to pay {money(totals.dueCents)}
        </p>
        <ul className="divide-y divide-slate-200 dark:divide-slate-800">
          {bookingPaymentRows(booking).map((row) => (
            <li key={row.number} className="flex items-center justify-between gap-3 py-2.5">
              <span>
                <strong className="text-slate-900 dark:text-white">{row.label}</strong> · {money(row.amountCents)}
                {row.dueDate && <span className="block text-slate-500">Due {formatShortUtcDate(row.dueDate)}</span>}
              </span>
              {row.number === 0 && booking.stripePaymentIntentId ? (
                <span className="font-semibold text-emerald-700 dark:text-emerald-400">Paid by card</span>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    setError('');
                    const saved = await updateBooking(booking.reference, markPayment(booking, row, !row.paid));
                    setBusy(false);
                    if (!saved) setError('This is not saved on the server yet. We will try again when you reopen the desk.');
                  }}
                  className="cursor-pointer whitespace-nowrap rounded-md bg-slate-100 dark:bg-slate-800 px-2.5 py-1.5 font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50"
                >
                  {row.paid ? 'Mark as not paid' : 'Mark as paid'}
                </button>
              )}
            </li>
          ))}
        </ul>
        <p className="text-slate-500">Marking a payment as paid also closes its online payment link.</p>
        {error && (
          <p role="alert" className="font-medium text-red-600">
            {error}
          </p>
        )}
      </div>
    </div>
  );
};
