import React from 'react';
import { ArrowRight, BookOpen, Compass, Lightbulb, MapPin, UtensilsCrossed } from 'lucide-react';
import type { DestinationCountry } from '../data/toursData';
import { destinationArticles, destinationFaqs, destinationGuide } from '../data/destinationGuides';
import { useJournalPostSummaries } from '../utils/useJournalPostSummaries';
import { FAQAccordion } from './FAQAccordion';
import { landingPagesForDestination } from '../data/landingPages';

/** In-app navigation for a plain link (same history update the app's navigate() makes). */
function followLink(e: React.MouseEvent<HTMLAnchorElement>, href: string) {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
  e.preventDefault();
  window.history.pushState({}, '', href);
  window.dispatchEvent(new PopStateEvent('popstate'));
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/** Travel guide for a destination page: overview, key facts, places, food, tips and FAQ. */
export const DestinationGuide: React.FC<{ destination: DestinationCountry }> = ({ destination }) => {
  const guide = destinationGuide(destination.id);
  const articles = destinationArticles(destination.id, destination.name, useJournalPostSummaries()).slice(0, 12);
  if (!guide) return null;
  const name = destination.name;
  const themed = landingPagesForDestination(destination.id);

  const facts: Array<[string, string]> = [
    ['Capital', guide.capital],
    ['Currency', guide.currency],
    ['Languages', guide.languages],
    ['Time zone', guide.timeZone],
    ['Best time to visit', guide.bestTime],
  ];

  return (
    <section aria-labelledby="destination-guide-heading" className="mt-20 border-t border-border pt-14">
      <p className="eyebrow text-primary">Travel guide</p>
      <h2 id="destination-guide-heading" className="mt-1 text-3xl font-display font-bold text-foreground">
        Visiting {name}
      </h2>

      <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4 text-sm sm:text-base leading-relaxed text-foreground/85">
          {guide.overview.map((para) => (
            <p key={para.slice(0, 40)}>{para}</p>
          ))}
          <p>
            <strong className="text-foreground">When to go:</strong> {guide.bestTimeDetail}
          </p>
        </div>

        <aside className="rounded-xl border border-border bg-card p-6 shadow-sm self-start">
          <h3 className="font-display text-lg font-bold text-foreground">{name} at a glance</h3>
          <dl className="mt-4 space-y-3 text-sm">
            {facts.map(([label, value]) => (
              <div key={label}>
                <dt className="text-[0.7rem] font-bold uppercase tracking-wider text-muted-foreground">{label}</dt>
                <dd className="text-foreground">{value}</dd>
              </div>
            ))}
          </dl>
        </aside>
      </div>

      {guide.offer && (
        <div className="mt-12">
          <h3 className="font-display text-2xl font-bold text-foreground">{guide.offer.heading}</h3>
          <ul className="mt-4 list-disc space-y-2 pl-5 text-sm sm:text-base leading-relaxed text-foreground/85">
            {guide.offer.points.map((point) => (
              <li key={point.slice(0, 40)}>{point}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-12">
        <h3 className="flex items-center gap-2 font-display text-2xl font-bold text-foreground">
          <MapPin className="size-5 text-primary" aria-hidden="true" />
          Top places to visit in {name}
        </h3>
        <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {guide.highlights.map((h) => (
            <li key={h.name} className="overflow-hidden rounded-xl border border-border bg-card">
              {h.image && (
                <img
                  src={h.image.src}
                  alt={h.image.alt}
                  loading="lazy"
                  width={800}
                  height={450}
                  className="aspect-[16/9] w-full object-cover"
                />
              )}
              <div className="p-5">
                <p className="font-semibold text-foreground">{h.name}</p>
                <p className="mt-1 text-sm text-muted-foreground leading-relaxed">{h.text}</p>
                {h.tours && h.tours.length > 0 && (
                  <p className="mt-3 text-sm leading-relaxed">
                    <span className="text-muted-foreground">Tours here: </span>
                    {h.tours.map((t, i) => (
                      <React.Fragment key={t.slug}>
                        {i > 0 && ', '}
                        <a href={`/tours/${t.slug}`} className="font-medium text-primary hover:underline">
                          {t.label}
                        </a>
                      </React.Fragment>
                    ))}
                  </p>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>

      {themed.length > 0 && (
        <div className="mt-12">
          <h3 className="flex items-center gap-2 font-display text-2xl font-bold text-foreground">
            <Compass className="size-5 text-primary" aria-hidden="true" />
            Themed tours in {name}
          </h3>
          <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {themed.map((page) => (
              <li key={page.slug}>
                <a
                  href={`/${page.slug}`}
                  onClick={(e) => followLink(e, `/${page.slug}`)}
                  className="group flex h-full flex-col rounded-xl border border-border bg-card p-5 hover:border-primary hover:shadow-sm"
                >
                  <span className="flex items-center justify-between gap-2 font-semibold text-foreground group-hover:text-primary">
                    {page.heading}
                    <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
                  </span>
                  <span className="mt-1 text-sm text-muted-foreground leading-relaxed">{page.description}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-12 grid gap-10 md:grid-cols-2">
        <div>
          <h3 className="flex items-center gap-2 font-display text-2xl font-bold text-foreground">
            <UtensilsCrossed className="size-5 text-primary" aria-hidden="true" />
            Food to try
          </h3>
          <ul className="mt-4 flex flex-wrap gap-2">
            {guide.food.map((dish) => (
              <li key={dish} className="rounded-full border border-border bg-card px-3 py-1 text-sm text-foreground/85">
                {dish}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="flex items-center gap-2 font-display text-2xl font-bold text-foreground">
            <Lightbulb className="size-5 text-primary" aria-hidden="true" />
            Good to know
          </h3>
          <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-relaxed text-foreground/85">
            {guide.tips.map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
          </ul>
        </div>
      </div>

      {articles.length > 0 && (
        <div className="mt-12">
          <h3 className="flex items-center gap-2 font-display text-2xl font-bold text-foreground">
            <BookOpen className="size-5 text-primary" aria-hidden="true" />
            {name} travel articles
          </h3>
          <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {articles.map((post) => (
              <li key={post.slug}>
                <a
                  href={`/blog/${post.slug}`}
                  onClick={(e) => followLink(e, `/blog/${post.slug}`)}
                  className="group flex h-full flex-col overflow-hidden rounded-xl border border-border bg-card hover:border-primary hover:shadow-sm"
                >
                  {post.cover_image && (
                    <img src={post.cover_image} alt="" loading="lazy" className="aspect-[16/9] w-full object-cover" />
                  )}
                  <span className="flex flex-1 flex-col p-4">
                    <span className="font-semibold leading-snug text-foreground group-hover:text-primary">{post.title}</span>
                    {post.excerpt && (
                      <span className="mt-1 line-clamp-2 text-sm text-muted-foreground leading-relaxed">{post.excerpt}</span>
                    )}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}

      <FAQAccordion
        items={destinationFaqs(name, guide).map((f) => ({ ...f, category: 'General' as const }))}
        title={`${name} travel FAQ`}
        subtitle={`Common questions about planning a trip to ${name}.`}
        badge="Plan your trip"
        showContactCTA={false}
      />
    </section>
  );
};
