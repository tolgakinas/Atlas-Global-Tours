import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Check, CheckCircle, Clock, Mail, Phone, Printer, X, XCircle } from 'lucide-react';
import { useAuth, type Booking } from '../context/AuthContext';
import { TOURS_DATA } from '../data/toursData';
import { resolveTourCode } from '../utils/bookingReference';
import { bookingPaymentRows, bookingPaymentTotals } from '../utils/bookingPayments';
import { formatExactCurrency } from '../utils/paymentPlans';
import { useBookingSync } from '../utils/useBookingSync';
import { hasFlightDetails, type FlightLeg } from '../utils/travellerDetails';

interface AdvisorClientVoucherProps {
  booking: Booking;
  onClose: () => void;
}

interface VoucherTraveller {
  name: string;
  dob?: string;
  nationality?: string;
  passport?: string;
  passportExpiry?: string;
  room?: string;
  notes: [label: string, value: string][];
}

/** "2027-12-24" -> "Fri, 24 Dec 2027"; other text is shown as it is. */
function formatDate(value?: string | null, weekday = false): string {
  if (!value || !/^\d{4}-\d{2}-\d{2}/.test(value)) return value || '';
  return new Date(`${value.slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-GB', {
    weekday: weekday ? 'short' : undefined,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function addDays(isoDate: string, days: number): string {
  const time = Date.parse(`${isoDate}T00:00:00Z`);
  return Number.isNaN(time) ? '' : new Date(time + days * 86400000).toISOString().slice(0, 10);
}

/** Drops empty answers, so the voucher prints only what the traveller told us. */
function told(value?: string | null): string {
  const text = (value || '').trim();
  return /^(none|none reported|standard|standard dining|no dietary restrictions submitted|n\/a|-)$/i.test(text) ? '' : text;
}

/** True when the notes were edited in the traveller portal, which changes the booking but not each traveller. */
function hasNewDietaryNotes(booking: Booking): boolean {
  const original = (booking.travellers || [])
    .map((t, i) => (t.dietaryNotes?.trim() ? `${i === 0 ? 'Lead' : `Traveller ${i + 1}`}: ${t.dietaryNotes.trim()}` : ''))
    .filter(Boolean)
    .join('; ');
  return Boolean(booking.dietaryNotes?.trim()) && booking.dietaryNotes!.trim() !== original;
}

function flightText(leg?: FlightLeg): string {
  return [leg?.airlineFlightNumber, leg?.airport, formatDate(leg?.date), leg?.time].filter(Boolean).join(' · ');
}

function voucherTravellers(booking: Booking): VoucherTraveller[] {
  const clients = booking.advisorDetails?.clients;
  if (clients?.length) {
    return clients.map((c) => ({
      name: [c.firstName, c.middleName, c.lastName].filter(Boolean).join(' '),
      dob: c.dob,
      nationality: c.passportCountry,
      passport: c.passportNumber,
      passportExpiry: c.passportExpiry,
      room: booking.tourType === 'day' ? undefined : c.roomPreference,
      notes: [
        ['Dietary', told(c.dietaryRequirements)],
        ['Medical', told(c.medicalConditions)],
      ],
    }));
  }
  if (booking.travellers?.length) {
    const dietaryChanged = hasNewDietaryNotes(booking);
    return booking.travellers.map((t, i) => ({
      name: t.fullName,
      dob: t.dateOfBirth,
      nationality: t.nationality,
      passport: t.passportNumber,
      passportExpiry: t.passportExpiry,
      notes: [
        ['Dietary', dietaryChanged ? '' : told(t.dietaryNotes)],
        ['Insurance', [t.insuranceProvider, t.insurancePolicyNumber].filter(Boolean).join(', ')],
        [
          'Emergency contact',
          // The lead traveller's contact can be edited later in the traveller portal.
          (i === 0 && booking.emergencyContactName
            ? [booking.emergencyContactName, booking.emergencyContactPhone]
            : [t.nextOfKinName, t.nextOfKinPhone]
          )
            .filter(Boolean)
            .join(', '),
        ],
        ['Own arrival', t.hasSeparateFlight ? flightText(t.flightDetails?.arrival) : ''],
        ['Own departure', t.hasSeparateFlight ? flightText(t.flightDetails?.departure) : ''],
      ],
    }));
  }
  return [{ name: booking.leadName, notes: [['Dietary', told(booking.dietaryNotes)]] }];
}

const Fact: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="min-w-0">
    <dt className="text-[0.68rem] text-zinc-500">{label}</dt>
    <dd className="mt-0.5 text-sm font-semibold text-zinc-900">{children}</dd>
  </div>
);

const SectionTitle: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <h2 className="font-sans! text-xs font-bold text-[#005596]">{children}</h2>
);

/**
 * Travel voucher for travellers and advisors, always showing the booking as it is
 * now. Travellers see their payments; advisor vouchers never show a price.
 */
export const AdvisorClientVoucher: React.FC<AdvisorClientVoucherProps> = ({ booking: opened, onClose }) => {
  const { bookings } = useAuth();
  useBookingSync();
  const booking =
    bookings.find((b) => b.reference === opened.reference && b.leadEmail === opened.leadEmail) || opened;
  const tour = TOURS_DATA.find((t) => t.id === booking.tourId || t.slug === booking.tourSlug);
  const tourCode = resolveTourCode({
    tourCode: booking.tourCode,
    code: tour?.code,
    tourId: booking.tourId,
    tourSlug: booking.tourSlug,
  });
  const advisor = booking.advisorDetails;
  const isDayTour = tour ? tour.tour_type === 'day' || tour.days === 1 : booking.tourType === 'day';
  const travellers = voucherTravellers(booking);
  const hasPassports = travellers.some((t) => t.passport);

  const departure = tour?.departuresList?.find((d) => d.start_date === booking.departureDate);
  const endDate = isDayTour
    ? ''
    : departure?.end_date || (tour ? addDays(booking.departureDate, tour.days - 1) : '');
  const rooms = isDayTour ? '' : booking.specialRequests?.match(/Room Configuration: (.*)/)?.[1] || '';
  const requests = (booking.specialRequests || '')
    .split('\n')
    .filter((line) => !/^(Room Configuration|Promo code to check):/.test(line))
    .join('\n')
    .replace(/^Special Requests: /, '')
    .trim();
  const bookingNotes = [
    ['Dietary', booking.travellers?.length && hasNewDietaryNotes(booking) ? booking.dietaryNotes : ''],
    ['Requests', requests],
  ].filter(([, value]) => value);
  const flights = hasFlightDetails(booking.flightDetails) ? booking.flightDetails : null;
  const flightLines = flights
    ? ([['Arrival', flights.arrival], ['Departure', flights.departure]] as const)
        .map(([label, leg]) => [label, flightText(leg)])
        .filter(([, text]) => text)
    : [];

  const trip = booking.tripDetails;
  const guide = trip?.guideName || booking.assignedGuide || '';
  const updatedAt = [booking.updatedAt, trip?.updatedAt].filter(Boolean).sort().pop();

  const showPayments = !booking.isAdvisorBooking && booking.totalPriceCents > 0;
  const payments = showPayments ? bookingPaymentRows(booking) : [];
  const totals = bookingPaymentTotals(booking);
  const discountCents = (booking.promoDiscountCents || 0) + (booking.fullPayDiscountCents || 0);
  const planName = booking.installments?.length
    ? `Deposit and ${booking.installments.length} payment${booking.installments.length === 1 ? '' : 's'}`
    : 'One full payment';
  const today = new Date().toISOString().slice(0, 10);

  // Tours without a fixed meeting place carry a general line instead of an address.
  const place = trip?.meetingPoint ? trip.meetingPoint.replace(/\.\s*$/, '') : /central meeting point/i.test(tour?.meeting_point || '') ? '' : tour?.meeting_point || '';
  const startTime = trip?.meetingTime ? trip.meetingTime : isDayTour ? departure?.departure_time || tour?.departure_time || '' : '';

  const status =
    booking.status === 'cancelled' || booking.paymentStatus === 'refunded'
      ? { label: 'Cancelled', Icon: XCircle, style: 'border-red-300 text-red-700' }
      : booking.status === 'pending' || booking.paymentStatus === 'pending'
      ? { label: 'Awaiting confirmation', Icon: Clock, style: 'border-amber-300 text-amber-800' }
      : { label: 'Confirmed', Icon: CheckCircle, style: 'border-emerald-300 text-emerald-800' };

  // The browser suggests the page title as the name of the saved PDF.
  useEffect(() => {
    const pageTitle = document.title;
    const before = () => {
      document.title = `Atlas Global Tours voucher ${booking.reference}`;
    };
    const after = () => {
      document.title = pageTitle;
    };
    window.addEventListener('beforeprint', before);
    window.addEventListener('afterprint', after);
    return () => {
      window.removeEventListener('beforeprint', before);
      window.removeEventListener('afterprint', after);
      after();
    };
  }, [booking.reference]);

  return createPortal(
    <div className="voucher-print fixed inset-0 z-[60] overflow-y-auto bg-black/75 p-3 backdrop-blur-sm sm:p-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Travel voucher ${booking.reference}`}
        className="voucher-frame mx-auto w-full max-w-3xl overflow-hidden rounded-2xl bg-white text-zinc-800 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-zinc-200 bg-zinc-50 px-4 py-3 sm:px-6 print:hidden">
          <span className="text-sm font-semibold text-zinc-800">
            Travel voucher
            {advisor && <span className="hidden font-normal text-zinc-500 sm:inline"> · shows no prices</span>}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#005596] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#00447a]"
            >
              <Printer className="size-3.5" />
              <span>Print / Save PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close voucher"
              className="cursor-pointer rounded-lg p-2 text-zinc-500 transition-colors hover:bg-zinc-200 hover:text-zinc-800"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>

        <div className="voucher-sheet space-y-5 p-5 text-xs leading-relaxed sm:p-8 print:space-y-3.5 print:leading-normal">
          <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#005596] pb-4">
            <div>
              <img src="/atlas-logo.png" alt="Atlas Global Tours" className="h-8 w-auto object-contain" />
              <p className="mt-2 text-sm font-semibold text-zinc-900">Travel voucher</p>
              <p className="text-zinc-500">Please show this to your guide, on paper or on your phone.</p>
            </div>
            <div className="sm:text-right print:text-right">
              <span
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold ${status.style}`}
              >
                <status.Icon className="size-3.5" /> {status.label}
              </span>
              <p className="mt-1.5 text-lg font-bold tracking-wide text-zinc-900">{booking.reference}</p>
              <p className="text-zinc-500">
                {updatedAt ? `Updated ${formatDate(updatedAt)}` : `Issued ${formatDate(booking.createdAt)}`}
              </p>
            </div>
          </header>

          <section>
            <h1 className="font-display text-2xl font-bold leading-tight text-zinc-900">{booking.tourTitle}</h1>
            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4 print:grid-cols-4">
              <Fact label={isDayTour ? 'Date' : 'Starts'}>{formatDate(booking.departureDate, true)}</Fact>
              {endDate && <Fact label="Ends">{formatDate(endDate, true)}</Fact>}
              {isDayTour && tour?.duration_hours ? (
                <Fact label="Duration">
                  {tour.duration_hours} hour{tour.duration_hours === 1 ? '' : 's'}
                </Fact>
              ) : null}
              <Fact label="Travellers">{booking.guests}</Fact>
              <Fact label="Tour code">{tourCode}</Fact>
            </dl>
            {rooms && (
              <p className="mt-3">
                <span className="text-zinc-500">Rooms:</span> {rooms}
              </p>
            )}
          </section>

          <section>
            <SectionTitle>Meeting point</SectionTitle>
            <p className="mt-1">
              {place && <strong className="font-semibold text-zinc-900">{place}. </strong>}
              {startTime && <strong className="font-semibold text-zinc-900">Start time {startTime}. </strong>}
              {!place
                ? 'Our team will email you where and when to meet before departure.'
                : isDayTour && !startTime
                ? 'Our team will confirm your start time by email.'
                : ''}
            </p>
            {guide && (
              <p className="mt-1">
                <span className="text-zinc-500">Guide:</span> {guide}
                {trip?.guidePhone && ` · ${trip.guidePhone}`}
              </p>
            )}
            {trip?.notes && <p className="mt-1 whitespace-pre-line [overflow-wrap:anywhere]">{trip.notes}</p>}
          </section>

          {trip && trip.hotels.length > 0 && (
            <section>
              <SectionTitle>Hotels</SectionTitle>
              {trip.hotels.map((hotel, i) => (
                <div
                  key={i}
                  className="flex break-inside-avoid flex-wrap justify-between gap-x-6 border-b border-zinc-200 py-1.5"
                >
                  <div className="min-w-0">
                    <span className="font-semibold text-zinc-900">{hotel.name}</span>
                    {hotel.city && <span>, {hotel.city}</span>}
                    {(hotel.address || hotel.phone) && (
                      <span className="block text-zinc-500">
                        {[hotel.address, hotel.phone].filter(Boolean).join(' · ')}
                      </span>
                    )}
                  </div>
                  <span>
                    {[formatDate(hotel.checkIn), formatDate(hotel.checkOut)].filter(Boolean).join(' to ')}
                  </span>
                </div>
              ))}
            </section>
          )}

          <section>
            <SectionTitle>Travellers</SectionTitle>
            <table className="mt-1.5 w-full text-left">
              <thead className="border-b border-zinc-300 text-[0.68rem] text-zinc-500">
                <tr>
                  <th className="py-1 pr-3 font-medium">Name</th>
                  {hasPassports && <th className="py-1 pr-3 font-medium">Born</th>}
                  {hasPassports && <th className="py-1 font-medium">Passport</th>}
                </tr>
              </thead>
              <tbody>
                {travellers.map((t, idx) => {
                  const notes = t.notes.filter(([, value]) => value);
                  return (
                    <tr key={idx} className="break-inside-avoid border-b border-zinc-200 align-top">
                      <td className="py-2 pr-3">
                        <span className="font-semibold text-zinc-900">
                          {idx + 1}. {t.name}
                        </span>
                        {t.room && <span className="text-zinc-500"> · {t.room} room</span>}
                        {notes.map(([label, value]) => (
                          <span key={label} className="block [overflow-wrap:anywhere]">
                            <span className="text-zinc-500">{label}:</span> {value}
                          </span>
                        ))}
                      </td>
                      {hasPassports && <td className="whitespace-nowrap py-2 pr-3">{formatDate(t.dob)}</td>}
                      {hasPassports && (
                        <td className="py-2">
                          <span className="font-semibold text-zinc-900">{t.passport}</span>
                          {t.nationality && <span> ({t.nationality})</span>}
                          {t.passportExpiry && (
                            <span className="block text-zinc-500">Expires {formatDate(t.passportExpiry)}</span>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!booking.travellers?.length && !advisor?.clients?.length && booking.guests > 1 && (
              <p className="mt-1.5 text-zinc-500">
                And {booking.guests - 1} more traveller{booking.guests === 2 ? '' : 's'} in this booking.
              </p>
            )}
            {bookingNotes.map(([label, value]) => (
              <p key={label} className="mt-2 whitespace-pre-line [overflow-wrap:anywhere]">
                <span className="text-zinc-500">{label}:</span> {value}
              </p>
            ))}
          </section>

          {flightLines.length > 0 && (
            <section className="break-inside-avoid">
              <SectionTitle>Flights</SectionTitle>
              {flightLines.map(([label, text]) => (
                <p key={label} className="mt-1">
                  <span className="text-zinc-500">{label}:</span> {text}
                </p>
              ))}
            </section>
          )}

          {showPayments && (
            <section className="break-inside-avoid">
              <SectionTitle>Payments</SectionTitle>
              <dl className="mt-1.5 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4 print:grid-cols-4">
                <Fact label="Total price">{formatExactCurrency(totals.totalCents, booking.currency)}</Fact>
                <Fact label="Paid">{formatExactCurrency(totals.paidCents, booking.currency)}</Fact>
                <Fact label="Still to pay">{formatExactCurrency(totals.dueCents, booking.currency)}</Fact>
                <Fact label="Payment plan">{planName}</Fact>
              </dl>
              {discountCents > 0 && (
                <p className="mt-1.5 text-zinc-500">
                  The total includes your discount of {formatExactCurrency(discountCents, booking.currency)}
                  {booking.promoCode ? ` (${booking.promoCode})` : ''}.
                </p>
              )}
              <table className="mt-2 w-full text-left">
                <thead className="border-b border-zinc-300 text-[0.68rem] text-zinc-500">
                  <tr>
                    <th className="py-1 pr-3 font-medium">Payment</th>
                    <th className="py-1 pr-3 font-medium">Due</th>
                    <th className="py-1 pr-3 font-medium">Amount</th>
                    <th className="py-1 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((row) => (
                    <tr key={row.number} className="break-inside-avoid border-b border-zinc-200 align-top">
                      <td className="py-1.5 pr-3 font-semibold text-zinc-900">
                        {row.label}
                        {!row.paid && row.payUrl && (
                          <a
                            href={row.payUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block font-normal text-[#005596] underline [overflow-wrap:anywhere]"
                          >
                            <span className="print:hidden">Pay online</span>
                            <span className="hidden print:inline">{row.payUrl.replace('https://', '')}</span>
                          </a>
                        )}
                      </td>
                      <td className="whitespace-nowrap py-1.5 pr-3">
                        {row.dueDate ? formatDate(row.dueDate) : 'With booking'}
                      </td>
                      <td className="whitespace-nowrap py-1.5 pr-3">{formatExactCurrency(row.amountCents, row.currency)}</td>
                      <td
                        className={`py-1.5 font-semibold ${
                          row.paid ? 'text-emerald-800' : row.dueDate && row.dueDate < today ? 'text-red-700' : 'text-amber-800'
                        }`}
                      >
                        {row.paid ? 'Paid' : row.dueDate && row.dueDate < today ? 'Overdue' : 'Due'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {tour && tour.includes.length > 0 && (
            <section className="break-inside-avoid">
              <SectionTitle>What is included</SectionTitle>
              <ul className="mt-1.5 gap-x-6 sm:columns-2 print:columns-2">
                {tour.includes.map((item) => (
                  <li key={item} className="mb-1 flex break-inside-avoid items-start gap-1.5">
                    <Check className="mt-0.5 size-3 shrink-0 text-[#005596]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <footer className="flex break-inside-avoid flex-wrap items-start justify-between gap-x-8 gap-y-3 rounded-lg bg-zinc-100 px-4 py-3">
            <div>
              <p className="font-semibold text-zinc-900">Need help before or during your trip?</p>
              <p className="flex flex-wrap gap-x-4">
                <span className="inline-flex items-center gap-1.5">
                  <Phone className="size-3" /> +1(505) 581 6707
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="size-3" /> info@atlasglobaltours.com
                </span>
              </p>
            </div>
            {advisor && (
              <div>
                <p className="font-semibold text-zinc-900">Booked by {advisor.agencyName}</p>
                <p>
                  {advisor.advisorName} · {advisor.advisorEmail}
                </p>
              </div>
            )}
          </footer>
        </div>
      </div>
    </div>,
    document.body
  );
};
