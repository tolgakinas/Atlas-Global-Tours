import crypto from 'crypto';

const TOKEN_PREFIX = 'ag_usr.';
const USER_SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

// Process-scoped signing key (reads optional env secret, otherwise secure random 32-byte key)
const USER_TOKEN_SECRET =
  (process.env.ADMIN_SESSION_SECRET || process.env.SESSION_SECRET || '').trim() ||
  crypto.randomBytes(32).toString('hex');

const revokedUserTokens = new Map<string, number>();

function pruneRevokedTokens(): void {
  const now = Date.now();
  for (const [jti, exp] of revokedUserTokens.entries()) {
    if (exp <= now) revokedUserTokens.delete(jti);
  }
}

export interface SignedUserTokenPayload {
  uid: string;
  jti: string;
  exp: number;
}

export function isUserSessionToken(token: string): boolean {
  return token.startsWith(TOKEN_PREFIX);
}

export function signUserSessionToken(uid: string): { token: string; expiresAt: number } {
  const expiresAt = Date.now() + USER_SESSION_TTL_MS;
  const payloadObj: SignedUserTokenPayload = {
    uid,
    jti: crypto.randomUUID(),
    exp: expiresAt,
  };
  const payload = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', USER_TOKEN_SECRET)
    .update(`${TOKEN_PREFIX}${payload}`)
    .digest('hex');

  return {
    token: `${TOKEN_PREFIX}${payload}.${sig}`,
    expiresAt,
  };
}

export function verifyUserSessionToken(token: string): SignedUserTokenPayload | null {
  if (!token.startsWith(TOKEN_PREFIX)) return null;
  const body = token.slice(TOKEN_PREFIX.length);
  const dotIdx = body.lastIndexOf('.');
  if (dotIdx <= 0) return null;

  const payload = body.slice(0, dotIdx);
  const sig = body.slice(dotIdx + 1);
  if (!payload || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', USER_TOKEN_SECRET)
    .update(`${TOKEN_PREFIX}${payload}`)
    .digest('hex');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf8')
    ) as SignedUserTokenPayload;
    if (!parsed?.uid || !parsed?.jti || typeof parsed.exp !== 'number') return null;
    if (parsed.exp <= Date.now()) return null;
    pruneRevokedTokens();
    if (revokedUserTokens.has(parsed.jti)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function revokeUserSessionToken(token: string): void {
  const parsed = verifyUserSessionToken(token);
  if (parsed?.jti) {
    revokedUserTokens.set(parsed.jti, parsed.exp);
  }
}
