import React from 'react';
import { useTours } from '../context/ToursContext';
import { ABOUT_SOCIAL } from '../data/aboutContent';
import {
  FacebookIcon,
  InstagramIcon,
  LinkedInIcon,
  PinterestIcon,
  TikTokIcon,
  WhatsAppIcon,
  XIcon,
  YouTubeIcon,
} from './Footer';

/** Every Atlas channel, with the same addresses as the footer. */
export const SocialLinksCard: React.FC = () => {
  const { siteContent } = useTours();
  const channels = [
    { name: 'Instagram', Icon: InstagramIcon, color: 'bg-gradient-to-tr from-[#f09433] via-[#dc2743] to-[#bc1888]', url: siteContent.instagramUrl || 'https://instagram.com/atlasglobaltours' },
    { name: 'Facebook', Icon: FacebookIcon, color: 'bg-[#1877F2]', url: siteContent.facebookUrl || 'https://facebook.com/atlasglobaltours' },
    { name: 'TikTok', Icon: TikTokIcon, color: 'bg-black', url: siteContent.tiktokUrl || 'https://www.tiktok.com/@atlasglobaltours' },
    { name: 'YouTube', Icon: YouTubeIcon, color: 'bg-[#FF0000]', url: siteContent.youtubeUrl || 'https://youtube.com/@atlasglobaltours' },
    { name: 'LinkedIn', Icon: LinkedInIcon, color: 'bg-[#0A66C2]', url: siteContent.linkedinUrl || 'https://www.linkedin.com/company/atlas-global-tours' },
    { name: 'Pinterest', Icon: PinterestIcon, color: 'bg-[#E60023]', url: siteContent.pinterestUrl || 'https://www.pinterest.com/atlasglobaltours' },
    { name: 'X', Icon: XIcon, color: 'bg-black', url: siteContent.xUrl || 'https://x.com/atlasglobaltours' },
    { name: 'WhatsApp', Icon: WhatsAppIcon, color: 'bg-[#128C7E]', url: siteContent.whatsappUrl || 'https://wa.me/15055816707' },
  ];

  return (
    <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
      <p className="eyebrow text-primary text-[0.6875rem]">{ABOUT_SOCIAL.eyebrow}</p>
      <h3 className="mt-1.5 font-display text-lg font-bold text-foreground">{ABOUT_SOCIAL.heading}</h3>
      <p className="mt-1.5 text-xs sm:text-sm text-muted-foreground leading-relaxed">{ABOUT_SOCIAL.text}</p>
      <ul className="mt-5 grid grid-cols-2 gap-2.5">
        {channels.map(({ name, Icon, color, url }) => (
          <li key={name}>
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={name === 'WhatsApp' ? 'Chat with Atlas Global Tours on WhatsApp' : `Follow Atlas Global Tours on ${name}`}
              className="flex min-h-12 items-center gap-2 sm:gap-3 rounded-lg border border-border px-2 sm:px-2.5 py-2 text-[0.8125rem] sm:text-sm font-semibold text-foreground transition-colors hover:border-primary/40 hover:bg-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <span className={`flex size-8 shrink-0 items-center justify-center rounded-md text-white ${color}`}>
                <Icon className="size-4" />
              </span>
              {name}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
};
