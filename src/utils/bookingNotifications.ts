import { trackLead } from './analytics';

export interface BookingEmailNotificationRequest {
  reference: string;
  tourCode?: string;
  tourTitle: string;
  tourSlug: string;
  departureDate: string;
  guests: number;
  remainingSeats?: number;
  capacity?: number;
  totalPriceFormatted: string;
  depositFormatted?: string;
  amountPaidFormatted?: string;
  remainingBalanceFormatted?: string;
  discountFormatted?: string;
  promoCode?: string;
  promoDiscountFormatted?: string;
  paymentPlanLabel?: string;
  stripePaymentIntentId?: string;
  installmentSummary?: string;
  currency: string;
  leadName: string;
  leadEmail: string;
  leadPhone: string;
  leadNationality?: string;
  paymentMethod?: string;
  roomSummary?: string;
  specialRequests?: string;
  travellerManifestSummary?: string;
  flightSummary?: string;
  isAdvisorBooking?: boolean;
  advisorName?: string;
  agencyName?: string;
  /** Published price, client price, commission and net price in one line. */
  advisorTerms?: string;
}

export interface BookingEmailNotificationResult {
  ok: boolean;
  delivered: boolean;
  travelerDelivered: boolean;
  configured: boolean;
  recipient?: string;
  error?: string;
  hint?: string;
}

export interface InquiryEmailNotificationRequest {
  source: string;
  name: string;
  email: string;
  phone?: string;
  destination?: string;
  travelDate?: string;
  guests?: string;
  bookingReference?: string;
  message: string;
}

export interface InquiryEmailNotificationResult {
  ok: boolean;
  delivered: boolean;
  configured: boolean;
  provider?: 'smtp' | 'resend' | 'none';
  recipient?: string;
  error?: string;
  hint?: string;
}

/**
 * Sends a booking alert + traveler confirmation to the backend notification route,
 * which dispatches emails via Hostinger SMTP (or Resend fallback).
 */
export async function sendAdminBookingNotification(
  payload: BookingEmailNotificationRequest
): Promise<BookingEmailNotificationResult> {
  try {
    const response = await fetch('/api/bookings/notify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const data = await response.json().catch(() => ({}));
    return {
      ok: Boolean(data.ok),
      delivered: Boolean(data.delivered),
      travelerDelivered: Boolean(data.travelerDelivered),
      configured: Boolean(data.configured),
      recipient: typeof data.recipient === 'string' ? data.recipient : 'bookings@atlasglobaltours.com',
      error: typeof data.error === 'string' ? data.error : undefined,
      hint: typeof data.hint === 'string' ? data.hint : undefined,
    };
  } catch {
    return {
      ok: false,
      delivered: false,
      travelerDelivered: false,
      configured: false,
      recipient: 'bookings@atlasglobaltours.com',
      error: 'Unable to reach notification service.',
    };
  }
}

/**
 * Dispatches website contact forms, tour inquiries, and traveller guide messages
 * to the operations inbox via Hostinger SMTP (or Resend fallback).
 */
export async function sendInquiryNotification(
  payload: InquiryEmailNotificationRequest
): Promise<InquiryEmailNotificationResult> {
  try {
    const response = await fetch('/api/inquiries/notify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const data = await response.json().catch(() => ({}));
    // Count only what was delivered. Messages about an existing booking are not new enquiries.
    if (data.delivered === true && !payload.bookingReference) {
      trackLead(payload.source, payload.destination);
    }
    return {
      ok: Boolean(data.ok),
      delivered: Boolean(data.delivered),
      configured: Boolean(data.configured),
      provider:
        data.provider === 'smtp' || data.provider === 'resend' || data.provider === 'none'
          ? data.provider
          : undefined,
      recipient: typeof data.recipient === 'string' ? data.recipient : 'bookings@atlasglobaltours.com',
      error: typeof data.error === 'string' ? data.error : undefined,
      hint: typeof data.hint === 'string' ? data.hint : undefined,
    };
  } catch {
    return {
      ok: false,
      delivered: false,
      configured: false,
      recipient: 'bookings@atlasglobaltours.com',
      error: 'Unable to reach inquiry notification service.',
    };
  }
}
