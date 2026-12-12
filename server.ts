import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import crypto from 'crypto';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import Stripe from 'stripe';
import {
  TOURS_DATA,
  filterUpcomingDepartures,
  isPastDepartureDate,
} from './src/data/toursData.ts';
import { calculateDayTourPricing } from './src/utils/dayTourPricing.ts';
import {
  calculatePaymentPlan,
  clampInstallmentTerms,
  evaluateBookingCutoff,
  resolveDayTourDepartureTime,
  resolveTourTimezoneOffsetMinutes,
  type AppliedPromoInput,
  type InstallmentItem,
  type PaymentPlanType,
} from './src/utils/paymentPlans.ts';
import {
  generateRandomPromoCode,
  normalizePromoCode,
  type PromoCode,
  type PromoDiscountType,
  type PromoScope,
  type PublicPromoSummary,
} from './src/utils/promoCodes.ts';
import {
  getPublishedJournalPosts,
  registerJournalAndSoroRoutes,
} from './server/journalStore.ts';
import { registerDatabaseRoutes } from './server/databaseRoutes.ts';
import { tryAuthenticateFirebaseRequest, type AuthRequest } from './src/middleware/auth.ts';
import { isSqlConfigured } from './src/db/index.ts';
import {
  deletePromoCodeDb,
  getAppSettingDb,
  incrementPromoRedemptionDb,
  listDeparturesDb,
  listPromoCodesDb,
  listTourOverridesDb,
  saveAppSettingDb,
  upsertPromoCodeDb,
} from './src/db/repository.ts';
import { applyDepartureOverridesToTour } from './src/utils/departurePricing.ts';
import {
  buildAdminEmailContent,
  buildInquiryEmailContent,
  buildNewsletterAdminAlertEmail,
  buildNewsletterWelcomeEmail,
  buildTravelerConfirmationEmail,
  escapeHtml,
  getEmailConfig,
  getResendDiagnostics,
  sendResendEmail,
  type BookingNotificationPayload,
} from './server/emailService.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Simple in-memory rate limiter for booking & inquiry email notifications (15 requests per 15 minutes per IP)
const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_MAX_REQUESTS = 15;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = rateBuckets.get(ip);
  if (!entry || now > entry.resetAt) {
    rateBuckets.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > RATE_MAX_REQUESTS;
}

function cleanSingleLine(value: unknown, maxLen = 200): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\r\n]+/g, ' ').trim().slice(0, maxLen);
}

function cleanMultiLine(value: unknown, maxLen = 1500): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 254;
}

// Separate rate limiter for Stripe payment endpoints (25 requests per 15 minutes per IP)
const STRIPE_RATE_MAX = 25;
const stripeRateBuckets = new Map<string, { count: number; resetAt: number }>();

function isStripeRateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = stripeRateBuckets.get(ip);
  if (!entry || now > entry.resetAt) {
    stripeRateBuckets.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > STRIPE_RATE_MAX;
}

const SUPPORTED_STRIPE_CURRENCIES = new Set(['usd', 'eur', 'gbp', 'aud', 'cad', 'nzd']);

let cachedStripeClient: { key: string; client: Stripe } | null = null;
function getStripeClient(): Stripe | null {
  const secretKey = (process.env.STRIPE_SECRET_KEY || '').trim();
  if (!secretKey) return null;
  if (cachedStripeClient && cachedStripeClient.key === secretKey) {
    return cachedStripeClient.client;
  }
  const client = new Stripe(secretKey);
  cachedStripeClient = { key: secretKey, client };
  return client;
}

function getSafeAppBaseUrl(req: Request): string {
  const envUrl = (process.env.APP_URL || '').trim();
  if (/^https?:\/\/[a-zA-Z0-9.-]+(:\d+)?/.test(envUrl)) {
    return envUrl.replace(/\/+$/, '');
  }
  const proto = (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() || req.protocol || 'https';
  const host = (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim() || req.get('host') || 'localhost:3000';
  return `${proto === 'http' || proto === 'https' ? proto : 'https'}://${host}`;
}

// Idempotency cache for finalized PaymentIntents -> created installment Payment Links
const finalizedInstallmentsCache = new Map<string, InstallmentItem[]>();
// Webhook-confirmed paid installments keyed by bookingReference -> Set of installment numbers
const webhookPaidInstallments = new Map<string, Set<number>>();
// Tracks PaymentIntents whose promo redemption has already been incremented
const countedPromoRedemptions = new Set<string>();

// ============================================================================
// Server-Side Promo Code Store & Admin Passcode Auth
// ============================================================================
const DATA_DIR = path.resolve(__dirname, '.data');
const PROMO_CODES_FILE = path.join(DATA_DIR, 'promo-codes.json');
const ADMIN_AUTH_FILE = path.join(DATA_DIR, 'admin-auth.json');
const OPS_AUTH_FILE = path.join(DATA_DIR, 'ops-auth.json');

const SESSION_SIGNING_SECRET =
  (process.env.ADMIN_SESSION_SECRET || '').trim() || crypto.randomBytes(32).toString('hex');
const ADMIN_TOKEN_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours
const ADMIN_AUTH_SETTING_KEY = 'admin_passcode_auth';
const OPS_AUTH_SETTING_KEY = 'ops_passcode_auth';

// Server-side revocation registry for signed-out / locked Cockpit tokens (jti -> exp)
const revokedAdminTokens = new Map<string, number>();

function pruneRevokedTokens(): void {
  const now = Date.now();
  for (const [jti, exp] of revokedAdminTokens.entries()) {
    if (exp <= now) revokedAdminTokens.delete(jti);
  }
}

// Rate limiter for admin/ops login & claim attempts (10 requests / 15 min per IP)
const AUTH_RATE_MAX = 10;
const authRateBuckets = new Map<string, { count: number; resetAt: number }>();

function isAuthRateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = authRateBuckets.get(ip);
  if (!entry || now > entry.resetAt) {
    authRateBuckets.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > AUTH_RATE_MAX;
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

interface StoredAdminAuth {
  saltHex: string;
  hashHex: string;
  claimedAt: string;
}

let cachedClaimedAdminAuth: StoredAdminAuth | null = null;
let cachedClaimedOpsAuth: StoredAdminAuth | null = null;

function readStoredAuthLocal(filePath: string): StoredAdminAuth | null {
  try {
    if (!fs.existsSync(filePath)) return null;
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as Partial<StoredAdminAuth>;
    if (typeof raw.saltHex === 'string' && typeof raw.hashHex === 'string') {
      return {
        saltHex: raw.saltHex,
        hashHex: raw.hashHex,
        claimedAt: typeof raw.claimedAt === 'string' ? raw.claimedAt : new Date().toISOString(),
      };
    }
  } catch {
    // ignore corrupt auth file
  }
  return null;
}

async function readClaimedAdminAuth(): Promise<StoredAdminAuth | null> {
  if (cachedClaimedAdminAuth) return cachedClaimedAdminAuth;
  const local = readStoredAuthLocal(ADMIN_AUTH_FILE);
  if (local) {
    cachedClaimedAdminAuth = local;
    return local;
  }
  if (isSqlConfigured()) {
    try {
      const fromDb = await getAppSettingDb<Partial<StoredAdminAuth>>(ADMIN_AUTH_SETTING_KEY);
      if (fromDb && typeof fromDb.saltHex === 'string' && typeof fromDb.hashHex === 'string') {
        cachedClaimedAdminAuth = {
          saltHex: fromDb.saltHex,
          hashHex: fromDb.hashHex,
          claimedAt: typeof fromDb.claimedAt === 'string' ? fromDb.claimedAt : new Date().toISOString(),
        };
        return cachedClaimedAdminAuth;
      }
    } catch {
      // fall through
    }
  }
  return null;
}

async function readClaimedOpsAuth(): Promise<StoredAdminAuth | null> {
  if (cachedClaimedOpsAuth) return cachedClaimedOpsAuth;
  const local = readStoredAuthLocal(OPS_AUTH_FILE);
  if (local) {
    cachedClaimedOpsAuth = local;
    return local;
  }
  if (isSqlConfigured()) {
    try {
      const fromDb = await getAppSettingDb<Partial<StoredAdminAuth>>(OPS_AUTH_SETTING_KEY);
      if (fromDb && typeof fromDb.saltHex === 'string' && typeof fromDb.hashHex === 'string') {
        cachedClaimedOpsAuth = {
          saltHex: fromDb.saltHex,
          hashHex: fromDb.hashHex,
          claimedAt: typeof fromDb.claimedAt === 'string' ? fromDb.claimedAt : new Date().toISOString(),
        };
        return cachedClaimedOpsAuth;
      }
    } catch {
      // fall through
    }
  }
  return null;
}

async function saveClaimedAdminAuth(passcode: string): Promise<StoredAdminAuth> {
  const saltHex = crypto.randomBytes(16).toString('hex');
  const hashHex = crypto.scryptSync(passcode, saltHex, 64).toString('hex');
  const record: StoredAdminAuth = {
    saltHex,
    hashHex,
    claimedAt: new Date().toISOString(),
  };
  cachedClaimedAdminAuth = record;
  try {
    ensureDataDir();
    fs.writeFileSync(ADMIN_AUTH_FILE, JSON.stringify(record, null, 2), { mode: 0o600 });
  } catch {
    // ignore local FS write failure if container FS is ephemeral
  }
  if (isSqlConfigured()) {
    await saveAppSettingDb(ADMIN_AUTH_SETTING_KEY, record as unknown as Record<string, unknown>);
  }
  return record;
}

async function saveClaimedOpsAuth(passcode: string): Promise<StoredAdminAuth> {
  const saltHex = crypto.randomBytes(16).toString('hex');
  const hashHex = crypto.scryptSync(passcode, saltHex, 64).toString('hex');
  const record: StoredAdminAuth = {
    saltHex,
    hashHex,
    claimedAt: new Date().toISOString(),
  };
  cachedClaimedOpsAuth = record;
  try {
    ensureDataDir();
    fs.writeFileSync(OPS_AUTH_FILE, JSON.stringify(record, null, 2), { mode: 0o600 });
  } catch {
    // ignore local FS write failure if container FS is ephemeral
  }
  if (isSqlConfigured()) {
    await saveAppSettingDb(OPS_AUTH_SETTING_KEY, record as unknown as Record<string, unknown>);
  }
  return record;
}

function timingSafeCompareStrings(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

async function verifyAdminPasscode(candidate: string): Promise<boolean> {
  const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
  if (envPasscode) {
    return timingSafeCompareStrings(candidate, envPasscode);
  }
  const claimed = await readClaimedAdminAuth();
  if (!claimed) return false;
  const derived = crypto.scryptSync(candidate, claimed.saltHex, 64);
  const stored = Buffer.from(claimed.hashHex, 'hex');
  if (derived.length !== stored.length) return false;
  return crypto.timingSafeEqual(derived, stored);
}

async function verifyOpsPasscode(candidate: string): Promise<boolean> {
  const envPasscode = (process.env.OPS_PASSCODE || '').trim();
  if (envPasscode) {
    return timingSafeCompareStrings(candidate, envPasscode);
  }
  const claimed = await readClaimedOpsAuth();
  if (!claimed) return false;
  const derived = crypto.scryptSync(candidate, claimed.saltHex, 64);
  const stored = Buffer.from(claimed.hashHex, 'hex');
  if (derived.length !== stored.length) return false;
  return crypto.timingSafeEqual(derived, stored);
}

function signStaffToken(role: 'admin' | 'operations'): { token: string; expiresAt: number } {
  const expiresAt = Date.now() + ADMIN_TOKEN_TTL_MS;
  const jti = crypto.randomBytes(12).toString('hex');
  const payload = Buffer.from(JSON.stringify({ role, exp: expiresAt, jti })).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SIGNING_SECRET).update(payload).digest('base64url');
  return { token: `${payload}.${sig}`, expiresAt };
}

function signAdminToken(): { token: string; expiresAt: number } {
  return signStaffToken('admin');
}

function parseStaffBearerToken(
  req: Request
): { role: 'admin' | 'operations'; exp: number; jti?: string } | null {
  const authHeader = req.headers.authorization;
  if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice(7).trim();
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const payload = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as {
      role?: string;
      exp?: number;
      jti?: string;
    };
    if (
      (parsed.role !== 'admin' && parsed.role !== 'operations') ||
      typeof parsed.exp !== 'number' ||
      parsed.exp <= Date.now()
    ) {
      return null;
    }
    if (parsed.jti && revokedAdminTokens.has(parsed.jti)) {
      return null;
    }
    return { role: parsed.role, exp: parsed.exp, jti: parsed.jti };
  } catch {
    return null;
  }
}

function parseAdminBearerToken(req: Request): { role: 'admin'; exp: number; jti?: string } | null {
  const parsed = parseStaffBearerToken(req);
  if (!parsed || parsed.role !== 'admin') return null;
  return { role: 'admin', exp: parsed.exp, jti: parsed.jti };
}

function verifyAdminBearerToken(req: Request): boolean {
  return Boolean(parseAdminBearerToken(req));
}

function verifyStaffBearerToken(req: Request): boolean {
  return Boolean(parseStaffBearerToken(req));
}

// Strict Master Admin middleware: Operations accounts & Ops tokens are blocked from /api/admin/*
async function requireAdminAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  if (verifyAdminBearerToken(req)) {
    next();
    return;
  }
  const dbUser = await tryAuthenticateFirebaseRequest(req as AuthRequest);
  if (dbUser && dbUser.role === 'admin') {
    next();
    return;
  }
  if (dbUser && dbUser.role === 'operations') {
    res.status(403).json({
      ok: false,
      error: 'Restricted: Operations accounts cannot access Master Admin settings.',
    });
    return;
  }
  res.status(401).json({ ok: false, error: 'Master Admin authorization required.' });
}

const DEFAULT_PROMO_CODES: PromoCode[] = [
  {
    id: 'promo-atlas10',
    code: 'ATLAS10',
    description: 'Welcome 10% savings on any Atlas Global Tours journey',
    discountType: 'percentage',
    discountValue: 10,
    currency: 'USD',
    appliesTo: 'all',
    minOrderCents: 0,
    maxUses: null,
    usedCount: 0,
    expiresAt: null,
    active: true,
    stackableWithFullPayDiscount: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'promo-earlybird150',
    code: 'EARLYBIRD150',
    description: '$150 off multi-day small-group expeditions',
    discountType: 'fixed',
    discountValue: 15000,
    currency: 'USD',
    appliesTo: 'multi_day',
    minOrderCents: 100000,
    maxUses: 100,
    usedCount: 0,
    expiresAt: null,
    active: true,
    stackableWithFullPayDiscount: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
];

function loadPromoCodes(): PromoCode[] {
  try {
    if (fs.existsSync(PROMO_CODES_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(PROMO_CODES_FILE, 'utf-8'));
      if (Array.isArray(parsed)) {
        return parsed as PromoCode[];
      }
    }
  } catch {
    // fallback to defaults
  }
  savePromoCodes(DEFAULT_PROMO_CODES);
  return [...DEFAULT_PROMO_CODES];
}

function savePromoCodes(list: PromoCode[]): void {
  ensureDataDir();
  fs.writeFileSync(PROMO_CODES_FILE, JSON.stringify(list, null, 2), 'utf-8');
  if (isSqlConfigured()) {
    void Promise.all(list.map((p) => upsertPromoCodeDb(p))).catch((err) => {
      console.warn('[DB] Promo sync skipped:', err instanceof Error ? err.message : 'Unknown error');
    });
  }
}

function toPublicPromoSummary(promo: PromoCode): PublicPromoSummary {
  return {
    code: promo.code,
    description: promo.description,
    discountType: promo.discountType,
    discountValue: promo.discountValue,
    currency: promo.currency,
    appliesTo: promo.appliesTo,
    minOrderCents: promo.minOrderCents,
    stackableWithFullPayDiscount: promo.stackableWithFullPayDiscount,
  };
}

function validatePromoForOrder(params: {
  rawCode: unknown;
  isDayTour: boolean;
  grossTotalCents: number;
}): { valid: true; promo: PromoCode } | { valid: false; error: string } {
  const code = normalizePromoCode(params.rawCode);
  if (!code) {
    return { valid: false, error: 'Please enter a promo code.' };
  }

  const allPromos = loadPromoCodes();
  const found = allPromos.find((p) => p.code.toUpperCase() === code);
  if (!found) {
    return { valid: false, error: 'Promo code not found. Please check the spelling and try again.' };
  }
  if (!found.active) {
    return { valid: false, error: 'This promo code is currently paused or inactive.' };
  }
  if (found.expiresAt && /^\d{4}-\d{2}-\d{2}$/.test(found.expiresAt)) {
    const todayIso = new Date().toISOString().slice(0, 10);
    if (todayIso > found.expiresAt) {
      return { valid: false, error: `This promo code expired on ${found.expiresAt}.` };
    }
  }
  if (typeof found.maxUses === 'number' && found.maxUses > 0 && found.usedCount >= found.maxUses) {
    return { valid: false, error: 'This promo code has reached its maximum redemption limit.' };
  }
  if (found.appliesTo === 'multi_day' && params.isDayTour) {
    return { valid: false, error: 'This promo code is valid for multi-day tours only.' };
  }
  if (found.appliesTo === 'day_tour' && !params.isDayTour) {
    return { valid: false, error: 'This promo code is valid for day tours only.' };
  }
  if (found.minOrderCents > 0 && params.grossTotalCents < found.minOrderCents) {
    const minFormatted = (found.minOrderCents / 100).toLocaleString('en-US', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    });
    return {
      valid: false,
      error: `This promo code requires a minimum booking fare of $${minFormatted}.`,
    };
  }

  return { valid: true, promo: found };
}

function incrementPromoUsageOnce(paymentIntentId: string, rawCode?: string): void {
  const code = normalizePromoCode(rawCode);
  if (!code || countedPromoRedemptions.has(paymentIntentId)) return;
  countedPromoRedemptions.add(paymentIntentId);
  const allPromos = loadPromoCodes();
  const idx = allPromos.findIndex((p) => p.code.toUpperCase() === code);
  if (idx >= 0) {
    allPromos[idx] = {
      ...allPromos[idx],
      usedCount: (allPromos[idx].usedCount || 0) + 1,
    };
    savePromoCodes(allPromos);
  }
  if (isSqlConfigured()) {
    void incrementPromoRedemptionDb(code).catch(() => {});
  }
}

interface ResolvedAuthoritativeOrder {
  tour: (typeof TOURS_DATA)[number];
  isDayTour: boolean;
  isMultiDay: boolean;
  grossTotalCents: number;
  stripeCurrency: string;
  resolvedDepartureDate: string;
}

async function resolveAuthoritativeOrder(body: Record<string, unknown>): Promise<
  | { ok: true; order: ResolvedAuthoritativeOrder }
  | { ok: false; status: number; error: string }
> {
  const tourId = cleanSingleLine(body.tourId, 80);
  const tourSlug = cleanSingleLine(body.tourSlug, 160);
  const departureId = cleanSingleLine(body.departureId, 80);
  const departureDateInput = cleanSingleLine(body.departureDate, 40);
  const guests = Number(body.guests);
  const singleRoomsInput = Number(body.singleRoomsCount ?? 0);

  if (!Number.isInteger(guests) || guests < 1 || guests > 50) {
    return { ok: false, status: 400, error: 'Invalid guest count.' };
  }

  let baseTour = TOURS_DATA.find(
    (t) => (tourId && t.id === tourId) || (tourSlug && t.slug === tourSlug)
  );

  // Hydrate with live Cloud SQL tour overrides (per-departure seasonal prices, custom tours, etc.)
  let tour = baseTour;
  let opsDeparturesForTour: Array<{
    id: string;
    tourId: string;
    startDate: string;
    endDate: string;
    capacity: number;
    bookedSeats: number;
    priceCents: number;
    depositCents: number;
    status: string;
  }> = [];

  if (isSqlConfigured()) {
    try {
      const [overrides, dbDeps] = await Promise.all([
        listTourOverridesDb(),
        listDeparturesDb(),
      ]);

      const matchedOverride = overrides.find((ov) => {
        if (ov.deleted) return false;
        if (tourId && ov.tourId === tourId) return true;
        const d = ov.dataJson as Partial<(typeof TOURS_DATA)[number]> | null;
        if (tourSlug && d && d.slug === tourSlug) return true;
        return false;
      });

      if (!tour && matchedOverride?.dataJson && typeof matchedOverride.dataJson === 'object') {
        const customTour = matchedOverride.dataJson as (typeof TOURS_DATA)[number];
        if (customTour.id && customTour.title) {
          tour = applyDepartureOverridesToTour(customTour);
        }
      } else if (tour && matchedOverride?.dataJson && typeof matchedOverride.dataJson === 'object') {
        const rawOverride = matchedOverride.dataJson as Partial<(typeof TOURS_DATA)[number]>;
        const isStaleRailOverride =
          tour.id === 'tour-turkiye-by-rail' && rawOverride?.title === 'Discover Turkiye By Rail';
        if (!isStaleRailOverride) {
          const baseDeps =
            Array.isArray(rawOverride.departuresList) && rawOverride.departuresList.length > 0
              ? rawOverride.departuresList
              : tour.departuresList;
          tour = applyDepartureOverridesToTour({ ...tour, ...rawOverride }, baseDeps);
        }
      }

      if (tour) {
        opsDeparturesForTour = dbDeps.filter((d) => d.tourId === tour!.id);
      }
    } catch (err) {
      console.warn('[Pricing] Could not load DB tour/departure overrides, falling back to base data:', err instanceof Error ? err.message : err);
    }
  }

  if (!tour) {
    return { ok: false, status: 404, error: 'Selected tour could not be found.' };
  }

  // Merge any Operations Panel departure rows for this tour
  if (opsDeparturesForTour.length > 0) {
    const byId = new Map((tour.departuresList || []).map((d) => [d.id, d]));
    opsDeparturesForTour.forEach((od) => {
      const existing =
        byId.get(od.id) ||
        Array.from(byId.values()).find((d) => d.start_date === od.startDate);
      const priceCents =
        typeof od.priceCents === 'number' && od.priceCents > 0
          ? od.priceCents
          : existing?.price_cents || tour!.price_cents;
      const mergedId = existing?.id || od.id;
      byId.set(mergedId, {
        id: mergedId,
        tour_id: tour!.id,
        start_date: od.startDate,
        end_date: od.endDate || existing?.end_date || od.startDate,
        price_cents: priceCents,
        deposit_cents:
          typeof od.depositCents === 'number' && od.depositCents > 0
            ? od.depositCents
            : Math.round(priceCents * 0.1),
        capacity: od.capacity || existing?.capacity || tour!.max_pax || 12,
        seats_booked:
          typeof od.bookedSeats === 'number'
            ? od.bookedSeats
            : existing?.seats_booked || 0,
        status: od.status || existing?.status || 'guaranteed',
        season_label: existing?.season_label,
      });
    });
    tour = {
      ...tour,
      departuresList: Array.from(byId.values()).sort((a, b) =>
        a.start_date.localeCompare(b.start_date)
      ),
    };
  }

  if (departureDateInput && isPastDepartureDate(departureDateInput)) {
    return {
      ok: false,
      status: 400,
      error: 'Cannot book a past departure date. Please select an upcoming departure date.',
    };
  }

  const anyMatchedDeparture = tour.departuresList?.find(
    (d) =>
      (departureId && d.id === departureId) ||
      (departureDateInput && d.start_date === departureDateInput)
  );
  if (anyMatchedDeparture && isPastDepartureDate(anyMatchedDeparture.start_date)) {
    return {
      ok: false,
      status: 400,
      error: 'Cannot book a past departure date. Please select an upcoming departure date.',
    };
  }

  const upcomingDepartures = filterUpcomingDepartures(tour.departuresList);
  const matchedDeparture = upcomingDepartures.find(
    (d) =>
      (departureId && d.id === departureId) ||
      (departureDateInput && d.start_date === departureDateInput)
  );
  const departure = matchedDeparture || upcomingDepartures[0];

  const isDayTour = tour.tour_type === 'day' || tour.days === 1;
  const isMultiDay = !isDayTour;
  const pricePerPersonCents = departure?.price_cents || tour.price_cents;

  let grossTotalCents: number;
  if (isDayTour) {
    const dayPricing = calculateDayTourPricing(pricePerPersonCents, guests);
    grossTotalCents = dayPricing.totalPriceCents;
  } else {
    const safeSingleRooms = Number.isInteger(singleRoomsInput)
      ? Math.max(0, Math.min(guests, singleRoomsInput))
      : 0;
    const singleSupplementPercent = tour.single_supplement_percent ?? 15;
    const supplementPerPersonCents =
      typeof tour.single_supplement_cents === 'number' && tour.single_supplement_cents > 0
        ? tour.single_supplement_cents
        : Math.round(pricePerPersonCents * (singleSupplementPercent / 100));
    grossTotalCents = pricePerPersonCents * guests + safeSingleRooms * supplementPerPersonCents;
  }

  const rawCurrency = (tour.currency || 'USD').toLowerCase();
  const stripeCurrency = SUPPORTED_STRIPE_CURRENCIES.has(rawCurrency) ? rawCurrency : 'usd';
  const resolvedDepartureDate =
    matchedDeparture?.start_date ||
    (/^\d{4}-\d{2}-\d{2}$/.test(departureDateInput) ? departureDateInput : '') ||
    departure?.start_date ||
    'Flexible';

  if (resolvedDepartureDate !== 'Flexible' && isPastDepartureDate(resolvedDepartureDate)) {
    return {
      ok: false,
      status: 400,
      error: 'Cannot book a past departure date. Please select an upcoming departure date.',
    };
  }

  return {
    ok: true,
    order: {
      tour,
      isDayTour,
      isMultiDay,
      grossTotalCents,
      stripeCurrency,
      resolvedDepartureDate,
    },
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Stripe Webhook MUST receive raw request body before express.json() parses it
  app.post('/api/stripe/webhook', express.raw({ type: 'application/json', limit: '256kb' }), (req: Request, res: Response) => {
    const stripe = getStripeClient();
    const webhookSecret = (process.env.STRIPE_WEBHOOK_SECRET || '').trim();
    if (!stripe || !webhookSecret) {
      res.status(503).json({ ok: false, error: 'Stripe webhook is not configured.' });
      return;
    }

    const sig = req.headers['stripe-signature'];
    if (typeof sig !== 'string' || !sig) {
      res.status(400).json({ ok: false, error: 'Missing Stripe signature header.' });
      return;
    }

    let event: Stripe.Event;
    try {
      event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
    } catch (err) {
      console.warn('[Stripe Webhook] Signature verification failed:', err instanceof Error ? err.message : 'Invalid signature');
      res.status(400).json({ ok: false, error: 'Invalid Stripe webhook signature.' });
      return;
    }

    switch (event.type) {
      case 'payment_intent.succeeded': {
        const pi = event.data.object as Stripe.PaymentIntent;
        console.info(`[Stripe Webhook] PaymentIntent succeeded: ${pi.id} (${pi.amount} ${pi.currency.toUpperCase()})`);
        break;
      }
      case 'payment_intent.payment_failed': {
        const pi = event.data.object as Stripe.PaymentIntent;
        console.warn(`[Stripe Webhook] PaymentIntent failed: ${pi.id}`);
        break;
      }
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session;
        const ref = cleanSingleLine(session.metadata?.booking_reference, 60);
        const termNum = Number(session.metadata?.installment_number);
        if (ref && Number.isInteger(termNum) && termNum >= 1 && termNum <= 4) {
          const set = webhookPaidInstallments.get(ref) || new Set<number>();
          set.add(termNum);
          webhookPaidInstallments.set(ref, set);
          console.info(`[Stripe Webhook] Installment #${termNum} paid for booking ${ref}`);
        }
        break;
      }
      default:
        break;
    }

    res.status(200).json({ received: true });
  });

  // Soro article publish endpoints allow up to 1MB rich HTML payloads; media uploads allow up to 4MB; all other JSON routes stay capped at 64kb
  app.use(
    ['/wp-json/soro/v1/publish', '/api/soro/v1/publish'],
    express.json({ limit: '1mb' }),
    express.urlencoded({ extended: false, limit: '1mb' })
  );

  app.use('/api/media', express.json({ limit: '4mb' }));

  app.use(express.json({ limit: '64kb' }));

  // Public Stripe client configuration (exposes only publishable key, never secret key)
  app.get('/api/stripe/config', (_req: Request, res: Response) => {
    const secretKey = (process.env.STRIPE_SECRET_KEY || '').trim();
    const publishableKey = (
      process.env.VITE_STRIPE_PUBLISHABLE_KEY ||
      process.env.STRIPE_PUBLISHABLE_KEY ||
      ''
    ).trim();

    const mode = secretKey.startsWith('sk_live_') ? 'live' : 'test';
    res.status(200).json({
      configured: Boolean(secretKey && publishableKey),
      hasSecretKey: Boolean(secretKey),
      hasPublishableKey: Boolean(publishableKey),
      publishableKey: publishableKey || null,
      mode,
    });
  });

  // ============================================================================
  // Admin Auth & Promo Code Management Endpoints
  // ============================================================================
  app.get('/api/admin/auth/status', async (req: Request, res: Response) => {
    const configuredViaEnv = Boolean((process.env.ADMIN_PASSCODE || '').trim());
    const claimed = Boolean(await readClaimedAdminAuth());
    res.status(200).json({
      ok: true,
      configuredViaEnv,
      claimed,
      needsFirstRunSetup: !configuredViaEnv && !claimed,
      authenticated: verifyAdminBearerToken(req),
    });
  });

  app.get('/api/admin/auth/session', async (req: Request, res: Response) => {
    const passcodePayload = parseAdminBearerToken(req);
    if (passcodePayload) {
      res.status(200).json({
        ok: true,
        authorized: true,
        method: 'passcode',
        role: 'admin',
        email: null,
        displayName: 'Master Administrator',
        expiresAt: passcodePayload.exp,
      });
      return;
    }

    const opsPayload = parseStaffBearerToken(req);
    if (opsPayload && opsPayload.role === 'operations') {
      res.status(403).json({
        ok: false,
        authorized: false,
        role: 'operations',
        error: 'Operations Department sessions cannot enter Master Cockpit. Sign in at /operations or use Master Admin credentials.',
      });
      return;
    }

    const dbUser = await tryAuthenticateFirebaseRequest(req as AuthRequest);
    if (dbUser && dbUser.role === 'admin') {
      res.status(200).json({
        ok: true,
        authorized: true,
        method: 'google',
        role: 'admin',
        uid: dbUser.uid,
        email: dbUser.email,
        displayName: dbUser.displayName || dbUser.email,
        expiresAt: null,
      });
      return;
    }

    if (dbUser) {
      res.status(403).json({
        ok: false,
        authorized: false,
        role: dbUser.role,
        email: dbUser.email,
        error:
          dbUser.role === 'operations'
            ? 'Operations accounts are restricted to the Operations Desk (/operations) and cannot open the Master Cockpit.'
            : 'This Google account does not have Master Cockpit administrator privileges.',
      });
      return;
    }

    res.status(401).json({
      ok: false,
      authorized: false,
      error: 'Administrator authentication required.',
    });
  });

  app.post('/api/admin/auth/claim', async (req: Request, res: Response) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isAuthRateLimited(clientIp)) {
      res.status(429).json({ ok: false, error: 'Too many attempts. Please wait a few minutes.' });
      return;
    }

    if ((process.env.ADMIN_PASSCODE || '').trim() || (await readClaimedAdminAuth())) {
      res.status(409).json({ ok: false, error: 'Admin passcode is already configured. Please sign in.' });
      return;
    }

    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (passcode.length < 8 || passcode.length > 128) {
      res.status(400).json({ ok: false, error: 'Passcode must be between 8 and 128 characters.' });
      return;
    }

    await saveClaimedAdminAuth(passcode);
    const { token, expiresAt } = signAdminToken();
    res.status(201).json({ ok: true, token, expiresAt });
  });

  app.post('/api/admin/auth/login', async (req: Request, res: Response) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isAuthRateLimited(clientIp)) {
      res.status(429).json({ ok: false, error: 'Too many login attempts. Please try again later.' });
      return;
    }

    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (!passcode || !(await verifyAdminPasscode(passcode))) {
      res.status(401).json({ ok: false, error: 'Incorrect administrator passcode.' });
      return;
    }

    const { token, expiresAt } = signAdminToken();
    res.status(200).json({ ok: true, token, expiresAt });
  });

  app.post('/api/admin/auth/logout', (req: Request, res: Response) => {
    pruneRevokedTokens();
    const parsed = parseStaffBearerToken(req);
    if (parsed?.jti) {
      revokedAdminTokens.set(parsed.jti, parsed.exp);
    }
    res.status(200).json({ ok: true });
  });

  // ============================================================================
  // Operations Department Auth Endpoints (Role-Scoped & Restricted)
  // ============================================================================
  app.get('/api/ops/auth/status', async (req: Request, res: Response) => {
    const configuredViaEnv = Boolean((process.env.OPS_PASSCODE || '').trim());
    const claimed = Boolean(await readClaimedOpsAuth());
    res.status(200).json({
      ok: true,
      configuredViaEnv,
      claimed,
      needsFirstRunSetup: !configuredViaEnv && !claimed,
      authenticated: verifyStaffBearerToken(req),
    });
  });

  app.get('/api/ops/auth/session', async (req: Request, res: Response) => {
    const staffToken = parseStaffBearerToken(req);
    if (staffToken) {
      const isAdmin = staffToken.role === 'admin';
      res.status(200).json({
        ok: true,
        authorized: true,
        method: 'passcode',
        role: staffToken.role,
        uid: null,
        email: null,
        displayName: isAdmin ? 'Master Administrator' : 'Operations Desk Officer',
        expiresAt: staffToken.exp,
        permissions: {
          canDeleteDepartures: isAdmin,
          canDeleteInquiries: isAdmin,
          canModifyPayments: isAdmin,
          canDispatchFinance: isAdmin,
          canCancelPaidBookings: isAdmin,
          canAccessMasterAdmin: isAdmin,
        },
      });
      return;
    }

    const dbUser = await tryAuthenticateFirebaseRequest(req as AuthRequest);
    if (dbUser && (dbUser.role === 'operations' || dbUser.role === 'admin')) {
      const isAdmin = dbUser.role === 'admin';
      res.status(200).json({
        ok: true,
        authorized: true,
        method: 'google',
        role: dbUser.role,
        uid: dbUser.uid,
        email: dbUser.email,
        displayName: dbUser.displayName || dbUser.email,
        expiresAt: null,
        permissions: {
          canDeleteDepartures: isAdmin,
          canDeleteInquiries: isAdmin,
          canModifyPayments: isAdmin,
          canDispatchFinance: isAdmin,
          canCancelPaidBookings: isAdmin,
          canAccessMasterAdmin: isAdmin,
        },
      });
      return;
    }

    if (dbUser) {
      res.status(403).json({
        ok: false,
        authorized: false,
        role: dbUser.role,
        email: dbUser.email,
        error: 'This Google account does not have Operations Department access.',
      });
      return;
    }

    res.status(401).json({
      ok: false,
      authorized: false,
      error: 'Operations Department sign-in required.',
    });
  });

  app.post('/api/ops/auth/claim', async (req: Request, res: Response) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isAuthRateLimited(clientIp)) {
      res.status(429).json({ ok: false, error: 'Too many attempts. Please wait a few minutes.' });
      return;
    }

    if ((process.env.OPS_PASSCODE || '').trim() || (await readClaimedOpsAuth())) {
      res.status(409).json({ ok: false, error: 'Operations passcode is already configured. Please sign in.' });
      return;
    }

    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (passcode.length < 8 || passcode.length > 128) {
      res.status(400).json({ ok: false, error: 'Passcode must be between 8 and 128 characters.' });
      return;
    }

    await saveClaimedOpsAuth(passcode);
    const { token, expiresAt } = signStaffToken('operations');
    res.status(201).json({ ok: true, token, expiresAt, role: 'operations' });
  });

  app.post('/api/ops/auth/login', async (req: Request, res: Response) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isAuthRateLimited(clientIp)) {
      res.status(429).json({ ok: false, error: 'Too many login attempts. Please try again later.' });
      return;
    }

    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (!passcode || !(await verifyOpsPasscode(passcode))) {
      res.status(401).json({ ok: false, error: 'Incorrect Operations Department passcode.' });
      return;
    }

    const { token, expiresAt } = signStaffToken('operations');
    res.status(200).json({ ok: true, token, expiresAt, role: 'operations' });
  });

  app.post('/api/ops/auth/logout', (req: Request, res: Response) => {
    pruneRevokedTokens();
    const parsed = parseStaffBearerToken(req);
    if (parsed?.jti) {
      revokedAdminTokens.set(parsed.jti, parsed.exp);
    }
    res.status(200).json({ ok: true });
  });

  // Public rate-limited promo code validation for booking checkout
  app.post('/api/promo-codes/validate', async (req: Request, res: Response) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isAuthRateLimited(clientIp)) {
      res.status(429).json({ ok: false, valid: false, error: 'Too many promo attempts. Please try again shortly.' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const resolved = await resolveAuthoritativeOrder(body);
    if (!resolved.ok) {
      res.status(resolved.status).json({ ok: false, valid: false, error: resolved.error });
      return;
    }

    const { isDayTour, isMultiDay, grossTotalCents, stripeCurrency, resolvedDepartureDate } = resolved.order;
    const validation = validatePromoForOrder({
      rawCode: body.code,
      isDayTour,
      grossTotalCents,
    });

    if (!validation.valid) {
      res.status(200).json({ ok: true, valid: false, error: validation.error });
      return;
    }

    const promo = validation.promo;
    const paymentPlan: PaymentPlanType =
      body.paymentPlan === 'full_pay' ? 'full_pay' : 'deposit_installments';
    const installmentTerms = clampInstallmentTerms(body.installmentTerms ?? 2);

    const breakdown = calculatePaymentPlan({
      grossTotalCents,
      currency: stripeCurrency.toUpperCase(),
      isMultiDay,
      paymentPlan,
      installmentTerms,
      departureDate: resolvedDepartureDate,
      promo: {
        code: promo.code,
        discountType: promo.discountType,
        discountValue: promo.discountValue,
        currency: promo.currency,
        stackableWithFullPayDiscount: promo.stackableWithFullPayDiscount,
      },
    });

    res.status(200).json({
      ok: true,
      valid: true,
      promo: toPublicPromoSummary(promo),
      breakdown,
    });
  });

  // Protected Admin Promo Code CRUD
  app.get('/api/admin/promo-codes', requireAdminAuth, async (_req: Request, res: Response) => {
    if (isSqlConfigured()) {
      try {
        const dbPromos = await listPromoCodesDb();
        if (dbPromos.length > 0) {
          res.status(200).json({ ok: true, promoCodes: dbPromos });
          return;
        }
        const seeded = loadPromoCodes();
        await Promise.all(seeded.map((p) => upsertPromoCodeDb(p)));
        res.status(200).json({ ok: true, promoCodes: seeded });
        return;
      } catch (err) {
        console.warn('[DB] Falling back to local promo codes:', err instanceof Error ? err.message : 'Unknown');
      }
    }
    const promoCodes = loadPromoCodes();
    res.status(200).json({ ok: true, promoCodes });
  });

  app.post('/api/admin/promo-codes', requireAdminAuth, (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const rawCode = normalizePromoCode(body.code);
    const code = rawCode || generateRandomPromoCode(cleanSingleLine(body.prefix, 10) || 'ATLAS');
    const description = cleanSingleLine(body.description, 160) || 'Special promotional discount';
    const discountType: PromoDiscountType = body.discountType === 'fixed' ? 'fixed' : 'percentage';
    const rawValue = Number(body.discountValue);

    if (!code || code.length < 3) {
      res.status(400).json({ ok: false, error: 'Promo code must be at least 3 alphanumeric characters.' });
      return;
    }

    if (!Number.isFinite(rawValue) || rawValue <= 0) {
      res.status(400).json({ ok: false, error: 'Discount value must be greater than zero.' });
      return;
    }

    const discountValue =
      discountType === 'percentage'
        ? Math.min(90, Math.max(1, Math.round(rawValue)))
        : Math.min(5000000, Math.max(100, Math.round(rawValue)));

    const rawCurrency = cleanSingleLine(body.currency, 8).toUpperCase();
    const currency = rawCurrency === 'EUR' ? 'EUR' : 'USD';
    const appliesTo: PromoScope =
      body.appliesTo === 'multi_day' || body.appliesTo === 'day_tour' ? body.appliesTo : 'all';

    const minOrderCents =
      typeof body.minOrderCents === 'number' && Number.isFinite(body.minOrderCents) && body.minOrderCents >= 0
        ? Math.round(body.minOrderCents)
        : 0;

    const maxUses =
      body.maxUses === null || body.maxUses === '' || body.maxUses === undefined
        ? null
        : Number.isInteger(Number(body.maxUses)) && Number(body.maxUses) > 0
        ? Number(body.maxUses)
        : null;

    const rawExpires = cleanSingleLine(body.expiresAt, 20);
    const expiresAt = /^\d{4}-\d{2}-\d{2}$/.test(rawExpires) ? rawExpires : null;

    const allPromos = loadPromoCodes();
    if (allPromos.some((p) => p.code.toUpperCase() === code)) {
      res.status(409).json({ ok: false, error: `Promo code "${code}" already exists.` });
      return;
    }

    const created: PromoCode = {
      id: `promo-${crypto.randomBytes(5).toString('hex')}`,
      code,
      description,
      discountType,
      discountValue,
      currency,
      appliesTo,
      minOrderCents,
      maxUses,
      usedCount: 0,
      expiresAt,
      active: body.active !== false,
      stackableWithFullPayDiscount: body.stackableWithFullPayDiscount !== false,
      createdAt: new Date().toISOString(),
    };

    const next = [created, ...allPromos];
    savePromoCodes(next);
    res.status(201).json({ ok: true, promoCode: created, promoCodes: next });
  });

  app.patch('/api/admin/promo-codes/:id', requireAdminAuth, (req: Request, res: Response) => {
    const id = cleanSingleLine(req.params.id, 60);
    const allPromos = loadPromoCodes();
    const idx = allPromos.findIndex((p) => p.id === id);
    if (idx < 0) {
      res.status(404).json({ ok: false, error: 'Promo code not found.' });
      return;
    }

    const current = allPromos[idx];
    const body = (req.body ?? {}) as Record<string, unknown>;
    const updated: PromoCode = { ...current };

    if (typeof body.code === 'string') {
      const nextCode = normalizePromoCode(body.code);
      if (nextCode.length < 3) {
        res.status(400).json({ ok: false, error: 'Promo code must be at least 3 characters.' });
        return;
      }
      if (allPromos.some((p, i) => i !== idx && p.code.toUpperCase() === nextCode)) {
        res.status(409).json({ ok: false, error: `Promo code "${nextCode}" already exists.` });
        return;
      }
      updated.code = nextCode;
    }
    if (typeof body.description === 'string') {
      updated.description = cleanSingleLine(body.description, 160) || current.description;
    }
    if (body.discountType === 'percentage' || body.discountType === 'fixed') {
      updated.discountType = body.discountType;
    }
    if (typeof body.discountValue === 'number' && Number.isFinite(body.discountValue) && body.discountValue > 0) {
      updated.discountValue =
        updated.discountType === 'percentage'
          ? Math.min(90, Math.max(1, Math.round(body.discountValue)))
          : Math.min(5000000, Math.max(100, Math.round(body.discountValue)));
    }
    if (typeof body.currency === 'string') {
      updated.currency = body.currency.toUpperCase() === 'EUR' ? 'EUR' : 'USD';
    }
    if (body.appliesTo === 'all' || body.appliesTo === 'multi_day' || body.appliesTo === 'day_tour') {
      updated.appliesTo = body.appliesTo;
    }
    if (typeof body.minOrderCents === 'number' && Number.isFinite(body.minOrderCents) && body.minOrderCents >= 0) {
      updated.minOrderCents = Math.round(body.minOrderCents);
    }
    if (body.maxUses === null || body.maxUses === '') {
      updated.maxUses = null;
    } else if (typeof body.maxUses === 'number' && Number.isInteger(body.maxUses) && body.maxUses > 0) {
      updated.maxUses = body.maxUses;
    }
    if (body.expiresAt === null || body.expiresAt === '') {
      updated.expiresAt = null;
    } else if (typeof body.expiresAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.expiresAt.trim())) {
      updated.expiresAt = body.expiresAt.trim();
    }
    if (typeof body.active === 'boolean') {
      updated.active = body.active;
    }
    if (typeof body.stackableWithFullPayDiscount === 'boolean') {
      updated.stackableWithFullPayDiscount = body.stackableWithFullPayDiscount;
    }

    allPromos[idx] = updated;
    savePromoCodes(allPromos);
    res.status(200).json({ ok: true, promoCode: updated, promoCodes: allPromos });
  });

  app.delete('/api/admin/promo-codes/:id', requireAdminAuth, async (req: Request, res: Response) => {
    const id = cleanSingleLine(req.params.id, 60);
    const allPromos = loadPromoCodes();
    const next = allPromos.filter((p) => p.id !== id);
    if (next.length === allPromos.length) {
      res.status(404).json({ ok: false, error: 'Promo code not found.' });
      return;
    }
    savePromoCodes(next);
    if (isSqlConfigured()) {
      await deletePromoCodeDb(id).catch(() => {});
    }
    res.status(200).json({ ok: true, promoCodes: next });
  });

  // Authoritative server-side PaymentIntent creation (calculates price from TOURS_DATA + promo + date rules)
  app.post('/api/stripe/create-payment-intent', async (req: Request, res: Response) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isStripeRateLimited(clientIp)) {
      res.status(429).json({ ok: false, error: 'Too many payment requests. Please wait a moment and try again.' });
      return;
    }

    const stripe = getStripeClient();
    if (!stripe) {
      res.status(503).json({
        ok: false,
        error: 'Stripe is not configured on the server yet. Please add STRIPE_SECRET_KEY in Settings -> Secrets.',
      });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const guests = Number(body.guests);
    const paymentPlan: PaymentPlanType =
      body.paymentPlan === 'full_pay' ? 'full_pay' : 'deposit_installments';
    const installmentTerms = clampInstallmentTerms(body.installmentTerms ?? 2);
    const leadName = cleanSingleLine(body.leadName, 120);
    const leadEmail = cleanSingleLine(body.leadEmail, 254);
    const leadPhone = cleanSingleLine(body.leadPhone, 60);
    const roomSummary = cleanSingleLine(body.roomSummary, 240);
    const rawPromoCode = normalizePromoCode(body.promoCode);

    if (!leadName || !isValidEmail(leadEmail)) {
      res.status(400).json({ ok: false, error: 'Valid lead traveler name and email are required.' });
      return;
    }

    const resolved = await resolveAuthoritativeOrder(body);
    if (!resolved.ok) {
      res.status(resolved.status).json({ ok: false, error: resolved.error });
      return;
    }

    const { tour, isDayTour, isMultiDay, grossTotalCents, stripeCurrency, resolvedDepartureDate } = resolved.order;

    // Enforce instant booking cutoff on server (48h before departure date & time for Day Tours, 7 days for Multi-Day Tours)
    const matchedDepForCutoff = tour.departuresList?.find(
      (d) => d.start_date === resolvedDepartureDate
    );
    const bookingCutoff = evaluateBookingCutoff(resolvedDepartureDate, new Date(), {
      isDayTour,
      departureTime: isDayTour
        ? resolveDayTourDepartureTime(tour, matchedDepForCutoff)
        : null,
      timezoneOffsetMinutes: resolveTourTimezoneOffsetMinutes(tour),
    });
    if (!bookingCutoff.instantBookingAllowed) {
      res.status(400).json({
        ok: false,
        inquiryOnly: bookingCutoff.inquiryOnly,
        cutoffDate: bookingCutoff.cutoffDate,
        error: bookingCutoff.reason,
      });
      return;
    }

    let appliedPromo: AppliedPromoInput | null = null;
    if (rawPromoCode) {
      const promoCheck = validatePromoForOrder({
        rawCode: rawPromoCode,
        isDayTour,
        grossTotalCents,
      });
      if (!promoCheck.valid) {
        res.status(400).json({ ok: false, error: promoCheck.error });
        return;
      }
      appliedPromo = {
        code: promoCheck.promo.code,
        discountType: promoCheck.promo.discountType,
        discountValue: promoCheck.promo.discountValue,
        currency: promoCheck.promo.currency,
        stackableWithFullPayDiscount: promoCheck.promo.stackableWithFullPayDiscount,
      };
    }

    const breakdown = calculatePaymentPlan({
      grossTotalCents,
      currency: stripeCurrency.toUpperCase(),
      isMultiDay,
      paymentPlan,
      installmentTerms,
      departureDate: resolvedDepartureDate,
      promo: appliedPromo,
    });

    if (breakdown.chargeNowCents < 50) {
      res.status(400).json({ ok: false, error: 'Calculated payment amount is below Stripe minimum.' });
      return;
    }

    try {
      const promoTag = breakdown.promoCode ? ` [Promo: ${breakdown.promoCode}]` : '';
      const description =
        breakdown.paymentPlan === 'full_pay'
          ? `${tour.title} — Full Payment${breakdown.fullPayDiscountPercent > 0 ? ' (5% Multi-Day Discount)' : ''}${promoTag} (${guests} pax, ${resolvedDepartureDate})`
          : `${tour.title} — 10% Deposit + ${breakdown.installmentTerms} Installment${breakdown.installmentTerms > 1 ? 's' : ''}${promoTag} (${guests} pax, ${resolvedDepartureDate})`;

      const paymentIntent = await stripe.paymentIntents.create({
        amount: breakdown.chargeNowCents,
        currency: stripeCurrency,
        automatic_payment_methods: { enabled: true },
        receipt_email: leadEmail,
        description,
        metadata: {
          tour_id: tour.id,
          tour_slug: tour.slug,
          tour_title: tour.title.slice(0, 200),
          departure_date: resolvedDepartureDate,
          guests: String(guests),
          is_multi_day: isMultiDay ? 'true' : 'false',
          payment_plan: breakdown.paymentPlan,
          installment_terms: String(breakdown.installmentTerms),
          gross_total_cents: String(breakdown.grossTotalCents),
          promo_code: breakdown.promoCode || '',
          promo_discount_cents: String(breakdown.promoDiscountCents),
          promo_discount_type: appliedPromo?.discountType || '',
          promo_discount_value: appliedPromo ? String(appliedPromo.discountValue) : '0',
          promo_currency: appliedPromo?.currency || '',
          promo_stackable: appliedPromo?.stackableWithFullPayDiscount ? 'true' : 'false',
          full_pay_discount_cents: String(breakdown.fullPayDiscountCents),
          net_total_cents: String(breakdown.netTotalCents),
          charge_now_cents: String(breakdown.chargeNowCents),
          remaining_balance_cents: String(breakdown.remainingBalanceCents),
          currency: breakdown.currency,
          lead_name: leadName,
          lead_email: leadEmail,
          lead_phone: leadPhone,
          room_summary: roomSummary.slice(0, 200),
        },
      });

      res.status(200).json({
        ok: true,
        clientSecret: paymentIntent.client_secret,
        paymentIntentId: paymentIntent.id,
        breakdown,
      });
    } catch (err) {
      console.error('[Stripe] Failed to create PaymentIntent:', err instanceof Error ? err.message : 'Unknown error');
      res.status(502).json({
        ok: false,
        error: 'Unable to initialize Stripe payment session. Please verify your Stripe Test Secret key.',
      });
    }
  });

  // Verify completed PaymentIntent and generate Stripe Payment Links for any scheduled installments
  app.post('/api/stripe/finalize-payment', async (req: Request, res: Response) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isStripeRateLimited(clientIp)) {
      res.status(429).json({ ok: false, error: 'Too many requests. Please try again shortly.' });
      return;
    }

    const stripe = getStripeClient();
    if (!stripe) {
      res.status(503).json({ ok: false, error: 'Stripe is not configured on the server.' });
      return;
    }

    const body = req.body ?? {};
    const paymentIntentId = cleanSingleLine(body.paymentIntentId, 120);
    const bookingReference = cleanSingleLine(body.bookingReference, 60);

    if (!/^pi_[A-Za-z0-9_]+$/.test(paymentIntentId)) {
      res.status(400).json({ ok: false, error: 'Invalid PaymentIntent identifier.' });
      return;
    }

    try {
      const pi = await stripe.paymentIntents.retrieve(paymentIntentId);
      if (pi.status !== 'succeeded' && pi.status !== 'processing') {
        res.status(402).json({
          ok: false,
          verified: false,
          status: pi.status,
          error: `Payment has not completed (current status: ${pi.status}).`,
        });
        return;
      }

      const meta = pi.metadata || {};
      const paymentPlan: PaymentPlanType =
        meta.payment_plan === 'full_pay' ? 'full_pay' : 'deposit_installments';
      const installmentTerms = clampInstallmentTerms(meta.installment_terms ?? 2);
      const grossTotalCents = Number(meta.gross_total_cents) || pi.amount;
      const isMultiDay = meta.is_multi_day === 'true';
      const currency = (meta.currency || pi.currency || 'USD').toUpperCase();
      const departureDate = meta.departure_date || 'Flexible';
      const tourTitle = meta.tour_title || 'Atlas Global Tours Reservation';
      const leadEmail = meta.lead_email || pi.receipt_email || '';

      const reconstructedPromo: AppliedPromoInput | null =
        meta.promo_code && Number(meta.promo_discount_value) > 0
          ? {
              code: meta.promo_code,
              discountType: meta.promo_discount_type === 'fixed' ? 'fixed' : 'percentage',
              discountValue: Number(meta.promo_discount_value),
              currency: meta.promo_currency || currency,
              stackableWithFullPayDiscount: meta.promo_stackable === 'true',
            }
          : null;

      // Increment promo code usage counter once per verified PaymentIntent
      if (meta.promo_code) {
        incrementPromoUsageOnce(paymentIntentId, meta.promo_code);
      }

      // Record booking reference in Stripe metadata for easy reconciliation
      if (bookingReference && meta.booking_reference !== bookingReference) {
        try {
          await stripe.paymentIntents.update(paymentIntentId, {
            metadata: { ...meta, booking_reference: bookingReference },
          });
        } catch {
          // Non-blocking if metadata update fails
        }
      }

      const breakdown = calculatePaymentPlan({
        grossTotalCents,
        currency,
        isMultiDay,
        paymentPlan,
        installmentTerms,
        departureDate,
        promo: reconstructedPromo,
      });

      let installments: InstallmentItem[] = [];

      if (breakdown.paymentPlan === 'deposit_installments' && breakdown.installmentSchedule.length > 0) {
        const cached = finalizedInstallmentsCache.get(paymentIntentId);
        if (cached) {
          installments = cached;
        } else {
          const appBaseUrl = getSafeAppBaseUrl(req);
          const createdItems: InstallmentItem[] = [];

          for (const item of breakdown.installmentSchedule) {
            let paymentLinkUrl: string | undefined;
            let stripePaymentLinkId: string | undefined;

            try {
              const price = await stripe.prices.create({
                currency: currency.toLowerCase(),
                unit_amount: item.amountCents,
                product_data: {
                  name: `${tourTitle.slice(0, 110)} — Installment ${item.installmentNumber}/${item.totalInstallments}`,
                  metadata: {
                    booking_reference: bookingReference || paymentIntentId,
                    installment_number: String(item.installmentNumber),
                    due_date: item.dueDate,
                  },
                },
              });

              const paymentLink = await stripe.paymentLinks.create({
                line_items: [{ price: price.id, quantity: 1 }],
                metadata: {
                  booking_reference: bookingReference || paymentIntentId,
                  parent_payment_intent_id: paymentIntentId,
                  installment_number: String(item.installmentNumber),
                  total_installments: String(item.totalInstallments),
                  due_date: item.dueDate,
                  lead_email: leadEmail,
                  tour_title: tourTitle.slice(0, 160),
                },
                after_completion: {
                  type: 'redirect',
                  redirect: {
                    url: `${appBaseUrl}/account?installment_paid=${encodeURIComponent(
                      bookingReference || paymentIntentId
                    )}&term=${item.installmentNumber}&session_id={CHECKOUT_SESSION_ID}`,
                  },
                },
              });

              if (typeof paymentLink.url === 'string' && paymentLink.url.startsWith('https://')) {
                paymentLinkUrl = paymentLink.url;
                stripePaymentLinkId = paymentLink.id;
              }
            } catch (linkErr) {
              console.warn(
                `[Stripe] Could not create Payment Link for installment ${item.installmentNumber}:`,
                linkErr instanceof Error ? linkErr.message : 'Unknown error'
              );
            }

            createdItems.push({
              ...item,
              paymentLinkUrl,
              stripePaymentLinkId,
            });
          }

          finalizedInstallmentsCache.set(paymentIntentId, createdItems);
          installments = createdItems;
        }
      }

      res.status(200).json({
        ok: true,
        verified: true,
        status: pi.status,
        paymentIntentId: pi.id,
        amountPaidCents: pi.amount_received || pi.amount,
        currency,
        paymentPlan: breakdown.paymentPlan,
        installmentTerms: breakdown.installmentTerms,
        grossTotalCents: breakdown.grossTotalCents,
        promoCode: breakdown.promoCode,
        promoDiscountCents: breakdown.promoDiscountCents,
        fullPayDiscountCents: breakdown.fullPayDiscountCents,
        netTotalCents: breakdown.netTotalCents,
        remainingBalanceCents: breakdown.remainingBalanceCents,
        installments,
      });
    } catch (err) {
      console.error('[Stripe] Payment verification failed:', err instanceof Error ? err.message : 'Unknown error');
      res.status(502).json({ ok: false, error: 'Failed to verify Stripe payment status.' });
    }
  });

  // Server-verified installment Checkout Session check (prevents URL query spoofing)
  app.post('/api/stripe/verify-installment-session', async (req: Request, res: Response) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isStripeRateLimited(clientIp)) {
      res.status(429).json({ ok: false, verified: false, error: 'Too many requests.' });
      return;
    }

    const stripe = getStripeClient();
    if (!stripe) {
      res.status(503).json({ ok: false, verified: false, error: 'Stripe is not configured.' });
      return;
    }

    const body = req.body ?? {};
    const sessionId = cleanSingleLine(body.sessionId, 160);
    const expectedRef = cleanSingleLine(body.bookingReference, 60);
    const expectedTerm = Number(body.installmentNumber);

    if (!/^cs_[A-Za-z0-9_]+$/.test(sessionId) || !expectedRef || !Number.isInteger(expectedTerm)) {
      res.status(400).json({ ok: false, verified: false, error: 'Invalid session verification parameters.' });
      return;
    }

    try {
      const session = await stripe.checkout.sessions.retrieve(sessionId);
      const isPaid = session.payment_status === 'paid';
      const metaRef = cleanSingleLine(session.metadata?.booking_reference, 60);
      const metaTerm = Number(session.metadata?.installment_number);

      if (!isPaid || metaRef !== expectedRef || metaTerm !== expectedTerm) {
        res.status(402).json({
          ok: false,
          verified: false,
          error: 'Installment payment could not be verified with Stripe.',
        });
        return;
      }

      const paidSet = webhookPaidInstallments.get(expectedRef) || new Set<number>();
      paidSet.add(expectedTerm);
      webhookPaidInstallments.set(expectedRef, paidSet);

      res.status(200).json({
        ok: true,
        verified: true,
        bookingReference: expectedRef,
        installmentNumber: expectedTerm,
      });
    } catch (err) {
      console.error('[Stripe] Installment session verify failed:', err instanceof Error ? err.message : 'Unknown error');
      res.status(502).json({ ok: false, verified: false, error: 'Unable to verify installment session.' });
    }
  });

  // Lookup webhook-confirmed paid installments for a booking reference
  app.get('/api/stripe/installment-status/:reference', (req: Request, res: Response) => {
    const reference = cleanSingleLine(req.params.reference, 60);
    if (!reference) {
      res.status(400).json({ ok: false, paidInstallments: [] });
      return;
    }
    const paidSet = webhookPaidInstallments.get(reference);
    res.status(200).json({
      ok: true,
      paidInstallments: paidSet ? Array.from(paidSet).sort((a, b) => a - b) : [],
    });
  });

  // Admin booking notification endpoint (sends via Resend when RESEND_API_KEY is configured)
  app.post('/api/bookings/notify', async (req: Request, res: Response) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(clientIp)) {
      res.status(429).json({ ok: false, error: 'Too many booking notification requests. Please try again shortly.' });
      return;
    }

    const body = req.body ?? {};
    const reference = cleanSingleLine(body.reference, 60);
    const tourCode = cleanSingleLine(body.tourCode, 20) || undefined;
    const tourTitle = cleanSingleLine(body.tourTitle, 180);
    const tourSlug = cleanSingleLine(body.tourSlug, 160);
    const departureDate = cleanSingleLine(body.departureDate, 60);
    const leadName = cleanSingleLine(body.leadName, 120);
    const leadEmail = cleanSingleLine(body.leadEmail, 254);
    const leadPhone = cleanSingleLine(body.leadPhone, 60);
    const guests = Number(body.guests);

    if (!reference || !tourTitle || !departureDate || !leadName || !isValidEmail(leadEmail)) {
      res.status(400).json({ ok: false, error: 'Missing or invalid booking notification fields.' });
      return;
    }

    if (!Number.isInteger(guests) || guests < 1 || guests > 50) {
      res.status(400).json({ ok: false, error: 'Invalid passenger count.' });
      return;
    }

    const payload: BookingNotificationPayload = {
      reference,
      tourCode,
      tourTitle,
      tourSlug,
      departureDate,
      guests,
      remainingSeats: typeof body.remainingSeats === 'number' && Number.isFinite(body.remainingSeats)
        ? Math.max(0, Math.floor(body.remainingSeats))
        : undefined,
      capacity: typeof body.capacity === 'number' && Number.isFinite(body.capacity)
        ? Math.max(1, Math.floor(body.capacity))
        : undefined,
      totalPriceFormatted: cleanSingleLine(body.totalPriceFormatted, 60) || 'Confirmed',
      depositFormatted: cleanSingleLine(body.depositFormatted, 60) || undefined,
      amountPaidFormatted: cleanSingleLine(body.amountPaidFormatted, 60) || undefined,
      remainingBalanceFormatted: cleanSingleLine(body.remainingBalanceFormatted, 60) || undefined,
      discountFormatted: cleanSingleLine(body.discountFormatted, 60) || undefined,
      promoCode: normalizePromoCode(body.promoCode) || undefined,
      promoDiscountFormatted: cleanSingleLine(body.promoDiscountFormatted, 60) || undefined,
      paymentPlanLabel: cleanSingleLine(body.paymentPlanLabel, 120) || undefined,
      stripePaymentIntentId: cleanSingleLine(body.stripePaymentIntentId, 120) || undefined,
      installmentSummary: cleanMultiLine(body.installmentSummary, 1500) || undefined,
      currency: cleanSingleLine(body.currency, 10) || 'USD',
      leadName,
      leadEmail,
      leadPhone,
      leadNationality: cleanSingleLine(body.leadNationality, 80) || undefined,
      paymentMethod: cleanSingleLine(body.paymentMethod, 60) || undefined,
      roomSummary: cleanSingleLine(body.roomSummary, 240) || undefined,
      specialRequests: cleanMultiLine(body.specialRequests, 1200) || undefined,
      travellerManifestSummary: cleanMultiLine(body.travellerManifestSummary, 4000) || undefined,
      flightSummary: cleanMultiLine(body.flightSummary, 800) || undefined,
      isAdvisorBooking: Boolean(body.isAdvisorBooking),
      advisorName: cleanSingleLine(body.advisorName, 120) || undefined,
      agencyName: cleanSingleLine(body.agencyName, 140) || undefined,
      commissionRatePercent: typeof body.commissionRatePercent === 'number' && Number.isFinite(body.commissionRatePercent)
        ? Math.min(100, Math.max(0, body.commissionRatePercent))
        : undefined,
    };

    const config = getEmailConfig();
    if (!config.configured) {
      console.info(
        `[Booking Notify] RESEND_API_KEY not configured; queued notification for ${reference} -> ${config.adminRecipient}`
      );
      res.status(200).json({
        ok: true,
        delivered: false,
        travelerDelivered: false,
        configured: false,
        recipient: config.adminRecipient,
        hint: 'Add RESEND_API_KEY in Settings -> Secrets to enable transactional emails.',
      });
      return;
    }

    const adminEmail = buildAdminEmailContent(payload);
    const travelerEmail = buildTravelerConfirmationEmail(payload, getSafeAppBaseUrl(req));

    const [adminDelivery, travelerDelivery] = await Promise.all([
      sendResendEmail({
        to: config.adminRecipient,
        replyTo: payload.leadEmail,
        subject: adminEmail.subject,
        html: adminEmail.html,
        text: adminEmail.text,
      }),
      sendResendEmail({
        to: payload.leadEmail,
        replyTo: config.adminRecipient,
        subject: travelerEmail.subject,
        html: travelerEmail.html,
        text: travelerEmail.text,
      }),
    ]);

    const anyDelivered = adminDelivery.delivered || travelerDelivery.delivered;
    res.status(anyDelivered ? 200 : 502).json({
      ok: anyDelivered,
      delivered: adminDelivery.delivered,
      travelerDelivered: travelerDelivery.delivered,
      configured: true,
      recipient: config.adminRecipient,
      from: adminDelivery.from,
      messageId: adminDelivery.messageId,
      travelerMessageId: travelerDelivery.messageId,
      primaryFrom: adminDelivery.primaryFrom,
      primaryError: adminDelivery.primaryError,
      providerStatus: adminDelivery.providerStatus,
      error: adminDelivery.error || travelerDelivery.error,
      hint: adminDelivery.hint || travelerDelivery.hint,
      adminDelivery,
      travelerDelivery,
    });
  });

  // Public inquiry / contact / guide-message notification endpoint (strictly emails server-configured admin inbox)
  app.post('/api/inquiries/notify', async (req: Request, res: Response) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(clientIp)) {
      res.status(429).json({ ok: false, error: 'Too many inquiry requests. Please try again shortly.' });
      return;
    }

    const body = req.body ?? {};
    const source = cleanSingleLine(body.source, 80) || 'Website Inquiry';
    const name = cleanSingleLine(body.name, 120);
    const email = cleanSingleLine(body.email, 254);
    const phone = cleanSingleLine(body.phone, 60) || undefined;
    const destination = cleanSingleLine(body.destination, 160) || undefined;
    const travelDate = cleanSingleLine(body.travelDate, 80) || undefined;
    const guests = cleanSingleLine(body.guests, 40) || undefined;
    const bookingReference = cleanSingleLine(body.bookingReference, 60) || undefined;
    const message = cleanMultiLine(body.message, 2500);

    if (!name || !isValidEmail(email) || !message) {
      res.status(400).json({ ok: false, error: 'Name, valid email address, and message are required.' });
      return;
    }

    const config = getEmailConfig();
    if (!config.configured) {
      console.info(`[Inquiry Notify] RESEND_API_KEY not configured; inquiry from ${email} saved locally only.`);
      res.status(200).json({
        ok: true,
        delivered: false,
        configured: false,
        recipient: config.adminRecipient,
      });
      return;
    }

    const content = buildInquiryEmailContent({
      source,
      name,
      email,
      phone,
      destination,
      travelDate,
      guests,
      bookingReference,
      message,
    });

    const result = await sendResendEmail({
      to: config.adminRecipient,
      replyTo: email,
      subject: content.subject,
      html: content.html,
      text: content.text,
    });

    res.status(result.delivered ? 200 : 502).json(result);
  });

  // Public newsletter signup endpoint (sends welcome voucher + admin alert via Resend)
  app.post('/api/newsletter/subscribe', async (req: Request, res: Response) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(clientIp)) {
      res.status(429).json({ ok: false, error: 'Too many subscription requests. Please try again shortly.' });
      return;
    }

    const email = cleanSingleLine(req.body?.email, 254).toLowerCase();
    const topic = cleanSingleLine(req.body?.topic, 40) || 'all';
    const source = cleanSingleLine(req.body?.source, 80) || 'website';
    const voucherCode = 'ATLAS150';

    if (!isValidEmail(email)) {
      res.status(400).json({ ok: false, error: 'Please enter a valid email address.' });
      return;
    }

    const config = getEmailConfig();
    if (!config.configured) {
      res.status(200).json({
        ok: true,
        configured: false,
        subscriberDelivered: false,
        adminDelivered: false,
        voucherCode,
      });
      return;
    }

    const welcomeContent = buildNewsletterWelcomeEmail({
      email,
      topic,
      voucherCode,
      siteUrl: getSafeAppBaseUrl(req),
    });
    const adminContent = buildNewsletterAdminAlertEmail({
      email,
      topic,
      source,
      voucherCode,
    });

    const [subscriberResult, adminResult] = await Promise.all([
      sendResendEmail({
        to: email,
        replyTo: config.adminRecipient,
        subject: welcomeContent.subject,
        html: welcomeContent.html,
        text: welcomeContent.text,
      }),
      sendResendEmail({
        to: config.adminRecipient,
        replyTo: email,
        subject: adminContent.subject,
        html: adminContent.html,
        text: adminContent.text,
      }),
    ]);

    res.status(200).json({
      ok: true,
      configured: true,
      voucherCode,
      subscriberDelivered: subscriberResult.delivered,
      adminDelivered: adminResult.delivered,
      from: subscriberResult.from,
      messageId: subscriberResult.messageId,
      adminMessageId: adminResult.messageId,
      error: subscriberResult.error || adminResult.error,
      hint: subscriberResult.hint || adminResult.hint,
    });
  });

  // Protected Admin Resend Diagnostics & Live Test Email Endpoints
  app.get('/api/admin/email/status', requireAdminAuth, async (_req: Request, res: Response) => {
    const diagnostics = await getResendDiagnostics();
    res.status(200).json({ ok: true, ...diagnostics });
  });

  app.post('/api/admin/email/test', requireAdminAuth, async (req: Request, res: Response) => {
    const config = getEmailConfig();
    const rawRecipient = cleanSingleLine(req.body?.recipient, 254);
    const targetRecipient = rawRecipient || config.adminRecipient;

    if (!isValidEmail(targetRecipient)) {
      res.status(400).json({ ok: false, delivered: false, error: 'Please enter a valid recipient email address.' });
      return;
    }

    const timestamp = new Date().toISOString();
    const html = `
      <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:560px;margin:0 auto;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden;">
        <div style="background:#1e6b52;padding:20px 24px;color:#ffffff;">
          <div style="font-size:11px;letter-spacing:0.12em;text-transform:uppercase;opacity:0.85;font-weight:600;">
            Atlas Global Tours · Email Delivery Test
          </div>
          <h1 style="margin:6px 0 0;font-size:20px;">Resend Test Email Delivered</h1>
        </div>
        <div style="padding:20px 24px;font-size:14px;color:#374151;line-height:1.6;">
          <p style="margin:0 0 12px;">Your Resend transactional email integration is working.</p>
          <p style="margin:0;font-size:12px;color:#6b7280;">
            Recipient: ${escapeHtml(targetRecipient)}<br/>
            Configured Sender: ${escapeHtml(config.emailFrom)}<br/>
            Sent At (UTC): ${escapeHtml(timestamp)}
          </p>
        </div>
      </div>
    `;

    const text = [
      'ATLAS GLOBAL TOURS — RESEND TEST EMAIL',
      `Recipient: ${targetRecipient}`,
      `Configured Sender: ${config.emailFrom}`,
      `Sent At (UTC): ${timestamp}`,
    ].join('\n');

    const result = await sendResendEmail({
      to: targetRecipient,
      subject: '[Atlas Global Tours] Resend Transactional Email Test',
      html,
      text,
    });

    res.status(result.delivered ? 200 : 502).json(result);
  });

  registerDatabaseRoutes(app, verifyAdminBearerToken, verifyStaffBearerToken);
  registerJournalAndSoroRoutes(app, requireAdminAuth, getSafeAppBaseUrl);

  const escapeXml = (str: string): string =>
    String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');

  const toAbsoluteMediaUrl = (baseUrl: string, raw: string | null | undefined): string | null => {
    if (!raw || typeof raw !== 'string') return null;
    const trimmed = raw.trim();
    if (!trimmed) return null;
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    if (trimmed.startsWith('/')) return `${baseUrl}${trimmed}`;
    return null;
  };

  app.get('/robots.txt', (req: Request, res: Response) => {
    const baseUrl = getSafeAppBaseUrl(req);
    const lines = [
      'User-agent: *',
      'Allow: /',
      '',
      '# Exclude private portals, authentication & backend APIs',
      'Disallow: /api/',
      'Disallow: /admin',
      'Disallow: /operations',
      'Disallow: /account',
      'Disallow: /login',
      'Disallow: /auth',
      '',
      `Sitemap: ${baseUrl}/sitemap.xml`,
      '',
    ];
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.status(200).send(lines.join('\n'));
  });

  app.get('/sitemap.xml', async (req: Request, res: Response) => {
    const baseUrl = getSafeAppBaseUrl(req);
    const todayIso = new Date().toISOString().split('T')[0];

    const staticRoutes: Array<{ path: string; changefreq: string; priority: string }> = [
      { path: '/', changefreq: 'daily', priority: '1.0' },
      { path: '/tours', changefreq: 'daily', priority: '0.9' },
      { path: '/day-tours', changefreq: 'weekly', priority: '0.85' },
      { path: '/compare', changefreq: 'weekly', priority: '0.8' },
      { path: '/blog', changefreq: 'weekly', priority: '0.85' },
      { path: '/about', changefreq: 'monthly', priority: '0.75' },
      { path: '/contact', changefreq: 'monthly', priority: '0.75' },
      { path: '/advisor', changefreq: 'monthly', priority: '0.65' },
      { path: '/sustainable-tourism', changefreq: 'monthly', priority: '0.75' },
      { path: '/responsible-travel', changefreq: 'monthly', priority: '0.75' },
      { path: '/atlas-cares', changefreq: 'monthly', priority: '0.75' },
      { path: '/modern-slavery-act', changefreq: 'yearly', priority: '0.6' },
      { path: '/terms', changefreq: 'monthly', priority: '0.5' },
      { path: '/privacy', changefreq: 'monthly', priority: '0.5' },
      { path: '/policies', changefreq: 'monthly', priority: '0.5' },
      { path: '/sitemap', changefreq: 'weekly', priority: '0.6' },
    ];

    // Hydrate tours with live Cloud SQL overrides (excluding deleted tours, adding custom ones)
    let liveTours = [...TOURS_DATA];
    if (isSqlConfigured()) {
      try {
        const overrides = await listTourOverridesDb();
        const deletedIds = new Set(overrides.filter((o) => o.deleted).map((o) => o.tourId));
        const byId = new Map(liveTours.filter((t) => !deletedIds.has(t.id)).map((t) => [t.id, t]));
        for (const ov of overrides) {
          if (ov.deleted || !ov.dataJson || typeof ov.dataJson !== 'object') continue;
          const data = ov.dataJson as Partial<(typeof TOURS_DATA)[number]>;
          const existing = byId.get(ov.tourId);
          if (existing) {
            byId.set(ov.tourId, { ...existing, ...data });
          } else if (data.slug && data.title) {
            byId.set(ov.tourId, { ...(data as (typeof TOURS_DATA)[number]), id: ov.tourId });
          }
        }
        liveTours = Array.from(byId.values());
      } catch (err) {
        console.warn('[Sitemap] Tour DB hydration skipped:', err instanceof Error ? err.message : err);
      }
    }

    const publishedPosts = await getPublishedJournalPosts();

    const urlEntries: string[] = [];

    for (const route of staticRoutes) {
      urlEntries.push(
        `  <url>\n` +
          `    <loc>${escapeXml(`${baseUrl}${route.path}`)}</loc>\n` +
          `    <lastmod>${todayIso}</lastmod>\n` +
          `    <changefreq>${route.changefreq}</changefreq>\n` +
          `    <priority>${route.priority}</priority>\n` +
          `  </url>`
      );
    }

    for (const tour of liveTours) {
      if (!tour.slug) continue;
      const priority = tour.days > 1 ? '0.85' : '0.8';
      const imageUrl = toAbsoluteMediaUrl(baseUrl, tour.hero_image || tour.gallery?.[0]);
      const imageBlock = imageUrl
        ? `\n    <image:image>\n      <image:loc>${escapeXml(imageUrl)}</image:loc>\n      <image:title>${escapeXml(tour.title || tour.slug)}</image:title>\n    </image:image>`
        : '';
      urlEntries.push(
        `  <url>\n` +
          `    <loc>${escapeXml(`${baseUrl}/tours/${tour.slug}`)}</loc>\n` +
          `    <lastmod>${todayIso}</lastmod>\n` +
          `    <changefreq>weekly</changefreq>\n` +
          `    <priority>${priority}</priority>${imageBlock}\n` +
          `  </url>`
      );
    }

    for (const post of publishedPosts) {
      if (!post.slug) continue;
      const rawDate = post.updated_at || post.published_at;
      const parsedDate = rawDate ? new Date(rawDate) : null;
      const lastmod =
        parsedDate && !Number.isNaN(parsedDate.getTime())
          ? parsedDate.toISOString().split('T')[0]
          : todayIso;
      const imageUrl = toAbsoluteMediaUrl(baseUrl, post.cover_image);
      const imageBlock = imageUrl
        ? `\n    <image:image>\n      <image:loc>${escapeXml(imageUrl)}</image:loc>\n      <image:title>${escapeXml(post.title || post.slug)}</image:title>\n    </image:image>`
        : '';
      urlEntries.push(
        `  <url>\n` +
          `    <loc>${escapeXml(`${baseUrl}/blog/${post.slug}`)}</loc>\n` +
          `    <lastmod>${lastmod}</lastmod>\n` +
          `    <changefreq>monthly</changefreq>\n` +
          `    <priority>0.75</priority>${imageBlock}\n` +
          `  </url>`
      );
    }

    const xml =
      `<?xml version="1.0" encoding="UTF-8"?>\n` +
      `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"\n` +
      `        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n` +
      `${urlEntries.join('\n')}\n` +
      `</urlset>\n`;

    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.status(200).send(xml);
  });

  if (!IS_PROD) {
    const viteReady = import('vite').then(({ createServer: createViteServer }) =>
      createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      })
    );
    app.use((req, res, next) => {
      viteReady
        .then((vite) => vite.middlewares(req, res, next))
        .catch(next);
    });
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Atlas Global Tours server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
