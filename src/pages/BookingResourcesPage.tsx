import React, { useEffect, useState } from 'react';
import { ArrowRight, ChevronRight, ExternalLink } from 'lucide-react';
import {
  BOOKING_FAQS,
  BOOKING_FAQ_HEADING,
  BOOKING_RESOURCES_COPY as COPY,
  RESOURCE_CARDS,
  RESOURCE_SECTIONS,
} from '../data/bookingResources';

type Navigate = (path: string) => void;

/** A link that stays in the app for our own pages and works normally for anchors, email and other sites. */
const SmartLink: React.FC<{ href: string; onNavigate: Navigate; className?: string; children: React.ReactNode }> = ({
  href,
  onNavigate,
  className,
  children,
}) => {
  const external = href.startsWith('http');
  return (
    <a
      href={href}
      className={className}
      {...(external ? { target: '_blank', rel: 'noopener' } : {})}
      onClick={(e) => {
        if (!href.startsWith('/') || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        onNavigate(href);
      }}
    >
      {children}
    </a>
  );
};

const Helpful: React.FC<{ onNavigate: Navigate }> = ({ onNavigate }) => {
  const [answer, setAnswer] = useState<'yes' | 'no' | null>(null);
  const send = (value: 'yes' | 'no') => {
    setAnswer(value);
    // Google Tag Manager reads this event; it carries no personal data.
    const w = window as unknown as { dataLayer?: unknown[] };
    w.dataLayer?.push({ event: 'page_helpful', helpful: value, page_path: '/booking-resources' });
  };
  return (
    <div className="border-t border-border">
      <div className="container-page flex min-h-20 flex-wrap items-center gap-3 py-5 text-sm" aria-live="polite">
        {answer === null ? (
          <>
            <span className="font-semibold text-foreground">Was this page helpful?</span>
            {(['yes', 'no'] as const).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => send(value)}
                className="min-h-10 cursor-pointer rounded-lg border border-border bg-card px-5 font-semibold text-foreground transition-colors hover:border-primary hover:text-primary"
              >
                {value === 'yes' ? 'Yes' : 'No'}
              </button>
            ))}
          </>
        ) : answer === 'yes' ? (
          <span className="text-foreground">Thank you. We are glad it helped.</span>
        ) : (
          <span className="text-foreground">
            Sorry about that.{' '}
            <SmartLink href="/contact" onNavigate={onNavigate} className="font-semibold text-primary underline underline-offset-4">
              Tell us what is missing
            </SmartLink>
            .
          </span>
        )}
      </div>
    </div>
  );
};

/** /booking-resources: links and short answers for booking and preparing a trip. */
export const BookingResourcesPage: React.FC<{ onNavigate: Navigate }> = ({ onNavigate }) => {
  useEffect(() => {
    // The app replaces the prerendered page, so a link such as #cancellations needs a second scroll.
    const id = window.location.hash.slice(1);
    if (id) document.getElementById(id)?.scrollIntoView();
  }, []);

  return (
    <div className="bg-background">
      <div className="container-page pt-6 lg:pt-8">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm">
          <SmartLink href="/" onNavigate={onNavigate} className="text-muted-foreground hover:text-primary">
            Home
          </SmartLink>
          <ChevronRight className="size-3.5 text-muted-foreground" aria-hidden="true" />
          <span aria-current="page" className="font-semibold text-foreground">
            Booking resources
          </span>
        </nav>
        <h1 className="mt-5 font-display text-3xl font-bold leading-tight text-foreground sm:text-5xl">{COPY.heading}</h1>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted-foreground">{COPY.intro}</p>
        <img
          src={COPY.hero.image}
          alt={COPY.hero.alt}
          width={1600}
          height={500}
          fetchPriority="high"
          className="mt-7 h-48 w-full rounded-2xl object-cover sm:h-72 lg:h-[24rem]"
        />
      </div>

      <div className="container-page max-w-6xl py-10 lg:py-14">
        <ul className="grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-3">
          {RESOURCE_CARDS.map((card) => (
            <li key={card.title}>
              <SmartLink
                href={card.href}
                onNavigate={onNavigate}
                className="group flex h-full flex-col overflow-hidden rounded-xl border border-border bg-card transition-shadow hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <img
                  src={card.image}
                  alt={card.alt}
                  width={720}
                  height={480}
                  loading="lazy"
                  decoding="async"
                  className="aspect-[3/2] w-full object-cover"
                />
                <span className="flex flex-1 flex-col p-3 sm:p-5">
                  <span className="font-display text-base font-bold leading-snug text-foreground group-hover:text-primary sm:text-xl">
                    {card.title}
                  </span>
                  <span className="mt-1 text-xs leading-relaxed text-muted-foreground sm:text-sm">{card.text}</span>
                </span>
              </SmartLink>
            </li>
          ))}
        </ul>

        <div className="mt-14 divide-y divide-border border-t border-border">
          {RESOURCE_SECTIONS.map((section) => (
            <section key={section.id} id={section.id} className="grid scroll-mt-36 gap-4 py-10 lg:grid-cols-[18rem_1fr] lg:gap-10">
              <h2 className="font-display text-2xl font-bold text-foreground">{section.heading}</h2>
              <div className="max-w-2xl space-y-4 text-base leading-relaxed text-foreground/85">
                {section.paragraphs.map((text) => (
                  <p key={text}>{text}</p>
                ))}
                {section.table && (
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b-2 border-border">
                        {section.table.head.map((cell) => (
                          <th key={cell} scope="col" className="py-2.5 pr-4 font-semibold text-foreground">
                            {cell}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {section.table.rows.map(([when, refund]) => (
                        <tr key={when} className="border-b border-border">
                          <td className="py-3 pr-4">{when}</td>
                          <td className="py-3 font-semibold text-foreground">{refund}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
                <ul className="space-y-1 pt-1">
                  {section.links.map((link) => (
                    <li key={link.href}>
                      <SmartLink
                        href={link.href}
                        onNavigate={onNavigate}
                        className="inline-flex items-center gap-1.5 py-1 font-semibold text-primary underline-offset-4 hover:underline"
                      >
                        {link.label}
                        {link.href.startsWith('http') && <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />}
                      </SmartLink>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          ))}

          <section id="faqs" className="grid scroll-mt-36 gap-4 py-10 lg:grid-cols-[18rem_1fr] lg:gap-10">
            <h2 className="font-display text-2xl font-bold text-foreground">{BOOKING_FAQ_HEADING}</h2>
            <div className="max-w-2xl divide-y divide-border border-y border-border">
              {BOOKING_FAQS.map((faq) => (
                <details key={faq.question} className="group">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-semibold text-foreground hover:text-primary [&::-webkit-details-marker]:hidden">
                    {faq.question}
                    <ChevronRight className="size-4 shrink-0 transition-transform group-open:rotate-90" aria-hidden="true" />
                  </summary>
                  <p className="pb-5 text-base leading-relaxed text-foreground/85">{faq.answer}</p>
                </details>
              ))}
            </div>
          </section>
        </div>

        <section className="mt-4 grid items-center gap-6 rounded-2xl bg-muted p-5 sm:p-8 md:grid-cols-[2fr_3fr] md:gap-10">
          <img
            src={COPY.help.image}
            alt={COPY.help.alt}
            width={720}
            height={405}
            loading="lazy"
            decoding="async"
            className="aspect-video w-full rounded-xl object-cover"
          />
          <div>
            <h2 className="font-display text-2xl font-bold text-foreground">{COPY.help.heading}</h2>
            <p className="mt-2 text-base leading-relaxed text-foreground/85">{COPY.help.text}</p>
            <SmartLink
              href="/contact"
              onNavigate={onNavigate}
              className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-6 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
            >
              Contact us
              <ArrowRight className="size-4" aria-hidden="true" />
            </SmartLink>
          </div>
        </section>
      </div>

      <Helpful onNavigate={onNavigate} />
    </div>
  );
};
