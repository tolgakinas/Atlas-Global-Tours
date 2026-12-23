import React, { useState } from 'react';
import { Download, FileText, Map, Printer } from 'lucide-react';
import { useAuth, type Booking, type BookingFile } from '../../context/AuthContext';
import { SECONDARY } from './TravellerUi';

interface DocumentsPanelProps {
  bookings: Booking[];
  onVoucher: (booking: Booking) => void;
  onItinerary: (booking: Booking) => void;
}

/** The voucher, the itinerary and what the team added, for each trip. */
export const DocumentsPanel: React.FC<DocumentsPanelProps> = ({ bookings, onVoucher, onItinerary }) => {
  const { downloadFile } = useAuth();
  const [loading, setLoading] = useState('');
  const [problem, setProblem] = useState<{ id: string; text: string } | null>(null);

  const open = async (booking: Booking, file: BookingFile) => {
    setLoading(file.id);
    setProblem(null);
    const result = await downloadFile(booking, file);
    setLoading('');
    if (!result.ok) setProblem({ id: file.id, text: result.error || 'Please try again.' });
  };

  return (
    <ul className="space-y-4">
      {bookings.map((b) => (
        <li key={b.reference} className="rounded-xl border border-border bg-card p-4 shadow-sm sm:p-6">
          <h2 className="font-display text-base font-bold text-foreground">{b.tourTitle}</h2>
          <p className="text-xs text-muted-foreground">
            {b.departureDate} · {b.reference}
            {b.status === 'cancelled' && ' · cancelled'}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => onVoucher(b)} className={SECONDARY}>
              <Printer className="size-3.5 text-primary" /> Travel voucher
            </button>
            <button type="button" onClick={() => onItinerary(b)} className={SECONDARY}>
              <Map className="size-3.5 text-primary" /> Day-by-day itinerary
            </button>
          </div>
          {b.files && b.files.length > 0 ? (
            <ul className="mt-3 divide-y divide-border border-t border-border">
              {b.files.map((f) => (
                <li key={f.id} className="py-2.5">
                  <button
                    type="button"
                    disabled={loading !== ''}
                    onClick={() => void open(b, f)}
                    className="flex w-full cursor-pointer items-center gap-2.5 text-left text-sm font-semibold text-foreground hover:text-primary disabled:opacity-60"
                  >
                    <FileText className="size-4 shrink-0 text-primary" />
                    <span className="min-w-0 flex-1 break-words">
                      {f.name}
                      <span className="block text-xs font-normal text-muted-foreground">
                        {loading === f.id ? 'Opening…' : `Added ${new Date(f.at).toLocaleDateString()}`}
                      </span>
                    </span>
                    <Download className="size-4 shrink-0 text-muted-foreground" />
                  </button>
                  {problem?.id === f.id && (
                    <p role="alert" className="mt-1 text-xs font-medium text-destructive">
                      {problem.text}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-xs text-muted-foreground">Tickets and other papers from our team appear here when we add them.</p>
          )}
        </li>
      ))}
    </ul>
  );
};
