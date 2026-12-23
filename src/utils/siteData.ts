/**
 * What the team changed in the admin panel on top of the published site: tours,
 * homepage texts and reviews. Kept by server/static/site.php.
 */
import type { Tour } from '../data/toursData';
import type { Review, ReviewHostReply } from '../data/reviewsData';
import type { PublicPromoSummary } from './promoCodes';
import type { PaymentEntry } from './paymentEntry';
import { apiFetchJson } from './apiClient';

export interface TourChange {
  tourId: string;
  deleted?: boolean;
  dataJson?: Partial<Tour> | null;
}

/** A visitor's review, or what the team did with a review that comes with the site. */
export type ReviewChange =
  | (Review & { builtIn?: false })
  | { id: string; builtIn: true; hidden?: boolean; hostReply?: ReviewHostReply | null | false };

export interface SiteData {
  siteContent?: Record<string, unknown> | null;
  tourOverrides?: TourChange[];
  reviews?: ReviewChange[];
  closedDates?: Array<{ slug: string; date: string; status: 'sold_out' | 'cancelled' }>;
}

export interface AdminPromo extends PublicPromoSummary {
  maxUses: number | null;
  expiresAt: string | null;
  active: boolean;
}

interface AdminReviewRecord {
  id: string;
  builtIn?: boolean;
  status: 'pending' | 'published' | 'hidden';
  hostReply?: ReviewHostReply | false;
}

export interface AdminSiteData {
  tours: Array<{ id: string; slug: string; custom?: boolean; deleted?: boolean; data: Partial<Tour>; by?: string; updatedAt?: string }>;
  content: Record<string, unknown> | null;
  reviews: Array<AdminReviewRecord & Partial<Review>>;
  promos: AdminPromo[];
}

let loading: Promise<SiteData | null> | null = null;

/** The public changes, read once per page load. */
export function loadSiteData(): Promise<SiteData | null> {
  loading ??= fetch('/api/db/bootstrap')
    .then((r) => (r.ok ? (r.json() as Promise<SiteData & { ok?: boolean }>) : null))
    .then((data) => (data?.ok ? data : null))
    .catch(() => null);
  return loading;
}

export type SaveResult = { ok: boolean; error?: string };

/** Saves one change. It counts as saved only when the server says so. */
export async function saveSite(
  body: {
    kind: 'tour' | 'content' | 'promo' | 'review';
    id: string;
    data?: object;
    slug?: string;
    pay?: { off: true } | Partial<PaymentEntry> | Record<string, unknown>;
    deleted?: boolean;
    create?: boolean;
    builtIn?: boolean;
    remove?: boolean;
  }
): Promise<SaveResult> {
  try {
    const res = await apiFetchJson<{ ok?: boolean; error?: string }>('/api/db/site', { method: 'POST', body });
    if (res.ok && res.data.ok) return { ok: true };
    return { ok: false, error: res.data.error || 'This could not be saved. Please try again.' };
  } catch {
    return { ok: false, error: 'This could not be saved. Please check your connection and try again.' };
  }
}

/** Everything an admin may see, drafts and waiting reviews included. */
export async function loadAdminSite(): Promise<AdminSiteData | null> {
  try {
    const res = await apiFetchJson<AdminSiteData & { ok?: boolean }>('/api/db/site', { method: 'POST', body: { kind: 'list' } });
    return res.ok && res.data.ok ? res.data : null;
  } catch {
    return null;
  }
}

export async function sendReview(review: object): Promise<SaveResult> {
  try {
    const res = await apiFetchJson<{ ok?: boolean; error?: string }>('/api/db/review', { method: 'POST', body: review });
    if (res.ok && res.data.ok) return { ok: true };
    return { ok: false, error: res.data.error || 'Your review could not be sent. Please try again.' };
  } catch {
    return { ok: false, error: 'Your review could not be sent. Please check your connection and try again.' };
  }
}
