import React, { useEffect, useRef, useState } from 'react';
import { FileText, Trash2, Upload, X } from 'lucide-react';
import { useAuth, type Booking } from '../../context/AuthContext';
import { PRIMARY, SECONDARY } from './OpsUi';

/** Documents the traveller can open on their bookings page, such as tickets. */
export const FilesModal: React.FC<{ booking: Booking; onClose: () => void }> = ({ booking, onClose }) => {
  const { addFile, removeFile, downloadFile } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const picker = useRef<HTMLInputElement>(null);
  const files = booking.files || [];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const run = async (job: () => Promise<{ ok: boolean; error?: string }>) => {
    setBusy(true);
    setError('');
    const result = await job();
    setBusy(false);
    if (!result.ok) setError(result.error || 'Please try again.');
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/70 p-4 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Documents"
        className="mx-auto my-4 w-full max-w-lg space-y-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 text-xs shadow-2xl sm:p-7"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">Documents</h2>
            <p className="mt-1 break-words text-slate-500">
              {booking.leadName} · {booking.reference}.{' '}
              {booking.isAdvisorBooking
                ? 'Only the team sees these. The advisor panel does not show documents yet.'
                : 'The traveller can open these on their bookings page. They get no email about it.'}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="cursor-pointer rounded-md p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="size-5" />
          </button>
        </div>
        {files.length > 0 ? (
          <ul className="divide-y divide-slate-200 dark:divide-slate-800">
            {files.map((f) => (
              <li key={f.id} className="flex items-center gap-2 py-2">
                <FileText className="size-4 shrink-0 text-slate-500" />
                <button type="button" disabled={busy} onClick={() => run(() => downloadFile(booking, f))} className="min-w-0 flex-1 cursor-pointer break-words text-left font-semibold text-slate-900 dark:text-white hover:underline">
                  {f.name}
                  <span className="block font-normal text-slate-500">
                    {new Date(f.at).toLocaleDateString()}
                    {f.by && ` · ${f.by}`}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  aria-label={`Remove ${f.name}`}
                  onClick={() => window.confirm(`Remove "${f.name}"? The traveller can no longer open it.`) && void run(() => removeFile(booking, f))}
                  className={SECONDARY}
                >
                  <Trash2 className="size-3" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-slate-500">No documents yet.</p>
        )}
        {error && <p role="alert" className="font-medium text-red-600 dark:text-red-400">{error}</p>}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-slate-500">PDF, JPG or PNG, up to 4 MB</span>
          <input
            ref={picker}
            type="file"
            accept="application/pdf,image/jpeg,image/png"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) void run(() => addFile(booking, file));
            }}
          />
          <button type="button" disabled={busy} onClick={() => picker.current?.click()} className={PRIMARY}>
            <Upload className="size-3.5" /> {busy ? 'Please wait…' : 'Add document'}
          </button>
        </div>
      </div>
    </div>
  );
};
