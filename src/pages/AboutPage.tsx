import React from 'react';
import {
  Users,
  BedDouble,
  CalendarCheck2,
  Target,
  Eye,
  Sparkles,
  CheckCircle2,
  Star,
  Quote,
  Globe,
  Mountain,
  Smile,
  Map
} from 'lucide-react';
import { useTours } from '../context/ToursContext';
import { TikTokIcon, LinkedInIcon } from '../components/Footer';
import {
  ABOUT_CULTURE,
  ABOUT_HERO,
  ABOUT_IMPACT_STATS,
  ABOUT_PILLARS,
  ABOUT_RESPONSIBLE,
  ABOUT_SOCIAL,
  ABOUT_STORY,
  ABOUT_TESTIMONIALS,
  type RichText,
} from '../data/aboutContent';

interface AboutPageProps {
  onNavigate: (path: string) => void;
}

const STAT_ICONS = [Map, Globe, Mountain, Smile];
const PILLAR_ICONS = { accommodations: BedDouble, departures: CalendarCheck2, 'small-groups': Users };

/** Render shared copy; `strong` runs keep the page's emphasis styling. */
const Rich: React.FC<{ text: RichText; strongClass: string }> = ({ text, strongClass }) => (
  <>
    {text.map((part, i) =>
      typeof part === 'string' ? part : <strong key={i} className={strongClass}>{part.strong}</strong>
    )}
  </>
);

export const AboutPage: React.FC<AboutPageProps> = ({ onNavigate }) => {
  const { siteContent } = useTours();

  return (
    <div className="min-h-screen bg-background">
      {/* Hero Header */}
      <section className="relative h-[48vh] min-h-[340px] overflow-hidden bg-ink image-fade">
        <img
          src="/images/about-hero.jpg"
          alt="Local artisan crafting pottery in Cappadocia"
          width={2400}
          height={1600}
          className="size-full object-cover object-[50%_22%]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/50 to-ink/30" />
        <div className="container-page absolute inset-0 z-10 flex flex-col justify-end pb-12">
          <p className="eyebrow text-sand">{ABOUT_HERO.eyebrow}</p>
          <h1 className="mt-2 text-4xl font-display font-bold text-background sm:text-5xl lg:text-6xl">
            {ABOUT_HERO.heading}
          </h1>
          <p className="mt-3 max-w-2xl text-base sm:text-lg text-background/90 font-medium">
            {ABOUT_HERO.tagline}
          </p>
        </div>
      </section>

      {/* Main Story & Philosophy Section */}
      <section className="container-page py-16 lg:py-24">
        <div className="grid items-start gap-12 lg:grid-cols-[1.15fr_0.85fr] lg:gap-16">
          <div className="min-w-0">
            <p className="eyebrow text-primary">{ABOUT_STORY.eyebrow}</p>
            <h2 className="mt-3 text-3xl font-display font-bold leading-tight md:text-4xl lg:text-5xl text-foreground">
              {ABOUT_STORY.heading}
            </h2>

            <div className="mt-6 space-y-4 text-sm sm:text-base text-muted-foreground leading-relaxed">
              {ABOUT_STORY.paragraphs.map((paragraph, i) => (
                <p key={i}>
                  <Rich text={paragraph} strongClass="text-foreground font-semibold" />
                </p>
              ))}
              <p className="text-foreground font-medium">{ABOUT_STORY.turn}</p>
              <p>{ABOUT_STORY.community}</p>
              <p className="pt-2 font-display text-lg sm:text-xl font-bold text-foreground">
                {ABOUT_STORY.closing}
              </p>
            </div>

            <div className="mt-8 flex flex-wrap gap-3.5">
              <button
                type="button"
                onClick={() => onNavigate('/tours')}
                className="rounded-md bg-primary px-6 py-2.5 text-xs font-semibold text-primary-foreground shadow hover:bg-primary/90 transition-colors cursor-pointer"
              >
                Explore All Journeys
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/contact')}
                className="rounded-md border border-input bg-card px-6 py-2.5 text-xs font-semibold text-foreground hover:bg-muted transition-colors cursor-pointer"
              >
                Contact Our Team
              </button>
            </div>
          </div>

          {/* 3 Signature Pillars + Social Card */}
          <div className="space-y-5">
            {ABOUT_PILLARS.map((pillar) => {
              const Icon = PILLAR_ICONS[pillar.id];
              return (
                <div key={pillar.id} className="rounded-xl border border-border bg-card p-6 shadow-sm">
                  <div className="flex items-center gap-3 text-primary mb-2">
                    <Icon className="size-5 shrink-0" />
                    <h3 className="font-display text-lg font-bold text-foreground">{pillar.title}</h3>
                  </div>
                  <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">{pillar.text}</p>
                </div>
              );
            })}

            {/* Connect on TikTok and LinkedIn */}
            <div className="rounded-xl border border-border bg-card p-6 shadow-sm space-y-3">
              <span className="eyebrow text-primary text-[0.6875rem]">{ABOUT_SOCIAL.eyebrow}</span>
              <h3 className="font-display text-base font-bold text-foreground">
                {ABOUT_SOCIAL.heading}
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {ABOUT_SOCIAL.text}
              </p>
              <div className="flex flex-wrap gap-2.5 pt-1">
                <a
                  href={siteContent.tiktokUrl || 'https://www.tiktok.com/@atlasglobaltours'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg border border-border bg-muted/40 hover:bg-black hover:border-[#25F4EE] hover:text-[#25F4EE] px-3.5 py-2 text-xs font-semibold text-foreground transition-all cursor-pointer shadow-xs"
                  title="Follow Atlas Global Tours on TikTok"
                >
                  <TikTokIcon className="size-3.5 text-[#25F4EE]" />
                  <span>Follow on TikTok</span>
                </a>
                <a
                  href={siteContent.linkedinUrl || 'https://www.linkedin.com/company/atlas-global-tours'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg border border-border bg-muted/40 hover:bg-[#0A66C2] hover:border-[#0A66C2] hover:text-white px-3.5 py-2 text-xs font-semibold text-foreground transition-all cursor-pointer shadow-xs"
                  title="Connect with Atlas Global Tours on LinkedIn"
                >
                  <LinkedInIcon className="size-3.5" />
                  <span>Connect on LinkedIn</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Our Culture — Gathering Moments */}
      <section className="border-y border-border bg-paper py-16 lg:py-24">
        <div className="container-page">
          <div className="max-w-3xl">
            <p className="eyebrow text-primary">{ABOUT_CULTURE.eyebrow}</p>
            <h2 className="mt-2 text-3xl sm:text-4xl lg:text-5xl font-display font-bold text-foreground">
              {ABOUT_CULTURE.heading}
            </h2>
            <blockquote className="mt-6 border-l-2 border-primary pl-5 text-sm sm:text-base text-muted-foreground leading-relaxed italic">
              &ldquo;<Rich text={ABOUT_CULTURE.quote} strongClass="not-italic text-foreground" />&rdquo;
            </blockquote>
          </div>

          {/* Mission, Vision, Values Grid */}
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {/* Mission */}
            <div className="rounded-xl border border-border bg-card p-7 shadow-xs flex flex-col">
              <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary mb-4">
                <Target className="size-5" />
              </div>
              <h3 className="font-display text-xl font-bold text-foreground">Mission</h3>
              <p className="mt-3 text-sm text-muted-foreground leading-relaxed">
                {ABOUT_CULTURE.mission}
              </p>
            </div>

            {/* Vision */}
            <div className="rounded-xl border border-border bg-card p-7 shadow-xs flex flex-col">
              <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary mb-4">
                <Eye className="size-5" />
              </div>
              <h3 className="font-display text-xl font-bold text-foreground">Vision</h3>
              <p className="mt-3 text-sm text-muted-foreground leading-relaxed">
                {ABOUT_CULTURE.vision}
              </p>
            </div>

            {/* Core Values */}
            <div className="rounded-xl border border-border bg-card p-7 shadow-xs flex flex-col">
              <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary mb-4">
                <Sparkles className="size-5" />
              </div>
              <h3 className="font-display text-xl font-bold text-foreground">Values</h3>
              <ul className="mt-3 grid grid-cols-1 gap-2">
                {ABOUT_CULTURE.values.map((val) => (
                  <li key={val} className="flex items-center gap-2 text-sm text-muted-foreground">
                    <CheckCircle2 className="size-4 text-primary shrink-0" />
                    <span>{val}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Global Impact Counters */}
      <section className="bg-ink text-background py-14 lg:py-16">
        <div className="container-page">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-8">
            {ABOUT_IMPACT_STATS.map(({ value, label }, i) => {
              const Icon = STAT_ICONS[i];
              return (
              <div
                key={label}
                className="flex flex-col items-center text-center p-4 rounded-xl border border-background/10 bg-background/5"
              >
                <Icon className="size-5 text-sand mb-2.5" />
                <span className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold text-background tracking-tight">
                  {value}
                </span>
                <span className="mt-1.5 text-[0.7rem] uppercase tracking-[0.2em] font-semibold text-sand">
                  {label}
                </span>
              </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Client Testimonials & Ethical Travel */}
      <section className="container-page py-16 lg:py-24 space-y-16">
        {/* Client Testimonials */}
        <div>
          <div className="max-w-2xl">
            <p className="eyebrow text-primary">{ABOUT_TESTIMONIALS.eyebrow}</p>
            <h2 className="mt-2 text-3xl sm:text-4xl font-display font-bold text-foreground">
              {ABOUT_TESTIMONIALS.heading}
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {ABOUT_TESTIMONIALS.intro}
            </p>
          </div>

          {ABOUT_TESTIMONIALS.items.map((t) => (
          <div key={t.name} className="mt-8 rounded-2xl border border-border bg-card p-7 sm:p-9 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-border/70">
              <div className="flex items-center gap-3">
                <div className="flex size-11 items-center justify-center rounded-full bg-primary/15 text-primary font-display font-bold text-lg">
                  {t.name.charAt(0)}
                </div>
                <div>
                  <h3 className="font-display text-base font-bold text-foreground">{t.name}</h3>
                  <p className="text-xs text-muted-foreground">Verified Traveler · {t.trip}</p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="flex items-center gap-0.5 text-amber-500">
                  {Array.from({ length: t.rating }, (_, n) => (
                    <Star key={n} className="size-4 fill-amber-400 text-amber-400" />
                  ))}
                </div>
                <span className="text-xs font-bold text-foreground ml-1">{t.rating.toFixed(1)}</span>
              </div>
            </div>

            <div className="mt-5 flex gap-3">
              <Quote className="size-6 text-primary/40 shrink-0 mt-0.5" />
              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">{t.text}</p>
            </div>
          </div>
          ))}
        </div>

        {/* Ethical Travel, Sustainability & Atlas Cares Banner */}
        <div className="rounded-2xl border border-border bg-gradient-to-br from-card via-card to-primary/5 p-8 sm:p-12 shadow-sm">
          <div className="max-w-3xl">
            <span className="eyebrow text-primary">{ABOUT_RESPONSIBLE.eyebrow}</span>
            <h3 className="mt-2 text-2xl sm:text-3xl font-display font-bold text-foreground">
              {ABOUT_RESPONSIBLE.heading}
            </h3>
            <p className="mt-3 text-sm text-muted-foreground leading-relaxed">
              <Rich text={ABOUT_RESPONSIBLE.text} strongClass="" />
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('/sustainable-tourism')}
                className="rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary/90 transition-colors cursor-pointer shadow-xs"
              >
                Sustainable Tourism
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/responsible-travel')}
                className="rounded-lg border border-border bg-card px-4 py-2 text-xs font-semibold text-foreground hover:bg-muted transition-colors cursor-pointer shadow-xs"
              >
                Fair Travels Protocol
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/atlas-cares')}
                className="rounded-lg border border-primary/30 bg-primary/10 px-4 py-2 text-xs font-semibold text-primary hover:bg-primary/20 transition-colors cursor-pointer shadow-xs"
              >
                Atlas Cares Initiative
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/modern-slavery-act')}
                className="rounded-lg border border-border bg-card px-4 py-2 text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
              >
                Modern Slavery Act Statement
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
