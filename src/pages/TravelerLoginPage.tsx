import React, { useState } from 'react';
import {
  Mail,
  Search,
  ArrowRight,
  AlertCircle,
  Loader2,
  CheckCircle2,
  LogOut,
  Shield,
  Lock,
  Eye,
  EyeOff,
  Clock,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { AccountRegistrationForm } from '../components/AccountRegistrationForm';

interface TravelerLoginPageProps {
  onNavigate: (path: string) => void;
}

export const TravelerLoginPage: React.FC<TravelerLoginPageProps> = ({ onNavigate }) => {
  const {
    user,
    authLoading,
    signInWithGoogle,
    signInWithEmailPassword,
    sendPasswordReset,
    logout,
    lookupBookingRemote,
  } = useAuth();
  const [authMode, setAuthMode] = useState<'signin' | 'signup' | 'lookup'>('signin');
  const [googleLoading, setGoogleLoading] = useState(false);
  const [emailLoading, setEmailLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [pendingNotice, setPendingNotice] = useState('');

  // Email + Password sign-in state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Booking Lookup state
  const [lookupRef, setLookupRef] = useState('');
  const [lookupEmail, setLookupEmail] = useState('');
  const [lookupCode, setLookupCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState('');

  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setPendingNotice('');
    if (!loginEmail.trim() || !loginPassword) {
      setAuthError('Please enter both your email address and password.');
      return;
    }

    setEmailLoading(true);
    try {
      const result = await signInWithEmailPassword(loginEmail.trim(), loginPassword, 'traveller');
      if (result.ok) {
        setLoginPassword('');
        onNavigate('/account');
      } else if (result.approvalStatus === 'pending') {
        setPendingNotice(result.error);
      } else {
        setAuthError(result.error);
      }
    } finally {
      setEmailLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    setAuthError('');
    setPendingNotice('');
    const email = loginEmail.trim();
    if (!email) {
      setAuthError('Enter your email address above, then choose "Forgot password?" again.');
      return;
    }
    const result = await sendPasswordReset(email);
    if (result.ok) {
      setPendingNotice(`If an account exists for ${email}, we've emailed a link to reset your password.`);
    } else {
      setAuthError(result.error);
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthError('');
    setPendingNotice('');
    setGoogleLoading(true);
    try {
      const signedIn = await signInWithGoogle();
      if (signedIn) {
        onNavigate('/account');
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to complete Google sign-in.');
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError('');
    if (!lookupRef.trim() || !lookupEmail.trim()) {
      setLookupError('Please enter both your Booking Reference and Email address.');
      return;
    }

    setLookupLoading(true);
    try {
      const result = await lookupBookingRemote(lookupRef, lookupEmail, codeSent ? lookupCode : undefined);
      if (result.booking) {
        onNavigate('/account');
      } else if (result.codeSent) {
        setLookupCode('');
        setCodeSent(true);
      } else {
        setLookupError(
          result.error ||
            'No reservation found matching this reference and email. Please check your confirmation email or contact operations.'
        );
      }
    } finally {
      setLookupLoading(false);
    }
  };

  return (
    <div className="min-h-screen py-16 flex items-center justify-center bg-paper/40 px-4">
      <div
        className={`w-full ${
          authMode === 'signup' ? 'max-w-xl' : 'max-w-lg'
        } rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-xl transition-all`}
      >
        {/* Header */}
        <div className="text-center mb-6">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
            className="inline-block mb-3 cursor-pointer hover:opacity-90 transition-opacity"
            aria-label="Atlas Global Tours Home"
          >
            <img
              src="/atlas-logo.png"
              alt="Atlas Global Tours"
              className="h-[37px] w-auto mx-auto"
            />
          </a>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-foreground">
            Traveler Journey Portal
          </h1>
          <p className="mt-1.5 text-xs sm:text-sm text-muted-foreground">
            Access your itinerary, download travel vouchers, update flight &amp; passport details, and manage departures.
          </p>
        </div>

        {/* Signed-in Summary Card */}
        {!authLoading && user && (
          <div className="mb-6 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                {user.photoUrl ? (
                  <img
                    src={user.photoUrl}
                    alt={user.name}
                    className="size-9 rounded-full object-cover border border-border shrink-0"
                  />
                ) : (
                  <div className="size-9 rounded-full bg-primary/15 text-primary flex items-center justify-center font-bold text-sm shrink-0">
                    {(user.name || user.email).slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                    <CheckCircle2 className="size-3.5 text-emerald-600 shrink-0" />
                    <span className="truncate">{user.name}</span>
                  </div>
                  <p className="text-[0.7rem] text-muted-foreground truncate">{user.email}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={logout}
                className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2.5 py-1.5 text-[0.7rem] font-semibold text-foreground hover:bg-muted cursor-pointer shrink-0"
              >
                <LogOut className="size-3" />
                <span>Sign Out</span>
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onNavigate('/account')}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-md bg-primary px-4 py-2 text-xs font-bold text-primary-foreground hover:bg-primary/90 cursor-pointer"
              >
                Open My Bookings <ArrowRight className="size-3.5" />
              </button>
              {(user.role === 'admin' || user.role === 'operations') && (
                <button
                  type="button"
                  onClick={() => onNavigate(user.role === 'admin' ? '/admin' : '/operations')}
                  className="inline-flex items-center justify-center gap-1.5 rounded-md border border-primary/30 bg-background px-3.5 py-2 text-xs font-bold text-primary hover:bg-primary/5 cursor-pointer"
                >
                  <Shield className="size-3.5" />
                  <span>{user.role === 'admin' ? 'Admin CMS' : 'Operations'}</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Tab Switcher */}
        <div className="grid grid-cols-3 rounded-xl bg-muted p-1 text-xs font-semibold mb-6 gap-1">
          <button
            type="button"
            onClick={() => {
              setAuthMode('signin');
              setAuthError('');
              setPendingNotice('');
            }}
            className={`py-2 px-2 rounded-lg cursor-pointer transition-all whitespace-nowrap ${
              authMode === 'signin'
                ? 'bg-card text-foreground shadow-xs font-bold'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthMode('signup');
              setAuthError('');
              setPendingNotice('');
            }}
            className={`py-2 px-2 rounded-lg cursor-pointer transition-all whitespace-nowrap ${
              authMode === 'signup'
                ? 'bg-card text-foreground shadow-xs font-bold'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Create Account
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthMode('lookup');
              setLookupError('');
            }}
            className={`py-2 px-2 rounded-lg cursor-pointer transition-all whitespace-nowrap ${
              authMode === 'lookup'
                ? 'bg-card text-foreground shadow-xs font-bold'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Booking Ref
          </button>
        </div>

        {/* Mode 1: Email+Password & Google Sign-In */}
        {authMode === 'signin' && (
          <div className="space-y-5">
            {pendingNotice && (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2.5">
                <Clock className="size-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                <div>
                  <p className="font-bold">Pending Admin Approval</p>
                  <p className="mt-0.5 leading-relaxed">{pendingNotice}</p>
                </div>
              </div>
            )}

            {authError && (
              <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive flex items-center gap-2">
                <AlertCircle className="size-4 shrink-0" />
                <span>{authError}</span>
              </div>
            )}

            <form onSubmit={handleEmailSignIn} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="traveler@example.com"
                    className="w-full rounded-md border border-input bg-background pl-9 pr-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                  Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full rounded-md border border-input bg-background pl-9 pr-10 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
                <div className="mt-1.5 text-right">
                  <button
                    type="button"
                    onClick={() => void handleForgotPassword()}
                    className="text-xs font-semibold text-primary hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={emailLoading || googleLoading || authLoading}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-primary py-2.5 px-4 text-sm font-bold text-primary-foreground hover:bg-primary/90 transition-colors shadow-xs cursor-pointer disabled:opacity-50"
              >
                {emailLoading ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    <span>Signing in...</span>
                  </>
                ) : (
                  <>
                    <span>Sign In to Traveler Portal</span>
                    <ArrowRight className="size-4" />
                  </>
                )}
              </button>
            </form>

            <div className="relative">
              <div className="absolute inset-0 flex items-center" aria-hidden="true">
                <div className="w-full border-t border-border" />
              </div>
              <div className="relative flex justify-center text-[0.7rem] uppercase tracking-wider">
                <span className="bg-card px-2.5 text-muted-foreground font-semibold">or</span>
              </div>
            </div>

            <button
              type="button"
              disabled={googleLoading || emailLoading || authLoading}
              onClick={() => void handleGoogleSignIn()}
              className="w-full inline-flex items-center justify-center gap-3 rounded-lg border border-border bg-background hover:bg-muted py-2.5 px-4 text-sm font-bold text-foreground transition-colors shadow-xs cursor-pointer disabled:opacity-50"
            >
              {googleLoading ? (
                <Loader2 className="size-4 animate-spin text-primary" />
              ) : (
                <svg className="size-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.14-4.06 1.14-3.12 0-5.77-2.11-6.71-4.95H1.29v3.1A12 12 0 0 0 12 24z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.29 14.28A7.21 7.21 0 0 1 4.91 12c0-.79.14-1.56.38-2.28v-3.1H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.38l4-3.1z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.77c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.62l4 3.1c.94-2.84 3.59-4.95 6.71-4.95z"
                  />
                </svg>
              )}
              <span>{googleLoading ? 'Signing in...' : 'Continue with Google'}</span>
            </button>

            <p className="text-[0.7rem] text-muted-foreground text-center">
              New traveler?{' '}
              <button
                type="button"
                onClick={() => {
                  setAuthMode('signup');
                  setAuthError('');
                  setPendingNotice('');
                }}
                className="text-primary font-semibold hover:underline cursor-pointer"
              >
                Create an account
              </button>{' '}
              (activated after Atlas review) or switch to <strong>Booking Ref</strong> above.
            </p>
          </div>
        )}

        {/* Mode 2: Traveler Sign Up (Requires Admin Approval) */}
        {authMode === 'signup' && (
          <AccountRegistrationForm
            role="traveller"
            onBackToSignIn={() => {
              setAuthMode('signin');
              setAuthError('');
              setPendingNotice('');
            }}
          />
        )}

        {/* Mode 3: Instant Booking Reference Lookup */}
        {authMode === 'lookup' && (
          <div>
            <div className="mb-4 text-xs text-muted-foreground leading-relaxed">
              Enter your unique reservation reference from your confirmation email along with the lead passenger&apos;s email address.
            </div>

            {lookupError && (
              <div className="mb-4 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive flex items-center gap-2">
                <AlertCircle className="size-4 shrink-0" />
                <span>{lookupError}</span>
              </div>
            )}

            <form onSubmit={handleLookup} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                  Booking Reference Number
                </label>
                <div className="relative">
                  <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
                  <input
                    type="text"
                    required
                    value={lookupRef}
                    onChange={(e) => {
                      setLookupRef(e.target.value.toUpperCase());
                      setCodeSent(false);
                    }}
                    placeholder="e.g. ISET261130-849"
                    className="w-full font-mono uppercase rounded-md border border-input bg-background pl-9 pr-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>
                <span className="text-[0.65rem] text-muted-foreground mt-1 block">
                  Format: Tour Code + YYMMDD-XXX (e.g. CAT261129-391)
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                  Lead Passenger Email
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
                  <input
                    type="email"
                    required
                    value={lookupEmail}
                    onChange={(e) => {
                      setLookupEmail(e.target.value);
                      setCodeSent(false);
                    }}
                    placeholder="traveler@example.com"
                    className="w-full rounded-md border border-input bg-background pl-9 pr-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>
              </div>

              {codeSent && (
                <div role="status">
                  <p className="mb-3 rounded-lg border border-border bg-muted/50 p-3 text-xs leading-relaxed text-foreground">
                    If this booking exists, we have just emailed a 6-digit code to {lookupEmail.trim()}. Please enter
                    it here. It works for 15 minutes.
                  </p>
                  <label className="block text-xs font-semibold text-muted-foreground">
                    Code from the email
                    <input
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      required
                      autoFocus
                      value={lookupCode}
                      onChange={(e) => setLookupCode(e.target.value)}
                      className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 font-mono text-sm tracking-widest text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setCodeSent(false)}
                    className="mt-2 text-xs font-semibold text-primary hover:underline cursor-pointer"
                  >
                    Ask for a new code
                  </button>
                </div>
              )}

              <button
                type="submit"
                disabled={lookupLoading}
                className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-primary py-2.5 text-xs font-bold uppercase tracking-wider text-primary-foreground hover:bg-primary/90 transition-colors shadow-sm cursor-pointer mt-2 disabled:opacity-50"
              >
                {lookupLoading ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    <span>Searching...</span>
                  </>
                ) : (
                  <>
                    <span>{codeSent ? 'Open my booking' : 'Find & Manage Reservation'}</span>
                    <ArrowRight className="size-4" />
                  </>
                )}
              </button>
            </form>
          </div>
        )}

        {/* Footer links for Operations and Admin */}
        <div className="mt-8 pt-6 border-t border-border flex flex-col sm:flex-row items-center justify-between text-xs text-muted-foreground gap-3">
          <span>Are you an Atlas team member?</span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('/operations')}
              className="text-primary hover:underline font-semibold cursor-pointer"
            >
              Operations Portal →
            </button>
            <span className="text-border">|</span>
            <button
              type="button"
              onClick={() => onNavigate('/admin')}
              className="text-primary hover:underline font-semibold cursor-pointer"
            >
              Admin CMS →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
