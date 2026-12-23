import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { KeyRound, Loader2, Mail, Pencil, Printer, Search, Users } from 'lucide-react';
import { useAuth, type AdvisorProfile, type Booking } from '../../context/AuthContext';
import { emailAdvisorAccess, listAccounts, reviewAccount, type AccountRecord } from '../../services/accounts';
import { advisorTotals, commissionState, netOf } from '../../utils/advisorMoney';
import { formatExactCurrency as money } from '../../utils/paymentPlans';
import { BookingPaymentsModal } from '../BookingPaymentsModal';
import { CARD, Empty, FIELD, FormModal, LABEL, PRIMARY, SECONDARY } from '../ops/OpsUi';

const FULL_RATE = 20;
const RATES = Array.from({ length: FULL_RATE + 1 }, (_, i) => FULL_RATE - i);

const DETAILS: Array<[keyof AdvisorProfile & ('name' | 'agencyName' | 'iataClia' | 'phone' | 'country'), string]> = [
  ['name', 'Name'],
  ['agencyName', 'Agency'],
  ['iataClia', 'IATA or CLIA number'],
  ['phone', 'Phone'],
  ['country', 'Country'],
];

const RateSelect = (props: { value: number; onChange: (rate: number) => void; label: string }) => (
  <select aria-label={props.label} value={props.value} onChange={(e) => props.onChange(Number(e.target.value))} className={FIELD}>
    {RATES.map((r) => (
      <option key={r} value={r}>
        {r}%
      </option>
    ))}
  </select>
);

interface AdvisorsPanelProps {
  bookings: Booking[];
  onBanner: (message: string) => void;
  onOpenTeam: () => void;
  onVoucher: (booking: Booking) => void;
  onClients: (booking: Booking) => void;
}

/** Applications, advisors with their commission, and their bookings. Everything wraps to the width of the page. */
export const AdvisorsPanel: React.FC<AdvisorsPanelProps> = ({ bookings: all, onBanner, onOpenTeam, onVoucher, onClients }) => {
  const { desk, saveDeskItem } = useAuth();
  const [accounts, setAccounts] = useState<AccountRecord[] | null>(null);
  const [accountsError, setAccountsError] = useState('');
  const [busy, setBusy] = useState('');
  const [startRates, setStartRates] = useState<Record<string, number>>({});
  const [editing, setEditing] = useState<AdvisorProfile | null>(null);
  const [error, setError] = useState('');
  const [payments, setPayments] = useState<Booking | null>(null);
  const [search, setSearch] = useState('');
  const [show, setShow] = useState<'all' | 'expected' | 'earned' | 'none'>('all');

  const load = useCallback(async () => {
    setAccountsError('');
    try {
      setAccounts(await listAccounts());
    } catch {
      setAccounts([]);
      setAccountsError('The advisor accounts could not be loaded. Please sign in again with your admin account and retry.');
    }
  }, []);
  useEffect(() => void load(), [load]);

  const bookings = useMemo(() => all.filter((b) => b.isAdvisorBooking), [all]);
  const applications = (accounts || []).filter((a) => a.requestedRole === 'advisor' && a.approvalStatus === 'pending');
  const advisors = (accounts || [])
    .filter((a) => a.role === 'advisor' && a.approvalStatus === 'approved')
    .map((a): Required<AdvisorProfile> => {
      const saved = desk.advisors.find((x) => x.email.toLowerCase() === a.email.toLowerCase());
      const registered = a.registrationProfile || {};
      const name = saved?.name || a.displayName || a.email;
      return {
        id: a.uid,
        email: a.email,
        name,
        agencyName: saved?.agencyName || registered.agencyName || name,
        iataClia: saved?.iataClia || registered.iataClia || '',
        phone: saved?.phone || a.phone || '',
        country: saved?.country || a.country || '',
        commissionRate: saved?.commissionRate ?? FULL_RATE,
      };
    });

  const q = search.trim().toLowerCase();
  const shown = bookings.filter((b) => {
    const d = b.advisorDetails;
    const text = [b.reference, b.leadName, b.tourTitle, d?.agencyName, d?.advisorName, d?.advisorEmail].join(' ').toLowerCase();
    return text.includes(q) && (show === 'all' || commissionState(b) === show);
  });

  const approve = async (a: AccountRecord) => {
    setBusy(a.uid);
    setAccountsError('');
    try {
      // The commission first, so the advisor never signs in with a different one.
      const saved = await saveDeskItem('advisor', {
        email: a.email,
        name: a.displayName || a.email,
        commissionRate: startRates[a.uid] ?? FULL_RATE,
      });
      if (!saved.ok) throw new Error(saved.error);
      const reviewed = await reviewAccount(a.uid, 'approved', 'advisor');
      await load();
      if (reviewed.emailError) {
        setAccountsError(`${a.email} is approved, but the email with the sign-in details was not sent: ${reviewed.emailError} Choose "Send sign-in details" below.`);
      } else {
        onBanner(`${a.displayName || a.email} is approved. We have emailed them their username and password.`);
      }
    } catch (e) {
      setAccountsError(e instanceof Error && e.message ? e.message : 'This could not be saved. Please try again.');
    } finally {
      setBusy('');
    }
  };

  const sendAccess = async (a: AdvisorProfile) => {
    setBusy(a.id);
    setAccountsError('');
    const sent = await emailAdvisorAccess(a.id);
    setBusy('');
    if (sent.ok) onBanner(`The sign-in details are on their way to ${a.email}.`);
    else setAccountsError(sent.error || '');
  };

  const save = async () => {
    if (!editing) return;
    setBusy('edit');
    setError('');
    const result = await saveDeskItem('advisor', editing);
    setBusy('');
    if (!result.ok) return setError(result.error || '');
    onBanner(`${editing.agencyName} is saved.`);
    setEditing(null);
  };

  return (
    <div className="mt-6 space-y-8 text-xs">
      {advisorTotals(bookings).map((t) => (
        <dl key={t.currency} className={`${CARD} grid grid-cols-2 gap-x-4 gap-y-4 p-5 lg:grid-cols-4`}>
          {[
            ['Advisor bookings', String(t.bookings)],
            ['Net price received', money(t.receivedCents, t.currency)],
            ['Net price still open', money(t.openCents, t.currency)],
            ['Commission advisors keep', money(t.earnedCents + t.expectedCents, t.currency)],
          ].map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-slate-500">
                {label} ({t.currency})
              </dt>
              <dd className="mt-0.5 break-words font-display text-lg font-semibold tabular-nums text-foreground sm:text-xl">{value}</dd>
            </div>
          ))}
        </dl>
      ))}

      {accountsError && (
        <p role="alert" className="font-medium text-red-600">
          {accountsError}{' '}
          <button type="button" onClick={() => void load()} className="cursor-pointer underline">
            Try again
          </button>
        </p>
      )}

      {applications.length > 0 && (
        <section className="space-y-3">
          <h3 className="font-display text-base font-semibold text-foreground">Applications waiting for you ({applications.length})</h3>
          <ul className={`${CARD} divide-y divide-slate-200 dark:divide-slate-800`}>
            {applications.map((a) => {
              const p = a.registrationProfile || {};
              return (
                <li key={a.uid} className="grid gap-3 px-4 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:px-5">
                  <div className="min-w-0 break-words">
                    <p className="font-semibold text-foreground">{p.agencyName || a.displayName}</p>
                    <p className="text-slate-500">{[a.displayName, a.email, a.phone, a.country].filter(Boolean).join(' · ')}</p>
                    <p className="text-slate-500">
                      {[p.iataClia && `IATA or CLIA ${p.iataClia}`, p.website, p.yearsExperience, p.specialization].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-end gap-2">
                    <div className="w-24">
                      <span className={LABEL}>Commission</span>
                      <RateSelect
                        label={`Commission for ${a.email}`}
                        value={startRates[a.uid] ?? FULL_RATE}
                        onChange={(rate) => setStartRates((prev) => ({ ...prev, [a.uid]: rate }))}
                      />
                    </div>
                    <button type="button" disabled={busy !== ''} onClick={() => void approve(a)} className={PRIMARY}>
                      {busy === a.uid && <Loader2 className="size-3.5 animate-spin" />} Approve
                    </button>
                    <button type="button" onClick={onOpenTeam} className={SECONDARY}>
                      Decline in Team and access
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="space-y-3">
        <h3 className="font-display text-base font-semibold text-foreground">Approved advisors ({advisors.length})</h3>
        {accounts === null ? (
          <Empty>Loading...</Empty>
        ) : advisors.length === 0 ? (
          <Empty>No approved advisors yet. Agencies apply on the advisor page, and their applications appear here for you to approve.</Empty>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {advisors.map((a) => {
              const totals = advisorTotals(bookings.filter((b) => b.advisorDetails?.advisorEmail.toLowerCase() === a.email.toLowerCase()));
              return (
                <li key={a.id} className={`${CARD} flex min-w-0 flex-col gap-3 p-4`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 break-words">
                      <p className="text-sm font-semibold text-foreground">{a.agencyName}</p>
                      <p className="text-slate-500">{a.name}</p>
                    </div>
                    <p className="shrink-0 font-display text-lg font-semibold tabular-nums text-foreground">{a.commissionRate}%</p>
                  </div>
                  <p className="break-words text-slate-500">{[a.email, a.phone, a.country, a.iataClia].filter(Boolean).join(' · ')}</p>
                  <div className="tabular-nums text-foreground">
                    {totals.length === 0 && <p className="text-slate-500">No bookings yet</p>}
                    {totals.map((t) => (
                      <p key={t.currency}>
                        {t.bookings} {t.bookings === 1 ? 'booking' : 'bookings'} · earned {money(t.earnedCents, t.currency)} · expected{' '}
                        {money(t.expectedCents, t.currency)}
                      </p>
                    ))}
                  </div>
                  <div className="mt-auto flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setError('');
                        setEditing(a);
                      }}
                      className={SECONDARY}
                    >
                      <Pencil className="size-3" /> Commission and details
                    </button>
                    <button type="button" disabled={busy !== ''} onClick={() => void sendAccess(a)} className={SECONDARY}>
                      <KeyRound className="size-3" /> Send sign-in details
                    </button>
                    <a href={`mailto:${a.email}`} className={SECONDARY}>
                      <Mail className="size-3" /> Email
                    </a>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <button type="button" onClick={onOpenTeam} className="cursor-pointer font-semibold text-primary hover:underline">
          Remove an advisor's access in Team and access
        </button>
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h3 className="font-display text-base font-semibold text-foreground">
            Advisor bookings ({shown.length} of {bookings.length})
          </h3>
          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            <label className="relative min-w-0 flex-1 sm:w-64">
              <Search className="absolute left-3 top-3.5 size-3.5 text-slate-500" />
              <input
                type="search"
                aria-label="Search advisor bookings"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Agency, client or reference"
                className={`${FIELD} pl-8`}
              />
            </label>
            <div className="w-44">
              <select aria-label="Payment" value={show} onChange={(e) => setShow(e.target.value as typeof show)} className={FIELD}>
                <option value="all">All bookings</option>
                <option value="expected">Net price still open</option>
                <option value="earned">Net price received</option>
                <option value="none">Cancelled</option>
              </select>
            </div>
          </div>
        </div>
        {shown.length === 0 ? (
          <Empty>{desk.status === 'loading' ? 'Loading...' : 'No advisor bookings match.'}</Empty>
        ) : (
          <ul className={`${CARD} divide-y divide-slate-200 dark:divide-slate-800`}>
            {shown.map((b) => {
              const d = b.advisorDetails;
              const state = commissionState(b);
              const [label, tone] = {
                earned: ['Net price received', 'text-emerald-700 dark:text-emerald-400'],
                expected: ['Net price still open', 'text-amber-700 dark:text-amber-400'],
                none: [b.status === 'cancelled' ? 'Cancelled' : 'Refunded', 'text-red-600 dark:text-red-400'],
              }[state];
              return (
                <li key={b.id} className="space-y-3 px-4 py-4 sm:px-5">
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1.6fr)_minmax(0,1.2fr)]">
                    <div className="min-w-0 break-words">
                      <p className="font-mono font-semibold text-foreground">{b.reference}</p>
                      <p className="font-semibold text-foreground">{d?.agencyName}</p>
                      <p className="text-slate-500">
                        {d?.advisorName} · booked {b.createdAt.slice(0, 10)}
                      </p>
                    </div>
                    <div className="min-w-0 break-words">
                      <p className="font-semibold text-foreground">{b.tourTitle}</p>
                      <p className="text-slate-500">
                        {b.leadName} · {b.guests} {b.guests === 1 ? 'traveller' : 'travellers'} · departs {b.departureDate}
                      </p>
                    </div>
                    <div className="min-w-0 tabular-nums">
                      <p className="text-slate-500">Client price {money(b.totalPriceCents, b.currency)}</p>
                      <p className="text-slate-500">
                        Commission {d?.commissionRatePercent ?? 0}%, {money(d?.commissionAmountCents || 0, b.currency)}
                      </p>
                      <p className="font-semibold text-foreground">Net price to us {money(netOf(b), b.currency)}</p>
                      <p className={`font-semibold ${tone}`}>{label}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button type="button" onClick={() => setPayments(b)} className={SECONDARY}>
                      Payments
                    </button>
                    <button type="button" onClick={() => onClients(b)} className={SECONDARY}>
                      <Users className="size-3" /> Client details
                    </button>
                    <button type="button" onClick={() => onVoucher(b)} className={SECONDARY}>
                      <Printer className="size-3" /> Voucher
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {payments && <BookingPaymentsModal booking={all.find((b) => b.id === payments.id) || payments} onClose={() => setPayments(null)} />}
      {editing && (
        <FormModal
          title={editing.email}
          intro="A new commission counts for bookings made from now on. Earlier bookings keep theirs."
          error={error}
          saving={busy === 'edit'}
          saveLabel="Save"
          onClose={() => setEditing(null)}
          onSubmit={() => void save()}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <span className={LABEL}>Commission</span>
              <RateSelect
                label="Commission"
                value={editing.commissionRate ?? FULL_RATE}
                onChange={(commissionRate) => setEditing({ ...editing, commissionRate })}
              />
            </div>
            {DETAILS.map(([name, label]) => (
              <label key={name} className={LABEL}>
                {label}
                <input
                  required={name === 'name' || name === 'agencyName'}
                  value={editing[name] || ''}
                  onChange={(e) => setEditing({ ...editing, [name]: e.target.value })}
                  className={FIELD}
                />
              </label>
            ))}
          </div>
        </FormModal>
      )}
    </div>
  );
};
