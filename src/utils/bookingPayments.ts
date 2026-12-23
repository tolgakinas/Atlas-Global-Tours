import type { Booking } from '../context/AuthContext';
import { netOf } from './advisorMoney';
import type { InstallmentItem } from './paymentPlans';

export interface PaymentRow {
  /** 0 is the first payment; instalments keep their own number. */
  number: number;
  label: string;
  amountCents: number;
  currency: string;
  dueDate?: string;
  paid: boolean;
  payUrl?: string;
}

/** Every payment to us in order: the first one, then its instalments. An advisor pays the net price. */
export function bookingPaymentRows(booking: Booking): PaymentRow[] {
  const installments = booking.installments || [];
  const later = installments.reduce((sum, item) => sum + item.amountCents, 0);
  const first = Math.max(0, netOf(booking) - later);
  const allPaid = booking.paymentStatus === 'paid';
  const open = booking.status !== 'cancelled' && booking.paymentStatus !== 'refunded';
  return [
    ...(first > 0
      ? [
          {
            number: 0,
            label: installments.length > 0 ? 'Deposit' : 'Full payment',
            amountCents: first,
            currency: booking.currency,
            paid: allPaid || booking.paymentStatus === 'deposit_paid',
          },
        ]
      : []),
    ...installments.map((item) => ({
      number: item.installmentNumber,
      label: installments.length === 1 ? 'Final payment' : `Payment ${item.installmentNumber} of ${installments.length}`,
      amountCents: item.amountCents,
      currency: item.currency || booking.currency,
      dueDate: item.dueDate,
      paid: allPaid || item.status === 'paid',
      payUrl: open ? item.paymentLinkUrl || undefined : undefined,
    })),
  ];
}

export function bookingPaymentTotals(booking: Booking) {
  const rows = bookingPaymentRows(booking);
  const paidCents = rows.filter((r) => r.paid).reduce((sum, r) => sum + r.amountCents, 0);
  const totalCents = netOf(booking);
  return { totalCents, paidCents, dueCents: Math.max(0, totalCents - paidCents) };
}

/** The booking changes that follow from staff marking one payment as received or not. */
export function markPayment(booking: Booking, row: PaymentRow, paid: boolean): Partial<Booking> {
  const rows = bookingPaymentRows(booking).map((r) => (r.number === row.number ? { ...r, paid } : r));
  const paidCents = rows.filter((r) => r.paid).reduce((sum, r) => sum + r.amountCents, 0);
  const installments: InstallmentItem[] = (booking.installments || []).map((item) => ({
    ...item,
    status: rows.find((r) => r.number === item.installmentNumber)?.paid ? 'paid' : 'pending',
  }));
  return {
    installments,
    paidAmountCents: paidCents,
    remainingBalanceCents: Math.max(0, netOf(booking) - paidCents),
    // "deposit_paid" also stands for "the first payment is in".
    paymentStatus: rows.every((r) => r.paid) ? 'paid' : rows[0]?.paid ? 'deposit_paid' : 'pending',
  };
}
