import React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Copy,
  FileCheck2,
  HeartPulse,
  PhoneCall,
  PlaneLanding,
  PlaneTakeoff,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import {
  BookingFlightDetails,
  BookingTraveller,
  createEmptyFlightDetails,
  isPassportExpiredForDeparture,
  isPassportWithinSixMonths,
  isSingleTravellerComplete,
} from '../utils/travellerDetails';

interface MultiDayTravellersFormProps {
  travellers: BookingTraveller[];
  departureDate: string;
  flightDetails: BookingFlightDetails;
  errors: Record<string, string>;
  showErrors: boolean;
  onChangeTravellers: (next: BookingTraveller[]) => void;
  onChangeFlightDetails: (next: BookingFlightDetails) => void;
}

const COUNTRY_OPTIONS = [
  'United States',
  'United Kingdom',
  'Canada',
  'Australia',
  'New Zealand',
  'Germany',
  'France',
  'Netherlands',
  'Switzerland',
  'Italy',
  'Spain',
  'Türkiye',
  'Ireland',
  'Singapore',
  'Japan',
  'Other',
];

const RELATIONSHIP_OPTIONS = [
  'Spouse / Partner',
  'Parent',
  'Sibling',
  'Child',
  'Friend',
  'Relative',
  'Colleague',
  'Other',
];

export const MultiDayTravellersForm: React.FC<MultiDayTravellersFormProps> = ({
  travellers,
  departureDate,
  flightDetails,
  errors,
  showErrors,
  onChangeTravellers,
  onChangeFlightDetails,
}) => {
  const updateTraveller = (index: number, patch: Partial<BookingTraveller>) => {
    onChangeTravellers(
      travellers.map((t, i) => (i === index ? { ...t, ...patch } : t))
    );
  };

  const copyNextOfKinFromLead = (index: number) => {
    const lead = travellers[0];
    if (!lead) return;
    updateTraveller(index, {
      nextOfKinName: lead.nextOfKinName,
      nextOfKinRelationship: lead.nextOfKinRelationship,
      nextOfKinPhone: lead.nextOfKinPhone,
    });
  };

  const copyInsuranceFromLead = (index: number) => {
    const lead = travellers[0];
    if (!lead) return;
    updateTraveller(index, {
      insuranceProvider: lead.insuranceProvider,
      insurancePolicyNumber: lead.insurancePolicyNumber,
      insuranceEmergencyPhone: lead.insuranceEmergencyPhone,
    });
  };

  const updateFlightLeg = (
    leg: 'arrival' | 'departure',
    field: 'airlineFlightNumber' | 'date' | 'time' | 'airport',
    value: string
  ) => {
    onChangeFlightDetails({
      ...flightDetails,
      [leg]: {
        ...flightDetails[leg],
        [field]: value,
      },
    });
  };

  const updateTravellerFlightLeg = (
    index: number,
    leg: 'arrival' | 'departure',
    field: 'airlineFlightNumber' | 'date' | 'time' | 'airport',
    value: string
  ) => {
    const current = travellers[index]?.flightDetails || createEmptyFlightDetails();
    updateTraveller(index, {
      flightDetails: {
        ...current,
        [leg]: {
          ...current[leg],
          [field]: value,
        },
      },
    });
  };

  const getErr = (index: number, field: string): string | undefined => {
    if (!showErrors) return undefined;
    return errors[`t_${index}.${field}`];
  };

  return (
    <div className="space-y-6">
      {/* Multi-Day Manifest Requirements Banner */}
      <div className="rounded-xl border border-primary/25 bg-primary/5 p-4 text-xs space-y-1.5">
        <div className="flex items-center gap-2 font-bold text-primary uppercase tracking-wider text-[0.7rem]">
          <ShieldCheck className="size-4 shrink-0" />
          <span>Multi-Day Expedition Traveller Requirements ({travellers.length} {travellers.length === 1 ? 'Traveller' : 'Travellers'})</span>
        </div>
        <p className="text-muted-foreground leading-relaxed">
          For hotel check-in, domestic permits, and passenger safety, <strong className="text-foreground">every traveller</strong> must provide their{' '}
          <strong className="text-foreground">passport details & expiry date</strong>,{' '}
          <strong className="text-foreground">travel insurance details</strong>, and{' '}
          <strong className="text-foreground">next of kin emergency contact</strong>. Flight arrival &amp; departure details are optional here and can be added later in your Traveller Portal.
        </p>
      </div>

      {/* Per-Traveller Cards */}
      {travellers.map((traveller, idx) => {
        const isLead = idx === 0;
        const complete = isSingleTravellerComplete(traveller, departureDate);
        const expired = isPassportExpiredForDeparture(traveller.passportExpiry, departureDate);
        const nearSixMonths = isPassportWithinSixMonths(traveller.passportExpiry, departureDate);

        return (
          <div
            key={traveller.id || idx}
            className="rounded-xl border border-border bg-background/70 p-5 space-y-5"
          >
            {/* Card Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div className="flex items-center gap-2.5">
                <span className="flex size-7 items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-bold">
                  {idx + 1}
                </span>
                <div>
                  <h3 className="font-display text-base font-bold text-foreground">
                    {isLead ? 'Lead Traveller (Primary Contact)' : `Traveller ${idx + 1}`}
                  </h3>
                  <p className="text-[0.7rem] text-muted-foreground">
                    {isLead
                      ? 'Receives vouchers, payment links, and guide dispatch briefing'
                      : 'Required passenger credentials for rooming, permits, and insurance'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {!isLead && (
                  <>
                    <button
                      type="button"
                      onClick={() => copyInsuranceFromLead(idx)}
                      className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2.5 py-1 text-[0.68rem] font-semibold text-foreground hover:bg-muted transition-colors cursor-pointer"
                    >
                      <Copy className="size-3 text-primary" />
                      Copy Lead Insurance
                    </button>
                    <button
                      type="button"
                      onClick={() => copyNextOfKinFromLead(idx)}
                      className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2.5 py-1 text-[0.68rem] font-semibold text-foreground hover:bg-muted transition-colors cursor-pointer"
                    >
                      <Copy className="size-3 text-primary" />
                      Copy Lead Next of Kin
                    </button>
                  </>
                )}

                {complete ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-0.5 text-[0.68rem] font-bold text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="size-3" />
                    Required Info Complete
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 border border-amber-500/30 px-2.5 py-0.5 text-[0.68rem] font-bold text-amber-800 dark:text-amber-300">
                    <AlertCircle className="size-3" />
                    Required Info Needed
                  </span>
                )}
              </div>
            </div>

            {/* 1. Identity & Contact */}
            <div className="space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-foreground">
                <UserCheck className="size-3.5 text-primary" />
                <span>Personal &amp; Contact Information</span>
              </div>

              <div className="grid gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="block text-[0.7rem] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                    Full Legal Name (as on passport) *
                  </label>
                  <input
                    type="text"
                    required
                    value={traveller.fullName}
                    onChange={(e) => updateTraveller(idx, { fullName: e.target.value })}
                    placeholder={isLead ? 'e.g. Johnathan Smith' : `Traveller ${idx + 1} full name`}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                  {getErr(idx, 'fullName') && (
                    <p className="mt-1 text-[0.7rem] text-destructive">{getErr(idx, 'fullName')}</p>
                  )}
                </div>

                <div>
                  <label className="block text-[0.7rem] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                    Date of Birth <span className="font-normal lowercase text-muted-foreground/80">(recommended)</span>
                  </label>
                  <input
                    type="date"
                    value={traveller.dateOfBirth || ''}
                    onChange={(e) => updateTraveller(idx, { dateOfBirth: e.target.value })}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>

                <div>
                  <label className="block text-[0.7rem] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                    Email Address {isLead ? '*' : '(optional)'}
                  </label>
                  <input
                    type="email"
                    required={isLead}
                    value={traveller.email}
                    onChange={(e) => updateTraveller(idx, { email: e.target.value })}
                    placeholder={isLead ? 'john@example.com' : 'companion@example.com'}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                  {getErr(idx, 'email') && (
                    <p className="mt-1 text-[0.7rem] text-destructive">{getErr(idx, 'email')}</p>
                  )}
                </div>

                <div>
                  <label className="block text-[0.7rem] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                    Phone / WhatsApp {isLead ? '*' : '(optional)'}
                  </label>
                  <input
                    type="tel"
                    required={isLead}
                    value={traveller.phone}
                    onChange={(e) => updateTraveller(idx, { phone: e.target.value })}
                    placeholder="+1 (555) 000-0000"
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                  {getErr(idx, 'phone') && (
                    <p className="mt-1 text-[0.7rem] text-destructive">{getErr(idx, 'phone')}</p>
                  )}
                </div>
              </div>
            </div>

            {/* 2. Passport Details with Expiry Date */}
            <div className="space-y-3 pt-3 border-t border-border/70">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-foreground">
                <FileCheck2 className="size-3.5 text-primary" />
                <span>Passport Details (Required)</span>
              </div>

              <div className="grid gap-3.5 sm:grid-cols-3">
                <div>
                  <label className="block text-[0.7rem] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                    Passport Country / Nationality *
                  </label>
                  <select
                    value={traveller.nationality}
                    onChange={(e) => updateTraveller(idx, { nationality: e.target.value })}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  >
                    {COUNTRY_OPTIONS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  {getErr(idx, 'nationality') && (
                    <p className="mt-1 text-[0.7rem] text-destructive">{getErr(idx, 'nationality')}</p>
                  )}
                </div>

                <div>
                  <label className="block text-[0.7rem] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                    Passport Number *
                  </label>
                  <input
                    type="text"
                    required
                    value={traveller.passportNumber}
                    onChange={(e) =>
                      updateTraveller(idx, { passportNumber: e.target.value.toUpperCase() })
                    }
                    placeholder="e.g. A12345678"
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm font-mono uppercase text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                  {getErr(idx, 'passportNumber') && (
                    <p className="mt-1 text-[0.7rem] text-destructive">{getErr(idx, 'passportNumber')}</p>
                  )}
                </div>

                <div>
                  <label className="block text-[0.7rem] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                    Passport Expiry Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={traveller.passportExpiry}
                    onChange={(e) => updateTraveller(idx, { passportExpiry: e.target.value })}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                  {getErr(idx, 'passportExpiry') && (
                    <p className="mt-1 text-[0.7rem] text-destructive">{getErr(idx, 'passportExpiry')}</p>
                  )}
                </div>
              </div>

              {expired && (
                <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                  <AlertCircle className="size-4 shrink-0 mt-0.5" />
                  <span>
                    This passport appears expired on or before your departure date ({departureDate}). Please enter a valid renewal date.
                  </span>
                </div>
              )}

              {!expired && nearSixMonths && (
                <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
                  <AlertTriangle className="size-4 shrink-0 mt-0.5" />
                  <span>
                    Advisory: Passport expires within 6 months of departure. Many international destinations require 6 months of validity beyond return.
                  </span>
                </div>
              )}
            </div>

            {/* 3. Travel Insurance Details */}
            <div className="space-y-3 pt-3 border-t border-border/70">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-foreground">
                <HeartPulse className="size-3.5 text-primary" />
                <span>Travel Insurance Details (Required)</span>
              </div>

              <div className="grid gap-3.5 sm:grid-cols-3">
                <div>
                  <label className="block text-[0.7rem] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                    Insurance Provider *
                  </label>
                  <input
                    type="text"
                    required
                    value={traveller.insuranceProvider}
                    onChange={(e) => updateTraveller(idx, { insuranceProvider: e.target.value })}
                    placeholder="e.g. Allianz, World Nomads"
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                  {getErr(idx, 'insuranceProvider') && (
                    <p className="mt-1 text-[0.7rem] text-destructive">{getErr(idx, 'insuranceProvider')}</p>
                  )}
                </div>

                <div>
                  <label className="block text-[0.7rem] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                    Policy Number *
                  </label>
                  <input
                    type="text"
                    required
                    value={traveller.insurancePolicyNumber}
                    onChange={(e) => updateTraveller(idx, { insurancePolicyNumber: e.target.value })}
                    placeholder="e.g. POL-94820194"
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm font-mono text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                  {getErr(idx, 'insurancePolicyNumber') && (
                    <p className="mt-1 text-[0.7rem] text-destructive">{getErr(idx, 'insurancePolicyNumber')}</p>
                  )}
                </div>

                <div>
                  <label className="block text-[0.7rem] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                    24h Claims Phone <span className="font-normal lowercase text-muted-foreground/80">(optional)</span>
                  </label>
                  <input
                    type="tel"
                    value={traveller.insuranceEmergencyPhone || ''}
                    onChange={(e) => updateTraveller(idx, { insuranceEmergencyPhone: e.target.value })}
                    placeholder="+1 (800) 000-0000"
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>
              </div>
            </div>

            {/* 4. Next of Kin / Emergency Contact */}
            <div className="space-y-3 pt-3 border-t border-border/70">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-foreground">
                <PhoneCall className="size-3.5 text-primary" />
                <span>Next of Kin / Emergency Contact (Required)</span>
              </div>

              <div className="grid gap-3.5 sm:grid-cols-3">
                <div>
                  <label className="block text-[0.7rem] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                    Next of Kin Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={traveller.nextOfKinName}
                    onChange={(e) => updateTraveller(idx, { nextOfKinName: e.target.value })}
                    placeholder="e.g. Sarah Smith"
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                  {getErr(idx, 'nextOfKinName') && (
                    <p className="mt-1 text-[0.7rem] text-destructive">{getErr(idx, 'nextOfKinName')}</p>
                  )}
                </div>

                <div>
                  <label className="block text-[0.7rem] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                    Relationship
                  </label>
                  <select
                    value={traveller.nextOfKinRelationship || ''}
                    onChange={(e) => updateTraveller(idx, { nextOfKinRelationship: e.target.value })}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  >
                    <option value="">Select relationship</option>
                    {RELATIONSHIP_OPTIONS.map((rel) => (
                      <option key={rel} value={rel}>
                        {rel}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[0.7rem] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                    Emergency Contact Number *
                  </label>
                  <input
                    type="tel"
                    required
                    value={traveller.nextOfKinPhone}
                    onChange={(e) => updateTraveller(idx, { nextOfKinPhone: e.target.value })}
                    placeholder="+1 (555) 987-6543"
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                  {getErr(idx, 'nextOfKinPhone') && (
                    <p className="mt-1 text-[0.7rem] text-destructive">{getErr(idx, 'nextOfKinPhone')}</p>
                  )}
                </div>
              </div>
            </div>

            {/* 5. Individual Dietary / Medical Notes & Optional Separate Flight */}
            <div className="pt-3 border-t border-border/70 space-y-3">
              <div>
                <label className="block text-[0.7rem] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                  Dietary / Medical Notes for {isLead ? 'Lead Traveller' : `Traveller ${idx + 1}`}{' '}
                  <span className="font-normal lowercase text-muted-foreground/80">(optional)</span>
                </label>
                <input
                  type="text"
                  value={traveller.dietaryNotes || ''}
                  onChange={(e) => updateTraveller(idx, { dietaryNotes: e.target.value })}
                  placeholder="e.g. Vegetarian, nut allergy, knee brace for hiking"
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              {!isLead && (
                <div className="space-y-3">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(traveller.hasSeparateFlight)}
                      onChange={(e) =>
                        updateTraveller(idx, { hasSeparateFlight: e.target.checked })
                      }
                      className="rounded border-border text-primary focus:ring-primary"
                    />
                    <span>This traveller is arriving or departing on a different flight than Lead Traveller</span>
                  </label>

                  {traveller.hasSeparateFlight && (
                    <div className="rounded-lg border border-border bg-card p-3.5 grid gap-3 sm:grid-cols-2 text-xs">
                      <div className="space-y-2">
                        <span className="font-semibold text-foreground flex items-center gap-1.5">
                          <PlaneLanding className="size-3.5 text-primary" />
                          Separate Arrival Flight
                        </span>
                        <input
                          type="text"
                          value={traveller.flightDetails?.arrival.airlineFlightNumber || ''}
                          onChange={(e) =>
                            updateTravellerFlightLeg(idx, 'arrival', 'airlineFlightNumber', e.target.value)
                          }
                          placeholder="Airline & Flight No. (e.g. TK 1984)"
                          className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-xs text-foreground"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="date"
                            value={traveller.flightDetails?.arrival.date || ''}
                            onChange={(e) =>
                              updateTravellerFlightLeg(idx, 'arrival', 'date', e.target.value)
                            }
                            className="w-full rounded-md border border-input bg-background px-2 py-1.5 text-xs text-foreground"
                          />
                          <input
                            type="time"
                            value={traveller.flightDetails?.arrival.time || ''}
                            onChange={(e) =>
                              updateTravellerFlightLeg(idx, 'arrival', 'time', e.target.value)
                            }
                            className="w-full rounded-md border border-input bg-background px-2 py-1.5 text-xs text-foreground"
                          />
                        </div>
                        <input
                          type="text"
                          value={traveller.flightDetails?.arrival.airport || ''}
                          onChange={(e) =>
                            updateTravellerFlightLeg(idx, 'arrival', 'airport', e.target.value)
                          }
                          placeholder="Arrival Airport (e.g. IST)"
                          className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-xs text-foreground"
                        />
                      </div>

                      <div className="space-y-2">
                        <span className="font-semibold text-foreground flex items-center gap-1.5">
                          <PlaneTakeoff className="size-3.5 text-primary" />
                          Separate Departure Flight
                        </span>
                        <input
                          type="text"
                          value={traveller.flightDetails?.departure.airlineFlightNumber || ''}
                          onChange={(e) =>
                            updateTravellerFlightLeg(idx, 'departure', 'airlineFlightNumber', e.target.value)
                          }
                          placeholder="Airline & Flight No. (e.g. TK 1985)"
                          className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-xs text-foreground"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="date"
                            value={traveller.flightDetails?.departure.date || ''}
                            onChange={(e) =>
                              updateTravellerFlightLeg(idx, 'departure', 'date', e.target.value)
                            }
                            className="w-full rounded-md border border-input bg-background px-2 py-1.5 text-xs text-foreground"
                          />
                          <input
                            type="time"
                            value={traveller.flightDetails?.departure.time || ''}
                            onChange={(e) =>
                              updateTravellerFlightLeg(idx, 'departure', 'time', e.target.value)
                            }
                            className="w-full rounded-md border border-input bg-background px-2 py-1.5 text-xs text-foreground"
                          />
                        </div>
                        <input
                          type="text"
                          value={traveller.flightDetails?.departure.airport || ''}
                          onChange={(e) =>
                            updateTravellerFlightLeg(idx, 'departure', 'airport', e.target.value)
                          }
                          placeholder="Departure Airport (e.g. IST)"
                          className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-xs text-foreground"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        );
      })}

      {/* Booking-Level Flight Details (Arrival & Departure) — Optional */}
      <div className="rounded-xl border border-border bg-paper/40 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
          <div>
            <div className="flex items-center gap-2">
              <PlaneLanding className="size-4 text-primary" />
              <h3 className="font-display text-base font-bold text-foreground">
                Flight Details — Arrival &amp; Departure
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              If your flights are already booked, share them for seamless airport transfers. Otherwise, leave this blank and complete it anytime later in your Traveller Portal.
            </p>
          </div>
          <span className="rounded-full border border-border bg-card px-2.5 py-0.5 text-[0.68rem] font-semibold text-muted-foreground">
            Optional · Editable Later
          </span>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {/* Arrival Flight */}
          <div className="rounded-lg border border-border bg-card p-4 space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary">
              <PlaneLanding className="size-3.5" />
              <span>Arrival Flight</span>
            </div>
            <div>
              <label className="block text-[0.68rem] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                Airline &amp; Flight Number
              </label>
              <input
                type="text"
                value={flightDetails.arrival.airlineFlightNumber}
                onChange={(e) => updateFlightLeg('arrival', 'airlineFlightNumber', e.target.value)}
                placeholder="e.g. Turkish Airlines TK 1984"
                className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[0.68rem] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                  Arrival Date
                </label>
                <input
                  type="date"
                  value={flightDetails.arrival.date}
                  onChange={(e) => updateFlightLeg('arrival', 'date', e.target.value)}
                  className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>
              <div>
                <label className="block text-[0.68rem] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                  Arrival Time
                </label>
                <input
                  type="time"
                  value={flightDetails.arrival.time}
                  onChange={(e) => updateFlightLeg('arrival', 'time', e.target.value)}
                  className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>
            </div>
            <div>
              <label className="block text-[0.68rem] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                Arrival Airport / City
              </label>
              <input
                type="text"
                value={flightDetails.arrival.airport}
                onChange={(e) => updateFlightLeg('arrival', 'airport', e.target.value)}
                placeholder="e.g. IST — Istanbul Airport"
                className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>

          {/* Departure Flight */}
          <div className="rounded-lg border border-border bg-card p-4 space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary">
              <PlaneTakeoff className="size-3.5" />
              <span>Departure Flight</span>
            </div>
            <div>
              <label className="block text-[0.68rem] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                Airline &amp; Flight Number
              </label>
              <input
                type="text"
                value={flightDetails.departure.airlineFlightNumber}
                onChange={(e) => updateFlightLeg('departure', 'airlineFlightNumber', e.target.value)}
                placeholder="e.g. Turkish Airlines TK 1985"
                className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[0.68rem] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                  Departure Date
                </label>
                <input
                  type="date"
                  value={flightDetails.departure.date}
                  onChange={(e) => updateFlightLeg('departure', 'date', e.target.value)}
                  className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>
              <div>
                <label className="block text-[0.68rem] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                  Departure Time
                </label>
                <input
                  type="time"
                  value={flightDetails.departure.time}
                  onChange={(e) => updateFlightLeg('departure', 'time', e.target.value)}
                  className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>
            </div>
            <div>
              <label className="block text-[0.68rem] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                Departure Airport / City
              </label>
              <input
                type="text"
                value={flightDetails.departure.airport}
                onChange={(e) => updateFlightLeg('departure', 'airport', e.target.value)}
                placeholder="e.g. IST — Istanbul Airport"
                className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="block text-[0.68rem] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
            Airport Transfer / Flight Notes <span className="font-normal lowercase text-muted-foreground/80">(optional)</span>
          </label>
          <input
            type="text"
            value={flightDetails.notes || ''}
            onChange={(e) =>
              onChangeFlightDetails({ ...flightDetails, notes: e.target.value })
            }
            placeholder="e.g. Arriving 1 day early, staying at Sultanahmet hotel, requesting private airport transfer"
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>
      </div>
    </div>
  );
};
