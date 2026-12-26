import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import type { AccountRecord } from '../services/accounts';
import { loadAccounts, loadFirebaseAuth, whenPageIdle } from '../services/firebaseLoader';
import { apiFetchJson } from '../utils/apiClient';
import { advisorSplit } from '../utils/advisorMoney';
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
  /** Not for advisors, who get theirs by email. */
  password?: string;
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
  /** Empty until the advisor adds it. */
  gender: '' | 'Female' | 'Male' | 'Other' | 'Prefer not to say';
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
  /** The full tour price that the commission is a share of. */
  publishedRetailCents?: number;
  grossAmountCents: number;
  commissionAmountCents: number;
  netOperatorAmountCents: number;
  /** Bookings from before December 2026 say credit_card, whatever the payment was. */
  paymentMethod: 'bank_transfer' | 'card' | 'credit_card' | 'debit_card';
  clients: ClientPassengerInfo[];
}

export interface StaffMessage {
  /** Emails have a subject; notes do not. */
  subject?: string;
  /** An email from the traveller, read from the team's mailbox. */
  in?: boolean;
  from?: string;
  /** A reminder the site sent by itself. */
  auto?: boolean;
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

export interface BookingFile {
  id: string;
  name: string;
  type: string;
  size: number;
  at: string;
  /** Who added it. Only staff receive this. */
  by?: string;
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
  /** For the traveller: the emails from the team and their own messages. */
  messages?: StaffMessage[];
  /** Documents the team added, such as tickets. */
  files?: BookingFile[];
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
  /** For admins only: what they set for each advisor. */
  advisors: AdvisorProfile[];
  mailbox?: Mailbox;
}

/** Where travellers' answers are read, and what went wrong if they cannot be. */
export interface Mailbox {
  address: string;
  checkedAt: string | null;
  problem: 'setup' | 'connect' | 'login' | 'read' | null;
}

export type DeskKind = 'inquiry' | 'departure' | 'guide' | 'template' | 'advisor';

/** An approved advisor as the server knows them. */
export interface AdvisorProfile {
  id: string;
  name: string;
  email: string;
  agencyName: string;
  iataClia?: string;
  phone?: string;
  country?: string;
  /** 0 to 20, set by an admin; 20 until then. */
  commissionRate?: number;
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
    | { ok: true; user: User }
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
  /** Resolves to true once the server has cancelled it. */
  cancelBooking: (reference: string) => Promise<boolean>;
  /** Deletes a cancelled booking for good, on the server and in every browser. For admins. */
  deleteBooking: (booking: Booking) => Promise<{ ok: boolean; error?: string }>;
  /** Bookings opened with a code in this browser tab, whoever is signed in. */
  openedReferences: string[];
  /** A message from the traveller to the team. It is only ok once the team has it. */
  sendTravellerMessage: (booking: Booking, message: string) => Promise<{ ok: boolean; error?: string }>;
  downloadFile: (booking: Booking, file: BookingFile) => Promise<{ ok: boolean; error?: string }>;
  /** For staff. */
  addFile: (booking: Booking, file: File) => Promise<{ ok: boolean; error?: string }>;
  removeFile: (booking: Booking, file: BookingFile) => Promise<{ ok: boolean; error?: string }>;
  desk: OpsDesk;
  /** Saves an enquiry, departure or guide for the whole team; only the fields given change. */
  saveDeskItem: (kind: DeskKind, item: object, note?: string) => Promise<{ ok: boolean; error?: string }>;
  removeDeskItem: (kind: DeskKind, item: object) => Promise<{ ok: boolean; error?: string }>;
  /** Marks the traveller's last email as needing no reply. */
  closeAnswer: (to: { inquiry?: Inquiry; booking?: Booking }) => Promise<{ ok: boolean; error?: string }>;
  /** Emails the person of an enquiry or booking, and keeps the email with it. */
  sendStaffMessage: (
    to: { inquiry?: Inquiry; booking?: Booking },
    subject: string,
    message: string
  ) => Promise<{ ok: boolean; error?: string }>;

  // Travel Advisor Portal Capabilities
  /** The signed-in, approved advisor (or an admin), with their commission rate. */
  currentAdvisor: Required<AdvisorProfile> | null;
  saveAdvisorClients: (
    booking: Booking,
    clients: ClientPassengerInfo[],
    specialRequests: string
  ) => Promise<{ ok: boolean; error?: string }>;
  /** Saves the booking on the server, which refuses it without an approved advisor's sign-in. */
  createAdvisorBooking: (params: AdvisorBookingInput) => Promise<{ booking: Booking; error?: string }>;
}

export interface AdvisorBookingInput {
  reference?: string;
  stripePaymentIntentId?: string;
  tourCode?: string;
  tourId: string;
  tourSlug: string;
  tourTitle: string;
  tourImage: string;
  departureDate: string;
  guests: number;
  currency: string;
  /** The full tour price after its own discounts, before the advisor lowers it. */
  publishedRetailCents: number;
  grossTotalBeforeDiscountCents: number;
  commissionRatePercent: number;
  clients: ClientPassengerInfo[];
  specialRequests?: string;
  promoCode?: string;
  promoDiscountCents?: number;
  fullPayDiscountCents?: number;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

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

/**
 * The bookings that are still there after a sync. A browser keeps copies of the bookings
 * made in it, and an open tab keeps everyone's, so without this a deleted one would stay.
 * Only what was known when the sync began is dropped, never a booking made meanwhile.
 */
function withoutDeleted(local: Booking[], known: Booking[], answer: SyncAnswer): Booking[] {
  const remote = answer.bookings || [];
  return local.filter((b) => {
    if (!known.some((k) => sameBooking(k, b)) || remote.some((r) => sameBooking(r, b))) return true;
    if (b.remoteOnly) return !answer.role || answer.role === 'visitor';
    if (answer.deleted?.includes(b.reference)) return false;
    // Cancelled and unknown to the server: there is nothing left to send.
    return !(b.status === 'cancelled' && answer.missing?.includes(b.reference));
  });
}

interface SyncAnswer {
  ok?: boolean;
  /** How the server knows the sender: 'visitor' without a sign-in it accepts. */
  role?: string;
  bookings?: Booking[];
  missing?: string[];
  /** Deleted by the team: this browser must drop its copy and not send it again. */
  deleted?: string[];
  trips?: TripDetails[];
  /** For staff only. */
  desk?: Pick<OpsDesk, 'inquiries' | 'departures' | 'guides' | 'templates' | 'advisors'> | null;
  /** For approved advisors and admins only. */
  advisor?: Required<AdvisorProfile> | null;
}

const EMPTY_DESK: OpsDesk = { status: 'loading', inquiries: [], departures: [], guides: [], templates: [], advisors: [] };
const DESK_LISTS = { inquiry: 'inquiries', departure: 'departures', guide: 'guides', template: 'templates', advisor: 'advisors' } as const;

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

  /** Only the server says who is an advisor; nothing about it is kept on this device. */
  const [advisorProfile, setAdvisorProfile] = useState<Required<AdvisorProfile> | null>(null);
  const currentAdvisor = user?.role === 'advisor' || user?.role === 'admin' ? advisorProfile : null;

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
      // An advisor's bookings hold client passports, so they leave this device once they are saved.
      if (res.status === 410) setBookings((prev) => prev.filter((b) => !sameBooking(b, booking)));
      if (res.ok && saved) setBookings((prev) => mergeBookings(saved.isAdvisorBooking ? prev.filter((b) => !sameBooking(b, saved)) : prev, [saved]));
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
        const known = bookingsRef.current;
        const mine = known.filter((b) => !b.remoteOnly);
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
        setBookings((prev) => mergeBookings(withoutDeleted(prev, known, res.data), remote));
        setAdvisorProfile(res.data.advisor || null);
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

  const [openedReferences, setOpenedReferences] = useState<string[]>(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem('agt_opened_bookings') || '[]');
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });
  useEffect(() => {
    try {
      sessionStorage.setItem('agt_opened_bookings', JSON.stringify(openedReferences));
    } catch {
      // Without storage they stay open until the page is reloaded.
    }
  }, [openedReferences]);

  const clearRemoteBookings = useCallback(() => {
    setBookings((prev) => prev.filter((b) => !b.remoteOnly));
    setAdvisorProfile(null);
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

  // Earlier versions kept sample advisors and an unchecked advisor sign-in here.
  useEffect(() => {
    localStorage.removeItem('agt_advisor_session_v1');
    localStorage.removeItem('agt_registered_advisors_v1');
  }, []);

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
    | { ok: true; user: User }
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

    await refreshFromDatabase();
    return { ok: true, user: syncedUser };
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
    setOpenedReferences([]);
    clearRemoteBookings();
  };

  const createAdvisorBooking: AuthContextType['createAdvisorBooking'] = async (params) => {
    if (!currentAdvisor) throw new Error('No advisor is signed in.');
    const { clients, publishedRetailCents, commissionRatePercent, grossTotalBeforeDiscountCents, ...tour } = params;
    const tourCode = resolveTourCode(params);
    const split = advisorSplit(publishedRetailCents, currentAdvisor.commissionRate, commissionRatePercent);
    const booking: Booking = {
      ...tour,
      id: 'b-adv-' + Math.random().toString(36).substring(2, 9),
      reference: params.reference || generateBookingReference(tourCode, params.departureDate),
      tourCode,
      totalPriceCents: split.clientPriceCents,
      grossTotalCents: grossTotalBeforeDiscountCents,
      leadName: `${clients[0].firstName} ${clients[0].lastName}`.trim(),
      // The advisor pays by card, so that booking is filed under the advisor's address.
      leadEmail: (!params.stripePaymentIntentId && clients[0].email?.trim()) || currentAdvisor.email,
      leadPhone: clients[0].phone || currentAdvisor.phone,
      paymentStatus: params.stripePaymentIntentId ? 'paid' : 'pending',
      status: 'confirmed',
      createdAt: new Date().toISOString(),
      isAdvisorBooking: true,
      advisorDetails: {
        advisorId: currentAdvisor.id,
        advisorName: currentAdvisor.name,
        advisorEmail: currentAdvisor.email,
        agencyName: currentAdvisor.agencyName,
        iataCliaNumber: currentAdvisor.iataClia,
        commissionRatePercent: split.rate,
        publishedRetailCents,
        grossAmountCents: split.clientPriceCents,
        commissionAmountCents: split.commissionCents,
        netOperatorAmountCents: split.netCents,
        paymentMethod: params.stripePaymentIntentId ? 'card' : 'bank_transfer',
        clients,
      },
      accessKey: newAccessKey(),
    };
    try {
      const res = await apiFetchJson<{ booking?: Booking; error?: string }>('/api/db/bookings', { method: 'POST', body: booking });
      if (res.ok && res.data.booking) {
        // Client details stay on the server, not on this device.
        const saved = { ...res.data.booking, remoteOnly: true };
        setBookings((prev) => mergeBookings(prev.filter((b) => !sameBooking(b, saved)), [saved]));
        return { booking: saved };
      }
      if (res.status < 500 && res.status !== 429) {
        return { booking, error: res.data.error || 'This booking could not be saved. Please sign in again and retry.' };
      }
    } catch {
      // Kept on this device and sent again by the next refreshBookings().
    }
    setBookings((prev) => [booking, ...prev]);
    return { booking };
  };

  const saveAdvisorClients: AuthContextType['saveAdvisorClients'] = async (booking, clients, specialRequests) => {
    const problem = 'The client details could not be saved. Please check your connection and try again.';
    try {
      const res = await apiFetchJson<{ booking?: Booking; error?: string }>(
        `/api/db/bookings/${encodeURIComponent(booking.reference)}`,
        { method: 'PATCH', body: { leadEmail: booking.leadEmail, accessKey: booking.accessKey, clients, specialRequests } }
      );
      const saved = res.data.booking;
      if (!res.ok || !saved) return { ok: false, error: res.data.error || problem };
      setBookings((prev) => mergeBookings(prev, [saved]));
      return { ok: true };
    } catch {
      return { ok: false, error: problem };
    }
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
      setOpenedReferences((prev) => [...prev.filter((r) => r !== found.reference), found.reference]);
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

  const cancelBooking = (reference: string) => updateBooking(reference, { status: 'cancelled' });

  const deleteBooking: AuthContextType['deleteBooking'] = async (booking) => {
    const problem = 'The booking could not be deleted. Please check your connection and try again.';
    try {
      const res = await apiFetchJson<{ deleted?: boolean; error?: string }>(`/api/db/bookings/${encodeURIComponent(booking.reference)}`, {
        method: 'PATCH',
        // The person has seen and confirmed that money was received.
        body: { leadEmail: booking.leadEmail, remove: true, evenIfPaid: booking.paidAmountCents ? true : undefined },
      });
      // Already gone on the server: only this browser still had it.
      if (!(res.ok && res.data.deleted) && res.status !== 404) return { ok: false, error: res.data.error || problem };
      setBookings((prev) => prev.filter((b) => !sameBooking(b, booking)));
      return { ok: true };
    } catch {
      return { ok: false, error: problem };
    }
  };

  /** Asks the server about one booking and takes over its answer. */
  const askAboutBooking = async <T extends object>(path: string, booking: Booking, body: object, problem: string) => {
    try {
      const res = await apiFetchJson<{ booking?: Booking; error?: string } & Partial<T>>(path, {
        method: 'POST',
        body: { reference: booking.reference, leadEmail: booking.leadEmail, accessKey: booking.accessKey, ...body },
      });
      const { booking: saved, error } = res.data;
      if (!res.ok) return { ok: false, error: error || problem };
      if (saved) setBookings((prev) => mergeBookings(prev, [saved]));
      return { ok: true, data: res.data };
    } catch {
      return { ok: false, error: problem };
    }
  };

  const sendTravellerMessage: AuthContextType['sendTravellerMessage'] = (booking, message) =>
    askAboutBooking('/api/db/message', booking, { own: true, message }, 'Your message was not sent. Please check your connection and try again.');

  const downloadFile: AuthContextType['downloadFile'] = async (booking, file) => {
    const problem = 'The document could not be opened. Please try again.';
    const answer = await askAboutBooking<{ data: string; type: string; name: string }>('/api/db/files', booking, { id: file.id }, problem);
    if (!answer.ok) return { ok: false, error: answer.error };
    if (!answer.data?.data) return { ok: false, error: problem };
    const { data, type, name } = answer.data;
    const url = URL.createObjectURL(new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], { type }));
    const link = document.createElement('a');
    link.href = url;
    link.download = name || file.name;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    return { ok: true };
  };

  const addFile: AuthContextType['addFile'] = async (booking, file) => {
    if (file.size > 4 * 1024 * 1024) return { ok: false, error: 'This file is larger than 4 MB. Please choose a smaller one.' };
    const data = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
      reader.onerror = () => resolve('');
      reader.readAsDataURL(file);
    });
    return askAboutBooking('/api/db/files', booking, { action: 'add', name: file.name, data }, 'The document could not be saved. Please try again.');
  };

  const removeFile: AuthContextType['removeFile'] = (booking, file) =>
    askAboutBooking('/api/db/files', booking, { action: 'remove', id: file.id }, 'The document could not be removed. Please try again.');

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
        deleteBooking,
        openedReferences,
        sendTravellerMessage,
        downloadFile,
        addFile,
        removeFile,
        desk,
        saveDeskItem,
        removeDeskItem,
        sendStaffMessage,
        closeAnswer,
        currentAdvisor,
        saveAdvisorClients,
        createAdvisorBooking,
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
