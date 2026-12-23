import React, { Suspense } from 'react';
import { loadTourDetails } from '../data/tourDetails';
import type { BlogPostEditorModalProps } from './BlogPostEditorModal';

// These modals are large and rarely opened, so their code loads only when one
// opens. Closed modals render nothing, so nothing is lost while they load.
const BlogPostEditorModalImpl = React.lazy(() =>
  import('./BlogPostEditorModal').then((m) => ({ default: m.BlogPostEditorModal }))
);
const TourComparisonModalImpl = React.lazy(() =>
  Promise.all([import('./TourComparisonModal'), loadTourDetails()]).then(([m]) => ({ default: m.TourComparisonModal }))
);

export const LazyBlogPostEditorModal: React.FC<BlogPostEditorModalProps> = (props) =>
  props.isOpen ? (
    <Suspense fallback={null}>
      <BlogPostEditorModalImpl {...props} />
    </Suspense>
  ) : null;

type ComparisonProps = React.ComponentProps<typeof import('./TourComparisonModal').TourComparisonModal>;

export const LazyTourComparisonModal: React.FC<ComparisonProps> = (props) =>
  props.isOpen ? (
    <Suspense fallback={null}>
      <TourComparisonModalImpl {...props} />
    </Suspense>
  ) : null;
