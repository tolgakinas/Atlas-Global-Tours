import React, { useState } from 'react';
import { useAuth, type Booking, type ClientPassengerInfo } from '../../context/AuthContext';
import { FormModal } from '../ops/OpsUi';
import { ClientFields, emptyClient } from './ClientFields';

/** Lets an advisor add or correct client details after booking. The team gets an email about it. */
export const EditClientsModal: React.FC<{ booking: Booking; onClose: () => void; onSaved: () => void }> = ({ booking, onClose, onSaved }) => {
  const { saveAdvisorClients } = useAuth();
  const [clients, setClients] = useState<ClientPassengerInfo[]>(() => {
    const known = booking.advisorDetails?.clients || [];
    return Array.from({ length: booking.guests }, (_, i) => known[i] || emptyClient(i));
  });
  const [requests, setRequests] = useState(booking.specialRequests || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const save = async () => {
    setSaving(true);
    setError('');
    const result = await saveAdvisorClients(booking, clients, requests);
    setSaving(false);
    if (result.ok) onSaved();
    else setError(result.error || '');
  };

  return (
    <FormModal
      wide
      title={`Client details for ${booking.reference}`}
      intro="Our team gets an email when you save. To change rooms, the date or the number of travelers, please write to info@atlasglobaltours.com, because they change the price."
      error={error}
      saving={saving}
      saveLabel="Save client details"
      onClose={onClose}
      onSubmit={() => void save()}
    >
      {clients.map((client, i) => (
        <ClientFields
          key={i}
          client={client}
          index={i}
          onChange={(changed) => setClients((prev) => prev.map((c, k) => (k === i ? { ...c, ...changed } : c)))}
        />
      ))}
      <label className="block text-xs font-semibold text-muted-foreground">
        Requests for this booking
        <textarea
          rows={3}
          value={requests}
          onChange={(e) => setRequests(e.target.value)}
          className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
        />
      </label>
    </FormModal>
  );
};
