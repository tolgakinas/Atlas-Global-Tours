import React, { useState } from 'react';
import {
  CheckCircle2,
  FileCheck2,
  HeartPulse,
  PhoneCall,
  PlaneLanding,
  PlaneTakeoff,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { Booking } from '../context/AuthContext';
import {
  BookingFlightDetails,
  BookingTraveller,
  createEmptyFlightDetails,
  syncTravellersWithGuests,
} from '../utils/travellerDetails';

interface TravellerFlightModalProps {
  booking: Booking;
  onClose: () => void;
  onSave: (
    reference: string,
    payload: {
      travellers: BookingTraveller[];
      flightDetails: BookingFlightDetails;
      emergencyContactName: string;
      emergencyContactPhone: string;
      dietaryNotes: string;
    }
  ) => Promise<boolean>;
}

export const TravellerFlightModal: React.FC<TravellerFlightModalProps> = ({
  booking,
  onClose,
  onSave,
}) => {
  const [travellers, setTravellers] = useState<BookingTraveller[]>(() =>
    syncTravellersWithGuests(booking.guests, booking.travellers || [], {
      fullName: booking.leadName,
      email: booking.leadEmail,
      phone: booking.leadPhone,
      nextOfKinName: booking.emergencyContactName || '',
      nextOfKinPhone: booking.emergencyContactPhone || '',
    })
  );

  const [flightDetails, setFlightDetails] = useState<BookingFlightDetails>(() =>
    booking.flightDetails
      ? {
          arrival: { ...booking.flightDetails.arrival },
          departure: { ...booking.flightDetails.departure },
          notes: booking.flightDetails.notes || '',
        }
      : createEmptyFlightDetails()
  );

  const [savedSuccess, setSavedSuccess] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const updateTraveller = (idx: number, patch: Partial<BookingTraveller>) => {
    setTravellers((prev) => prev.map((t, i) => (i === idx ? { ...t, ...patch } : t)));
  };

  const updateFlightLeg = (
    leg: 'arrival' | 'departure',
    field: 'airlineFlightNumber' | 'date' | 'time' | 'airport',
    value: string
  ) => {
    setFlightDetails((prev) => ({
      ...prev,
      [leg]: {
        ...prev[leg],
        [field]: value,
      },
    }));
  };

  const updateTravellerFlightLeg = (
    idx: number,
    leg: 'arrival' | 'departure',
    field: 'airlineFlightNumber' | 'date' | 'time' | 'airport',
    value: string
  ) => {
    const current = travellers[idx]?.flightDetails || createEmptyFlightDetails();
    updateTraveller(idx, {
      flightDetails: {
        ...current,
        [leg]: {
          ...current[leg],
          [field]: value,
        },
      },
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const lead = travellers[0];
    const combinedDietary = travellers
      .map((t, idx) =>
        t.dietaryNotes?.trim()
          ? `${idx === 0 ? 'Lead' : `Traveller ${idx + 1}`}: ${t.dietaryNotes.trim()}`
          : null
      )
      .filter(Boolean)
      .join('; ');

    setSaving(true);
    setFailed(false);
    const saved = await onSave(booking.reference, {
      travellers,
      flightDetails,
      emergencyContactName: lead?.nextOfKinName || booking.emergencyContactName || '',
      emergencyContactPhone: lead?.nextOfKinPhone || booking.emergencyContactPhone || '',
      dietaryNotes: combinedDietary || booking.dietaryNotes || '',
    });

    setSaving(false);
    if (!saved) {
      setFailed(true);
      return;
    }
    setSavedSuccess(true);
    window.setTimeout(() => {
      setSavedSuccess(false);
      onClose();
    }, 1200);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/75 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="relative w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl bg-card border border-border p-6 sm:p-8 shadow-2xl my-6">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
          aria-label="Close modal"
        >
          <X className="size-5" />
        </button>

        <div className="border-b border-border pb-4 mb-5 pr-8">
          <span className="eyebrow text-primary flex items-center gap-1.5">
            <ShieldCheck className="size-3.5" />
            Multi-Day Traveller Portal
          </span>
          <h3 className="font-display text-xl font-bold text-foreground mt-1">
            Traveller Credentials &amp; Flight Details
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Booking <strong className="font-mono text-primary">{booking.reference}</strong> · {booking.tourTitle} ({booking.departureDate})
          </p>
        </div>

        {savedSuccess && (
          <div className="mb-5 rounded-lg border border-success-border bg-success-soft p-3 text-xs text-success flex items-center gap-2">
            <CheckCircle2 className="size-4 shrink-0" />
            <span>Traveller details and arrival/departure flights saved to your reservation!</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* 1. Flight Details (Arrival & Departure) */}
          <div className="rounded-xl border border-primary/25 bg-primary/5 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="font-display text-sm font-bold text-foreground flex items-center gap-1.5">
                  <PlaneLanding className="size-4 text-primary" />
                  <span>Arrival &amp; Departure Flight Details</span>
                </h4>
                <p className="text-[0.72rem] text-muted-foreground mt-0.5">
                  Our driver and guide need these for the airport transfer. You can save what you have now and add the rest later.
                </p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-lg border border-border bg-background p-3.5 space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary">
                  <PlaneLanding className="size-3.5" />
                  <span>Arrival Flight</span>
                </div>
                <input
                  type="text"
                  value={flightDetails.arrival.airlineFlightNumber}
                  onChange={(e) => updateFlightLeg('arrival', 'airlineFlightNumber', e.target.value)}
                  placeholder="Airline & Flight No. (e.g. TK 1984)"
                  className="w-full rounded-md border border-input bg-card px-2.5 py-1.5 text-xs text-foreground"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    value={flightDetails.arrival.date}
                    onChange={(e) => updateFlightLeg('arrival', 'date', e.target.value)}
                    className="w-full rounded-md border border-input bg-card px-2 py-1.5 text-xs text-foreground"
                  />
                  <input
                    type="time"
                    value={flightDetails.arrival.time}
                    onChange={(e) => updateFlightLeg('arrival', 'time', e.target.value)}
                    className="w-full rounded-md border border-input bg-card px-2 py-1.5 text-xs text-foreground"
                  />
                </div>
                <input
                  type="text"
                  value={flightDetails.arrival.airport}
                  onChange={(e) => updateFlightLeg('arrival', 'airport', e.target.value)}
                  placeholder="Arrival Airport (e.g. IST — Istanbul)"
                  className="w-full rounded-md border border-input bg-card px-2.5 py-1.5 text-xs text-foreground"
                />
              </div>

              <div className="rounded-lg border border-border bg-background p-3.5 space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary">
                  <PlaneTakeoff className="size-3.5" />
                  <span>Departure Flight</span>
                </div>
                <input
                  type="text"
                  value={flightDetails.departure.airlineFlightNumber}
                  onChange={(e) => updateFlightLeg('departure', 'airlineFlightNumber', e.target.value)}
                  placeholder="Airline & Flight No. (e.g. TK 1985)"
                  className="w-full rounded-md border border-input bg-card px-2.5 py-1.5 text-xs text-foreground"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    value={flightDetails.departure.date}
                    onChange={(e) => updateFlightLeg('departure', 'date', e.target.value)}
                    className="w-full rounded-md border border-input bg-card px-2 py-1.5 text-xs text-foreground"
                  />
                  <input
                    type="time"
                    value={flightDetails.departure.time}
                    onChange={(e) => updateFlightLeg('departure', 'time', e.target.value)}
                    className="w-full rounded-md border border-input bg-card px-2 py-1.5 text-xs text-foreground"
                  />
                </div>
                <input
                  type="text"
                  value={flightDetails.departure.airport}
                  onChange={(e) => updateFlightLeg('departure', 'airport', e.target.value)}
                  placeholder="Departure Airport (e.g. IST — Istanbul)"
                  className="w-full rounded-md border border-input bg-card px-2.5 py-1.5 text-xs text-foreground"
                />
              </div>
            </div>

            <div>
              <label className="block text-[0.68rem] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                Transfer / Flight Notes
              </label>
              <input
                type="text"
                value={flightDetails.notes || ''}
                onChange={(e) => setFlightDetails((prev) => ({ ...prev, notes: e.target.value }))}
                placeholder="e.g. Arriving 1 day prior, hotel transfer details"
                className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-xs text-foreground"
              />
            </div>
          </div>

          {/* 2. Per-Traveller Passport, Insurance, Next of Kin */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-foreground">
              <Users className="size-4 text-primary" />
              <span>Traveller Credentials ({travellers.length} {travellers.length === 1 ? 'Traveller' : 'Travellers'})</span>
            </div>

            {travellers.map((t, idx) => (
              <div key={t.id || idx} className="rounded-xl border border-border bg-background/70 p-4 space-y-3.5 text-xs">
                <div className="flex items-center justify-between border-b border-border/70 pb-2">
                  <span className="font-bold text-foreground">
                    {idx === 0 ? 'Lead Traveller' : `Traveller ${idx + 1}`}: {t.fullName || 'Enter Name'}
                  </span>
                  <span className="text-[0.68rem] text-muted-foreground">{t.nationality}</span>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-[0.65rem] font-semibold uppercase text-muted-foreground mb-1">
                      Full Legal Name
                    </label>
                    <input
                      type="text"
                      value={t.fullName}
                      onChange={(e) => updateTraveller(idx, { fullName: e.target.value })}
                      className="w-full rounded-md border border-input bg-card px-2.5 py-1.5 text-xs text-foreground"
                    />
                  </div>
                  <div>
                    <label className="block text-[0.65rem] font-semibold uppercase text-muted-foreground mb-1">
                      Passport Country / Nationality
                    </label>
                    <input
                      type="text"
                      value={t.nationality}
                      onChange={(e) => updateTraveller(idx, { nationality: e.target.value })}
                      className="w-full rounded-md border border-input bg-card px-2.5 py-1.5 text-xs text-foreground"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 pt-1">
                  <div>
                    <label className="flex items-center gap-1 text-[0.65rem] font-semibold uppercase text-muted-foreground mb-1">
                      <FileCheck2 className="size-3 text-primary" />
                      Passport Number
                    </label>
                    <input
                      type="text"
                      value={t.passportNumber}
                      onChange={(e) => updateTraveller(idx, { passportNumber: e.target.value.toUpperCase() })}
                      placeholder="Passport No."
                      className="w-full rounded-md border border-input bg-card px-2.5 py-1.5 text-xs font-mono uppercase text-foreground"
                    />
                  </div>
                  <div>
                    <label className="block text-[0.65rem] font-semibold uppercase text-muted-foreground mb-1">
                      Passport Expiry Date
                    </label>
                    <input
                      type="date"
                      value={t.passportExpiry}
                      onChange={(e) => updateTraveller(idx, { passportExpiry: e.target.value })}
                      className="w-full rounded-md border border-input bg-card px-2.5 py-1.5 text-xs text-foreground"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="flex items-center gap-1 text-[0.65rem] font-semibold uppercase text-muted-foreground mb-1">
                      <HeartPulse className="size-3 text-primary" />
                      Insurance Provider
                    </label>
                    <input
                      type="text"
                      value={t.insuranceProvider}
                      onChange={(e) => updateTraveller(idx, { insuranceProvider: e.target.value })}
                      placeholder="e.g. World Nomads"
                      className="w-full rounded-md border border-input bg-card px-2.5 py-1.5 text-xs text-foreground"
                    />
                  </div>
                  <div>
                    <label className="block text-[0.65rem] font-semibold uppercase text-muted-foreground mb-1">
                      Insurance Policy Number
                    </label>
                    <input
                      type="text"
                      value={t.insurancePolicyNumber}
                      onChange={(e) => updateTraveller(idx, { insurancePolicyNumber: e.target.value })}
                      placeholder="Policy No."
                      className="w-full rounded-md border border-input bg-card px-2.5 py-1.5 text-xs font-mono text-foreground"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="flex items-center gap-1 text-[0.65rem] font-semibold uppercase text-muted-foreground mb-1">
                      <PhoneCall className="size-3 text-primary" />
                      Next of Kin Name
                    </label>
                    <input
                      type="text"
                      value={t.nextOfKinName}
                      onChange={(e) => updateTraveller(idx, { nextOfKinName: e.target.value })}
                      placeholder="Emergency contact name"
                      className="w-full rounded-md border border-input bg-card px-2.5 py-1.5 text-xs text-foreground"
                    />
                  </div>
                  <div>
                    <label className="block text-[0.65rem] font-semibold uppercase text-muted-foreground mb-1">
                      Relationship
                    </label>
                    <input
                      type="text"
                      value={t.nextOfKinRelationship || ''}
                      onChange={(e) => updateTraveller(idx, { nextOfKinRelationship: e.target.value })}
                      placeholder="e.g. Spouse"
                      className="w-full rounded-md border border-input bg-card px-2.5 py-1.5 text-xs text-foreground"
                    />
                  </div>
                  <div>
                    <label className="block text-[0.65rem] font-semibold uppercase text-muted-foreground mb-1">
                      Emergency Contact Phone
                    </label>
                    <input
                      type="tel"
                      value={t.nextOfKinPhone}
                      onChange={(e) => updateTraveller(idx, { nextOfKinPhone: e.target.value })}
                      placeholder="+1 (555) 000-0000"
                      className="w-full rounded-md border border-input bg-card px-2.5 py-1.5 text-xs text-foreground"
                    />
                  </div>
                </div>

                {idx > 0 && (
                  <div className="pt-1">
                    <label className="inline-flex items-center gap-2 text-[0.72rem] text-muted-foreground cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(t.hasSeparateFlight)}
                        onChange={(e) => updateTraveller(idx, { hasSeparateFlight: e.target.checked })}
                        className="rounded border-border text-primary"
                      />
                      <span>Separate flight schedule for this traveller</span>
                    </label>

                    {t.hasSeparateFlight && (
                      <div className="mt-2 grid gap-2.5 sm:grid-cols-2 rounded-lg border border-border bg-card p-3">
                        <div className="space-y-1.5">
                          <span className="font-semibold text-[0.7rem] text-foreground block">Separate Arrival</span>
                          <input
                            type="text"
                            value={t.flightDetails?.arrival.airlineFlightNumber || ''}
                            onChange={(e) =>
                              updateTravellerFlightLeg(idx, 'arrival', 'airlineFlightNumber', e.target.value)
                            }
                            placeholder="Flight No."
                            className="w-full rounded border border-input bg-background px-2 py-1 text-xs"
                          />
                          <div className="grid grid-cols-2 gap-1.5">
                            <input
                              type="date"
                              value={t.flightDetails?.arrival.date || ''}
                              onChange={(e) => updateTravellerFlightLeg(idx, 'arrival', 'date', e.target.value)}
                              className="w-full rounded border border-input bg-background px-2 py-1 text-xs"
                            />
                            <input
                              type="time"
                              value={t.flightDetails?.arrival.time || ''}
                              onChange={(e) => updateTravellerFlightLeg(idx, 'arrival', 'time', e.target.value)}
                              className="w-full rounded border border-input bg-background px-2 py-1 text-xs"
                            />
                          </div>
                        </div>
                        <div className="space-y-1.5">
                          <span className="font-semibold text-[0.7rem] text-foreground block">Separate Departure</span>
                          <input
                            type="text"
                            value={t.flightDetails?.departure.airlineFlightNumber || ''}
                            onChange={(e) =>
                              updateTravellerFlightLeg(idx, 'departure', 'airlineFlightNumber', e.target.value)
                            }
                            placeholder="Flight No."
                            className="w-full rounded border border-input bg-background px-2 py-1 text-xs"
                          />
                          <div className="grid grid-cols-2 gap-1.5">
                            <input
                              type="date"
                              value={t.flightDetails?.departure.date || ''}
                              onChange={(e) => updateTravellerFlightLeg(idx, 'departure', 'date', e.target.value)}
                              className="w-full rounded border border-input bg-background px-2 py-1 text-xs"
                            />
                            <input
                              type="time"
                              value={t.flightDetails?.departure.time || ''}
                              onChange={(e) => updateTravellerFlightLeg(idx, 'departure', 'time', e.target.value)}
                              className="w-full rounded border border-input bg-background px-2 py-1 text-xs"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>

          {failed && (
            <p role="alert" className="text-sm font-medium text-destructive">
              This has not reached our team yet. Please check your connection and press Save again.
            </p>
          )}
          <div className="pt-3 border-t border-border flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-input bg-background px-4 py-2 text-xs font-semibold text-foreground hover:bg-muted cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || savedSuccess}
              className="rounded-md bg-primary px-5 py-2 text-xs font-bold text-primary-foreground hover:bg-primary/90 cursor-pointer shadow-xs"
            >
              {saving ? 'Saving…' : 'Save details'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
