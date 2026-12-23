import React, { useState } from 'react';
import { loadAccounts } from '../../services/firebaseLoader';
import { FIELD, FormModal, LABEL } from '../ops/OpsUi';

/** Lets an advisor replace the password from their approval email. */
export const ChangePasswordModal: React.FC<{ onClose: () => void; onSaved: () => void }> = ({ onClose, onSaved }) => {
  const [values, setValues] = useState({ current: '', next: '', again: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const save = async () => {
    if (values.next !== values.again) return setError('The two new passwords are not the same.');
    setSaving(true);
    setError('');
    const result = await (await loadAccounts()).changePassword(values.current, values.next);
    setSaving(false);
    if (result.ok === false) return setError(result.error);
    onSaved();
  };

  return (
    <FormModal title="Change password" error={error} saving={saving} saveLabel="Save password" onClose={onClose} onSubmit={() => void save()}>
      {(
        [
          ['current', 'Current password', 'current-password'],
          ['next', 'New password, at least 8 characters', 'new-password'],
          ['again', 'New password again', 'new-password'],
        ] as const
      ).map(([name, label, autoComplete]) => (
        <label key={name} className={LABEL}>
          {label}
          <input
            type="password"
            required
            minLength={name === 'current' ? undefined : 8}
            maxLength={128}
            autoComplete={autoComplete}
            value={values[name]}
            onChange={(e) => setValues({ ...values, [name]: e.target.value })}
            className={FIELD}
          />
        </label>
      ))}
    </FormModal>
  );
};
