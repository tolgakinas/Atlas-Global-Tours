import React from 'react';
import { Edit2, FileText, MapPin } from 'lucide-react';
import type { Departure } from '../../context/AuthContext';
import { DEPARTURE_STATUS } from './DepartureModal';
import { CARD, DeleteButton, Empty, SECONDARY } from './OpsUi';

const TONE: Record<Departure['status'], string> = {
  guaranteed: 'text-emerald-700 dark:text-emerald-400',
  confirmed: 'text-slate-700 dark:text-slate-300',
  filling_fast: 'text-amber-700 dark:text-amber-400',
  sold_out: 'text-red-600 dark:text-red-400',
  cancelled: 'text-red-600 dark:text-red-400',
};

interface DeparturesListProps {
  departures: Departure[];
  empty: string;
  canDelete: boolean;
  /** Only the manifest and trip buttons, for the overview. */
  short?: boolean;
  onManifest: (departure: Departure) => void;
  onTrip: (departure: Departure) => void;
  onEdit?: (departure: Departure) => void;
  onDelete?: (departure: Departure) => void;
  onOpenTour: (slug: string) => void;
}

/** Departures as rows that wrap to the width of the page. */
export const DeparturesList: React.FC<DeparturesListProps> = ({
  departures,
  empty,
  canDelete,
  short,
  onManifest,
  onTrip,
  onEdit,
  onDelete,
  onOpenTour,
}) => {
  if (departures.length === 0) return <Empty>{empty}</Empty>;
  return (
    <ul className={`${short ? '' : CARD} divide-y divide-slate-200 dark:divide-slate-800 text-xs`}>
      {departures.map((d) => {
        const fill = Math.min(100, Math.round((d.bookedSeats / d.capacity) * 100));
        return (
          <li
            key={d.id}
            className={`grid gap-3 px-4 py-4 sm:grid-cols-2 sm:px-5 ${
              short ? '' : 'lg:grid-cols-[minmax(0,1.9fr)_minmax(0,0.9fr)_minmax(0,1fr)_auto] lg:items-center'
            }`}
          >
            <div className="min-w-0 break-words">
              <button
                type="button"
                onClick={() => onOpenTour(d.tourSlug)}
                className="cursor-pointer text-left font-semibold text-slate-900 dark:text-white hover:underline"
              >
                {d.tourTitle}
              </button>
              <p className="tabular-nums text-slate-500">
                {d.startDate}
                {d.endDate !== d.startDate && ` to ${d.endDate}`} · {d.tourCode}
              </p>
              {d.notes && !short && <p className="text-slate-500">{d.notes}</p>}
            </div>
            <div className="min-w-0">
              <p className="tabular-nums text-slate-900 dark:text-white">
                <strong>
                  {d.bookedSeats} of {d.capacity}
                </strong>{' '}
                booked · <span className={`font-semibold ${TONE[d.status]}`}>{DEPARTURE_STATUS[d.status]}</span>
              </p>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className={`h-full rounded-full ${fill >= 100 ? 'bg-red-500' : fill >= 75 ? 'bg-amber-500' : 'bg-slate-900 dark:bg-slate-300'}`}
                  style={{ width: `${fill}%` }}
                />
              </div>
            </div>
            <div className="min-w-0 break-words text-slate-500">
              <p className={d.assignedGuide ? 'font-semibold text-slate-900 dark:text-white' : ''}>{d.assignedGuide || 'No guide yet'}</p>
              {!short && <p>{d.driverVehicle || 'No vehicle yet'}</p>}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button type="button" onClick={() => onTrip(d)} className={SECONDARY}>
                <MapPin className="size-3" /> Trip details
              </button>
              <button type="button" onClick={() => onManifest(d)} className={SECONDARY}>
                <FileText className="size-3" /> Manifest
              </button>
              {onEdit && (
                <button type="button" onClick={() => onEdit(d)} className={SECONDARY}>
                  <Edit2 className="size-3" /> Edit
                </button>
              )}
              {/* With bookings it would come straight back, so it is cancelled instead. */}
              {onDelete && canDelete && d.bookedSeats === 0 && <DeleteButton label="Delete" onDelete={() => onDelete(d)} />}
            </div>
          </li>
        );
      })}
    </ul>
  );
};
