import React, { useEffect, useState } from 'react';
import { applyRouteMeta } from '../seo/applyMeta';
import { buildBlogPostMeta, notFoundMeta } from '../seo/routeMeta';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  Clock,
  FileDown,
  Loader2,
  MapPin,
  Pencil,
  Share2,
  Tag,
} from 'lucide-react';
import { POSTS_DATA } from '../data/postsData';
import { articlePdfPath } from '../utils/articlePdf';
import { useTours } from '../context/ToursContext';
import { destinationCountriesWithTours } from '../seo/routeMeta';
import { articleDestinationIds } from '../data/destinationGuides';
import { fetchJournalPost, preloadedJournalPost } from '../utils/journalData';
import { SafeArticleContent } from '../components/SafeArticleContent';
import { LazyBlogPostEditorModal as BlogPostEditorModal } from '../components/LazyModals';
import { useAuth } from '../context/AuthContext';
import { getAdminSessionToken } from '../utils/adminSession';
import {
  estimateReadingTimeMinutes,
  type JournalPost,
  type JournalPostSummary,
} from '../utils/journalPosts';

interface BlogPostPageProps {
  slug: string;
  onNavigate: (path: string) => void;
  onSelectPost: (slug: string) => void;
}

type JournalPostResponse = { post?: JournalPost; related?: JournalPostSummary[] };

function findLocalPost(slug: string): JournalPost | null {
  const preloaded = preloadedJournalPost<JournalPostResponse>(slug)?.post;
  if (preloaded) return preloaded;
  const match = POSTS_DATA.find((p) => p.slug === slug);
  // The website build leaves the texts out of its main download; they are fetched.
  if (!match?.body) return null;
  return {
    ...match,
    source: 'local',
    contentFormat: match.contentFormat === 'html' ? 'html' : 'plain',
    category: match.category || 'Travel Journal',
    metaDescription: match.metaDescription || match.excerpt,
    focusKeyword: match.focusKeyword,
    readingTimeMinutes: estimateReadingTimeMinutes(match.body),
    authorName: match.authorName || 'Atlas Global Tours Editorial',
    adminEdited: match.adminEdited,
  };
}

export const BlogPostPage: React.FC<BlogPostPageProps> = ({
  slug,
  onNavigate,
  onSelectPost,
}) => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin' || Boolean(getAdminSessionToken());

  const [post, setPost] = useState<JournalPost | null>(() => findLocalPost(slug));
  const [related, setRelated] = useState<JournalPostSummary[]>(
    () => preloadedJournalPost<JournalPostResponse>(slug)?.related ?? []
  );
  const { tours } = useTours();
  const [loading, setLoading] = useState<boolean>(() => !findLocalPost(slug));
  const [notFound, setNotFound] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const localMatch = findLocalPost(slug);
    setPost(localMatch);
    setNotFound(false);
    setLoading(!localMatch);

    (async () => {
      try {
        const data =
          preloadedJournalPost<JournalPostResponse>(slug) ?? (await fetchJournalPost<JournalPostResponse>(slug));
        if (data?.post) {
          if (!cancelled) {
            setPost(data.post);
            setRelated(Array.isArray(data.related) ? data.related : []);
            setNotFound(false);
          }
        } else if (!cancelled && !localMatch) {
          setNotFound(true);
        }
      } catch {
        if (!cancelled && !localMatch) {
          setNotFound(true);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [slug]);

  // Route-level meta (App) can't see articles fetched from the journal API,
  // so apply article meta and structured data once the post has loaded.
  useEffect(() => {
    if (post) applyRouteMeta(buildBlogPostMeta(post));
    else if (notFound) applyRouteMeta(notFoundMeta());
  }, [post, notFound]);

  const handleShare = async () => {
    if (!post) return;
    const shareUrl = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: post.title, url: shareUrl });
        return;
      } catch {
        // User cancelled or share unsupported — fall through to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedShare(true);
      window.setTimeout(() => setCopiedShare(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen py-20 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-muted-foreground">
          <Loader2 className="size-8 animate-spin text-primary" />
          <p className="text-xs font-medium">Loading article...</p>
        </div>
      </div>
    );
  }

  if (notFound || !post) {
    return (
      <div className="min-h-screen py-20">
        <div className="container-page max-w-xl text-center">
          <p className="eyebrow text-primary">Travel Journal</p>
          <h1 className="mt-2 font-display text-3xl font-bold text-foreground">
            Article not found
          </h1>
          <p className="mt-3 text-sm text-muted-foreground">
            The dispatch you are looking for may have moved or been unpublished.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('/blog')}
            className="mt-6 inline-flex items-center gap-2 rounded-md bg-primary px-5 py-2.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90 cursor-pointer"
          >
            <ArrowLeft className="size-3.5" />
            Back to all dispatches
          </button>
        </div>
      </div>
    );
  }

  const destinationPages = destinationCountriesWithTours(tours);
  const destinationIds = articleDestinationIds(post.tags, destinationPages);
  const articleDestinations = destinationPages.filter((c) => destinationIds.includes(c.id));

  return (
    <div className="min-h-screen py-12 lg:py-16">
      <div className="container-page max-w-3xl">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <button
            type="button"
            onClick={() => onNavigate('/blog')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
          >
            <ArrowLeft className="size-3.5" />
            Back to journal
          </button>

          {isAdmin && (
            <div className="flex items-center gap-2">
              {savedNotice && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  <Check className="size-3.5" />
                  <span>Saved</span>
                </span>
              )}
              <button
                type="button"
                onClick={() => setEditorOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-primary/30 bg-primary/10 px-3.5 py-1.5 text-xs font-bold text-primary hover:bg-primary hover:text-primary-foreground transition-colors cursor-pointer shadow-2xs"
              >
                <Pencil className="size-3.5" />
                <span>Edit Article</span>
              </button>
            </div>
          )}
        </div>

        <header className="mb-8">
          <div className="flex flex-wrap items-center gap-2.5 text-xs text-muted-foreground mb-3">
            <span className="eyebrow text-primary">{post.category || 'Dispatch'}</span>
            <span>·</span>
            <span className="inline-flex items-center gap-1">
              <Calendar className="size-3.5" />
              Published{' '}
              {new Date(post.published_at).toLocaleDateString('en-US', {
                month: 'long',
                day: 'numeric',
                year: 'numeric',
              })}
            </span>
            {post.updated_at && (
              <>
                <span>·</span>
                <span className="font-medium text-foreground/80">
                  Updated{' '}
                  {new Date(post.updated_at).toLocaleDateString('en-US', {
                    month: 'long',
                    day: 'numeric',
                    year: 'numeric',
                  })}
                </span>
              </>
            )}
            <span>·</span>
            <span className="inline-flex items-center gap-1">
              <Clock className="size-3.5" />
              {post.readingTimeMinutes || estimateReadingTimeMinutes(post.body)} min read
            </span>
          </div>

          <h1 className="text-3xl font-display font-bold sm:text-4xl md:text-5xl text-foreground leading-tight">
            {post.title}
          </h1>

          {post.excerpt && (
            <p className="mt-4 text-base sm:text-lg text-muted-foreground leading-relaxed italic border-l-2 border-primary pl-4">
              {post.excerpt}
            </p>
          )}
        </header>

        {post.cover_image && (
          <div className="relative aspect-16/9 overflow-hidden rounded-xl bg-muted mb-10 shadow-md border border-border">
            <img src={post.cover_image} alt={post.title} fetchPriority="high" className="size-full object-cover" />
          </div>
        )}

        {/* Sanitized Rich Article Body (Zero dangerouslySetInnerHTML) */}
        <article>
          <SafeArticleContent
            content={post.body}
            format={post.contentFormat}
            onNavigate={onNavigate}
          />
        </article>

        {/* Tags & Share */}
        <div className="mt-12 pt-6 border-t border-border flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <Tag className="size-4 text-muted-foreground" />
            <div className="flex flex-wrap gap-1.5">
              {post.tags.map((t) => (
                <span
                  key={t}
                  className="rounded-md bg-paper border border-border px-2.5 py-0.5 text-xs text-muted-foreground font-medium"
                >
                  #{t}
                </span>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <a
            href={articlePdfPath(post.slug)}
            target="_blank"
            rel="noopener"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
          >
            <FileDown className="size-3.5" aria-hidden="true" />
            <span>Download PDF</span>
          </a>
          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline cursor-pointer"
          >
            {copiedShare ? (
              <>
                <Check className="size-3.5 text-emerald-600" />
                <span className="text-emerald-700 dark:text-emerald-400">Link copied</span>
              </>
            ) : (
              <>
                <Share2 className="size-3.5" />
                <span>Share article</span>
              </>
            )}
          </button>
          </div>
        </div>

        {articleDestinations.length > 0 && (
          <nav aria-label="Destinations in this article" className="mt-8 flex flex-wrap gap-3">
            {articleDestinations.map((c) => (
              <a
                key={c.id}
                href={`/destinations/${c.id}`}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                  e.preventDefault();
                  onNavigate(`/destinations/${c.id}`);
                }}
                className="inline-flex items-center gap-2 rounded-lg border border-primary/30 bg-primary/5 px-4 py-2.5 text-sm font-medium text-primary hover:bg-primary/10"
              >
                <MapPin className="size-4 shrink-0" aria-hidden="true" />
                {c.name} tours &amp; travel guide
                <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
              </a>
            ))}
          </nav>
        )}

        {/* Related Dispatches */}
        {related.length > 0 && (
          <section className="mt-14 pt-10 border-t border-border">
            <h2 className="font-display text-2xl font-bold text-foreground mb-6">
              More from the Journal
            </h2>
            <div className="grid gap-5 sm:grid-cols-3">
              {related.map((item) => (
                <article
                  key={item.id}
                  onClick={() => onSelectPost(item.slug)}
                  className="group flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-xs hover:shadow-md transition-all cursor-pointer"
                >
                  {item.cover_image && (
                    <div className="aspect-16/10 overflow-hidden bg-muted">
                      <img
                        src={item.cover_image}
                        alt={item.title}
                        loading="lazy"
                        className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    </div>
                  )}
                  <div className="flex flex-1 flex-col p-4">
                    <span className="text-[0.68rem] text-muted-foreground">
                      {new Date(item.published_at).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </span>
                    <h3 className="mt-1 font-display text-sm font-bold text-foreground group-hover:text-primary line-clamp-2 leading-snug">
                      {item.title}
                    </h3>
                    <span className="mt-auto pt-3 inline-flex items-center gap-1 text-[0.7rem] font-semibold text-primary">
                      Read <ArrowRight className="size-3" />
                    </span>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}
      </div>

      {isAdmin && post && (
        <BlogPostEditorModal
          isOpen={editorOpen}
          mode="edit"
          initialPost={post}
          postIdOrSlug={post.id || post.slug}
          onClose={() => setEditorOpen(false)}
          onSaved={(updatedPost) => {
            setPost(updatedPost);
            setSavedNotice(true);
            window.setTimeout(() => setSavedNotice(false), 3000);
            if (updatedPost.slug && updatedPost.slug !== slug) {
              onSelectPost(updatedPost.slug);
            }
          }}
        />
      )}
    </div>
  );
};
