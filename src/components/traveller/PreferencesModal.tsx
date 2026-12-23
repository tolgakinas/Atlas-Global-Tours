import React, { useState } from 'react';
import { X } from 'lucide-react';
import type { Booking } from '../../context/AuthContext';
import { FIELD, PRIMARY, SECONDARY } from './TravellerUi';

interface PreferencesModalProps {
  booking: Booking;
  onSave: (changes: Partial<Booking>) => Promise<boolean>;
  onClose: () => void;
}

/** Diet, wishes and the emergency contact. It closes once the team has the changes. */
export const PreferencesModal: React.FC<PreferencesModalProps> = ({ booking, onSave, onClose }) => {
  const [form, setForm] = useState({
    dietaryNotes: booking.dietaryNotes || '',
    specialRequests: booking.specialRequests || '',
    emergencyContactName: booking.emergencyContactName || '',
    emergencyContactPhone: booking.emergencyContactPhone || '',
  });
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const field = (name: keyof typeof form) => ({
    value: form[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [name]: e.target.value }),
    className: FIELD,
  });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFailed(false);
    const saved = await onSave(form);
    setSaving(false);
    if (saved) onClose();
    else setFailed(true);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-ink/70 p-4 backdrop-blur-xs">
      <form
        role="dialog"
        aria-modal="true"
        aria-label="Diet, requests and emergency contact"
        onSubmit={submit}
        className="mx-auto my-4 w-full max-w-md space-y-4 rounded-2xl border border-border bg-card p-5 text-xs font-semibold text-foreground shadow-2xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <h2 className="font-display text-lg font-bold">Diet, requests and emergency contact</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="cursor-pointer rounded-full p-1 text-muted-foreground hover:bg-muted">
            <X className="size-5" />
          </button>
        </div>
        <label className="block">
          Diet and food allergies
          <input type="text" placeholder="Vegetarian, nut allergy, halal" {...field('dietaryNotes')} />
        </label>
        <label className="block">
          Requests
          <textarea rows={3} placeholder="Twin beds, a slower walking pace, a birthday" {...field('specialRequests')} />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            Emergency contact
            <input type="text" placeholder="Full name" {...field('emergencyContactName')} />
          </label>
          <label className="block">
            Their phone number
            <input type="tel" placeholder="+1 555 000 0000" {...field('emergencyContactPhone')} />
          </label>
        </div>
        {failed && (
          <p role="alert" className="text-sm font-medium text-destructive">
            This has not reached our team yet. Please check your connection and press Save again.
          </p>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={SECONDARY}>
            Close
          </button>
          <button type="submit" disabled={saving} className={PRIMARY}>
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </form>
    </div>
  );
};
