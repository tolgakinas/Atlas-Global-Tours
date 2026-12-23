import React from 'react';
import type { ClientPassengerInfo } from '../../context/AuthContext';

export function emptyClient(index: number): ClientPassengerInfo {
  return {
    id: `pax-${Date.now()}-${index + 1}`,
    firstName: '',
    middleName: '',
    lastName: '',
    gender: '',
    dob: '',
    passportNumber: '',
    passportExpiry: '',
    passportCountry: '',
    phone: '',
    email: '',
    dietaryRequirements: '',
    medicalConditions: '',
    emergencyContactName: '',
    emergencyContactPhone: '',
    roomPreference: 'Double',
  };
}

type TextField = Exclude<keyof ClientPassengerInfo, 'id' | 'gender' | 'roomPreference'>;

const FIELDS: Array<{ name: TextField; label: string; type?: string; placeholder?: string; required?: boolean }> = [
  { name: 'firstName', label: 'First name', required: true },
  { name: 'middleName', label: 'Middle name' },
  { name: 'lastName', label: 'Last name', required: true },
  { name: 'dob', label: 'Date of birth', type: 'date' },
  { name: 'phone', label: 'Phone', type: 'tel' },
  { name: 'email', label: 'Email', type: 'email' },
  { name: 'passportNumber', label: 'Passport number' },
  { name: 'passportExpiry', label: 'Passport expiry date', type: 'date' },
  { name: 'passportCountry', label: 'Passport country' },
  { name: 'dietaryRequirements', label: 'Food needs', placeholder: 'Vegetarian, nut allergy' },
  { name: 'medicalConditions', label: 'Health notes', placeholder: 'Asthma, knee problems' },
  { name: 'emergencyContactName', label: 'Emergency contact' },
  { name: 'emergencyContactPhone', label: 'Emergency phone', type: 'tel' },
];

const INPUT =
  'mt-1 w-full min-w-0 rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary';

interface ClientFieldsProps {
  client: ClientPassengerInfo;
  index: number;
  onChange: (changed: Partial<ClientPassengerInfo>) => void;
  /** The room choice, only while booking: it is part of the price. */
  children?: React.ReactNode;
}

/** The details of one traveller, when booking and when changing them later. */
export const ClientFields: React.FC<ClientFieldsProps> = ({ client, index, onChange, children }) => (
  <fieldset className="min-w-0 rounded-xl border border-border/80 bg-muted/20 p-4 sm:p-5">
    <legend className="px-1 text-sm font-bold text-foreground">
      Traveler {index + 1}
      {index === 0 && ' (lead client)'}
    </legend>
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {FIELDS.map((f) => (
        <label key={f.name} className="block min-w-0 text-xs font-semibold text-muted-foreground">
          {f.label}
          {f.required && index === 0 && ' *'}
          <input
            type={f.type || 'text'}
            required={f.required && index === 0}
            value={client[f.name] || ''}
            onChange={(e) => onChange({ [f.name]: e.target.value })}
            placeholder={f.placeholder}
            className={INPUT}
          />
        </label>
      ))}
      <label className="block min-w-0 text-xs font-semibold text-muted-foreground">
        Gender
        <select
          value={client.gender}
          onChange={(e) => onChange({ gender: e.target.value as ClientPassengerInfo['gender'] })}
          className={INPUT}
        >
          <option value="">Not given yet</option>
          <option value="Female">Female</option>
          <option value="Male">Male</option>
          <option value="Other">Non-binary / other</option>
          <option value="Prefer not to say">Prefer not to say</option>
        </select>
      </label>
      {children}
    </div>
  </fieldset>
);
