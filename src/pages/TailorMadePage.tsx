import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Mail,
  MessageCircle,
  Phone,
  Send,
  Sparkles,
} from 'lucide-react';
import { useTours } from '../context/ToursContext';
import { useAuth } from '../context/AuthContext';
import { FAQAccordion } from '../components/FAQAccordion';
import { MonthYearSelect } from '../components/MonthYearSelect';
import {
  InquiryDeliveryFallback,
  inquirySummary,
  whatsappLink,
} from '../components/InquiryDeliveryFallback';
import { sendInquiryNotification } from '../utils/bookingNotifications';
import { destinationCountriesWithTours } from '../seo/routeMeta';
import { CONTACT_EMAIL, CONTACT_PHONE } from '../seo/siteConfig';
import type { Tour } from '../data/toursData';
import {
  TAILOR_MADE_BUDGETS,
  TAILOR_MADE_DURATIONS,
  TAILOR_MADE_FAQS,
  TAILOR_MADE_HEADLINE,
  TAILOR_MADE_HOTEL_LEVELS,
  TAILOR_MADE_INCLUDED,
  TAILOR_MADE_INTERESTS,
  TAILOR_MADE_INTRO,
  TAILOR_MADE_OCCASIONS,
  TAILOR_MADE_PACES,
  TAILOR_MADE_STEPS,
} from '../data/tailorMade';

interface TailorMadePageProps {
  onNavigate: (path: string) => void;
}

const STEP_LABELS = ['Where & when', 'Who & how', 'Budget & contact'];

const chip = (active: boolean) =>
  `inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
    active
      ? 'border-primary bg-primary text-primary-foreground'
      : 'border-border bg-card text-foreground hover:border-primary/60'
  }`;

const optionCard = (active: boolean) =>
  `rounded-lg border p-3 text-left transition-colors cursor-pointer ${
    active ? 'border-primary bg-primary/10 ring-1 ring-primary' : 'border-border bg-card hover:border-primary/60'
  }`;

const labelClass = 'block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2';
const inputClass =
  'w-full rounded-md border border-border bg-background px-3 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40';

function toggle(list: string[], value: string): string[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

/** One multi-day tour per country, featured first, for the "start from a route" cards. */
function sampleRoutes(tours: Tour[], limit = 6): Tour[] {
  const multiDay = tours
    .filter((t) => t.is_published !== false && t.tour_type !== 'day')
    .sort((a, b) => Number(b.is_featured) - Number(a.is_featured));
  const seen = new Set<string>();
  const picked: Tour[] = [];
  for (const tour of multiDay) {
    const country = tour.countries?.[0] || tour.title;
    if (seen.has(country)) continue;
    seen.add(country);
    picked.push(tour);
    if (picked.length === limit) break;
  }
  return picked;
}

export function TailorMadePage({ onNavigate }: TailorMadePageProps) {
  const { tours } = useTours();
  const { user, addMessage } = useAuth();
  const planRef = useRef<HTMLDivElement>(null);

  const countries = useMemo(() => destinationCountriesWithTours(tours), [tours]);
  const routes = useMemo(() => sampleRoutes(tours), [tours]);

  // Builder state
  const [step, setStep] = useState(0);
  const [baseTour, setBaseTour] = useState<Tour | null>(null);
  const [destinations, setDestinations] = useState<string[]>([]);
  const [travelMonth, setTravelMonth] = useState('');
  const [flexibleDates, setFlexibleDates] = useState(true);
  const [duration, setDuration] = useState('');
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const [occasion, setOccasion] = useState('');
  const [hotelLevel, setHotelLevel] = useState('Boutique');
  const [pace, setPace] = useState('Balanced');
  const [interests, setInterests] = useState<string[]>([]);
  const [budget, setBudget] = useState('');
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState('');
  const [contactBy, setContactBy] = useState('Email');
  const [notes, setNotes] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [stepError, setStepError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<'sent' | 'failed' | null>(null);

  const scrollToPlan = () => planRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const startFromTour = (tour: Tour, scroll = true) => {
    setBaseTour(tour);
    const country = countries.find((c) => tour.countries?.some((n) => n.toLowerCase() === c.name.toLowerCase()));
    if (country) setDestinations((prev) => (prev.includes(country.name) ? prev : [...prev, country.name]));
    if (tour.days) {
      setDuration(tour.days <= 5 ? '3–5 days' : tour.days <= 8 ? '6–8 days' : tour.days <= 12 ? '9–12 days' : '13+ days');
    }
    setStep(0);
    setResult(null);
    if (scroll) setTimeout(scrollToPlan, 50);
  };

  // "Make this tour private" links arrive as /tailor-made?tour=<slug>.
  useEffect(() => {
    const slug = new URLSearchParams(window.location.search).get('tour');
    if (!slug || baseTour) return;
    const tour = tours.find((t) => t.slug === slug);
    if (tour) startFromTour(tour);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tours, countries]);

  const travellersLabel = `${adults} adult${adults === 1 ? '' : 's'}${
    children ? `, ${children} child${children === 1 ? '' : 'ren'}` : ''
  }`;
  const datesLabel = [travelMonth || 'Dates open', flexibleDates ? '(flexible)' : '(fixed)'].join(' ');

  const summaryFields = {
    'Based on tour': baseTour ? `${baseTour.title} (${baseTour.days} days)` : undefined,
    Destinations: destinations.join(', ') || 'Not sure yet',
    When: datesLabel,
    Length: duration || 'Not sure yet',
    Travellers: travellersLabel,
    Occasion: occasion || undefined,
    Hotels: hotelLevel,
    Pace: pace,
    Interests: interests.join(', ') || undefined,
    'Budget (excl. flights)': budget || 'Not sure yet',
    'Preferred contact': contactBy,
    Notes: notes || undefined,
  };

  const validateStep = (index: number): string | null => {
    if (index === 0 && destinations.length === 0 && !baseTour) return 'Choose at least one destination, or "Not sure yet".';
    if (index === 1 && adults < 1) return 'At least one adult is travelling.';
    if (index === 2) {
      if (!name.trim()) return 'Please add your name.';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return 'Please add a valid email address.';
      if ((contactBy === 'WhatsApp' || contactBy === 'Phone call') && !phone.trim()) {
        return `Please add a phone number so we can reach you by ${contactBy === 'WhatsApp' ? 'WhatsApp' : 'phone'}.`;
      }
    }
    return null;
  };

  const goNext = () => {
    const error = validateStep(step);
    setStepError(error);
    if (!error) setStep((s) => Math.min(s + 1, STEP_LABELS.length - 1));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (step < STEP_LABELS.length - 1) {
      goNext();
      return;
    }
    const error = validateStep(2);
    setStepError(error);
    if (error || sending) return;

    setSending(true);
    const message = inquirySummary(summaryFields);
    const destinationLabel = baseTour ? `Private: ${baseTour.title}` : destinations.join(', ') || 'Tailor-made (open)';
    addMessage({
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      destination: destinationLabel,
      travelDate: datesLabel,
      guests: travellersLabel,
      message,
    });
    const response = await sendInquiryNotification({
      source: baseTour ? 'Private Tour Request' : 'Tailor-Made Trip Builder',
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim() || undefined,
      destination: destinationLabel,
      travelDate: datesLabel,
      guests: travellersLabel,
      message,
      company_website: honeypot,
    });
    setSending(false);
    setResult(response.ok ? 'sent' : 'failed');
  };

  const resetBuilder = () => {
    setResult(null);
    setStep(0);
    setNotes('');
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Hero */}
      <section className="relative min-h-[460px] overflow-hidden bg-ink image-fade">
        <img
          src="/countries/turkiye-europe.webp"
          alt="Private guided journey through Istanbul"
          className="absolute inset-0 size-full object-cover object-center"
          fetchPriority="high"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-ink/90 via-ink/60 to-ink/30" />
        <div className="container-page relative z-10 flex min-h-[460px] flex-col justify-end py-12">
          <p className="eyebrow text-sand">Tailor-made &amp; private travel</p>
          <h1 className="mt-2 max-w-3xl text-4xl font-display font-bold text-background sm:text-5xl">
            {TAILOR_MADE_HEADLINE}
          </h1>
          <p className="mt-4 max-w-2xl text-base sm:text-lg text-background/90">{TAILOR_MADE_INTRO}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={scrollToPlan}
              className="inline-flex items-center gap-2 rounded-md bg-primary px-6 py-3 text-sm font-bold text-primary-foreground hover:bg-primary/90 cursor-pointer"
            >
              Start planning <ArrowRight className="size-4" />
            </button>
            <a
              href={whatsappLink("Hi Atlas Global Tours, I'd like to plan a private trip.")}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-md bg-[#25D366] px-6 py-3 text-sm font-bold text-white hover:opacity-90"
            >
              <MessageCircle className="size-4" /> Chat on WhatsApp
            </a>
          </div>
          <p className="mt-4 flex items-center gap-2 text-xs text-background/80">
            <Clock className="size-3.5" /> A specialist replies personally within 12 hours · Free, no-obligation proposal
          </p>
        </div>
      </section>

      {/* How it works */}
      <section className="container-page py-14 lg:py-20" aria-labelledby="how-it-works">
        <p className="eyebrow text-primary">How it works</p>
        <h2 id="how-it-works" className="mt-2 text-3xl font-display font-bold text-foreground md:text-4xl">
          From first idea to your own private journey
        </h2>
        <ol className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {TAILOR_MADE_STEPS.map((item, i) => (
            <li key={item.title} className="rounded-xl border border-border bg-card p-5">
              <span className="flex size-9 items-center justify-center rounded-full bg-primary/15 font-display text-lg font-bold text-primary">
                {i + 1}
              </span>
              <h3 className="mt-3 font-display text-lg font-bold text-foreground">{item.title}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">{item.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* What's included */}
      <section className="bg-muted/40 py-14 lg:py-20" aria-labelledby="private-included">
        <div className="container-page grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
          <div>
            <p className="eyebrow text-primary">Why travel privately</p>
            <h2 id="private-included" className="mt-2 text-3xl font-display font-bold text-foreground md:text-4xl">
              Everything arranged, nothing standard
            </h2>
            <p className="mt-4 text-sm sm:text-base text-muted-foreground leading-relaxed">
              Our private trips are planned by the same regional teams and licensed local guides who run our small-group
              departures, so you get their local knowledge with the freedom of travelling on your own terms.
            </p>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2">
            {TAILOR_MADE_INCLUDED.map((item) => (
              <li key={item} className="flex items-start gap-2.5 rounded-lg border border-border bg-card p-4 text-sm text-foreground">
                <CheckCircle2 className="size-4 shrink-0 mt-0.5 text-primary" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Start from a route */}
      {routes.length > 0 && (
        <section className="container-page py-14 lg:py-20" aria-labelledby="private-routes">
          <p className="eyebrow text-primary">Start from one of our routes</p>
          <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
            <h2 id="private-routes" className="text-3xl font-display font-bold text-foreground md:text-4xl">
              Make any tour private
            </h2>
            <a
              href="/tours"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/tours');
              }}
              className="text-sm font-semibold text-primary hover:underline"
            >
              See all multi-day tours
            </a>
          </div>
          <p className="mt-3 max-w-2xl text-sm text-muted-foreground">
            Take a proven itinerary on your own dates, as it is or adjusted: add days, change hotels, swap stops.
          </p>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {routes.map((tour) => (
              <article key={tour.id} className="overflow-hidden rounded-xl border border-border bg-card flex flex-col">
                <a
                  href={`/tours/${tour.slug}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(`/tours/${tour.slug}`);
                  }}
                  className="block aspect-[16/10] overflow-hidden bg-muted"
                >
                  <img src={tour.hero_image} alt={tour.title} loading="lazy" className="size-full object-cover" />
                </a>
                <div className="flex flex-1 flex-col p-5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    {tour.days} days · {(tour.countries || []).join(', ')}
                  </p>
                  <h3 className="mt-1 font-display text-lg font-bold text-foreground">
                    <a
                      href={`/tours/${tour.slug}`}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate(`/tours/${tour.slug}`);
                      }}
                      className="hover:text-primary"
                    >
                      {tour.title}
                    </a>
                  </h3>
                  <button
                    type="button"
                    onClick={() => startFromTour(tour)}
                    className="mt-auto pt-4 inline-flex items-center gap-1.5 self-start text-sm font-bold text-primary hover:underline cursor-pointer"
                  >
                    <Sparkles className="size-4" /> Make it private
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Trip builder */}
      <section id="plan" ref={planRef} className="scroll-mt-24 bg-muted/40 py-14 lg:py-20" aria-labelledby="plan-heading">
        <div className="container-page grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <p className="eyebrow text-primary">Plan your private trip</p>
            <h2 id="plan-heading" className="mt-2 text-3xl font-display font-bold text-foreground md:text-4xl">
              Tell us about your trip
            </h2>
            <p className="mt-4 text-sm text-muted-foreground leading-relaxed">
              Three short steps, about two minutes. The more you share, the closer our first proposal will be. Nothing is
              booked until you confirm.
            </p>
            <div className="mt-6 space-y-3 text-sm">
              <p className="font-semibold text-foreground">Prefer to talk?</p>
              <a
                href={whatsappLink("Hi Atlas Global Tours, I'd like to plan a private trip.")}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 text-foreground hover:text-primary"
              >
                <MessageCircle className="size-4 text-[#25D366]" /> WhatsApp us
              </a>
              <a href={`tel:${CONTACT_PHONE.replace(/[^+\d]/g, '')}`} className="flex items-center gap-2 text-foreground hover:text-primary">
                <Phone className="size-4 text-primary" /> {CONTACT_PHONE}
              </a>
              <a href={`mailto:${CONTACT_EMAIL}`} className="flex items-center gap-2 text-foreground hover:text-primary">
                <Mail className="size-4 text-primary" /> {CONTACT_EMAIL}
              </a>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card p-5 shadow-xs sm:p-7">
            {result === 'sent' ? (
              <div className="py-10 text-center space-y-4">
                <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-success/15 text-success">
                  <Check className="size-6" />
                </div>
                <h3 className="font-display text-2xl font-bold text-foreground">Thank you, {name.split(' ')[0]}</h3>
                <p className="mx-auto max-w-md text-sm text-muted-foreground leading-relaxed">
                  Your trip request has reached our specialists. One of them will reply personally within 12 hours
                  {contactBy === 'Email' ? ` at ${email}` : ` by ${contactBy === 'WhatsApp' ? 'WhatsApp' : 'phone'}`}.
                </p>
                <button
                  type="button"
                  onClick={resetBuilder}
                  className="rounded-md border border-border px-5 py-2.5 text-xs font-semibold text-foreground hover:bg-muted cursor-pointer"
                >
                  Plan another trip
                </button>
              </div>
            ) : result === 'failed' ? (
              <div className="space-y-4">
                <InquiryDeliveryFallback subject={`Private trip request from ${name}`} summary={inquirySummary({ Name: name, Email: email, Phone: phone, ...summaryFields })} />
                <button type="button" onClick={() => setResult(null)} className="text-xs font-semibold text-primary hover:underline cursor-pointer">
                  Back to my request
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate>
                {/* Progress */}
                <ol className="mb-6 grid grid-cols-3 gap-2" aria-label="Steps">
                  {STEP_LABELS.map((label, i) => (
                    <li key={label} aria-current={i === step ? 'step' : undefined}>
                      <div className={`h-1.5 rounded-full ${i <= step ? 'bg-primary' : 'bg-border'}`} />
                      <p className={`mt-2 text-[11px] font-semibold uppercase tracking-wider ${i === step ? 'text-foreground' : 'text-muted-foreground'}`}>
                        {i + 1}. {label}
                      </p>
                    </li>
                  ))}
                </ol>

                {baseTour && (
                  <div className="mb-5 flex items-start justify-between gap-3 rounded-lg border border-primary/40 bg-primary/5 p-3 text-sm">
                    <span>
                      Starting from <strong>{baseTour.title}</strong> ({baseTour.days} days), as a private trip.
                    </span>
                    <button type="button" onClick={() => setBaseTour(null)} className="shrink-0 text-xs font-semibold text-primary hover:underline cursor-pointer">
                      Remove
                    </button>
                  </div>
                )}

                {step === 0 && (
                  <div className="space-y-6">
                    <fieldset>
                      <legend className={labelClass}>Where would you like to go?</legend>
                      <div className="flex flex-wrap gap-2">
                        {countries.map((c) => (
                          <button
                            type="button"
                            key={c.id}
                            aria-pressed={destinations.includes(c.name)}
                            onClick={() => setDestinations((d) => toggle(d.filter((x) => x !== 'Not sure yet'), c.name))}
                            className={chip(destinations.includes(c.name))}
                          >
                            <span aria-hidden="true">{c.flag}</span> {c.name}
                          </button>
                        ))}
                        <button
                          type="button"
                          aria-pressed={destinations.includes('Not sure yet')}
                          onClick={() => setDestinations((d) => (d.includes('Not sure yet') ? [] : ['Not sure yet']))}
                          className={chip(destinations.includes('Not sure yet'))}
                        >
                          Not sure yet, inspire me
                        </button>
                      </div>
                    </fieldset>
                    <div className="grid gap-5 sm:grid-cols-2">
                      <div>
                        <span className={labelClass}>When?</span>
                        <MonthYearSelect value={travelMonth} onChange={setTravelMonth} selectClassName={inputClass} />
                        <label className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                          <input type="checkbox" checked={flexibleDates} onChange={(e) => setFlexibleDates(e.target.checked)} />
                          My dates are flexible
                        </label>
                      </div>
                      <div>
                        <label htmlFor="tm-duration" className={labelClass}>How long?</label>
                        <select id="tm-duration" value={duration} onChange={(e) => setDuration(e.target.value)} className={inputClass}>
                          <option value="">Choose a length</option>
                          {TAILOR_MADE_DURATIONS.map((d) => (
                            <option key={d} value={d}>{d}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                )}

                {step === 1 && (
                  <div className="space-y-6">
                    <div className="grid gap-5 sm:grid-cols-3">
                      <div>
                        <label htmlFor="tm-adults" className={labelClass}>Adults</label>
                        <input id="tm-adults" type="number" min={1} max={60} value={adults} onChange={(e) => setAdults(Math.max(0, Number(e.target.value) || 0))} className={inputClass} />
                      </div>
                      <div>
                        <label htmlFor="tm-children" className={labelClass}>Children</label>
                        <input id="tm-children" type="number" min={0} max={30} value={children} onChange={(e) => setChildren(Math.max(0, Number(e.target.value) || 0))} className={inputClass} />
                      </div>
                      <div>
                        <label htmlFor="tm-occasion" className={labelClass}>Occasion</label>
                        <select id="tm-occasion" value={occasion} onChange={(e) => setOccasion(e.target.value)} className={inputClass}>
                          <option value="">Choose one</option>
                          {TAILOR_MADE_OCCASIONS.map((o) => (
                            <option key={o} value={o}>{o}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <fieldset>
                      <legend className={labelClass}>Hotel style</legend>
                      <div className="grid gap-2 sm:grid-cols-3">
                        {TAILOR_MADE_HOTEL_LEVELS.map((h) => (
                          <button type="button" key={h.value} aria-pressed={hotelLevel === h.value} onClick={() => setHotelLevel(h.value)} className={optionCard(hotelLevel === h.value)}>
                            <span className="block text-sm font-bold text-foreground">{h.value}</span>
                            <span className="block text-xs text-muted-foreground">{h.hint}</span>
                          </button>
                        ))}
                      </div>
                    </fieldset>
                    <fieldset>
                      <legend className={labelClass}>Pace</legend>
                      <div className="grid gap-2 sm:grid-cols-3">
                        {TAILOR_MADE_PACES.map((p) => (
                          <button type="button" key={p.value} aria-pressed={pace === p.value} onClick={() => setPace(p.value)} className={optionCard(pace === p.value)}>
                            <span className="block text-sm font-bold text-foreground">{p.value}</span>
                            <span className="block text-xs text-muted-foreground">{p.hint}</span>
                          </button>
                        ))}
                      </div>
                    </fieldset>
                    <fieldset>
                      <legend className={labelClass}>What do you love? (optional)</legend>
                      <div className="flex flex-wrap gap-2">
                        {TAILOR_MADE_INTERESTS.map((i) => (
                          <button type="button" key={i} aria-pressed={interests.includes(i)} onClick={() => setInterests((list) => toggle(list, i))} className={chip(interests.includes(i))}>
                            {i}
                          </button>
                        ))}
                      </div>
                    </fieldset>
                  </div>
                )}

                {step === 2 && (
                  <div className="space-y-5">
                    <div>
                      <label htmlFor="tm-budget" className={labelClass}>Budget per person, excluding international flights</label>
                      <select id="tm-budget" value={budget} onChange={(e) => setBudget(e.target.value)} className={inputClass}>
                        <option value="">Choose a range</option>
                        {TAILOR_MADE_BUDGETS.map((b) => (
                          <option key={b} value={b}>{b}</option>
                        ))}
                      </select>
                    </div>
                    <div className="grid gap-5 sm:grid-cols-2">
                      <div>
                        <label htmlFor="tm-name" className={labelClass}>Your name</label>
                        <input id="tm-name" required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
                      </div>
                      <div>
                        <label htmlFor="tm-email" className={labelClass}>Email</label>
                        <input id="tm-email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
                      </div>
                      <div>
                        <label htmlFor="tm-phone" className={labelClass}>Phone / WhatsApp</label>
                        <input id="tm-phone" type="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} placeholder="+1 555 123 4567" />
                      </div>
                      <div>
                        <label htmlFor="tm-contact" className={labelClass}>Best way to reach you</label>
                        <select id="tm-contact" value={contactBy} onChange={(e) => setContactBy(e.target.value)} className={inputClass}>
                          <option>Email</option>
                          <option>WhatsApp</option>
                          <option>Phone call</option>
                        </select>
                      </div>
                    </div>
                    <div>
                      <label htmlFor="tm-notes" className={labelClass}>Anything else? (optional)</label>
                      <textarea
                        id="tm-notes"
                        rows={4}
                        maxLength={1500}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        className={inputClass}
                        placeholder="Must-see places, mobility needs, dietary requirements, a birthday to celebrate…"
                      />
                    </div>
                    {/* Honeypot: hidden from people, filled in by bots. */}
                    <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
                      <label htmlFor="tm-company-website">Company website</label>
                      <input id="tm-company-website" tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />
                    </div>
                    <p className="text-xs text-muted-foreground">
                      We use your details only to plan your trip. See our{' '}
                      <a
                        href="/privacy"
                        onClick={(e) => {
                          e.preventDefault();
                          onNavigate('/privacy');
                        }}
                        className="text-primary hover:underline"
                      >
                        privacy policy
                      </a>
                      .
                    </p>
                  </div>
                )}

                {stepError && (
                  <p role="alert" className="mt-4 text-sm font-semibold text-destructive">
                    {stepError}
                  </p>
                )}

                <div className="mt-7 flex items-center justify-between gap-3">
                  {step > 0 ? (
                    <button
                      type="button"
                      onClick={() => {
                        setStepError(null);
                        setStep((s) => s - 1);
                      }}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
                    >
                      <ArrowLeft className="size-4" /> Back
                    </button>
                  ) : (
                    <span />
                  )}
                  {step < STEP_LABELS.length - 1 ? (
                    // Separate keys stop React reusing this element as the submit
                    // button mid-click, which would submit the form from step 2.
                    <button
                      key="next"
                      type="button"
                      onClick={goNext}
                      className="inline-flex items-center gap-2 rounded-md bg-primary px-6 py-2.5 text-sm font-bold text-primary-foreground hover:bg-primary/90 cursor-pointer"
                    >
                      Next <ArrowRight className="size-4" />
                    </button>
                  ) : (
                    <button
                      key="submit"
                      type="submit"
                      disabled={sending}
                      className="inline-flex items-center gap-2 rounded-md bg-primary px-6 py-2.5 text-sm font-bold text-primary-foreground hover:bg-primary/90 cursor-pointer disabled:opacity-60 disabled:cursor-wait"
                    >
                      <Send className="size-4" /> {sending ? 'Sending…' : 'Send my trip request'}
                    </button>
                  )}
                </div>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="container-page py-14 lg:py-20">
        <FAQAccordion
          items={TAILOR_MADE_FAQS}
          title="Private and tailor-made tours: your questions"
          subtitle="How private trips work, what they cost and how to book one."
          badge="Tailor-made FAQ"
          showContactCTA={false}
        />
      </section>
    </div>
  );
}
