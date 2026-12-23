import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Clock,
  Compass,
  Globe,
  Loader2,
  Phone,
  RefreshCw,
  Search,
  ShieldCheck,
  User,
  Users,
  XCircle,
} from 'lucide-react';
import { listAccounts, reviewAccount, setAccountRole, type AccountRecord } from '../services/accounts';
import {
  type AccountApprovalStatus,
  type RegistrationProfileData,
  type UserRole,
} from '../context/AuthContext';

function toTeamUser(account: AccountRecord, index: number): TeamUserItem {
  return {
    id: index + 1,
    uid: account.uid,
    email: account.email,
    displayName: account.displayName,
    phone: account.phone,
    country: account.country,
    role: account.role,
    requestedRole: account.requestedRole,
    approvalStatus: account.approvalStatus,
    registrationProfile: account.registrationProfile as RegistrationProfileData | null,
    rejectionReason: account.rejectionReason,
    reviewedAt: account.reviewedAt,
    createdAt: account.createdAt,
  };
}

interface TeamUserItem {
  id: number;
  uid: string;
  email: string;
  displayName: string | null;
  phone: string | null;
  country: string | null;
  role: UserRole;
  requestedRole: UserRole | null;
  approvalStatus: AccountApprovalStatus;
  registrationProfile: RegistrationProfileData | null;
  rejectionReason: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

interface AdminTeamRolesCardProps {
  onBanner: (msg: string) => void;
  currentOperatorUid?: string | null;
}

type DirectoryFilterId = 'all' | 'pending' | 'rejected' | UserRole;

const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Admin',
  operations: 'Operations',
  advisor: 'Travel Advisor',
  traveller: 'Traveler',
};

const ROLE_DESCRIPTIONS: Array<{ role: string; scope: string }> = [
  {
    role: 'Admin',
    scope: 'Full Master Cockpit access, CMS edits, pricing, promo codes, media, approvals, and role assignments.',
  },
  {
    role: 'Operations',
    scope: 'Departures, bookings, passenger manifests, guides, inquiries, and operational notes.',
  },
  {
    role: 'Travel Advisor',
    scope: 'B2B partner portal, client reservations, net rates, and commission vouchers.',
  },
  {
    role: 'Traveler',
    scope: 'Personal booking history, passport/flight completion, and downloadable travel vouchers.',
  },
];

function formatJoinedDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return '—';
  }
}

function buildProfileHighlights(
  role: UserRole,
  profile: RegistrationProfileData | null
): Array<{ label: string; value: string }> {
  if (!profile) return [];
  const items: Array<{ label: string; value: string }> = [];

  if (role === 'advisor') {
    if (profile.agencyName) items.push({ label: 'Agency', value: profile.agencyName });
    if (profile.iataClia) items.push({ label: 'IATA / CLIA', value: profile.iataClia });
    if (profile.website) items.push({ label: 'Website', value: profile.website });
    if (profile.yearsExperience) items.push({ label: 'Experience', value: profile.yearsExperience });
    if (profile.specialization) items.push({ label: 'Focus', value: profile.specialization });
  } else if (role === 'operations') {
    if (profile.department) items.push({ label: 'Department', value: profile.department });
    if (profile.jobTitle) items.push({ label: 'Job Title', value: profile.jobTitle });
    if (profile.baseCity) items.push({ label: 'Base Office', value: profile.baseCity });
    if (profile.employeeCode) items.push({ label: 'Staff ID', value: profile.employeeCode });
    if (profile.experienceNotes) items.push({ label: 'Notes', value: profile.experienceNotes });
  } else {
    if (profile.passportCountry) items.push({ label: 'Passport', value: profile.passportCountry });
    if (profile.emergencyContactName) {
      const contact = profile.emergencyContactPhone
        ? `${profile.emergencyContactName} (${profile.emergencyContactPhone})`
        : profile.emergencyContactName;
      items.push({ label: 'Emergency Contact', value: contact });
    }
    if (profile.dietaryNotes) items.push({ label: 'Dietary / Mobility', value: profile.dietaryNotes });
    if (profile.travelInterests) items.push({ label: 'Interests', value: profile.travelInterests });
  }

  return items;
}

export const AdminTeamRolesCard: React.FC<AdminTeamRolesCardProps> = ({
  onBanner,
  currentOperatorUid,
}) => {
  const [users, setUsers] = useState<TeamUserItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingUid, setUpdatingUid] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterId, setFilterId] = useState<DirectoryFilterId>('all');

  // Pending approval inline controls
  const [approvalRoleChoice, setApprovalRoleChoice] = useState<Record<string, UserRole>>({});
  const [rejectingUid, setRejectingUid] = useState<string | null>(null);
  const [rejectionReasonDraft, setRejectionReasonDraft] = useState('');

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const accounts = await listAccounts();
      setUsers(accounts.map(toTeamUser));
    } catch {
      setError('Could not load team accounts. Only Master Admins can view the directory.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const handleRoleChange = async (targetUid: string, nextRole: UserRole) => {
    setUpdatingUid(targetUid);
    setError(null);
    try {
      const updated = await setAccountRole(targetUid, nextRole);
      setUsers((prev) =>
        prev.map((u) => (u.uid === targetUid ? { ...u, ...toTeamUser(updated, u.id - 1) } : u))
      );
      onBanner(`Updated ${updated.email} role to ${ROLE_LABELS[nextRole]}`);
    } catch {
      setError('Unable to update user role.');
    } finally {
      setUpdatingUid(null);
    }
  };

  const handleReviewApproval = async (
    target: TeamUserItem,
    approvalStatus: AccountApprovalStatus,
    assignedRole?: UserRole,
    rejectionReason?: string
  ) => {
    setUpdatingUid(target.uid);
    setError(null);
    try {
      const reviewed = await reviewAccount(target.uid, approvalStatus, assignedRole, rejectionReason);
      const updatedUser = toTeamUser(reviewed, target.id - 1);
      if (reviewed.emailError) setError(`Approved, but the email with the sign-in details was not sent: ${reviewed.emailError} You can send it from Advisors and finance.`);
      setUsers((prev) => prev.map((u) => (u.uid === target.uid ? { ...u, ...updatedUser } : u)));
      setRejectingUid(null);
      setRejectionReasonDraft('');

      if (approvalStatus === 'approved') {
        onBanner(
          `Approved ${updatedUser.displayName || updatedUser.email} as ${ROLE_LABELS[updatedUser.role]}`
        );
      } else if (approvalStatus === 'rejected') {
        onBanner(`Rejected registration for ${updatedUser.displayName || updatedUser.email}`);
      } else {
        onBanner(`Moved ${updatedUser.email} back to pending review`);
      }
    } catch {
      setError('Unable to update approval status. Only Master Admins can review accounts.');
    } finally {
      setUpdatingUid(null);
    }
  };

  const pendingUsers = useMemo(
    () => users.filter((u) => u.approvalStatus === 'pending'),
    [users]
  );

  const rejectedUsers = useMemo(
    () => users.filter((u) => u.approvalStatus === 'rejected'),
    [users]
  );

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      const matchFilter =
        filterId === 'all'
          ? true
          : filterId === 'pending'
            ? u.approvalStatus === 'pending'
            : filterId === 'rejected'
              ? u.approvalStatus === 'rejected'
              : u.role === filterId;

      const agency = u.registrationProfile?.agencyName?.toLowerCase() || '';
      const dept = u.registrationProfile?.department?.toLowerCase() || '';
      const phone = (u.phone || '').toLowerCase();
      const country = (u.country || '').toLowerCase();

      const matchQuery =
        !q ||
        u.email.toLowerCase().includes(q) ||
        (u.displayName && u.displayName.toLowerCase().includes(q)) ||
        phone.includes(q) ||
        country.includes(q) ||
        agency.includes(q) ||
        dept.includes(q);
      return matchFilter && matchQuery;
    });
  }, [users, searchQuery, filterId]);

  const roleCounts = useMemo(() => {
    const active = users.filter((u) => u.approvalStatus === 'approved');
    return {
      pending: pendingUsers.length,
      rejected: rejectedUsers.length,
      admin: active.filter((u) => u.role === 'admin').length,
      operations: active.filter((u) => u.role === 'operations').length,
      advisor: active.filter((u) => u.role === 'advisor').length,
      traveller: active.filter((u) => u.role === 'traveller').length,
    };
  }, [users, pendingUsers.length, rejectedUsers.length]);

  const filterTabs: Array<{ id: DirectoryFilterId; label: string; count?: number }> = [
    { id: 'all', label: 'All Accounts' },
    { id: 'pending', label: 'Pending Approval', count: roleCounts.pending },
    { id: 'admin', label: 'Admin' },
    { id: 'operations', label: 'Operations' },
    { id: 'advisor', label: 'Travel Advisor' },
    { id: 'traveller', label: 'Traveler' },
    ...(roleCounts.rejected > 0
      ? [{ id: 'rejected' as DirectoryFilterId, label: 'Rejected', count: roleCounts.rejected }]
      : []),
  ];

  return (
    <div className="space-y-6">
      {/* Header Summary */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">
            Team Accounts, Approvals &amp; Role Access
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Review incoming Traveler, Operations, and Travel Advisor registrations and manage live
            role access across all portals.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          {roleCounts.pending > 0 && (
            <>
              <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 px-2.5 py-1 font-semibold text-amber-800 dark:text-amber-300">
                <Clock className="size-3.5" />
                <span>{roleCounts.pending} Pending</span>
              </span>
              <span aria-hidden="true">·</span>
            </>
          )}
          <span>
            <strong className="font-semibold text-slate-900 dark:text-white">
              {roleCounts.admin}
            </strong>{' '}
            Admin
          </span>
          <span aria-hidden="true">·</span>
          <span>
            <strong className="font-semibold text-slate-900 dark:text-white">
              {roleCounts.operations}
            </strong>{' '}
            Operations
          </span>
          <span aria-hidden="true">·</span>
          <span>
            <strong className="font-semibold text-slate-900 dark:text-white">
              {roleCounts.advisor}
            </strong>{' '}
            Advisors
          </span>
          <button
            type="button"
            onClick={() => void loadUsers()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs text-red-700 dark:text-red-300">
          <AlertCircle className="size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Dedicated Pending Approvals Queue */}
      {!loading && pendingUsers.length > 0 && (
        <section className="rounded-xl border border-amber-300/80 dark:border-amber-900/70 bg-amber-50/50 dark:bg-amber-950/20 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200/80 dark:border-amber-900/60 px-5 py-3.5">
            <div className="flex items-center gap-2.5">
              <Clock className="size-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Pending Account Approvals ({pendingUsers.length})
              </h3>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Applicants cannot sign in until approved by a Master Administrator.
            </p>
          </div>

          <div className="divide-y divide-amber-200/60 dark:divide-amber-900/50">
            {pendingUsers.map((applicant) => {
              const requested = applicant.requestedRole || applicant.role || 'traveller';
              const selectedRole = approvalRoleChoice[applicant.uid] || requested;
              const highlights = buildProfileHighlights(requested, applicant.registrationProfile);
              const isUpdating = updatingUid === applicant.uid;
              const isRejectOpen = rejectingUid === applicant.uid;

              return (
                <div
                  key={applicant.uid}
                  className="bg-white/90 dark:bg-slate-900/80 px-5 py-4 space-y-3"
                >
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                    {/* Left: Applicant Identity & Role Metadata */}
                    <div className="space-y-2 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 dark:bg-slate-800 px-2 py-0.5 text-[0.68rem] font-semibold text-white">
                          {requested === 'advisor' ? (
                            <Building2 className="size-3" />
                          ) : requested === 'operations' ? (
                            <Compass className="size-3" />
                          ) : (
                            <User className="size-3" />
                          )}
                          <span>Requested: {ROLE_LABELS[requested]}</span>
                        </span>
                        <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                          {applicant.displayName || 'Unnamed Applicant'}
                        </h4>
                        <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                          {applicant.email}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
                        {applicant.phone && (
                          <span className="inline-flex items-center gap-1">
                            <Phone className="size-3 text-slate-400" />
                            <span>{applicant.phone}</span>
                          </span>
                        )}
                        {applicant.country && (
                          <span className="inline-flex items-center gap-1">
                            <Globe className="size-3 text-slate-400" />
                            <span>{applicant.country}</span>
                          </span>
                        )}
                        <span className="tabular-nums text-slate-500">
                          Applied {formatJoinedDate(applicant.createdAt)}
                        </span>
                      </div>

                      {highlights.length > 0 && (
                        <dl className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-x-5 gap-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                          {highlights.map((item) => (
                            <div key={item.label} className="min-w-0">
                              <dt className="text-[0.68rem] font-medium text-slate-400">
                                {item.label}
                              </dt>
                              <dd className="text-slate-800 dark:text-slate-200 font-medium break-words">
                                {item.value}
                              </dd>
                            </div>
                          ))}
                        </dl>
                      )}
                    </div>

                    {/* Right: Approve / Reject Controls */}
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <select
                        aria-label={`Assign role on approval for ${applicant.email}`}
                        value={selectedRole}
                        disabled={isUpdating}
                        onChange={(e) =>
                          setApprovalRoleChoice((prev) => ({
                            ...prev,
                            [applicant.uid]: e.target.value as UserRole,
                          }))
                        }
                        className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-400"
                      >
                        <option value="traveller">Approve as Traveler</option>
                        <option value="advisor">Approve as Advisor</option>
                        <option value="operations">Approve as Operations</option>
                        <option value="admin">Approve as Admin</option>
                      </select>

                      <button
                        type="button"
                        disabled={isUpdating}
                        onClick={() =>
                          void handleReviewApproval(applicant, 'approved', selectedRole)
                        }
                        className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
                      >
                        {isUpdating ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="size-3.5" />
                        )}
                        <span>Approve</span>
                      </button>

                      <button
                        type="button"
                        disabled={isUpdating}
                        onClick={() => {
                          if (isRejectOpen) {
                            setRejectingUid(null);
                            setRejectionReasonDraft('');
                          } else {
                            setRejectingUid(applicant.uid);
                            setRejectionReasonDraft('');
                          }
                        }}
                        className="inline-flex items-center gap-1.5 rounded-md border border-red-300 dark:border-red-900/70 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-semibold text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
                      >
                        <XCircle className="size-3.5" />
                        <span>Reject</span>
                      </button>
                    </div>
                  </div>

                  {isRejectOpen && (
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <input
                        type="text"
                        value={rejectionReasonDraft}
                        onChange={(e) => setRejectionReasonDraft(e.target.value)}
                        placeholder="Optional reason shown if the applicant tries to sign in (e.g. Unverified IATA number)"
                        className="flex-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-red-500"
                      />
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={isUpdating}
                          onClick={() =>
                            void handleReviewApproval(
                              applicant,
                              'rejected',
                              undefined,
                              rejectionReasonDraft
                            )
                          }
                          className="rounded-md bg-red-600 hover:bg-red-700 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer disabled:opacity-50 whitespace-nowrap"
                        >
                          Confirm Rejection
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRejectingUid(null);
                            setRejectionReasonDraft('');
                          }}
                          className="rounded-md border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Permission Level Reference Strip */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-100 dark:divide-slate-800">
          {ROLE_DESCRIPTIONS.map((item, idx) => (
            <div key={item.role} className={idx > 0 ? 'pt-3 sm:pt-0 sm:pl-4' : ''}>
              <p className="text-xs font-semibold text-slate-900 dark:text-white">{item.role}</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                {item.scope}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-900 p-1 border border-slate-200 dark:border-slate-800">
          {filterTabs.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilterId(f.id)}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                filterId === f.id
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <span>{f.label}</span>
              {typeof f.count === 'number' && f.count > 0 && (
                <span className="font-mono text-[0.68rem] opacity-75">({f.count})</span>
              )}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search name, email, phone, agency..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 pl-9 pr-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-400"
          />
        </div>
      </div>

      {/* High-Density Account Directory Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        {loading ? (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {[1, 2, 3].map((row) => (
              <div key={row} className="flex items-center justify-between px-5 py-3.5 animate-pulse">
                <div className="space-y-1.5">
                  <div className="h-3.5 w-36 rounded bg-slate-100 dark:bg-slate-800" />
                  <div className="h-3 w-48 rounded bg-slate-100 dark:bg-slate-800" />
                </div>
                <div className="h-8 w-32 rounded bg-slate-100 dark:bg-slate-800" />
              </div>
            ))}
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <Users className="mx-auto size-8 text-slate-300 dark:text-slate-700" />
            <h3 className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
              {users.length === 0 ? 'No accounts registered yet' : 'No accounts match your filter'}
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              {users.length === 0
                ? 'New registrations from the Traveler, Operations, and Advisor portals will appear here for approval and role assignment.'
                : 'Try clearing your search or selecting All Accounts.'}
            </p>
          </div>
        ) : (
          <div>
            <table className="block xl:table w-full text-left text-xs">
              <thead className="hidden xl:table-header-group border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3 font-semibold">Member &amp; Contact</th>
                  <th className="px-5 py-3 font-semibold">Email Address</th>
                  <th className="px-5 py-3 font-semibold">Approval Status</th>
                  <th className="px-5 py-3 font-semibold">Joined</th>
                  <th className="px-5 py-3 font-semibold text-right">Assigned Role</th>
                </tr>
              </thead>
              <tbody className="block xl:table-row-group divide-y divide-slate-100 dark:divide-slate-800">
                {filteredUsers.map((acct) => {
                  const isSelf = Boolean(currentOperatorUid && acct.uid === currentOperatorUid);
                  const isUpdating = updatingUid === acct.uid;
                  const subMeta = [
                    acct.phone,
                    acct.country,
                    acct.registrationProfile?.agencyName || acct.registrationProfile?.department,
                  ]
                    .filter(Boolean)
                    .join(' · ');

                  return (
                    <tr
                      key={acct.uid}
                      className="block py-2 xl:table-row xl:py-0 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="block xl:table-cell px-5 py-1 xl:py-3">
                        <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
                          <span>{acct.displayName || 'Registered User'}</span>
                          {isSelf && (
                            <span className="text-[0.68rem] font-medium text-slate-500 dark:text-slate-400">
                              (Current session)
                            </span>
                          )}
                        </div>
                        {subMeta && (
                          <p className="mt-0.5 text-[0.7rem] text-slate-500 dark:text-slate-400">
                            {subMeta}
                          </p>
                        )}
                      </td>
                      <td className="block xl:table-cell px-5 py-1 xl:py-3 font-mono text-slate-600 dark:text-slate-300 break-all">
                        {acct.email}
                      </td>
                      <td className="block xl:table-cell px-5 py-1 xl:py-3 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          {acct.approvalStatus === 'approved' ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                              <CheckCircle2 className="size-3.5" />
                              <span>Approved</span>
                            </span>
                          ) : acct.approvalStatus === 'pending' ? (
                            <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400 font-semibold">
                              <Clock className="size-3.5" />
                              <span>
                                Pending
                                {acct.requestedRole ? ` (${ROLE_LABELS[acct.requestedRole]})` : ''}
                              </span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-red-700 dark:text-red-400 font-semibold">
                              <XCircle className="size-3.5" />
                              <span>Rejected</span>
                            </span>
                          )}

                          {!isSelf && acct.approvalStatus !== 'approved' && (
                            <button
                              type="button"
                              disabled={isUpdating}
                              onClick={() =>
                                void handleReviewApproval(
                                  acct,
                                  'approved',
                                  acct.requestedRole || acct.role
                                )
                              }
                              className="text-[0.7rem] font-semibold text-emerald-700 dark:text-emerald-400 underline underline-offset-2 hover:opacity-80 cursor-pointer disabled:opacity-50"
                            >
                              Approve
                            </button>
                          )}
                          {!isSelf && acct.approvalStatus === 'approved' && acct.role !== 'admin' && (
                            <button
                              type="button"
                              disabled={isUpdating}
                              onClick={() =>
                                void handleReviewApproval(
                                  acct,
                                  'rejected',
                                  undefined,
                                  'Access revoked by Master Administrator.'
                                )
                              }
                              className="text-[0.7rem] font-medium text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer disabled:opacity-50"
                            >
                              Suspend
                            </button>
                          )}
                        </div>
                        {acct.approvalStatus === 'rejected' && acct.rejectionReason && (
                          <p className="mt-0.5 text-[0.68rem] text-red-600/80 dark:text-red-400/80 max-w-xs truncate">
                            {acct.rejectionReason}
                          </p>
                        )}
                      </td>
                      <td className="block xl:table-cell px-5 py-1 xl:py-3 text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                        {formatJoinedDate(acct.createdAt)}
                      </td>
                      <td className="block xl:table-cell px-5 py-1 xl:py-3 xl:text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          {isUpdating && <Loader2 className="size-3.5 animate-spin text-slate-400" />}
                          <select
                            aria-label={`Role for ${acct.email}`}
                            value={acct.role}
                            disabled={isUpdating || isSelf}
                            onChange={(e) =>
                              void handleRoleChange(acct.uid, e.target.value as UserRole)
                            }
                            className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs font-semibold text-slate-900 dark:text-white disabled:opacity-55 focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-400"
                          >
                            <option value="traveller">Traveler</option>
                            <option value="advisor">Travel Advisor</option>
                            <option value="operations">Operations</option>
                            <option value="admin">Admin</option>
                          </select>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="flex items-start gap-2.5 text-xs text-slate-500 dark:text-slate-400 px-1">
        <ShieldCheck className="size-4 text-slate-400 shrink-0 mt-0.5" />
        <span>
          Approval decisions and role changes take effect immediately on the server. Approving a
          Travel Advisor automatically provisions their agency profile in the Advisor Portal. At
          least one approved Admin account is always protected.
        </span>
      </div>
    </div>
  );
};
