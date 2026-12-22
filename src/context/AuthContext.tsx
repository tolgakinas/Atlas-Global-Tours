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

export interface Departure {
  id: string;
  tourCode?: string;
  tourId: string;
  tourTitle: string;
  tourSlug: string;
  startDate: string;
  endDate: string;
  capacity: number;
  bookedSeats: number;
  priceCents: number;
  depositCents: number;
  status: 'guaranteed' | 'confirmed' | 'filling_fast' | 'sold_out' | 'cancelled';
  assignedGuide: string | null;
  driverVehicle: string | null;
  notes?: string;
}

export interface Inquiry {
  id: string;
  name: string;
  email: string;
  phone?: string;
  destination?: string;
  travelDate?: string;
  guests?: string;
  message: string;
  status: 'new' | 'contacted' | 'quoted' | 'booked' | 'archived';
  assignedStaff?: string;
  internalNotes?: string;
  createdAt: string;
}

export interface Guide {
  id: string;
  name: string;
  licenseNo: string;
  languages: string[];
  speciality: string;
  phone: string;
  email: string;
  status: 'available' | 'on_tour' | 'standby';
}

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
  departures: Departure[];
  addDeparture: (dep: Departure) => void;
  updateDeparture: (id: string, updated: Partial<Departure>) => void;
  deleteDeparture: (id: string) => void;
  inquiries: Inquiry[];
  addInquiry: (inquiry: Omit<Inquiry, 'id' | 'createdAt' | 'status'>) => void;
  addMessage: (inquiry: Omit<Inquiry, 'id' | 'createdAt' | 'status'>) => void;
  updateInquiry: (id: string, updated: Partial<Inquiry>) => void;
  deleteInquiry: (id: string) => void;
  guides: Guide[];
  addGuide: (guide: Guide) => void;
  updateGuide: (id: string, updated: Partial<Guide>) => void;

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

// Initial Guides Roster
const INITIAL_GUIDES: Guide[] = [
  {
    id: 'g-1',
    name: 'Serkan Yılmaz',
    licenseNo: 'TR-MIN-28491',
    languages: ['English', 'Turkish', 'Italian'],
    speciality: 'Göbeklitepe & Southeastern Mesopotamia, Byzantine Old Town',
    phone: '+90 (533) 482 19 02',
    email: 'serkan@atlasglobaltours.com',
    status: 'on_tour',
  },
  {
    id: 'g-2',
    name: 'Elif Demir',
    licenseNo: 'TR-MIN-31940',
    languages: ['English', 'German', 'Turkish'],
    speciality: 'Cappadocia Valleys, Anatolian Hittite Heritage, Geology',
    phone: '+90 (532) 901 84 55',
    email: 'elif@atlasglobaltours.com',
    status: 'available',
  },
  {
    id: 'g-3',
    name: 'Mehmet Ali Kara',
    licenseNo: 'TR-MIN-19842',
    languages: ['English', 'French', 'Turkish'],
    speciality: 'Lycian Way Hiking, Kaş Sea Kayaking, Ephesus Archaeology',
    phone: '+90 (544) 620 33 11',
    email: 'mehmet@atlasglobaltours.com',
    status: 'available',
  },
  {
    id: 'g-4',
    name: 'Canan Özdemir',
    licenseNo: 'TR-MIN-44102',
    languages: ['English', 'Spanish', 'Turkish'],
    speciality: 'Istanbul Secret Passages, Galata & Ottoman Palace Architecture',
    phone: '+90 (530) 712 55 40',
    email: 'canan@atlasglobaltours.com',
    status: 'standby',
  },
];

// Initial Departures synthesized from authentic tour dates
const INITIAL_DEPARTURES: Departure[] = [
  {
    id: 'dep-1',
    tourCode: 'ISET',
    tourId: 'cac84395-f80e-4bd0-a2e8-108f3748f752',
    tourTitle: 'Immersive South Eastern Turkiye : Culinary & Cultural tour',
    tourSlug: 'shortbreak-eastern-turkiye',
    startDate: '2026-11-30',
    endDate: '2026-12-05',
    capacity: 10,
    bookedSeats: 4,
    priceCents: 210000,
    depositCents: 42000,
    status: 'guaranteed',
    assignedGuide: 'Serkan Yılmaz',
    driverVehicle: 'Mercedes Sprinter VIP (34 AGT 082)',
    notes: 'Baklava tasting in Gaziantep confirmed. Private Urfa sıra gecesi booked.',
  },
  {
    id: 'dep-2',
    tourCode: 'CAT',
    tourId: '10cf2e26-f782-411a-85d7-fca835069b82',
    tourTitle: 'Cappadocia 7-Day Hiking Adventure',
    tourSlug: 'cappadocia-hiking-adventure',
    startDate: '2026-11-29',
    endDate: '2026-12-05',
    capacity: 10,
    bookedSeats: 2,
    priceCents: 185000,
    depositCents: 37000,
    status: 'guaranteed',
    assignedGuide: 'Elif Demir',
    driverVehicle: 'VW Crafter Trekking (50 CPO 412)',
    notes: 'Dawn balloon flight slot reserved for Day 3. Cave hotel rooms locked.',
  },
  {
    id: 'dep-3',
    tourCode: 'DTR',
    tourId: 'turkiye-by-rail',
    tourTitle: 'Eastern Turkiye By Rail',
    tourSlug: 'turkiye-by-rail',
    startDate: '2026-12-16',
    endDate: '2026-12-25',
    capacity: 10,
    bookedSeats: 6,
    priceCents: 300000,
    depositCents: 60000,
    status: 'guaranteed',
    assignedGuide: 'Serkan Yılmaz',
    driverVehicle: 'Rail Sleeper Car + Local Sprinter',
    notes: 'Sleeper cabins 1 to 6 booked on Eastern Express to Kars.',
  },
  {
    id: 'dep-4',
    tourCode: 'KAS',
    tourId: 'ae9b341d-cb39-4458-941c-b26a64016a2d',
    tourTitle: 'Kaş : Hike, Bike, Kayak & Dive',
    tourSlug: 'hike-bike-kayak-in-kas-turkey',
    startDate: '2026-11-29',
    endDate: '2026-12-05',
    capacity: 10,
    bookedSeats: 4,
    priceCents: 165000,
    depositCents: 33000,
    status: 'confirmed',
    assignedGuide: 'Mehmet Ali Kara',
    driverVehicle: 'Private Gulet Boat "Lycian Blue"',
    notes: 'Sea kayaks serviced. Kekova sunken city marine permit received.',
  },
  {
    id: 'dep-5',
    tourCode: 'IJT',
    tourId: 'immersive-jordan',
    tourTitle: 'IMMERSIVE JORDAN : Petra to Wadi Rum',
    tourSlug: 'immersive-jordan',
    startDate: '2026-11-27',
    endDate: '2026-12-02',
    capacity: 10,
    bookedSeats: 5,
    priceCents: 245000,
    depositCents: 49000,
    status: 'guaranteed',
    assignedGuide: 'Tariq Al-Hashemi',
    driverVehicle: 'Toyota Coaster Luxury',
    notes: 'Wadi Rum luxury bubble tent camp confirmed.',
  },
  {
    id: 'dep-6',
    tourCode: 'IEG',
    tourId: 'immersive-egypt',
    tourTitle: 'Immersive Egypt Tour: A Luxury Journey Through Ancient Wonders',
    tourSlug: 'immersive-egypt',
    startDate: '2026-11-25',
    endDate: '2026-12-03',
    capacity: 10,
    bookedSeats: 3,
    priceCents: 290000,
    depositCents: 58000,
    status: 'confirmed',
    assignedGuide: 'Dr. Zahi Mostafa',
    driverVehicle: 'Private Dahabiya Nile Yacht',
    notes: 'Private Egyptologist guide permit confirmed for Valley of the Kings.',
  },
];

// Initial Bookings (including seed travel consultant booking)
const INITIAL_BOOKINGS: Booking[] = [
  {
    id: 'b-seed-adv-1',
    reference: 'ISET261130-774',
    tourCode: 'ISET',
    tourId: 'cac84395-f80e-4bd0-a2e8-108f3748f752',
    tourSlug: 'shortbreak-eastern-turkiye',
    tourTitle: 'Immersive South Eastern Turkiye : Culinary & Cultural tour',
    tourImage: 'https://images.unsplash.com/photo-1564507592333-c60657eea523?auto=format&fit=crop&w=800&q=80',
    departureDate: '2026-11-30',
    guests: 2,
    totalPriceCents: 420000,
    currency: 'USD',
    leadName: 'Lord Alistair & Beatrice Harrington',
    leadEmail: 'harrington.estate@london-trust.co.uk',
    leadPhone: '+44 20 7946 0883',
    specialRequests: 'Ground floor suites preferred. Private airport chauffeur requested.',
    emergencyContactName: 'Evelyn Harrington',
    emergencyContactPhone: '+44 7700 900321',
    dietaryNotes: '1x Pescatarian, 1x Strict Shellfish allergy',
    paymentStatus: 'paid',
    status: 'confirmed',
    assignedGuide: 'Serkan Yılmaz',
    internalNotes: 'B2B Advisor booking via Virtuoso NYC. 15% advisor commission agreed.',
    createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
    isAdvisorBooking: true,
    advisorDetails: {
      advisorId: 'adv-1',
      advisorName: 'Sarah Jenkins',
      advisorEmail: 'advisor@atlasglobaltours.com',
      agencyName: 'Virtuoso Travel Specialists NYC',
      iataCliaNumber: 'IATA-0928419',
      commissionRatePercent: 15,
      grossAmountCents: 420000,
      commissionAmountCents: 63000,
      netOperatorAmountCents: 357000,
      paymentMethod: 'credit_card',
      cardLast4: '4242',
      cardholderName: 'Sarah Jenkins (Virtuoso Agency Card)',
      financeNotified: false,
      clients: [
        {
          id: 'pax-seed-1',
          firstName: 'Alistair',
          middleName: 'James',
          lastName: 'Harrington',
          gender: 'Male',
          dob: '1968-04-12',
          passportNumber: 'GB94820194',
          passportExpiry: '2030-08-20',
          passportCountry: 'United Kingdom',
          phone: '+44 20 7946 0883',
          email: 'harrington.estate@london-trust.co.uk',
          dietaryRequirements: 'Pescatarian',
          medicalConditions: 'Mild asthma (carries rescue inhaler)',
          emergencyContactName: 'Evelyn Harrington',
          emergencyContactPhone: '+44 7700 900321',
          roomPreference: 'Double',
        },
        {
          id: 'pax-seed-2',
          firstName: 'Beatrice',
          middleName: 'Claire',
          lastName: 'Harrington',
          gender: 'Female',
          dob: '1972-09-25',
          passportNumber: 'GB94820195',
          passportExpiry: '2031-01-14',
          passportCountry: 'United Kingdom',
          phone: '+44 20 7946 0884',
          email: 'beatrice.h@london-trust.co.uk',
          dietaryRequirements: 'Strict Shellfish allergy',
          medicalConditions: 'None',
          emergencyContactName: 'Evelyn Harrington',
          emergencyContactPhone: '+44 7700 900321',
          roomPreference: 'Double',
        },
      ],
    },
  },
  {
    id: 'b-seed-1',
    reference: 'ISET261130-849',
    tourCode: 'ISET',
    tourId: 'cac84395-f80e-4bd0-a2e8-108f3748f752',
    tourSlug: 'shortbreak-eastern-turkiye',
    tourTitle: 'Immersive South Eastern Turkiye : Culinary & Cultural tour',
    tourImage: 'https://images.unsplash.com/photo-1564507592333-c60657eea523?auto=format&fit=crop&w=800&q=80',
    departureDate: '2026-11-30',
    guests: 2,
    totalPriceCents: 420000,
    currency: 'EUR',
    leadName: 'Jane Cooper',
    leadEmail: 'jane.cooper@example.com',
    leadPhone: '+1 (555) 234-5678',
    specialRequests: 'Vegetarian meals for one guest. Airport pickup requested.',
    emergencyContactName: 'Robert Cooper',
    emergencyContactPhone: '+1 (555) 987-6543',
    dietaryNotes: '1x Strict Vegetarian (no meat/fish), 1x No restrictions',
    paymentStatus: 'paid',
    status: 'confirmed',
    assignedGuide: 'Serkan Yılmaz',
    internalNotes: 'VIP return clients from 2024 Aegean tour.',
    createdAt: new Date(Date.now() - 86400000 * 5).toISOString(),
  },
  {
    id: 'b-seed-2',
    reference: 'CAT261129-391',
    tourCode: 'CAT',
    tourId: '10cf2e26-f782-411a-85d7-fca835069b82',
    tourSlug: 'cappadocia-hiking-adventure',
    tourTitle: 'Cappadocia 7-Day Hiking Adventure',
    tourImage: 'https://images.unsplash.com/photo-1641128324972-af3212f0f6bd?auto=format&fit=crop&w=800&q=80',
    departureDate: '2026-11-29',
    guests: 2,
    totalPriceCents: 370000,
    currency: 'USD',
    leadName: 'David & Laura Miller',
    leadEmail: 'david.miller@example.com',
    leadPhone: '+1 (415) 890-1234',
    specialRequests: 'Upper cave suite preference with valley view.',
    emergencyContactName: 'Sarah Miller',
    emergencyContactPhone: '+1 (415) 321-4321',
    dietaryNotes: 'No seafood allergies',
    paymentStatus: 'deposit_paid',
    status: 'confirmed',
    assignedGuide: 'Elif Demir',
    internalNotes: 'Balance due 14 days before departure.',
    createdAt: new Date(Date.now() - 86400000 * 8).toISOString(),
  },
];

// Initial Inquiries
const INITIAL_INQUIRIES: Inquiry[] = [
  {
    id: 'inq-1',
    name: 'Emily Watson',
    email: 'emily.w@company.com',
    phone: '+44 7911 123456',
    destination: 'Eastern Türkiye & Mesopotamia',
    travelDate: 'May 2027',
    guests: '6 adults (Private Family Group)',
    message: 'We are interested in a private 8-day tour covering Göbeklitepe, Mount Nemrut, and Mardin with a focus on photography and local cooking workshops.',
    status: 'new',
    assignedStaff: 'Atlas Dispatch',
    internalNotes: 'High priority private group request. Serkan would be great guide.',
    createdAt: new Date(Date.now() - 3600000 * 4).toISOString(),
  },
  {
    id: 'inq-2',
    name: 'Thomas Laurent',
    email: 't.laurent@paris.fr',
    phone: '+33 6 12 34 56 78',
    destination: 'Rail & Train Journeys',
    travelDate: 'October 2026',
    guests: '2 adults',
    message: 'Can we add 2 extra days in Istanbul before boarding the Eastern Express train to Kars? Looking for boutique hotel recommendations in Sultanahmet.',
    status: 'quoted',
    assignedStaff: 'Tours Team',
    internalNotes: 'Sent custom quote with 2-night pre-tour stay at Hotel Ibrahim Pasha.',
    createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
  },
];

const DEMO_REFERENCES = new Set(INITIAL_BOOKINGS.map((b) => b.reference));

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
      const saved = localStorage.getItem('agt_bookings_v3');
      if (saved) return JSON.parse(saved);
      return INITIAL_BOOKINGS;
    } catch {
      return INITIAL_BOOKINGS;
    }
  });

  // Departures
  const [departures, setDepartures] = useState<Departure[]>(() => {
    try {
      const saved = localStorage.getItem('agt_departures_v3');
      if (saved) return JSON.parse(saved);
      return INITIAL_DEPARTURES;
    } catch {
      return INITIAL_DEPARTURES;
    }
  });

  // Inquiries
  const [inquiries, setInquiries] = useState<Inquiry[]>(() => {
    try {
      const saved = localStorage.getItem('agt_inquiries_v2');
      return saved ? JSON.parse(saved) : INITIAL_INQUIRIES;
    } catch {
      return INITIAL_INQUIRIES;
    }
  });

  // Guides Roster
  const [guides, setGuides] = useState<Guide[]>(() => {
    try {
      const saved = localStorage.getItem('agt_guides_v2');
      return saved ? JSON.parse(saved) : INITIAL_GUIDES;
    } catch {
      return INITIAL_GUIDES;
    }
  });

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
        departures?: Departure[];
        inquiries?: Inquiry[];
        guides?: Guide[];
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

      if (Array.isArray(res.data.departures) && res.data.departures.length > 0) {
        setDepartures(res.data.departures);
      }
      if (Array.isArray(res.data.inquiries) && res.data.inquiries.length > 0) {
        setInquiries(res.data.inquiries);
      }
      if (Array.isArray(res.data.guides) && res.data.guides.length > 0) {
        setGuides(res.data.guides);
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

  const refreshBookings = useCallback((): Promise<void> => {
    if (refreshing.current) return refreshing.current;
    const run = async () => {
      try {
        for (const b of bookingsRef.current) {
          if (b.unsynced && !DEMO_REFERENCES.has(b.reference)) await sendChanges(b);
        }
        const mine = bookingsRef.current.filter((b) => !b.remoteOnly && !DEMO_REFERENCES.has(b.reference));
        if (mine.length === 0 && !(await getActiveBearerToken())) return;
        const res = await apiFetchJson<SyncAnswer>('/api/db/bookings/sync', {
          method: 'POST',
          body: { bookings: mine.map((b) => ({ reference: b.reference, email: b.leadEmail, accessKey: b.accessKey })) },
        });
        if (!res.ok || !res.data.bookings) return;
        const remote = res.data.bookings;
        setBookings((prev) => mergeBookings(prev, remote));
        if (res.data.trips) setTrips(res.data.trips);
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
      }
    };
    refreshing.current = run().finally(() => {
      refreshing.current = null;
    });
    return refreshing.current;
  }, [sendBooking, sendChanges]);

  const clearRemoteBookings = useCallback(() => {
    setBookings((prev) => prev.filter((b) => !b.remoteOnly));
    setTrips([]);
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

  useEffect(() => {
    localStorage.setItem('agt_departures_v3', JSON.stringify(departures));
  }, [departures]);

  useEffect(() => {
    localStorage.setItem('agt_inquiries_v2', JSON.stringify(inquiries));
  }, [inquiries]);

  useEffect(() => {
    localStorage.setItem('agt_guides_v2', JSON.stringify(guides));
  }, [guides]);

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

    // Update departure seats
    setDepartures((prev) =>
      prev.map((d) => {
        if (d.tourId === params.tourId && d.startDate === params.departureDate) {
          const booked = d.bookedSeats + params.guests;
          return {
            ...d,
            bookedSeats: booked,
            status: booked >= d.capacity ? 'sold_out' : booked >= d.capacity - 2 ? 'filling_fast' : d.status,
          };
        }
        return d;
      })
    );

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

    // Automatically update departure booked seats if matched
    setDepartures((prev) =>
      prev.map((d) => {
        if (d.tourId === bookingData.tourId && d.startDate === bookingData.departureDate) {
          const newBooked = d.bookedSeats + bookingData.guests;
          return {
            ...d,
            bookedSeats: newBooked,
            status: newBooked >= d.capacity ? 'sold_out' : newBooked >= d.capacity - 2 ? 'filling_fast' : d.status,
          };
        }
        return d;
      })
    );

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

  const cancelBooking = (reference: string) => {
    const target = bookings.find((b) => b.reference === reference);
    if (target && target.status !== 'cancelled') {
      setDepartures((prev) =>
        prev.map((d) => {
          if (d.tourId === target.tourId && d.startDate === target.departureDate) {
            const nextBooked = Math.max(0, d.bookedSeats - target.guests);
            return {
              ...d,
              bookedSeats: nextBooked,
              status: nextBooked >= d.capacity ? 'sold_out' : nextBooked >= d.capacity - 2 ? 'filling_fast' : 'guaranteed',
            };
          }
          return d;
        })
      );
    }
    updateBooking(reference, { status: 'cancelled' });
  };

  // Departure Actions
  const addDeparture = (dep: Departure) => {
    setDepartures((prev) => [dep, ...prev]);
    void apiFetchJson('/api/db/departures', { method: 'POST', body: dep }).catch(() => {});
  };

  const updateDeparture = (id: string, updated: Partial<Departure>) => {
    setDepartures((prev) =>
      prev.map((d) => {
        if (d.id !== id) return d;
        const merged = { ...d, ...updated };
        void apiFetchJson('/api/db/departures', { method: 'POST', body: merged }).catch(() => {});
        return merged;
      })
    );
  };

  const deleteDeparture = (id: string) => {
    setDepartures((prev) => prev.filter((d) => d.id !== id));
    void apiFetchJson(`/api/db/departures/${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {});
  };

  // Inquiry Actions
  const addInquiry = (inquiryData: Omit<Inquiry, 'id' | 'createdAt' | 'status'>) => {
    const newInquiry: Inquiry = {
      ...inquiryData,
      id: 'inq-' + Math.random().toString(36).substring(2, 9),
      status: 'new',
      createdAt: new Date().toISOString(),
    };
    setInquiries((prev) => [newInquiry, ...prev]);
    void apiFetchJson('/api/db/inquiries', { method: 'POST', body: newInquiry }).catch(() => {});
  };

  const addMessage = addInquiry;

  const updateInquiry = (id: string, updated: Partial<Inquiry>) => {
    setInquiries((prev) =>
      prev.map((i) => (i.id === id ? { ...i, ...updated } : i))
    );
    void apiFetchJson(`/api/db/inquiries/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: updated,
    }).catch(() => {});
  };

  const deleteInquiry = (id: string) => {
    setInquiries((prev) => prev.filter((i) => i.id !== id));
    void apiFetchJson(`/api/db/inquiries/${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {});
  };

  // Guide Actions
  const addGuide = (guide: Guide) => {
    setGuides((prev) => [guide, ...prev]);
    void apiFetchJson('/api/db/guides', { method: 'POST', body: guide }).catch(() => {});
  };

  const updateGuide = (id: string, updated: Partial<Guide>) => {
    setGuides((prev) =>
      prev.map((g) => {
        if (g.id !== id) return g;
        const merged = { ...g, ...updated };
        void apiFetchJson('/api/db/guides', { method: 'POST', body: merged }).catch(() => {});
        return merged;
      })
    );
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
        departures,
        addDeparture,
        updateDeparture,
        deleteDeparture,
        inquiries,
        addInquiry,
        addMessage,
        updateInquiry,
        deleteInquiry,
        guides,
        addGuide,
        updateGuide,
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
