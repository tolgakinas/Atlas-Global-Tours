import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useAuth, type Booking } from '../context/AuthContext';
import { bookingPaymentTotals } from '../utils/bookingPayments';
import { evaluateInstallmentEligibility, formatExactCurrency } from '../utils/paymentPlans';

/** Lets the traveller spread what is still to pay over fewer or more payments. */
export const ChangePaymentPlan: React.FC<{ booking: Booking }> = ({ booking }) => {
  const { changePaymentPlan } = useAuth();
  const unpaid = (booking.installments || []).filter((i) => i.status !== 'paid').length;
  const max = Math.max(1, evaluateInstallmentEligibility(booking.departureDate).maxAllowedTerms);
  const choices = Array.from({ length: max }, (_, i) => i + 1).filter((n) => n !== unpaid);
  const [open, setOpen] = useState(false);
  const [terms, setTerms] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  // Only bookings the server holds have an update date.
  const possible = unpaid > 0 && choices.length > 0 && booking.updatedAt && booking.paymentStatus !== 'paid';
  if (!possible && !message) return null;

  const { dueCents } = bookingPaymentTotals(booking);
  const chosen = choices.includes(terms) ? terms : choices[0];

  const save = async () => {
    setBusy(true);
    setMessage(null);
    const result = await changePaymentPlan(booking.reference, chosen);
    setBusy(false);
    if (result.ok) setOpen(false);
    setMessage(
      result.ok
        ? { ok: true, text: 'Your new payment plan is saved. Your voucher shows it too.' }
        : { ok: false, text: result.error || 'The payment plan could not be changed. Please try again.' }
    );
  };

  return (
    <div className="pt-1 text-xs">
      {message && (
        <p role="status" className={`mb-2 font-medium ${message.ok ? 'text-emerald-700 dark:text-emerald-300' : 'text-destructive'}`}>
          {message.text}
        </p>
      )}
      {possible && !open && (
        <button
          type="button"
          onClick={() => {
            setOpen(true);
            setMessage(null);
          }}
          className="font-semibold text-primary hover:underline cursor-pointer"
        >
          Change payment plan
        </button>
      )}
      {possible && open && (
        <div className="space-y-2 rounded-md border border-border/70 bg-background p-2.5">
          <label className="block font-semibold text-foreground">
            Pay the remaining {formatExactCurrency(dueCents, booking.currency)} in
            <select
              value={chosen}
              onChange={(e) => setTerms(Number(e.target.value))}
              className="mt-1 block w-full rounded-md border border-input bg-background px-2.5 py-1.5 font-normal text-foreground"
            >
              {choices.map((n) => (
                <option key={n} value={n}>
                  {n === 1 ? '1 payment' : `${n} payments of about ${formatExactCurrency(Math.floor(dueCents / n / 100) * 100, booking.currency)}`}
                </option>
              ))}
            </select>
          </label>
          <p className="text-muted-foreground">
            The last payment is due 7 days before departure. Your old payment links stop working, and we email you the
            new ones.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={save}
              className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50 cursor-pointer"
            >
              {busy && <Loader2 className="size-3 animate-spin" />} Save new plan
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setOpen(false)}
              className="rounded-md border border-input px-3 py-1.5 font-semibold text-foreground hover:bg-muted cursor-pointer"
            >
              Keep my plan
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
