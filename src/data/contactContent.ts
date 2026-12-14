/**
 * Copy for the Contact page, shared by the React page (src/pages/ContactPage.tsx)
 * and the no-JS prerender (server/staticSite.ts).
 */

export const OFFICE_ADDRESS = '1209 MOUNTAIN ROAD PL NE STE N., NM 87110, ALBUQUERQUE';
export const OFFICE_MAP_URL = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(OFFICE_ADDRESS)}`;
export const OFFICE_DIRECTIONS_URL = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(OFFICE_ADDRESS)}`;
export const PHONE_HREF = 'tel:+15055816707';
export const PHONE_DISPLAY = '+1(505) 581 6707';
export const WHATSAPP_HREF = 'https://wa.me/15055816707';
export const BOOKINGS_EMAIL = 'bookings@atlasglobaltours.com';

export const CONTACT_COPY = {
  eyebrow: 'Get in Touch',
  heading: "Tell us where you're thinking of going.",
  intro:
    "Whether it's a set departure, a private group, or a route you've been sketching for years, our specialists will respond personally with honest guidance.",
  formHeading: 'Send an Expedition Inquiry',
  formIntro: 'Share your preferred region, dates, or questions and a specialist will prepare tailored guidance.',
  directHeading: 'Direct Contact',
  emailLabel: 'Email Inquiries',
  phoneLabel: 'Phone & WhatsApp',
  addressLabel: 'Global Operations & Hubs',
  responseHeading: 'Response Guarantee',
  responseText: 'We reply to every traveler inquiry personally from our global expedition specialists within 12 hours.',
  channelsEyebrow: 'Follow & Connect',
  channelsHeading: 'Official Channels',
  channelsIntro: 'Watch real expedition clips, guide field stories, and departure updates across our official accounts.',
};
