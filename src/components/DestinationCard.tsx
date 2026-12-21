import React from 'react';
import { ArrowRight } from 'lucide-react';
import type { DestinationCountry } from '../data/toursData';
import { tourCountLabel } from '../data/destinationsHubCopy';

const FALLBACK_IMAGES: Record<DestinationCountry['continent'], string> = {
  Europe: '/countries/turkiye-europe.webp',
  Asia: '/countries/jordan.webp',
  Africa: '/countries/egypt.webp',
};

interface DestinationCardProps {
  country: DestinationCountry;
  tourCount: number;
  href: string;
  onSelect: () => void;
}

/** Photo card linking to a country, on the homepage and the destinations hub. */
export const DestinationCard: React.FC<DestinationCardProps> = ({ country, tourCount, href, onSelect }) => {
  const fallback = FALLBACK_IMAGES[country.continent];
  return (
    <a
      href={href}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        onSelect();
      }}
      className="group relative flex flex-col justify-end text-left overflow-hidden rounded-xl border border-border bg-ink p-5 h-76 cursor-pointer transition-all duration-200 hover:-translate-y-1 hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      <img
        src={country.heroImage}
        alt={country.name}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={(e) => {
          const target = e.currentTarget;
          if (target.src !== fallback) {
            target.src = fallback;
          }
        }}
        className="absolute inset-0 size-full object-cover transition-transform duration-700 group-hover:scale-105"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#0B2545]/95 via-[#0B2545]/45 to-[#0B2545]/10" />

      <div className="relative z-10 text-white">
        <div className="flex items-center gap-2 text-[0.7rem] font-semibold uppercase tracking-wider text-sand">
          <span>{country.continent}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            {tourCountLabel(tourCount)}
          </span>
        </div>

        <h3 className="mt-1 font-display text-2xl font-bold leading-tight text-white group-hover:text-sand transition-colors">
          {country.name}
        </h3>

        <p className="mt-1 text-xs text-white/80 line-clamp-1">
          {country.places.slice(0, 3).join(' · ')}
        </p>

        <div className="mt-3 pt-2.5 border-t border-white/20 flex items-center justify-between text-xs font-semibold text-white/90">
          <span className="truncate pr-2">{country.subtitle}</span>
          <ArrowRight className="size-3.5 shrink-0 text-sand transition-transform group-hover:translate-x-1" />
        </div>
      </div>
    </a>
  );
};
