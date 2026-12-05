import React, { useEffect, useState } from 'react';
import { useTours } from '../context/ToursContext';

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

  return (
    <div
      className="absolute inset-0 w-full h-full overflow-hidden pointer-events-none select-none"
      aria-hidden="true"
    >
      {/* Background Poster Image */}
      <img
        src={posterUrl}
        alt="Global expeditions scenic background"
        className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-1000 ${
          loaded ? 'opacity-0' : 'opacity-100'
        }`}
      />

      {/* Responsive Full-Bleed MP4 Background Video (Landscape on desktop, Portrait on mobile) */}
      <video
        key={activeVideoUrl}
        src={activeVideoUrl}
        poster={posterUrl}
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        onLoadedData={() => setLoaded(true)}
        onCanPlay={() => setLoaded(true)}
        onError={() => setLoaded(false)}
        className={`absolute inset-0 w-full h-full object-cover pointer-events-none transition-opacity duration-1000 ${
          loaded ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
};
