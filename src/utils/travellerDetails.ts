export interface FlightLeg {
  airlineFlightNumber: string;
  date: string;
  time: string;
  airport: string;
}

export interface BookingFlightDetails {
  arrival: FlightLeg;
  departure: FlightLeg;
  notes?: string;
}

export interface BookingTraveller {
  id: string;
  travellerNumber: number;
  isLead: boolean;
  fullName: string;
  email: string;
  phone: string;
  dateOfBirth?: string;
  nationality: string;
  passportNumber: string;
  passportExpiry: string;
  insuranceProvider: string;
  insurancePolicyNumber: string;
  insuranceEmergencyPhone?: string;
  nextOfKinName: string;
  nextOfKinRelationship?: string;
  nextOfKinPhone: string;
  dietaryNotes?: string;
  hasSeparateFlight?: boolean;
  flightDetails?: BookingFlightDetails;
}

export function createEmptyFlightLeg(): FlightLeg {
  return {
    airlineFlightNumber: '',
    date: '',
    time: '',
    airport: '',
  };
}

export function createEmptyFlightDetails(): BookingFlightDetails {
  return {
    arrival: createEmptyFlightLeg(),
    departure: createEmptyFlightLeg(),
    notes: '',
  };
}

export function createEmptyTraveller(
  index: number,
  defaults?: {
    fullName?: string;
    email?: string;
    phone?: string;
    nationality?: string;
    nextOfKinName?: string;
    nextOfKinPhone?: string;
  }
): BookingTraveller {
  return {
    id: `trav-${index + 1}`,
    travellerNumber: index + 1,
    isLead: index === 0,
    fullName: defaults?.fullName || '',
    email: defaults?.email || '',
    phone: defaults?.phone || '',
    dateOfBirth: '',
    nationality: defaults?.nationality || 'United States',
    passportNumber: '',
    passportExpiry: '',
    insuranceProvider: '',
    insurancePolicyNumber: '',
    insuranceEmergencyPhone: '',
    nextOfKinName: defaults?.nextOfKinName || '',
    nextOfKinRelationship: '',
    nextOfKinPhone: defaults?.nextOfKinPhone || '',
    dietaryNotes: '',
    hasSeparateFlight: false,
    flightDetails: createEmptyFlightDetails(),
  };
}

export function syncTravellersWithGuests(
  guests: number,
  existing: BookingTraveller[],
  leadDefaults?: {
    fullName?: string;
    email?: string;
    phone?: string;
    nationality?: string;
    nextOfKinName?: string;
    nextOfKinPhone?: string;
  }
): BookingTraveller[] {
  const count = Math.max(1, Math.min(50, Math.floor(guests || 1)));
  const result: BookingTraveller[] = [];

  for (let i = 0; i < count; i++) {
    const prev = existing[i];
    if (prev) {
      result.push({
        ...prev,
        id: prev.id || `trav-${i + 1}`,
        travellerNumber: i + 1,
        isLead: i === 0,
        fullName: i === 0 && !prev.fullName && leadDefaults?.fullName ? leadDefaults.fullName : prev.fullName,
        email: i === 0 && !prev.email && leadDefaults?.email ? leadDefaults.email : prev.email,
        phone: i === 0 && !prev.phone && leadDefaults?.phone ? leadDefaults.phone : prev.phone,
        nationality:
          i === 0 && !prev.nationality && leadDefaults?.nationality
            ? leadDefaults.nationality
            : prev.nationality || 'United States',
        nextOfKinName:
          i === 0 && !prev.nextOfKinName && leadDefaults?.nextOfKinName
            ? leadDefaults.nextOfKinName
            : prev.nextOfKinName,
        nextOfKinPhone:
          i === 0 && !prev.nextOfKinPhone && leadDefaults?.nextOfKinPhone
            ? leadDefaults.nextOfKinPhone
            : prev.nextOfKinPhone,
      });
    } else {
      result.push(createEmptyTraveller(i, i === 0 ? leadDefaults : undefined));
    }
  }

  return result;
}

export function getReferenceDateIso(departureDate?: string): string {
  if (departureDate && /^\d{4}-\d{2}-\d{2}$/.test(departureDate)) {
    return departureDate;
  }
  return new Date().toISOString().slice(0, 10);
}

export function isPassportExpiredForDeparture(passportExpiry: string, departureDate?: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(passportExpiry)) return false;
  const refDate = getReferenceDateIso(departureDate);
  return passportExpiry <= refDate;
}

export function isPassportWithinSixMonths(passportExpiry: string, departureDate?: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(passportExpiry)) return false;
  const refIso = getReferenceDateIso(departureDate);
  const ref = new Date(`${refIso}T00:00:00Z`);
  const exp = new Date(`${passportExpiry}T00:00:00Z`);
  if (Number.isNaN(ref.getTime()) || Number.isNaN(exp.getTime())) return false;
  const sixMonthsAfter = new Date(ref);
  sixMonthsAfter.setUTCMonth(sixMonthsAfter.getUTCMonth() + 6);
  return exp > ref && exp < sixMonthsAfter;
}

export function hasFlightDetails(flight?: BookingFlightDetails | null): boolean {
  if (!flight) return false;
  const arr = flight.arrival;
  const dep = flight.departure;
  return Boolean(
    arr?.airlineFlightNumber?.trim() ||
      arr?.date?.trim() ||
      arr?.airport?.trim() ||
      dep?.airlineFlightNumber?.trim() ||
      dep?.date?.trim() ||
      dep?.airport?.trim()
  );
}

export interface TravellerValidationResult {
  valid: boolean;
  errors: Record<string, string>;
  firstErrorMessage: string | null;
}

export function isSingleTravellerComplete(
  t: BookingTraveller,
  departureDate?: string
): boolean {
  if (!t.fullName.trim()) return false;
  if (t.isLead) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(t.email.trim())) return false;
    if (!t.phone.trim()) return false;
  }
  if (!t.nationality.trim()) return false;
  if (t.passportNumber.trim().length < 4) return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t.passportExpiry.trim())) return false;
  if (isPassportExpiredForDeparture(t.passportExpiry.trim(), departureDate)) return false;
  if (!t.insuranceProvider.trim()) return false;
  if (!t.insurancePolicyNumber.trim()) return false;
  if (!t.nextOfKinName.trim()) return false;
  if (!t.nextOfKinPhone.trim()) return false;
  return true;
}

export function validateMultiDayTravellers(
  travellers: BookingTraveller[],
  departureDate?: string
): TravellerValidationResult {
  const errors: Record<string, string> = {};
  let firstErrorMessage: string | null = null;

  const setErr = (key: string, msg: string) => {
    errors[key] = msg;
    if (!firstErrorMessage) firstErrorMessage = msg;
  };

  if (!travellers || travellers.length === 0) {
    return {
      valid: false,
      errors: { general: 'At least one lead traveller is required.' },
      firstErrorMessage: 'At least one lead traveller is required.',
    };
  }

  travellers.forEach((t, idx) => {
    const label = idx === 0 ? 'Lead Traveller' : `Traveller ${idx + 1}`;
    const prefix = `t_${idx}`;

    if (!t.fullName.trim()) {
      setErr(`${prefix}.fullName`, `${label}: Full name is required.`);
    }

    if (idx === 0) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(t.email.trim())) {
        setErr(`${prefix}.email`, `${label}: A valid email address is required.`);
      }
      if (!t.phone.trim()) {
        setErr(`${prefix}.phone`, `${label}: Phone number is required.`);
      }
    }

    if (!t.nationality.trim()) {
      setErr(`${prefix}.nationality`, `${label}: Passport country / nationality is required.`);
    }

    if (t.passportNumber.trim().length < 4) {
      setErr(`${prefix}.passportNumber`, `${label}: Valid passport number is required.`);
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(t.passportExpiry.trim())) {
      setErr(`${prefix}.passportExpiry`, `${label}: Passport expiry date is required.`);
    } else if (isPassportExpiredForDeparture(t.passportExpiry.trim(), departureDate)) {
      setErr(
        `${prefix}.passportExpiry`,
        `${label}: Passport expiry date must be after your departure date.`
      );
    }

    if (!t.insuranceProvider.trim()) {
      setErr(`${prefix}.insuranceProvider`, `${label}: Travel insurance provider is required.`);
    }

    if (!t.insurancePolicyNumber.trim()) {
      setErr(`${prefix}.insurancePolicyNumber`, `${label}: Travel insurance policy number is required.`);
    }

    if (!t.nextOfKinName.trim()) {
      setErr(`${prefix}.nextOfKinName`, `${label}: Next of kin name is required.`);
    }

    if (!t.nextOfKinPhone.trim()) {
      setErr(`${prefix}.nextOfKinPhone`, `${label}: Next of kin emergency contact number is required.`);
    }
  });

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    firstErrorMessage,
  };
}

export function formatFlightLegText(leg?: FlightLeg): string {
  if (!leg) return 'Not provided yet';
  const parts = [
    leg.airlineFlightNumber?.trim(),
    leg.date?.trim(),
    leg.time?.trim(),
    leg.airport?.trim(),
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(' · ') : 'Not provided yet';
}

export function formatTravellerManifestSummary(
  travellers: BookingTraveller[],
  flight?: BookingFlightDetails
): string {
  const lines: string[] = [];

  travellers.forEach((t, idx) => {
    const role = idx === 0 ? 'Lead Traveller' : `Traveller ${idx + 1}`;
    const segments = [
      `${role}: ${t.fullName || 'Unnamed'} (${t.nationality || 'N/A'})`,
      `Passport: ${t.passportNumber || 'N/A'} (Exp: ${t.passportExpiry || 'N/A'})`,
      `Insurance: ${t.insuranceProvider || 'N/A'} #${t.insurancePolicyNumber || 'N/A'}${
        t.insuranceEmergencyPhone ? ` [${t.insuranceEmergencyPhone}]` : ''
      }`,
      `Next of Kin: ${t.nextOfKinName || 'N/A'}${
        t.nextOfKinRelationship ? ` (${t.nextOfKinRelationship})` : ''
      } · ${t.nextOfKinPhone || 'N/A'}`,
    ];
    if (t.dateOfBirth) segments.push(`DOB: ${t.dateOfBirth}`);
    if (t.dietaryNotes?.trim()) segments.push(`Dietary/Medical: ${t.dietaryNotes.trim()}`);
    if (t.hasSeparateFlight && hasFlightDetails(t.flightDetails)) {
      segments.push(
        `Separate Flights — Arr: ${formatFlightLegText(t.flightDetails?.arrival)} | Dep: ${formatFlightLegText(t.flightDetails?.departure)}`
      );
    }
    lines.push(segments.join(' | '));
  });

  if (hasFlightDetails(flight) || flight?.notes?.trim()) {
    lines.push(
      `Flight Itinerary — Arrival: ${formatFlightLegText(flight?.arrival)} | Departure: ${formatFlightLegText(flight?.departure)}${
        flight?.notes?.trim() ? ` | Notes: ${flight.notes.trim()}` : ''
      }`
    );
  } else {
    lines.push('Flight Itinerary: Pending (traveller may complete later in Traveller Portal)');
  }

  return lines.join('\n');
}
