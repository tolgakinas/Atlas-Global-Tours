import { desc, eq, ilike, or, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  advisors,
  appSettings,
  bookings,
  departures,
  guides,
  inquiries,
  journalPosts,
  mediaAssets,
  promoCodes,
  reviews,
  siteContent,
  tourOverrides,
} from './schema.ts';
import type { JournalPost } from '../utils/journalPosts.ts';
import type { PromoCode } from '../utils/promoCodes.ts';

function wrapDbError(context: string, error: unknown): never {
  console.error(`[DB] ${context} failed:`, error);
  throw new Error('Database operation failed. Please try again shortly.', { cause: error });
}

// ============================================================================
// BOOKINGS
// ============================================================================
export function mapDbBookingToDto(row: typeof bookings.$inferSelect) {
  return {
    id: row.id,
    reference: row.reference,
    tourCode: row.tourCode ?? undefined,
    tourType: (row.tourType as 'multi_day' | 'day' | undefined) ?? undefined,
    tourId: row.tourId,
    tourSlug: row.tourSlug,
    tourTitle: row.tourTitle,
    tourImage: row.tourImage,
    departureDate: row.departureDate,
    guests: row.guests,
    totalPriceCents: row.totalPriceCents,
    currency: row.currency,
    leadName: row.leadName,
    leadEmail: row.leadEmail,
    leadPhone: row.leadPhone,
    specialRequests: row.specialRequests ?? undefined,
    emergencyContactName: row.emergencyContactName ?? undefined,
    emergencyContactPhone: row.emergencyContactPhone ?? undefined,
    dietaryNotes: row.dietaryNotes ?? undefined,
    travellers: (row.travellersJson as unknown[] | null) ?? undefined,
    flightDetails: (row.flightDetailsJson as Record<string, unknown> | null) ?? undefined,
    paymentStatus: row.paymentStatus as 'paid' | 'deposit_paid' | 'pending' | 'refunded',
    paymentPlan: (row.paymentPlan as 'deposit_installments' | 'full_pay' | 'wire' | undefined) ?? undefined,
    installmentTerms: (row.installmentTerms as 1 | 2 | 3 | 4 | undefined) ?? undefined,
    grossTotalCents: row.grossTotalCents ?? undefined,
    promoCode: row.promoCode ?? undefined,
    promoDiscountCents: row.promoDiscountCents ?? undefined,
    fullPayDiscountCents: row.fullPayDiscountCents ?? undefined,
    paidAmountCents: row.paidAmountCents ?? undefined,
    remainingBalanceCents: row.remainingBalanceCents ?? undefined,
    stripePaymentIntentId: row.stripePaymentIntentId ?? undefined,
    installments: (row.installmentsJson as unknown[] | null) ?? undefined,
    status: row.status as 'confirmed' | 'pending' | 'cancelled',
    assignedGuide: row.assignedGuide ?? undefined,
    internalNotes: row.internalNotes ?? undefined,
    createdAt: row.createdAt.toISOString(),
    isAdvisorBooking: row.isAdvisorBooking,
    advisorDetails: (row.advisorDetailsJson as Record<string, unknown> | null) ?? undefined,
    userUid: row.userUid ?? undefined,
  };
}

export async function listAllBookingsDb() {
  try {
    const rows = await db.select().from(bookings).orderBy(desc(bookings.createdAt));
    return rows.map(mapDbBookingToDto);
  } catch (error) {
    wrapDbError('listAllBookingsDb', error);
  }
}

export async function listBookingsForUserDb(uid: string, email: string) {
  try {
    const cleanEmail = email.trim().toLowerCase();
    const rows = await db
      .select()
      .from(bookings)
      .where(or(eq(bookings.userUid, uid), ilike(bookings.leadEmail, cleanEmail)))
      .orderBy(desc(bookings.createdAt));
    return rows.map(mapDbBookingToDto);
  } catch (error) {
    wrapDbError('listBookingsForUserDb', error);
  }
}

export async function lookupBookingDb(reference: string, email: string) {
  try {
    const cleanRef = reference.trim().toUpperCase();
    const cleanEmail = email.trim().toLowerCase();
    const rows = await db
      .select()
      .from(bookings)
      .where(ilike(bookings.reference, cleanRef))
      .limit(1);

    const found = rows[0];
    if (!found) return null;

    const advisorDetails = found.advisorDetailsJson as { advisorEmail?: string } | null;
    const matchesLead = found.leadEmail.trim().toLowerCase() === cleanEmail;
    const matchesAdvisor =
      typeof advisorDetails?.advisorEmail === 'string' &&
      advisorDetails.advisorEmail.trim().toLowerCase() === cleanEmail;

    if (!matchesLead && !matchesAdvisor) return null;
    return mapDbBookingToDto(found);
  } catch (error) {
    wrapDbError('lookupBookingDb', error);
  }
}

export async function getBookingByReferenceDb(reference: string) {
  try {
    const rows = await db
      .select()
      .from(bookings)
      .where(ilike(bookings.reference, reference.trim()))
      .limit(1);
    return rows[0] ? mapDbBookingToDto(rows[0]) : null;
  } catch (error) {
    wrapDbError('getBookingByReferenceDb', error);
  }
}

export async function createBookingDb(input: {
  id: string;
  userUid?: string | null;
  reference: string;
  tourCode?: string;
  tourType?: string;
  tourId: string;
  tourSlug: string;
  tourTitle: string;
  tourImage?: string;
  departureDate: string;
  guests: number;
  totalPriceCents: number;
  currency?: string;
  leadName: string;
  leadEmail: string;
  leadPhone?: string;
  specialRequests?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  dietaryNotes?: string;
  travellers?: unknown;
  flightDetails?: unknown;
  paymentStatus?: string;
  paymentPlan?: string;
  installmentTerms?: number;
  grossTotalCents?: number;
  promoCode?: string;
  promoDiscountCents?: number;
  fullPayDiscountCents?: number;
  paidAmountCents?: number;
  remainingBalanceCents?: number;
  stripePaymentIntentId?: string;
  installments?: unknown;
  status?: string;
  assignedGuide?: string;
  internalNotes?: string;
  isAdvisorBooking?: boolean;
  advisorDetails?: unknown;
}) {
  try {
    const inserted = await db
      .insert(bookings)
      .values({
        id: input.id,
        userUid: input.userUid || null,
        reference: input.reference.trim().toUpperCase(),
        tourCode: input.tourCode || null,
        tourType: input.tourType || null,
        tourId: input.tourId,
        tourSlug: input.tourSlug,
        tourTitle: input.tourTitle,
        tourImage: input.tourImage || '',
        departureDate: input.departureDate,
        guests: input.guests,
        totalPriceCents: input.totalPriceCents,
        currency: input.currency || 'USD',
        leadName: input.leadName,
        leadEmail: input.leadEmail.trim().toLowerCase(),
        leadPhone: input.leadPhone || '',
        specialRequests: input.specialRequests || null,
        emergencyContactName: input.emergencyContactName || null,
        emergencyContactPhone: input.emergencyContactPhone || null,
        dietaryNotes: input.dietaryNotes || null,
        travellersJson: input.travellers ?? null,
        flightDetailsJson: input.flightDetails ?? null,
        paymentStatus: input.paymentStatus || 'paid',
        paymentPlan: input.paymentPlan || null,
        installmentTerms: input.installmentTerms ?? null,
        grossTotalCents: input.grossTotalCents ?? null,
        promoCode: input.promoCode || null,
        promoDiscountCents: input.promoDiscountCents ?? null,
        fullPayDiscountCents: input.fullPayDiscountCents ?? null,
        paidAmountCents: input.paidAmountCents ?? null,
        remainingBalanceCents: input.remainingBalanceCents ?? null,
        stripePaymentIntentId: input.stripePaymentIntentId || null,
        installmentsJson: input.installments ?? null,
        status: input.status || 'confirmed',
        assignedGuide: input.assignedGuide || null,
        internalNotes: input.internalNotes || null,
        isAdvisorBooking: Boolean(input.isAdvisorBooking),
        advisorDetailsJson: input.advisorDetails ?? null,
      })
      .onConflictDoUpdate({
        target: bookings.reference,
        set: {
          updatedAt: new Date(),
          paymentStatus: input.paymentStatus || 'paid',
          status: input.status || 'confirmed',
        },
      })
      .returning();

    return mapDbBookingToDto(inserted[0]);
  } catch (error) {
    wrapDbError('createBookingDb', error);
  }
}

export async function updateBookingByRefDb(
  reference: string,
  patch: Partial<{
    specialRequests: string;
    emergencyContactName: string;
    emergencyContactPhone: string;
    dietaryNotes: string;
    travellers: unknown;
    flightDetails: unknown;
    paymentStatus: string;
    paidAmountCents: number;
    remainingBalanceCents: number;
    installments: unknown;
    status: string;
    assignedGuide: string;
    internalNotes: string;
    advisorDetails: unknown;
  }>
) {
  try {
    const updateSet: Partial<typeof bookings.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (patch.specialRequests !== undefined) updateSet.specialRequests = patch.specialRequests;
    if (patch.emergencyContactName !== undefined) updateSet.emergencyContactName = patch.emergencyContactName;
    if (patch.emergencyContactPhone !== undefined) updateSet.emergencyContactPhone = patch.emergencyContactPhone;
    if (patch.dietaryNotes !== undefined) updateSet.dietaryNotes = patch.dietaryNotes;
    if (patch.travellers !== undefined) updateSet.travellersJson = patch.travellers;
    if (patch.flightDetails !== undefined) updateSet.flightDetailsJson = patch.flightDetails;
    if (patch.paymentStatus !== undefined) updateSet.paymentStatus = patch.paymentStatus;
    if (patch.paidAmountCents !== undefined) updateSet.paidAmountCents = patch.paidAmountCents;
    if (patch.remainingBalanceCents !== undefined) updateSet.remainingBalanceCents = patch.remainingBalanceCents;
    if (patch.installments !== undefined) updateSet.installmentsJson = patch.installments;
    if (patch.status !== undefined) updateSet.status = patch.status;
    if (patch.assignedGuide !== undefined) updateSet.assignedGuide = patch.assignedGuide;
    if (patch.internalNotes !== undefined) updateSet.internalNotes = patch.internalNotes;
    if (patch.advisorDetails !== undefined) updateSet.advisorDetailsJson = patch.advisorDetails;

    const updated = await db
      .update(bookings)
      .set(updateSet)
      .where(ilike(bookings.reference, reference.trim()))
      .returning();

    return updated[0] ? mapDbBookingToDto(updated[0]) : null;
  } catch (error) {
    wrapDbError('updateBookingByRefDb', error);
  }
}

// ============================================================================
// DEPARTURES
// ============================================================================
export async function listDeparturesDb() {
  try {
    const rows = await db.select().from(departures).orderBy(departures.startDate);
    return rows.map((row) => ({
      id: row.id,
      tourCode: row.tourCode ?? undefined,
      tourId: row.tourId,
      tourTitle: row.tourTitle,
      tourSlug: row.tourSlug,
      startDate: row.startDate,
      endDate: row.endDate,
      capacity: row.capacity,
      bookedSeats: row.bookedSeats,
      priceCents: row.priceCents,
      depositCents: row.depositCents,
      status: row.status as 'guaranteed' | 'confirmed' | 'filling_fast' | 'sold_out' | 'cancelled',
      assignedGuide: row.assignedGuide,
      driverVehicle: row.driverVehicle,
      notes: row.notes ?? undefined,
    }));
  } catch (error) {
    wrapDbError('listDeparturesDb', error);
  }
}

export async function upsertDepartureDb(dep: {
  id: string;
  tourCode?: string;
  tourId: string;
  tourTitle: string;
  tourSlug: string;
  startDate: string;
  endDate: string;
  capacity: number;
  bookedSeats: number;
  priceCents: number;
  depositCents: number;
  status: string;
  assignedGuide: string | null;
  driverVehicle: string | null;
  notes?: string;
}) {
  try {
    const rows = await db
      .insert(departures)
      .values({
        id: dep.id,
        tourCode: dep.tourCode || null,
        tourId: dep.tourId,
        tourTitle: dep.tourTitle,
        tourSlug: dep.tourSlug,
        startDate: dep.startDate,
        endDate: dep.endDate,
        capacity: dep.capacity,
        bookedSeats: dep.bookedSeats,
        priceCents: dep.priceCents,
        depositCents: dep.depositCents,
        status: dep.status,
        assignedGuide: dep.assignedGuide,
        driverVehicle: dep.driverVehicle,
        notes: dep.notes || null,
      })
      .onConflictDoUpdate({
        target: departures.id,
        set: {
          tourCode: dep.tourCode || null,
          tourId: dep.tourId,
          tourTitle: dep.tourTitle,
          tourSlug: dep.tourSlug,
          startDate: dep.startDate,
          endDate: dep.endDate,
          capacity: dep.capacity,
          bookedSeats: dep.bookedSeats,
          priceCents: dep.priceCents,
          depositCents: dep.depositCents,
          status: dep.status,
          assignedGuide: dep.assignedGuide,
          driverVehicle: dep.driverVehicle,
          notes: dep.notes || null,
          updatedAt: new Date(),
        },
      })
      .returning();
    return rows[0];
  } catch (error) {
    wrapDbError('upsertDepartureDb', error);
  }
}

export async function deleteDepartureDb(id: string) {
  try {
    await db.delete(departures).where(eq(departures.id, id));
  } catch (error) {
    wrapDbError('deleteDepartureDb', error);
  }
}

// ============================================================================
// INQUIRIES
// ============================================================================
export async function listInquiriesDb() {
  try {
    const rows = await db.select().from(inquiries).orderBy(desc(inquiries.createdAt));
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      email: row.email,
      phone: row.phone ?? undefined,
      destination: row.destination ?? undefined,
      travelDate: row.travelDate ?? undefined,
      guests: row.guests ?? undefined,
      message: row.message,
      status: row.status as 'new' | 'contacted' | 'quoted' | 'booked' | 'archived',
      assignedStaff: row.assignedStaff ?? undefined,
      internalNotes: row.internalNotes ?? undefined,
      createdAt: row.createdAt.toISOString(),
    }));
  } catch (error) {
    wrapDbError('listInquiriesDb', error);
  }
}

export async function createInquiryDb(input: {
  id: string;
  userUid?: string | null;
  name: string;
  email: string;
  phone?: string;
  destination?: string;
  travelDate?: string;
  guests?: string;
  message: string;
}) {
  try {
    const rows = await db
      .insert(inquiries)
      .values({
        id: input.id,
        userUid: input.userUid || null,
        name: input.name,
        email: input.email.trim().toLowerCase(),
        phone: input.phone || null,
        destination: input.destination || null,
        travelDate: input.travelDate || null,
        guests: input.guests || null,
        message: input.message,
        status: 'new',
      })
      .returning();
    const row = rows[0];
    return {
      id: row.id,
      name: row.name,
      email: row.email,
      phone: row.phone ?? undefined,
      destination: row.destination ?? undefined,
      travelDate: row.travelDate ?? undefined,
      guests: row.guests ?? undefined,
      message: row.message,
      status: row.status as 'new' | 'contacted' | 'quoted' | 'booked' | 'archived',
      assignedStaff: row.assignedStaff ?? undefined,
      internalNotes: row.internalNotes ?? undefined,
      createdAt: row.createdAt.toISOString(),
    };
  } catch (error) {
    wrapDbError('createInquiryDb', error);
  }
}

export async function updateInquiryDb(
  id: string,
  patch: Partial<{ status: string; assignedStaff: string; internalNotes: string }>
) {
  try {
    const rows = await db
      .update(inquiries)
      .set({ ...patch, updatedAt: new Date() })
      .where(eq(inquiries.id, id))
      .returning();
    return rows[0] || null;
  } catch (error) {
    wrapDbError('updateInquiryDb', error);
  }
}

export async function deleteInquiryDb(id: string) {
  try {
    await db.delete(inquiries).where(eq(inquiries.id, id));
  } catch (error) {
    wrapDbError('deleteInquiryDb', error);
  }
}

// ============================================================================
// GUIDES & ADVISORS
// ============================================================================
export async function listGuidesDb() {
  try {
    const rows = await db.select().from(guides).orderBy(guides.name);
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      licenseNo: row.licenseNo,
      languages: (row.languagesJson as string[]) || [],
      speciality: row.speciality,
      phone: row.phone,
      email: row.email,
      status: row.status as 'available' | 'on_tour' | 'standby',
    }));
  } catch (error) {
    wrapDbError('listGuidesDb', error);
  }
}

export async function upsertGuideDb(guide: {
  id: string;
  name: string;
  licenseNo: string;
  languages: string[];
  speciality: string;
  phone: string;
  email: string;
  status: string;
}) {
  try {
    const rows = await db
      .insert(guides)
      .values({
        id: guide.id,
        name: guide.name,
        licenseNo: guide.licenseNo,
        languagesJson: guide.languages,
        speciality: guide.speciality,
        phone: guide.phone,
        email: guide.email,
        status: guide.status,
      })
      .onConflictDoUpdate({
        target: guides.id,
        set: {
          name: guide.name,
          licenseNo: guide.licenseNo,
          languagesJson: guide.languages,
          speciality: guide.speciality,
          phone: guide.phone,
          email: guide.email,
          status: guide.status,
          updatedAt: new Date(),
        },
      })
      .returning();
    return rows[0];
  } catch (error) {
    wrapDbError('upsertGuideDb', error);
  }
}

export async function listAdvisorsDb() {
  try {
    const rows = await db.select().from(advisors).orderBy(desc(advisors.createdAt));
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      email: row.email,
      agencyName: row.agencyName,
      iataClia: row.iataClia ?? undefined,
      phone: row.phone ?? undefined,
      country: row.country ?? undefined,
      defaultCommissionRate: row.defaultCommissionRate,
      joinedDate: row.joinedDate,
    }));
  } catch (error) {
    wrapDbError('listAdvisorsDb', error);
  }
}

export async function upsertAdvisorDb(adv: {
  id: string;
  userUid?: string | null;
  name: string;
  email: string;
  agencyName: string;
  iataClia?: string;
  phone?: string;
  country?: string;
  defaultCommissionRate?: number;
  joinedDate?: string;
}) {
  try {
    const cleanEmail = adv.email.trim().toLowerCase();
    const rows = await db
      .insert(advisors)
      .values({
        id: adv.id,
        userUid: adv.userUid || null,
        name: adv.name,
        email: cleanEmail,
        agencyName: adv.agencyName,
        iataClia: adv.iataClia || null,
        phone: adv.phone || null,
        country: adv.country || null,
        defaultCommissionRate: adv.defaultCommissionRate ?? 20,
        joinedDate: adv.joinedDate || new Date().toISOString().slice(0, 10),
      })
      .onConflictDoUpdate({
        target: advisors.email,
        set: {
          name: adv.name,
          agencyName: adv.agencyName,
          iataClia: adv.iataClia || null,
          phone: adv.phone || null,
          country: adv.country || null,
          defaultCommissionRate: adv.defaultCommissionRate ?? 20,
          updatedAt: new Date(),
        },
      })
      .returning();
    const row = rows[0];
    return {
      id: row.id,
      name: row.name,
      email: row.email,
      agencyName: row.agencyName,
      iataClia: row.iataClia ?? undefined,
      phone: row.phone ?? undefined,
      country: row.country ?? undefined,
      defaultCommissionRate: row.defaultCommissionRate,
      joinedDate: row.joinedDate,
    };
  } catch (error) {
    wrapDbError('upsertAdvisorDb', error);
  }
}

// ============================================================================
// REVIEWS
// ============================================================================
export async function listReviewsDb() {
  try {
    const rows = await db.select().from(reviews).orderBy(desc(reviews.createdAt));
    return rows.map((row) => ({
      id: row.id,
      tourSlug: row.tourSlug,
      tourTitle: row.tourTitle ?? undefined,
      authorName: row.authorName,
      authorLocation: row.authorLocation || 'Verified Traveler',
      travelDate: row.travelDate || '',
      rating: row.rating,
      title: row.title,
      comment: row.comment,
      recommended: row.recommended,
      verifiedBooking: row.verifiedBooking,
      helpfulCount: row.helpfulCount,
      categoryRatings: (row.categoryRatingsJson as Record<string, number> | null) ?? undefined,
      hostReply: (row.hostReplyJson as { author: string; role: string; date: string; comment: string } | null) ?? undefined,
      createdAt: row.createdAt.toISOString(),
    }));
  } catch (error) {
    wrapDbError('listReviewsDb', error);
  }
}

export async function createReviewDb(input: {
  id: string;
  userUid?: string | null;
  tourSlug: string;
  tourTitle?: string;
  authorName: string;
  authorLocation?: string;
  travelDate?: string;
  rating: number;
  title: string;
  comment: string;
  recommended?: boolean;
  verifiedBooking?: boolean;
  categoryRatings?: unknown;
}) {
  try {
    const rows = await db
      .insert(reviews)
      .values({
        id: input.id,
        userUid: input.userUid || null,
        tourSlug: input.tourSlug,
        tourTitle: input.tourTitle || null,
        authorName: input.authorName,
        authorLocation: input.authorLocation || null,
        travelDate: input.travelDate || null,
        rating: Math.min(5, Math.max(1, Math.round(input.rating))),
        title: input.title,
        comment: input.comment,
        recommended: input.recommended ?? true,
        verifiedBooking: Boolean(input.verifiedBooking),
        categoryRatingsJson: input.categoryRatings ?? null,
      })
      .returning();
    return rows[0];
  } catch (error) {
    wrapDbError('createReviewDb', error);
  }
}

export async function adjustReviewHelpfulDb(id: string, delta: 1 | -1) {
  try {
    const rows = await db
      .update(reviews)
      .set({
        helpfulCount: sql`GREATEST(0, ${reviews.helpfulCount} + ${delta})`,
        updatedAt: new Date(),
      })
      .where(eq(reviews.id, id))
      .returning();
    return rows[0] || null;
  } catch (error) {
    wrapDbError('adjustReviewHelpfulDb', error);
  }
}

export async function setReviewHostReplyDb(
  id: string,
  reply: { author: string; role: string; date: string; comment: string }
) {
  try {
    const rows = await db
      .update(reviews)
      .set({ hostReplyJson: reply, updatedAt: new Date() })
      .where(eq(reviews.id, id))
      .returning();
    return rows[0] || null;
  } catch (error) {
    wrapDbError('setReviewHostReplyDb', error);
  }
}

export async function deleteReviewDb(id: string) {
  try {
    await db.delete(reviews).where(eq(reviews.id, id));
  } catch (error) {
    wrapDbError('deleteReviewDb', error);
  }
}

// ============================================================================
// SITE CONTENT & TOUR OVERRIDES
// ============================================================================
export async function getSiteContentDb(key = 'main'): Promise<Record<string, unknown> | null> {
  try {
    const rows = await db.select().from(siteContent).where(eq(siteContent.key, key)).limit(1);
    return rows[0] ? (rows[0].dataJson as Record<string, unknown>) : null;
  } catch (error) {
    wrapDbError('getSiteContentDb', error);
  }
}

export async function saveSiteContentDb(
  data: Record<string, unknown>,
  updatedByUid?: string | null,
  key = 'main'
) {
  try {
    await db
      .insert(siteContent)
      .values({
        key,
        dataJson: data,
        updatedByUid: updatedByUid || null,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: siteContent.key,
        set: {
          dataJson: data,
          updatedByUid: updatedByUid || null,
          updatedAt: new Date(),
        },
      });
  } catch (error) {
    wrapDbError('saveSiteContentDb', error);
  }
}

export async function listTourOverridesDb() {
  try {
    return await db.select().from(tourOverrides);
  } catch (error) {
    wrapDbError('listTourOverridesDb', error);
  }
}

export async function upsertTourOverrideDb(input: {
  tourId: string;
  deleted?: boolean;
  dataJson?: unknown;
  seatOverridesJson?: unknown;
}) {
  try {
    const existing = await db
      .select()
      .from(tourOverrides)
      .where(eq(tourOverrides.tourId, input.tourId))
      .limit(1);

    const prev = existing[0];
    await db
      .insert(tourOverrides)
      .values({
        tourId: input.tourId,
        deleted: input.deleted ?? prev?.deleted ?? false,
        dataJson: input.dataJson !== undefined ? input.dataJson : prev?.dataJson ?? null,
        seatOverridesJson:
          input.seatOverridesJson !== undefined
            ? input.seatOverridesJson
            : prev?.seatOverridesJson ?? null,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: tourOverrides.tourId,
        set: {
          deleted: input.deleted ?? prev?.deleted ?? false,
          dataJson: input.dataJson !== undefined ? input.dataJson : prev?.dataJson ?? null,
          seatOverridesJson:
            input.seatOverridesJson !== undefined
              ? input.seatOverridesJson
              : prev?.seatOverridesJson ?? null,
          updatedAt: new Date(),
        },
      });
  } catch (error) {
    wrapDbError('upsertTourOverrideDb', error);
  }
}

export async function clearCmsOverridesDb() {
  try {
    await db.delete(tourOverrides);
    await db.delete(siteContent);
  } catch (error) {
    wrapDbError('clearCmsOverridesDb', error);
  }
}

// ============================================================================
// PROMO CODES
// ============================================================================
export async function listPromoCodesDb(): Promise<PromoCode[]> {
  try {
    const rows = await db.select().from(promoCodes).orderBy(desc(promoCodes.createdAt));
    return rows.map((row) => ({
      id: row.id,
      code: row.code,
      description: row.description,
      discountType: row.discountType as PromoCode['discountType'],
      discountValue: row.discountValue,
      currency: row.currency || 'USD',
      appliesTo: row.scope as PromoCode['appliesTo'],
      minOrderCents: row.minOrderCents,
      maxUses: row.maxUses,
      usedCount: row.usedCount,
      expiresAt: row.expiresAt,
      active: row.active,
      stackableWithFullPayDiscount: row.stackableWithFullPayDiscount,
      createdAt: row.createdAt.toISOString(),
    }));
  } catch (error) {
    wrapDbError('listPromoCodesDb', error);
  }
}

export async function upsertPromoCodeDb(promo: PromoCode): Promise<PromoCode> {
  try {
    const rows = await db
      .insert(promoCodes)
      .values({
        id: promo.id,
        code: promo.code.trim().toUpperCase(),
        description: promo.description,
        discountType: promo.discountType,
        discountValue: promo.discountValue,
        currency: promo.currency || 'USD',
        scope: promo.appliesTo,
        minOrderCents: promo.minOrderCents,
        maxUses: promo.maxUses,
        usedCount: promo.usedCount,
        expiresAt: promo.expiresAt,
        active: promo.active,
        stackableWithFullPayDiscount: promo.stackableWithFullPayDiscount,
      })
      .onConflictDoUpdate({
        target: promoCodes.id,
        set: {
          code: promo.code.trim().toUpperCase(),
          description: promo.description,
          discountType: promo.discountType,
          discountValue: promo.discountValue,
          currency: promo.currency || 'USD',
          scope: promo.appliesTo,
          minOrderCents: promo.minOrderCents,
          maxUses: promo.maxUses,
          usedCount: promo.usedCount,
          expiresAt: promo.expiresAt,
          active: promo.active,
          stackableWithFullPayDiscount: promo.stackableWithFullPayDiscount,
          updatedAt: new Date(),
        },
      })
      .returning();
    const row = rows[0];
    return {
      id: row.id,
      code: row.code,
      description: row.description,
      discountType: row.discountType as PromoCode['discountType'],
      discountValue: row.discountValue,
      currency: row.currency || 'USD',
      appliesTo: row.scope as PromoCode['appliesTo'],
      minOrderCents: row.minOrderCents,
      maxUses: row.maxUses,
      usedCount: row.usedCount,
      expiresAt: row.expiresAt,
      active: row.active,
      stackableWithFullPayDiscount: row.stackableWithFullPayDiscount,
      createdAt: row.createdAt.toISOString(),
    };
  } catch (error) {
    wrapDbError('upsertPromoCodeDb', error);
  }
}

export async function deletePromoCodeDb(id: string) {
  try {
    await db.delete(promoCodes).where(eq(promoCodes.id, id));
  } catch (error) {
    wrapDbError('deletePromoCodeDb', error);
  }
}

export async function incrementPromoRedemptionDb(code: string) {
  try {
    await db
      .update(promoCodes)
      .set({
        usedCount: sql`${promoCodes.usedCount} + 1`,
        updatedAt: new Date(),
      })
      .where(eq(promoCodes.code, code.trim().toUpperCase()));
  } catch (error) {
    wrapDbError('incrementPromoRedemptionDb', error);
  }
}

// ============================================================================
// JOURNAL POSTS (SORO + WORDPRESS + LOCAL)
// ============================================================================
function mapDbJournalPost(row: typeof journalPosts.$inferSelect): JournalPost {
  return {
    id: row.id,
    slug: row.slug,
    wpId: row.wpId ?? undefined,
    soroArticleId: row.soroArticleId ?? undefined,
    title: row.title,
    excerpt: row.excerpt,
    body: row.body,
    cover_image: row.coverImage ?? null,
    tags: (row.tagsJson as string[]) || [],
    category: row.category,
    metaDescription: row.metaDescription ?? undefined,
    focusKeyword: row.focusKeyword ?? undefined,
    status: row.status,
    source: row.source as JournalPost['source'],
    contentFormat: row.contentFormat as JournalPost['contentFormat'],
    readingTimeMinutes: row.readingTimeMinutes,
    authorName: row.authorName ?? undefined,
    published_at: row.publishedAt,
    created_at: row.createdAt.toISOString(),
    updated_at: row.updatedAt.toISOString(),
  };
}

export async function listJournalPostsDb(): Promise<JournalPost[]> {
  try {
    const rows = await db.select().from(journalPosts).orderBy(desc(journalPosts.publishedAt));
    return rows.map(mapDbJournalPost);
  } catch (error) {
    wrapDbError('listJournalPostsDb', error);
  }
}

export async function upsertJournalPostDb(post: JournalPost): Promise<JournalPost> {
  try {
    const existingById = await db
      .select({ id: journalPosts.id })
      .from(journalPosts)
      .where(eq(journalPosts.id, post.id))
      .limit(1);

    if (existingById.length > 0) {
      const updated = await db
        .update(journalPosts)
        .set({
          slug: post.slug,
          title: post.title,
          excerpt: post.excerpt,
          body: post.body,
          coverImage: post.cover_image ?? null,
          tagsJson: post.tags || [],
          category: post.category || 'Travel Journal',
          metaDescription: post.metaDescription ?? null,
          focusKeyword: post.focusKeyword ?? null,
          status: post.status || 'published',
          source: post.source || 'local',
          contentFormat: post.contentFormat || 'html',
          readingTimeMinutes: post.readingTimeMinutes || 4,
          authorName: post.authorName || 'Atlas Global Tours Editorial',
          publishedAt: post.published_at || new Date().toISOString(),
          updatedAt: new Date(),
        })
        .where(eq(journalPosts.id, post.id))
        .returning();
      return mapDbJournalPost(updated[0]);
    }

    const rows = await db
      .insert(journalPosts)
      .values({
        id: post.id,
        slug: post.slug,
        wpId: post.wpId ?? null,
        soroArticleId: post.soroArticleId ?? null,
        title: post.title,
        excerpt: post.excerpt,
        body: post.body,
        coverImage: post.cover_image ?? null,
        tagsJson: post.tags || [],
        category: post.category || 'Travel Journal',
        metaDescription: post.metaDescription ?? null,
        focusKeyword: post.focusKeyword ?? null,
        status: post.status || 'published',
        source: post.source || 'local',
        contentFormat: post.contentFormat || 'html',
        readingTimeMinutes: post.readingTimeMinutes || 4,
        authorName: post.authorName || 'Atlas Global Tours Editorial',
        publishedAt: post.published_at || new Date().toISOString(),
      })
      .onConflictDoUpdate({
        target: journalPosts.slug,
        set: {
          title: post.title,
          excerpt: post.excerpt,
          body: post.body,
          coverImage: post.cover_image ?? null,
          tagsJson: post.tags || [],
          category: post.category || 'Travel Journal',
          metaDescription: post.metaDescription ?? null,
          focusKeyword: post.focusKeyword ?? null,
          status: post.status || 'published',
          source: post.source || 'local',
          contentFormat: post.contentFormat || 'html',
          readingTimeMinutes: post.readingTimeMinutes || 4,
          authorName: post.authorName || 'Atlas Global Tours Editorial',
          publishedAt: post.published_at || new Date().toISOString(),
          updatedAt: new Date(),
        },
      })
      .returning();
    return mapDbJournalPost(rows[0]);
  } catch (error) {
    wrapDbError('upsertJournalPostDb', error);
  }
}

export async function deleteJournalPostDb(idOrSlug: string): Promise<boolean> {
  try {
    const deleted = await db
      .delete(journalPosts)
      .where(or(eq(journalPosts.id, idOrSlug), eq(journalPosts.slug, idOrSlug)))
      .returning({ id: journalPosts.id });
    return deleted.length > 0;
  } catch (error) {
    wrapDbError('deleteJournalPostDb', error);
  }
}

// ============================================================================
// MEDIA ASSETS (IMAGE LIBRARY)
// ============================================================================
export async function listMediaAssetsDb() {
  try {
    const rows = await db
      .select({
        id: mediaAssets.id,
        title: mediaAssets.title,
        category: mediaAssets.category,
        mimeType: mediaAssets.mimeType,
        byteSize: mediaAssets.byteSize,
        storageUrl: mediaAssets.storageUrl,
        altText: mediaAssets.altText,
        uploadedByUid: mediaAssets.uploadedByUid,
        createdAt: mediaAssets.createdAt,
      })
      .from(mediaAssets)
      .orderBy(desc(mediaAssets.createdAt));

    return rows.map((row) => ({
      ...row,
      createdAt: row.createdAt.toISOString(),
    }));
  } catch (error) {
    wrapDbError('listMediaAssetsDb', error);
  }
}

export async function getMediaAssetByIdDb(id: string) {
  try {
    const rows = await db.select().from(mediaAssets).where(eq(mediaAssets.id, id)).limit(1);
    return rows[0] || null;
  } catch (error) {
    wrapDbError('getMediaAssetByIdDb', error);
  }
}

export async function createMediaAssetDb(input: {
  id: string;
  title: string;
  category: string;
  mimeType: string;
  byteSize: number;
  storageUrl: string;
  dataBase64?: string | null;
  altText?: string | null;
  uploadedByUid?: string | null;
}) {
  try {
    const rows = await db
      .insert(mediaAssets)
      .values({
        id: input.id,
        title: input.title,
        category: input.category,
        mimeType: input.mimeType,
        byteSize: input.byteSize,
        storageUrl: input.storageUrl,
        dataBase64: input.dataBase64 || null,
        altText: input.altText || null,
        uploadedByUid: input.uploadedByUid || null,
      })
      .returning({
        id: mediaAssets.id,
        title: mediaAssets.title,
        category: mediaAssets.category,
        mimeType: mediaAssets.mimeType,
        byteSize: mediaAssets.byteSize,
        storageUrl: mediaAssets.storageUrl,
        altText: mediaAssets.altText,
        uploadedByUid: mediaAssets.uploadedByUid,
        createdAt: mediaAssets.createdAt,
      });
    return {
      ...rows[0],
      createdAt: rows[0].createdAt.toISOString(),
    };
  } catch (error) {
    wrapDbError('createMediaAssetDb', error);
  }
}

export async function deleteMediaAssetDb(id: string) {
  try {
    await db.delete(mediaAssets).where(eq(mediaAssets.id, id));
  } catch (error) {
    wrapDbError('deleteMediaAssetDb', error);
  }
}

// ============================================================================
// APP SETTINGS (KEY/VALUE JSON FOR PERSISTENT BACKEND CONFIG)
// ============================================================================
export async function getAppSettingDb<T = Record<string, unknown>>(key: string): Promise<T | null> {
  try {
    const rows = await db.select().from(appSettings).where(eq(appSettings.key, key)).limit(1);
    return rows[0] ? (rows[0].dataJson as T) : null;
  } catch (error) {
    wrapDbError('getAppSettingDb', error);
  }
}

export async function saveAppSettingDb(key: string, data: Record<string, unknown>) {
  try {
    await db
      .insert(appSettings)
      .values({ key, dataJson: data, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: appSettings.key,
        set: { dataJson: data, updatedAt: new Date() },
      });
  } catch (error) {
    wrapDbError('saveAppSettingDb', error);
  }
}

export async function deleteAppSettingDb(key: string) {
  try {
    await db.delete(appSettings).where(eq(appSettings.key, key));
  } catch (error) {
    wrapDbError('deleteAppSettingDb', error);
  }
}
