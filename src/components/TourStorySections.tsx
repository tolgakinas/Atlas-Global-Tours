import React from 'react';
import { BedDouble, CalendarDays, ChevronDown, Compass, Footprints, MapPin, Share2, SlidersHorizontal, TrainFront, Users, Utensils } from 'lucide-react';
import type { Tour } from '../data/toursData';
import type { TourCardStory } from '../data/tourCardStories';
import { splitDayBody, type TourStory } from '../data/tourStories';
import { tourHeroAlt } from '../utils/imageAlt';
import { getTourFallbackImage } from '../utils/tourImageFallback';
import { ExperienceIcon } from './ExperienceIcon';

interface HeroProps {
  tour: Tour;
  route: TourCardStory['route'];
  isCompared: boolean;
  onCompare: () => void;
  onShare: () => void;
  onViewMap: () => void;
  /** Rating and "updated" facts, built by the page. */
  children?: React.ReactNode;
}

const heroButton =
  'inline-flex min-h-9 items-center gap-1.5 rounded-full border border-white/40 bg-ink/40 px-3.5 text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white cursor-pointer';

/** Full-width photo with the title on it, closed by the route from first to last night. */
export const TourStoryHero: React.FC<HeroProps> = ({ tour, route, isCompared, onCompare, onShare, onViewMap, children }) => {
  const meals = [
    [tour.meals_breakfasts, 'breakfast'],
    [tour.meals_lunches, 'lunch'],
    [tour.meals_dinners, 'dinner'],
  ] as const;
  const mealCount = meals.reduce((sum, [n]) => sum + (n || 0), 0);
  const facts = [
    { icon: CalendarDays, label: 'Length', value: `${tour.days} days, ${tour.nights} nights` },
    { icon: Users, label: 'Group', value: `Up to ${tour.max_pax || 10} guests` },
    { icon: Footprints, label: 'Pace', value: tour.difficulty },
    { icon: Utensils, label: 'Meals', value: mealCount ? `${mealCount} included` : 'Not included' },
  ];

  return (
    <section className="bg-ink text-white">
      <div className="relative flex flex-col justify-end overflow-hidden md:min-h-[42rem]">
        <img
          src={tour.hero_image || getTourFallbackImage(tour)}
          alt={tourHeroAlt(tour)}
          fetchPriority="high"
          referrerPolicy="no-referrer"
          onError={(e) => {
            const fallback = getTourFallbackImage(tour);
            if (!e.currentTarget.src.endsWith(fallback)) e.currentTarget.src = fallback;
          }}
          className="absolute inset-x-0 top-0 h-72 w-full object-cover object-[80%_center] md:h-full md:object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-72 bg-gradient-to-t from-ink to-ink/0 to-45% md:h-full md:from-10% md:to-65%"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 hidden bg-gradient-to-r from-ink/80 via-ink/45 via-45% to-ink/0 to-75% md:block"
        />
        <div className="container-page relative pb-10 pt-72 md:pt-56">
          <p className="eyebrow inline-flex items-center gap-1.5 text-sand">
            <MapPin className="size-3.5" aria-hidden="true" />
            {tour.place || tour.countries.join(', ')} small group tour
          </p>
          <h1 className="mt-3 max-w-4xl text-balance font-display text-[2rem] font-bold leading-[1.12] text-white sm:text-5xl lg:text-[3.5rem]">
            {tour.title}
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-white/90 sm:text-lg">{tour.summary}</p>

          <div className="mt-6 flex flex-wrap items-center gap-2">
            <button type="button" onClick={onViewMap} className={heroButton}>
              <Compass className="size-3.5" aria-hidden="true" /> Route map
            </button>
            <button type="button" onClick={onCompare} aria-pressed={isCompared} className={heroButton}>
              <SlidersHorizontal className="size-3.5" aria-hidden="true" /> {isCompared ? 'In comparison' : 'Compare'}
            </button>
            <button type="button" onClick={onShare} className={heroButton}>
              <Share2 className="size-3.5" aria-hidden="true" /> Share
            </button>
            {children}
          </div>

          <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-white/25 pt-6 sm:grid-cols-4">
            {facts.map(({ icon: Icon, label, value }) => (
              <div key={label} className="flex items-start gap-3">
                <Icon className="mt-0.5 size-5 shrink-0 text-sand" aria-hidden="true" />
                <div>
                  <dt className="text-xs text-white/75">{label}</dt>
                  <dd className="text-sm font-semibold text-white">{value}</dd>
                </div>
              </div>
            ))}
          </dl>
        </div>
      </div>

      <div className="border-t border-white/15">
        <div className="container-page py-6">
          <p className="flex items-center gap-2 text-xs text-white/75">
            <TrainFront className="size-4 text-sand" aria-hidden="true" />
            Your route, and the nights in each place
          </p>
          <ol className="mt-4 flex">
            {route.map((stop, i) => (
              <li key={stop.place} className="relative min-w-0 flex-1">
                {i < route.length - 1 && (
                  <span aria-hidden="true" className="absolute left-3 right-0 top-[5px] h-px bg-sand/60" />
                )}
                <span aria-hidden="true" className="relative block size-[11px] rounded-full bg-sand ring-4 ring-ink" />
                <span className="mt-3 block font-display text-[0.8rem] font-bold text-white sm:text-lg">{stop.place}</span>
                <span className="block text-[0.6875rem] text-white/75 tabular-nums sm:text-xs">
                  {stop.nights} {stop.nights === 1 ? 'night' : 'nights'}
                </span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
};

/** The things travelers do themselves. Each one opens its day in the itinerary. */
export const TourExperiences: React.FC<{ story: TourStory; onOpenDay: (day: number) => void }> = ({ story, onOpenDay }) => (
  <section id="experiences-section" className="mt-12">
    <h2 className="font-display text-2xl font-bold text-foreground sm:text-3xl">{story.experiencesTitle}</h2>
    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{story.experiencesIntro}</p>
    <ul className="mt-6 grid gap-x-5 gap-y-8 sm:grid-cols-6">
      {story.experiences.map((x, i) => (
        <li key={x.title} className={`group relative ${i < 2 ? 'sm:col-span-3' : 'sm:col-span-2'}`}>
          <div className={`relative overflow-hidden rounded-xl bg-muted ${i < 2 ? 'aspect-[3/2]' : 'aspect-[3/2] sm:aspect-[4/5]'}`}>
            <img
              src={x.image}
              alt={x.alt}
              loading="lazy"
              className={`size-full object-cover transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transform-none ${
                x.icon === 'mountain' ? 'object-[76%_center]' : ''
              }`}
            />
          </div>
          <span className="relative -mt-6 ml-4 flex size-12 items-center justify-center rounded-full border-4 border-background bg-ink text-sand">
            <ExperienceIcon name={x.icon} className="size-5" />
          </span>
          <h3 className="mt-2 font-display text-lg font-bold leading-snug text-ink">
            <button
              type="button"
              onClick={() => onOpenDay(x.day)}
              className="text-left transition-colors after:absolute after:inset-0 after:content-[''] group-hover:text-primary cursor-pointer"
            >
              {x.title}
            </button>
          </h3>
          <p className="mt-0.5 text-xs font-semibold text-primary">
            {x.place}, day {x.day}
          </p>
          <p className="mt-2 text-sm leading-relaxed text-foreground/80">{x.text}</p>
        </li>
      ))}
    </ul>
  </section>
);

interface DayProps {
  day: NonNullable<Tour['daysList']>[number];
  story: TourStory;
  isOpen: boolean;
  isHighlighted: boolean;
  onToggle: () => void;
  onShowOnMap: () => void;
}

/** One itinerary day: photo and place in the header; meals, hotel and experiences set apart below. */
export const TourStoryDay: React.FC<DayProps> = ({ day, story, isOpen, isHighlighted, onToggle, onShowOnMap }) => {
  const photo = story.days[day.day_number];
  const { paragraphs, meals, stay } = splitDayBody(day.body);
  const experiences = story.experiences.filter((x) => x.day === day.day_number);
  const bodyId = `itinerary-day-${day.day_number}-body`;

  return (
    <div
      id={`itinerary-day-${day.day_number}`}
      className={`overflow-hidden rounded-xl border bg-card transition-colors ${
        isHighlighted ? 'border-primary ring-1 ring-primary' : isOpen ? 'border-primary/40' : 'border-border hover:border-primary/40'
      }`}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        aria-controls={bodyId}
        className="group flex w-full items-center gap-4 p-3 text-left cursor-pointer"
      >
        {photo && (
          <img
            src={photo.image}
            alt=""
            loading="lazy"
            className="h-16 w-20 shrink-0 rounded-lg object-cover sm:h-[4.5rem] sm:w-28"
          />
        )}
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-semibold text-primary">
            Day {day.day_number}
            {photo && <span className="font-normal text-muted-foreground">, {photo.place}</span>}
          </span>
          <span className="mt-0.5 block font-display text-base font-bold leading-snug text-ink transition-colors group-hover:text-primary sm:text-lg">
            {day.title}
          </span>
        </span>
        {experiences.length > 0 && (
          <span className="hidden shrink-0 gap-1.5 sm:flex">
            {experiences.map((x) => (
              <span key={x.title} title={x.title} className="flex size-8 items-center justify-center rounded-full bg-ink text-sand">
                <ExperienceIcon name={x.icon} className="size-4" />
              </span>
            ))}
          </span>
        )}
        <ChevronDown
          aria-hidden="true"
          className={`mr-1 size-5 shrink-0 text-muted-foreground transition-transform ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>

      {isOpen && (
        <div id={bodyId}>
          {photo && <img src={photo.image} alt={photo.alt} loading="lazy" className="aspect-[2/1] w-full object-cover" />}
          <div className="space-y-3 p-5 text-[0.9375rem] leading-relaxed text-foreground/85 sm:p-6">
            {paragraphs.map((text) => (
              <p key={text}>{text}</p>
            ))}
          </div>
          <dl className="mx-5 grid gap-4 border-t border-border py-5 text-sm sm:mx-6 sm:grid-cols-2">
            {meals && (
              <div className="flex gap-3">
                <Utensils className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                <div>
                  <dt className="text-xs text-muted-foreground">Meals included</dt>
                  <dd className="font-semibold text-ink">{meals}</dd>
                </div>
              </div>
            )}
            {stay && (
              <div className="flex gap-3">
                <BedDouble className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                <div>
                  <dt className="text-xs text-muted-foreground">Overnight</dt>
                  <dd className="font-semibold text-ink">{stay}</dd>
                </div>
              </div>
            )}
          </dl>
          <div className="px-5 pb-5 sm:px-6">
            <button
              type="button"
              onClick={onShowOnMap}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline cursor-pointer"
            >
              <MapPin className="size-4" aria-hidden="true" /> Show day {day.day_number} on the map
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
