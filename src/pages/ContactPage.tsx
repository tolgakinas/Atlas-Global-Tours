import React, { useState } from 'react';
import {
  Mail,
  Phone,
  MapPin,
  MessageSquare,
  Send,
  Check,
  ExternalLink,
  Navigation,
  Clock,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTours } from '../context/ToursContext';
import {
  TikTokIcon,
  LinkedInIcon,
  InstagramIcon,
  FacebookIcon,
  PinterestIcon,
  XIcon,
  YouTubeIcon,
  WhatsAppIcon,
} from '../components/Footer';
import { sendInquiryNotification } from '../utils/bookingNotifications';
import { MonthYearSelect } from '../components/MonthYearSelect';
import { InquiryDeliveryFallback, inquirySummary } from '../components/InquiryDeliveryFallback';

const OFFICE_ADDRESS = '1209 MOUNTAIN ROAD PL NE STE N., NM 87110, ALBUQUERQUE';
const OFFICE_MAP_URL = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(OFFICE_ADDRESS)}`;
const OFFICE_DIRECTIONS_URL = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(OFFICE_ADDRESS)}`;
const PHONE_HREF = 'tel:+15055816707';
const PHONE_DISPLAY = '+1(505) 581 6707';
const WHATSAPP_HREF = 'https://wa.me/15055816707';

export const ContactPage: React.FC = () => {
  const { addMessage, user } = useAuth();
  const { siteContent } = useTours();
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState('');
  const [destination, setDestination] = useState('Worldwide / Multi-Continent');
  const [travelDate, setTravelDate] = useState('');
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [sending, setSending] = useState(false);
  const [deliveryFailed, setDeliveryFailed] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending) return;
    setSending(true);
    addMessage({
      name,
      email,
      phone,
      destination,
      travelDate,
      message,
    });
    const result = await sendInquiryNotification({
      source: 'Contact Page',
      name,
      email,
      phone,
      destination,
      travelDate,
      message,
    });
    setDeliveryFailed(!result.ok);
    setSending(false);
    setSubmitted(true);
  };

  const socialChannels = [
    {
      name: 'TikTok',
      subtitle: '@atlasglobaltours · Field clips',
      action: 'Follow',
      href: siteContent.tiktokUrl || 'https://www.tiktok.com/@atlasglobaltours',
      icon: <TikTokIcon className="size-4 text-[#25F4EE]" />,
      iconBg: 'bg-black text-white',
      hoverClass: 'hover:bg-black hover:border-[#25F4EE] hover:text-white',
      subtitleHoverClass: 'group-hover:text-[#25F4EE]',
      actionHoverClass: 'group-hover:text-white',
    },
    {
      name: 'LinkedIn',
      subtitle: 'Atlas Global Tours · Corporate & Press',
      action: 'Connect',
      href: siteContent.linkedinUrl || 'https://www.linkedin.com/company/atlasglobaltours',
      icon: <LinkedInIcon className="size-4" />,
      iconBg: 'bg-[#0A66C2] text-white',
      hoverClass: 'hover:bg-[#0A66C2] hover:border-[#0A66C2] hover:text-white',
      subtitleHoverClass: 'group-hover:text-white/80',
      actionHoverClass: 'group-hover:text-white',
    },
    {
      name: 'Instagram',
      subtitle: '@atlasglobaltours · Photography',
      action: 'View',
      href: siteContent.instagramUrl || 'https://instagram.com/atlasglobaltours',
      icon: <InstagramIcon className="size-4" />,
      iconBg: 'bg-gradient-to-tr from-[#f09433] via-[#dc2743] to-[#bc1888] text-white',
      hoverClass: 'hover:border-[#dc2743]/50 hover:bg-muted/80',
      subtitleHoverClass: '',
      actionHoverClass: '',
    },
    {
      name: 'Facebook',
      subtitle: 'Atlas Global Tours · Community',
      action: 'Follow',
      href: siteContent.facebookUrl || 'https://facebook.com/atlasglobaltours',
      icon: <FacebookIcon className="size-4" />,
      iconBg: 'bg-[#1877F2] text-white',
      hoverClass: 'hover:bg-[#1877F2] hover:border-[#1877F2] hover:text-white',
      subtitleHoverClass: 'group-hover:text-white/80',
      actionHoverClass: 'group-hover:text-white',
    },
    {
      name: 'Pinterest',
      subtitle: '@atlasglobaltours · Inspiration',
      action: 'Explore',
      href: siteContent.pinterestUrl || 'https://www.pinterest.com/atlasglobaltours',
      icon: <PinterestIcon className="size-4" />,
      iconBg: 'bg-[#E60023] text-white',
      hoverClass: 'hover:bg-[#E60023] hover:border-[#E60023] hover:text-white',
      subtitleHoverClass: 'group-hover:text-white/80',
      actionHoverClass: 'group-hover:text-white',
    },
    {
      name: 'X',
      subtitle: '@atlasglobaltours · Dispatches',
      action: 'Follow',
      href: siteContent.xUrl || 'https://x.com/atlasglobaltours',
      icon: <XIcon className="size-3.5" />,
      iconBg: 'bg-black text-white',
      hoverClass: 'hover:bg-black hover:border-black hover:text-white',
      subtitleHoverClass: 'group-hover:text-white/80',
      actionHoverClass: 'group-hover:text-white',
    },
    {
      name: 'YouTube',
      subtitle: '@atlasglobaltours · Expedition films',
      action: 'Watch',
      href: siteContent.youtubeUrl || 'https://youtube.com/@atlasglobaltours',
      icon: <YouTubeIcon className="size-4" />,
      iconBg: 'bg-[#FF0000] text-white',
      hoverClass: 'hover:bg-[#FF0000] hover:border-[#FF0000] hover:text-white',
      subtitleHoverClass: 'group-hover:text-white/80',
      actionHoverClass: 'group-hover:text-white',
    },
    {
      name: 'WhatsApp',
      subtitle: `${PHONE_DISPLAY} · Direct chat`,
      action: 'Chat',
      href: WHATSAPP_HREF,
      icon: <WhatsAppIcon className="size-4" />,
      iconBg: 'bg-[#25D366] text-white',
      hoverClass: 'hover:bg-[#25D366] hover:border-[#25D366] hover:text-white',
      subtitleHoverClass: 'group-hover:text-white/90',
      actionHoverClass: 'group-hover:text-white',
    },
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* Collette-Style Architectural Navy Page Banner */}
      <section className="bg-ink text-white border-b border-white/10">
        <div className="container-page py-12 lg:py-16">
          <header className="max-w-3xl space-y-3">
            <p className="eyebrow text-sand">Get in Touch</p>
            <h1 className="text-3xl font-display font-bold sm:text-4xl lg:text-5xl text-white leading-tight">
              Tell us where you're thinking of going.
            </h1>
            <p className="text-white/80 text-sm sm:text-base leading-relaxed max-w-2xl">
              Whether it's a set departure, a private group, or a route you've been sketching for years, our specialists will respond personally with honest guidance.
            </p>
          </header>
        </div>
      </section>

      <div className="container-page py-12 sm:py-14 space-y-12">

        {/* Primary Balanced 2-Column Split: Inquiry Form & Direct Contact */}
        <section className="grid gap-8 lg:grid-cols-[1fr_400px] lg:items-stretch">
          {/* Left Column: Inquiry Form Card */}
          <div className="rounded-xl border border-border bg-card p-6 sm:p-8 shadow-xs flex flex-col justify-between">
            {submitted ? (
              <div className="my-auto py-10 text-center space-y-4">
                {!deliveryFailed && (
                <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-success/15 text-success">
                  <Check className="size-6" />
                </div>
                )}
                {deliveryFailed ? (
                  <div className="text-left max-w-md mx-auto">
                    <InquiryDeliveryFallback
                      subject={`Inquiry from ${name}`}
                      summary={inquirySummary({
                        Name: name,
                        Email: email,
                        Phone: phone,
                        Destination: destination,
                        'Travel dates': travelDate,
                        Message: message,
                      })}
                    />
                  </div>
                ) : (
                <div className="space-y-2">
                  <h2 className="font-display text-2xl font-bold text-foreground">
                    Message Sent Successfully
                  </h2>
                  <p className="text-sm text-muted-foreground max-w-md mx-auto leading-relaxed">
                    Thank you for reaching out, {name}. A member of our global travel team will reply personally within 12 hours.
                  </p>
                </div>
                )}
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSubmitted(false);
                      setDeliveryFailed(false);
                      setMessage('');
                    }}
                    className="rounded-md bg-primary px-5 py-2.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90 transition-colors cursor-pointer"
                  >
                    Send another message
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="flex flex-col h-full justify-between space-y-6">
                <div className="space-y-5">
                  <div className="border-b border-border pb-4">
                    <h2 className="font-display text-xl font-bold text-foreground">
                      Send an Expedition Inquiry
                    </h2>
                    <p className="text-xs sm:text-sm text-muted-foreground mt-1">
                      Share your preferred region, dates, or questions and a specialist will prepare tailored guidance.
                    </p>
                  </div>

                  <div className="grid gap-5 sm:grid-cols-2">
                    <div>
                      <label className="text-xs font-semibold text-foreground/80 mb-1.5 block">
                        Your Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Sarah Jenkins"
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-foreground/80 mb-1.5 block">
                        Email Address *
                      </label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="sarah@example.com"
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors"
                      />
                    </div>
                  </div>

                  <div className="grid gap-5 sm:grid-cols-2">
                    <div>
                      <label className="text-xs font-semibold text-foreground/80 mb-1.5 block">
                        Phone or WhatsApp
                      </label>
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+1 (555) 123-4567"
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-foreground/80 mb-1.5 block">
                        Region of Interest
                      </label>
                      <select
                        value={destination}
                        onChange={(e) => setDestination(e.target.value)}
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors"
                      >
                        <option value="Worldwide / Multi-Continent">Worldwide / Multi-Continent Expeditions</option>
                        <option value="Europe & Balkans">Europe & The Balkans</option>
                        <option value="Asia & Silk Road">Asia & The Silk Road</option>
                        <option value="Africa & Safaris">Africa & Kenya Wildlife Safaris</option>
                        <option value="Caucasus">Caucasus (Armenia & Georgia)</option>
                        <option value="Mediterranean & Türkiye">Mediterranean & Aegean</option>
                        <option value="Middle East">Middle East (Jordan & Oman)</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-foreground/80 mb-1.5 block">
                      Estimated Travel Month &amp; Year
                    </label>
                    <MonthYearSelect
                      value={travelDate}
                      onChange={setTravelDate}
                      selectClassName="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-foreground/80 mb-1.5 block">
                      How can we help? *
                    </label>
                    <textarea
                      required
                      rows={5}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Tell us about your trip: who is travelling, what kind of pace you like, and any must-see places."
                      className="flex w-full rounded-md border border-input bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors resize-none"
                    />
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pt-2 border-t border-border">
                  <button
                    type="submit"
                    disabled={sending}
                    className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-7 py-3 text-xs font-bold text-primary-foreground hover:bg-primary/90 transition-colors shadow-xs cursor-pointer whitespace-nowrap disabled:opacity-60 disabled:cursor-wait"
                  >
                    <Send className="size-3.5 shrink-0" />
                    <span>{sending ? 'Sending…' : 'Send Message'}</span>
                  </button>
                  <p className="text-xs text-muted-foreground">
                    Direct specialist reply within 12 hours · No obligation
                  </p>
                </div>
              </form>
            )}
          </div>

          {/* Right Column: Direct Contact & Response Guarantee */}
          <aside className="flex flex-col gap-5 h-full">
            <div className="rounded-xl border border-border bg-card p-6 shadow-xs flex-1 flex flex-col">
              <h2 className="font-display text-lg font-bold text-foreground border-b border-border pb-3.5">
                Direct Contact
              </h2>

              <div className="divide-y divide-border text-xs sm:text-sm flex-1 flex flex-col justify-between">
                {/* Email */}
                <div className="py-4 first:pt-4">
                  <a
                    href="mailto:bookings@atlasglobaltours.com"
                    className="group flex items-start gap-3 transition-colors"
                  >
                    <Mail className="size-4 text-primary shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <span className="font-semibold block text-foreground">Email Inquiries</span>
                      <span className="text-muted-foreground group-hover:text-primary group-hover:underline underline-offset-2 transition-colors break-all">
                        bookings@atlasglobaltours.com
                      </span>
                    </div>
                  </a>
                </div>

                {/* Phone & WhatsApp CTA */}
                <div className="py-4 space-y-3">
                  <div className="flex items-center gap-2.5">
                    <Phone className="size-4 text-primary shrink-0" />
                    <span className="font-semibold text-foreground">Phone & WhatsApp</span>
                  </div>
                  <div className="flex flex-col gap-2">
                    <a
                      href={PHONE_HREF}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-primary px-4 py-2.5 text-xs font-bold text-primary-foreground hover:bg-primary/90 transition-colors shadow-2xs whitespace-nowrap"
                    >
                      <Phone className="size-3.5 shrink-0" />
                      <span>Call {PHONE_DISPLAY}</span>
                    </a>
                    <a
                      href={WHATSAPP_HREF}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-primary/25 bg-background px-4 py-2 text-xs font-semibold text-foreground hover:border-primary hover:text-primary transition-colors whitespace-nowrap"
                    >
                      <MessageSquare className="size-3.5 text-primary shrink-0" />
                      <span>Message on WhatsApp</span>
                    </a>
                  </div>
                </div>

                {/* Address & Map CTA */}
                <div className="pt-4 space-y-3">
                  <a
                    href={OFFICE_MAP_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex items-start gap-2.5 text-left"
                    title="Open office location on Google Maps"
                  >
                    <MapPin className="size-4 text-primary shrink-0 mt-0.5" />
                    <div className="space-y-0.5">
                      <span className="font-semibold block text-foreground group-hover:text-primary transition-colors">
                        Global Operations & Hubs
                      </span>
                      <span className="text-muted-foreground group-hover:text-foreground group-hover:underline underline-offset-2 transition-colors leading-relaxed block">
                        {OFFICE_ADDRESS}
                      </span>
                    </div>
                  </a>
                  <div className="grid grid-cols-2 gap-2">
                    <a
                      href={OFFICE_MAP_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 rounded-md border border-primary/30 bg-background px-3 py-2 text-xs font-bold text-primary hover:bg-primary hover:text-primary-foreground transition-colors whitespace-nowrap"
                    >
                      <MapPin className="size-3.5 shrink-0" />
                      <span>Open Map</span>
                      <ExternalLink className="size-3 shrink-0 opacity-75" />
                    </a>
                    <a
                      href={OFFICE_DIRECTIONS_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 rounded-md border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground hover:border-primary hover:text-primary transition-colors whitespace-nowrap"
                    >
                      <Navigation className="size-3.5 text-primary shrink-0" />
                      <span>Directions</span>
                    </a>
                  </div>
                </div>
              </div>
            </div>

            {/* Response Guarantee */}
            <div className="rounded-xl border border-border bg-paper p-5 space-y-2">
              <div className="flex items-center gap-2 text-foreground">
                <Clock className="size-4 text-primary shrink-0" />
                <h3 className="text-xs font-bold tracking-wide uppercase">
                  Response Guarantee
                </h3>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                We reply to every traveler inquiry personally from our global expedition specialists within 12 hours.
              </p>
            </div>
          </aside>
        </section>

        {/* Full-Width Official Channels Band (Symmetrical 4x2 Grid) */}
        <section className="border-t border-border pt-10 space-y-6">
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3">
            <div>
              <span className="eyebrow text-primary text-[0.6875rem]">Follow & Connect</span>
              <h2 className="font-display text-2xl font-bold text-foreground mt-1">
                Official Channels
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground max-w-xl leading-relaxed md:text-right">
              Watch real expedition clips, guide field stories, and departure updates across our official accounts.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {socialChannels.map((channel) => (
              <a
                key={channel.name}
                href={channel.href}
                target="_blank"
                rel="noopener noreferrer"
                title={`${channel.action} Atlas Global Tours on ${channel.name}`}
                className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border border-border bg-card transition-colors duration-150 group text-foreground cursor-pointer ${channel.hoverClass}`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`size-9 rounded-lg flex items-center justify-center shrink-0 ${channel.iconBg}`}
                  >
                    {channel.icon}
                  </div>
                  <div className="text-left min-w-0">
                    <span className="text-xs font-bold block truncate group-hover:text-current">
                      {channel.name}
                    </span>
                    <span
                      className={`text-[0.7rem] text-muted-foreground block truncate ${channel.subtitleHoverClass}`}
                    >
                      {channel.subtitle}
                    </span>
                  </div>
                </div>
                <span
                  className={`text-xs font-semibold text-primary whitespace-nowrap shrink-0 ${channel.actionHoverClass}`}
                >
                  {channel.action} →
                </span>
              </a>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
