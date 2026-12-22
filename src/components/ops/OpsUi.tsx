import React, { useEffect } from 'react';
import { Loader2, X } from 'lucide-react';

export const FIELD =
  'mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-400';
export const LABEL = 'block text-xs font-medium text-slate-600 dark:text-slate-300';
export const PRIMARY =
  'inline-flex cursor-pointer whitespace-nowrap items-center justify-center gap-1.5 rounded-lg bg-slate-900 dark:bg-white px-3.5 py-2 text-xs font-semibold text-white dark:text-slate-900 hover:opacity-90 disabled:opacity-50';
export const SECONDARY =
  'inline-flex cursor-pointer whitespace-nowrap items-center justify-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50';
export const CARD = 'rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900';

export const Empty: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className={`${CARD} border-dashed px-5 py-10 text-center text-xs text-slate-500`}>{children}</p>
);

interface FormModalProps {
  title: string;
  intro?: string;
  error: string;
  saving: boolean;
  saveLabel: string;
  onClose: () => void;
  onSubmit: () => void;
  /** For forms with long text. */
  wide?: boolean;
  /** Shown left of the buttons, such as a delete button. */
  extra?: React.ReactNode;
  children: React.ReactNode;
}

export const FormModal: React.FC<FormModalProps> = ({ title, intro, error, saving, saveLabel, onClose, onSubmit, wide, extra, children }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/70 p-4 backdrop-blur-xs">
      <form
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
        className={`mx-auto my-4 w-full ${wide ? 'max-w-2xl' : 'max-w-lg'} space-y-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xl sm:p-7`}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">{title}</h2>
            {intro && <p className="mt-1 text-xs text-slate-500">{intro}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="cursor-pointer rounded-md p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="size-5" />
          </button>
        </div>
        {children}
        {error && (
          <p role="alert" className="text-xs font-medium text-red-600">
            {error}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>{extra}</div>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className={SECONDARY}>
              Cancel
            </button>
            <button type="submit" disabled={saving} className={PRIMARY}>
              {saving && <Loader2 className="size-3.5 animate-spin" />} {saveLabel}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};

/** Asks once more before it deletes. */
export const DeleteButton: React.FC<{
  label: string;
  confirm?: string;
  disabled?: boolean;
  onDelete: () => void;
}> = ({ label, confirm = 'Yes, delete', disabled, onDelete }) => {
  const [asking, setAsking] = React.useState(false);
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => (asking ? onDelete() : setAsking(true))}
      onBlur={() => setAsking(false)}
      className={`cursor-pointer rounded-md px-2.5 py-1.5 text-xs font-semibold disabled:opacity-50 ${
        asking ? 'bg-red-600 text-white hover:bg-red-700' : 'text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40'
      }`}
    >
      {asking ? confirm : label}
    </button>
  );
};
