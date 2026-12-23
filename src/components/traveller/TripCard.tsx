import React from 'react';
import { AlertTriangle, Check, Circle, ExternalLink, MapPin, MessageSquare, PlaneLanding, Printer, Utensils } from 'lucide-react';
import type { Booking } from '../../context/AuthContext';
import type { Tour } from '../../data/toursData';
import { bookingPaymentRows, bookingPaymentTotals } from '../../utils/bookingPayments';
import { localToday } from '../../utils/opsDesk';
import { formatExactCurrency, formatShortUtcDate } from '../../utils/paymentPlans';
import { formatFlightLegText, hasFlightDetails } from '../../utils/travellerDetails';
import { isDayTrip, tripChecklist, tripEnd, type CheckItem } from '../../utils/tripChecklist';
import { ChangePaymentPlan } from '../ChangePaymentPlan';
import { newMessages, PRIMARY, SECONDARY } from './TravellerUi';

const ICON = {
  done: <Check className="mt-0.5 size-4 shrink-0 text-success" aria-label="Done" />,
  open: <Circle className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-label="To do" />,
  problem: <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" aria-label="Needs attention" />,
};
const PAY =
  'inline-flex shrink-0 items-center gap-1 rounded-md bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground hover:bg-primary/90';

function when(booking: Booking, end: string): string {
  if (booking.status === 'cancelled') return 'Cancelled';
  const today = localToday();
  if (end < today) return 'Finished';
  const days = Math.round((Date.parse(booking.departureDate) - Date.parse(today)) / 86_400_000);
  if (days <= 0) return days === 0 ? 'Starts today' : 'On the way now';
  return days === 1 ? 'Starts tomorrow' : `Starts in ${days} days`;
}

export type TripAction = 'voucher' | 'details' | 'contact' | 'message' | 'cancel' | 'tour';

interface TripCardProps {
  booking: Booking;
  tour?: Tour;
  onAction: (action: TripAction, booking: Booking) => void;
}

export const TripCard: React.FC<TripCardProps> = ({ booking: b, tour, onAction }) => {
  const end = tripEnd(b, tour);
  const cancelled = b.status === 'cancelled';
  const upcoming = !cancelled && end >= localToday();
  const day = isDayTrip(b, tour);
  const checklist = upcoming ? tripChecklist(b, tour) : [];
  const rows = bookingPaymentRows(b);
  const totals = bookingPaymentTotals(b);
  const trip = b.tripDetails;
  const guide = trip?.guideName || b.assignedGuide;
  const meeting = [trip?.meetingPoint, trip?.meetingTime].filter(Boolean).join(', ');
  const unread = newMessages(b);
  const act = (action: TripAction) => () => onAction(action, b);
  const LABEL: Record<NonNullable<CheckItem['action']>, string> = { details: 'Add details', contact: 'Add', message: 'Write to us' };

  return (
    <li className="space-y-5 rounded-xl border border-border bg-card p-4 shadow-sm sm:p-6">
      <div className="flex gap-4">
        <img src={b.tourImage} alt="" className="size-16 shrink-0 rounded-lg border border-border object-cover sm:size-24" />
        <div className="min-w-0 flex-1">
          <p className={`text-xs font-bold ${cancelled ? 'text-destructive' : upcoming ? 'text-primary' : 'text-muted-foreground'}`}>{when(b, end)}</p>
          <h3 className="font-display text-lg font-bold leading-snug text-foreground">
            <button type="button" onClick={act('tour')} className="cursor-pointer break-words text-left hover:text-primary">
              {b.tourTitle}
            </button>
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            {formatShortUtcDate(b.departureDate)}
            {end !== b.departureDate && ` to ${formatShortUtcDate(end)}`} · {b.guests} {b.guests === 1 ? 'traveller' : 'travellers'} ·{' '}
            <span className="font-mono">{b.reference}</span>
          </p>
        </div>
      </div>

      {checklist.length > 0 && (
        <section>
          <h4 className="text-xs font-bold text-foreground">Before you travel</h4>
          <ul className="mt-1 divide-y divide-border">
            {checklist.map((item) => (
              <li key={item.id} className="flex items-start gap-2.5 py-2 text-sm">
                {ICON[item.state]}
                <span className="min-w-0 flex-1 break-words text-foreground">
                  {item.title}
                  {item.detail && <span className="block text-xs text-muted-foreground">{item.detail}</span>}
                </span>
                {item.payUrl ? (
                  <a href={item.payUrl} target="_blank" rel="noopener noreferrer" className={PAY}>
                    Pay now <ExternalLink className="size-3" />
                  </a>
                ) : (
                  item.action && (
                    <button type="button" onClick={act(item.action)} className="shrink-0 cursor-pointer py-1 text-xs font-semibold text-primary hover:underline">
                      {item.state === 'open' || item.action === 'message' ? LABEL[item.action] : item.state === 'done' ? 'Change' : 'Check'}
                    </button>
                  )
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {(upcoming || (!cancelled && (guide || trip))) && (
        <section className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          <div className="min-w-0 break-words">
            <h4 className="flex items-center gap-1.5 text-xs font-bold text-foreground">
              <MapPin className="size-3.5 text-primary" /> Your trip
            </h4>
            {(guide || upcoming) && (
              <p className="mt-1 text-muted-foreground">
                Guide: <span className="text-foreground">{guide || 'to be confirmed'}</span>
                {trip?.guidePhone && `, ${trip.guidePhone}`}
              </p>
            )}
            {(meeting || upcoming) && (
              <p className="text-muted-foreground">
                Meeting point: <span className="text-foreground">{meeting || 'to be confirmed'}</span>
              </p>
            )}
            {!day &&
              (trip?.hotels?.length ? (
                trip.hotels.map((h) => (
                  <p key={h.name + h.checkIn} className="text-muted-foreground">
                    Hotel: <span className="text-foreground">{[h.name, h.city].filter(Boolean).join(', ')}</span>
                    {h.checkIn && `, from ${formatShortUtcDate(h.checkIn)}`}
                  </p>
                ))
              ) : (
                upcoming && <p className="text-muted-foreground">Hotels: to be confirmed</p>
              ))}
            {trip?.notes && <p className="mt-1 whitespace-pre-line text-muted-foreground">{trip.notes}</p>}
          </div>
          {upcoming && (
          <div className="min-w-0 break-words text-muted-foreground">
            <h4 className="flex items-center gap-1.5 text-xs font-bold text-foreground">
              <Utensils className="size-3.5 text-primary" /> What we know about you
            </h4>
            {hasFlightDetails(b.flightDetails) && (
              <p className="mt-1">
                Arrival: {formatFlightLegText(b.flightDetails?.arrival)}
                <br />
                Departure: {formatFlightLegText(b.flightDetails?.departure)}
              </p>
            )}
            <p className="mt-1">Diet: {b.dietaryNotes || 'nothing noted'}</p>
            {b.specialRequests && <p>Requests: {b.specialRequests}</p>}
          </div>
          )}
        </section>
      )}

      {rows.length > 0 && (
        <details className="rounded-lg border border-border" open={upcoming && totals.dueCents > 0}>
          <summary className="cursor-pointer px-3 py-2 text-xs font-bold text-foreground">
            Payments: {formatExactCurrency(totals.paidCents, b.currency)} of {formatExactCurrency(totals.totalCents, b.currency)} received
            {b.paymentStatus === 'refunded' && ', refunded'}
          </summary>
          <ul className="divide-y divide-border border-t border-border px-3 text-xs">
            {rows.map((r) => (
              <li key={r.number} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2">
                <span className="text-foreground">
                  {r.label}
                  {r.dueDate && !r.paid && <span className="text-muted-foreground">, due {formatShortUtcDate(r.dueDate)}</span>}
                </span>
                <span className="flex items-center gap-3 tabular-nums">
                  <strong className="text-foreground">{formatExactCurrency(r.amountCents, r.currency)}</strong>
                  {r.paid ? (
                    <span className="font-semibold text-success">Received</span>
                  ) : r.payUrl ? (
                    <a href={r.payUrl} target="_blank" rel="noopener noreferrer" className={PAY}>
                      Pay <ExternalLink className="size-3" />
                    </a>
                  ) : (
                    <span className="text-muted-foreground">{cancelled ? 'Not paid' : 'Open'}</span>
                  )}
                </span>
              </li>
            ))}
          </ul>
          {upcoming && (b.installments?.length || 0) > 0 && (
            <div className="border-t border-border p-3">
              <ChangePaymentPlan booking={b} />
            </div>
          )}
        </details>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={act('voucher')} className={PRIMARY}>
          <Printer className="size-3.5" /> Travel voucher
        </button>
        {upcoming && !day && (
          <button type="button" onClick={act('details')} className={SECONDARY}>
            <PlaneLanding className="size-3.5 text-primary" /> Travellers and flights
          </button>
        )}
        {upcoming && (
          <button type="button" onClick={act('contact')} className={SECONDARY}>
            <Utensils className="size-3.5 text-primary" /> Diet and requests
          </button>
        )}
        <button type="button" onClick={act('message')} className={SECONDARY}>
          <MessageSquare className="size-3.5 text-primary" /> {unread > 0 ? `Messages (${unread} new)` : 'Messages'}
        </button>
        {!cancelled && b.departureDate > localToday() && (
          <button type="button" onClick={act('cancel')} className="ml-auto cursor-pointer py-1 text-xs text-muted-foreground hover:text-destructive hover:underline">
            Cancel booking
          </button>
        )}
      </div>
    </li>
  );
};
