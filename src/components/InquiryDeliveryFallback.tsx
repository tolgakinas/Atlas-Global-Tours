import React from 'react';
import { AlertTriangle, Mail, MessageCircle } from 'lucide-react';
import { CONTACT_EMAIL } from '../seo/siteConfig';

export const WHATSAPP_NUMBER = '15055816707';

/** wa.me link with the request already typed, so nothing the traveller wrote is lost. */
export function whatsappLink(text: string): string {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text.slice(0, 1500))}`;
}

export function mailtoLink(subject: string, body: string): string {
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.slice(0, 1800))}`;
}

interface Props {
  /** The request as plain text, pre-filled into WhatsApp and the email draft. */
  summary: string;
  subject?: string;
  compact?: boolean;
}

/**
 * Shown when an inquiry could not be delivered, instead of a false "sent".
 * Offers the same request through WhatsApp or the visitor's own email app.
 */
export function InquiryDeliveryFallback({ summary, subject = 'Trip request', compact = false }: Props) {
  return (
    <div
      role="alert"
      className={`rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-950 dark:text-amber-100 ${
        compact ? 'p-3 text-xs' : 'p-4 text-sm'
      }`}
    >
      <div className="flex items-start gap-2">
        <AlertTriangle className="size-4 shrink-0 mt-0.5 text-amber-600" />
        <div className="space-y-2">
          <p className="font-semibold">We couldn't send your request automatically.</p>
          <p>Your details are below in a ready-made message. Send it in one tap:</p>
          <div className="flex flex-wrap gap-2">
            <a
              href={whatsappLink(summary)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md bg-[#25D366] px-3 py-1.5 font-semibold text-white hover:opacity-90"
            >
              <MessageCircle className="size-4" /> Send on WhatsApp
            </a>
            <a
              href={mailtoLink(subject, summary)}
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-3 py-1.5 font-semibold text-foreground hover:bg-muted"
            >
              <Mail className="size-4" /> Send by email
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Plain-text summary of an inquiry for the fallback links. */
export function inquirySummary(fields: Record<string, string | undefined>): string {
  return Object.entries(fields)
    .filter(([, v]) => v && v.trim())
    .map(([k, v]) => `${k}: ${v!.trim()}`)
    .join('\n');
}
