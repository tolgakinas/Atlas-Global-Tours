import React, { useEffect, useMemo, useState } from 'react';
import { FileDown, FileText, Loader2, Search, X } from 'lucide-react';
import { PDF_PAGE_COPY } from '../data/pdfPageContent';
import { articlePdfPath, byPdfUpdate } from '../utils/articlePdf';
import { fetchJournalPosts } from '../utils/journalData';
import type { JournalPostSummary } from '../utils/journalPosts';

const TOPIC_COUNT = 12;

function topicLabel(tag: string): string {
  return tag
    .split(/[-_]/g)
    .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : ''))
    .join(' ');
}

/** Same day in every time zone, and the same as the date printed in the PDF. */
function longDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
}

/** /pdf: every journal article as a PDF file (built by server/articlePdf.ts). */
export const PdfPage: React.FC<{ onNavigate: (path: string) => void }> = ({ onNavigate }) => {
  const [posts, setPosts] = useState<JournalPostSummary[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [topic, setTopic] = useState('all');
  const [query, setQuery] = useState('');

  useEffect(() => {
    let cancelled = false;
    void fetchJournalPosts<{ posts?: JournalPostSummary[] }>().then((data) => {
      if (cancelled) return;
      if (data?.posts?.length) {
        setPosts([...data.posts].sort(byPdfUpdate));
        setStatus('ready');
      } else setStatus('failed');
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const topics = useMemo(() => {
    const counts = new Map<string, number>();
    for (const post of posts) for (const tag of post.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
    return [...counts].sort((a, b) => b[1] - a[1]).slice(0, TOPIC_COUNT);
  }, [posts]);

  const shown = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return posts.filter((post) => {
      if (topic !== 'all' && !post.tags.includes(topic)) return false;
      const text = `${post.title} ${post.excerpt} ${post.tags.join(' ')}`.toLowerCase();
      return words.every((word) => text.includes(word));
    });
  }, [posts, topic, query]);

  const reset = () => {
    setTopic('all');
    setQuery('');
  };

  return (
    <div className="min-h-screen bg-background">
      <section className="border-b border-white/10 bg-ink text-white">
        <div className="container-page flex flex-col gap-6 py-12 lg:flex-row lg:items-end lg:justify-between lg:py-16">
          <div className="max-w-2xl">
            <p className="eyebrow text-sand">{PDF_PAGE_COPY.eyebrow}</p>
            <h1 className="mt-2.5 font-display text-4xl font-bold leading-tight text-white sm:text-5xl">{PDF_PAGE_COPY.heading}</h1>
            <p className="mt-3 text-sm leading-relaxed text-white/80 sm:text-base">{PDF_PAGE_COPY.intro}</p>
          </div>
          <div className="relative w-full lg:w-80">
            <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={posts.length ? `Search ${posts.length} guides...` : 'Search guides...'}
              aria-label="Search PDF guides"
              className="w-full rounded-lg border border-white/20 bg-white py-2.5 pl-10 pr-10 text-sm text-ink placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-sand [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer p-1.5 text-muted-foreground hover:text-ink"
              >
                <X className="size-4" />
              </button>
            )}
          </div>
        </div>
      </section>

      <div className="container-page py-8 lg:py-12">
        {status === 'loading' && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin text-primary" aria-hidden="true" />
            Loading the guides...
          </p>
        )}
        {status === 'failed' && (
          <p className="text-sm text-muted-foreground">
            The list could not be loaded. Please refresh the page, or read the articles in our{' '}
            <a href="/blog" className="font-semibold text-primary underline">
              Travel Journal
            </a>
            .
          </p>
        )}
        {status === 'ready' && (
          <>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by topic">
              {[['all', posts.length] as const, ...topics].map(([tag, count]) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setTopic(tag)}
                  aria-pressed={topic === tag}
                  className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold tracking-wide transition-colors ${
                    topic === tag
                      ? 'bg-primary text-primary-foreground shadow-xs'
                      : 'border border-border bg-card text-muted-foreground hover:bg-muted'
                  }`}
                >
                  {tag === 'all' ? 'All guides' : topicLabel(tag)} <span className="ml-1 opacity-75">({count})</span>
                </button>
              ))}
            </div>

            <p className="mt-6 text-sm text-muted-foreground" aria-live="polite">
              {shown.length === posts.length ? `${posts.length} guides, last updated first` : `${shown.length} of ${posts.length} guides`}
            </p>

            {shown.length === 0 ? (
              <div className="mt-6 rounded-2xl border border-border bg-card p-10 text-center">
                <h2 className="font-display text-xl font-bold text-foreground">No matching guides</h2>
                <p className="mt-2 text-sm text-muted-foreground">Try another word, or go back to the full list.</p>
                <button
                  type="button"
                  onClick={reset}
                  className="mt-5 cursor-pointer rounded-md bg-primary px-5 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
                >
                  Show all guides
                </button>
              </div>
            ) : (
              <ul className="mt-4 grid gap-4 md:grid-cols-2">
                {shown.map((post) => (
                  <li key={post.slug} className="flex gap-4 rounded-xl border border-border bg-card p-4 shadow-xs sm:p-5">
                    <FileText className="mt-0.5 size-6 shrink-0 text-primary" aria-hidden="true" />
                    <div className="flex min-w-0 flex-1 flex-col">
                      <h2 className="font-display text-base font-bold leading-snug text-foreground">{post.title}</h2>
                      <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-muted-foreground">{post.excerpt}</p>
                      <p className="mt-2 text-xs font-medium text-muted-foreground">
                        <time dateTime={post.updated_at || post.published_at}>Updated {longDate(post.updated_at || post.published_at)}</time>
                      </p>
                      {/* Phones: reading online is the main action, since a PDF page does not fit a small screen. */}
                      <div className="mt-auto flex flex-wrap items-center gap-x-5 gap-y-2 pt-3 text-sm font-semibold text-primary">
                        <a
                          href={articlePdfPath(post.slug)}
                          target="_blank"
                          rel="noopener"
                          aria-label={`Download PDF: ${post.title}`}
                          className="order-last inline-flex min-h-10 items-center gap-1.5 underline-offset-4 hover:underline sm:order-first sm:min-h-0 sm:py-1"
                        >
                          <FileDown className="size-4" aria-hidden="true" />
                          Download PDF
                        </a>
                        <a
                          href={`/blog/${post.slug}`}
                          onClick={(e) => {
                            if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                            e.preventDefault();
                            onNavigate(`/blog/${post.slug}`);
                          }}
                          aria-label={`Read online: ${post.title}`}
                          className="inline-flex min-h-10 items-center rounded-md bg-primary px-4 text-primary-foreground sm:min-h-0 sm:rounded-none sm:bg-transparent sm:px-0 sm:py-1 sm:text-muted-foreground sm:underline-offset-4 sm:hover:text-foreground sm:hover:underline"
                        >
                          Read online
                        </a>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </div>
  );
};
