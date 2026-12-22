import React, { useState } from 'react';
import { Loader2, Plus, Trash2, X } from 'lucide-react';
import { useAuth, type TripDetails, type TripHotel } from '../context/AuthContext';

interface TripDetailsModalProps {
  tourSlug: string;
  tourTitle: string;
  departureDate: string;
  suggestedGuide?: string | null;
  onClose: () => void;
}

const FIELD =
  'mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-400';
const EMPTY_HOTEL: TripHotel = { name: '', city: '', address: '', phone: '', checkIn: '', checkOut: '' };

/** Hotels, meeting point and guide of one departure. Every voucher of that departure shows them. */
export const TripDetailsModal: React.FC<TripDetailsModalProps> = ({
  tourSlug,
  tourTitle,
  departureDate,
  suggestedGuide,
  onClose,
}) => {
  const { trips, saveTripDetails, bookings, desk } = useAuth();
  const [trip, setTrip] = useState<TripDetails>(() => {
    const saved = trips.find((t) => t.tourSlug === tourSlug && t.departureDate === departureDate);
    return (
      saved || {
        tourSlug,
        departureDate,
        hotels: [],
        meetingPoint: '',
        meetingTime: '',
        guideName: suggestedGuide || '',
        guidePhone: '',
        notes: '',
      }
    );
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const affected = bookings.filter(
    (b) => b.tourSlug === tourSlug && b.departureDate === departureDate && b.status !== 'cancelled'
  ).length;

  const setHotel = (index: number, change: Partial<TripHotel>) =>
    setTrip((prev) => ({ ...prev, hotels: prev.hotels.map((h, i) => (i === index ? { ...h, ...change } : h)) }));

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    const result = await saveTripDetails(trip);
    setSaving(false);
    if (result.ok) onClose();
    else setError(result.error || 'The trip details could not be saved. Please try again.');
  };

  const input = (label: string, value: string, onChange: (value: string) => void, type = 'text', required = false) => (
    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
      {label}
      <input
        type={type}
        value={value}
        required={required}
        onChange={(e) => onChange(e.target.value)}
        className={FIELD}
      />
    </label>
  );

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/70 p-4 backdrop-blur-xs">
      <form
        onSubmit={handleSave}
        role="dialog"
        aria-modal="true"
        aria-label="Trip details"
        className="mx-auto my-4 w-full max-w-2xl space-y-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xl sm:p-8"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">Trip details</h2>
            <p className="mt-1 text-xs text-slate-500">
              {tourTitle} · {departureDate}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Shown on the voucher of every booking on this departure ({affected} now).
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="cursor-pointer rounded-md p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="size-5" />
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {input('Meeting point', trip.meetingPoint, (meetingPoint) => setTrip((p) => ({ ...p, meetingPoint })))}
          {input('Meeting time', trip.meetingTime, (meetingTime) => setTrip((p) => ({ ...p, meetingTime })))}
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
            Guide
            <input
              list="team-guides"
              value={trip.guideName}
              onChange={(e) => {
                const guideName = e.target.value;
                // Choosing someone from the guide list fills in their phone number too.
                const known = desk.guides.find((g) => g.name === guideName);
                setTrip((p) => ({ ...p, guideName, guidePhone: known?.phone || p.guidePhone }));
              }}
              className={FIELD}
            />
          </label>
          <datalist id="team-guides">
            {desk.guides.map((g) => (
              <option key={g.id} value={g.name} />
            ))}
          </datalist>
          {input('Guide phone', trip.guidePhone, (guidePhone) => setTrip((p) => ({ ...p, guidePhone })), 'tel')}
        </div>

        <div className="space-y-3">
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">Hotels</h3>
          {trip.hotels.map((hotel, i) => (
            <div key={i} className="space-y-3 rounded-lg border border-slate-200 dark:border-slate-800 p-3">
              <div className="grid gap-3 sm:grid-cols-2">
                {input('Hotel name', hotel.name, (name) => setHotel(i, { name }), 'text', true)}
                {input('City', hotel.city, (city) => setHotel(i, { city }))}
                {input('Check-in', hotel.checkIn, (checkIn) => setHotel(i, { checkIn }), 'date')}
                {input('Check-out', hotel.checkOut, (checkOut) => setHotel(i, { checkOut }), 'date')}
                {input('Address', hotel.address, (address) => setHotel(i, { address }))}
                {input('Phone', hotel.phone, (phone) => setHotel(i, { phone }), 'tel')}
              </div>
              <button
                type="button"
                onClick={() => setTrip((p) => ({ ...p, hotels: p.hotels.filter((_, k) => k !== i) }))}
                className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-red-600 hover:underline"
              >
                <Trash2 className="size-3" /> Remove hotel
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              setTrip((p) => ({
                ...p,
                hotels: [...p.hotels, { ...EMPTY_HOTEL, checkIn: p.hotels[p.hotels.length - 1]?.checkOut || departureDate }],
              }))
            }
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Plus className="size-3" /> Add hotel
          </button>
        </div>

        <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
          Notes for the travellers
          <textarea
            rows={3}
            value={trip.notes}
            onChange={(e) => setTrip((p) => ({ ...p, notes: e.target.value }))}
            className={FIELD}
          />
        </label>

        {error && (
          <p role="alert" className="text-xs font-medium text-red-600">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="cursor-pointer rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-white px-4 py-2 text-xs font-semibold text-white dark:text-slate-900 disabled:opacity-50"
          >
            {saving && <Loader2 className="size-3.5 animate-spin" />} Save trip details
          </button>
        </div>
      </form>
    </div>
  );
};
