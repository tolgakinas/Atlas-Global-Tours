import React, { useEffect, useRef, useState } from 'react';
import { Send } from 'lucide-react';
import { useAuth, type Booking } from '../../context/AuthContext';
import { FIELD, markSeen, messagesOf, newMessages, PRIMARY } from './TravellerUi';

/** Unsent messages, so that changing the section loses nothing. */
const drafts = new Map<string, string>();

interface MessagesPanelProps {
  bookings: Booking[];
  selected: string;
  onSelect: (reference: string) => void;
}

/** The emails and messages about each booking, and a form to write to the team. */
export const MessagesPanel: React.FC<MessagesPanelProps> = ({ bookings, selected, onSelect }) => {
  const { sendTravellerMessage } = useAuth();
  const booking = bookings.find((b) => b.reference === selected) || bookings[0];
  const [text, setText] = useState(() => drafts.get(booking.reference) || '');
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState('');
  const list = useRef<HTMLUListElement>(null);
  const messages = messagesOf(booking);

  useEffect(() => {
    setText(drafts.get(booking.reference) || '');
    setState('idle');
    setError('');
  }, [booking.reference]);
  useEffect(() => {
    markSeen(booking);
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [booking, messages.length]);

  const write = (value: string) => {
    setText(value);
    drafts.set(booking.reference, value);
    setState('idle');
  };
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || state === 'sending') return;
    setState('sending');
    setError('');
    const result = await sendTravellerMessage(booking, text.trim());
    if (result.ok) {
      drafts.delete(booking.reference);
      setText('');
      setState('sent');
    } else {
      setState('idle');
      setError(result.error || 'Your message was not sent. Please try again.');
    }
  };

  return (
    <div className="space-y-4 rounded-xl border border-border bg-card p-4 shadow-sm sm:p-6">
      <label className="block text-xs font-semibold text-foreground">
        Trip
        <select value={booking.reference} disabled={state === 'sending'} onChange={(e) => onSelect(e.target.value)} className={FIELD}>
          {bookings.map((b) => (
            <option key={b.reference} value={b.reference}>
              {b.tourTitle}, {b.departureDate}
              {b.reference !== booking.reference && newMessages(b) > 0 ? ' (new message)' : ''}
            </option>
          ))}
        </select>
      </label>

      {messages.length > 0 ? (
        <ul ref={list} className="max-h-[28rem] space-y-3 overflow-y-auto" aria-label="Messages">
          {messages.map((m) => (
            <li key={m.at + m.text} className={`max-w-[88%] rounded-xl p-3 text-sm ${m.in ? 'ml-auto bg-primary/10' : 'bg-muted'}`}>
              <p className="text-xs text-muted-foreground">
                <strong className="text-foreground">{m.in ? 'You' : 'Atlas Global Tours'}</strong> ·{' '}
                {new Date(m.at).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
              </p>
              {!m.in && <p className="mt-1 break-words font-semibold text-foreground">{m.subject}</p>}
              <p className="mt-1 whitespace-pre-line break-words text-foreground">{m.text}</p>
              {m.files && <p className="mt-1 break-words text-xs text-muted-foreground">Attached: {m.files.join(', ')}</p>}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">No messages yet. Our emails about this trip and your answers appear here.</p>
      )}

      <form onSubmit={send} className="space-y-3 border-t border-border pt-4">
        <label className="block text-xs font-semibold text-foreground">
          Write to us
          <textarea
            rows={4}
            required
            maxLength={4000}
            disabled={state === 'sending'}
            value={text}
            onChange={(e) => write(e.target.value)}
            placeholder="Ask about the meeting point, your hotel, what to pack or a flight change"
            className={FIELD}
          />
        </label>
        {error && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {error}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p role="status" className="text-xs text-muted-foreground">
            {state === 'sent' ? 'Your message has reached our team. We will answer by email, and here.' : `We answer to ${booking.leadEmail}.`}
          </p>
          <button type="submit" disabled={state === 'sending'} className={PRIMARY}>
            <Send className="size-3.5" /> {state === 'sending' ? 'Sending…' : 'Send message'}
          </button>
        </div>
      </form>
    </div>
  );
};
