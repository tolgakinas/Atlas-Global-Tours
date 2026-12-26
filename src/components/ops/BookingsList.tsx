import React from 'react';
import { Edit2, FileText, Lock, Mail, MapPin, Printer, Users } from 'lucide-react';
import type { Booking, Departure } from '../../context/AuthContext';
import { useCurrency } from '../../context/CurrencyContext';
import { localToday } from '../../utils/opsDesk';
import { openAnswer } from '../../utils/emailTemplates';
import type { OpsPermissions } from '../OperationsCockpitGate';
import { CARD, DeleteButton, Empty, SECONDARY } from './OpsUi';

export type BookingAction = 'manifest' | 'trip' | 'voucher' | 'email' | 'files' | 'payments' | 'notes' | 'toggle';

const PAYMENT: Record<Booking['paymentStatus'], [string, string]> = {
  paid: ['Paid', 'text-emerald-700 dark:text-emerald-400'],
  deposit_paid: ['Deposit paid', 'text-amber-700 dark:text-amber-400'],
  pending: ['Not paid', 'text-red-600 dark:text-red-400'],
  refunded: ['Refunded', 'text-slate-500'],
};
const STATUS: Record<Booking['status'], [string, string]> = {
  confirmed: ['Confirmed', 'text-emerald-700 dark:text-emerald-400'],
  pending: ['Pending', 'text-amber-700 dark:text-amber-400'],
  cancelled: ['Cancelled', 'text-red-600 dark:text-red-400'],
};

interface BookingsListProps {
  bookings: Booking[];
  departures: Departure[];
  perms: OpsPermissions;
  loading: boolean;
  onAction: (action: BookingAction, booking: Booking) => void;
  /** Given to admins only. Offered on cancelled bookings. */
  onDelete?: (booking: Booking) => void;
}

/** The bookings as cards that wrap to the width of the page, so nothing scrolls sideways. */
export const BookingsList: React.FC<BookingsListProps> = ({ bookings, departures, perms, loading, onAction, onDelete }) => {
  const { formatPrice } = useCurrency();
  if (bookings.length === 0) return <Empty>{loading ? 'Loading…' : 'No bookings match.'}</Empty>;

  return (
    <ul className={`${CARD} divide-y divide-slate-200 dark:divide-slate-800 text-xs`}>
      {bookings.map((b) => {
        const departure = departures.find((d) => d.tourSlug === b.tourSlug && d.startDate === b.departureDate);
        const finished = b.status !== 'cancelled' && (departure?.endDate || b.departureDate) < localToday();
        const paid = b.paymentStatus === 'paid' || b.paymentStatus === 'deposit_paid';
        const canToggle = b.status !== 'confirmed' || !paid || perms.canCancelPaidBookings;
        const advisor = b.isAdvisorBooking ? b.advisorDetails : undefined;
        const [payment, paymentTone] = PAYMENT[b.paymentStatus];
        const [status, statusTone] = finished ? ['Finished', 'text-slate-500'] : STATUS[b.status];
        const lastEmail = b.staffMessages?.[b.staffMessages.length - 1];
        const answer = openAnswer({ booking: b });
        const act = (action: BookingAction) => () => onAction(action, b);

        return (
          <li key={b.id} className="space-y-3 px-4 py-4 sm:px-5">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1.5fr)_minmax(0,1.6fr)_minmax(0,1fr)]">
              <div className="min-w-0">
                <p className="break-words font-mono font-semibold text-slate-900 dark:text-white">{b.reference}</p>
                <p className="text-slate-500">
                  {b.isAdvisorBooking ? 'Advisor' : 'Direct'} · booked {new Date(b.createdAt).toLocaleDateString()}
                </p>
                <p className={`font-semibold ${statusTone}`}>{status}</p>
              </div>
              <div className="min-w-0 break-words">
                <p className="font-semibold text-slate-900 dark:text-white">{b.leadName}</p>
                <p className="text-slate-500">
                  {advisor ? `${advisor.agencyName} · ${advisor.advisorName}` : [b.leadEmail, b.leadPhone].filter(Boolean).join(' · ')}
                </p>
              </div>
              <div className="min-w-0 break-words">
                <p className="font-semibold text-slate-900 dark:text-white">{b.tourTitle}</p>
                <p className="tabular-nums text-slate-500">
                  {b.departureDate} · {b.guests} {b.guests === 1 ? 'traveller' : 'travellers'}
                </p>
              </div>
              <div className="min-w-0">
                <p className={`font-semibold ${paymentTone}`}>{payment}</p>
                {perms.canDispatchFinance && (
                  <p className="tabular-nums text-slate-500">
                    {formatPrice(b.totalPriceCents, b.currency)}
                    {advisor && ` · you receive ${formatPrice(advisor.netOperatorAmountCents || 0, b.currency)}`}
                  </p>
                )}
              </div>
            </div>

            {(b.dietaryNotes || b.specialRequests || lastEmail) && (
              <div className="space-y-0.5 break-words text-slate-500">
                {b.dietaryNotes && <p className="text-amber-700 dark:text-amber-400">Dietary: {b.dietaryNotes}</p>}
                {b.specialRequests && <p>Note: {b.specialRequests}</p>}
                {answer && (
                  <p className="font-medium text-sky-700 dark:text-sky-400">
                    New answer from {answer.by}: {answer.text.length > 160 ? `${answer.text.slice(0, 160)}...` : answer.text}
                  </p>
                )}
                {!answer && lastEmail && (
                  <p>
                    Last email: {lastEmail.subject} · {lastEmail.by}, {new Date(lastEmail.at).toLocaleDateString()}
                  </p>
                )}
              </div>
            )}

            <div className="flex flex-wrap gap-1.5">
              <button type="button" onClick={act('voucher')} className={SECONDARY}>
                <Printer className="size-3" /> Voucher
              </button>
              <button type="button" onClick={act('trip')} className={SECONDARY}>
                <MapPin className="size-3" /> Trip details
              </button>
              <button type="button" onClick={act('manifest')} className={SECONDARY}>
                <Users className="size-3" /> Manifest
              </button>
              <button type="button" onClick={act('email')} className={SECONDARY}>
                <Mail className="size-3" /> Email
              </button>
              <button type="button" onClick={act('files')} className={SECONDARY}>
                <FileText className="size-3" /> Documents{b.files?.length ? ` (${b.files.length})` : ''}
              </button>
              {perms.canModifyPayments && (
                <button type="button" onClick={act('payments')} className={SECONDARY}>
                  Payments
                </button>
              )}
              <button type="button" onClick={act('notes')} className={SECONDARY}>
                <Edit2 className="size-3" /> Notes
              </button>
              {canToggle ? (
                <button type="button" onClick={act('toggle')} className={SECONDARY}>
                  {b.status === 'confirmed' ? 'Cancel booking' : 'Confirm booking'}
                </button>
              ) : (
                <span title="Only an admin can cancel a paid booking" className="inline-flex items-center gap-1 px-2 text-slate-500">
                  <Lock className="size-3" /> Paid
                </span>
              )}
              {onDelete && b.status === 'cancelled' && (
                <DeleteButton
                  label="Delete"
                  confirm={(paid || b.paidAmountCents) && b.paymentStatus !== 'refunded' ? 'Money was received. Delete for good?' : 'Yes, delete for good'}
                  onDelete={() => onDelete(b)}
                />
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
};
