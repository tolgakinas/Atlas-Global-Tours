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
  commissionRatePercent?: number;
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
  /** Hidden honeypot field; real visitors leave it empty. */
  company_website?: string;
}

export interface InquiryEmailNotificationResult {
  ok: boolean;
  delivered: boolean;
  configured: boolean;
  recipient?: string;
  error?: string;
}

/**
 * Sends a booking alert + traveler confirmation to the backend notification route,
 * which dispatches emails via Resend when RESEND_API_KEY is configured.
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
 * to the operations inbox via Resend.
 *
 * On the Node server this is /api/inquiries/notify. The static Hostinger build
 * has no /api (it answers with the HTML 404 page), so the request then goes to
 * /inquiry.php (server/static/inquiry.php), which sends the same emails.
 */
export async function sendInquiryNotification(
  payload: InquiryEmailNotificationRequest
): Promise<InquiryEmailNotificationResult> {
  const failure: InquiryEmailNotificationResult = {
    ok: false,
    delivered: false,
    configured: false,
    recipient: 'bookings@atlasglobaltours.com',
    error: 'Unable to reach inquiry notification service.',
  };
  const body = JSON.stringify(payload);
  for (const url of ['/api/inquiries/notify', '/inquiry.php']) {
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
      });
      const isJson = (response.headers.get('content-type') || '').includes('application/json');
      if (!isJson) continue; // no endpoint here (static host 404 page): try the next one
      const data = await response.json().catch(() => ({}));
      return {
        ok: Boolean(data.ok),
        delivered: Boolean(data.delivered),
        configured: Boolean(data.configured),
        recipient: typeof data.recipient === 'string' ? data.recipient : 'bookings@atlasglobaltours.com',
        error: typeof data.error === 'string' ? data.error : undefined,
      };
    } catch {
      // network error: try the next endpoint
    }
  }
  return failure;
}
