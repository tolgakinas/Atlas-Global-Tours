import React, { Suspense, useEffect, useRef, useState } from 'react';
import type { TourRouteMap as TourRouteMapType } from './TourRouteMap';

// The map library (Leaflet) is large, so the map's code loads only when the
// section comes close to the screen. The placeholder keeps the section anchor
// (used by the section bar) and roughly the map's height, so nothing jumps.
const TourRouteMap = React.lazy(() =>
  import('./TourRouteMap').then((m) => ({ default: m.TourRouteMap }))
);

type Props = React.ComponentProps<typeof TourRouteMapType>;

export const LazyTourRouteMap: React.FC<Props> = (props) => {
  const placeholderRef = useRef<HTMLElement>(null);
  const [nearScreen, setNearScreen] = useState(false);

  useEffect(() => {
    if (nearScreen) return;
    const el = placeholderRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setNearScreen(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setNearScreen(true);
      },
      { rootMargin: '400px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [nearScreen]);

  const placeholder = (
    <section
      ref={placeholderRef}
      id="tour-route-map"
      aria-busy="true"
      className={`mt-10 h-[640px] rounded-2xl border border-border bg-card shadow-sm ${nearScreen ? 'animate-pulse' : ''} ${props.className ?? ''}`}
    >
      <span className="sr-only">Loading the tour route map…</span>
    </section>
  );

  if (!nearScreen) return placeholder;
  return (
    <Suspense fallback={placeholder}>
      <TourRouteMap {...props} />
    </Suspense>
  );
};
