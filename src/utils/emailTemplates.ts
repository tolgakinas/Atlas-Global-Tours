import type { Booking, EmailTemplate, Inquiry, StaffMessage } from '../context/AuthContext';
import type { TodoKind } from './opsDesk';

const SIGN = '\n\nKind regards,\n{staff}\nAtlas Global Tours\nhttps://atlasglobaltours.com';

/** The emails the site comes with. The team can change them; a saved one replaces the one with its id. */
export const DEFAULT_TEMPLATES: EmailTemplate[] = [
  {
    id: 'enquiry-first-answer',
    name: 'First answer',
    use: 'inquiry',
    subject: 'Your enquiry with Atlas Global Tours',
    body: `Dear {name},\n\nThank you for your message about {destination}. We are happy to help you.\n\nTo suggest the right tour and price, could you please tell us:\n- your travel dates, or the month you prefer\n- how many people are travelling\n- the room type you would like (single, double or twin)\n- anything we should know, such as food needs or walking difficulties\n\nWe will then send you our suggestion.${SIGN}`,
  },
  {
    id: 'enquiry-offer',
    name: 'Send an offer',
    use: 'inquiry',
    subject: 'Our offer for {destination}',
    body: `Dear {name},\n\nThank you for waiting. Here is our offer for {destination}:\n\nTour: [tour name]\nDates: [start date] to [end date]\nTravellers: [number]\nPrice per person: [price]\nIncluded: [what is included]\nNot included: [what is not included]\n\nYou can see the day-by-day plan here: [link to the tour page]\n\nThis offer is valid until [date]. If you would like to book or change something, just reply to this email.${SIGN}`,
  },
  {
    id: 'enquiry-other-date',
    name: 'Date not available',
    use: 'inquiry',
    subject: 'Other dates for {destination}',
    body: `Dear {name},\n\nThank you for your message about {destination}. Unfortunately we have no places on the date you asked for.\n\nWe do have places on these dates:\n- [date]\n- [date]\n\nWould one of them suit you?${SIGN}`,
  },
  {
    id: 'enquiry-follow-up',
    name: 'Friendly follow-up',
    use: 'inquiry',
    subject: 'Do you still have questions about {destination}?',
    body: `Dear {name},\n\nWe wrote to you recently about {destination} and wanted to ask if you still have any questions.\n\nIf your plans have changed, that is no problem. Just let us know, and we will gladly suggest other dates or another tour.${SIGN}`,
  },
  {
    id: 'booking-payment',
    name: 'Payment reminder',
    use: 'booking',
    subject: 'Payment for your booking {reference}',
    body: `Dear {name},\n\nA payment for your booking is still open. You can see the amount and the date in your booking:\n{link}\n\nBooking: {reference}\nTour: {tour}\nDeparture: {departure}\n\nIf you have already paid, thank you, and please ignore this email.${SIGN}`,
  },
  {
    id: 'booking-passport',
    name: 'Ask for passport details',
    use: 'booking',
    subject: 'Passport details for your booking {reference}',
    body: `Dear {name},\n\nPlease add the passport details of every traveller to your booking. We need them for your hotels and tickets:\n{link}\n\nFor your safety, please do not send passport details by email.\n\nBooking: {reference}\nTour: {tour}\nDeparture: {departure}${SIGN}`,
  },
  {
    id: 'booking-flight',
    name: 'Ask for flight details',
    use: 'booking',
    subject: 'Your arrival flight for booking {reference}',
    body: `Dear {name},\n\nPlease add your arrival flight to your booking, so that we can plan your arrival:\n{link}\n\nBooking: {reference}\nTour: {tour}\nDeparture: {departure}${SIGN}`,
  },
  {
    id: 'booking-trip-details',
    name: 'Trip details are ready',
    use: 'booking',
    subject: 'Your trip details for booking {reference}',
    body: `Dear {name},\n\nThe details of your trip are now on your travel voucher:\n{link}\n\nPlease take the voucher with you, on paper or on your phone.\n\nBooking: {reference}\nTour: {tour}\nDeparture: {departure}${SIGN}`,
  },
];

/** The words in curly brackets that a template may use. */
export const PLACEHOLDERS: Record<EmailTemplate['use'], string[]> = {
  inquiry: ['{name}', '{destination}', '{staff}'],
  booking: ['{name}', '{reference}', '{tour}', '{departure}', '{link}', '{staff}'],
};

/** The template that reminds a traveller of an open job. */
export const TODO_TEMPLATE: Partial<Record<TodoKind, string>> = {
  payment: 'booking-payment',
  passport: 'booking-passport',
  flight: 'booking-flight',
};

export function allTemplates(saved: EmailTemplate[]): EmailTemplate[] {
  const own = saved.filter((t) => !DEFAULT_TEMPLATES.some((d) => d.id === t.id));
  return [...DEFAULT_TEMPLATES.map((d) => saved.find((t) => t.id === d.id) || d), ...own.sort((a, b) => a.name.localeCompare(b.name))];
}

export interface Recipient {
  inquiry?: Inquiry;
  booking?: Booking;
}

export function recipientOf({ inquiry, booking }: Recipient): { name: string; email: string } {
  if (inquiry) return { name: inquiry.name, email: inquiry.email };
  if (booking?.isAdvisorBooking) {
    return { name: booking.advisorDetails?.advisorName || '', email: booking.advisorDetails?.advisorEmail || '' };
  }
  return { name: booking?.leadName || '', email: booking?.leadEmail || '' };
}

/** The traveller's email that still waits for a reply, if there is one. */
export function openAnswer({ inquiry, booking }: Recipient): StaffMessage | undefined {
  const emails = (inquiry?.noteLog || booking?.staffMessages || []).filter((m) => m.subject && !m.auto);
  const last = emails[emails.length - 1];
  const handledAt = inquiry?.mailHandledAt || booking?.mailHandledAt;
  return last?.in && !last.closed && !(handledAt && Date.parse(handledAt) >= Date.parse(last.at)) ? last : undefined;
}

/** An empty reply to the traveller's last email. */
export function replyTemplate(answer: StaffMessage, use: EmailTemplate['use']): EmailTemplate {
  const subject = answer.subject || '';
  return { id: '', name: '', use, subject: /^re:/i.test(subject) ? subject : `Re: ${subject}`, body: `Dear {name},\n\n${SIGN}` };
}

export function fillTemplate(template: EmailTemplate, to: Recipient, staff: string): { subject: string; body: string } {
  const values: Record<string, string> = {
    name: recipientOf(to).name,
    destination: to.inquiry?.destination && !/worldwide/i.test(to.inquiry.destination) ? to.inquiry.destination : 'your trip',
    // A sign-in without a personal name signs for the team.
    staff: /@|operations desk|administrator/i.test(staff) ? 'Your travel team' : staff,
    reference: to.booking?.reference || '',
    tour: to.booking?.tourTitle || '',
    departure: to.booking?.departureDate || '',
    link: `https://atlasglobaltours.com/${to.booking?.isAdvisorBooking ? 'advisor' : 'login'}`,
  };
  const fill = (text: string) => text.replace(/\{(\w+)\}/g, (word, key: string) => values[key] ?? word);
  return { subject: fill(template.subject), body: fill(template.body) };
}
