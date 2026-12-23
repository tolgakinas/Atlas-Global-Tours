/**
 * Accounts on Firebase: Firebase Authentication (Email/Password and Google)
 * for identity, Cloud Firestore `users/{uid}` for the profile, role and the
 * Master Admin approval workflow.
 *
 * Runs entirely in the browser (no Express API), so sign-in, registration and
 * the admin approval queue work on the static deployment as well. Every write
 * here is checked by firestore.rules: a user can only create their own
 * least-privilege profile; only admins change roles or approval status.
 *
 * Document shape (users/{uid}):
 *   uid, email, displayName, phone?, country?, photoURL?,
 *   role            'traveller' | 'advisor' | 'operations' | 'admin'
 *   requestedRole   role asked for at registration (null for Google sign-ups)
 *   approvalStatus  'pending' | 'approved' | 'rejected'
 *   registrationProfile?  portal-specific registration answers
 *   rejectionReason?, reviewedByUid?, reviewedAt?
 *   createdAt, updatedAt  (server timestamps)
 */
import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  reauthenticateWithCredential,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import { apiFetchJson } from '../utils/apiClient';
import { auth, BOOTSTRAPPED_ADMIN_EMAIL, db, googleProvider } from '../firebase';

export type AccountRole = 'traveller' | 'advisor' | 'operations' | 'admin';
export type AccountApprovalStatus = 'pending' | 'approved' | 'rejected';
export type AccountPortal = 'traveller' | 'operations' | 'advisor' | 'admin';

export interface AccountRecord {
  uid: string;
  email: string;
  displayName: string | null;
  phone: string | null;
  country: string | null;
  photoUrl: string | null;
  role: AccountRole;
  requestedRole: AccountRole | null;
  approvalStatus: AccountApprovalStatus;
  registrationProfile: Record<string, string> | null;
  rejectionReason: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

export interface RegisterInput {
  email: string;
  /** Advisors get theirs by email once they are approved. */
  password?: string;
  fullName: string;
  phone: string;
  country?: string;
  requestedRole: 'traveller' | 'operations' | 'advisor';
  registrationProfile?: Record<string, string | undefined>;
}

export type AccountResult =
  | { ok: true; account: AccountRecord }
  | { ok: false; error: string; approvalStatus?: AccountApprovalStatus; needsVerification?: boolean };

const USERS = 'users';
const ROLES: AccountRole[] = ['traveller', 'advisor', 'operations', 'admin'];

function isBootstrapAdmin(user: Pick<FirebaseUser, 'email' | 'emailVerified'>): boolean {
  return Boolean(user.emailVerified && user.email && user.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL);
}

function iso(value: unknown): string | null {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === 'string') return value;
  return null;
}

function str(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value : null;
}

function role(value: unknown): AccountRole | null {
  return ROLES.includes(value as AccountRole) ? (value as AccountRole) : null;
}

function toRecord(uid: string, data: Record<string, unknown>): AccountRecord {
  const profile = data.registrationProfile;
  return {
    uid,
    email: String(data.email || ''),
    displayName: str(data.displayName),
    phone: str(data.phone),
    country: str(data.country),
    photoUrl: str(data.photoURL),
    role: role(data.role) || 'traveller',
    requestedRole: role(data.requestedRole),
    approvalStatus:
      data.approvalStatus === 'approved' || data.approvalStatus === 'rejected' ? data.approvalStatus : 'pending',
    registrationProfile:
      profile && typeof profile === 'object' ? (profile as Record<string, string>) : null,
    rejectionReason: str(data.rejectionReason),
    reviewedAt: iso(data.reviewedAt),
    createdAt: iso(data.createdAt) || new Date().toISOString(),
  };
}

/** Registration answers allowed by firestore.rules, with their maximum lengths. */
const PROFILE_LIMITS: Record<string, number> = {
  emergencyContactName: 120,
  emergencyContactPhone: 40,
  passportCountry: 80,
  travelInterests: 1000,
  dietaryNotes: 1000,
  department: 120,
  jobTitle: 120,
  baseCity: 120,
  employeeCode: 60,
  experienceNotes: 1000,
  agencyName: 160,
  iataClia: 60,
  website: 300,
  yearsExperience: 40,
  specialization: 300,
};

/** Keeps known, non-empty registration answers, trimmed to the rules' limits. */
function cleanProfile(input?: Record<string, string | undefined>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(input || {})) {
    const max = PROFILE_LIMITS[key];
    if (max && typeof value === 'string' && value.trim()) out[key] = value.trim().slice(0, max);
  }
  return out;
}

/** The signed-in user's profile, or null if it does not exist yet. */
export async function getAccount(uid: string): Promise<AccountRecord | null> {
  const snap = await getDoc(doc(db, USERS, uid));
  return snap.exists() ? toRecord(uid, snap.data()) : null;
}

/**
 * Profile for a Firebase user, creating it on first sign-in. Google accounts
 * are approved travellers straight away (the bootstrap admin is an approved
 * admin); email registrations are created by registerWithEmail instead.
 */
const pendingEnsures = new Map<string, Promise<AccountRecord>>();

export function ensureAccount(user: FirebaseUser): Promise<AccountRecord> {
  // Sign-in and the auth-state listener can both ask at once: share one request
  // so the first-sign-in profile is created exactly once.
  let pending = pendingEnsures.get(user.uid);
  if (!pending) {
    pending = loadOrCreateAccount(user).finally(() => pendingEnsures.delete(user.uid));
    pendingEnsures.set(user.uid, pending);
  }
  return pending;
}

async function loadOrCreateAccount(user: FirebaseUser): Promise<AccountRecord> {
  const existing = await getAccount(user.uid);
  if (existing) {
    // The bootstrap admin always resolves to admin, even on an older profile.
    return isBootstrapAdmin(user) ? { ...existing, role: 'admin', approvalStatus: 'approved' } : existing;
  }
  const admin = isBootstrapAdmin(user);
  // Google accounts are approved travellers at once; an email account that has
  // no profile yet (created outside the registration form) waits for approval.
  const viaGoogle = user.providerData.some((p) => p.providerId === 'google.com');
  const data: Record<string, unknown> = {
    uid: user.uid,
    email: (user.email || '').toLowerCase(),
    displayName: (user.displayName || user.email?.split('@')[0] || 'Traveler').slice(0, 120),
    role: admin ? 'admin' : 'traveller',
    requestedRole: null,
    approvalStatus: admin || viaGoogle ? 'approved' : 'pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (user.photoURL) data.photoURL = user.photoURL.slice(0, 500);
  await setDoc(doc(db, USERS, user.uid), data);
  return toRecord(user.uid, { ...data, createdAt: new Date().toISOString() });
}

/** Rejects accounts that are not approved or lack the portal's role; signs them out. */
async function checkAccess(account: AccountRecord, portal?: AccountPortal): Promise<AccountResult> {
  const fail = async (error: string, approvalStatus?: AccountApprovalStatus): Promise<AccountResult> => {
    await signOut(auth).catch(() => {});
    return { ok: false, error, approvalStatus };
  };
  if (account.approvalStatus === 'pending') {
    return fail(
      'Your account registration is pending Master Admin approval. You will be able to sign in once an administrator approves your request.',
      'pending'
    );
  }
  if (account.approvalStatus === 'rejected') {
    return fail(
      account.rejectionReason
        ? `Your registration request was declined: ${account.rejectionReason}`
        : 'Your registration request was declined by an administrator.',
      'rejected'
    );
  }
  if (portal === 'operations' && account.role !== 'operations' && account.role !== 'admin') {
    return fail('This account does not have Operations Department access.');
  }
  if (portal === 'advisor' && account.role !== 'advisor' && account.role !== 'admin') {
    return fail('This account does not have Travel Advisor portal access.');
  }
  if (portal === 'admin' && account.role !== 'admin') {
    return fail('Master Cockpit access is restricted strictly to Admin accounts.');
  }
  return { ok: true, account };
}

function authErrorMessage(error: unknown, fallback: string): string {
  const code = (error as { code?: string })?.code || '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
    case 'auth/invalid-email':
      return 'Incorrect email or password.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Sign in instead, or reset your password.';
    case 'auth/weak-password':
      return 'Please choose a stronger password (at least 8 characters).';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a few minutes and try again.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Sign-in was cancelled.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the sign-in window. Allow pop-ups for this site and try again.';
    case 'auth/unauthorized-domain':
      return 'Sign-in is not enabled on this web address yet. Please use atlasglobaltours.com.';
    case 'auth/network-request-failed':
      return 'Network error. Check your connection and try again.';
    default:
      return fallback;
  }
}

/** Google sign-in (popup); creates the profile on first use. */
export async function signInWithGoogleAccount(portal?: AccountPortal): Promise<AccountResult> {
  try {
    const { user } = await signInWithPopup(auth, googleProvider);
    return checkAccess(await ensureAccount(user), portal);
  } catch (error) {
    return { ok: false, error: authErrorMessage(error, 'Google sign-in failed. Please try again.') };
  }
}

/** Email + password sign-in. Requires a verified email and an approved account. */
export async function signInWithEmail(email: string, password: string, portal?: AccountPortal): Promise<AccountResult> {
  try {
    const { user } = await signInWithEmailAndPassword(auth, email.trim(), password);
    if (!user.emailVerified) {
      await sendEmailVerification(user).catch(() => {});
      await signOut(auth).catch(() => {});
      return {
        ok: false,
        needsVerification: true,
        error: `Please verify your email address first. We've sent a new verification link to ${user.email}.`,
      };
    }
    const account = await getAccount(user.uid);
    if (!account) return checkAccess(await ensureAccount(user), portal);
    return checkAccess(isBootstrapAdmin(user) ? { ...account, role: 'admin', approvalStatus: 'approved' } : account, portal);
  } catch (error) {
    return { ok: false, error: authErrorMessage(error, 'Sign-in failed. Please try again.') };
  }
}

/**
 * Creates the Firebase account, sends the verification email and stores the
 * profile as pending approval (least-privilege traveller role until a Master
 * Admin approves the requested role). Leaves the user signed out.
 */
export async function registerWithEmail(
  input: RegisterInput
): Promise<{ ok: true; pendingApproval: boolean; message: string } | { ok: false; error: string }> {
  const email = input.email.trim().toLowerCase();
  const fullName = input.fullName.trim().slice(0, 120);
  if (fullName.length < 2) return { ok: false, error: 'Full name is required.' };
  const advisor = input.requestedRole === 'advisor';
  const password = advisor ? oneTimePassword() : input.password || '';
  if (password.length < 8 || password.length > 128) {
    return { ok: false, error: 'Password must be between 8 and 128 characters.' };
  }
  if (input.phone.trim().length < 6) return { ok: false, error: 'A valid phone number is required.' };

  try {
    const { user } = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(user, { displayName: fullName }).catch(() => {});
    // Even the bootstrap admin registers as a pending traveller; their admin
    // role comes from the verified-email override in ensureAccount/signInWithEmail.
    const admin = email === BOOTSTRAPPED_ADMIN_EMAIL;
    const profile = cleanProfile(input.registrationProfile);
    const data: Record<string, unknown> = {
      uid: user.uid,
      email,
      displayName: fullName,
      phone: input.phone.trim().slice(0, 40),
      role: 'traveller',
      requestedRole: input.requestedRole,
      approvalStatus: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (input.country?.trim()) data.country = input.country.trim().slice(0, 80);
    if (Object.keys(profile).length) data.registrationProfile = profile;
    await setDoc(doc(db, USERS, user.uid), data);
    await sendEmailVerification(user).catch(() => {});
    // Emails the applicant, and lets the server replace the password on approval.
    if (advisor) {
      const token = await user.getIdToken();
      await fetch('/api/db/accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Atlas-Auth': token },
        body: JSON.stringify({ secret: password }),
      }).catch(() => {});
    }
    await signOut(auth).catch(() => {});
    if (advisor) {
      return {
        ok: true,
        pendingApproval: true,
        message: `We are reviewing your application. Please open the link we sent to ${email} to confirm your address. Once we approve you, we will email you your username and password.`,
      };
    }
    return {
      ok: true,
      pendingApproval: !admin,
      message: admin
        ? `Account created. Check ${email} for a verification link, then sign in.`
        : input.requestedRole === 'traveller'
          ? `Registration submitted! Check ${email} for a verification link. Your account will be activated once our team approves it.`
          : `Registration submitted! Check ${email} for a verification link. Your account will be activated once a Master Admin approves it.`,
    };
  } catch (error) {
    return { ok: false, error: authErrorMessage(error, 'Could not submit registration. Please verify your details.') };
  }
}

/** A password nobody sees; it is replaced when the application is approved. */
function oneTimePassword(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(20)), (n) => n.toString(16).padStart(2, '0')).join('') + 'Aa1';
}

export async function changePassword(current: string, next: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const user = auth.currentUser;
  if (!user?.email) return { ok: false, error: 'Please sign in again first.' };
  try {
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, current));
  } catch (error) {
    const wrong = ['auth/wrong-password', 'auth/invalid-credential'].includes((error as { code?: string })?.code || '');
    return { ok: false, error: wrong ? 'The current password is not right.' : authErrorMessage(error, 'The password could not be changed. Please try again.') };
  }
  try {
    await updatePassword(user, next);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: authErrorMessage(error, 'The password could not be changed. Please try again.') };
  }
}

export async function sendPasswordReset(email: string): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    await sendPasswordResetEmail(auth, email.trim());
    return { ok: true };
  } catch (error) {
    const code = (error as { code?: string })?.code;
    // Don't reveal whether an account exists.
    if (code === 'auth/user-not-found') return { ok: true };
    return { ok: false, error: authErrorMessage(error, 'Could not send the reset email. Please try again.') };
  }
}

// ---------------------------------------------------------------------------
// Master Admin: team directory and approvals (admin-only by firestore.rules)
// ---------------------------------------------------------------------------

export async function listAccounts(): Promise<AccountRecord[]> {
  const snap = await getDocs(query(collection(db, USERS), orderBy('createdAt', 'desc')));
  return snap.docs.map((d) => toRecord(d.id, d.data()));
}

export async function setAccountRole(uid: string, nextRole: AccountRole): Promise<AccountRecord> {
  const ref = doc(db, USERS, uid);
  await updateDoc(ref, { role: nextRole, updatedAt: serverTimestamp() });
  const updated = await getAccount(uid);
  if (!updated) throw new Error('Account not found.');
  return updated;
}

/** Emails an approved advisor how to sign in, with a new password if they never chose one. */
export async function emailAdvisorAccess(uid: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await apiFetchJson<{ ok?: boolean; error?: string }>('/api/db/accounts', { method: 'POST', body: { uid } });
    return res.ok && res.data.ok ? { ok: true } : { ok: false, error: res.data.error || 'The sign-in email could not be sent.' };
  } catch {
    return { ok: false, error: 'The sign-in email could not be sent. Please check your connection.' };
  }
}

/** Also emails an advisor their sign-in when they are approved; `emailError` says if that failed. */
export async function reviewAccount(
  uid: string,
  approvalStatus: AccountApprovalStatus,
  assignedRole?: AccountRole,
  rejectionReason?: string
): Promise<AccountRecord & { emailError?: string }> {
  const current = await getAccount(uid);
  if (!current) throw new Error('Account not found.');
  const nextRole =
    approvalStatus === 'approved'
      ? assignedRole || current.requestedRole || current.role
      : assignedRole || current.role;
  await updateDoc(doc(db, USERS, uid), {
    approvalStatus,
    role: nextRole,
    rejectionReason: approvalStatus === 'rejected' ? (rejectionReason || '').trim().slice(0, 500) : '',
    reviewedByUid: auth.currentUser?.uid || '',
    reviewedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  const updated = await getAccount(uid);
  if (!updated) throw new Error('Account not found.');
  if (updated.approvalStatus === 'approved' && updated.role === 'advisor' && current.approvalStatus !== 'approved') {
    const sent = await emailAdvisorAccess(uid);
    if (!sent.ok) return { ...updated, emailError: sent.error };
  }
  return updated;
}

/**
 * The signed-in Firebase user's account (with the bootstrap-admin override),
 * or null when nobody is signed in. Used where no Express API is available
 * (static hosting) to decide portal access on the client.
 */
export async function getCurrentAccount(): Promise<AccountRecord | null> {
  const user = auth.currentUser;
  if (!user) return null;
  try {
    return await ensureAccount(user);
  } catch {
    return null;
  }
}

/** True when a fetch reached the Express API (a JSON answer), false on static hosting. */
export function isApiResponse(res: Response | null): res is Response {
  return Boolean(res && (res.headers.get('content-type') || '').includes('application/json'));
}
