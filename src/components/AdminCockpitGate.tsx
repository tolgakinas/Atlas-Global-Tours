import React, { useCallback, useEffect, useState } from 'react';
import { getCurrentAccount, isApiResponse } from '../services/accounts';
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Shield,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  getActiveBearerToken,
  setAdminSessionToken,
} from '../utils/adminSession';

export interface VerifiedAdminSession {
  authorized: true;
  method: 'google' | 'passcode';
  role: 'admin' | 'operations';
  uid?: string | null;
  email: string | null;
  displayName: string;
  expiresAt: number | null;
  /** The Node server answers, with its media library, journal and email settings. */
  fullServer?: boolean;
}

interface AdminCockpitGateProps {
  onAuthorized: (session: VerifiedAdminSession) => void;
  onNavigate: (path: string) => void;
  lockedNotice?: string | null;
}

interface PasscodeStatus {
  configuredViaEnv: boolean;
  claimed: boolean;
  needsFirstRunSetup: boolean;
}

export const AdminCockpitGate: React.FC<AdminCockpitGateProps> = ({
  onAuthorized,
  onNavigate,
  lockedNotice,
}) => {
  const { user, authLoading, signInWithGoogle, logout } = useAuth();
  const [authTab, setAuthTab] = useState<'google' | 'passcode'>('google');
  const [verifying, setVerifying] = useState(true);
  const [passcodeStatus, setPasscodeStatus] = useState<PasscodeStatus | null>(null);

  // Passcode form
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deniedEmail, setDeniedEmail] = useState<string | null>(null);
  const [deniedRole, setDeniedRole] = useState<string | null>(null);

  const verifyCurrentSession = useCallback(async () => {
    setVerifying(true);
    setError(null);
    setDeniedEmail(null);
    setDeniedRole(null);
    try {
      const [statusRes, token] = await Promise.all([
        fetch('/api/admin/auth/status').then((r) => r.json()).catch(() => null),
        getActiveBearerToken(),
      ]);

      if (statusRes?.ok) {
        setPasscodeStatus({
          configuredViaEnv: Boolean(statusRes.configuredViaEnv),
          claimed: Boolean(statusRes.claimed),
          needsFirstRunSetup: Boolean(statusRes.needsFirstRunSetup),
        });
      }

      if (!token) {
        return;
      }

      const sessionRes = await fetch('/api/admin/auth/session', {
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => null);

      // Static hosting has no API: decide from the Firebase account in Firestore.
      if (!isApiResponse(sessionRes)) {
        const account = await getCurrentAccount();
        if (account && account.role === 'admin' && account.approvalStatus === 'approved') {
          onAuthorized({
            authorized: true,
            method: 'google',
            role: 'admin',
            uid: account.uid,
            email: account.email,
            displayName: account.displayName || account.email || 'Master Administrator',
            expiresAt: null,
          });
        } else if (account) {
          setDeniedEmail(account.email);
          setDeniedRole(account.role);
          setError('This account does not have Master Cockpit administrator privileges.');
        }
        return;
      }
      const sessionData = await sessionRes.json().catch(() => ({}));

      if (sessionRes.ok && sessionData.authorized) {
        onAuthorized({
          authorized: true,
          method: sessionData.method === 'passcode' ? 'passcode' : 'google',
          role: sessionData.role === 'operations' ? 'operations' : 'admin',
          uid: sessionData.uid ?? null,
          email: sessionData.email ?? null,
          displayName: sessionData.displayName || sessionData.email || 'Master Administrator',
          expiresAt: typeof sessionData.expiresAt === 'number' ? sessionData.expiresAt : null,
          fullServer: true,
        });
        return;
      }

      if (sessionRes.status === 403) {
        if (sessionData.email) {
          setDeniedEmail(String(sessionData.email));
        }
        if (sessionData.role) {
          setDeniedRole(String(sessionData.role));
        }
        setError(
          sessionData.error ||
            'This account does not have Master Cockpit administrator privileges.'
        );
      }
    } catch {
      setError('Unable to verify administrator session with the server.');
    } finally {
      setVerifying(false);
    }
  }, [onAuthorized]);

  useEffect(() => {
    if (!authLoading) {
      void verifyCurrentSession();
    }
  }, [authLoading, user?.email, user?.role, verifyCurrentSession]);

  const handleGoogleSignIn = async () => {
    setError(null);
    setDeniedEmail(null);
    setSubmitting(true);
    try {
      const signedInUser = await signInWithGoogle();
      if (!signedInUser) {
        setError('Google sign-in was cancelled or could not be verified.');
        return;
      }
      await verifyCurrentSession();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePasscodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmed = passcode.trim();
    if (!trimmed) {
      setError('Enter your administrator passcode.');
      return;
    }

    const isSetup = Boolean(passcodeStatus?.needsFirstRunSetup);
    if (isSetup) {
      if (trimmed.length < 8) {
        setError('Create a strong passcode with at least 8 characters.');
        return;
      }
      if (trimmed !== confirmPasscode.trim()) {
        setError('Passcodes do not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const endpoint = isSetup ? '/api/admin/auth/claim' : '/api/admin/auth/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: trimmed }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data.ok || typeof data.token !== 'string') {
        setError(data.error || 'Administrator authentication failed.');
        return;
      }

      setAdminSessionToken(data.token, Number(data.expiresAt) || Date.now() + 8 * 60 * 60 * 1000);
      setPasscode('');
      setConfirmPasscode('');
      onAuthorized({
        authorized: true,
        method: 'passcode',
        role: 'admin',
        uid: null,
        email: user?.email || null,
        displayName: 'Master Administrator',
        expiresAt: Number(data.expiresAt) || null,
        fullServer: true,
      });
    } catch {
      setError('Network error while contacting authentication server.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSwitchAccount = async () => {
    await logout();
    setDeniedEmail(null);
    setDeniedRole(null);
    setError(null);
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Left Brand & Security Architecture Column */}
      <aside className="lg:col-span-5 bg-slate-950 text-slate-100 px-8 py-12 lg:px-12 lg:py-16 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-slate-800">
        <div>
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="inline-flex items-center gap-3 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-md"
          >
            <img
              src="/atlas-logo.png"
              alt="Atlas Global Tours"
              className="h-8 w-auto object-contain brightness-0 invert"
            />
            <span className="text-xs font-semibold tracking-[0.22em] text-slate-400 uppercase">
              Atlas Global
            </span>
          </button>

          <div className="mt-14 max-w-md">
            <p className="text-xs font-semibold tracking-wider text-amber-400">
              Restricted Executive Portal
            </p>
            <h1 className="mt-3 font-display text-3xl sm:text-4xl font-semibold tracking-tight text-white [text-wrap:balance]">
              Master Cockpit
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-slate-400">
              Centralized command for tours, departures, media assets, promotional campaigns,
              partner finance, and team access governance.
            </p>
          </div>

          <div className="mt-12 space-y-6 border-t border-slate-800/80 pt-8 max-w-md">
            <div>
              <h2 className="text-sm font-semibold text-white">Server-verified authorization</h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                Every administrative endpoint verifies either an authorized Google administrator
                identity or a signed Master Passcode session on the server.
              </p>
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">Memory-only session isolation</h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                Administrative session tokens are never persisted in browser storage and revoke
                immediately when you lock the cockpit.
              </p>
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">Role-based access control</h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                Separate permissions for Admins, Operations Directors, Travel Advisors, and
                Travelers with built-in self-lockout protection.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-500">
          <span>Atlas Global Tours</span>
          <span>Administrative Access</span>
        </div>
      </aside>

      {/* Right Authentication Form Column */}
      <main className="lg:col-span-7 flex flex-col justify-center items-center px-6 py-12 sm:px-12">
        <div className="w-full max-w-md">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 shadow-xs">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-lg bg-slate-900 dark:bg-slate-800 text-white shrink-0">
                <Shield className="size-5" />
              </div>
              <div>
                <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
                  Administrator Sign In
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Separate login required for Master Cockpit access
                </p>
              </div>
            </div>

            {lockedNotice && (
              <div className="mt-5 flex items-start gap-2.5 rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/40 px-3.5 py-3 text-xs text-amber-900 dark:text-amber-200">
                <Lock className="size-4 shrink-0 mt-0.5" />
                <span>{lockedNotice}</span>
              </div>
            )}

            {/* The passcode needs the Node server; static hosting has Google sign-in only. */}
            {passcodeStatus && (
              <div className="mt-6 grid grid-cols-2 gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('google');
                    setError(null);
                  }}
                  className={`rounded-md px-3 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    authTab === 'google'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Google Admin SSO
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('passcode');
                    setError(null);
                  }}
                  className={`rounded-md px-3 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    authTab === 'passcode'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Master Passcode
                </button>
              </div>
            )}

            {error && (
              <div className="mt-5 flex items-start gap-2.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3.5 py-3 text-xs text-red-700 dark:text-red-300">
                <AlertCircle className="size-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {verifying || authLoading ? (
              <div className="mt-8 py-8 flex flex-col items-center justify-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                <Loader2 className="size-5 animate-spin text-slate-700 dark:text-slate-300" />
                <span>Verifying administrator credentials...</span>
              </div>
            ) : authTab === 'google' ? (
              <div className="mt-6 space-y-5">
                {deniedEmail || deniedRole === 'operations' ? (
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-3 text-xs">
                    <p className="text-slate-700 dark:text-slate-300">
                      {deniedEmail ? (
                        <>
                          Signed in as <span className="font-semibold font-mono">{deniedEmail}</span>.{' '}
                        </>
                      ) : null}
                      {deniedRole === 'operations'
                        ? 'Your session has Operations Department access. Use the dedicated Operations Desk for dispatch, departures, manifests, and inquiries, or switch to a Master Admin account.'
                        : 'Ask a Master Administrator to grant your account Admin access, or switch to an authorized administrator account.'}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {deniedRole === 'operations' && (
                        <button
                          type="button"
                          onClick={() => onNavigate('/operations')}
                          className="rounded-md bg-slate-900 dark:bg-white px-3.5 py-2 text-xs font-semibold text-white dark:text-slate-900 hover:opacity-90 cursor-pointer"
                        >
                          Open Operations Desk
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleGoogleSignIn()}
                        disabled={submitting}
                        className={`rounded-md px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                          deniedRole === 'operations'
                            ? 'border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                            : 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90'
                        }`}
                      >
                        Switch Google Account
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSwitchAccount()}
                        className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <LogOut className="size-3.5" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      Sign in with your authorized Google administrator account. Master Cockpit
                      access is restricted strictly to verified{' '}
                      <strong className="text-slate-900 dark:text-slate-200">Admin</strong> roles.
                      Operations staff should use the{' '}
                      <button
                        type="button"
                        onClick={() => onNavigate('/operations')}
                        className="font-semibold text-slate-900 dark:text-slate-200 underline underline-offset-2 cursor-pointer"
                      >
                        Operations Desk
                      </button>
                      .
                    </p>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void handleGoogleSignIn()}
                      className="w-full inline-flex items-center justify-center gap-2.5 rounded-lg bg-slate-900 dark:bg-white px-4 py-3 text-sm font-semibold text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-100 transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      {submitting ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <svg className="size-4" viewBox="0 0 24 24" aria-hidden="true">
                          <path
                            fill="currentColor"
                            d="M21.35 11.1h-9.18v2.92h5.27c-.23 1.24-.94 2.29-1.99 2.99v2.48h3.22c1.89-1.74 2.98-4.3 2.98-7.34 0-.36-.03-.71-.1-1.05z"
                          />
                          <path
                            fill="currentColor"
                            d="M12.17 22c2.7 0 4.96-.9 6.62-2.43l-3.22-2.48c-.9.6-2.05.96-3.4.96-2.61 0-4.82-1.76-5.61-4.13H3.23v2.56C4.88 19.75 8.26 22 12.17 22z"
                          />
                          <path
                            fill="currentColor"
                            d="M6.56 13.92a5.88 5.88 0 0 1 0-3.84V7.52H3.23a9.89 9.89 0 0 0 0 8.96l3.33-2.56z"
                          />
                          <path
                            fill="currentColor"
                            d="M12.17 5.95c1.47 0 2.79.5 3.83 1.5l2.87-2.87C17.12 2.95 14.87 2 12.17 2 8.26 2 4.88 4.25 3.23 7.52l3.33 2.56c.79-2.37 3-4.13 5.61-4.13z"
                          />
                        </svg>
                      )}
                      <span>{submitting ? 'Verifying account...' : 'Sign in with Google'}</span>
                    </button>
                  </>
                )}
              </div>
            ) : (
              <form onSubmit={handlePasscodeSubmit} className="mt-6 space-y-4">
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {passcodeStatus?.needsFirstRunSetup
                    ? 'Set your Master Cockpit administrator passcode. It is salted and hashed on the server and stored securely for dedicated admin access.'
                    : 'Enter the Master Cockpit administrator passcode to open a separate high-security session.'}
                </p>

                <div className="space-y-1.5">
                  <label
                    htmlFor="cockpit-passcode"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    {passcodeStatus?.needsFirstRunSetup ? 'Create Master Passcode' : 'Master Passcode'}
                  </label>
                  <div className="relative">
                    <input
                      id="cockpit-passcode"
                      type={showPasscode ? 'text' : 'password'}
                      value={passcode}
                      onChange={(e) => setPasscode(e.target.value)}
                      autoComplete={passcodeStatus?.needsFirstRunSetup ? 'new-password' : 'current-password'}
                      placeholder={
                        passcodeStatus?.needsFirstRunSetup
                          ? 'Minimum 8 characters'
                          : 'Enter administrator passcode'
                      }
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 pr-10 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-400"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPasscode((v) => !v)}
                      aria-label={showPasscode ? 'Hide passcode' : 'Show passcode'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                    >
                      {showPasscode ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </button>
                  </div>
                </div>

                {passcodeStatus?.needsFirstRunSetup && (
                  <div className="space-y-1.5">
                    <label
                      htmlFor="cockpit-passcode-confirm"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      Confirm Master Passcode
                    </label>
                    <input
                      id="cockpit-passcode-confirm"
                      type={showPasscode ? 'text' : 'password'}
                      value={confirmPasscode}
                      onChange={(e) => setConfirmPasscode(e.target.value)}
                      autoComplete="new-password"
                      placeholder="Re-enter master passcode"
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-400"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 dark:bg-white px-4 py-3 text-sm font-semibold text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-100 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <KeyRound className="size-4" />
                  )}
                  <span>
                    {submitting
                      ? 'Authenticating...'
                      : passcodeStatus?.needsFirstRunSetup
                        ? 'Save Passcode & Unlock Cockpit'
                        : 'Unlock Master Cockpit'}
                  </span>
                </button>
              </form>
            )}
          </div>

          <div className="mt-6 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 px-1">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
            >
              <ArrowLeft className="size-3.5" />
              <span>Return to Storefront</span>
            </button>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate('/operations')}
                className="hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
              >
                Operations Desk
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/login')}
                className="hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
              >
                Traveler Portal
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
