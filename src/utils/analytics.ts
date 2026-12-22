/**
 * Google Analytics events for enquiries and bookings that were really sent.
 *
 * The Google tag (server/googleTag.ts) defines a global gtag(); events passed
 * to it reach the GA4 property set up in the container. Never pass names, email
 * addresses, phone numbers or message text: only which form was used, which
 * tour, and booking amounts.
 */
function sendEvent(name: string, params: Record<string, unknown>): void {
  try {
    const gtag = (window as unknown as { gtag?: (...args: unknown[]) => void }).gtag;
    if (typeof gtag === 'function') gtag('event', name, params);
  } catch {
    // Analytics must never break a form or a booking.
  }
}

/** An enquiry or bank transfer booking request reached the team by email. */
export function trackLead(form: string, tour?: string): void {
  sendEvent('generate_lead', { lead_form: form, ...(tour ? { lead_tour: tour } : {}) });
}

/** A card payment was verified by the server. */
export function trackPurchase(purchase: {
  reference: string;
  tourTitle: string;
  tourSlug: string;
  amountPaidCents: number;
  currency: string;
}): void {
  const value = purchase.amountPaidCents / 100;
  sendEvent('purchase', {
    transaction_id: purchase.reference,
    value,
    currency: purchase.currency.toUpperCase(),
    items: [{ item_id: purchase.tourSlug, item_name: purchase.tourTitle, price: value, quantity: 1 }],
  });
}
