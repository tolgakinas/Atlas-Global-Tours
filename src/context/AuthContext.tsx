import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import type { AccountRecord } from '../services/accounts';
import { loadAccounts, loadFirebaseAuth, whenPageIdle } from '../services/firebaseLoader';
import { apiFetchJson } from '../utils/apiClient';
import {
  clearUserSessionToken,
  getActiveBearerToken,
  getUserSessionToken,
  setUserSessionToken,
} from '../utils/adminSession';
import { generateBookingReference, resolveTourCode } from '../utils/bookingReference';
import { TOURS_DATA } from '../data/toursData';
import type { InstallmentItem, InstallmentTerms } from '../utils/paymentPlans';
import type { BookingFlightDetails, BookingTraveller } from '../utils/travellerDetails';

export type { BookingFlightDetails, BookingTraveller, FlightLeg } from '../utils/travellerDetails';

export type UserRole = 'traveller' | 'operations' | 'admin' | 'advisor';
export type AccountApprovalStatus = 'pending' | 'approved' | 'rejected';

export interface RegistrationProfileData {
  // Traveller fields
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  passportCountry?: string;
  travelInterests?: string;
  dietaryNotes?: string;
  // Operations fields
  department?: string;
  jobTitle?: string;
  baseCity?: string;
  employeeCode?: string;
  experienceNotes?: string;
  // Advisor fields
  agencyName?: string;
  iataClia?: string;
  website?: string;
  yearsExperience?: string;
  specialization?: string;
}

export interface RegisterAccountPayload {
  fullName: string;
  email: string;
  password: string;
  phone: string;
  country?: string;
  requestedRole: 'traveller' | 'operations' | 'advisor';
  registrationProfile?: RegistrationProfileData;
}

export interface User {
  id: string;
  uid?: string;
  name: string;
  email: string;
  phone?: string;
  country?: string;
  photoUrl?: string | null;
  role: UserRole;
  approvalStatus?: AccountApprovalStatus;
}

/** App user from a Firebase account profile (users/{uid} in Firestore). */
function userFromAccount(account: AccountRecord): User {
  return {
    id: account.uid,
    uid: account.uid,
    email: account.email,
    name: account.displayName || account.email.split('@')[0] || 'Traveler',
    phone: account.phone || undefined,
    country: account.country || undefined,
    photoUrl: account.photoUrl,
    role: account.role,
    approvalStatus: account.approvalStatus,
  };
}

export interface ClientPassengerInfo {
  id: string;
  firstName: string;
  middleName?: string;
  lastName: string;
  gender: 'Female' | 'Male' | 'Other' | 'Prefer not to say';
  dob: string;
  passportNumber: string;
  passportExpiry: string;
  passportCountry: string;
  phone?: string;
  email?: string;
  dietaryRequirements: string;
  medicalConditions: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  roomPreference?: 'Single' | 'Double' | 'Twin';
}

export interface AdvisorBookingDetails {
  advisorId: string;
  advisorName: string;
  advisorEmail: string;
  agencyName: string;
  iataCliaNumber?: string;
  commissionRatePercent: number; // 0 to 20%
  grossAmountCents: number;
  commissionAmountCents: number;
  netOperatorAmountCents: number;
  paymentMethod: 'credit_card' | 'debit_card';
  cardLast4?: string;
  cardholderName?: string;
  financeNotified: boolean;
  financeNotifiedAt?: string;
  financeNotificationNotes?: string;
  clients: ClientPassengerInfo[];
}

export interface StaffMessage {
  /** Emails have a subject; notes do not. */
  subject?: string;
  /** An email from the traveller, read from the team's mailbox. */
  in?: boolean;
  from?: string;
  /** An automatic reply, or already answered from the mailbox. */
  closed?: boolean;
  /** Found in the spam folder. */
  spam?: boolean;
  /** Names of attached files, which stay in the mailbox. */
  files?: string[];
  text: string;
  by: string;
  at: string;
}

export interface Booking {
  id: string;
  reference: string;
  tourCode?: string;
  tourType?: 'multi_day' | 'day';
  tourId: string;
  tourSlug: string;
  tourTitle: string;
  tourImage: string;
  departureDate: string;
  guests: number;
  totalPriceCents: number;
  currency: string;
  leadName: string;
  leadEmail: string;
  leadPhone: string;
  specialRequests?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  dietaryNotes?: string;
  travellers?: BookingTraveller[];
  flightDetails?: BookingFlightDetails;
  paymentStatus: 'paid' | 'deposit_paid' | 'pending' | 'refunded';
  paymentPlan?: 'deposit_installments' | 'full_pay' | 'wire';
  installmentTerms?: InstallmentTerms;
  grossTotalCents?: number;
  promoCode?: string;
  promoDiscountCents?: number;
  fullPayDiscountCents?: number;
  paidAmountCents?: number;
  remainingBalanceCents?: number;
  stripePaymentIntentId?: string;
  installments?: InstallmentItem[];
  status: 'confirmed' | 'pending' | 'cancelled';
  assignedGuide?: string;
  internalNotes?: string;
  /** Emails the team sent from the operations desk. Only staff receive these. */
  staffMessages?: StaffMessage[];
  /** When the team decided that the last answer needs no reply. */
  mailHandledAt?: string;
  createdAt: string;
  isAdvisorBooking?: boolean;
  advisorDetails?: AdvisorBookingDetails;
  /** When the server last saved a change. */
  updatedAt?: string;
  /** Hotels, meeting point and guide, filled in by the operations team for the whole departure. */
  tripDetails?: TripDetails;
  /** Lets this browser open and change the booking on the server without signing in. */
  accessKey?: string;
  /** Changes made here that the server has not confirmed yet. */
  unsynced?: Partial<Booking>;
  /** Loaded for a signed-in user: never kept on this device. */
  remoteOnly?: boolean;
}

export interface TripHotel {
  name: string;
  city: string;
  address: string;
  phone: string;
  checkIn: string;
  checkOut: string;
}

export interface TripDetails {
  tourSlug: string;
  departureDate: string;
  hotels: TripHotel[];
  meetingPoint: string;
  meetingTime: string;
  guideName: string;
  guidePhone: string;
  notes: string;
  updatedAt?: string;
}

/** What the operations desk keeps about a departure; its seats are counted from the bookings. */
export interface DepartureRecord {
  id: string;
  tourSlug: string;
  startDate: string;
  endDate?: string;
  capacity?: number;
  status: 'guaranteed' | 'confirmed' | 'filling_fast' | 'sold_out' | 'cancelled';
  driverVehicle?: string;
  notes?: string;
}

export interface Departure extends DepartureRecord {
  tourCode: string;
  tourTitle: string;
  isDayTour: boolean;
  endDate: string;
  capacity: number;
  bookedSeats: number;
  assignedGuide: string | null;
}

export interface Inquiry {
  id: string;
  /** The website form it came from, or "Added by staff". */
  source?: string;
  bookingReference?: string;
  name: string;
  email: string;
  phone?: string;
  destination?: string;
  travelDate?: string;
  guests?: string;
  message: string;
  status: 'new' | 'contacted' | 'quoted' | 'booked' | 'archived';
  assignedStaff?: string;
  /** Notes for the team; those with a subject are emails that were sent. */
  noteLog?: StaffMessage[];
  mailHandledAt?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface Guide {
  id: string;
  name: string;
  licenseNo?: string;
  languages?: string[];
  speciality?: string;
  phone?: string;
  email?: string;
  status: 'available' | 'on_tour' | 'unavailable';
}

/** A ready-made email; {name} and other words in curly brackets are filled in. */
export interface EmailTemplate {
  id: string;
  name: string;
  use: 'inquiry' | 'booking';
  subject: string;
  body: string;
}

/** The operations team's shared records, loaded for signed-in staff and never kept on this device. */
export interface OpsDesk {
  status: 'loading' | 'ready' | 'denied' | 'offline';
  updatedAt?: number;
  inquiries: Inquiry[];
  departures: DepartureRecord[];
  guides: Guide[];
  templates: EmailTemplate[];
  mailbox?: Mailbox;
}

/** Where travellers' answers are read, and what went wrong if they cannot be. */
export interface Mailbox {
  address: string;
  checkedAt: string | null;
  problem: 'setup' | 'connect' | 'login' | 'read' | null;
}

export type DeskKind = 'inquiry' | 'departure' | 'guide' | 'template';

export interface RegisteredAdvisor {
  id: string;
  name: string;
  email: string;
  agencyName: string;
  iataClia?: string;
  phone?: string;
  country?: string;
  defaultCommissionRate: number; // 0 to 20, defaults to 20
  joinedDate: string;
}

interface AuthContextType {
  user: User | null;
  authLoading: boolean;
  signInWithGoogle: () => Promise<User | null>;
  signInWithEmailPassword: (
    email: string,
    password: string,
    portal?: 'traveller' | 'operations' | 'advisor' | 'admin'
  ) => Promise<
    | { ok: true; user: User; advisor: RegisteredAdvisor | null }
    | { ok: false; error: string; approvalStatus?: AccountApprovalStatus }
  >;
  registerAccount: (
    payload: RegisterAccountPayload
  ) => Promise<{ ok: true; pendingApproval: boolean; message: string } | { ok: false; error: string }>;
  sendPasswordReset: (email: string) => Promise<{ ok: true } | { ok: false; error: string }>;
  login: (email: string, name?: string, role?: UserRole) => void;
  logout: () => void;
  lookupBooking: (reference: string, email: string) => Booking | null;
  /** Opens a booking on this device; the server first emails a code to the lead traveller. */
  lookupBookingRemote: (
    reference: string,
    email: string,
    code?: string
  ) => Promise<{ booking?: Booking; codeSent?: boolean; error?: string }>;
  /** Loads the current state of the bookings this visitor or user may see. */
  refreshBookings: () => Promise<void>;
  /** Forgets bookings loaded for a signed-in user. */
  clearRemoteBookings: () => void;
  changePaymentPlan: (reference: string, terms: number) => Promise<{ ok: boolean; error?: string }>;
  trips: TripDetails[];
  saveTripDetails: (trip: TripDetails) => Promise<{ ok: boolean; error?: string }>;
  refreshFromDatabase: () => Promise<void>;
  bookings: Booking[];
  addBooking: (
    booking: Omit<Booking, 'id' | 'reference' | 'status' | 'createdAt' | 'paymentStatus'> & {
      paymentStatus?: Booking['paymentStatus'];
      reference?: string;
    }
  ) => Booking;
  /** Resolves to true once the server has the change. */
  updateBooking: (reference: string, updated: Partial<Booking>) => Promise<boolean>;
  cancelBooking: (reference: string) => void;
  desk: OpsDesk;
  /** Saves an enquiry, departure or guide for the whole team; only the fields given change. */
  saveDeskItem: (kind: DeskKind, item: object, note?: string) => Promise<{ ok: boolean; error?: string }>;
  removeDeskItem: (kind: DeskKind, item: object) => Promise<{ ok: boolean; error?: string }>;
  /** Emails the person of an enquiry or booking, and keeps the email with it. */
  /** Marks the traveller's last email as needing no reply. */
  closeAnswer: (to: { inquiry?: Inquiry; booking?: Booking }) => Promise<{ ok: boolean; error?: string }>;
  sendStaffMessage: (
    to: { inquiry?: Inquiry; booking?: Booking },
    subject: string,
    message: string
  ) => Promise<{ ok: boolean; error?: string }>;

  // Travel Advisor Portal Capabilities
  currentAdvisor: RegisteredAdvisor | null;
  registeredAdvisors: RegisteredAdvisor[];
  advisorLogin: (email: string) => RegisteredAdvisor | null;
  advisorRegister: (data: Omit<RegisteredAdvisor, 'id' | 'joinedDate'>) => RegisteredAdvisor;
  advisorLogout: () => void;
  createAdvisorBooking: (params: {
    reference?: string;
    tourCode?: string;
    tourId: string;
    tourSlug: string;
    tourTitle: string;
    tourImage: string;
    departureDate: string;
    guests: number;
    totalPriceCents: number;
    currency: string;
    commissionRatePercent: number;
    clients: ClientPassengerInfo[];
    paymentMethod: 'credit_card' | 'debit_card';
    cardLast4: string;
    cardholderName: string;
    specialRequests?: string;
    promoCode?: string;
    promoDiscountCents?: number;
    fullPayDiscountCents?: number;
    grossTotalBeforeDiscountCents?: number;
    publishedRetailCents?: number;
    commissionAmountCents?: number;
    netOperatorAmountCents?: number;
  }) => Booking;
  notifyFinanceForBooking: (reference: string, notes?: string) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Initial Registered Advisors
export const INITIAL_ADVISORS: RegisteredAdvisor[] = [
  {
    id: 'adv-1',
    name: 'Sarah Jenkins',
    email: 'advisor@atlasglobaltours.com',
    agencyName: 'Virtuoso Travel Specialists NYC',
    iataClia: 'IATA-0928419',
    phone: '+1 (212) 849-2041',
    country: 'United States',
    defaultCommissionRate: 20,
    joinedDate: '2025-01-15',
  },
  {
    id: 'adv-2',
    name: 'Tolga Kınas',
    email: 'tolgakinas@gmail.com',
    agencyName: 'Atlas Premier Bespoke Journeys',
    iataClia: 'ARC-7849102',
    phone: '+1 (206) 555-0199',
    country: 'United States',
    defaultCommissionRate: 20,
    joinedDate: '2025-03-01',
  },
  {
    id: 'adv-3',
    name: 'Marcus Beaumont',
    email: 'marcus@signaturetravel.co.uk',
    agencyName: 'Signature Luxury Escapes London',
    iataClia: 'ABTA-P92041',
    phone: '+44 20 7946 0912',
    country: 'United Kingdom',
    defaultCommissionRate: 15,
    joinedDate: '2025-02-10',
  },
];

// Sample bookings that earlier versions of the site kept in every browser.
const DEMO_REFERENCES = new Set(['ISET261130-774', 'ISET261130-849', 'CAT261129-391']);

function newAccessKey(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, '0')).join('');
}

const sameBooking = (a: Booking, b: Booking) =>
  a.reference.toUpperCase() === b.reference.toUpperCase() && a.leadEmail.toLowerCase() === b.leadEmail.toLowerCase();

/** Puts the server's bookings over the local ones, keeping what only this browser knows. */
function mergeBookings(local: Booking[], remote: Booking[]): Booking[] {
  const merged = local.map((b) => {
    const update = remote.find((r) => sameBooking(r, b));
    return update ? { ...b, ...update, ...b.unsynced, accessKey: b.accessKey, unsynced: b.unsynced } : b;
  });
  const added = remote.filter((r) => !local.some((b) => sameBooking(r, b))).map((r) => ({ ...r, remoteOnly: true }));
  return [...added, ...merged];
}

interface SyncAnswer {
  ok?: boolean;
  bookings?: Booking[];
  missing?: string[];
  trips?: TripDetails[];
  /** For staff only. */
  desk?: Pick<OpsDesk, 'inquiries' | 'departures' | 'guides' | 'templates'> | null;
}

const EMPTY_DESK: OpsDesk = { status: 'loading', inquiries: [], departures: [], guides: [], templates: [] };
const DESK_LISTS = { inquiry: 'inquiries', departure: 'departures', guide: 'guides', template: 'templates' } as const;

/** Departures, guides and enquiries that this browser kept before the server did, without the old samples. */
function oldDeskItems(): Array<{ key: string; kind: DeskKind; items: Array<Record<string, unknown>> }> {
  const read = (key: string): Array<Record<string, any>> => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) || '[]');
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  };
  return [
    {
      key: 'agt_departures_v3',
      kind: 'departure',
      items: read('agt_departures_v3')
        .filter((d) => !/^dep-[1-6]$/.test(d.id))
        .map((d) => ({ ...d, notes: [d.assignedGuide && `Guide: ${d.assignedGuide}`, d.notes].filter(Boolean).join('. ') })),
    },
    { key: 'agt_guides_v2', kind: 'guide', items: read('agt_guides_v2').filter((g) => !/^g-[1-4]$/.test(g.id)) },
    {
      key: 'agt_inquiries_v2',
      kind: 'inquiry',
      items: read('agt_inquiries_v2').filter((i) => !/^inq-[12]$/.test(i.id)),
    },
  ];
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // User Session (synced from Firebase Auth + PostgreSQL users table)
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);

  // Registered Advisors List
  const [registeredAdvisors, setRegisteredAdvisors] = useState<RegisteredAdvisor[]>(() => {
    try {
      const saved = localStorage.getItem('agt_registered_advisors_v1');
      return saved ? JSON.parse(saved) : INITIAL_ADVISORS;
    } catch {
      return INITIAL_ADVISORS;
    }
  });

  // Current Logged-in Advisor Session
  const [currentAdvisor, setCurrentAdvisor] = useState<RegisteredAdvisor | null>(() => {
    try {
      const saved = localStorage.getItem('agt_advisor_session_v1');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  // Bookings
  const [bookings, setBookings] = useState<Booking[]>(() => {
    try {
      const saved: Booking[] = JSON.parse(localStorage.getItem('agt_bookings_v3') || '[]');
      return saved.filter((b) => !DEMO_REFERENCES.has(b.reference));
    } catch {
      return [];
    }
  });

  const [desk, setDesk] = useState<OpsDesk>(EMPTY_DESK);

  const refreshFromDatabase = useCallback(async () => {
    try {
      const res = await apiFetchJson<{
        ok?: boolean;
        user?: {
          uid: string;
          email: string;
          displayName?: string | null;
          phone?: string | null;
          photoUrl?: string | null;
          role: UserRole;
        } | null;
        bookings?: Booking[];
        advisors?: RegisteredAdvisor[];
      }>('/api/db/bootstrap');

      if (!res.ok || !res.data.ok) return;

      if (res.data.user) {
        setUser({
          id: res.data.user.uid,
          uid: res.data.user.uid,
          email: res.data.user.email,
          name: res.data.user.displayName || res.data.user.email.split('@')[0],
          phone: res.data.user.phone || undefined,
          photoUrl: res.data.user.photoUrl || null,
          role: res.data.user.role,
        });
      }

      if (Array.isArray(res.data.bookings) && res.data.bookings.length > 0) {
        setBookings((prev) => {
          const byRef = new Map<string, Booking>();
          res.data.bookings!.forEach((b) => byRef.set(b.reference.toUpperCase(), b));
          prev.forEach((b) => {
            const key = b.reference.toUpperCase();
            if (!byRef.has(key)) byRef.set(key, b);
          });
          return Array.from(byRef.values());
        });
      }

      if (Array.isArray(res.data.advisors) && res.data.advisors.length > 0) {
        setRegisteredAdvisors((prev) => {
          const byEmail = new Map<string, RegisteredAdvisor>();
          res.data.advisors!.forEach((a) => byEmail.set(a.email.toLowerCase(), a));
          prev.forEach((a) => {
            if (!byEmail.has(a.email.toLowerCase())) byEmail.set(a.email.toLowerCase(), a);
          });
          return Array.from(byEmail.values());
        });
      }
    } catch {
      // Retain responsive UI state if offline
    }
  }, []);

  // Booking records on the server, shared with the operations team.
  const [trips, setTrips] = useState<TripDetails[]>([]);
  const bookingsRef = useRef(bookings);
  bookingsRef.current = bookings;
  const refreshing = useRef<Promise<void> | null>(null);
  const checkingMail = useRef(false);
  const oldDeskMoved = useRef(false);

  const sendBooking = useCallback(async (booking: Booking) => {
    try {
      const res = await apiFetchJson<{ booking?: Booking }>('/api/db/bookings', { method: 'POST', body: booking });
      const saved = res.data.booking;
      if (res.ok && saved) setBookings((prev) => mergeBookings(prev, [saved]));
    } catch {
      // Sent again by the next refreshBookings().
    }
  }, []);

  const sendChanges = useCallback(async (booking: Booking): Promise<boolean> => {
    const sent = booking.unsynced;
    try {
      const res = await apiFetchJson<{ ok?: boolean; booking?: Booking; error?: string }>(
        `/api/db/bookings/${encodeURIComponent(booking.reference)}`,
        {
          method: 'PATCH',
          body: { ...sent, leadEmail: booking.leadEmail, accessKey: booking.accessKey },
        }
      );
      const answered = res.ok || Boolean(res.data.error && res.status < 500 && res.status !== 429 && res.status !== 404);
      if (answered) {
        setBookings((prev) => {
          const done = prev.map((b) => {
            if (!sameBooking(b, booking) || !b.unsynced) return b;
            // Keep what was changed again while this was on its way.
            const rest = Object.fromEntries(
              Object.entries(b.unsynced).filter(([name, value]) => sent?.[name as keyof Booking] !== value)
            );
            return { ...b, unsynced: Object.keys(rest).length > 0 ? rest : undefined };
          });
          return res.data.booking ? mergeBookings(done, [res.data.booking]) : done;
        });
      }
      return res.ok;
    } catch {
      return false;
    }
  }, []);

  const saveDeskItem = useCallback(async (kind: DeskKind, item: object, note?: string) => {
    const problem = 'This could not be saved. Please check your connection and try again.';
    try {
      const res = await apiFetchJson<{ item?: { id: string }; error?: string }>('/api/db/desk', {
        method: 'POST',
        body: { kind, item, note },
      });
      const saved = res.data.item;
      if (!res.ok || !saved) return { ok: false, error: res.data.error || problem };
      const list = DESK_LISTS[kind];
      setDesk((prev) => ({ ...prev, [list]: [saved, ...prev[list].filter((x) => x.id !== saved.id)] }));
      return { ok: true };
    } catch {
      return { ok: false, error: problem };
    }
  }, []);

  const removeDeskItem = useCallback(async (kind: DeskKind, item: object) => {
    const problem = 'This could not be deleted. Please check your connection and try again.';
    try {
      const res = await apiFetchJson<{ error?: string }>('/api/db/desk', { method: 'POST', body: { kind, item, remove: true } });
      if (!res.ok) return { ok: false, error: res.data.error || problem };
      const list = DESK_LISTS[kind];
      setDesk((prev) => ({ ...prev, [list]: prev[list].filter((x) => x.id !== (item as { id: string }).id) }));
      return { ok: true };
    } catch {
      return { ok: false, error: problem };
    }
  }, []);

  /** Answers from the mailbox. It can take a few seconds, so the desk does not wait for it. */
  const checkMail = useCallback(async () => {
    if (checkingMail.current) return;
    checkingMail.current = true;
    try {
      const res = await apiFetchJson<{ mailbox?: Mailbox; inquiries?: Inquiry[]; bookings?: Booking[] }>('/api/db/mail', {
        method: 'POST',
        body: {},
      });
      const { mailbox, inquiries = [], bookings: changed = [] } = res.data;
      if (!res.ok || !mailbox) return;
      setDesk((prev) =>
        prev.status === 'denied'
          ? prev
          : { ...prev, mailbox, inquiries: prev.inquiries.map((i) => inquiries.find((x) => x.id === i.id) || i) }
      );
      if (changed.length > 0) setBookings((prev) => mergeBookings(prev, changed));
    } catch {
      // Tried again with the next refresh.
    } finally {
      checkingMail.current = false;
    }
  }, []);

  const refreshBookings = useCallback((): Promise<void> => {
    if (refreshing.current) return refreshing.current;
    const run = async () => {
      try {
        for (const b of bookingsRef.current) {
          if (b.unsynced) await sendChanges(b);
        }
        const mine = bookingsRef.current.filter((b) => !b.remoteOnly);
        if (mine.length === 0 && !(await getActiveBearerToken())) {
          setDesk({ ...EMPTY_DESK, status: 'denied' });
          return;
        }
        const res = await apiFetchJson<SyncAnswer>('/api/db/bookings/sync', {
          method: 'POST',
          body: { bookings: mine.map((b) => ({ reference: b.reference, email: b.leadEmail, accessKey: b.accessKey })) },
        });
        if (!res.ok || !res.data.bookings) {
          setDesk((prev) => ({ ...prev, status: 'offline' }));
          return;
        }
        const remote = res.data.bookings;
        setBookings((prev) => mergeBookings(prev, remote));
        if (res.data.trips) setTrips(res.data.trips);
        const shared = res.data.desk;
        setDesk((prev) =>
          shared ? { ...shared, mailbox: prev.mailbox, status: 'ready', updatedAt: Date.now() } : { ...EMPTY_DESK, status: 'denied' }
        );
        if (shared) void checkMail();
        if (shared && !oldDeskMoved.current) {
          oldDeskMoved.current = true;
          for (const { key, kind, items } of oldDeskItems()) {
            const left: object[] = [];
            for (const item of items) {
              if (!(await saveDeskItem(kind, item)).ok) left.push(item);
            }
            // What the server refused stays here, and is tried again on the next visit only.
            if (left.length > 0) localStorage.setItem(key, JSON.stringify(left));
            else localStorage.removeItem(key);
          }
        }
        // Bookings made before the server kept them, or while it could not be reached.
        const today = new Date().toISOString().slice(0, 10);
        for (const b of mine) {
          if (!res.data.missing?.includes(b.reference) || b.status === 'cancelled' || b.departureDate < today) continue;
          const keyed = b.accessKey ? b : { ...b, accessKey: newAccessKey() };
          if (keyed !== b) setBookings((prev) => prev.map((x) => (sameBooking(x, b) ? { ...x, accessKey: keyed.accessKey } : x)));
          await sendBooking(keyed);
        }
      } catch {
        // Offline: the bookings on this device stay as they are.
        setDesk((prev) => ({ ...prev, status: 'offline' }));
      }
    };
    refreshing.current = run().finally(() => {
      refreshing.current = null;
    });
    return refreshing.current;
  }, [checkMail, saveDeskItem, sendBooking, sendChanges]);

  const clearRemoteBookings = useCallback(() => {
    setBookings((prev) => prev.filter((b) => !b.remoteOnly));
    setTrips([]);
    setDesk(EMPTY_DESK);
  }, []);

  // Listen to Firebase Auth state changes (never stores auth tokens in localStorage)
  // Firebase is large, so it loads after the page has rendered (right away on
  // pages that need sign-in).
  useEffect(() => {
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;
    const start = async () => {
      const [{ auth, onAuthStateChanged }, { ensureAccount }] = await Promise.all([
        loadFirebaseAuth(),
        loadAccounts(),
      ]);
      if (cancelled) return;
      unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      // Email accounts count as signed in only once their address is verified
      // (registration signs them out again right after sending the link).
      const isPasswordUser = fbUser?.providerData.every((p) => p.providerId === 'password');
      if (fbUser && !(isPasswordUser && !fbUser.emailVerified)) {
        try {
          const account = await ensureAccount(fbUser);
          setUser(account.approvalStatus === 'approved' ? userFromAccount(account) : null);
        } catch {
          setUser({
            id: fbUser.uid,
            uid: fbUser.uid,
            email: fbUser.email || '',
            name: fbUser.displayName || fbUser.email?.split('@')[0] || 'Traveler',
            photoUrl: fbUser.photoURL,
            role: 'traveller',
          });
        }
        await refreshFromDatabase();
      } else if (!getUserSessionToken()) {
        setUser(null);
        await refreshFromDatabase();
      }
      setAuthLoading(false);
      });
    };
    const needsAuthNow = /^\/(account|login|auth|admin|operations|advisor|consultant)(\/|$)|\/book\/?$/.test(
      window.location.pathname
    );
    const cancelIdle = needsAuthNow
      ? (void start().catch(() => setAuthLoading(false)), () => {})
      : whenPageIdle(() => void start().catch(() => setAuthLoading(false)));
    return () => {
      cancelled = true;
      cancelIdle();
      unsubscribe?.();
    };
  }, [refreshFromDatabase]);

  useEffect(() => {
    if (currentAdvisor) {
      localStorage.setItem('agt_advisor_session_v1', JSON.stringify(currentAdvisor));
    } else {
      localStorage.removeItem('agt_advisor_session_v1');
    }
  }, [currentAdvisor]);

  useEffect(() => {
    localStorage.setItem('agt_registered_advisors_v1', JSON.stringify(registeredAdvisors));
  }, [registeredAdvisors]);

  useEffect(() => {
    localStorage.setItem('agt_bookings_v3', JSON.stringify(bookings.filter((b) => !b.remoteOnly)));
  }, [bookings]);

  // Firebase Google Sign-In; profile and role come from Firestore users/{uid}.
  const signInWithGoogle = async (): Promise<User | null> => {
    const result = await (await loadAccounts()).signInWithGoogleAccount();
    if (!result.ok) {
      if (result.error === 'Sign-in was cancelled.') return null;
      throw new Error(result.error);
    }
    void clearUserSessionToken();
    const syncedUser = userFromAccount(result.account);
    setUser(syncedUser);
    await refreshFromDatabase();
    return syncedUser;
  };

  // Firebase Email + Password registration (verification email, pending Master Admin approval)
  const registerAccount = async (
    payload: RegisterAccountPayload
  ): Promise<{ ok: true; pendingApproval: boolean; message: string } | { ok: false; error: string }> =>
    (await loadAccounts()).registerWithEmail({
      email: payload.email,
      password: payload.password,
      fullName: payload.fullName,
      phone: payload.phone,
      country: payload.country,
      requestedRole: payload.requestedRole,
      registrationProfile: payload.registrationProfile as Record<string, string | undefined> | undefined,
    });

  // Firebase Email + Password sign-in (verified email, approved account, portal role)
  const signInWithEmailPassword = async (
    email: string,
    password: string,
    portal?: 'traveller' | 'operations' | 'advisor' | 'admin'
  ): Promise<
    | { ok: true; user: User; advisor: RegisteredAdvisor | null }
    | { ok: false; error: string; approvalStatus?: AccountApprovalStatus }
  > => {
    const result = await (await loadAccounts()).signInWithEmail(email, password, portal);
    if (!result.ok) {
      return { ok: false, error: result.error, approvalStatus: result.approvalStatus };
    }
    void clearUserSessionToken();
    const { account } = result;
    const syncedUser = userFromAccount(account);
    setUser(syncedUser);

    let syncedAdvisor: RegisteredAdvisor | null = null;
    if (account.role === 'advisor' || account.role === 'admin') {
      syncedAdvisor =
        registeredAdvisors.find((a) => a.email.toLowerCase() === account.email.toLowerCase()) || null;
      if (!syncedAdvisor && account.role === 'advisor') {
        syncedAdvisor = {
          id: `adv-${account.uid.slice(0, 12)}`,
          name: syncedUser.name,
          email: account.email,
          agencyName: account.registrationProfile?.agencyName || 'Approved Travel Partner',
          iataClia: account.registrationProfile?.iataClia || undefined,
          phone: account.phone || undefined,
          country: account.country || 'International',
          defaultCommissionRate: 20,
          joinedDate: new Date().toISOString().slice(0, 10),
        };
        const created = syncedAdvisor;
        setRegisteredAdvisors((prev) => [created, ...prev]);
      }
      if (syncedAdvisor) setCurrentAdvisor(syncedAdvisor);
    }

    await refreshFromDatabase();
    return { ok: true, user: syncedUser, advisor: syncedAdvisor };
  };

  // Fallback session setter (used after verified booking reference lookup)
  const login = (email: string, name?: string, role: UserRole = 'traveller') => {
    const newUser: User = {
      id: 'usr-' + Math.random().toString(36).substring(2, 9),
      email,
      name: name || email.split('@')[0],
      role,
    };
    setUser(newUser);
  };

  const logout = () => {
    void clearUserSessionToken();
    void loadFirebaseAuth()
      .then(({ auth, signOut }) => signOut(auth))
      .catch(() => {});
    setUser(null);
    clearRemoteBookings();
  };

  // Travel Advisor Portal Actions
  const advisorLogin = (email: string): RegisteredAdvisor | null => {
    const cleanEmail = email.trim().toLowerCase();
    const found = registeredAdvisors.find(
      (a) => a.email.toLowerCase() === cleanEmail
    );
    if (found) {
      setCurrentAdvisor(found);
      return found;
    }
    return null;
  };

  const advisorRegister = (data: Omit<RegisteredAdvisor, 'id' | 'joinedDate'>): RegisteredAdvisor => {
    const newAdvisor: RegisteredAdvisor = {
      id: 'adv-' + Math.random().toString(36).substring(2, 9),
      joinedDate: new Date().toISOString().slice(0, 10),
      ...data,
      defaultCommissionRate: data.defaultCommissionRate ?? 20,
    };
    setRegisteredAdvisors((prev) => [newAdvisor, ...prev]);
    setCurrentAdvisor(newAdvisor);
    void apiFetchJson('/api/db/advisors', { method: 'POST', body: newAdvisor }).catch(() => {});
    return newAdvisor;
  };

  const advisorLogout = () => {
    setCurrentAdvisor(null);
  };

  // Create Consultant Booking with client passenger manifest and adjusted commission
  const createAdvisorBooking = (params: {
    reference?: string;
    tourCode?: string;
    tourId: string;
    tourSlug: string;
    tourTitle: string;
    tourImage: string;
    departureDate: string;
    guests: number;
    totalPriceCents: number;
    currency: string;
    commissionRatePercent: number;
    clients: ClientPassengerInfo[];
    paymentMethod: 'credit_card' | 'debit_card';
    cardLast4: string;
    cardholderName: string;
    specialRequests?: string;
    promoCode?: string;
    promoDiscountCents?: number;
    fullPayDiscountCents?: number;
    grossTotalBeforeDiscountCents?: number;
    publishedRetailCents?: number;
    commissionAmountCents?: number;
    netOperatorAmountCents?: number;
  }): Booking => {
    const resolvedTourCode = resolveTourCode({
      tourCode: params.tourCode,
      tourId: params.tourId,
      tourSlug: params.tourSlug,
    });
    const reference = params.reference || generateBookingReference(resolvedTourCode, params.departureDate);

    const advisor = currentAdvisor || {
      id: 'adv-guest',
      name: params.cardholderName || 'Partner Advisor',
      email: 'advisor@partner.com',
      agencyName: 'Independent Travel Consultancy',
      iataClia: 'IATA-VERIFIED',
      defaultCommissionRate: 20,
      joinedDate: new Date().toISOString(),
    };

    const commRate = Math.min(20, Math.max(0, params.commissionRatePercent));
    const publishedRetail = params.publishedRetailCents ?? params.totalPriceCents;
    const standardMaxCommissionCents = Math.round(publishedRetail * 0.2);
    const fixedNetOperatorCents = publishedRetail - standardMaxCommissionCents;
    const clientDiscountCents = Math.round(publishedRetail * ((20 - commRate) / 100));
    const grossCents = params.totalPriceCents;
    const commissionCents =
      typeof params.commissionAmountCents === 'number'
        ? params.commissionAmountCents
        : standardMaxCommissionCents - clientDiscountCents;
    const netOperatorCents =
      typeof params.netOperatorAmountCents === 'number'
        ? params.netOperatorAmountCents
        : fixedNetOperatorCents;

    const leadClient = params.clients[0] || {
      firstName: 'Lead',
      lastName: 'Passenger',
      email: advisor.email,
      phone: advisor.phone || '+1 555-0100',
    };

    const allDietary = params.clients
      .map((c, i) => (c.dietaryRequirements && c.dietaryRequirements !== 'None' ? `Pax ${i + 1} (${c.firstName}): ${c.dietaryRequirements}` : null))
      .filter(Boolean)
      .join('; ');

    const newBooking: Booking = {
      id: 'b-adv-' + Math.random().toString(36).substring(2, 9),
      reference,
      tourCode: resolvedTourCode,
      tourId: params.tourId,
      tourSlug: params.tourSlug,
      tourTitle: params.tourTitle,
      tourImage: params.tourImage,
      departureDate: params.departureDate,
      guests: params.guests,
      totalPriceCents: grossCents,
      currency: params.currency,
      leadName: `${leadClient.firstName} ${leadClient.lastName}`.trim(),
      leadEmail: leadClient.email || advisor.email,
      leadPhone: leadClient.phone || advisor.phone || '',
      specialRequests: params.specialRequests || '',
      dietaryNotes: allDietary || 'No dietary restrictions submitted',
      paymentStatus: 'paid',
      paymentPlan: params.fullPayDiscountCents ? 'full_pay' : undefined,
      grossTotalCents: params.grossTotalBeforeDiscountCents ?? grossCents,
      promoCode: params.promoCode,
      promoDiscountCents: params.promoDiscountCents,
      fullPayDiscountCents: params.fullPayDiscountCents,
      status: 'confirmed',
      createdAt: new Date().toISOString(),
      isAdvisorBooking: true,
      internalNotes: `Booked by Advisor: ${advisor.name} (${advisor.agencyName}). Commission: ${commRate}%. Retained: ${commissionCents / 100} ${params.currency}. Net remitted: ${netOperatorCents / 100} ${params.currency}.${params.promoCode ? ` Promo: ${params.promoCode} (-${(params.promoDiscountCents || 0) / 100} ${params.currency}).` : ''}${params.fullPayDiscountCents ? ` Pay-in-full -5%: -${params.fullPayDiscountCents / 100} ${params.currency}.` : ''}`,
      advisorDetails: {
        advisorId: advisor.id,
        advisorName: advisor.name,
        advisorEmail: advisor.email,
        agencyName: advisor.agencyName,
        iataCliaNumber: advisor.iataClia || '',
        commissionRatePercent: commRate,
        grossAmountCents: grossCents,
        commissionAmountCents: commissionCents,
        netOperatorAmountCents: netOperatorCents,
        paymentMethod: params.paymentMethod,
        cardLast4: params.cardLast4,
        cardholderName: params.cardholderName,
        financeNotified: false,
        clients: params.clients,
      },
      accessKey: newAccessKey(),
    };

    setBookings((prev) => [newBooking, ...prev]);
    void sendBooking(newBooking);

    return newBooking;
  };

  // Notify Finance Department for Advisor Booking
  const notifyFinanceForBooking = (reference: string, notes?: string) => {
    setBookings((prev) =>
      prev.map((b) => {
        if (b.reference === reference && b.advisorDetails) {
          const nextAdvisorDetails = {
            ...b.advisorDetails,
            financeNotified: true,
            financeNotifiedAt: new Date().toISOString(),
            financeNotificationNotes: notes || 'Automated reconciliation notice transmitted to finance@atlasglobaltours.com',
          };
          const nextNotes =
            (b.internalNotes || '') + ` | Finance Department notified on ${new Date().toLocaleDateString()}.`;
          void apiFetchJson(`/api/db/bookings/${encodeURIComponent(reference)}`, {
            method: 'PATCH',
            body: { advisorDetails: nextAdvisorDetails, internalNotes: nextNotes },
          }).catch(() => {});
          return {
            ...b,
            advisorDetails: nextAdvisorDetails,
            internalNotes: nextNotes,
          };
        }
        return b;
      })
    );
  };

  const lookupBooking = (reference: string, email: string): Booking | null => {
    const cleanRef = reference.trim().toUpperCase();
    const cleanEmail = email.trim().toLowerCase();
    const found = bookings.find(
      (b) =>
        b.reference.toUpperCase() === cleanRef &&
        (b.leadEmail.toLowerCase() === cleanEmail ||
          b.advisorDetails?.advisorEmail.toLowerCase() === cleanEmail)
    );
    return found || null;
  };

  const lookupBookingRemote: AuthContextType['lookupBookingRemote'] = async (reference, email, code) => {
    const open = (found: Booking) => {
      if (!user) login(found.leadEmail, found.leadName, 'traveller');
      return { booking: found };
    };
    const local = lookupBooking(reference, email);
    if (local) return open(local);
    const accessKey = newAccessKey();
    try {
      const res = await apiFetchJson<{ ok?: boolean; booking?: Booking; codeSent?: boolean; error?: string }>(
        '/api/db/bookings/lookup',
        { method: 'POST', body: { reference: reference.trim(), email: email.trim(), code, accessKey } }
      );
      if (res.ok && res.data.booking) {
        const found = { ...res.data.booking, accessKey };
        setBookings((prev) => [found, ...prev.filter((b) => !sameBooking(b, found))]);
        return open(found);
      }
      if (res.ok && res.data.codeSent) return { codeSent: true };
      return { error: res.data.error };
    } catch {
      return {};
    }
  };

  const addBooking = (
    bookingData: Omit<Booking, 'id' | 'reference' | 'status' | 'createdAt' | 'paymentStatus'> & {
      paymentStatus?: Booking['paymentStatus'];
      reference?: string;
    }
  ): Booking => {
    const resolvedTourCode = resolveTourCode({
      tourCode: bookingData.tourCode,
      tourId: bookingData.tourId,
      tourSlug: bookingData.tourSlug,
    });
    const reference =
      bookingData.reference || generateBookingReference(resolvedTourCode, bookingData.departureDate);

    const newBooking: Booking = {
      ...bookingData,
      tourCode: resolvedTourCode,
      id: 'b-' + Math.random().toString(36).substring(2, 9),
      reference,
      status: 'confirmed',
      paymentStatus: bookingData.paymentStatus ?? 'paid',
      createdAt: new Date().toISOString(),
      accessKey: newAccessKey(),
    };

    setBookings((prev) => [newBooking, ...prev]);
    void sendBooking(newBooking);

    return newBooking;
  };

  const updateBooking = async (reference: string, updated: Partial<Booking>): Promise<boolean> => {
    const existing = bookingsRef.current.find((b) => b.reference === reference);
    setBookings((prev) =>
      prev.map((b) =>
        b.reference === reference ? { ...b, ...updated, unsynced: { ...b.unsynced, ...updated } } : b
      )
    );
    return existing ? sendChanges({ ...existing, unsynced: { ...existing.unsynced, ...updated } }) : false;
  };

  const changePaymentPlan = async (reference: string, terms: number) => {
    const booking = bookingsRef.current.find((b) => b.reference === reference);
    const problem = 'The payment plan could not be changed just now. Please try again in a few minutes.';
    if (!booking) return { ok: false, error: problem };
    try {
      const res = await apiFetchJson<{ ok?: boolean; booking?: Booking; error?: string }>('/api/stripe/change-plan', {
        method: 'POST',
        body: { reference, email: booking.leadEmail, accessKey: booking.accessKey, terms },
      });
      if (!res.ok || !res.data.booking) return { ok: false, error: res.data.error || problem };
      const changed = res.data.booking;
      setBookings((prev) => mergeBookings(prev, [changed]));
      return { ok: true };
    } catch {
      return { ok: false, error: problem };
    }
  };

  const saveTripDetails = async (trip: TripDetails) => {
    const problem = 'The trip details could not be saved. Please try again.';
    try {
      const res = await apiFetchJson<{ ok?: boolean; trip?: TripDetails; error?: string }>('/api/db/trips', {
        method: 'POST',
        body: { tourSlug: trip.tourSlug, departureDate: trip.departureDate, details: trip },
      });
      if (!res.ok || !res.data.trip) return { ok: false, error: res.data.error || problem };
      const saved = res.data.trip;
      const isTrip = (x: { tourSlug: string; departureDate: string }) =>
        x.tourSlug === saved.tourSlug && x.departureDate === saved.departureDate;
      setTrips((prev) => [saved, ...prev.filter((t) => !isTrip(t))]);
      setBookings((prev) => prev.map((b) => (isTrip(b) ? { ...b, tripDetails: saved } : b)));
      return { ok: true };
    } catch {
      return { ok: false, error: problem };
    }
  };

  const sendStaffMessage: AuthContextType['sendStaffMessage'] = async ({ inquiry, booking }, subject, message) => {
    try {
      const res = await apiFetchJson<{ item?: Inquiry; booking?: Booking; error?: string }>('/api/db/message', {
        method: 'POST',
        body: { inquiryId: inquiry?.id, reference: booking?.reference, leadEmail: booking?.leadEmail, subject, message },
      });
      if (!res.ok) return { ok: false, error: res.data.error || 'The email could not be sent. Please try again.' };
      const { item, booking: saved } = res.data;
      if (item) setDesk((prev) => ({ ...prev, inquiries: prev.inquiries.map((i) => (i.id === item.id ? item : i)) }));
      if (saved) setBookings((prev) => mergeBookings(prev, [saved]));
      return { ok: true };
    } catch {
      // It may still have gone out, so do not invite a second one.
      return { ok: false, error: 'No answer from the server. Please check whether the email is listed below before you send it again.' };
    }
  };

  const closeAnswer: AuthContextType['closeAnswer'] = async ({ inquiry, booking }) => {
    const problem = 'This could not be saved. Please check your connection and try again.';
    try {
      const res = await apiFetchJson<{ item?: Inquiry; booking?: Booking; error?: string }>('/api/db/message', {
        method: 'POST',
        body: { inquiryId: inquiry?.id, reference: booking?.reference, leadEmail: booking?.leadEmail, handled: true },
      });
      if (!res.ok) return { ok: false, error: res.data.error || problem };
      const { item, booking: saved } = res.data;
      if (item) setDesk((prev) => ({ ...prev, inquiries: prev.inquiries.map((i) => (i.id === item.id ? item : i)) }));
      if (saved) setBookings((prev) => mergeBookings(prev, [saved]));
      return { ok: true };
    } catch {
      return { ok: false, error: problem };
    }
  };

  const cancelBooking = (reference: string) => {
    updateBooking(reference, { status: 'cancelled' });
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        authLoading,
        signInWithGoogle,
        signInWithEmailPassword,
        sendPasswordReset: async (email: string) => (await loadAccounts()).sendPasswordReset(email),
        registerAccount,
        login,
        logout,
        lookupBooking,
        lookupBookingRemote,
        refreshBookings,
        clearRemoteBookings,
        changePaymentPlan,
        trips,
        saveTripDetails,
        refreshFromDatabase,
        bookings,
        addBooking,
        updateBooking,
        cancelBooking,
        desk,
        saveDeskItem,
        removeDeskItem,
        sendStaffMessage,
        closeAnswer,
        currentAdvisor,
        registeredAdvisors,
        advisorLogin,
        advisorRegister,
        advisorLogout,
        createAdvisorBooking,
        notifyFinanceForBooking,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
