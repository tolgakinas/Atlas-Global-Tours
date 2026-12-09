import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  RefreshCw,
  Send,
} from 'lucide-react';

import { getActiveBearerToken } from '../utils/adminSession';

interface AdminEmailDiagnosticsCardProps {
  onBanner: (msg: string) => void;
}

interface AuthStatus {
  configuredViaEnv: boolean;
  claimed: boolean;
  needsFirstRunSetup: boolean;
}

interface EmailDiagnostics {
  configured: boolean;
  keyLooksValid: boolean;
  emailFrom: string;
  adminRecipient: string;
  senderDomain: string | null;
  domainsChecked: boolean;
  domains: Array<{ name: string; status: string; region?: string }>;
  senderDomainVerified: boolean | null;
  note: string;
}

interface TestSendResult {
  ok: boolean;
  delivered: boolean;
  configured: boolean;
  recipient: string;
  from?: string;
  messageId?: string | null;
  primaryError?: string;
  error?: string;
  hint?: string;
}

export const AdminEmailDiagnosticsCard: React.FC<AdminEmailDiagnosticsCardProps> = ({
  onBanner,
}) => {
  // Admin Bearer token held strictly in memory (never localStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [confirmPasscodeInput, setConfirmPasscodeInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [diagnostics, setDiagnostics] = useState<EmailDiagnostics | null>(null);
  const [loadingDiagnostics, setLoadingDiagnostics] = useState(false);
  const [testRecipient, setTestRecipient] = useState('');
  const [sendingTest, setSendingTest] = useState(false);
  const [testResult, setTestResult] = useState<TestSendResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchAuthStatus = useCallback(async () => {
    setAuthLoading(true);
    try {
      const [activeToken, res] = await Promise.all([
        getActiveBearerToken(),
        fetch('/api/admin/auth/status'),
      ]);
      const data = await res.json();
      if (res.ok && data.ok) {
        setAuthStatus({
          configuredViaEnv: Boolean(data.configuredViaEnv),
          claimed: Boolean(data.claimed),
          needsFirstRunSetup: Boolean(data.needsFirstRunSetup),
        });
      }
      if (activeToken) {
        setAdminToken(activeToken);
      }
    } catch {
      setAuthError('Unable to reach server authentication endpoint.');
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchAuthStatus();
  }, [fetchAuthStatus]);

  const fetchDiagnostics = useCallback(async (token: string) => {
    setLoadingDiagnostics(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/admin/email/status', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        setAdminToken(null);
        setAuthError('Admin session expired. Please unlock again.');
        return;
      }
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || 'Could not load Resend email diagnostics.');
        return;
      }
      setDiagnostics(data as EmailDiagnostics);
      setTestRecipient((prev) => prev || data.adminRecipient || '');
    } catch {
      setErrorMsg('Unable to reach email diagnostics endpoint.');
    } finally {
      setLoadingDiagnostics(false);
    }
  }, []);

  useEffect(() => {
    if (adminToken) {
      fetchDiagnostics(adminToken);
    }
  }, [adminToken, fetchDiagnostics]);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    if (authStatus?.needsFirstRunSetup) {
      if (passcodeInput.trim().length < 6) {
        setAuthError('Passcode must be at least 6 characters.');
        return;
      }
      if (passcodeInput !== confirmPasscodeInput) {
        setAuthError('Passcodes do not match.');
        return;
      }
    }

    setAuthSubmitting(true);
    try {
      const endpoint = authStatus?.needsFirstRunSetup
        ? '/api/admin/auth/claim'
        : '/api/admin/auth/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcodeInput.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok || !data.token) {
        setAuthError(data.error || 'Authentication failed.');
        return;
      }
      setAdminToken(data.token);
      setPasscodeInput('');
      setConfirmPasscodeInput('');
      if (authStatus?.needsFirstRunSetup) {
        setAuthStatus({ configuredViaEnv: false, claimed: true, needsFirstRunSetup: false });
      }
    } catch {
      setAuthError('Unable to reach server.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleSendTestEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;

    setSendingTest(true);
    setTestResult(null);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/admin/email/test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ recipient: testRecipient.trim() }),
      });
      if (res.status === 401) {
        setAdminToken(null);
        setAuthError('Admin session expired. Please unlock again.');
        return;
      }
      const data = (await res.json().catch(() => ({}))) as TestSendResult;
      setTestResult(data);
      if (data.delivered) {
        onBanner(`Test email delivered to ${data.recipient} via Resend!`);
      }
    } catch {
      setErrorMsg('Failed to contact server for email test.');
    } finally {
      setSendingTest(false);
    }
  };

  return (
    <div className="rounded-xl border border-border bg-card p-6 shadow-xs space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-lg font-bold text-foreground flex items-center gap-2">
          <Mail className="size-5 text-primary" />
          Transactional Email Delivery (Resend)
        </h3>
        {adminToken && (
          <button
            type="button"
            disabled={loadingDiagnostics}
            onClick={() => fetchDiagnostics(adminToken)}
            className="inline-flex items-center gap-1.5 rounded-md border border-input bg-background px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`size-3.5 ${loadingDiagnostics ? 'animate-spin' : ''}`} />
            Refresh Check
          </button>
        )}
      </div>

      <p className="text-xs text-muted-foreground leading-relaxed">
        Verify your server-side <code className="font-mono text-foreground">RESEND_API_KEY</code>, sender domain verification, and send a live test email. Configure secrets in AI Studio → Settings → Secrets.
      </p>

      {!adminToken ? (
        authLoading ? (
          <div className="flex items-center gap-2 text-xs text-muted-foreground py-2">
            <Loader2 className="size-4 animate-spin text-primary" />
            Checking admin authentication...
          </div>
        ) : (
          <form onSubmit={handleUnlock} className="rounded-lg border border-border bg-background p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
              {authStatus?.needsFirstRunSetup ? (
                <KeyRound className="size-4 text-primary" />
              ) : (
                <Lock className="size-4 text-primary" />
              )}
              <span>
                {authStatus?.needsFirstRunSetup
                  ? 'Set Admin Passcode to Unlock Email Test Tools'
                  : 'Unlock Admin Email Diagnostics'}
              </span>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              <input
                type="password"
                required
                value={passcodeInput}
                onChange={(e) => setPasscodeInput(e.target.value)}
                placeholder={authStatus?.needsFirstRunSetup ? 'Create admin passcode (min 6 chars)' : 'Enter admin passcode'}
                className="w-full rounded-md border border-input bg-card px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              />
              {authStatus?.needsFirstRunSetup && (
                <input
                  type="password"
                  required
                  value={confirmPasscodeInput}
                  onChange={(e) => setConfirmPasscodeInput(e.target.value)}
                  placeholder="Confirm admin passcode"
                  className="w-full rounded-md border border-input bg-card px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                />
              )}
            </div>

            {authError && (
              <p className="text-xs text-destructive flex items-center gap-1.5">
                <AlertCircle className="size-3.5 shrink-0" />
                <span>{authError}</span>
              </p>
            )}

            <button
              type="submit"
              disabled={authSubmitting}
              className="inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 text-xs font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-50 cursor-pointer"
            >
              {authSubmitting ? <Loader2 className="size-3.5 animate-spin" /> : <Lock className="size-3.5" />}
              <span>{authStatus?.needsFirstRunSetup ? 'Save Passcode & Unlock' : 'Unlock Email Test'}</span>
            </button>
          </form>
        )
      ) : (
        <div className="space-y-4">
          {errorMsg && (
            <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive flex items-center gap-2">
              <AlertCircle className="size-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {loadingDiagnostics && !diagnostics ? (
            <div className="flex items-center gap-2 text-xs text-muted-foreground py-2">
              <Loader2 className="size-4 animate-spin text-primary" />
              Checking Resend configuration...
            </div>
          ) : diagnostics ? (
            <>
              <div className="grid gap-3 sm:grid-cols-2 text-xs">
                <div className="rounded-lg border border-border bg-background p-3 space-y-1">
                  <span className="text-[0.65rem] font-semibold uppercase tracking-wider text-muted-foreground block">
                    RESEND_API_KEY
                  </span>
                  <span
                    className={`font-bold ${
                      diagnostics.configured && diagnostics.keyLooksValid
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-destructive'
                    }`}
                  >
                    {!diagnostics.configured
                      ? 'Not Configured in Secrets'
                      : diagnostics.keyLooksValid
                      ? 'Configured on Server'
                      : 'Invalid Key Format (must start with re_)'}
                  </span>
                </div>

                <div className="rounded-lg border border-border bg-background p-3 space-y-1">
                  <span className="text-[0.65rem] font-semibold uppercase tracking-wider text-muted-foreground block">
                    Sender Domain Verification
                  </span>
                  <span className="font-semibold text-foreground">
                    {diagnostics.senderDomainVerified === true
                      ? `Verified (${diagnostics.senderDomain})`
                      : diagnostics.senderDomainVerified === false
                      ? `Not Verified (${diagnostics.senderDomain || 'custom domain'})`
                      : diagnostics.configured
                      ? 'Unchecked (send a test email below)'
                      : 'Unavailable'}
                  </span>
                </div>

                <div className="rounded-lg border border-border bg-background p-3 space-y-1">
                  <span className="text-[0.65rem] font-semibold uppercase tracking-wider text-muted-foreground block">
                    Configured Sender (EMAIL_FROM)
                  </span>
                  <span className="font-mono text-[0.72rem] text-foreground break-all">
                    {diagnostics.emailFrom}
                  </span>
                </div>

                <div className="rounded-lg border border-border bg-background p-3 space-y-1">
                  <span className="text-[0.65rem] font-semibold uppercase tracking-wider text-muted-foreground block">
                    Operations Inbox (ADMIN_BOOKING_EMAIL)
                  </span>
                  <span className="font-mono text-[0.72rem] text-foreground break-all">
                    {diagnostics.adminRecipient}
                  </span>
                </div>
              </div>

              <div
                className={`rounded-lg border px-3.5 py-2.5 text-xs ${
                  diagnostics.configured && diagnostics.senderDomainVerified !== false && diagnostics.keyLooksValid
                    ? 'border-primary/25 bg-primary/5 text-foreground'
                    : 'border-amber-500/30 bg-amber-500/10 text-amber-900 dark:text-amber-200'
                }`}
              >
                {diagnostics.note}
              </div>

              {diagnostics.domains.length > 0 && (
                <div className="rounded-lg border border-border bg-background p-3 text-xs space-y-1.5">
                  <span className="text-[0.65rem] font-semibold uppercase tracking-wider text-muted-foreground block">
                    Resend Account Domains
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {diagnostics.domains.map((dom) => (
                      <span
                        key={dom.name}
                        className="inline-flex items-center gap-1.5 rounded border border-border bg-card px-2 py-0.5 font-mono text-[0.7rem]"
                      >
                        <span>{dom.name}</span>
                        <span
                          className={
                            dom.status.toLowerCase() === 'verified'
                              ? 'text-emerald-700 dark:text-emerald-400 font-bold'
                              : 'text-amber-700 dark:text-amber-400 font-bold'
                          }
                        >
                          ({dom.status})
                        </span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <form onSubmit={handleSendTestEmail} className="pt-2 border-t border-border space-y-2.5">
                <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Send Live Test Email
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="email"
                    required
                    value={testRecipient}
                    onChange={(e) => setTestRecipient(e.target.value)}
                    placeholder="recipient@example.com"
                    className="flex-1 rounded-md border border-input bg-background px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                  <button
                    type="submit"
                    disabled={sendingTest || !diagnostics.configured}
                    className="inline-flex items-center justify-center gap-1.5 rounded-md bg-primary px-4 py-2 text-xs font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-40 cursor-pointer shrink-0"
                  >
                    {sendingTest ? <Loader2 className="size-3.5 animate-spin" /> : <Send className="size-3.5" />}
                    <span>Send Test Email</span>
                  </button>
                </div>
                {diagnostics.senderDomainVerified === false && (
                  <p className="text-[0.68rem] text-muted-foreground">
                    Note: Until <span className="font-mono font-semibold text-foreground">{diagnostics.senderDomain}</span> DNS records are verified in Resend → Domains, Resend restricts test deliveries to your Resend account owner email.
                  </p>
                )}
              </form>

              {testResult && (
                <div
                  className={`rounded-lg border p-3.5 text-xs space-y-1.5 ${
                    testResult.delivered
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200'
                      : 'border-destructive/30 bg-destructive/10 text-destructive'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-bold">
                    {testResult.delivered ? (
                      <CheckCircle2 className="size-4 shrink-0" />
                    ) : (
                      <AlertCircle className="size-4 shrink-0" />
                    )}
                    <span>
                      {testResult.delivered
                        ? `Delivered to ${testResult.recipient}${testResult.from ? ` (from ${testResult.from})` : ''}`
                        : `Resend rejected delivery to ${testResult.recipient}`}
                    </span>
                  </div>
                  {testResult.messageId && (
                    <p className="font-mono text-[0.7rem] opacity-90">
                      Resend Message ID: {testResult.messageId}
                    </p>
                  )}
                  {testResult.primaryError && !testResult.delivered && (
                    <p className="text-[0.72rem]">
                      <strong>Primary sender error:</strong> {testResult.primaryError}
                    </p>
                  )}
                  {testResult.error && testResult.error !== testResult.primaryError && (
                    <p className="text-[0.72rem]">
                      <strong>Provider response:</strong> {testResult.error}
                    </p>
                  )}
                  {testResult.hint && (
                    <p className="text-[0.72rem] pt-1 border-t border-current/15">
                      <strong>How to fix:</strong> {testResult.hint}
                    </p>
                  )}
                </div>
              )}
            </>
          ) : null}
        </div>
      )}
    </div>
  );
};
