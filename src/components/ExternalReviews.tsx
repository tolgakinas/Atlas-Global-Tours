import React from 'react';
import { Building2, ExternalLink } from 'lucide-react';
import { StarRating } from './StarRating';
import { REVIEW_SOURCE_NAMES, reviewMonth, type ExternalReview } from '../data/externalReviews';

interface ExternalReviewsProps {
  reviews: ExternalReview[];
  /** Cards side by side on wide screens. */
  columns?: 1 | 2 | 3;
  /** Show our public answers under the reviews. */
  showReplies?: boolean;
}

const COLUMNS = {
  1: 'space-y-4',
  2: 'gap-4 space-y-4 md:columns-2',
  3: 'grid gap-4 lg:grid-cols-3',
};

/** Reviews from Google, Trustpilot and TourRadar, each with a link to its source. */
export const ExternalReviews: React.FC<ExternalReviewsProps> = ({ reviews, columns = 1, showReplies = false }) => (
  <div className={COLUMNS[columns]}>
    {reviews.map((review) => {
      const source = REVIEW_SOURCE_NAMES[review.source];
      return (
        <article
          key={review.id}
          className="flex break-inside-avoid flex-col rounded-xl border border-border bg-card p-5 sm:p-6"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-ink">{review.author}</h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {review.traveled ? `Traveled ${review.traveled}` : `Reviewed ${reviewMonth(review.date)}`}
              </p>
            </div>
            <StarRating rating={review.rating} size="sm" className="shrink-0" />
          </div>
          {review.title && <p className="mt-4 text-sm font-bold text-ink">{review.title}</p>}
          <p className={`${review.title ? 'mt-1' : 'mt-4'} whitespace-pre-line text-sm leading-relaxed text-muted-foreground`}>
            {review.text}
          </p>
          {showReplies && review.reply && (
            <div className="mt-4 rounded-lg bg-paper p-4">
              <p className="flex items-center gap-1.5 text-xs font-bold text-ink">
                <Building2 className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                Reply from Atlas Global Tours
              </p>
              <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-muted-foreground">{review.reply}</p>
            </div>
          )}
          <div className="mt-auto flex flex-wrap items-center gap-x-2 pt-4 text-xs text-muted-foreground">
            <a
              href={review.url}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
              aria-label={`Review by ${review.author} on ${source}`}
            >
              Review on {source}
              <ExternalLink className="size-3" aria-hidden="true" />
            </a>
            {review.translatedFrom && <span>· Translated from {review.translatedFrom}</span>}
          </div>
        </article>
      );
    })}
  </div>
);
