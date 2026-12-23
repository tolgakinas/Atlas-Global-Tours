import type { Booking, StaffMessage } from '../../context/AuthContext';

export const PRIMARY =
  'inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-md bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50';
export const SECONDARY =
  'inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-md border border-input bg-card px-3 py-2 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-50';
export const FIELD =
  'mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary';

/** The conversation about a booking. Staff receive the same emails under another name. */
export const messagesOf = (booking: Booking): StaffMessage[] => booking.messages || (booking.staffMessages || []).filter((m) => m.subject && !m.spam);

const seenKey = (booking: Booking) => `agt_seen_${booking.reference}`;

/** The team's messages since the traveller last looked. */
export function newMessages(booking: Booking): number {
  let seen = '';
  try {
    seen = localStorage.getItem(seenKey(booking)) || '';
  } catch {
    // Without storage, everything after their own last message counts as new.
  }
  const all = messagesOf(booking);
  const own = [...all].reverse().find((m) => m.in)?.at || '';
  return all.filter((m) => !m.in && m.at > seen && m.at > own).length;
}

export function markSeen(booking: Booking): void {
  const last = messagesOf(booking).at(-1);
  try {
    if (last) localStorage.setItem(seenKey(booking), last.at);
  } catch {
    // They stay marked as new.
  }
}
