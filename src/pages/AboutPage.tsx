import React from 'react';
import {
  Users,
  BedDouble,
  CalendarCheck2,
  Compass,
  CookingPot,
  Earth,
  Fingerprint,
  Footprints,
  HeartHandshake,
  Sprout,
  Sunrise
} from 'lucide-react';
import { ExternalReviews } from '../components/ExternalReviews';
import { EXTERNAL_REVIEWS } from '../data/externalReviews';
import { SocialLinksCard } from '../components/SocialLinksCard';
import {
  ABOUT_CULTURE,
  ABOUT_HERO,
  ABOUT_PILLARS,
  ABOUT_RESPONSIBLE,
  ABOUT_STORY,
  ABOUT_TESTIMONIALS,
  type RichText,
} from '../data/aboutContent';

interface AboutPageProps {
  onNavigate: (path: string) => void;
}

const PILLAR_ICONS = { accommodations: BedDouble, departures: CalendarCheck2, 'small-groups': Users };
const VALUE_ICONS = {
  authenticity: Fingerprint,
  immersive: CookingPot,
  responsible: Sprout,
  respect: HeartHandshake,
  growth: Sunrise,
  quality: Compass,
};

/** Render shared copy; `strong` runs keep the page's emphasis styling. */
const Rich: React.FC<{ text: RichText; strongClass: string }> = ({ text, strongClass }) => (
  <>
    {text.map((part, i) =>
      typeof part === 'string' ? part : <strong key={i} className={strongClass}>{part.strong}</strong>
    )}
  </>
);

export const AboutPage: React.FC<AboutPageProps> = ({ onNavigate }) => {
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

            <SocialLinksCard />
          </div>
        </div>
      </section>

      {/* Our Culture — Gathering Moments */}
      <section className="border-t border-border bg-paper pt-16 pb-8 lg:pt-24 lg:pb-16">
        <div className="container-page">
          <div className="grid gap-8 lg:grid-cols-2">
            <div>
              <p className="eyebrow text-primary">{ABOUT_CULTURE.eyebrow}</p>
              <h2 className="mt-3 text-4xl font-display font-bold leading-[1.05] text-foreground sm:text-5xl lg:text-6xl">
                {ABOUT_CULTURE.heading}
              </h2>
            </div>
            <div className="lg:pt-7">
              <p className="font-display text-xl leading-snug text-foreground text-pretty sm:text-2xl lg:text-[1.75rem]">
                {ABOUT_CULTURE.statement}
              </p>
              <p className="mt-5 max-w-prose text-base leading-relaxed text-muted-foreground">
                {ABOUT_CULTURE.text}
              </p>
            </div>
          </div>

          {/* Photos */}
          <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:mt-16">
            {ABOUT_CULTURE.photos.map((photo) => (
              <figure key={photo.src}>
                <img
                  src={photo.src}
                  alt={photo.alt}
                  width={1600}
                  height={1067}
                  loading="lazy"
                  className="aspect-[3/2] w-full object-cover"
                />
                <figcaption className="mt-3 text-sm text-muted-foreground">{photo.caption}</figcaption>
              </figure>
            ))}
          </div>

          {/* Values */}
          <div className="mt-14 lg:mt-20">
            <h3 className="font-display text-2xl font-bold text-foreground sm:text-3xl">{ABOUT_CULTURE.valuesHeading}</h3>
            <dl className="mt-8 grid gap-x-12 sm:grid-cols-2 lg:grid-cols-3">
              {ABOUT_CULTURE.values.map((value) => {
                const Icon = VALUE_ICONS[value.id];
                return (
                  <div key={value.id} className="border-t border-foreground/20 pt-6 pb-10">
                    <dt className="font-display text-xl font-bold text-foreground">
                      <Icon className="mb-4 size-8 text-primary" strokeWidth={1.25} aria-hidden="true" />
                      {value.name}
                    </dt>
                    <dd className="mt-2 max-w-sm text-[0.9375rem] leading-relaxed text-muted-foreground">{value.text}</dd>
                  </div>
                );
              })}
            </dl>
          </div>
        </div>
      </section>

      {/* Mission & Vision */}
      <section className="bg-ink py-16 text-background lg:py-24">
        <div className="container-page grid gap-12 md:grid-cols-2 md:gap-0">
          <div className="md:pr-12 lg:pr-20">
            <Footprints className="mb-5 size-9 text-sand" strokeWidth={1.25} aria-hidden="true" />
            <h3 className="text-xl font-bold text-sand">Our mission</h3>
            <p className="mt-4 font-display text-2xl leading-snug text-pretty lg:text-[2rem]">{ABOUT_CULTURE.mission}</p>
          </div>
          <div className="border-t border-background/20 pt-12 md:border-t-0 md:border-l md:pt-0 md:pl-12 lg:pl-20">
            <Earth className="mb-5 size-9 text-sand" strokeWidth={1.25} aria-hidden="true" />
            <h3 className="text-xl font-bold text-sand">Our vision</h3>
            <p className="mt-4 font-display text-2xl leading-snug text-pretty lg:text-[2rem]">{ABOUT_CULTURE.vision}</p>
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

          <div className="mt-8">
            <ExternalReviews reviews={EXTERNAL_REVIEWS} columns={2} />
          </div>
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
