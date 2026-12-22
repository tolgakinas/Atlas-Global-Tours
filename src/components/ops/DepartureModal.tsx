import React, { useState } from 'react';
import { useAuth, type Departure, type DepartureRecord } from '../../context/AuthContext';
import { useTours } from '../../context/ToursContext';
import { FIELD, FormModal, LABEL } from './OpsUi';

export const DEPARTURE_STATUS: Record<DepartureRecord['status'], string> = {
  guaranteed: 'Guaranteed',
  confirmed: 'Confirmed',
  filling_fast: 'Filling fast',
  sold_out: 'Sold out',
  cancelled: 'Cancelled',
};

/** Adds a departure, or changes the places, status, vehicle and notes of one. */
export const DepartureModal: React.FC<{ departure: Departure | null; onClose: () => void }> = ({ departure, onClose }) => {
  const { desk, saveDeskItem } = useAuth();
  const { tours } = useTours();
  const [slug, setSlug] = useState(departure?.tourSlug || tours[0]?.slug || '');
  const [startDate, setStartDate] = useState(departure?.startDate || '');
  const [capacity, setCapacity] = useState(departure?.capacity || 10);
  const [status, setStatus] = useState<DepartureRecord['status']>(departure?.status || 'guaranteed');
  const [vehicle, setVehicle] = useState(departure?.driverVehicle || '');
  const [notes, setNotes] = useState(departure?.notes || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const save = async () => {
    if (!departure && desk.departures.some((d) => d.tourSlug === slug && d.startDate === startDate)) {
      setError('This departure is already in the list. Please edit it there.');
      return;
    }
    setSaving(true);
    const result = await saveDeskItem('departure', { tourSlug: slug, startDate, capacity, status, driverVehicle: vehicle, notes });
    setSaving(false);
    if (result.ok) onClose();
    else setError(result.error || '');
  };

  return (
    <FormModal
      title={departure ? 'Edit departure' : 'Add departure'}
      intro={
        departure
          ? `${departure.tourTitle} · ${departure.startDate} · ${departure.bookedSeats} booked`
          : 'Departures with a booking are listed by themselves. Add one here to plan it before the first booking.'
      }
      saveLabel="Save departure"
      saving={saving}
      error={error}
      onClose={onClose}
      onSubmit={() => void save()}
    >
      {!departure && (
        <>
          <label className={LABEL}>
            Tour
            <select value={slug} onChange={(e) => setSlug(e.target.value)} className={FIELD}>
              {tours.map((t) => (
                <option key={t.id} value={t.slug}>
                  {t.title} ({t.tour_type === 'day' || t.days === 1 ? 'day tour' : `${t.days} days`})
                </option>
              ))}
            </select>
          </label>
          <label className={LABEL}>
            Start date
            <input type="date" required value={startDate} onChange={(e) => setStartDate(e.target.value)} className={FIELD} />
          </label>
        </>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={LABEL}>
          Places
          <input
            type="number"
            min={1}
            max={100}
            required
            value={capacity || ''}
            onChange={(e) => setCapacity(Number(e.target.value))}
            className={FIELD}
          />
        </label>
        <label className={LABEL}>
          Status
          <select value={status} onChange={(e) => setStatus(e.target.value as DepartureRecord['status'])} className={FIELD}>
            {Object.entries(DEPARTURE_STATUS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {(status === 'sold_out' || status === 'cancelled') && (
        <p className="rounded-lg bg-amber-50 dark:bg-amber-950/40 px-3 py-2 text-xs text-amber-900 dark:text-amber-200">
          Card payments for this date stop on the website. The date itself still shows on the tour page.
          {status === 'cancelled' && ' Existing bookings stay as they are, so please contact those travellers.'}
        </p>
      )}
      <label className={LABEL}>
        Vehicle and driver
        <input value={vehicle} onChange={(e) => setVehicle(e.target.value)} className={FIELD} />
      </label>
      <label className={LABEL}>
        Notes for the team
        <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} className={FIELD} />
      </label>
      <p className="text-xs text-slate-500">Add the guide, hotels and meeting point with “Trip details”.</p>
    </FormModal>
  );
};
