
/**
 * In-memory staff session store (Master Cockpit Admin & Operations Department).
 * Tokens are kept strictly in JavaScript memory (never written to localStorage or sessionStorage).
 */
let activePasscodeToken: string | null = null;
let activePasscodeExpiresAt = 0;

let activeOpsToken: string | null = null;
let activeOpsExpiresAt = 0;

let activeUserToken: string | null = null;
let activeUserExpiresAt = 0;

export function setAdminSessionToken(token: string, expiresAt: number): void {
  activePasscodeToken = token;
  activePasscodeExpiresAt = expiresAt;
}

export function getAdminSessionToken(): string | null {
  if (!activePasscodeToken) return null;
  if (activePasscodeExpiresAt > 0 && Date.now() >= activePasscodeExpiresAt - 15_000) {
    activePasscodeToken = null;
    activePasscodeExpiresAt = 0;
    return null;
  }
  return activePasscodeToken;
}

export function getAdminSessionExpiry(): number | null {
  return activePasscodeToken && activePasscodeExpiresAt > Date.now()
    ? activePasscodeExpiresAt
    : null;
}

export async function clearAdminSessionToken(): Promise<void> {
  const tokenToRevoke = activePasscodeToken;
  activePasscodeToken = null;
  activePasscodeExpiresAt = 0;

  if (tokenToRevoke) {
    try {
      await fetch('/api/admin/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenToRevoke}` },
      });
    } catch {
      // Best-effort revocation
    }
  }
}

export function setOpsSessionToken(token: string, expiresAt: number): void {
  activeOpsToken = token;
  activeOpsExpiresAt = expiresAt;
}

export function getOpsSessionToken(): string | null {
  if (!activeOpsToken) return null;
  if (activeOpsExpiresAt > 0 && Date.now() >= activeOpsExpiresAt - 15_000) {
    activeOpsToken = null;
    activeOpsExpiresAt = 0;
    return null;
  }
  return activeOpsToken;
}

export function getOpsSessionExpiry(): number | null {
  return activeOpsToken && activeOpsExpiresAt > Date.now()
    ? activeOpsExpiresAt
    : null;
}

export async function clearOpsSessionToken(): Promise<void> {
  const tokenToRevoke = activeOpsToken;
  activeOpsToken = null;
  activeOpsExpiresAt = 0;

  if (tokenToRevoke) {
    try {
      await fetch('/api/ops/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenToRevoke}` },
      });
    } catch {
      // Best-effort revocation
    }
  }
}

export function setUserSessionToken(token: string, expiresAt: number): void {
  activeUserToken = token;
  activeUserExpiresAt = expiresAt;
}

export function getUserSessionToken(): string | null {
  if (!activeUserToken) return null;
  if (activeUserExpiresAt > 0 && Date.now() >= activeUserExpiresAt - 15_000) {
    activeUserToken = null;
    activeUserExpiresAt = 0;
    return null;
  }
  return activeUserToken;
}

export async function clearUserSessionToken(): Promise<void> {
  const tokenToRevoke = activeUserToken;
  activeUserToken = null;
  activeUserExpiresAt = 0;

  if (tokenToRevoke) {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenToRevoke}` },
      });
    } catch {
      // Best-effort revocation
    }
  }
}

/**
 * Resolves the highest-privilege Bearer token available in memory:
 * 1. Active Master Cockpit admin passcode Bearer token
 * 2. Active Operations Department passcode Bearer token
 * 3. Active Registered User email/password Bearer token
 * 4. Fresh Firebase ID token (if signed in via Google SSO)
 */
export async function getActiveBearerToken(): Promise<string | null> {
  const adminToken = getAdminSessionToken();
  if (adminToken) {
    return adminToken;
  }
  const opsToken = getOpsSessionToken();
  if (opsToken) {
    return opsToken;
  }
  const userToken = getUserSessionToken();
  if (userToken) {
    return userToken;
  }
  try {
    const { auth } = await import('../firebase');
    const currentUser = auth.currentUser;
    if (currentUser) {
      const idToken = await currentUser.getIdToken();
      if (idToken) return idToken;
    }
  } catch {
    // Unauthenticated
  }
  return null;
}
