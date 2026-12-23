import React, { useEffect, useState } from 'react';
import { AlertCircle, ArrowRight, Calendar, Shield } from 'lucide-react';
import { PanelNav, usePanelSections } from '../components/PanelNav';
import { AdvisorClientVoucher } from '../components/AdvisorClientVoucher';
import { TravellerFlightModal } from '../components/TravellerFlightModal';
import { DocumentsPanel } from '../components/traveller/DocumentsPanel';
import { MessagesPanel } from '../components/traveller/MessagesPanel';
import { PreferencesModal } from '../components/traveller/PreferencesModal';
import { newMessages } from '../components/traveller/TravellerUi';
import { TripCard, type TripAction } from '../components/traveller/TripCard';
import { useAuth, Booking } from '../context/AuthContext';
import { useTours } from '../context/ToursContext';
import { TOURS_DATA } from '../data/toursData';
import { localToday } from '../utils/opsDesk';
import { tripEnd } from '../utils/tripChecklist';
import { useBookingSync } from '../utils/useBookingSync';

interface AccountPageProps {
  onNavigate: (path: string) => void;
  onSelectTour: (slug: string) => void;
}

type Section = 'trips' | 'messages' | 'documents';

export const AccountPage: React.FC<AccountPageProps> = ({ onNavigate, onSelectTour }) => {
  const { user: signedIn, bookings, updateBooking, cancelBooking, openedReferences, logout } = useAuth();
  // A booking opened with a code stays open in this tab, also after a reload.
  const opened = signedIn ? undefined : bookings.find((b) => b.reference === openedReferences.at(-1));
  const user = signedIn || (opened && { name: opened.leadName, email: opened.leadEmail });
  const { tours, releaseDepartureSeats } = useTours();
  const [section, openSection, steps] = usePanelSections<Section>('trips');
  const [voucher, setVoucher] = useState<Booking | null>(null);
  const [preferences, setPreferences] = useState<Booking | null>(null);
  const [details, setDetails] = useState<Booking | null>(null);
  const [messageRef, setMessageRef] = useState('');
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [, setSeen] = useState(0);

  useBookingSync();
  // The number of new messages goes down once they have been on the screen.
  useEffect(() => setSeen((n) => n + 1), [section, messageRef, bookings]);

  if (!user) {
    return (
      <div className="min-h-screen py-20 text-center container-page">
        <div className="max-w-md mx-auto rounded-xl border border-border bg-card p-8 shadow-sm">
          <AlertCircle className="size-12 text-muted-foreground mx-auto mb-3" />
          <h2 className="font-display text-2xl font-bold text-foreground">Sign in required</h2>
          <p className="mt-2 text-xs text-muted-foreground">
            Please log in with your traveler credentials or booking reference to view and manage your reservations.
          </p>
          <button
            onClick={() => onNavigate('/login')}
            className="mt-6 rounded-md bg-primary px-6 py-2.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90 transition-colors cursor-pointer"
          >
            Go to Traveler Login
          </button>
        </div>
      </div>
    );
  }

  const tourOf = (b: Booking) =>
    tours.find((t) => t.id === b.tourId || t.slug === b.tourSlug) || TOURS_DATA.find((t) => t.id === b.tourId || t.slug === b.tourSlug);
  // Their own bookings, and those opened with a code in this tab.
  const mine = bookings.filter(
    (b) => !b.isAdvisorBooking && (b.leadEmail.toLowerCase() === user.email.toLowerCase() || openedReferences.includes(b.reference))
  );
  const isUpcoming = (b: Booking) => b.status !== 'cancelled' && tripEnd(b, tourOf(b)) >= localToday();
  const upcoming = mine.filter(isUpcoming).sort((a, b) => a.departureDate.localeCompare(b.departureDate));
  const past = mine.filter((b) => !isUpcoming(b)).sort((a, b) => b.departureDate.localeCompare(a.departureDate));
  const sorted = [...upcoming, ...past];
  const unread = mine.reduce((sum, b) => sum + newMessages(b), 0);

  const handleAction = async (action: TripAction, b: Booking) => {
    setNotice(null);
    if (action === 'voucher') setVoucher(b);
    else if (action === 'details') setDetails(b);
    else if (action === 'contact') setPreferences(b);
    else if (action === 'tour') onSelectTour(b.tourSlug);
    else if (action === 'message') {
      setMessageRef(b.reference);
      openSection('messages');
    } else if (window.confirm(`Cancel "${b.tourTitle}" on ${b.departureDate}? The cancellation terms in our Terms & Conditions apply.`)) {
      const saved = await cancelBooking(b.reference);
      if (saved) releaseDepartureSeats(b.tourId, b.departureDate, b.guests);
      setNotice(
        saved
          ? { ok: true, text: `Booking ${b.reference} is cancelled, and our team has been told.` }
          : { ok: false, text: `The cancellation of ${b.reference} has not reached our team yet. Please check your connection and reload this page, or call +1 (505) 581 6707.` }
      );
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const TABS: Array<[Section, string]> = [
    ['trips', 'Trips'],
    ['messages', unread > 0 ? `Messages (${unread})` : 'Messages'],
    ['documents', 'Documents'],
  ];
  const cards = (list: Booking[]) => (
    <ul className="space-y-5">
      {list.map((b) => (
        <TripCard key={b.id} booking={b} tour={tourOf(b)} onAction={handleAction} />
      ))}
    </ul>
  );

  return (
    <div className="min-h-screen py-8 lg:py-12 bg-background">
      <div className="container-page max-w-5xl">
        <div className="mb-5">
          <PanelNav onNavigate={onNavigate} steps={steps} />
        </div>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <h1 className="break-words font-display text-2xl font-bold text-foreground sm:text-3xl">Welcome, {user.name}</h1>
            <p className="mt-1 break-words text-xs text-muted-foreground">
              {user.email} · {upcoming.length} upcoming {upcoming.length === 1 ? 'trip' : 'trips'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => onNavigate('/tours')}
              className="rounded-md bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary/90 transition-colors cursor-pointer"
            >
              Browse tours
            </button>
            <button
              onClick={logout}
              className="rounded-md border border-input bg-background px-4 py-2 text-xs font-semibold text-muted-foreground hover:text-destructive transition-colors cursor-pointer"
            >
              Sign out
            </button>
          </div>
        </div>

        <nav aria-label="My bookings" className="mt-6 flex gap-5 border-b border-border">
          {TABS.map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-current={section === id ? 'page' : undefined}
              onClick={() => openSection(id)}
              className={`-mb-px cursor-pointer whitespace-nowrap border-b-2 pb-2.5 text-sm font-semibold ${
                section === id ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              {label}
            </button>
          ))}
        </nav>

        {notice && (
          <p
            role={notice.ok ? 'status' : 'alert'}
            className={`mt-5 rounded-lg border p-3 text-sm ${
              notice.ok ? 'border-success-border bg-success-soft text-success' : 'border-destructive/30 bg-destructive/10 text-destructive'
            }`}
          >
            {notice.text}
          </p>
        )}

        <div className="mt-6">
          {mine.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-card px-5 py-12 text-center">
              <Calendar className="size-12 text-muted-foreground/60 mx-auto mb-3" />
              <h2 className="font-display text-lg font-bold text-foreground">No bookings found</h2>
              <p className="mt-1 text-sm text-muted-foreground max-w-sm mx-auto break-words">
                There are no bookings for {user.email}. If you booked with another email address, open the booking with its reference.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                <button
                  onClick={() => onNavigate('/login')}
                  className="rounded-md border border-input bg-card px-5 py-2 text-xs font-semibold text-foreground hover:bg-muted cursor-pointer"
                >
                  Open with a reference
                </button>
                <button
                  onClick={() => onNavigate('/tours')}
                  className="inline-flex items-center gap-1.5 rounded-md bg-primary px-5 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary/90 cursor-pointer"
                >
                  Browse tours <ArrowRight className="size-3.5" />
                </button>
              </div>
            </div>
          ) : section === 'messages' ? (
            <MessagesPanel bookings={sorted} selected={messageRef} onSelect={setMessageRef} />
          ) : section === 'documents' ? (
            <DocumentsPanel bookings={sorted} onVoucher={setVoucher} onItinerary={(b) => onSelectTour(b.tourSlug)} />
          ) : (
            <div className="space-y-8">
              {upcoming.length > 0 ? cards(upcoming) : <p className="text-sm text-muted-foreground">You have no upcoming trips.</p>}
              {past.length > 0 && (
                <section>
                  <h2 className="mb-3 font-display text-lg font-bold text-foreground">Finished and cancelled</h2>
                  {cards(past)}
                </section>
              )}
            </div>
          )}
        </div>

        {/* Traveler Help & Preparation Box */}
        <div className="mt-12 rounded-xl border border-border bg-paper/60 p-6">
          <h3 className="font-display text-base font-bold text-foreground mb-2 flex items-center gap-2">
            <Shield className="size-4 text-primary" />
            Atlas Traveler Guarantee & Preparation Notes
          </h3>
          <div className="grid sm:grid-cols-3 gap-4 text-xs text-muted-foreground">
            <div>
              <strong className="text-foreground block mb-0.5">Meeting Point Protocol</strong>
              Licensed guides meet travelers with Atlas signage 30 minutes prior to scheduled departure time.
            </div>
            <div>
              <strong className="text-foreground block mb-0.5">Luggage Allowance</strong>
              1 standard check-in suitcase (23kg) plus 1 daypack per passenger on all multi-day transfers.
            </div>
            <div>
              <strong className="text-foreground block mb-0.5">24/7 Duty Manager Support</strong>
              Call +1(505) 581 6707 for urgent on-tour assistance or hotel arrival updates.
            </div>
          </div>
        </div>
      </div>

      {voucher && <AdvisorClientVoucher booking={mine.find((b) => b.id === voucher.id) || voucher} onClose={() => setVoucher(null)} />}
      {preferences && (
        <PreferencesModal booking={preferences} onSave={(changes) => updateBooking(preferences.reference, changes)} onClose={() => setPreferences(null)} />
      )}
      {details && <TravellerFlightModal booking={details} onClose={() => setDetails(null)} onSave={updateBooking} />}
    </div>
  );
};
