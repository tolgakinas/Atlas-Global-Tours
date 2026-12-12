import crypto from 'crypto';
import { desc, eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import { users } from './schema.ts';

export type DbUserRole = 'traveller' | 'advisor' | 'operations' | 'admin';
export type DbApprovalStatus = 'pending' | 'approved' | 'rejected';

export interface RegistrationProfile {
  // Traveller fields
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  passportCountry?: string;
  travelInterests?: string;
  dietaryNotes?: string;
  // Operations fields
  department?: string;
  jobTitle?: string;
  baseCity?: string;
  employeeCode?: string;
  experienceNotes?: string;
  // Advisor fields
  agencyName?: string;
  iataClia?: string;
  website?: string;
  yearsExperience?: string;
  specialization?: string;
}

const BOOTSTRAP_ADMIN_EMAILS = new Set(['tolgakinas@gmail.com']);

export interface SyncedUserRecord {
  id: number;
  uid: string;
  email: string;
  displayName: string | null;
  phone: string | null;
  country: string | null;
  photoUrl: string | null;
  role: DbUserRole;
  requestedRole: DbUserRole | null;
  approvalStatus: DbApprovalStatus;
  registrationProfile: RegistrationProfile | null;
  reviewedByUid: string | null;
  reviewedAt: Date | null;
  rejectionReason: string | null;
  createdAt: Date;
  updatedAt: Date;
}

function normalizeRole(role?: string | null): DbUserRole {
  if (role === 'admin' || role === 'operations' || role === 'advisor') {
    return role;
  }
  return 'traveller';
}

function normalizeOptionalRole(role?: string | null): DbUserRole | null {
  if (role === 'admin' || role === 'operations' || role === 'advisor' || role === 'traveller') {
    return role;
  }
  return null;
}

function normalizeApprovalStatus(status?: string | null): DbApprovalStatus {
  if (status === 'pending' || status === 'rejected') {
    return status;
  }
  return 'approved';
}

function toSyncedUser(row: typeof users.$inferSelect): SyncedUserRecord {
  return {
    id: row.id,
    uid: row.uid,
    email: row.email,
    displayName: row.displayName,
    phone: row.phone,
    country: row.country,
    photoUrl: row.photoUrl,
    role: normalizeRole(row.role),
    requestedRole: normalizeOptionalRole(row.requestedRole),
    approvalStatus: normalizeApprovalStatus(row.approvalStatus),
    registrationProfile:
      row.registrationProfileJson && typeof row.registrationProfileJson === 'object'
        ? (row.registrationProfileJson as RegistrationProfile)
        : null,
    reviewedByUid: row.reviewedByUid,
    reviewedAt: row.reviewedAt,
    rejectionReason: row.rejectionReason,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function hashUserPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${hash}`;
}

export function verifyUserPassword(password: string, storedHash: string | null): boolean {
  if (!storedHash || !storedHash.startsWith('scrypt:')) return false;
  const parts = storedHash.split(':');
  if (parts.length !== 3) return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export async function getUserByUid(uid: string): Promise<SyncedUserRecord | null> {
  try {
    const rows = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (!rows.length) return null;
    return toSyncedUser(rows[0]);
  } catch (error) {
    console.error('[DB] getUserByUid failed:', error);
    return null;
  }
}

export async function getUserByEmailWithPassword(
  email: string
): Promise<{ user: SyncedUserRecord; passwordHash: string | null } | null> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail) return null;
  try {
    const rows = await db
      .select()
      .from(users)
      .where(sql`lower(${users.email}) = ${cleanEmail}`)
      .limit(1);
    if (!rows.length) return null;
    return {
      user: toSyncedUser(rows[0]),
      passwordHash: rows[0].passwordHash,
    };
  } catch (error) {
    console.error('[DB] getUserByEmailWithPassword failed:', error);
    return null;
  }
}

export async function registerPendingUser(params: {
  email: string;
  password: string;
  displayName: string;
  phone: string;
  country?: string;
  requestedRole: 'traveller' | 'operations' | 'advisor';
  registrationProfile?: RegistrationProfile;
}): Promise<{ ok: true; user: SyncedUserRecord } | { ok: false; code: 'EMAIL_EXISTS'; error: string }> {
  const cleanEmail = params.email.trim().toLowerCase();
  const existing = await getUserByEmailWithPassword(cleanEmail);
  if (existing) {
    return {
      ok: false,
      code: 'EMAIL_EXISTS',
      error:
        existing.user.approvalStatus === 'pending'
          ? 'An application with this email is already awaiting Admin approval.'
          : 'An account with this email already exists. Please sign in instead.',
    };
  }

  const uid = `reg_${crypto.randomBytes(12).toString('hex')}`;
  const passwordHash = hashUserPassword(params.password);
  const isBootstrapAdmin = BOOTSTRAP_ADMIN_EMAILS.has(cleanEmail);

  const inserted = await db
    .insert(users)
    .values({
      uid,
      email: cleanEmail,
      displayName: params.displayName.trim().slice(0, 120),
      phone: params.phone.trim().slice(0, 40),
      country: params.country ? params.country.trim().slice(0, 80) : null,
      passwordHash,
      // Always store least-privilege 'traveller' role until Master Admin approves
      role: isBootstrapAdmin ? 'admin' : 'traveller',
      requestedRole: params.requestedRole,
      approvalStatus: isBootstrapAdmin ? 'approved' : 'pending',
      registrationProfileJson: params.registrationProfile || null,
    })
    .returning();

  return {
    ok: true,
    user: toSyncedUser(inserted[0]),
  };
}

export async function getOrCreateUser(params: {
  uid: string;
  email: string;
  displayName?: string | null;
  photoUrl?: string | null;
}): Promise<SyncedUserRecord> {
  const cleanEmail = params.email.trim().toLowerCase();
  const isBootstrapAdmin = BOOTSTRAP_ADMIN_EMAILS.has(cleanEmail);

  try {
    const existingByUid = await db
      .select()
      .from(users)
      .where(eq(users.uid, params.uid))
      .limit(1);

    const existing =
      existingByUid.length > 0
        ? existingByUid
        : await db
            .select()
            .from(users)
            .where(sql`lower(${users.email}) = ${cleanEmail}`)
            .limit(1);

    if (existing.length > 0) {
      const current = existing[0];
      const nextRole: DbUserRole = isBootstrapAdmin ? 'admin' : normalizeRole(current.role);
      const nextStatus: DbApprovalStatus = isBootstrapAdmin
        ? 'approved'
        : normalizeApprovalStatus(current.approvalStatus);

      const updated = await db
        .update(users)
        .set({
          email: cleanEmail || current.email,
          displayName: current.displayName || params.displayName || current.displayName,
          photoUrl: params.photoUrl || current.photoUrl,
          role: nextRole,
          approvalStatus: nextStatus,
          updatedAt: new Date(),
        })
        .where(eq(users.id, current.id))
        .returning();

      return toSyncedUser(updated[0] || current);
    }

    const inserted = await db
      .insert(users)
      .values({
        uid: params.uid,
        email: cleanEmail,
        displayName: params.displayName || cleanEmail.split('@')[0] || 'Traveler',
        photoUrl: params.photoUrl || null,
        role: isBootstrapAdmin ? 'admin' : 'traveller',
        approvalStatus: 'approved',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: cleanEmail,
          displayName: params.displayName || undefined,
          photoUrl: params.photoUrl || undefined,
          updatedAt: new Date(),
        },
      })
      .returning();

    return toSyncedUser(inserted[0]);
  } catch (error) {
    console.error('[DB] getOrCreateUser failed:', error);
    throw new Error('Unable to synchronize user profile.', { cause: error });
  }
}

export async function updateUserProfile(
  uid: string,
  updates: { displayName?: string; phone?: string; country?: string }
): Promise<SyncedUserRecord | null> {
  try {
    const patch: Partial<typeof users.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (typeof updates.displayName === 'string' && updates.displayName.trim()) {
      patch.displayName = updates.displayName.trim().slice(0, 120);
    }
    if (typeof updates.phone === 'string') {
      patch.phone = updates.phone.trim().slice(0, 40);
    }
    if (typeof updates.country === 'string') {
      patch.country = updates.country.trim().slice(0, 80);
    }

    const updated = await db
      .update(users)
      .set(patch)
      .where(eq(users.uid, uid))
      .returning();

    if (!updated.length) return null;
    return toSyncedUser(updated[0]);
  } catch (error) {
    console.error('[DB] updateUserProfile failed:', error);
    throw new Error('Unable to update user profile.', { cause: error });
  }
}

export async function listAllUsers(): Promise<SyncedUserRecord[]> {
  try {
    const rows = await db.select().from(users).orderBy(desc(users.createdAt));
    return rows.map(toSyncedUser);
  } catch (error) {
    console.error('[DB] listAllUsers failed:', error);
    throw new Error('Unable to fetch users.', { cause: error });
  }
}

export async function setUserRoleByUid(
  uid: string,
  role: DbUserRole
): Promise<SyncedUserRecord | null> {
  try {
    const updated = await db
      .update(users)
      .set({ role, updatedAt: new Date() })
      .where(eq(users.uid, uid))
      .returning();

    if (!updated.length) return null;
    return toSyncedUser(updated[0]);
  } catch (error) {
    console.error('[DB] setUserRoleByUid failed:', error);
    throw new Error('Unable to update user role.', { cause: error });
  }
}

export async function reviewUserApprovalByUid(params: {
  uid: string;
  approvalStatus: DbApprovalStatus;
  assignedRole?: DbUserRole;
  reviewedByUid?: string | null;
  rejectionReason?: string | null;
}): Promise<SyncedUserRecord | null> {
  try {
    const existing = await db.select().from(users).where(eq(users.uid, params.uid)).limit(1);
    if (!existing.length) return null;
    const current = existing[0];

    const resolvedRole: DbUserRole =
      params.approvalStatus === 'approved'
        ? params.assignedRole || normalizeOptionalRole(current.requestedRole) || normalizeRole(current.role)
        : params.assignedRole || normalizeRole(current.role);

    const updated = await db
      .update(users)
      .set({
        approvalStatus: params.approvalStatus,
        role: resolvedRole,
        reviewedByUid: params.reviewedByUid || null,
        reviewedAt: new Date(),
        rejectionReason:
          params.approvalStatus === 'rejected'
            ? (params.rejectionReason || '').trim().slice(0, 300) || null
            : null,
        updatedAt: new Date(),
      })
      .where(eq(users.uid, params.uid))
      .returning();

    if (!updated.length) return null;
    return toSyncedUser(updated[0]);
  } catch (error) {
    console.error('[DB] reviewUserApprovalByUid failed:', error);
    throw new Error('Unable to review account approval.', { cause: error });
  }
}
