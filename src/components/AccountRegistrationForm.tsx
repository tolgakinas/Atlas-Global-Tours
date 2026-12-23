import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Loader2,
  UserPlus,
} from 'lucide-react';
import { useAuth, type RegistrationProfileData } from '../context/AuthContext';

export type RegistrableRole = 'traveller' | 'operations' | 'advisor';

interface AccountRegistrationFormProps {
  role: RegistrableRole;
  onBackToSignIn?: () => void;
}

const ROLE_META: Record<
  RegistrableRole,
  {
    title: string;
    subtitle: string;
    submitLabel: string;
    approvalHint: string;
  }
> = {
  traveller: {
    title: 'Traveler Account Registration',
    subtitle: 'Create a personal traveler profile for bookings, flight details, and vouchers.',
    submitLabel: 'Submit Traveler Registration',
    approvalHint:
      'All new traveler accounts are reviewed by Atlas Global Tours before portal sign-in is activated.',
  },
  operations: {
    title: 'Operations Staff Registration',
    subtitle: 'Request a scoped Operations Desk account for dispatch, manifests, and schedules.',
    submitLabel: 'Submit Operations Application',
    approvalHint:
      'Operations accounts require Master Admin approval and remain strictly scoped to field operations.',
  },
  advisor: {
    title: 'Travel Advisor & Agency Registration',
    subtitle: 'Apply for B2B partner access, flexible agency commission rates, and white-label vouchers.',
    submitLabel: 'Submit Advisor Application',
    approvalHint:
      'We review every application. Once you are approved, we email you your username and password.',
  },
};

export const AccountRegistrationForm: React.FC<AccountRegistrationFormProps> = ({
  role,
  onBackToSignIn,
}) => {
  const { registerAccount } = useAuth();
  const meta = ROLE_META[role];

  // Shared fields
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [country, setCountry] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Traveller fields
  const [passportCountry, setPassportCountry] = useState('');
  const [emergencyContactName, setEmergencyContactName] = useState('');
  const [emergencyContactPhone, setEmergencyContactPhone] = useState('');
  const [dietaryNotes, setDietaryNotes] = useState('');
  const [travelInterests, setTravelInterests] = useState('');

  // Operations fields
  const [department, setDepartment] = useState('Field Dispatch & Logistics');
  const [jobTitle, setJobTitle] = useState('');
  const [baseCity, setBaseCity] = useState('');
  const [employeeCode, setEmployeeCode] = useState('');
  const [experienceNotes, setExperienceNotes] = useState('');

  // Advisor fields
  const [agencyName, setAgencyName] = useState('');
  const [iataClia, setIataClia] = useState('');
  const [website, setWebsite] = useState('');
  const [yearsExperience, setYearsExperience] = useState('2–5 years');
  const [specialization, setSpecialization] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedInfo, setSubmittedInfo] = useState<{
    email: string;
    message: string;
    pendingApproval: boolean;
  } | null>(null);
  // The page gets shorter once the form is gone, so bring the message into view.
  const sentRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (submittedInfo) sentRef.current?.scrollIntoView({ block: 'center' });
  }, [submittedInfo]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (fullName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!email.trim().includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (phone.trim().length < 6) {
      setError('Please enter a valid phone number including country code.');
      return;
    }
    if (role !== 'advisor' && password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (role !== 'advisor' && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    let registrationProfile: RegistrationProfileData = {};
    if (role === 'traveller') {
      registrationProfile = {
        passportCountry: passportCountry.trim() || undefined,
        emergencyContactName: emergencyContactName.trim() || undefined,
        emergencyContactPhone: emergencyContactPhone.trim() || undefined,
        dietaryNotes: dietaryNotes.trim() || undefined,
        travelInterests: travelInterests.trim() || undefined,
      };
    } else if (role === 'operations') {
      if (!department.trim()) {
        setError('Please select your operations department.');
        return;
      }
      if (!jobTitle.trim()) {
        setError('Please enter your job title or role.');
        return;
      }
      registrationProfile = {
        department: department.trim(),
        jobTitle: jobTitle.trim(),
        baseCity: baseCity.trim() || undefined,
        employeeCode: employeeCode.trim() || undefined,
        experienceNotes: experienceNotes.trim() || undefined,
      };
    } else if (role === 'advisor') {
      if (!agencyName.trim()) {
        setError('Agency or Company Name is required.');
        return;
      }
      registrationProfile = {
        agencyName: agencyName.trim(),
        iataClia: iataClia.trim() || undefined,
        website: website.trim() || undefined,
        yearsExperience: yearsExperience.trim() || undefined,
        specialization: specialization.trim() || undefined,
      };
    }

    setSubmitting(true);
    try {
      const result = await registerAccount({
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        password,
        phone: phone.trim(),
        country: country.trim() || undefined,
        requestedRole: role,
        registrationProfile,
      });

      if (!result.ok) {
        setError(result.error);
        return;
      }

      setSubmittedInfo({
        email: email.trim().toLowerCase(),
        message: result.message,
        pendingApproval: result.pendingApproval,
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedInfo) {
    return (
      <div ref={sentRef} className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 p-5 space-y-4">
        <div className="flex items-start gap-3">
          {submittedInfo.pendingApproval ? (
            <Clock className="size-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          ) : (
            <CheckCircle2 className="size-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          )}
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              {submittedInfo.pendingApproval
                ? 'Application Received — Pending Admin Approval'
                : 'Account Created'}
            </h3>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {submittedInfo.message}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 pt-1">
              Registered email: <span className="font-mono font-semibold">{submittedInfo.email}</span>
            </p>
          </div>
        </div>

        {onBackToSignIn && (
          <button
            type="button"
            onClick={onBackToSignIn}
            className="w-full rounded-lg bg-slate-900 dark:bg-white px-4 py-2.5 text-xs font-semibold text-white dark:text-slate-900 hover:opacity-90 transition-opacity cursor-pointer"
          >
            Back to Sign In
          </button>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 text-xs">
      <div>
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{meta.title}</h3>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          {meta.subtitle}
        </p>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300">
          <AlertCircle className="size-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Core Identity Fields */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Full Name *
          </label>
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="e.g. Leyla Demir"
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-400"
          />
        </div>
        <div>
          <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Email Address *
          </label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@company.com"
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-400"
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Phone Number *
          </label>
          <input
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+1 (555) 234-5678"
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-400"
          />
        </div>
        <div>
          <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Country / Residence *
          </label>
          <input
            type="text"
            required
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            placeholder="e.g. United States, Türkiye, UK"
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-400"
          />
        </div>
      </div>

      {/* Role-Specific Fields */}
      {role === 'traveller' && (
        <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Passport Nationality
              </label>
              <input
                type="text"
                value={passportCountry}
                onChange={(e) => setPassportCountry(e.target.value)}
                placeholder="e.g. Canadian, British"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-400"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Dietary / Mobility Notes
              </label>
              <input
                type="text"
                value={dietaryNotes}
                onChange={(e) => setDietaryNotes(e.target.value)}
                placeholder="e.g. Vegetarian, None"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-400"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Emergency Contact Name
              </label>
              <input
                type="text"
                value={emergencyContactName}
                onChange={(e) => setEmergencyContactName(e.target.value)}
                placeholder="Full name of next of kin"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-400"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Emergency Contact Phone
              </label>
              <input
                type="tel"
                value={emergencyContactPhone}
                onChange={(e) => setEmergencyContactPhone(e.target.value)}
                placeholder="+1 (555) 987-6543"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-400"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Preferred Travel Styles / Regions
            </label>
            <input
              type="text"
              value={travelInterests}
              onChange={(e) => setTravelInterests(e.target.value)}
              placeholder="e.g. Cultural small-group tours, Cappadocia, Silk Road"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-400"
            />
          </div>
        </div>
      )}

      {role === 'operations' && (
        <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Operations Department *
              </label>
              <select
                required
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-400"
              >
                <option value="Field Dispatch & Logistics">Field Dispatch &amp; Logistics</option>
                <option value="Guide & Fleet Coordination">Guide &amp; Fleet Coordination</option>
                <option value="Reservations & Manifests">Reservations &amp; Manifests</option>
                <option value="Client Inquiries & Quotes">Client Inquiries &amp; Quotes</option>
                <option value="Ground Operations">Ground Operations</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Job Title *
              </label>
              <input
                type="text"
                required
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="e.g. Operations Coordinator"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-400"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Base City / Office
              </label>
              <input
                type="text"
                value={baseCity}
                onChange={(e) => setBaseCity(e.target.value)}
                placeholder="e.g. Istanbul, Cappadocia"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-400"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Staff / Employee ID (Optional)
              </label>
              <input
                type="text"
                value={employeeCode}
                onChange={(e) => setEmployeeCode(e.target.value)}
                placeholder="e.g. OPS-204"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-400"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Shift / Operational Notes
            </label>
            <textarea
              rows={2}
              value={experienceNotes}
              onChange={(e) => setExperienceNotes(e.target.value)}
              placeholder="Regions covered, languages spoken, or supervising manager..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-400"
            />
          </div>
        </div>
      )}

      {role === 'advisor' && (
        <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Agency / Company Name *
              </label>
              <input
                type="text"
                required
                value={agencyName}
                onChange={(e) => setAgencyName(e.target.value)}
                placeholder="e.g. Virtuoso Luxury Travel"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-400"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                IATA / CLIA / ARC / ABTA #
              </label>
              <input
                type="text"
                value={iataClia}
                onChange={(e) => setIataClia(e.target.value)}
                placeholder="e.g. IATA-0928419"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-400"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Agency Website
              </label>
              <input
                type="url"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://youragency.com"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-400"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Years in Travel Trade
              </label>
              <select
                value={yearsExperience}
                onChange={(e) => setYearsExperience(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-400"
              >
                <option value="Under 2 years">Under 2 years</option>
                <option value="2–5 years">2–5 years</option>
                <option value="5–10 years">5–10 years</option>
                <option value="10+ years">10+ years</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Client Market &amp; Specialization
            </label>
            <input
              type="text"
              value={specialization}
              onChange={(e) => setSpecialization(e.target.value)}
              placeholder="e.g. Luxury FIT, Heritage small groups, Honeymoon itineraries"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-400"
            />
          </div>
        </div>
      )}

      {role !== 'advisor' && (
      <div className="grid gap-3 sm:grid-cols-2 pt-2 border-t border-slate-200 dark:border-slate-800">
        <div>
          <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Create Password *
          </label>
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              placeholder="Minimum 8 characters"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 pr-9 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-400"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
            >
              {showPassword ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
            </button>
          </div>
        </div>
        <div>
          <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Confirm Password *
          </label>
          <input
            type={showPassword ? 'text' : 'password'}
            required
            minLength={8}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            autoComplete="new-password"
            placeholder="Re-enter password"
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-400"
          />
        </div>
      </div>
      )}

      <p className="text-[0.7rem] text-slate-500 dark:text-slate-400 leading-relaxed">
        {meta.approvalHint}
      </p>

      <button
        type="submit"
        disabled={submitting}
        className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 dark:bg-white px-4 py-2.5 text-xs font-semibold text-white dark:text-slate-900 hover:opacity-90 transition-opacity disabled:opacity-50 cursor-pointer"
      >
        {submitting ? <Loader2 className="size-4 animate-spin" /> : <UserPlus className="size-4" />}
        <span>{submitting ? 'Submitting Registration...' : meta.submitLabel}</span>
      </button>
    </form>
  );
};
