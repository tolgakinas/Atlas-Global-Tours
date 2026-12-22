import { useEffect } from 'react';
import { useAuth } from '../context/AuthContext';

/** Keeps the bookings on this page in step with the office while the page is open. */
export function useBookingSync(enabled = true): void {
  const { refreshBookings } = useAuth();
  useEffect(() => {
    if (!enabled) return;
    const refresh = () => {
      if (document.visibilityState === 'visible') void refreshBookings();
    };
    refresh();
    const timer = window.setInterval(refresh, 60_000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [enabled, refreshBookings]);
}
