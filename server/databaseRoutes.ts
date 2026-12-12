import crypto from 'crypto';
import type { Express, NextFunction, Request, Response } from 'express';
import {
  optionalAuth,
  requireAdminRole,
  requireAuth,
  requireStaffRole,
  type AuthRequest,
} from '../src/middleware/auth.ts';
import {
  evaluateBookingCutoff,
  resolveDayTourDepartureTime,
  resolveTourTimezoneOffsetMinutes,
} from '../src/utils/paymentPlans.ts';
import {
  getUserByEmailWithPassword,
  listAllUsers,
  registerPendingUser,
  reviewUserApprovalByUid,
  setUserRoleByUid,
  updateUserProfile,
  verifyUserPassword,
  type DbApprovalStatus,
  type DbUserRole,
  type RegistrationProfile,
} from '../src/db/users.ts';
import {
  revokeUserSessionToken,
  signUserSessionToken,
} from '../src/lib/userTokens.ts';
import {
  adjustReviewHelpfulDb,
  clearCmsOverridesDb,
  createBookingDb,
  createInquiryDb,
  createMediaAssetDb,
  createReviewDb,
  deleteDepartureDb,
  deleteInquiryDb,
  deleteMediaAssetDb,
  deleteReviewDb,
  getBookingByReferenceDb,
  getMediaAssetByIdDb,
  getSiteContentDb,
  listAdvisorsDb,
  listAllBookingsDb,
  listBookingsForUserDb,
  listDeparturesDb,
  listGuidesDb,
  listInquiriesDb,
  listMediaAssetsDb,
  listReviewsDb,
  listTourOverridesDb,
  lookupBookingDb,
  saveSiteContentDb,
  updateBookingByRefDb,
  updateInquiryDb,
  upsertAdvisorDb,
  upsertDepartureDb,
  upsertGuideDb,
  upsertTourOverrideDb,
  setReviewHostReplyDb,
} from '../src/db/repository.ts';
import { TOURS_DATA, isPastDepartureDate } from '../src/data/toursData.ts';

const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
]);
const MAX_MEDIA_BYTES = 2 * 1024 * 1024; // 2 MB compressed image upload ceiling

// Rate limiter for public booking lookups (30 requests / 15 min per IP)
const LOOKUP_WINDOW_MS = 15 * 60 * 1000;
const LOOKUP_MAX = 30;
const lookupRateBuckets = new Map<string, { count: number; resetAt: number }>();

function isLookupRateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = lookupRateBuckets.get(ip);
  if (!entry || now > entry.resetAt) {
    lookupRateBuckets.set(ip, { count: 1, resetAt: now + LOOKUP_WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > LOOKUP_MAX;
}

// Rate limiter for account registration and password sign-in (20 attempts / 15 min per IP)
const AUTH_RATE_WINDOW_MS = 15 * 60 * 1000;
const AUTH_RATE_MAX = 20;
const authRateBuckets = new Map<string, { count: number; resetAt: number }>();

function isAuthActionRateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = authRateBuckets.get(ip);
  if (!entry || now > entry.resetAt) {
    authRateBuckets.set(ip, { count: 1, resetAt: now + AUTH_RATE_WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > AUTH_RATE_MAX;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function sanitizeRegistrationProfile(
  raw: unknown,
  role: 'traveller' | 'operations' | 'advisor'
): RegistrationProfile {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  if (role === 'operations') {
    return {
      department: cleanStr(obj.department, 80) || undefined,
      jobTitle: cleanStr(obj.jobTitle, 80) || undefined,
      baseCity: cleanStr(obj.baseCity, 80) || undefined,
      employeeCode: cleanStr(obj.employeeCode, 40) || undefined,
      experienceNotes: cleanStr(obj.experienceNotes, 500) || undefined,
    };
  }
  if (role === 'advisor') {
    const rawUrl = cleanStr(obj.website, 200);
    const safeWebsite = rawUrl && isSafeHttpsUrl(rawUrl) ? rawUrl : undefined;
    return {
      agencyName: cleanStr(obj.agencyName, 120) || undefined,
      iataClia: cleanStr(obj.iataClia, 60) || undefined,
      website: safeWebsite,
      yearsExperience: cleanStr(obj.yearsExperience, 40) || undefined,
      specialization: cleanStr(obj.specialization, 180) || undefined,
    };
  }
  return {
    emergencyContactName: cleanStr(obj.emergencyContactName, 120) || undefined,
    emergencyContactPhone: cleanStr(obj.emergencyContactPhone, 40) || undefined,
    passportCountry: cleanStr(obj.passportCountry, 80) || undefined,
    travelInterests: cleanStr(obj.travelInterests, 240) || undefined,
    dietaryNotes: cleanStr(obj.dietaryNotes, 200) || undefined,
  };
}

function cleanStr(value: unknown, maxLen = 250): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function isSafeHttpsUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function registerDatabaseRoutes(
  app: Express,
  isAdminTokenValid: (req: Request) => boolean,
  isStaffTokenValid: (req: Request) => boolean = isAdminTokenValid
): void {
  // Allow verified Firebase Staff (admin/operations) OR valid Ops/Admin passcode session
  const requireStaffOrAdminSession = async (
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    if (isStaffTokenValid(req)) {
      next();
      return;
    }
    await requireStaffRole(req, res, next);
  };

  // Strict Master Admin middleware: ONLY Firebase admin OR Master Admin passcode
  const requireAdminOrPasscode = async (
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    if (isAdminTokenValid(req)) {
      next();
      return;
    }
    await requireAdminRole(req, res, next);
  };

  // ============================================================================
  // PUBLIC REGISTRATION, PASSWORD SIGN-IN, LOGOUT & PROFILE MANAGEMENT
  // ============================================================================
  app.post('/api/auth/register', async (req: Request, res: Response) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    if (isAuthActionRateLimited(ip)) {
      res.status(429).json({
        ok: false,
        error: 'Too many registration attempts. Please wait a few minutes and try again.',
      });
      return;
    }

    try {
      const fullName = cleanStr(req.body?.fullName || req.body?.displayName, 120);
      const email = cleanStr(req.body?.email, 160).toLowerCase();
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const phone = cleanStr(req.body?.phone, 40);
      const country = cleanStr(req.body?.country, 80);
      const requestedRoleRaw = cleanStr(req.body?.requestedRole, 24);

      if (fullName.length < 2) {
        res.status(400).json({ ok: false, error: 'Full name is required.' });
        return;
      }
      if (!email || !EMAIL_PATTERN.test(email)) {
        res.status(400).json({ ok: false, error: 'Please enter a valid email address.' });
        return;
      }
      if (password.length < 8 || password.length > 128) {
        res.status(400).json({
          ok: false,
          error: 'Password must be between 8 and 128 characters.',
        });
        return;
      }
      if (phone.length < 6) {
        res.status(400).json({ ok: false, error: 'A valid phone number is required.' });
        return;
      }
      if (
        requestedRoleRaw !== 'traveller' &&
        requestedRoleRaw !== 'operations' &&
        requestedRoleRaw !== 'advisor'
      ) {
        res.status(400).json({
          ok: false,
          error: 'Please choose a valid portal role (Traveler, Operations, or Travel Advisor).',
        });
        return;
      }

      const registrationProfile = sanitizeRegistrationProfile(
        req.body?.registrationProfile,
        requestedRoleRaw
      );

      if (requestedRoleRaw === 'advisor' && !registrationProfile.agencyName) {
        res.status(400).json({
          ok: false,
          error: 'Agency or Company Name is required for Travel Advisor applications.',
        });
        return;
      }
      if (requestedRoleRaw === 'operations' && !registrationProfile.department) {
        res.status(400).json({
          ok: false,
          error: 'Operations Department / Desk is required for Operations applications.',
        });
        return;
      }

      const result = await registerPendingUser({
        email,
        password,
        displayName: fullName,
        phone,
        country,
        requestedRole: requestedRoleRaw,
        registrationProfile,
      });

      if (!result.ok) {
        res.status(409).json({ ok: false, error: result.error });
        return;
      }

      res.status(201).json({
        ok: true,
        pendingApproval: result.user.approvalStatus === 'pending',
        user: result.user,
        message:
          result.user.approvalStatus === 'pending'
            ? 'Registration submitted! Your account is now pending Master Admin approval.'
            : 'Account created and active.',
      });
    } catch (error) {
      res.status(500).json({
        ok: false,
        error: error instanceof Error ? error.message : 'Unable to complete registration.',
      });
    }
  });

  app.post('/api/auth/login', async (req: Request, res: Response) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    if (isAuthActionRateLimited(ip)) {
      res.status(429).json({
        ok: false,
        error: 'Too many sign-in attempts. Please try again in a few minutes.',
      });
      return;
    }

    try {
      const email = cleanStr(req.body?.email, 160).toLowerCase();
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const portal = cleanStr(req.body?.portal, 24);

      if (!email || !password) {
        res.status(400).json({ ok: false, error: 'Email and password are required.' });
        return;
      }

      const found = await getUserByEmailWithPassword(email);
      if (!found || !verifyUserPassword(password, found.passwordHash)) {
        res.status(401).json({ ok: false, error: 'Incorrect email or password.' });
        return;
      }

      const { user } = found;
      if (user.approvalStatus === 'pending') {
        res.status(403).json({
          ok: false,
          approvalStatus: 'pending',
          error:
            'Your account registration is pending Master Admin approval. You will be able to sign in once an administrator approves your request.',
        });
        return;
      }
      if (user.approvalStatus === 'rejected') {
        res.status(403).json({
          ok: false,
          approvalStatus: 'rejected',
          error: user.rejectionReason
            ? `Your registration request was declined: ${user.rejectionReason}`
            : 'Your registration request was declined by an administrator.',
        });
        return;
      }

      if (portal === 'operations' && user.role !== 'operations' && user.role !== 'admin') {
        res.status(403).json({
          ok: false,
          error: 'This account does not have Operations Department access.',
        });
        return;
      }
      if (portal === 'advisor' && user.role !== 'advisor' && user.role !== 'admin') {
        res.status(403).json({
          ok: false,
          error: 'This account does not have Travel Advisor portal access.',
        });
        return;
      }
      if (portal === 'admin' && user.role !== 'admin') {
        res.status(403).json({
          ok: false,
          error: 'Master Cockpit access is restricted strictly to Admin accounts.',
        });
        return;
      }

      const { token, expiresAt } = signUserSessionToken(user.uid);

      let advisor = null;
      if (user.role === 'advisor' || user.role === 'admin') {
        const allAdvisors = await listAdvisorsDb();
        advisor =
          allAdvisors.find((a) => a.email.toLowerCase() === user.email.toLowerCase()) || null;
        if (!advisor && user.role === 'advisor') {
          const createdAdv = await upsertAdvisorDb({
            id: `adv-${user.uid.slice(0, 12)}`,
            userUid: user.uid,
            name: user.displayName || user.email.split('@')[0],
            email: user.email,
            agencyName: user.registrationProfile?.agencyName || 'Approved Travel Partner',
            iataClia: user.registrationProfile?.iataClia || 'PENDING-IATA',
            phone: user.phone || '',
            country: user.country || 'International',
            defaultCommissionRate: 20,
            joinedDate: new Date().toISOString().slice(0, 10),
          });
          advisor = {
            id: createdAdv.id,
            name: createdAdv.name,
            email: createdAdv.email,
            agencyName: createdAdv.agencyName,
            iataClia: createdAdv.iataClia ?? undefined,
            phone: createdAdv.phone ?? undefined,
            country: createdAdv.country ?? undefined,
            defaultCommissionRate: createdAdv.defaultCommissionRate,
            joinedDate: createdAdv.joinedDate,
          };
        }
      }

      res.status(200).json({
        ok: true,
        token,
        expiresAt,
        user,
        advisor,
      });
    } catch (error) {
      res.status(500).json({
        ok: false,
        error: error instanceof Error ? error.message : 'Unable to sign in.',
      });
    }
  });

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    const authHeader = req.headers.authorization || '';
    if (authHeader.startsWith('Bearer ')) {
      revokeUserSessionToken(authHeader.slice(7).trim());
    }
    res.status(200).json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      res.status(200).json({ ok: true, user: req.dbUser });
    } catch (error) {
      res.status(500).json({
        ok: false,
        error: error instanceof Error ? error.message : 'Unable to load account.',
      });
    }
  });

  app.patch('/api/auth/me', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const updated = await updateUserProfile(req.dbUser!.uid, {
        displayName: cleanStr(req.body?.displayName, 120) || undefined,
        phone: typeof req.body?.phone === 'string' ? cleanStr(req.body.phone, 40) : undefined,
        country: typeof req.body?.country === 'string' ? cleanStr(req.body.country, 80) : undefined,
      });
      res.status(200).json({ ok: true, user: updated });
    } catch (error) {
      res.status(500).json({
        ok: false,
        error: error instanceof Error ? error.message : 'Unable to update profile.',
      });
    }
  });

  app.get('/api/db/users', requireAdminOrPasscode, async (_req: AuthRequest, res: Response) => {
    try {
      const users = await listAllUsers();
      res.status(200).json({ ok: true, users });
    } catch (error) {
      res.status(500).json({
        ok: false,
        error: error instanceof Error ? error.message : 'Unable to load users.',
      });
    }
  });

  app.patch('/api/db/users/:uid/role', requireAdminOrPasscode, async (req: AuthRequest, res: Response) => {
    try {
      const targetUid = cleanStr(req.params.uid, 128);
      const role = cleanStr(req.body?.role, 24) as DbUserRole;
      if (!targetUid || !['traveller', 'advisor', 'operations', 'admin'].includes(role)) {
        res.status(400).json({ ok: false, error: 'Valid user ID and role are required.' });
        return;
      }

      if (req.dbUser && req.dbUser.uid === targetUid && role !== 'admin') {
        res.status(400).json({
          ok: false,
          error: 'You cannot remove your own Admin privileges while signed in.',
        });
        return;
      }

      if (role !== 'admin') {
        const allUsers = await listAllUsers();
        const target = allUsers.find((u) => u.uid === targetUid);
        const remainingAdmins = allUsers.filter(
          (u) => u.role === 'admin' && u.approvalStatus === 'approved' && u.uid !== targetUid
        );
        if (target?.role === 'admin' && remainingAdmins.length === 0) {
          res.status(400).json({
            ok: false,
            error: 'At least one approved Admin account must remain active.',
          });
          return;
        }
      }

      const updated = await setUserRoleByUid(targetUid, role);
      if (!updated) {
        res.status(404).json({ ok: false, error: 'User not found.' });
        return;
      }

      if (role === 'advisor' && updated.approvalStatus === 'approved') {
        await upsertAdvisorDb({
          id: `adv-${updated.uid.slice(0, 12)}`,
          userUid: updated.uid,
          name: updated.displayName || updated.email.split('@')[0],
          email: updated.email,
          agencyName: updated.registrationProfile?.agencyName || 'Approved Travel Partner',
          iataClia: updated.registrationProfile?.iataClia || 'PENDING-IATA',
          phone: updated.phone || '',
          country: updated.country || 'International',
          defaultCommissionRate: 20,
          joinedDate: new Date().toISOString().slice(0, 10),
        });
      }

      res.status(200).json({ ok: true, user: updated });
    } catch (error) {
      res.status(500).json({
        ok: false,
        error: error instanceof Error ? error.message : 'Unable to update user role.',
      });
    }
  });

  app.patch('/api/db/users/:uid/approval', requireAdminOrPasscode, async (req: AuthRequest, res: Response) => {
    try {
      const targetUid = cleanStr(req.params.uid, 128);
      const approvalStatus = cleanStr(req.body?.approvalStatus, 24) as DbApprovalStatus;
      const assignedRoleRaw = cleanStr(req.body?.role, 24);
      const rejectionReason = cleanStr(req.body?.rejectionReason, 300);

      if (!targetUid || !['approved', 'rejected', 'pending'].includes(approvalStatus)) {
        res.status(400).json({
          ok: false,
          error: 'Valid user ID and approval status (approved, rejected, pending) are required.',
        });
        return;
      }

      const assignedRole = ['traveller', 'advisor', 'operations', 'admin'].includes(assignedRoleRaw)
        ? (assignedRoleRaw as DbUserRole)
        : undefined;

      if (req.dbUser && req.dbUser.uid === targetUid && approvalStatus !== 'approved') {
        res.status(400).json({
          ok: false,
          error: 'You cannot suspend or reject your own Admin account.',
        });
        return;
      }

      if (approvalStatus !== 'approved') {
        const allUsers = await listAllUsers();
        const target = allUsers.find((u) => u.uid === targetUid);
        const remainingAdmins = allUsers.filter(
          (u) => u.role === 'admin' && u.approvalStatus === 'approved' && u.uid !== targetUid
        );
        if (target?.role === 'admin' && remainingAdmins.length === 0) {
          res.status(400).json({
            ok: false,
            error: 'At least one approved Admin account must remain active.',
          });
          return;
        }
      }

      const updated = await reviewUserApprovalByUid({
        uid: targetUid,
        approvalStatus,
        assignedRole,
        reviewedByUid: req.dbUser?.uid || 'master-passcode-admin',
        rejectionReason: approvalStatus === 'rejected' ? rejectionReason : null,
      });

      if (!updated) {
        res.status(404).json({ ok: false, error: 'Account not found.' });
        return;
      }

      // Automatically provision Advisor Portal record when approving an Advisor
      if (approvalStatus === 'approved' && updated.role === 'advisor') {
        await upsertAdvisorDb({
          id: `adv-${updated.uid.slice(0, 12)}`,
          userUid: updated.uid,
          name: updated.displayName || updated.email.split('@')[0],
          email: updated.email,
          agencyName: updated.registrationProfile?.agencyName || 'Approved Travel Partner',
          iataClia: updated.registrationProfile?.iataClia || 'PENDING-IATA',
          phone: updated.phone || '',
          country: updated.country || 'International',
          defaultCommissionRate: 20,
          joinedDate: new Date().toISOString().slice(0, 10),
        });
      }

      res.status(200).json({ ok: true, user: updated });
    } catch (error) {
      res.status(500).json({
        ok: false,
        error: error instanceof Error ? error.message : 'Unable to review account approval.',
      });
    }
  });

  // ============================================================================
  // PUBLIC + AUTH-SCOPED BOOTSTRAP
  // ============================================================================
  app.get('/api/db/bootstrap', optionalAuth, async (req: AuthRequest, res: Response) => {
    try {
      const isStaff =
        req.dbUser?.role === 'admin' ||
        req.dbUser?.role === 'operations' ||
        isStaffTokenValid(req);

      const [siteContentDoc, overrides, departuresList, reviewsList] = await Promise.all([
        getSiteContentDb('main'),
        listTourOverridesDb(),
        listDeparturesDb(),
        listReviewsDb(),
      ]);

      let bookingsList: Awaited<ReturnType<typeof listAllBookingsDb>> = [];
      let inquiriesList: Awaited<ReturnType<typeof listInquiriesDb>> = [];
      let guidesList: Awaited<ReturnType<typeof listGuidesDb>> = [];
      let advisorsList: Awaited<ReturnType<typeof listAdvisorsDb>> = [];

      if (isStaff) {
        [bookingsList, inquiriesList, guidesList, advisorsList] = await Promise.all([
          listAllBookingsDb(),
          listInquiriesDb(),
          listGuidesDb(),
          listAdvisorsDb(),
        ]);
      } else if (req.dbUser) {
        bookingsList = await listBookingsForUserDb(req.dbUser.uid, req.dbUser.email);
        const allAdvisors = await listAdvisorsDb();
        advisorsList = allAdvisors.filter(
          (a) => a.email.toLowerCase() === req.dbUser!.email.toLowerCase()
        );
      }

      res.status(200).json({
        ok: true,
        user: req.dbUser || null,
        siteContent: siteContentDoc,
        tourOverrides: overrides,
        departures: departuresList,
        reviews: reviewsList,
        bookings: bookingsList,
        inquiries: inquiriesList,
        guides: guidesList,
        advisors: advisorsList,
      });
    } catch (error) {
      res.status(500).json({
        ok: false,
        error: error instanceof Error ? error.message : 'Unable to load workspace data.',
      });
    }
  });

  // ============================================================================
  // BOOKINGS
  // ============================================================================
  app.post('/api/db/bookings', optionalAuth, async (req: AuthRequest, res: Response) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const reference = cleanStr(body.reference, 60).toUpperCase();
      const tourId = cleanStr(body.tourId, 120);
      const tourSlug = cleanStr(body.tourSlug, 160);
      const tourTitle = cleanStr(body.tourTitle, 220);
      const departureDate = cleanStr(body.departureDate, 32);
      const leadName = cleanStr(body.leadName, 140);
      const leadEmail = cleanStr(body.leadEmail, 254).toLowerCase();
      const guests = Math.min(20, Math.max(1, Math.round(Number(body.guests) || 1)));
      const totalPriceCents = Math.max(0, Math.round(Number(body.totalPriceCents) || 0));

      if (!reference || !tourId || !tourSlug || !tourTitle || !departureDate || !leadName || !leadEmail) {
        res.status(400).json({ ok: false, error: 'Missing required booking fields.' });
        return;
      }
      if (isPastDepartureDate(departureDate)) {
        res.status(400).json({ ok: false, error: 'Bookings cannot be created for past departure dates.' });
        return;
      }

      const isStaffOverride =
        req.dbUser?.role === 'admin' || req.dbUser?.role === 'operations';
      if (!isStaffOverride) {
        const matchedTour = TOURS_DATA.find(
          (t) => t.id === tourId || t.slug === tourSlug
        );
        const requestedTourType = cleanStr(body.tourType, 24).toLowerCase();
        const isDayTour =
          requestedTourType === 'day' ||
          matchedTour?.tour_type === 'day' ||
          matchedTour?.days === 1;
        const matchedDep = matchedTour?.departuresList?.find(
          (d) => d.start_date === departureDate
        );
        const cutoff = evaluateBookingCutoff(departureDate, new Date(), {
          isDayTour,
          departureTime: isDayTour
            ? cleanStr(body.departureTime, 16) ||
              resolveDayTourDepartureTime(matchedTour, matchedDep)
            : null,
          timezoneOffsetMinutes: resolveTourTimezoneOffsetMinutes(matchedTour),
        });
        if (!cutoff.instantBookingAllowed) {
          res.status(400).json({
            ok: false,
            inquiryOnly: cutoff.inquiryOnly,
            cutoffDate: cutoff.cutoffDate,
            error: cutoff.reason,
          });
          return;
        }
      }

      const id = cleanStr(body.id, 100) || `bk-${crypto.randomBytes(6).toString('hex')}`;
      const created = await createBookingDb({
        id,
        userUid: req.dbUser?.uid || null,
        reference,
        tourCode: cleanStr(body.tourCode, 32) || undefined,
        tourType: cleanStr(body.tourType, 24) || undefined,
        tourId,
        tourSlug,
        tourTitle,
        tourImage: cleanStr(body.tourImage, 500),
        departureDate,
        guests,
        totalPriceCents,
        currency: cleanStr(body.currency, 8) || 'USD',
        leadName,
        leadEmail,
        leadPhone: cleanStr(body.leadPhone, 60),
        specialRequests: cleanStr(body.specialRequests, 1500) || undefined,
        emergencyContactName: cleanStr(body.emergencyContactName, 120) || undefined,
        emergencyContactPhone: cleanStr(body.emergencyContactPhone, 60) || undefined,
        dietaryNotes: cleanStr(body.dietaryNotes, 1000) || undefined,
        travellers: Array.isArray(body.travellers) ? body.travellers : undefined,
        flightDetails: body.flightDetails && typeof body.flightDetails === 'object' ? body.flightDetails : undefined,
        paymentStatus: cleanStr(body.paymentStatus, 32) || 'paid',
        paymentPlan: cleanStr(body.paymentPlan, 32) || undefined,
        installmentTerms: typeof body.installmentTerms === 'number' ? body.installmentTerms : undefined,
        grossTotalCents: typeof body.grossTotalCents === 'number' ? Math.round(body.grossTotalCents) : undefined,
        promoCode: cleanStr(body.promoCode, 40) || undefined,
        promoDiscountCents: typeof body.promoDiscountCents === 'number' ? Math.round(body.promoDiscountCents) : undefined,
        fullPayDiscountCents: typeof body.fullPayDiscountCents === 'number' ? Math.round(body.fullPayDiscountCents) : undefined,
        paidAmountCents: typeof body.paidAmountCents === 'number' ? Math.round(body.paidAmountCents) : undefined,
        remainingBalanceCents: typeof body.remainingBalanceCents === 'number' ? Math.round(body.remainingBalanceCents) : undefined,
        stripePaymentIntentId: cleanStr(body.stripePaymentIntentId, 120) || undefined,
        installments: Array.isArray(body.installments) ? body.installments : undefined,
        status: cleanStr(body.status, 24) || 'confirmed',
        assignedGuide: cleanStr(body.assignedGuide, 120) || undefined,
        internalNotes: cleanStr(body.internalNotes, 1500) || undefined,
        isAdvisorBooking: Boolean(body.isAdvisorBooking),
        advisorDetails: body.advisorDetails && typeof body.advisorDetails === 'object' ? body.advisorDetails : undefined,
      });

      res.status(201).json({ ok: true, booking: created });
    } catch (error) {
      res.status(500).json({
        ok: false,
        error: error instanceof Error ? error.message : 'Unable to save booking.',
      });
    }
  });

  app.post('/api/db/bookings/lookup', async (req: Request, res: Response) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isLookupRateLimited(clientIp)) {
      res.status(429).json({ ok: false, error: 'Too many lookup requests. Please try again shortly.' });
      return;
    }

    try {
      const reference = cleanStr(req.body?.reference, 60);
      const email = cleanStr(req.body?.email, 254);
      if (!reference || !email) {
        res.status(400).json({ ok: false, error: 'Booking reference and email are required.' });
        return;
      }

      const found = await lookupBookingDb(reference, email);
      if (!found) {
        res.status(404).json({ ok: false, error: 'No matching reservation found.' });
        return;
      }

      res.status(200).json({ ok: true, booking: found });
    } catch (error) {
      res.status(500).json({
        ok: false,
        error: error instanceof Error ? error.message : 'Unable to look up booking.',
      });
    }
  });

  app.patch('/api/db/bookings/:reference', optionalAuth, async (req: AuthRequest, res: Response) => {
    try {
      const reference = cleanStr(req.params.reference, 60);
      if (!reference) {
        res.status(400).json({ ok: false, error: 'Booking reference is required.' });
        return;
      }

      const existing = await getBookingByReferenceDb(reference);
      if (!existing) {
        res.status(404).json({ ok: false, error: 'Booking not found.' });
        return;
      }

      const isAdmin = req.dbUser?.role === 'admin' || isAdminTokenValid(req);
      const isOpsStaff =
        isAdmin || req.dbUser?.role === 'operations' || isStaffTokenValid(req);
      const lookupEmail = cleanStr(req.body?.verifyEmail, 254).toLowerCase();
      const isOwner =
        Boolean(req.dbUser && existing.userUid && req.dbUser.uid === existing.userUid) ||
        Boolean(req.dbUser && req.dbUser.email.toLowerCase() === existing.leadEmail.toLowerCase()) ||
        Boolean(lookupEmail && lookupEmail === existing.leadEmail.toLowerCase());

      if (!isOpsStaff && !isOwner) {
        res.status(403).json({ ok: false, error: 'Sign in with the booking email to update this reservation.' });
        return;
      }

      const body = (req.body ?? {}) as Record<string, unknown>;

      // Enforce Operations Department restrictions on financial & paid cancellation mutations
      if (isOpsStaff && !isAdmin) {
        const attemptingFinanceMutation =
          typeof body.paymentStatus === 'string' ||
          body.advisorDetails !== undefined ||
          Array.isArray(body.installments) ||
          typeof body.paidAmountCents === 'number' ||
          typeof body.remainingBalanceCents === 'number';
        const attemptingPaidCancel =
          body.status === 'cancelled' &&
          (existing.paymentStatus === 'paid' || existing.paymentStatus === 'deposit_paid');

        if (attemptingFinanceMutation || attemptingPaidCancel) {
          res.status(403).json({
            ok: false,
            error:
              'Restricted: Payment status changes, finance payouts, and paid booking cancellations require Master Admin authorization.',
          });
          return;
        }
      }

      const patch: Record<string, unknown> = {};

      // Fields owners and staff can update
      if (body.specialRequests !== undefined) patch.specialRequests = cleanStr(body.specialRequests, 1500);
      if (body.emergencyContactName !== undefined) patch.emergencyContactName = cleanStr(body.emergencyContactName, 120);
      if (body.emergencyContactPhone !== undefined) patch.emergencyContactPhone = cleanStr(body.emergencyContactPhone, 60);
      if (body.dietaryNotes !== undefined) patch.dietaryNotes = cleanStr(body.dietaryNotes, 1000);
      if (Array.isArray(body.travellers)) patch.travellers = body.travellers;
      if (body.flightDetails && typeof body.flightDetails === 'object') patch.flightDetails = body.flightDetails;
      if (isOwner && !isOpsStaff && body.status === 'cancelled') patch.status = 'cancelled';

      // Operational logistics fields (allowed for Operations + Admin)
      if (isOpsStaff) {
        if (typeof body.assignedGuide === 'string') patch.assignedGuide = cleanStr(body.assignedGuide, 120);
        if (typeof body.internalNotes === 'string') patch.internalNotes = cleanStr(body.internalNotes, 1500);
        if (typeof body.status === 'string') patch.status = cleanStr(body.status, 24);
      }

      // Strictly Master Admin financial & settlement fields
      if (isAdmin) {
        if (typeof body.paymentStatus === 'string') patch.paymentStatus = cleanStr(body.paymentStatus, 32);
        if (body.advisorDetails && typeof body.advisorDetails === 'object') patch.advisorDetails = body.advisorDetails;
        if (Array.isArray(body.installments)) patch.installments = body.installments;
        if (typeof body.paidAmountCents === 'number') patch.paidAmountCents = Math.round(body.paidAmountCents);
        if (typeof body.remainingBalanceCents === 'number') patch.remainingBalanceCents = Math.round(body.remainingBalanceCents);
      }

      const updated = await updateBookingByRefDb(reference, patch);
      res.status(200).json({ ok: true, booking: updated });
    } catch (error) {
      res.status(500).json({
        ok: false,
        error: error instanceof Error ? error.message : 'Unable to update booking.',
      });
    }
  });

  // ============================================================================
  // DEPARTURES (PUBLIC READ, STAFF WRITE)
  // ============================================================================
  app.post('/api/db/departures', requireStaffOrAdminSession, async (req: AuthRequest, res: Response) => {
    try {
      const b = (req.body ?? {}) as Record<string, unknown>;
      const id = cleanStr(b.id, 100) || `dep-${crypto.randomBytes(6).toString('hex')}`;
      const saved = await upsertDepartureDb({
        id,
        tourCode: cleanStr(b.tourCode, 32) || undefined,
        tourId: cleanStr(b.tourId, 120),
        tourTitle: cleanStr(b.tourTitle, 220),
        tourSlug: cleanStr(b.tourSlug, 160),
        startDate: cleanStr(b.startDate, 32),
        endDate: cleanStr(b.endDate, 32),
        capacity: Math.max(1, Math.round(Number(b.capacity) || 12)),
        bookedSeats: Math.max(0, Math.round(Number(b.bookedSeats) || 0)),
        priceCents: Math.max(0, Math.round(Number(b.priceCents) || 0)),
        depositCents: Math.max(0, Math.round(Number(b.depositCents) || 0)),
        status: cleanStr(b.status, 32) || 'guaranteed',
        assignedGuide: typeof b.assignedGuide === 'string' ? cleanStr(b.assignedGuide, 120) : null,
        driverVehicle: typeof b.driverVehicle === 'string' ? cleanStr(b.driverVehicle, 120) : null,
        notes: cleanStr(b.notes, 1000) || undefined,
      });
      res.status(200).json({ ok: true, departure: saved });
    } catch (error) {
      res.status(500).json({ ok: false, error: error instanceof Error ? error.message : 'Unable to save departure.' });
    }
  });

  app.delete('/api/db/departures/:id', requireAdminOrPasscode, async (req: AuthRequest, res: Response) => {
    try {
      await deleteDepartureDb(cleanStr(req.params.id, 100));
      res.status(200).json({ ok: true });
    } catch (error) {
      res.status(500).json({ ok: false, error: error instanceof Error ? error.message : 'Unable to delete departure.' });
    }
  });

  // ============================================================================
  // INQUIRIES (PUBLIC CREATE, STAFF MANAGE)
  // ============================================================================
  app.post('/api/db/inquiries', optionalAuth, async (req: AuthRequest, res: Response) => {
    try {
      const b = (req.body ?? {}) as Record<string, unknown>;
      const name = cleanStr(b.name, 120);
      const email = cleanStr(b.email, 254).toLowerCase();
      const message = cleanStr(b.message, 2500);
      if (!name || !email || !message) {
        res.status(400).json({ ok: false, error: 'Name, email, and message are required.' });
        return;
      }
      const created = await createInquiryDb({
        id: cleanStr(b.id, 100) || `inq-${crypto.randomBytes(6).toString('hex')}`,
        userUid: req.dbUser?.uid || null,
        name,
        email,
        phone: cleanStr(b.phone, 60) || undefined,
        destination: cleanStr(b.destination, 160) || undefined,
        travelDate: cleanStr(b.travelDate, 80) || undefined,
        guests: cleanStr(b.guests, 40) || undefined,
        message,
      });
      res.status(201).json({ ok: true, inquiry: created });
    } catch (error) {
      res.status(500).json({ ok: false, error: error instanceof Error ? error.message : 'Unable to save inquiry.' });
    }
  });

  app.patch('/api/db/inquiries/:id', requireStaffOrAdminSession, async (req: AuthRequest, res: Response) => {
    try {
      const b = (req.body ?? {}) as Record<string, unknown>;
      const updated = await updateInquiryDb(cleanStr(req.params.id, 100), {
        status: typeof b.status === 'string' ? cleanStr(b.status, 32) : undefined,
        assignedStaff: typeof b.assignedStaff === 'string' ? cleanStr(b.assignedStaff, 120) : undefined,
        internalNotes: typeof b.internalNotes === 'string' ? cleanStr(b.internalNotes, 1500) : undefined,
      });
      res.status(200).json({ ok: true, inquiry: updated });
    } catch (error) {
      res.status(500).json({ ok: false, error: error instanceof Error ? error.message : 'Unable to update inquiry.' });
    }
  });

  app.delete('/api/db/inquiries/:id', requireAdminOrPasscode, async (req: AuthRequest, res: Response) => {
    try {
      await deleteInquiryDb(cleanStr(req.params.id, 100));
      res.status(200).json({ ok: true });
    } catch (error) {
      res.status(500).json({ ok: false, error: error instanceof Error ? error.message : 'Unable to delete inquiry.' });
    }
  });

  // ============================================================================
  // GUIDES & ADVISORS
  // ============================================================================
  app.post('/api/db/guides', requireStaffOrAdminSession, async (req: AuthRequest, res: Response) => {
    try {
      const b = (req.body ?? {}) as Record<string, unknown>;
      const saved = await upsertGuideDb({
        id: cleanStr(b.id, 100) || `g-${crypto.randomBytes(5).toString('hex')}`,
        name: cleanStr(b.name, 120),
        licenseNo: cleanStr(b.licenseNo, 80),
        languages: Array.isArray(b.languages) ? b.languages.map((l) => cleanStr(l, 40)).filter(Boolean) : ['English'],
        speciality: cleanStr(b.speciality, 240),
        phone: cleanStr(b.phone, 60),
        email: cleanStr(b.email, 254),
        status: cleanStr(b.status, 24) || 'available',
      });
      res.status(200).json({ ok: true, guide: saved });
    } catch (error) {
      res.status(500).json({ ok: false, error: error instanceof Error ? error.message : 'Unable to save guide.' });
    }
  });

  app.post('/api/db/advisors', optionalAuth, async (req: AuthRequest, res: Response) => {
    try {
      const b = (req.body ?? {}) as Record<string, unknown>;
      const name = cleanStr(b.name, 120);
      const email = cleanStr(b.email, 254).toLowerCase();
      const agencyName = cleanStr(b.agencyName, 160);
      if (!name || !email || !agencyName) {
        res.status(400).json({ ok: false, error: 'Advisor name, email, and agency name are required.' });
        return;
      }
      const saved = await upsertAdvisorDb({
        id: cleanStr(b.id, 100) || `adv-${crypto.randomBytes(5).toString('hex')}`,
        userUid: req.dbUser?.uid || null,
        name,
        email,
        agencyName,
        iataClia: cleanStr(b.iataClia, 80) || undefined,
        phone: cleanStr(b.phone, 60) || undefined,
        country: cleanStr(b.country, 80) || undefined,
        defaultCommissionRate: Math.min(20, Math.max(0, Math.round(Number(b.defaultCommissionRate) || 20))),
        joinedDate: cleanStr(b.joinedDate, 32) || new Date().toISOString().slice(0, 10),
      });
      res.status(201).json({ ok: true, advisor: saved });
    } catch (error) {
      res.status(500).json({ ok: false, error: error instanceof Error ? error.message : 'Unable to save advisor.' });
    }
  });

  // ============================================================================
  // REVIEWS
  // ============================================================================
  app.post('/api/db/reviews', optionalAuth, async (req: AuthRequest, res: Response) => {
    try {
      const b = (req.body ?? {}) as Record<string, unknown>;
      const tourSlug = cleanStr(b.tourSlug, 160);
      const authorName = cleanStr(b.authorName, 120);
      const title = cleanStr(b.title, 200);
      const comment = cleanStr(b.comment, 3000);
      if (!tourSlug || !authorName || !title || !comment) {
        res.status(400).json({ ok: false, error: 'Missing required review fields.' });
        return;
      }
      const created = await createReviewDb({
        id: cleanStr(b.id, 100) || `rev-${crypto.randomBytes(6).toString('hex')}`,
        userUid: req.dbUser?.uid || null,
        tourSlug,
        tourTitle: cleanStr(b.tourTitle, 220) || undefined,
        authorName,
        authorLocation: cleanStr(b.authorLocation, 120) || undefined,
        travelDate: cleanStr(b.travelDate, 40) || undefined,
        rating: Number(b.rating) || 5,
        title,
        comment,
        recommended: b.recommended !== false,
        verifiedBooking: Boolean(b.verifiedBooking),
        categoryRatings: b.categoryRatings && typeof b.categoryRatings === 'object' ? b.categoryRatings : undefined,
      });
      res.status(201).json({ ok: true, review: created });
    } catch (error) {
      res.status(500).json({ ok: false, error: error instanceof Error ? error.message : 'Unable to submit review.' });
    }
  });

  app.post('/api/db/reviews/:id/helpful', async (req: Request, res: Response) => {
    try {
      const delta: 1 | -1 = req.body?.delta === -1 ? -1 : 1;
      const updated = await adjustReviewHelpfulDb(cleanStr(req.params.id, 100), delta);
      res.status(200).json({ ok: true, review: updated });
    } catch (error) {
      res.status(500).json({ ok: false, error: error instanceof Error ? error.message : 'Unable to update vote.' });
    }
  });

  app.patch('/api/db/reviews/:id/reply', requireStaffOrAdminSession, async (req: AuthRequest, res: Response) => {
    try {
      const author = cleanStr(req.body?.author, 100) || 'Atlas Global Tours Team';
      const role = cleanStr(req.body?.role, 80) || 'Operations & Guest Relations';
      const comment = cleanStr(req.body?.comment, 2000);
      if (!comment) {
        res.status(400).json({ ok: false, error: 'Reply comment is required.' });
        return;
      }
      const updated = await setReviewHostReplyDb(cleanStr(req.params.id, 100), {
        author,
        role,
        date: new Date().toISOString(),
        comment,
      });
      res.status(200).json({ ok: true, review: updated });
    } catch (error) {
      res.status(500).json({ ok: false, error: error instanceof Error ? error.message : 'Unable to save reply.' });
    }
  });

  app.delete('/api/db/reviews/:id', requireAdminOrPasscode, async (req: AuthRequest, res: Response) => {
    try {
      await deleteReviewDb(cleanStr(req.params.id, 100));
      res.status(200).json({ ok: true });
    } catch (error) {
      res.status(500).json({ ok: false, error: error instanceof Error ? error.message : 'Unable to delete review.' });
    }
  });

  // ============================================================================
  // CMS SITE CONTENT & TOUR OVERRIDES (MASTER ADMIN ONLY)
  // ============================================================================
  app.put('/api/db/cms/site-content', requireAdminOrPasscode, async (req: AuthRequest, res: Response) => {
    try {
      const data = req.body?.data;
      if (!data || typeof data !== 'object') {
        res.status(400).json({ ok: false, error: 'Site content object is required.' });
        return;
      }
      await saveSiteContentDb(data as Record<string, unknown>, req.dbUser?.uid || null, 'main');
      res.status(200).json({ ok: true });
    } catch (error) {
      res.status(500).json({ ok: false, error: error instanceof Error ? error.message : 'Unable to save site content.' });
    }
  });

  app.put('/api/db/cms/tour-override', requireAdminOrPasscode, async (req: AuthRequest, res: Response) => {
    try {
      const tourId = cleanStr(req.body?.tourId, 120);
      if (!tourId) {
        res.status(400).json({ ok: false, error: 'tourId is required.' });
        return;
      }
      await upsertTourOverrideDb({
        tourId,
        deleted: typeof req.body?.deleted === 'boolean' ? req.body.deleted : undefined,
        dataJson: req.body?.dataJson !== undefined ? req.body.dataJson : undefined,
        seatOverridesJson: req.body?.seatOverridesJson !== undefined ? req.body.seatOverridesJson : undefined,
      });
      res.status(200).json({ ok: true });
    } catch (error) {
      res.status(500).json({ ok: false, error: error instanceof Error ? error.message : 'Unable to save tour update.' });
    }
  });

  // Seat updates can also happen immediately upon confirmed booking checkout
  app.post('/api/db/cms/tour-seats', optionalAuth, async (req: AuthRequest, res: Response) => {
    try {
      const tourId = cleanStr(req.body?.tourId, 120);
      const seatOverrides = req.body?.seatOverridesJson;
      if (!tourId || !seatOverrides || typeof seatOverrides !== 'object') {
        res.status(400).json({ ok: false, error: 'tourId and seatOverridesJson are required.' });
        return;
      }
      await upsertTourOverrideDb({ tourId, seatOverridesJson: seatOverrides });
      res.status(200).json({ ok: true });
    } catch (error) {
      res.status(500).json({ ok: false, error: error instanceof Error ? error.message : 'Unable to update seat count.' });
    }
  });

  app.post('/api/db/cms/reset', requireAdminOrPasscode, async (_req: AuthRequest, res: Response) => {
    try {
      await clearCmsOverridesDb();
      res.status(200).json({ ok: true });
    } catch (error) {
      res.status(500).json({ ok: false, error: error instanceof Error ? error.message : 'Unable to reset CMS content.' });
    }
  });

  // ============================================================================
  // MEDIA ASSET / IMAGE LIBRARY (PostgreSQL-backed uploads + External CDN URLs)
  // ============================================================================
  app.get('/api/media', async (_req: Request, res: Response) => {
    try {
      const assets = await listMediaAssetsDb();
      res.status(200).json({ ok: true, assets });
    } catch (error) {
      res.status(500).json({ ok: false, error: error instanceof Error ? error.message : 'Unable to load media library.' });
    }
  });

  app.get('/api/media/:id', async (req: Request, res: Response) => {
    try {
      const id = cleanStr(req.params.id, 100);
      if (!id) {
        res.status(400).send('Invalid media ID.');
        return;
      }
      const asset = await getMediaAssetByIdDb(id);
      if (!asset) {
        res.status(404).send('Image not found.');
        return;
      }
      if (asset.dataBase64) {
        const buffer = Buffer.from(asset.dataBase64, 'base64');
        const mime = ALLOWED_IMAGE_MIMES.has(asset.mimeType) ? asset.mimeType : 'application/octet-stream';
        res.setHeader('Content-Type', mime);
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.status(200).send(buffer);
        return;
      }
      if (isSafeHttpsUrl(asset.storageUrl)) {
        res.redirect(302, asset.storageUrl);
        return;
      }
      res.status(404).send('Image content unavailable.');
    } catch (error) {
      console.error('[Media] Serve failed:', error);
      res.status(500).send('Unable to serve media asset.');
    }
  });

  app.post('/api/media', requireAdminOrPasscode, async (req: AuthRequest, res: Response) => {
    try {
      const title = cleanStr(req.body?.title, 160) || 'Uploaded Image';
      const category = cleanStr(req.body?.category, 40) || 'general';
      const altText = cleanStr(req.body?.altText, 240) || title;
      const externalUrl = cleanStr(req.body?.externalUrl, 1000);
      const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl.trim() : '';

      const id = `img-${crypto.randomBytes(6).toString('hex')}`;

      if (dataUrl) {
        const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$/);
        if (!match) {
          res.status(400).json({ ok: false, error: 'Unsupported image format. Upload JPG, PNG, WebP, GIF, or AVIF.' });
          return;
        }
        const mimeType = match[1].toLowerCase();
        if (!ALLOWED_IMAGE_MIMES.has(mimeType)) {
          res.status(400).json({ ok: false, error: 'Allowed image formats: JPG, PNG, WebP, GIF, AVIF.' });
          return;
        }
        const rawBase64 = match[2];
        const buffer = Buffer.from(rawBase64, 'base64');
        if (buffer.length > MAX_MEDIA_BYTES) {
          res.status(413).json({ ok: false, error: 'Image exceeds 2 MB limit. Please compress and retry.' });
          return;
        }

        const saved = await createMediaAssetDb({
          id,
          title,
          category,
          mimeType,
          byteSize: buffer.length,
          storageUrl: `/api/media/${id}`,
          dataBase64: rawBase64,
          altText,
          uploadedByUid: req.dbUser?.uid || null,
        });
        res.status(201).json({ ok: true, asset: saved });
        return;
      }

      if (externalUrl && isSafeHttpsUrl(externalUrl)) {
        const saved = await createMediaAssetDb({
          id,
          title,
          category,
          mimeType: 'image/external-url',
          byteSize: 0,
          storageUrl: externalUrl,
          dataBase64: null,
          altText,
          uploadedByUid: req.dbUser?.uid || null,
        });
        res.status(201).json({ ok: true, asset: saved });
        return;
      }

      res.status(400).json({ ok: false, error: 'Provide either an uploaded image file or a valid HTTPS image URL.' });
    } catch (error) {
      res.status(500).json({ ok: false, error: error instanceof Error ? error.message : 'Unable to save image asset.' });
    }
  });

  app.delete('/api/media/:id', requireAdminOrPasscode, async (req: AuthRequest, res: Response) => {
    try {
      await deleteMediaAssetDb(cleanStr(req.params.id, 100));
      res.status(200).json({ ok: true });
    } catch (error) {
      res.status(500).json({ ok: false, error: error instanceof Error ? error.message : 'Unable to delete image.' });
    }
  });
}
