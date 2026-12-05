import type { NextFunction, Request, Response } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from '../lib/firebase-admin.ts';
import {
  getOrCreateUser,
  getUserByUid,
  type SyncedUserRecord,
} from '../db/users.ts';
import {
  isUserSessionToken,
  verifyUserSessionToken,
} from '../lib/userTokens.ts';

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  dbUser?: SyncedUserRecord;
}

/**
 * Resolves either:
 * 1. A server-signed registered user Bearer token (`ag_usr.*`) verified against Cloud SQL
 * 2. A Firebase Google ID token verified via firebase-admin and synchronized with Cloud SQL
 *
 * Returns the live user record ONLY when `approvalStatus === 'approved'`.
 */
export async function tryAuthenticateFirebaseRequest(
  req: AuthRequest
): Promise<SyncedUserRecord | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }

  const token = authHeader.slice(7).trim();
  if (!token) return null;

  // Path 1: Registered Email/Password Signed User Token
  if (isUserSessionToken(token)) {
    const parsed = verifyUserSessionToken(token);
    if (!parsed) return null;
    const dbUser = await getUserByUid(parsed.uid);
    if (!dbUser || dbUser.approvalStatus !== 'approved') return null;
    req.dbUser = dbUser;
    return dbUser;
  }

  // Path 2: Firebase Google ID Token
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.user = decoded;
    const dbUser = await getOrCreateUser({
      uid: decoded.uid,
      email: decoded.email || `${decoded.uid}@users.atlasglobaltours.com`,
      displayName: typeof decoded.name === 'string' ? decoded.name : null,
      photoUrl: typeof decoded.picture === 'string' ? decoded.picture : null,
    });
    if (dbUser.approvalStatus !== 'approved') {
      return null;
    }
    req.dbUser = dbUser;
    return dbUser;
  } catch {
    return null;
  }
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ ok: false, error: 'Unauthorized: Missing sign-in token.' });
    return;
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    res.status(401).json({ ok: false, error: 'Unauthorized: Missing sign-in token.' });
    return;
  }

  // Path 1: Registered Email/Password Signed User Token
  if (isUserSessionToken(token)) {
    const parsed = verifyUserSessionToken(token);
    if (!parsed) {
      res.status(401).json({ ok: false, error: 'Unauthorized: Invalid or expired session.' });
      return;
    }
    const dbUser = await getUserByUid(parsed.uid);
    if (!dbUser) {
      res.status(401).json({ ok: false, error: 'Unauthorized: Account not found.' });
      return;
    }
    if (dbUser.approvalStatus !== 'approved') {
      res.status(403).json({
        ok: false,
        approvalStatus: dbUser.approvalStatus,
        error:
          dbUser.approvalStatus === 'pending'
            ? 'Your account is awaiting Master Admin approval.'
            : 'Your account access has been declined or suspended.',
      });
      return;
    }
    req.dbUser = dbUser;
    next();
    return;
  }

  // Path 2: Firebase Google ID Token
  try {
    const decodedToken = await adminAuth.verifyIdToken(token);
    req.user = decodedToken;
    const dbUser = await getOrCreateUser({
      uid: decodedToken.uid,
      email: decodedToken.email || `${decodedToken.uid}@users.atlasglobaltours.com`,
      displayName: typeof decodedToken.name === 'string' ? decodedToken.name : null,
      photoUrl: typeof decodedToken.picture === 'string' ? decodedToken.picture : null,
    });
    if (dbUser.approvalStatus !== 'approved') {
      res.status(403).json({
        ok: false,
        approvalStatus: dbUser.approvalStatus,
        error:
          dbUser.approvalStatus === 'pending'
            ? 'Your account is awaiting Master Admin approval.'
            : 'Your account access has been declined or suspended.',
      });
      return;
    }
    req.dbUser = dbUser;
    next();
  } catch (error) {
    console.error('[Auth] Error verifying Firebase ID token:', error instanceof Error ? error.message : 'Invalid token');
    res.status(401).json({ ok: false, error: 'Unauthorized: Invalid or expired session.' });
  }
};

export const optionalAuth = async (
  req: AuthRequest,
  _res: Response,
  next: NextFunction
): Promise<void> => {
  await tryAuthenticateFirebaseRequest(req);
  next();
};

export const requireStaffRole = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  if (!req.dbUser) {
    const authed = await tryAuthenticateFirebaseRequest(req);
    if (!authed) {
      res.status(401).json({ ok: false, error: 'Staff sign-in required.' });
      return;
    }
  }

  if (
    req.dbUser?.approvalStatus !== 'approved' ||
    (req.dbUser?.role !== 'admin' && req.dbUser?.role !== 'operations')
  ) {
    res.status(403).json({ ok: false, error: 'Forbidden: Approved Operations or Admin access required.' });
    return;
  }
  next();
};

export const requireAdminRole = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  if (!req.dbUser) {
    const authed = await tryAuthenticateFirebaseRequest(req);
    if (!authed) {
      res.status(401).json({ ok: false, error: 'Admin sign-in required.' });
      return;
    }
  }

  if (req.dbUser?.approvalStatus !== 'approved' || req.dbUser?.role !== 'admin') {
    res.status(403).json({ ok: false, error: 'Forbidden: Approved Admin privileges required.' });
    return;
  }
  next();
};
