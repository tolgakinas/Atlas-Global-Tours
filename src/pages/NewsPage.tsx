import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Compass, MapPin, Newspaper, PenLine, RefreshCw, Tag, X } from 'lucide-react';
import { useTours } from '../context/ToursContext';
import { newsLinks } from '../data/newsLinks';
import {
  NEWS_BRIEFS,
  NEWS_ITEMS,
  NEWS_SOURCES,
  NEWS_UPDATED_AT,
  newsDate,
  newsCredit,
  newsKeywordCounts,
  type NewsItem,
} from '../data/news';
import type { NewsLink } from '../data/newsLinks';

const TOP_KEYWORDS = 16;

/**
 * The article's own cover photo, shown from the publisher's server and linked
 * to the article. Falls back to a plain panel with the source name when a read
 * has no photo or the publisher's image fails to load.
 */
const NewsCardImage: React.FC<{ item: NewsItem; sourceName: string; eager: boolean }> = ({ item, sourceName, eager }) => {
  const [failed, setFailed] = useState(false);
  const showImage = Boolean(item.image) && !failed;
  return (
    <a
      href={item.url}
      target="_blank"
      rel="noopener noreferrer"
      tabIndex={-1}
      aria-hidden="true"
      className="group block aspect-[16/9] overflow-hidden rounded-t-xl bg-ink"
    >
      {showImage ? (
        <img
          src={item.image}
          alt={item.imageAlt ?? ''}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />
      ) : (
        <span className="flex size-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-ink to-primary/80 text-white/80">
          <Newspaper className="size-7" />
          <span className="text-xs font-semibold tracking-wide uppercase">{sourceName}</span>
        </span>
      )}
    </a>
  );
};

/** "Travel there with us": links from a read to our destination pages and tours. */
const NewsTravelLinks: React.FC<{ links: NewsLink[]; onNavigate: (path: string) => void }> = ({ links, onNavigate }) => {
  if (links.length === 0) return null;
  return (
    <div className="mt-4 rounded-lg bg-primary/5 px-3 py-2.5">
      <p className="text-[0.65rem] font-semibold uppercase tracking-wide text-muted-foreground">Travel there with us</p>
      <ul className="mt-1.5 space-y-1">
        {links.map((link) => {
          const Icon = link.kind === 'destination' ? MapPin : Compass;
          return (
            <li key={link.path}>
              <a
                href={link.path}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(link.path);
                }}
                className="inline-flex items-start gap-1.5 text-sm font-semibold text-primary hover:underline underline-offset-2"
              >
                <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>{link.label}</span>
              </a>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

export const NewsPage: React.FC<{ onNavigate: (path: string) => void }> = ({ onNavigate }) => {
  const { tours } = useTours();
  const [sourceId, setSourceId] = useState<string>('all');
  const [keyword, setKeyword] = useState<string | null>(null);
  const [showAllKeywords, setShowAllKeywords] = useState(false);

  const keywordCounts = useMemo(() => newsKeywordCounts(), []);
  const sourceCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const item of NEWS_ITEMS) counts[item.sourceId] = (counts[item.sourceId] ?? 0) + 1;
    return counts;
  }, []);

  const visible = NEWS_ITEMS.filter(
    (item) => (sourceId === 'all' || item.sourceId === sourceId) && (!keyword || item.keywords.includes(keyword))
  );
  const shownKeywords = showAllKeywords ? keywordCounts : keywordCounts.slice(0, TOP_KEYWORDS);

  const chooseKeyword = (k: string) => {
    setKeyword((current) => (current === k ? null : k));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-background">
      <section className="bg-ink text-white border-b border-white/10">
        <div className="container-page py-12 lg:py-16">
          <div className="max-w-3xl">
            <p className="eyebrow text-sand">Travel News</p>
            <h1 className="mt-2.5 text-4xl font-display font-bold sm:text-5xl text-white leading-tight">
              The latest reads from the travel world
            </h1>
            <p className="mt-3 text-white/80 text-sm sm:text-base leading-relaxed">
              Stories about the places we travel, from {NEWS_SOURCES.map((s) => s.name).join(', ').replace(/, ([^,]*)$/, ' and $1')},
              checked every 24 hours. Each headline links to the full article on the publisher&apos;s site, and each read links to
              our tours there.
            </p>
            <p className="mt-4 inline-flex items-center gap-2 text-xs text-white/70">
              <RefreshCw className="size-3.5 text-sand" />
              <span>
                Last updated {newsDate(NEWS_UPDATED_AT)} · {NEWS_ITEMS.length} reads from {NEWS_SOURCES.length} sources
              </span>
            </p>
          </div>
        </div>
      </section>

      <div className="container-page py-8 lg:py-12">
        {/* Our own Türkiye travel briefs */}
        {NEWS_BRIEFS.length > 0 && (
          <section className="mb-12" aria-labelledby="news-briefs">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 id="news-briefs" className="font-display text-2xl font-bold text-foreground">
                  Türkiye travel briefs
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Short summaries written by our team of the latest Türkiye travel news, each linking to the original report.
                </p>
              </div>
            </div>
            <ul className="mt-6 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {NEWS_BRIEFS.map((brief, index) => {
                const links = newsLinks(brief, tours);
                return (
                  <li key={brief.id} id={brief.id}>
                    <article className="flex h-full flex-col rounded-xl border border-border bg-card shadow-xs">
                      <figure className="aspect-[16/9] overflow-hidden rounded-t-xl bg-ink">
                        <img
                          src={brief.image}
                          alt={brief.imageAlt}
                          loading={index < 3 ? 'eager' : 'lazy'}
                          decoding="async"
                          className="size-full object-cover"
                        />
                      </figure>
                      <div className="flex flex-1 flex-col p-6">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                          <PenLine className="size-3.5 text-primary" aria-hidden="true" />
                          <span className="font-semibold text-foreground">Atlas Global Tours brief</span>
                          <span aria-hidden="true">·</span>
                          <time dateTime={brief.publishedAt}>{newsDate(brief.publishedAt)}</time>
                        </div>
                        <h3 className="mt-3 font-display text-lg font-bold leading-snug text-foreground">{brief.title}</h3>
                        <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{brief.summary}</p>
                        <p className="mt-3 text-xs text-muted-foreground">
                          Source:{' '}
                          <a
                            href={brief.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-semibold text-foreground hover:text-primary hover:underline underline-offset-2"
                          >
                            {brief.sourceTitle}
                          </a>{' '}
                          ({brief.publisher}, {newsDate(brief.publishedAt)})
                        </p>

                        <NewsTravelLinks links={links} onNavigate={onNavigate} />

                        <div className="mt-auto pt-5">
                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-4 text-xs text-muted-foreground">
                            <span>
                              Added <time dateTime={brief.addedAt}>{newsDate(brief.addedAt)}</time> · photo from our library
                            </span>
                            <a
                              href={brief.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-semibold text-primary hover:underline underline-offset-2"
                            >
                              Read on {brief.publisher}
                              <ArrowUpRight className="size-3.5" />
                            </a>
                          </div>
                        </div>
                      </div>
                    </article>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {/* Sources */}
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by source">
          {[{ id: 'all', name: 'All sources' }, ...NEWS_SOURCES].map((s) => {
            const count = s.id === 'all' ? NEWS_ITEMS.length : sourceCounts[s.id] ?? 0;
            const active = sourceId === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setSourceId(s.id)}
                aria-pressed={active}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold tracking-wide transition-colors cursor-pointer ${
                  active ? 'bg-primary text-primary-foreground shadow-xs' : 'border border-border bg-card hover:bg-muted text-muted-foreground'
                }`}
              >
                {s.name}
                <span className={`ml-1.5 text-[0.65rem] ${active ? 'opacity-85' : 'opacity-65'}`}>({count})</span>
              </button>
            );
          })}
        </div>

        {keyword && (
          <div className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
            <span>Showing reads tagged</span>
            <button
              type="button"
              onClick={() => setKeyword(null)}
              className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary hover:bg-primary/20 cursor-pointer"
              aria-label={`Remove keyword filter ${keyword}`}
            >
              {keyword}
              <X className="size-3" />
            </button>
          </div>
        )}

        {/* Reads */}
        {visible.length === 0 ? (
          <p className="mt-10 text-sm text-muted-foreground">
            {NEWS_ITEMS.length === 0
              ? 'No new stories about our destinations yet. We check every 24 hours.'
              : 'No reads match this filter yet.'}
          </p>
        ) : (
          <ul className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {visible.map((item, index) => {
              const credit = newsCredit(item);
              const links = newsLinks(item, tours);
              return (
                <li key={item.id} className="flex flex-col rounded-xl border border-border bg-card shadow-xs">
                  <NewsCardImage item={item} sourceName={credit.name} eager={index < 3} />
                  <div className="flex flex-1 flex-col p-6">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                    <Newspaper className="size-3.5 text-primary" />
                    {credit.homepage ? (
                      <a
                        href={credit.homepage}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-foreground hover:text-primary hover:underline underline-offset-2"
                      >
                        {credit.name}
                      </a>
                    ) : (
                      <span className="font-semibold text-foreground">{credit.name}</span>
                    )}
                    {item.publishedAt && (
                      <>
                        <span aria-hidden="true">·</span>
                        <time dateTime={item.publishedAt}>Published {newsDate(item.publishedAt)}</time>
                      </>
                    )}
                  </div>

                  <h2 className="mt-3 font-display text-lg font-bold leading-snug text-foreground">
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-primary hover:underline underline-offset-2"
                    >
                      {item.title}
                    </a>
                  </h2>
                  {item.summary && <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{item.summary}</p>}

                  {item.keywords.length > 0 && (
                    <div className="mt-4 flex flex-wrap items-center gap-1.5" aria-label="Keywords">
                      <Tag className="size-3.5 text-muted-foreground" aria-hidden="true" />
                      {item.keywords.map((k) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => chooseKeyword(k)}
                          className={`rounded-full px-2.5 py-0.5 text-[0.7rem] font-medium transition-colors cursor-pointer ${
                            keyword === k ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-primary/10 hover:text-primary'
                          }`}
                        >
                          {k}
                        </button>
                      ))}
                    </div>
                  )}

                  <NewsTravelLinks links={links} onNavigate={onNavigate} />

                  <div className="mt-auto pt-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-4 text-xs text-muted-foreground">
                    <span>
                      Loaded <time dateTime={item.loadedAt}>{newsDate(item.loadedAt)}</time>
                      {item.updatedAt && newsDate(item.updatedAt) !== newsDate(item.loadedAt) ? ` · refreshed ${newsDate(item.updatedAt)}` : ''}
                    </span>
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-primary hover:underline underline-offset-2"
                    >
                      Read on {credit.name}
                      <ArrowUpRight className="size-3.5" />
                    </a>
                  </div>
                  </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {/* Keywords index */}
        <section className="mt-14 rounded-2xl border border-border bg-paper p-6 sm:p-8" aria-labelledby="news-keywords">
          <h2 id="news-keywords" className="font-display text-2xl font-bold text-foreground">
            Browse by keyword
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">Destinations and themes across all {NEWS_ITEMS.length} reads.</p>
          <div className="mt-5 flex flex-wrap gap-2">
            {shownKeywords.map(({ keyword: k, count }) => (
              <button
                key={k}
                type="button"
                onClick={() => chooseKeyword(k)}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  keyword === k ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-foreground hover:border-primary hover:text-primary'
                }`}
              >
                {k} <span className="opacity-60">({count})</span>
              </button>
            ))}
            {keywordCounts.length > TOP_KEYWORDS && (
              <button
                type="button"
                onClick={() => setShowAllKeywords((v) => !v)}
                className="rounded-full px-3 py-1 text-xs font-semibold text-primary hover:underline cursor-pointer"
              >
                {showAllKeywords ? 'Show fewer' : `Show all ${keywordCounts.length}`}
              </button>
            )}
          </div>
        </section>

        {/* Sources and attribution */}
        <section className="mt-10 text-xs text-muted-foreground leading-relaxed" aria-labelledby="news-sources">
          <h2 id="news-sources" className="text-sm font-semibold text-foreground">
            Sources
          </h2>
          <ul className="mt-2 space-y-1">
            {NEWS_SOURCES.map((s) => (
              <li key={s.id}>
                <a href={s.homepage} target="_blank" rel="noopener noreferrer" className="font-semibold text-foreground hover:text-primary hover:underline">
                  {s.name}
                </a>{' '}
                — {sourceCounts[s.id] ?? 0} reads, from{' '}
                {s.format === 'google-news'
                  ? `a Google News search of the last ${s.maxAgeDays ?? 30} days; each read credits and links its own publisher`
                  : `its ${s.format === 'promo-listing' || s.format === 'section-listing' ? 'latest-articles page' : 'public feed'}`}
              </li>
            ))}
          </ul>
          <p className="mt-3">
            Türkiye travel briefs are written by our team and use photos from our own licensed library; each credits and links
            the original report. In the reads below, headlines, summaries and cover photos are the publishers&apos; own, taken from their public feeds, Google News and
            article share tags and checked every 24 hours; photos are shown from the publishers&apos; servers. Sponsored posts are left out.
            Articles belong to their publishers and open on their sites. &ldquo;Loaded&rdquo; is the date a read first appeared here.
          </p>
        </section>
      </div>
    </div>
  );
};
