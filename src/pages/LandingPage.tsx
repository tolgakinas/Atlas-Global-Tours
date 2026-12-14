import React from 'react';
import { ArrowRight, BookOpen, MapPin } from 'lucide-react';
import { useTours } from '../context/ToursContext';
import { TourCard } from '../components/TourCard';
import { FAQAccordion } from '../components/FAQAccordion';
import { landingTours, type LandingPage as LandingPageData } from '../data/landingPages';

interface LandingPageProps {
  page: LandingPageData;
  onNavigate: (path: string) => void;
  onSelectTour: (slug: string) => void;
}

/** Topic landing page: /gobekli-tepe-tours, /turkey-train-tours, /seven-churches-tours. */
export const LandingPage: React.FC<LandingPageProps> = ({ page, onNavigate, onSelectTour }) => {
  const { tours } = useTours();
  const listed = landingTours(page, tours);
  const heroImage = listed[0]?.hero_image;

  const go = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(href);
  };

  return (
    <div className="min-h-screen bg-background">
      <section className="relative overflow-hidden bg-ink text-white border-b border-white/10">
        {heroImage && (
          <img
            src={heroImage}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 h-full w-full object-cover opacity-35"
            fetchPriority="high"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/85 to-ink/40" aria-hidden="true" />
        <div className="relative container-page py-16 lg:py-24">
          <nav aria-label="Breadcrumb" className="text-xs text-white/70">
            <a href="/" onClick={(e) => go(e, '/')} className="hover:text-white">Home</a>
            <span className="mx-2" aria-hidden="true">/</span>
            <a href="/tours" onClick={(e) => go(e, '/tours')} className="hover:text-white">Tours</a>
            <span className="mx-2" aria-hidden="true">/</span>
            <span aria-current="page" className="text-white">{page.heading}</span>
          </nav>
          <div className="mt-6 max-w-3xl">
            <span className="eyebrow text-sand">{page.eyebrow}</span>
            <h1 className="mt-2.5 text-4xl font-display font-bold sm:text-5xl leading-tight">{page.heading}</h1>
            <p className="mt-4 text-white/85 text-base sm:text-lg leading-relaxed">{page.intro[0]}</p>
            {listed.length > 0 && (
              <a
                href="#landing-tours"
                className="mt-7 inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground shadow-sm hover:bg-primary/90"
              >
                See {listed.length === 1 ? 'the tour' : `${listed.length} tours`}
                <ArrowRight className="size-4" aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      </section>

      <div className="container-page py-12 lg:py-16">
        {page.intro.slice(1).map((para) => (
          <p key={para.slice(0, 40)} className="max-w-3xl text-base sm:text-lg leading-relaxed text-foreground/85">
            {para}
          </p>
        ))}

        <section id="landing-tours" aria-labelledby="landing-tours-heading" className="mt-12 scroll-mt-24">
          <h2 id="landing-tours-heading" className="text-3xl font-display font-bold text-foreground">
            {page.toursHeading}
          </h2>
          {listed.length > 0 ? (
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {listed.map((tour) => (
                <TourCard key={tour.id} tour={tour} onSelect={onSelectTour} />
              ))}
            </div>
          ) : (
            <p className="mt-4 text-muted-foreground">
              No departures are listed right now.{' '}
              <a href="/contact" onClick={(e) => go(e, '/contact')} className="text-primary underline">
                Contact us
              </a>{' '}
              for upcoming dates.
            </p>
          )}
        </section>

        {page.sections.map((section) => (
          <section key={section.heading} className="mt-16 border-t border-border pt-12">
            <h2 className="text-3xl font-display font-bold text-foreground">{section.heading}</h2>
            {section.paragraphs && (
              <div className="mt-5 max-w-3xl space-y-4 text-sm sm:text-base leading-relaxed text-foreground/85">
                {section.paragraphs.map((para) => (
                  <p key={para.slice(0, 40)}>{para}</p>
                ))}
              </div>
            )}
            {section.items && (
              <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {section.items.map((item) => (
                  <li key={item.name} className="rounded-xl border border-border bg-card p-5">
                    <p className="flex items-center gap-2 font-semibold text-foreground">
                      <MapPin className="size-4 shrink-0 text-primary" aria-hidden="true" />
                      {item.name}
                    </p>
                    <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">{item.text}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}

        <FAQAccordion
          items={page.faqs.map((f) => ({ ...f, category: 'General' as const }))}
          title="Frequently asked questions"
          subtitle="Common questions from travelers planning this trip."
          badge="Plan your trip"
          showContactCTA={false}
        />

        {page.related.length > 0 && (
          <section aria-labelledby="landing-related-heading" className="mt-16 border-t border-border pt-12">
            <h2 id="landing-related-heading" className="flex items-center gap-2 text-2xl font-display font-bold text-foreground">
              <BookOpen className="size-5 text-primary" aria-hidden="true" />
              Plan your trip
            </h2>
            <ul className="mt-5 grid gap-3 sm:grid-cols-2">
              {page.related.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    onClick={(e) => go(e, link.href)}
                    className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3 text-sm font-medium text-foreground hover:border-primary hover:text-primary"
                  >
                    {link.label}
                    <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
};
