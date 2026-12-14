export interface BookingNotificationPayload {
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

export interface InquiryNotificationPayload {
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

export interface EmailConfig {
  configured: boolean;
  apiKey: string;
  keyLooksValid: boolean;
  emailFrom: string;
  adminRecipient: string;
  senderDomain: string | null;
}

export interface ResendSendResult {
  ok: boolean;
  delivered: boolean;
  configured: boolean;
  recipient: string;
  from: string;
  messageId: string | null;
  providerStatus?: number;
  primaryFrom?: string;
  primaryError?: string;
  error?: string;
  hint?: string;
}

export interface ResendDomainSummary {
  name: string;
  status: string;
  region?: string;
}

export interface ResendDiagnostics {
  configured: boolean;
  keyLooksValid: boolean;
  emailFrom: string;
  adminRecipient: string;
  senderDomain: string | null;
  domainsChecked: boolean;
  domains: ResendDomainSummary[];
  senderDomainVerified: boolean | null;
  note: string;
}

const LEGACY_INFO_EMAIL = 'info@atlasglobaltours.com';
const DEFAULT_ADMIN_EMAIL = 'bookings@atlasglobaltours.com';
const DEFAULT_EMAIL_FROM = 'Atlas Global Tours <bookings@atlasglobaltours.com>';
const RESEND_FALLBACK_FROM = 'Atlas Global Tours <onboarding@resend.dev>';

function stripWrappingQuotes(value: string): string {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

export function extractEmailAddress(headerValue: string): string {
  const match = headerValue.match(/<([^<>@\s]+@[^<>@\s]+)>/);
  return (match ? match[1] : headerValue).trim().toLowerCase();
}

function extractDomain(headerValue: string): string | null {
  const addr = extractEmailAddress(headerValue);
  const atIdx = addr.lastIndexOf('@');
  if (atIdx < 0) return null;
  return addr.slice(atIdx + 1).toLowerCase() || null;
}

export function getEmailConfig(): EmailConfig {
  const apiKey = stripWrappingQuotes(process.env.RESEND_API_KEY || '');
  const rawAdminEmail = stripWrappingQuotes(process.env.ADMIN_BOOKING_EMAIL || '');
  const rawEmailFrom = stripWrappingQuotes(process.env.EMAIL_FROM || '');

  const adminRecipient =
    !rawAdminEmail || rawAdminEmail.toLowerCase() === LEGACY_INFO_EMAIL
      ? DEFAULT_ADMIN_EMAIL
      : rawAdminEmail;

  const rawFromAddr = extractEmailAddress(rawEmailFrom);
  const emailFrom =
    !rawEmailFrom || rawFromAddr === LEGACY_INFO_EMAIL
      ? DEFAULT_EMAIL_FROM
      : rawEmailFrom;

  return {
    configured: Boolean(apiKey),
    apiKey,
    keyLooksValid: /^re_[A-Za-z0-9_]{10,}$/.test(apiKey),
    emailFrom,
    adminRecipient,
    senderDomain: extractDomain(emailFrom),
  };
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildActionableHint(params: {
  senderDomain: string | null;
  recipient: string;
  providerStatus?: number;
  primaryError?: string;
  finalError?: string;
  usedFallback: boolean;
}): string | undefined {
  const combined = `${params.primaryError || ''} ${params.finalError || ''}`.toLowerCase();

  if (params.providerStatus === 401 || combined.includes('api key is invalid')) {
    return 'RESEND_API_KEY was rejected by Resend. Double-check the key in Settings -> Secrets (make sure there are no extra spaces or revoked keys).';
  }

  if (combined.includes('only send testing emails to your own email address')) {
    const domainLabel = params.senderDomain || 'your custom domain';
    return `Domain "${domainLabel}" is not verified in Resend yet, so Resend only allows onboarding@resend.dev to send to your Resend account owner email. Verify ${domainLabel} in Resend -> Domains (DNS records), or temporarily set ADMIN_BOOKING_EMAIL to your Resend account email for testing.`;
  }

  if (combined.includes('domain is not verified') || combined.includes('not verified')) {
    const domainLabel = params.senderDomain || 'your sender domain';
    return `Verify "${domainLabel}" in your Resend dashboard under Domains (SPF/DKIM DNS records) so emails can be sent from ${domainLabel}.`;
  }

  if (params.usedFallback && params.finalError) {
    return `Both your configured sender (${params.senderDomain || 'custom domain'}) and onboarding@resend.dev were rejected for recipient ${params.recipient}. Verify your domain in Resend -> Domains.`;
  }

  return undefined;
}

export async function sendResendEmail(params: {
  to: string;
  replyTo?: string;
  subject: string;
  html: string;
  text: string;
}): Promise<ResendSendResult> {
  const config = getEmailConfig();

  if (!config.configured) {
    return {
      ok: false,
      delivered: false,
      configured: false,
      recipient: params.to,
      from: config.emailFrom,
      messageId: null,
      error: 'RESEND_API_KEY is not configured in server environment secrets.',
      hint: 'Add RESEND_API_KEY in AI Studio -> Settings -> Secrets, then restart the app.',
    };
  }

  const postToResend = async (fromAddress: string) => {
    const payload: Record<string, unknown> = {
      from: fromAddress,
      to: [params.to],
      subject: params.subject,
      html: params.html,
      text: params.text,
    };
    if (params.replyTo) {
      payload.reply_to = params.replyTo;
    }
    return fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(12000),
    });
  };

  try {
    let usedFrom = config.emailFrom;
    let usedFallback = false;
    let primaryError: string | undefined;

    let resendRes = await postToResend(usedFrom);

    // Retry once with Resend's onboarding sender only when custom domain is not yet verified
    if (
      !resendRes.ok &&
      (resendRes.status === 403 || resendRes.status === 422) &&
      !usedFrom.toLowerCase().includes('onboarding@resend.dev')
    ) {
      try {
        const firstJson = (await resendRes.json()) as { message?: string };
        primaryError =
          typeof firstJson.message === 'string' && firstJson.message.trim()
            ? firstJson.message.trim().slice(0, 260)
            : `HTTP ${resendRes.status}`;
      } catch {
        primaryError = `HTTP ${resendRes.status}`;
      }

      console.warn(
        `[Resend] Primary sender (${usedFrom}) rejected (${resendRes.status}): ${primaryError}. Retrying with onboarding@resend.dev...`
      );
      usedFrom = RESEND_FALLBACK_FROM;
      usedFallback = true;
      resendRes = await postToResend(usedFrom);
    }

    if (!resendRes.ok) {
      let providerMessage = `Resend API returned HTTP ${resendRes.status}.`;
      try {
        const errJson = (await resendRes.json()) as { message?: string };
        if (typeof errJson.message === 'string' && errJson.message.trim()) {
          providerMessage = errJson.message.trim().slice(0, 260);
        }
      } catch {
        // keep status message
      }

      const hint = buildActionableHint({
        senderDomain: config.senderDomain,
        recipient: params.to,
        providerStatus: resendRes.status,
        primaryError,
        finalError: providerMessage,
        usedFallback,
      });

      console.error(`[Resend] Delivery failed to ${params.to} (${resendRes.status}): ${providerMessage}`);

      return {
        ok: false,
        delivered: false,
        configured: true,
        recipient: params.to,
        from: usedFrom,
        primaryFrom: config.emailFrom,
        primaryError: primaryError || providerMessage,
        providerStatus: resendRes.status,
        messageId: null,
        error: providerMessage,
        hint,
      };
    }

    const data = (await resendRes.json().catch(() => ({}))) as { id?: string };
    return {
      ok: true,
      delivered: true,
      configured: true,
      recipient: params.to,
      from: usedFrom,
      primaryFrom: config.emailFrom,
      primaryError,
      messageId: typeof data.id === 'string' ? data.id : null,
      hint: usedFallback
        ? `Delivered via onboarding@resend.dev because "${config.senderDomain || config.emailFrom}" is not yet verified in Resend.`
        : undefined,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to reach Resend API.';
    console.error('[Resend] Network error:', message);
    return {
      ok: false,
      delivered: false,
      configured: true,
      recipient: params.to,
      from: config.emailFrom,
      messageId: null,
      error: 'Unable to reach Resend API.',
      hint: 'Check outbound network access or retry in a moment.',
    };
  }
}

export async function getResendDiagnostics(): Promise<ResendDiagnostics> {
  const config = getEmailConfig();
  if (!config.configured) {
    return {
      configured: false,
      keyLooksValid: false,
      emailFrom: config.emailFrom,
      adminRecipient: config.adminRecipient,
      senderDomain: config.senderDomain,
      domainsChecked: false,
      domains: [],
      senderDomainVerified: null,
      note: 'RESEND_API_KEY is not set in Settings -> Secrets. Emails cannot be sent until it is added.',
    };
  }

  if (!config.keyLooksValid) {
    return {
      configured: true,
      keyLooksValid: false,
      emailFrom: config.emailFrom,
      adminRecipient: config.adminRecipient,
      senderDomain: config.senderDomain,
      domainsChecked: false,
      domains: [],
      senderDomainVerified: null,
      note: 'RESEND_API_KEY is set, but does not match the standard Resend key format (re_...). Check for typos or extra characters.',
    };
  }

  try {
    const res = await fetch('https://api.resend.com/domains', {
      headers: { Authorization: `Bearer ${config.apiKey}` },
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      const errJson = (await res.json().catch(() => ({}))) as { message?: string };
      const msg = typeof errJson.message === 'string' ? errJson.message : '';
      if (res.status === 401 && msg.toLowerCase().includes('restricted to only send')) {
        return {
          configured: true,
          keyLooksValid: true,
          emailFrom: config.emailFrom,
          adminRecipient: config.adminRecipient,
          senderDomain: config.senderDomain,
          domainsChecked: false,
          domains: [],
          senderDomainVerified: null,
          note: 'Resend API key is configured (sending-only permission). Use "Send Test Email" below to verify live delivery.',
        };
      }
      return {
        configured: true,
        keyLooksValid: res.status !== 401,
        emailFrom: config.emailFrom,
        adminRecipient: config.adminRecipient,
        senderDomain: config.senderDomain,
        domainsChecked: false,
        domains: [],
        senderDomainVerified: null,
        note: msg || `Resend domain check returned HTTP ${res.status}.`,
      };
    }

    const body = (await res.json().catch(() => ({}))) as {
      data?: Array<{ name?: string; status?: string; region?: string }>;
    };
    const domains: ResendDomainSummary[] = Array.isArray(body.data)
      ? body.data
          .filter((d) => typeof d.name === 'string')
          .map((d) => ({
            name: String(d.name),
            status: String(d.status || 'unknown'),
            region: typeof d.region === 'string' ? d.region : undefined,
          }))
      : [];

    const matched = config.senderDomain
      ? domains.find((d) => {
          const dom = d.name.toLowerCase();
          return config.senderDomain === dom || config.senderDomain!.endsWith(`.${dom}`);
        })
      : undefined;

    const senderDomainVerified =
      config.senderDomain === 'resend.dev'
        ? true
        : matched
        ? matched.status.toLowerCase() === 'verified'
        : false;

    const note = senderDomainVerified
      ? `Sender domain "${config.senderDomain}" is verified in Resend and ready to deliver to any recipient.`
      : `Sender domain "${config.senderDomain || config.emailFrom}" is not verified in Resend yet. Verify DNS records in Resend -> Domains, or send test emails to your Resend account owner address.`;

    return {
      configured: true,
      keyLooksValid: true,
      emailFrom: config.emailFrom,
      adminRecipient: config.adminRecipient,
      senderDomain: config.senderDomain,
      domainsChecked: true,
      domains,
      senderDomainVerified,
      note,
    };
  } catch {
    return {
      configured: true,
      keyLooksValid: true,
      emailFrom: config.emailFrom,
      adminRecipient: config.adminRecipient,
      senderDomain: config.senderDomain,
      domainsChecked: false,
      domains: [],
      senderDomainVerified: null,
      note: 'Could not reach Resend domains endpoint. Try sending a test email below.',
    };
  }
}

export function buildAdminEmailContent(data: BookingNotificationPayload): {
  subject: string;
  html: string;
  text: string;
} {
  const bookingTypeLabel = data.isAdvisorBooking ? 'B2B Advisor Booking' : 'Direct Traveler Booking';
  const codeTag = data.tourCode ? `${data.tourCode} · ` : '';
  const subject = `[New Booking ${data.reference}] ${codeTag}${data.tourTitle} (${data.guests} pax · ${data.departureDate})`;

  const availabilityLine =
    typeof data.remainingSeats === 'number' && typeof data.capacity === 'number'
      ? `${data.remainingSeats} of ${data.capacity} seats remaining`
      : typeof data.remainingSeats === 'number'
      ? `${data.remainingSeats} seats remaining`
      : 'Updated in system';

  const rows: Array<[string, string]> = [
    ['Booking / Voucher Ref', data.reference],
    ...(data.tourCode ? [['Tour Code', data.tourCode] as [string, string]] : []),
    ['Channel', bookingTypeLabel],
    ['Tour', data.tourTitle],
    ['Departure Date', data.departureDate],
    ['Passengers', `${data.guests} ${data.guests === 1 ? 'guest' : 'guests'}`],
    ['Updated Availability', availabilityLine],
    ['Total Tour Fare', data.totalPriceFormatted],
    ...(data.paymentPlanLabel ? [['Payment Plan', data.paymentPlanLabel] as [string, string]] : []),
    ...(data.promoCode && data.promoDiscountFormatted
      ? [[`Promo Code (${data.promoCode})`, data.promoDiscountFormatted] as [string, string]]
      : []),
    ...(data.discountFormatted ? [['Full-Pay Discount (5%)', data.discountFormatted] as [string, string]] : []),
    ...(data.amountPaidFormatted
      ? [['Paid Today', data.amountPaidFormatted] as [string, string]]
      : data.depositFormatted
      ? [['Deposit (10%)', data.depositFormatted] as [string, string]]
      : []),
    ...(data.remainingBalanceFormatted
      ? [['Remaining Balance', data.remainingBalanceFormatted] as [string, string]]
      : []),
    ['Payment Method', data.paymentMethod || 'Stripe'],
    ...(data.stripePaymentIntentId
      ? [['Stripe Payment Ref', data.stripePaymentIntentId] as [string, string]]
      : []),
    ...(data.installmentSummary
      ? [['Installment Schedule & Links', data.installmentSummary] as [string, string]]
      : []),
    ...(data.roomSummary ? [['Rooming / Lodging', data.roomSummary] as [string, string]] : []),
    ['Lead Traveler', data.leadName],
    ['Traveler Email', data.leadEmail],
    ['Traveler Phone', data.leadPhone || 'Not provided'],
    ...(data.leadNationality ? [['Nationality', data.leadNationality] as [string, string]] : []),
    ...(data.isAdvisorBooking && data.advisorName
      ? [
          ['Travel Advisor', `${data.advisorName}${data.agencyName ? ` (${data.agencyName})` : ''}`] as [string, string],
          ...(typeof data.commissionRatePercent === 'number'
            ? [['Advisor Commission', `${data.commissionRatePercent}%`] as [string, string]]
            : []),
        ]
      : []),
    ...(data.specialRequests ? [['Special Requests / Notes', data.specialRequests] as [string, string]] : []),
    ...(data.travellerManifestSummary
      ? [['Traveller Manifest (Passport, Insurance, Next of Kin)', data.travellerManifestSummary] as [string, string]]
      : []),
    ...(data.flightSummary ? [['Flight Details (Arrival / Departure)', data.flightSummary] as [string, string]] : []),
  ];

  const htmlRows = rows
    .map(
      ([label, val]) => `
        <tr>
          <td style="padding:10px 14px;border-bottom:1px solid #e5e7eb;font-size:13px;font-weight:600;color:#4b5563;width:36%;vertical-align:top;">
            ${escapeHtml(label)}
          </td>
          <td style="padding:10px 14px;border-bottom:1px solid #e5e7eb;font-size:13px;color:#111827;white-space:pre-line;">
            ${escapeHtml(val)}
          </td>
        </tr>`
    )
    .join('');

  const html = `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:640px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden;">
      <div style="background:#1e6b52;padding:24px 28px;color:#ffffff;">
        <div style="font-size:11px;letter-spacing:0.12em;text-transform:uppercase;opacity:0.85;font-weight:600;">
          Atlas Global Tours · Operations Alert
        </div>
        <h1 style="margin:6px 0 0;font-size:22px;line-height:1.3;">
          New Booking Confirmed — ${escapeHtml(data.reference)}
        </h1>
      </div>
      <div style="padding:24px 28px;">
        <p style="margin:0 0 16px;font-size:14px;color:#374151;line-height:1.5;">
          A new reservation has been completed on Atlas Global Tours and departure availability has been automatically reduced by <strong>${data.guests}</strong> ${data.guests === 1 ? 'seat' : 'seats'}.
        </p>
        <table style="width:100%;border-collapse:collapse;border:1px solid #e5e7eb;border-radius:8px;overflow:hidden;">
          <tbody>
            ${htmlRows}
          </tbody>
        </table>
        <p style="margin:18px 0 0;font-size:12px;color:#6b7280;">
          Reply directly to this email to contact the lead traveler (${escapeHtml(data.leadEmail)}).
        </p>
      </div>
    </div>
  `;

  const text = [
    `NEW BOOKING CONFIRMED — ${data.reference}`,
    '========================================',
    ...rows.map(([label, val]) => `${label}: ${val}`),
  ].join('\n');

  return { subject, html, text };
}

export function buildTravelerConfirmationEmail(
  data: BookingNotificationPayload,
  portalUrl?: string
): { subject: string; html: string; text: string } {
  const subject = `Booking Confirmed (${data.reference}) — ${data.tourTitle}`;

  const rows: Array<[string, string]> = [
    ['Booking / Voucher Code', data.reference],
    ...(data.tourCode ? [['Tour Code', data.tourCode] as [string, string]] : []),
    ['Journey', data.tourTitle],
    ['Departure Date', data.departureDate],
    ['Travellers', `${data.guests} ${data.guests === 1 ? 'guest' : 'guests'}`],
    ...(data.roomSummary ? [['Rooming / Lodging', data.roomSummary] as [string, string]] : []),
    ['Total Tour Fare', data.totalPriceFormatted],
    ...(data.paymentPlanLabel ? [['Payment Plan', data.paymentPlanLabel] as [string, string]] : []),
    ...(data.promoCode && data.promoDiscountFormatted
      ? [[`Promo Applied (${data.promoCode})`, data.promoDiscountFormatted] as [string, string]]
      : []),
    ...(data.discountFormatted ? [['Full-Pay Discount (5%)', data.discountFormatted] as [string, string]] : []),
    ...(data.amountPaidFormatted
      ? [['Paid Today', data.amountPaidFormatted] as [string, string]]
      : data.depositFormatted
      ? [['Deposit Amount', data.depositFormatted] as [string, string]]
      : []),
    ...(data.remainingBalanceFormatted
      ? [['Remaining Balance', data.remainingBalanceFormatted] as [string, string]]
      : []),
    ...(data.installmentSummary
      ? [['Scheduled Installment Links', data.installmentSummary] as [string, string]]
      : []),
    ...(data.flightSummary ? [['Flight Details', data.flightSummary] as [string, string]] : []),
  ];

  const htmlRows = rows
    .map(
      ([label, val]) => `
        <tr>
          <td style="padding:10px 14px;border-bottom:1px solid #e5e7eb;font-size:13px;font-weight:600;color:#4b5563;width:36%;vertical-align:top;">
            ${escapeHtml(label)}
          </td>
          <td style="padding:10px 14px;border-bottom:1px solid #e5e7eb;font-size:13px;color:#111827;white-space:pre-line;">
            ${escapeHtml(val)}
          </td>
        </tr>`
    )
    .join('');

  const safePortalUrl =
    portalUrl && /^https?:\/\//i.test(portalUrl) ? `${portalUrl.replace(/\/+$/, '')}/account` : null;

  const portalSectionHtml = safePortalUrl
    ? `<p style="margin:18px 0 0;font-size:13px;color:#374151;line-height:1.5;">
         Manage your voucher, installments, and arrival/departure flight details anytime in your
         <a href="${escapeHtml(safePortalUrl)}" style="color:#1e6b52;font-weight:600;">Traveller Portal</a>.
       </p>`
    : '';

  const html = `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:640px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden;">
      <div style="background:#1e6b52;padding:24px 28px;color:#ffffff;">
        <div style="font-size:11px;letter-spacing:0.12em;text-transform:uppercase;opacity:0.85;font-weight:600;">
          Atlas Global Tours · Booking Confirmation
        </div>
        <h1 style="margin:6px 0 0;font-size:22px;line-height:1.3;">
          Your Reservation Is Confirmed — ${escapeHtml(data.reference)}
        </h1>
      </div>
      <div style="padding:24px 28px;">
        <p style="margin:0 0 16px;font-size:14px;color:#374151;line-height:1.6;">
          Dear ${escapeHtml(data.leadName)}, thank you for booking with Atlas Global Tours. Below is your reservation summary and voucher reference.
        </p>
        <table style="width:100%;border-collapse:collapse;border:1px solid #e5e7eb;border-radius:8px;overflow:hidden;">
          <tbody>
            ${htmlRows}
          </tbody>
        </table>
        ${portalSectionHtml}
        <p style="margin:18px 0 0;font-size:12px;color:#6b7280;line-height:1.5;">
          Need help or want to update your flights or dietary notes? Reply directly to this email and our operations team will assist you.
        </p>
      </div>
    </div>
  `;

  const text = [
    `ATLAS GLOBAL TOURS — BOOKING CONFIRMATION (${data.reference})`,
    '========================================',
    `Dear ${data.leadName}, thank you for booking with Atlas Global Tours.`,
    '',
    ...rows.map(([label, val]) => `${label}: ${val}`),
    ...(safePortalUrl ? ['', `Traveller Portal: ${safePortalUrl}`] : []),
  ].join('\n');

  return { subject, html, text };
}

export function buildInquiryEmailContent(data: InquiryNotificationPayload): {
  subject: string;
  html: string;
  text: string;
} {
  const refTag = data.bookingReference ? ` [${data.bookingReference}]` : '';
  const destTag = data.destination ? ` — ${data.destination}` : '';
  const subject = `[${data.source}${refTag}] ${data.name}${destTag}`;

  const rows: Array<[string, string]> = [
    ['Source', data.source],
    ...(data.bookingReference ? [['Booking Ref', data.bookingReference] as [string, string]] : []),
    ['Name', data.name],
    ['Email', data.email],
    ...(data.phone ? [['Phone / WhatsApp', data.phone] as [string, string]] : []),
    ...(data.destination ? [['Destination / Tour', data.destination] as [string, string]] : []),
    ...(data.travelDate ? [['Travel Dates', data.travelDate] as [string, string]] : []),
    ...(data.guests ? [['Travellers', data.guests] as [string, string]] : []),
    ['Message', data.message],
  ];

  const htmlRows = rows
    .map(
      ([label, val]) => `
        <tr>
          <td style="padding:10px 14px;border-bottom:1px solid #e5e7eb;font-size:13px;font-weight:600;color:#4b5563;width:30%;vertical-align:top;">
            ${escapeHtml(label)}
          </td>
          <td style="padding:10px 14px;border-bottom:1px solid #e5e7eb;font-size:13px;color:#111827;white-space:pre-line;">
            ${escapeHtml(val)}
          </td>
        </tr>`
    )
    .join('');

  const html = `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:620px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden;">
      <div style="background:#1e6b52;padding:20px 24px;color:#ffffff;">
        <div style="font-size:11px;letter-spacing:0.12em;text-transform:uppercase;opacity:0.85;font-weight:600;">
          Atlas Global Tours · Traveler Inquiry
        </div>
        <h1 style="margin:6px 0 0;font-size:20px;line-height:1.3;">
          New Message from ${escapeHtml(data.name)}
        </h1>
      </div>
      <div style="padding:20px 24px;">
        <table style="width:100%;border-collapse:collapse;border:1px solid #e5e7eb;border-radius:8px;overflow:hidden;">
          <tbody>
            ${htmlRows}
          </tbody>
        </table>
        <p style="margin:16px 0 0;font-size:12px;color:#6b7280;">
          Reply directly to this email to respond to ${escapeHtml(data.email)}.
        </p>
      </div>
    </div>
  `;

  const text = [
    `NEW TRAVELER INQUIRY (${data.source})`,
    '========================================',
    ...rows.map(([label, val]) => `${label}: ${val}`),
  ].join('\n');

  return { subject, html, text };
}

export function buildNewsletterWelcomeEmail(params: {
  email: string;
  topic: string;
  voucherCode: string;
  siteUrl?: string;
}): { subject: string; html: string; text: string } {
  const safeSiteUrl =
    params.siteUrl && /^https?:\/\//i.test(params.siteUrl)
      ? params.siteUrl.replace(/\/+$/, '')
      : 'https://www.atlasglobaltours.com';

  const topicLabelMap: Record<string, string> = {
    all: 'All Small-Group Journeys',
    multiday: 'Small Group Expeditions',
    cultural: 'Cultural Heritage',
    nature: 'Active & Nature',
  };
  const interestLabel = topicLabelMap[params.topic] || 'All Small-Group Journeys';
  const subject = `Your USD 150 Atlas Global Tours Welcome Credit (${params.voucherCode})`;

  const html = `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden;">
      <div style="background:#1e6b52;padding:24px 28px;color:#ffffff;">
        <div style="font-size:11px;letter-spacing:0.12em;text-transform:uppercase;opacity:0.85;font-weight:600;">
          Atlas Explorer Circle · Welcome Credit
        </div>
        <h1 style="margin:6px 0 0;font-size:22px;line-height:1.3;">
          Welcome — Here Is Your USD 150 Expedition Credit
        </h1>
      </div>
      <div style="padding:24px 28px;color:#374151;font-size:14px;line-height:1.6;">
        <p style="margin:0 0 14px;">
          Thank you for joining the Atlas Explorer Circle (${escapeHtml(interestLabel)}). Use the code below at checkout on any multi-day small-group tour for USD 150 off your reservation:
        </p>
        <div style="margin:18px 0;padding:16px 20px;background:#f8faf9;border:1px dashed #1e6b52;border-radius:10px;text-align:center;">
          <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.1em;color:#6b7280;font-weight:700;">Promo Code</div>
          <div style="margin-top:4px;font-size:24px;font-family:monospace;font-weight:800;letter-spacing:0.14em;color:#1e6b52;">${escapeHtml(params.voucherCode)}</div>
        </div>
        <p style="margin:0 0 18px;">
          <a href="${escapeHtml(safeSiteUrl)}/tours" style="display:inline-block;background:#1e6b52;color:#ffffff;text-decoration:none;font-weight:700;padding:10px 18px;border-radius:8px;font-size:13px;">
            Explore Small-Group Departures
          </a>
        </p>
        <p style="margin:0;font-size:12px;color:#6b7280;">
          Subscribed address: ${escapeHtml(params.email)}. Reply directly to this email anytime to speak with a destination specialist.
        </p>
      </div>
    </div>
  `;

  const text = [
    'ATLAS GLOBAL TOURS — WELCOME TO THE ATLAS EXPLORER CIRCLE',
    '==========================================================',
    `Interest focus: ${interestLabel}`,
    `Your USD 150 Expedition Credit Promo Code: ${params.voucherCode}`,
    `Browse departures: ${safeSiteUrl}/tours`,
  ].join('\n');

  return { subject, html, text };
}

export function buildNewsletterAdminAlertEmail(params: {
  email: string;
  topic: string;
  source: string;
  voucherCode: string;
}): { subject: string; html: string; text: string } {
  const subject = `[Newsletter Signup] ${params.email} (${params.source})`;
  const html = `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden;">
      <div style="background:#1e6b52;padding:18px 24px;color:#ffffff;">
        <div style="font-size:11px;letter-spacing:0.12em;text-transform:uppercase;opacity:0.85;font-weight:600;">
          Atlas Explorer Circle · New Subscriber
        </div>
        <h1 style="margin:6px 0 0;font-size:18px;">${escapeHtml(params.email)}</h1>
      </div>
      <div style="padding:18px 24px;font-size:13px;color:#374151;line-height:1.6;">
        <p style="margin:0;"><strong>Email:</strong> ${escapeHtml(params.email)}</p>
        <p style="margin:6px 0 0;"><strong>Interest:</strong> ${escapeHtml(params.topic)}</p>
        <p style="margin:6px 0 0;"><strong>Source:</strong> ${escapeHtml(params.source)}</p>
        <p style="margin:6px 0 0;"><strong>Welcome Code Issued:</strong> ${escapeHtml(params.voucherCode)}</p>
      </div>
    </div>
  `;

  const text = [
    'NEW NEWSLETTER SUBSCRIBER',
    `Email: ${params.email}`,
    `Interest: ${params.topic}`,
    `Source: ${params.source}`,
    `Voucher Code: ${params.voucherCode}`,
  ].join('\n');

  return { subject, html, text };
}
