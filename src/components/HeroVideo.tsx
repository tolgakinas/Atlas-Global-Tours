import React, { useEffect, useState } from 'react';
import { useTours } from '../context/ToursContext';
import { HERO_SIZES, heroSrcSet } from '../data/heroMedia';

const DEFAULT_HERO_LANDSCAPE_VIDEO_URL =
  'https://d25tul17qsylcj.cloudfront.net/asw_public_landscape_20241029.mp4';
const DEFAULT_HERO_PORTRAIT_VIDEO_URL =
  'https://d25tul17qsylcj.cloudfront.net/asw_public_portrait_20241029.mp4';
const DEFAULT_HERO_POSTER_URL =
  'https://atlasglobaltours.com/wp-content/uploads/2025/01/pexels-hasan-olker-2148049930-30050170-scaled.jpg';

const MOBILE_MEDIA_QUERY = '(max-width: 767px)';

export const HeroVideo: React.FC = () => {
  const { siteContent } = useTours();
  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia(MOBILE_MEDIA_QUERY).matches : false
  );
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia(MOBILE_MEDIA_QUERY);
    const updateMatch = () => setIsMobile(mq.matches);
    updateMatch();

    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', updateMatch);
      return () => mq.removeEventListener('change', updateMatch);
    }
    mq.addListener(updateMatch);
    return () => mq.removeListener(updateMatch);
  }, []);

  const landscapeUrl = siteContent.heroVideoUrl?.trim() || DEFAULT_HERO_LANDSCAPE_VIDEO_URL;
  const portraitUrl = siteContent.heroVideoMobileUrl?.trim() || DEFAULT_HERO_PORTRAIT_VIDEO_URL;
  const activeVideoUrl = isMobile ? portraitUrl : landscapeUrl;
  const posterUrl = siteContent.vimeoPoster?.trim() || DEFAULT_HERO_POSTER_URL;

  useEffect(() => {
    setLoaded(false);
  }, [activeVideoUrl]);

  // Start the background video only after the page has loaded, so it does not
  // compete with the page's code and the poster image. Skip it for visitors
  // who ask for reduced motion or data saving; the poster stays.
  const [videoAllowed, setVideoAllowed] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (connection?.saveData || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // Automated browsers (agent-readiness scanners, headless renderers) get the
    // poster only: the looping video keeps streaming, so the page never reaches
    // network idle and their render times out.
    if (navigator.webdriver) return;
    let cancelled = false;
    let idleId: number | undefined;
    const allow = () => {
      if (cancelled) return;
      const idle = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number })
        .requestIdleCallback;
      if (idle) idleId = idle(() => !cancelled && setVideoAllowed(true), { timeout: 2000 });
      else idleId = window.setTimeout(() => !cancelled && setVideoAllowed(true), 300);
    };
    if (document.readyState === 'complete') allow();
    else window.addEventListener('load', allow, { once: true });
    return () => {
      cancelled = true;
      window.removeEventListener('load', allow);
      if (idleId !== undefined) {
        const cancelIdle = (window as Window & { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback;
        if (cancelIdle) cancelIdle(idleId);
        window.clearTimeout(idleId);
      }
    };
  }, []);

  return (
    <div
      className="absolute inset-0 w-full h-full overflow-hidden pointer-events-none select-none"
      aria-hidden="true"
    >
      {/* Background Poster Image */}
      <img
        src={posterUrl}
        srcSet={heroSrcSet(posterUrl)}
        sizes={HERO_SIZES}
        fetchPriority="high"
        decoding="async"
        alt="Global expeditions scenic background"
        className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-1000 ${
          loaded ? 'opacity-0' : 'opacity-100'
        }`}
      />

      {/* Responsive Full-Bleed MP4 Background Video (Landscape on desktop, Portrait on mobile) */}
      {videoAllowed && (
      <video
        key={activeVideoUrl}
        src={activeVideoUrl}
        autoPlay
        muted
        loop
        playsInline
        preload="metadata"
        onLoadedData={() => setLoaded(true)}
        onCanPlay={() => setLoaded(true)}
        onError={() => setLoaded(false)}
        className={`absolute inset-0 w-full h-full object-cover pointer-events-none transition-opacity duration-1000 ${
          loaded ? 'opacity-100' : 'opacity-0'
        }`}
      />
      )}
    </div>
  );
};
