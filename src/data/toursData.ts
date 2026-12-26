// Auto-extracted authentic data for Atlas Global Tours
import { withAvailableImages } from '../utils/availableTourImages';

export interface TourDay {
  id: string;
  tour_id: string;
  day_number: number;
  title: string;
  body: string;
}

export interface TourDeparture {
  /** Set by withSale() while this date is on sale: the price before it. */
  original_price_cents?: number;
  id: string;
  tour_id: string;
  start_date: string;
  end_date: string;
  price_cents: number;
  deposit_cents: number;
  capacity: number;
  seats_booked: number;
  status: string;
  season_label?: string;
  start_time?: string;
  departure_time?: string;
  created_at?: string;
  [key: string]: any;
}

export type RoomType = 'single' | 'double' | 'twin';

export interface RoomingSelection {
  travelerIndex: number;
  roomType: RoomType;
  label?: string;
}

export interface RoomPolicyNotes {
  double?: string;
  twin?: string;
  single?: string;
}

export interface Tour {
  continent?: "Europe" | "Asia" | "Africa";
  region?: string;
  place?: string;
  id: string;
  slug: string;
  title: string;
  code: string | null;
  summary: string;
  description: string;
  hero_image: string;
  gallery: string[];
  days: number;
  nights: number;
  price_cents: number;
  /** Set when the tour is on sale: the price before the discount, shown struck through. */
  original_price_cents?: number;
  deposit_cents: number;
  currency: string;
  min_pax: number;
  max_pax: number;
  difficulty: string;
  themes: string[];
  countries: string[];
  includes: string[];
  excludes: string[];
  adventure_level: number;
  culture_level: number;
  relaxation_level: number;
  is_featured: boolean;
  is_published: boolean;
  tour_type: "day" | "multi_day";
  duration_hours: number | null;
  meeting_point: string | null;
  activity_level: string | null;
  travel_style: string | null;
  best_time: string | null;
  meals_breakfasts: number | null;
  meals_lunches: number | null;
  meals_dinners: number | null;
  single_supplement_percent?: number; // Default 15%
  single_supplement_cents?: number | null; // Optional flat surcharge
  double_room_supplement_percent?: number; // Default 0%
  twin_room_supplement_percent?: number; // Default 0%
  room_policy_notes?: RoomPolicyNotes;
  daysList: TourDay[];
  departure_days?: string;
  departure_time?: string;
  departuresList: TourDeparture[];
  created_at?: string;
  updated_at?: string;
  [key: string]: any;
}


const DAY_TOUR_OPERATING_WEEKDAYS: Record<string, number[]> = {
  "istanbul-small-group-city-and-secret-streets-tour-with-guide": [
    0,
    2,
    3,
    4,
    5,
    6
  ],
  "istanbul-topkapi-palace-and-harem-guided-tour": [
    0,
    2,
    3,
    4,
    5,
    6
  ],
  "istanbul-kick-start-tour-first-time-visitor-essentials": [
    0,
    2,
    3,
    4,
    5,
    6
  ],
  "topkapi-palace-with-harem-blue-mosque-guided-tour": [
    0,
    2,
    3,
    4,
    5,
    6
  ],
  "multi-cultural-istanbul-galata-tower-fener-and-balat-golden-horn-by-ferry": [
    0,
    2,
    3,
    4,
    5,
    6
  ],
  "best-of-istanbul-basilica-cistern-blue-mosque-grand-bazaar": [
    0,
    2,
    3,
    4,
    5,
    6
  ],
  "istanbul-modern-city-walking-taksim-to-galata-with-secret-passages": [
    0,
    2,
    3,
    4,
    5,
    6
  ],
  "byzantium-hagia-sophia-and-basilica-cistern-shared-tour": [
    0,
    2,
    3,
    4,
    5,
    6
  ],
  "sunrise-walking-tour-of-istanbul-with-traditional-breakfast": [
    0,
    2,
    3,
    4,
    5,
    6
  ],
  "cairo-old-town-walking-tour-with-local-guide": [
    0,
    1,
    2,
    3,
    4,
    5,
    6
  ],
  "pure-ephesus-shore-excursion-avoid-the-carpet-leather-factory-stops": [
    0,
    1,
    3,
    4,
    5,
    6
  ]
};

export function getTodayIsoDate(referenceNow: Date = new Date()): string {
  const y = referenceNow.getFullYear();
  const m = String(referenceNow.getMonth() + 1).padStart(2, '0');
  const d = String(referenceNow.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isPastDepartureDate(
  dateStr?: string | null,
  referenceNow: Date = new Date()
): boolean {
  if (!dateStr || typeof dateStr !== 'string') return false;
  const trimmed = dateStr.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return false;
  return trimmed < getTodayIsoDate(referenceNow);
}

export function filterUpcomingDepartures(
  departures?: TourDeparture[] | null,
  referenceNow: Date = new Date()
): TourDeparture[] {
  if (!Array.isArray(departures)) return [];
  const todayIso = getTodayIsoDate(referenceNow);
  return departures.filter(
    (dep) => dep && typeof dep.start_date === 'string' && dep.start_date.trim() >= todayIso
  );
}

function buildDayTourDeparturesThrough2028(tour: Tour): TourDeparture[] {
  const allowed = new Set(DAY_TOUR_OPERATING_WEEKDAYS[tour.slug] || [0, 1, 2, 3, 4, 5, 6]);
  const now = new Date();
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const startWindow = Math.max(Date.UTC(2026, 10, 24), todayUtc);
  const endWindow = Date.UTC(2028, 11, 31);   // 2028-12-31
  const priceCents = tour.price_cents;
  const depositCents = tour.deposit_cents || Math.round(priceCents * 0.2);
  const slugKey = tour.slug.slice(0, 16).replace(/[^a-z0-9]+/g, '');
  const list: TourDeparture[] = [];

  for (let ts = startWindow; ts <= endWindow; ts += 86400000) {
    const d = new Date(ts);
    if (!allowed.has(d.getUTCDay())) continue;
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    const dateStr = `${y}-${m}-${day}`;

    list.push({
      id: `dep-day-${slugKey}-${dateStr}`,
      tour_id: tour.id,
      start_date: dateStr,
      end_date: dateStr,
      price_cents: priceCents,
      deposit_cents: depositCents,
      capacity: 10,
      seats_booked: 0,
      status: 'guaranteed',
      created_at: '2026-11-23T00:00:00.000Z',
    });
  }

  return list;
}

/**
 * Regular departures are stored as runs (first date, how many, how many days
 * apart) instead of one object per date, which keeps this file and the site's
 * download small. A run expands to departures with ids `${idPrefix}${start_date}`.
 * Irregular departures are stored as plain TourDeparture objects.
 */
interface DepartureRun extends Omit<TourDeparture, 'id' | 'start_date' | 'end_date'> {
  run: { first: string; count: number; everyDays: number; lengthDays: number; idPrefix: string };
}
type DepartureEntry = TourDeparture | DepartureRun;

const DAY_MS = 86400000;
const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export function expandDepartureRuns(entries: DepartureEntry[]): TourDeparture[] {
  const list: TourDeparture[] = [];
  for (const entry of entries) {
    if (!('run' in entry)) {
      list.push(entry);
      continue;
    }
    const { run, ...fields } = entry;
    const first = Date.parse(`${run.first}T00:00:00Z`);
    for (let i = 0; i < run.count; i++) {
      const start = first + i * run.everyDays * DAY_MS;
      const start_date = isoDay(start);
      list.push({
        id: `${run.idPrefix}${start_date}`,
        tour_id: fields.tour_id,
        start_date,
        end_date: isoDay(start + run.lengthDays * DAY_MS),
        ...fields,
      } as TourDeparture);
    }
  }
  return list;
}

type RawTour = Omit<Tour, 'departuresList'> & { departuresList?: TourDeparture[]; departureRuns?: DepartureEntry[] };

export const RAW_TOURS_DATA: RawTour[] = [
  {
    "id": "077e0f0b-dc14-4b41-818a-16c39669bf40",
    "slug": "istanbul-small-group-city-and-secret-streets-tour-with-guide",
    "title": "Istanbul Small-Group City and Secret Streets Tour with Guide",
    "code": "ISS",
    "summary": "Learn about the city’s Byzantine and Ottoman history from an English-speaking guide. Pass by Hagia Sophia, the Hippodrome, the Blue Mosque and the Spice Bazaar. On this tour, learn about the attractions, but not venture inside.",
    "description": "The former capital of the Ottoman Empire, Istanbul is a vibrant city filled with magnificent architecture and a rich history as the bridge between east and west. Perfect for first-time visitors, this in-depth guided walking tour covers the main attractions while also venturing to hard-to-find secret spots. Leave the navigation to your guide, who also provides illuminating commentary.\n\nAfter meeting your guide at Sultanahmet Square, head off on a scenic stroll through one of the world’s most spectacular cities. Your guide will tell stories from the heyday of Byzantine and Ottoman rule as you wander the picturesque streets. This tour aims to give you an overview of the city, its historic attractions, museums, local arts and traditions etc.",
    "hero_image": "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/03/beautiful-new-mosque-fatih-mosque-in-istanbul-tur-2026-01-07-07-30-27-utc-scaled.jpeg",
    "gallery": [
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/03/beautiful-new-mosque-fatih-mosque-in-istanbul-tur-2026-01-07-07-30-27-utc-scaled.jpeg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/03/blue-mosque-sultan-ahmet-mosque-and-cupolas-seen-2026-01-05-00-45-24-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/03/maiden-tower-kiz-kulesi-istanbul-turkey-2026-01-09-07-56-05-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/03/istanbul-view-on-the-bosphorus-with-a-ship-yacht-s-2026-01-06-09-21-16-utc-scaled.jpg"
    ],
    "days": 1,
    "nights": 0,
    "price_cents": 6000,
    "deposit_cents": 6000,
    "currency": "EUR",
    "min_pax": 1,
    "max_pax": 10,
    "difficulty": "Easy",
    "themes": [
      "Istanbul",
      "Culture",
      "Walking Tour",
      "Heritage"
    ],
    "region": "Istanbul & Marmara",
    "continent": "Europe",
    "place": "Istanbul - Old Town & Sultanahmet",
    "countries": [
      "Türkiye"
    ],
    "includes": [
      "Professional, officially licensed English-speaking tour guide",
      "Small-group or private tour (depending on option chosen)"
    ],
    "excludes": [
      "Gratuities (Recommended)",
      "Hotel pickup and drop-off"
    ],
    "adventure_level": 3,
    "culture_level": 4,
    "relaxation_level": 3,
    "is_featured": false,
    "is_published": true,
    "created_at": "2026-08-21T18:54:49.014058+00:00",
    "updated_at": "2026-11-23T00:00:00.000Z",
    "tour_type": "day",
    "duration_hours": 5,
    "meeting_point": "Foodie-ist Cafe and Brasserie",
    "activity_level": "3 - Active",
    "travel_style": "Spotlight",
    "best_time": "Apr–Jun & Sep–Oct",
    "meals_breakfasts": 0,
    "meals_lunches": 0,
    "meals_dinners": 0,
    "daysList": [
      {
        "id": "9d57339f-9ca6-44c2-98c8-11c41b1a827e",
        "tour_id": "077e0f0b-dc14-4b41-818a-16c39669bf40",
        "day_number": 1,
        "title": "Basilica Cistern (seen from outside)",
        "body": "This spacious Roman built cistern shows off impressive Roman engineering was commissioned by Emperor Justinian and built in 532. The largest surviving Byzantine cistern in İstanbul has been backdrop for many movies over time. Its cavernous depths make a great retreat on hot summer days."
      },
      {
        "id": "36afa68a-4a99-4d96-9a2b-db00ff6e97b2",
        "tour_id": "077e0f0b-dc14-4b41-818a-16c39669bf40",
        "day_number": 2,
        "title": "Caferaga Medresesi",
        "body": "The Caferağa Medresseh is a former medrese and now recognised as an important centre of Turkish classical arts where traditional Turkish handicrafts such as calligraphy, ceramics, jewelry and so forth are taught, made and sold."
      },
      {
        "id": "ac4093d9-2bdc-4589-a623-c580c5488159",
        "tour_id": "077e0f0b-dc14-4b41-818a-16c39669bf40",
        "day_number": 3,
        "title": "Sogukcesme Sokak",
        "body": "This is a small street with beautiful historic houses which are leaning against the wall of Topkapi Palace."
      },
      {
        "id": "bd3c1a19-356d-43d1-b245-51b64f79275a",
        "tour_id": "077e0f0b-dc14-4b41-818a-16c39669bf40",
        "day_number": 4,
        "title": "Hagia Sophia Mosque (seen from outside)",
        "body": "Began its life as a church in 532 AD, converted into a mosque after the Ottoman conquest of Constantinople in 1453, a museum from 1935 and a mosque again since 2020. By general consensus, it is the most important Byzantine structure and one of the world’s great monuments built under the direction of the Byzantine emperor Justinian I. Part of the UNESCO World Heritage site in Istanbul and famous for its lofty interior, stunning surviving mosaics and the massive dome..."
      },
      {
        "id": "07b3a272-3137-47bc-ba0f-0c5571824aaa",
        "tour_id": "077e0f0b-dc14-4b41-818a-16c39669bf40",
        "day_number": 5,
        "title": "Topkapi Palace (seen from outside)",
        "body": "Imperial residence of Ottoman sultans is the subject of more colorful stories than most of the world's museums put together. Libidinous sultans, ambitious courtiers, beautiful concubines and scheming eunuchs lived and worked here between the 15th and 19th centuries when it was the court of the Ottoman empire. About 24 sultans ruled from the Topkapı Palace for nearly four centuries during the Ottoman Empire's 600-year reign"
      },
      {
        "id": "90a0fdc2-6bc7-438b-b5bd-14aef761e129",
        "tour_id": "077e0f0b-dc14-4b41-818a-16c39669bf40",
        "day_number": 6,
        "title": "Sultanahmet Square",
        "body": "\"Sultan Ahmet Center\", the heart of the \"Old City\" from where the Byzantine and Ottoman Empires were ruled. This beautiful square and a great place to make a stop, relax and take photos of Hagia Sophia and the Blue Mosque."
      },
      {
        "id": "badc2e1c-1b9e-4d14-99d9-7aca81a3825c",
        "tour_id": "077e0f0b-dc14-4b41-818a-16c39669bf40",
        "day_number": 7,
        "title": "Sultanahmet (Blue) Mosque (seen from outside)",
        "body": "Sultan Ahmed Mosque, known as the Blue Mosque by many tourists because of its bluish interior decoration( blue tiles surrounding the walls of interior design), is the most important mosque of Istanbul standing next to the Byzantine Hippodrome in the old city center.."
      },
      {
        "id": "72324f97-58f6-44a0-954e-e680e61d90d9",
        "tour_id": "077e0f0b-dc14-4b41-818a-16c39669bf40",
        "day_number": 8,
        "title": "Hippodrome",
        "body": "Go to the former Hippodrome of Byzantine chariot races, see the ruins and hear the stories behind the scene"
      },
      {
        "id": "3c5fde1f-4c3c-49a5-b3bf-753bfb992bd3",
        "tour_id": "077e0f0b-dc14-4b41-818a-16c39669bf40",
        "day_number": 9,
        "title": "German Fountain",
        "body": "Constructed as a present from German Emperor Wilhelm II in 1898, it represents one of the most beautiful monuments in Istanbul."
      },
      {
        "id": "c8d05eed-6314-43de-9500-768dfe487116",
        "tour_id": "077e0f0b-dc14-4b41-818a-16c39669bf40",
        "day_number": 10,
        "title": "Serpentine Column",
        "body": "Also known as the Serpentine Column, Plataean Tripod or Delphi Tripod, is an ancient bronze column at the Hippodrome of Constantinople (known as Atmeydanı \"Horse Square\" in the Ottoman period). It is part of an ancient Greek sacrificial tripod, originally in Delphi and relocated to Constantinople by Constantine the Great in 324."
      },
      {
        "id": "ad37884d-fd6a-4b7e-920a-78cb97395820",
        "tour_id": "077e0f0b-dc14-4b41-818a-16c39669bf40",
        "day_number": 11,
        "title": "Walled Obelisk",
        "body": "The Walled Obelisk or Masonry Obelisk (Turkish: Örme Dikilitaş) is a Roman monument in the form of an obelisk. It is situated at the southern end of the ancient chariot-racing track of Constantinople's central barrier, beside the Obelisk of Theodosius and the Serpentine Column."
      },
      {
        "id": "54e50414-ba14-4167-819d-6c30df1b5db7",
        "tour_id": "077e0f0b-dc14-4b41-818a-16c39669bf40",
        "day_number": 12,
        "title": "Tahtakale District",
        "body": "\"Shop till you drop\" in Tahtakale, a sub-district of Istanbul's Eminönü, where you can find anything and everything you are looking for, all for resonable prices."
      },
      {
        "id": "66b7f7ea-d577-487f-a213-880e7c3b7d0d",
        "tour_id": "077e0f0b-dc14-4b41-818a-16c39669bf40",
        "day_number": 13,
        "title": "Misir Carsisi (Spice Market)",
        "body": "No visit to Istanbul is complete without stopping by the atmospheric Spice Bazaar with roots dating back to 1660, this is one Istanbul's most famous bazaars. Vividly coloured spices are displayed alongside jewel-like lokum (Turkish delight) at this Ottoman-era marketplace, providing eye candy for the thousands of tourists and locals who make their way here every day. Stalls also sell caviar, dried herbs, honey, nuts and dried fruits."
      }
    ],
    "departuresList": [],
    "departure_days": "6 Days a Week"
  },
  {
    "id": "2dbca466-5ce7-49c7-87b8-5da9cb265037",
    "slug": "istanbul-topkapi-palace-and-harem-guided-tour",
    "title": "Istanbul Topkapı Palace and Harem Guided Tour",
    "code": "TKP",
    "summary": "Embark on an unforgettable journey through Istanbul's rich history with your experienced tour guide on the Topkapi Palace tour.",
    "description": "Embark on an unforgettable journey through Istanbul's rich history with your experienced tour guide on the Topkapi Palace tour. Specialist guide’s expertise illuminates the intricate architecture of the palace and adds an extra layer of intrigue to its family (called as Harem) section, especially with the inclusion of the harem. \n\nWander through the majestic halls, hear captivating tales of its construction and cultural significance, bringing its history to life before your eyes. Overall, small group guidance transforms this tour into a captivating journey through Istanbul's heritage, leaving you with memories to cherish for a lifetime.\n\n• Make the most of your time by skipping the line with your guide's assistance\n• Delve into the fascinating history of the palace and see its priceless treasures\n• Enter the Harem and get an inside peak of the Ottoman sultans' private lives\n• Be in awe of stunning architecture, colorful tilework, and intricate designs",
    "hero_image": "https://bokun.s3.amazonaws.com/69a37f71-d2fe-490c-b49c-c9899bf68671.jpg",
    "gallery": [
      "https://bokun.s3.amazonaws.com/69a37f71-d2fe-490c-b49c-c9899bf68671.jpg",
      "https://bokun.s3.amazonaws.com/31386cee-1f34-4861-b95d-311c5598f38f.jpg",
      "https://bokun.s3.amazonaws.com/c420751d-6771-475e-bbe9-bfd6ccbbdcc9.jpg",
      "https://bokun.s3.amazonaws.com/26edb18d-eb3a-4b48-979f-26e7257ca024.jpg",
      "https://bokun.s3.amazonaws.com/f15191b2-f1d6-4145-8c20-2315523a9b01.jpg",
      "https://bokun.s3.amazonaws.com/9e6d413c-18d2-4a77-aad3-b9457cafd3d5.jpg",
      "/images/tours/topkapi/palace-from-bosphorus.webp",
      "https://bokun.s3.amazonaws.com/4c244861-632d-4ea6-9882-ebb367e815b3.jpg",
      "/images/tours/topkapi/harem-dome.webp",
      "https://bokun.s3.amazonaws.com/98c8cdd1-8314-4c9f-8070-d843e5c33ba7.jpg",
      "https://bokun.s3.amazonaws.com/be10568c-af6b-484e-80d1-e6fd0032cf4a.jpg",
      "https://bokun.s3.amazonaws.com/6bbac609-1219-46cf-8120-782fd9f643ea.jpg",
      "https://bokun.s3.amazonaws.com/315c9c84-03c4-48b8-9ff0-2cd2050caa62.jpg",
      "https://bokun.s3.amazonaws.com/db62d833-7f45-4855-a02c-a67f424fdd64.jpg",
      "https://bokun.s3.amazonaws.com/6998a37e-b6da-4f56-8032-5dcf12be32c8.jpg",
      "https://bokun.s3.amazonaws.com/2683b411-c3b6-4df7-8e61-78b96d7bda8a.jpg",
      "/images/tours/topkapi/palace-from-galata.webp",
      "/images/tours/topkapi/window-room.webp",
      "/images/tours/topkapi/iznik-tiles.webp",
      "/images/tours/topkapi/tower-of-justice.webp",
      "/images/tours/topkapi/imperial-hall.webp",
      "/images/tours/topkapi/seraglio-point-ships.webp",
      "/images/tours/topkapi/seraglio-point-sunset.webp"
    ],
    "days": 1,
    "nights": 0,
    "price_cents": 3600,
    "deposit_cents": 3600,
    "currency": "EUR",
    "min_pax": 1,
    "max_pax": 10,
    "difficulty": "Easy",
    "themes": [
      "Istanbul",
      "Ottoman History",
      "Palace & Architecture"
    ],
    "region": "Istanbul & Marmara",
    "continent": "Europe",
    "place": "Istanbul - Topkapı Palace",
    "countries": [
      "Türkiye"
    ],
    "includes": [
      "Small Group",
      "Professional, officially licensed English-speaking tour guide",
      "Topkapi Palace and Harem entry tickets (*if all-inclusive option selected)"
    ],
    "excludes": [
      "Hotel pickup and drop-off",
      "Gratitudes",
      "Minimum age of passengers is: 13"
    ],
    "adventure_level": 3,
    "culture_level": 4,
    "relaxation_level": 3,
    "is_featured": false,
    "is_published": true,
    "created_at": "2026-08-21T18:54:50.252192+00:00",
    "updated_at": "2026-11-23T00:00:00.000Z",
    "tour_type": "day",
    "duration_hours": 2,
    "meeting_point": "Foodie-Ist Cafe And Brasserie",
    "activity_level": "3 - Active",
    "travel_style": "Spotlight",
    "best_time": "Apr–Jun & Sep–Oct",
    "meals_breakfasts": 0,
    "meals_lunches": 0,
    "meals_dinners": 0,
    "daysList": [
      {
        "id": "0fbd223a-fd31-43fa-9bbf-b38b9561a31e",
        "tour_id": "2dbca466-5ce7-49c7-87b8-5da9cb265037",
        "day_number": 1,
        "title": "Caferağa Medresesi",
        "body": "An open courtyard set up with tables and lined with craft workshops and rooms displaying ceramics, jewelry, and works of art."
      },
      {
        "id": "99c04117-c382-47c4-916a-bec323e61731",
        "tour_id": "2dbca466-5ce7-49c7-87b8-5da9cb265037",
        "day_number": 2,
        "title": "Soğukçesme Sokak",
        "body": "This is a small street with beautiful historic houses which are leaning against the wall of Topkapi Palace. Sogukcesme means, the cold fountain in English and street is named after the fountain situated at its end."
      },
      {
        "id": "6ea51929-1718-411c-978e-5a0ea67c7e17",
        "tour_id": "2dbca466-5ce7-49c7-87b8-5da9cb265037",
        "day_number": 3,
        "title": "Gülhane Park",
        "body": "Gülhane Park (\"Rosehouse Park\") is a historical urban park is adjacent to and on the grounds of the Topkapı Palace. The south entrance of the park sports one of the larger gates of the palace. It is the oldest and one of the most expansive public parks in Istanbul."
      },
      {
        "id": "4f26f9cf-372e-49a7-b25f-3fcebe5b96a3",
        "tour_id": "2dbca466-5ce7-49c7-87b8-5da9cb265037",
        "day_number": 4,
        "title": "Hagia Irine",
        "body": "Hagia Irene sometimes known also as Saint Irene, is an Eastern Orthodox church located in the outer courtyard of Topkapı Palace in Istanbul. It is the oldest known church structure in the city and one of the only Byzantine churches in Istanbul that was never converted into a mosque, as it was used as an arsenal for storing weapons until the 19th century"
      },
      {
        "id": "0945bdee-985b-4f91-a8b3-73ebde5231c2",
        "tour_id": "2dbca466-5ce7-49c7-87b8-5da9cb265037",
        "day_number": 5,
        "title": "Topkapı Palace",
        "body": "Topkapı Palace was the seat of Ottoman Empire more than 380 years where 24 of 36 Sultans lived and ruled their land. The palace was transformed into a museum in 1924 and now one of Turkey’s richest museums with its permanent and temporary exhibition halls. Buildings and courtyards, including a treasury, apartments, bathhouses, harems, and an armoury, holy relics section, not to mention imperial halls, kitchens and royal chambers that make a visit into Topkapi’s inner walls one of the world’s great wonders. Treasures within include 13th-century Japanese porcelain, weaponry used by the Ottoman army, 86 carat 4th biggest diamond of its kind and world famous Topkapi Dagger any many more.."
      },
      {
        "id": "a319c9b7-85a2-471d-b1a5-7529aac376ca",
        "tour_id": "2dbca466-5ce7-49c7-87b8-5da9cb265037",
        "day_number": 6,
        "title": "Topkapı Palace Harem Section",
        "body": "Witness and learn about the intricate architecture of the palace and be intrigued by the Harem, once the private quarters of the sultans and their families."
      }
    ],
    "departuresList": [],
    "departure_days": "6 Days a Week"
  },
  {
    "id": "3233b4a0-3efd-4698-82e4-919426d74f2f",
    "slug": "istanbul-kick-start-tour-first-time-visitor-essentials",
    "title": "Istanbul Kick-Start Tour: First-Time Visitor Essentials",
    "code": "KST",
    "summary": "Just arrived in Istanbul? Join the 2-hour Kick Start Tour to explore key sites, get local tips, and learn about the city’s culture. End at the famous Puding Shop to relax and plan your trip. Perfect for first-time visitors!",
    "description": "Just arrived in Istanbul? Start your trip on the right foot with the Istanbul Kick Start Tour — a friendly 2-hour walking orientation designed for first-time visitors. You’ll discover the heart of the historic peninsula while learning everything you need to navigate, enjoy, and understand this complex and beautiful city.\n\nThis is more than a walking tour — it’s your personal Istanbul briefing. Your local expert will share tips on transportation, customs, safety, language, and food, while giving you a brief historical overview of key landmarks like Hagia Sophia and the Blue Mosque (from the outside). By the end, you’ll feel like you belong here.\n\nWe finish the tour at the legendary Puding Shop (Lale Restaurant) — a 1960s traveler hub once loved by overland backpackers and Beat Generation writers — where you can rest, eat, and plan the rest of your journey with confidence.",
    "hero_image": "https://bokun.s3.amazonaws.com/871c289b-179c-45ee-ba65-553c115e6c05.jpg",
    "gallery": [
      "https://bokun.s3.amazonaws.com/871c289b-179c-45ee-ba65-553c115e6c05.jpg",
      "https://bokun.s3.amazonaws.com/0bb788b1-16b2-431e-bd48-a41e12d8019c.jpg",
      "https://bokun.s3.amazonaws.com/712fd7e0-1bd9-48cd-9863-9a3c406dff3b.jpg",
      "https://bokun.s3.amazonaws.com/128e5050-9b5b-4b94-93bb-8f95eb04d3fe.jpg",
      "https://bokun.s3.amazonaws.com/b0ab3d61-3e9a-4bff-bd67-872d9b6c96e0.jpg",
      "https://bokun.s3.amazonaws.com/8dcc85ba-9adf-4068-8be1-593776a99997.jpg"
    ],
    "days": 1,
    "nights": 0,
    "price_cents": 5000,
    "deposit_cents": 5000,
    "currency": "EUR",
    "min_pax": 1,
    "max_pax": 10,
    "difficulty": "Easy",
    "themes": [
      "Istanbul",
      "Essential Highlights",
      "First-Time Visitors"
    ],
    "region": "Istanbul & Marmara",
    "continent": "Europe",
    "place": "Istanbul - Highlights & Essentials",
    "countries": [
      "Türkiye"
    ],
    "includes": [
      "Friendly, officially licensed local guide with insider tips",
      "Walking orientation with live Q&A",
      "Overview of historical and modern Istanbul",
      "End-of-tour local advice over tea (optional)",
      "City Map"
    ],
    "excludes": [
      "Entrance to any monuments (exterior visit only)",
      "Food or drinks at the Puding Shop",
      "Transportation or public transit tickets",
      "Gratuities (recommended)"
    ],
    "adventure_level": 3,
    "culture_level": 4,
    "relaxation_level": 3,
    "is_featured": false,
    "is_published": true,
    "created_at": "2026-08-21T18:54:48.228392+00:00",
    "updated_at": "2026-11-23T00:00:00.000Z",
    "tour_type": "day",
    "duration_hours": 2,
    "meeting_point": "1207 Hotel & Cafe, No:74 At Meydanı Cd, Fatih",
    "activity_level": "3 - Active",
    "travel_style": "Spotlight",
    "best_time": "Apr–Jun & Sep–Oct",
    "meals_breakfasts": 0,
    "meals_lunches": 0,
    "meals_dinners": 0,
    "daysList": [
      {
        "id": "57ac4782-6521-45b5-bc1a-cf53a21bb5e0",
        "tour_id": "3233b4a0-3efd-4698-82e4-919426d74f2f",
        "day_number": 1,
        "title": "The Hippodrome",
        "body": "Start at the Hippodrome, the Roman chariot-racing track of Constantinople, and its obelisks, with an introduction to the city’s Roman and Byzantine history."
      },
      {
        "id": "3d317efd-37b0-4cb0-9275-51e43b7dedff",
        "tour_id": "3233b4a0-3efd-4698-82e4-919426d74f2f",
        "day_number": 2,
        "title": "Blue Mosque, Hagia Sophia and the Old City Lanes",
        "body": "Exterior views of the Blue Mosque and Hagia Sophia\n\nOrientation around Sultanahmet tram area and transport systems\n\nWalk through the local lanes and hidden corners\nTour ends at the Puding Shop (Lale Restaurant) — time to relax or grab a bite!"
      }
    ],
    "departuresList": [],
    "departure_days": "6 Days a Week"
  },
  {
    "id": "b8afd8a0-08f1-4100-968d-83a8f181a2e4",
    "slug": "topkapi-palace-with-harem-blue-mosque-guided-tour",
    "title": "Topkapı Palace with Harem & Blue Mosque Guided Tour",
    "code": "TBM",
    "summary": "Your guide takes you on an in-depth tour of both Blue Mosque and Topkapi Palace with Harem. You'll hear interesting stories that other tours fail to mention.",
    "description": "Experience the main attractions of Istanbul, as well as the small but equally wonderful details of the city on this small-group tour. Your guide takes you on an in-depth tour of both Blue Mosque and Topkapı Palace. You'll hear interesting stories that other tours fail to mention.",
    "hero_image": "https://bokun.s3.amazonaws.com/b94e9415-75ec-44ff-b959-00679fd554fd.jpg",
    "gallery": [
      "https://bokun.s3.amazonaws.com/b94e9415-75ec-44ff-b959-00679fd554fd.jpg",
      "https://bokun.s3.amazonaws.com/3cd9c91c-70f9-42ec-8c46-5c4bc1c069a0.jpg",
      "https://bokun.s3.amazonaws.com/7c96b6ff-212e-472e-bc2c-22f7504392c7.jpg",
      "https://bokun.s3.amazonaws.com/5a037f52-255d-487b-99a8-a899690d05e2.jpg",
      "https://bokun.s3.amazonaws.com/fa236c9a-ae35-4b04-b020-49c71cc79525.jpg",
      "https://bokun.s3.amazonaws.com/f81c5020-9621-4a80-9d88-8135ba5f3d14.jpg",
      "https://bokun.s3.amazonaws.com/d36cf31e-74fa-486d-aa61-740c5bb99aaf.jpg",
      "https://bokun.s3.amazonaws.com/72a8028a-4dfd-44db-8f49-f1899d5d19ac.jpg",
      "https://bokun.s3.amazonaws.com/fca54e45-f112-419a-a98f-322ff51fad61.jpg",
      "https://bokun.s3.amazonaws.com/46f87d15-ce95-41fb-8189-1dc0fb9cfa4d.jpg",
      "https://bokun.s3.amazonaws.com/47a15781-c3c7-4460-86ba-021be9d4022e.jpg",
      "https://bokun.s3.amazonaws.com/b896fb1d-3a89-4d5e-8715-ac55625ac8e0.jpg",
      "https://bokun.s3.amazonaws.com/04f1b35a-8096-47fd-8ae4-a186e1f542f5.jpg",
      "https://bokun.s3.amazonaws.com/a9e55812-a543-46d7-a0ca-4559e9ca7b11.jpg",
      "https://bokun.s3.amazonaws.com/8921fd6b-5797-4a2a-abcf-56e9f068434f.jpg",
      "https://bokun.s3.amazonaws.com/15e0ef0c-ad4c-417f-a709-10c7a17c842a.jpg",
      "https://bokun.s3.amazonaws.com/7c1b01fb-f70d-40b7-90ae-b8d176d4b935.jpg",
      "https://bokun.s3.amazonaws.com/9fa68905-61f4-4d4c-a364-d96fd890d78f.jpg",
      "https://bokun.s3.amazonaws.com/5a9cff96-51d4-42f0-a5ba-c08a49511f73.jpg",
      "https://bokun.s3.amazonaws.com/fba4b6ae-31e9-4263-9dea-08ffcea78ef3.jpg",
      "https://bokun.s3.amazonaws.com/cdd3761e-d48e-4841-8dc6-c8cb5a9d7b31.jpg",
      "https://bokun.s3.amazonaws.com/82cb0b65-4fe7-40b4-9595-5e6f2790e6d1.jpg",
      "https://bokun.s3.amazonaws.com/c2450e64-78b1-4f44-8bc4-c874285f4e20.jpg",
      "https://bokun.s3.amazonaws.com/e2aa5a03-abf1-4db2-85b6-e21aaa3efeb1.jpg"
    ],
    "days": 1,
    "nights": 0,
    "price_cents": 5000,
    "deposit_cents": 5000,
    "currency": "EUR",
    "min_pax": 1,
    "max_pax": 10,
    "difficulty": "Easy",
    "themes": [
      "Istanbul",
      "Blue Mosque",
      "Ottoman History"
    ],
    "region": "Istanbul & Marmara",
    "continent": "Europe",
    "place": "Istanbul - Sultanahmet",
    "countries": [
      "Türkiye"
    ],
    "includes": [
      "Professional, officially licensed tour guide",
      "Small Group"
    ],
    "excludes": [
      "Hotel pickup and drop-off",
      "Gratitudes"
    ],
    "adventure_level": 3,
    "culture_level": 4,
    "relaxation_level": 3,
    "is_featured": false,
    "is_published": true,
    "created_at": "2026-08-21T18:54:49.310394+00:00",
    "updated_at": "2026-11-23T00:00:00.000Z",
    "tour_type": "day",
    "duration_hours": 4,
    "meeting_point": "Foodie-ist Cafe and Brasserie",
    "activity_level": "3 - Active",
    "travel_style": "Spotlight",
    "best_time": "Apr–Jun & Sep–Oct",
    "meals_breakfasts": 0,
    "meals_lunches": 0,
    "meals_dinners": 0,
    "daysList": [
      {
        "id": "a3e6932b-e400-42a4-8404-cde732552d88",
        "tour_id": "b8afd8a0-08f1-4100-968d-83a8f181a2e4",
        "day_number": 1,
        "title": "Sultanahmet (Blue) Mosque",
        "body": "Sultan Ahmed Mosque, known as the Blue Mosque by many tourists because of its bluish interior decoration (blue tiles surrounding the walls of interior design), is the most important mosque of Istanbul standing next to the Byzantine Hippodrome in the old city center.."
      },
      {
        "id": "e2ad8587-2ea0-48df-93ae-0cf612299f92",
        "tour_id": "b8afd8a0-08f1-4100-968d-83a8f181a2e4",
        "day_number": 2,
        "title": "Sultanahmet Square",
        "body": "This beautiful square and a great place to make a stop, relax and take photos of Hagia Sophia and the Blue Mosque."
      },
      {
        "id": "18e35917-bac2-497c-a52d-ee9c26a39166",
        "tour_id": "b8afd8a0-08f1-4100-968d-83a8f181a2e4",
        "day_number": 3,
        "title": "Topkapi Palace",
        "body": "Topkapı Palace was the seat of Ottoman Empire more than 380 years where 24 of 36 Sultans lived and ruled their land. The palace was transformed into a museum in 1924 and now one of Turkey’s richest museums with its permanent and temporary exhibition halls. Buildings and courtyards, including a treasury, apartments, bathhouses, harems, and an armoury, holy relics section, not to mention imperial halls, kitchens and royal chambers that make a visit into Topkapi’s inner walls one of the world’s great wonders. Treasures within include 13th-century Japanese porcelain, weaponry used by the Ottoman army, 86 carat 4th biggest diamond of its kind and world famous Topkapi Dagger any many more.."
      },
      {
        "id": "ae664452-5827-45ad-ad14-6630dfe15b2f",
        "tour_id": "b8afd8a0-08f1-4100-968d-83a8f181a2e4",
        "day_number": 4,
        "title": "Sogukcesme Sokak (seen from outside)",
        "body": "This is a small street with beautiful historic houses which are leaning against the wall of Topkapi Palace."
      },
      {
        "id": "e1c96fe3-56d5-46f9-93ea-b60ee356e78f",
        "tour_id": "b8afd8a0-08f1-4100-968d-83a8f181a2e4",
        "day_number": 5,
        "title": "Hagia Sophia Mosque (seen from outside)",
        "body": "Hagia Sophia the Church of Divine Wisdom, a fifteen hundred years old splendid monument, is a must see in Istanbul, built to be the world’s largest place of worship by Emperor Justinian in 532 AD."
      }
    ],
    "departuresList": [],
    "departure_days": "6 Days a Week"
  },
  {
    "id": "6a23d263-92ee-4e09-93cb-64febae46f35",
    "slug": "multi-cultural-istanbul-galata-tower-fener-and-balat-golden-horn-by-ferry",
    "title": "Multicultural Istanbul: Galata Tower, Fener and Balat, Golden Horn by Ferry",
    "code": "MCI",
    "summary": "We have a passion for uncovering this unique city’s lesser known historical treasures on foot.",
    "description": "We have a passion for uncovering this unique city’s lesser known historical treasures on foot. Our tour starts with imposing Galata Tower which is overlooking to beauties of Bosphorus and the Old-City. We take you off the major tourist trail to multi-cultural Fener, Balat and Ayvansaray. These are the old Istanbul neighborhoods where Constantinople officially ends which means we admire surviving city walls of Byzantines and discover historic churches, mosques, synagogues, traditional houses and even the remnants of a palace. Finish off our tour with a relaxing ferry journey along the Golden Horn.",
    "hero_image": "https://bokun.s3.amazonaws.com/a9b9cf67-72ca-437b-91c7-8581ea50f5e4.jpg",
    "gallery": [
      "https://bokun.s3.amazonaws.com/a9b9cf67-72ca-437b-91c7-8581ea50f5e4.jpg",
      "https://bokun.s3.amazonaws.com/69c195cf-e78f-43d4-8325-875644dba17f.jpg",
      "https://bokun.s3.amazonaws.com/b2487046-cfe3-4e13-857a-99aa090d75fa.jpg",
      "https://bokun.s3.amazonaws.com/9e051452-b211-4bba-97a7-465f7ce4cdab.jpg",
      "https://bokun.s3.amazonaws.com/b4e3771d-c34f-4034-9b03-9ceddd25e69d.jpg",
      "https://bokun.s3.amazonaws.com/3ec369ee-8b17-46ea-a445-3f27e79f07c0.jpg",
      "https://bokun.s3.amazonaws.com/527543a0-500d-4f69-b1eb-c1f98c1e8ae5.jpg",
      "https://bokun.s3.amazonaws.com/accd782b-b73c-446f-b035-e44585a4e226.jpg",
      "https://bokun.s3.amazonaws.com/b8f5741a-5e23-455f-8b8b-fce2e67c4083.jpg",
      "https://bokun.s3.amazonaws.com/68e38af2-b534-4c13-be21-e88e5936ec32.jpg",
      "https://bokun.s3.amazonaws.com/b1c5e74b-3ad7-4996-bf7c-82afd34133a5.jpg",
      "https://bokun.s3.amazonaws.com/19a797ae-a057-4250-aec4-e3b5213dc047.jpg",
      "https://bokun.s3.amazonaws.com/2456146f-7ccc-4327-8853-6907eeecc664.jpg",
      "https://bokun.s3.amazonaws.com/308b8956-2588-4883-9dd8-f5cb25933fe3.jpg",
      "https://bokun.s3.amazonaws.com/289628c4-4296-4f15-8099-f3d0e686100f.jpg",
      "https://bokun.s3.amazonaws.com/d1d80748-7ec2-4e14-9767-5f0ff78d2c8e.jpg",
      "https://bokun.s3.amazonaws.com/41e64ca1-aa8e-489c-ac55-2bbc854913bd.jpg",
      "https://bokun.s3.amazonaws.com/710013bf-c4b2-4fa9-b78b-8595f2a5e0ea.jpg",
      "https://bokun.s3.amazonaws.com/f63ee26c-1d81-4b0c-b2a7-af3051c6af99.jpg",
      "https://bokun.s3.amazonaws.com/e9d9d9b6-fea3-48b3-95c1-e0026e4eb2f6.jpg",
      "https://bokun.s3.amazonaws.com/4357f706-ceaa-4e83-a374-f6874a06439a.jpg",
      "https://bokun.s3.amazonaws.com/75645e20-0366-45fa-96b6-c230f330e927.jpg",
      "https://bokun.s3.amazonaws.com/160da817-2fd5-4a0b-8ee0-24dd82b7434a.jpg",
      "https://bokun.s3.amazonaws.com/71e6ae3e-d4d9-41b4-9ff9-c3acd151619f.jpg"
    ],
    "days": 1,
    "nights": 0,
    "price_cents": 6600,
    "deposit_cents": 6600,
    "currency": "EUR",
    "min_pax": 1,
    "max_pax": 10,
    "difficulty": "Easy",
    "themes": [
      "Istanbul",
      "Bosphorus & Ferry",
      "Bohemian & Jewish Heritage",
      "Historic Neighborhoods"
    ],
    "region": "Istanbul & Marmara",
    "continent": "Europe",
    "place": "Istanbul - Galata, Fener & Balat",
    "countries": [
      "Türkiye"
    ],
    "includes": [
      "Professional, officially licensed tour guide",
      "Galata Tower entry ticket (*if all-inclusive option selected)",
      "Donations",
      "Transport by Ferry, Tram, Bus",
      "Small Group"
    ],
    "excludes": [
      "Hotel pickup and drop-off",
      "Gratuities"
    ],
    "adventure_level": 3,
    "culture_level": 4,
    "relaxation_level": 3,
    "is_featured": false,
    "is_published": true,
    "created_at": "2026-08-21T18:54:50.605453+00:00",
    "updated_at": "2026-11-23T00:00:00.000Z",
    "tour_type": "day",
    "duration_hours": 4,
    "meeting_point": "ANEMON KOLEKSİYON GALATA HOTEL, located right next to Galata Tower",
    "activity_level": "3 - Active",
    "travel_style": "Spotlight",
    "best_time": "Apr–Jun & Sep–Oct",
    "meals_breakfasts": 0,
    "meals_lunches": 0,
    "meals_dinners": 0,
    "daysList": [
      {
        "id": "579d5d04-59ed-4926-9dbf-6ba51bbbfda7",
        "tour_id": "6a23d263-92ee-4e09-93cb-64febae46f35",
        "day_number": 1,
        "title": "Galata Tower",
        "body": "We will see great Istanbul panorama from top of this tower. One of the city’s most distinctive sights, this great fortification dating back to 1348 was erected by Genoese Italians."
      },
      {
        "id": "36b6018f-f3a8-494f-867e-665df1d91eb2",
        "tour_id": "6a23d263-92ee-4e09-93cb-64febae46f35",
        "day_number": 2,
        "title": "The Quincentennial Foundation Museum of Turkish Jews (seen from outside)",
        "body": "Museum of Turkish Jews, where artifacts chronicling the history of Jewish people in Turkey, plus an art gallery & synagogue. Great to understand the history of Jewish people in Turkey"
      },
      {
        "id": "291706c0-5243-40fe-8cb6-3389bcd434e7",
        "tour_id": "6a23d263-92ee-4e09-93cb-64febae46f35",
        "day_number": 3,
        "title": "Kamondo Stairs",
        "body": "Elegant set of 19th-century art nouveau stairs en route to the Galata Tower, popular for photos."
      },
      {
        "id": "f7778efb-11e0-475b-b2f6-4f75ee6c4fb0",
        "tour_id": "6a23d263-92ee-4e09-93cb-64febae46f35",
        "day_number": 4,
        "title": "Arap Camii",
        "body": "In the Ottoman era, Beyoğlu (then known as Pera) was the European Quarter of Istanbul. Home to embassies and trading centers, as well as fine 19th-century, Parisian-style apartment houses."
      },
      {
        "id": "4484224a-e6ba-47e7-ae81-3895e4879c86",
        "tour_id": "6a23d263-92ee-4e09-93cb-64febae46f35",
        "day_number": 5,
        "title": "Galata Bridge",
        "body": "Bascule bridge that spans the Golden Horn provides both a real and symbolic link between two important parts of Istanbul."
      },
      {
        "id": "071dfe67-30ad-41cf-baec-b26cce9bf84b",
        "tour_id": "6a23d263-92ee-4e09-93cb-64febae46f35",
        "day_number": 6,
        "title": "Halic (Golden Horn)",
        "body": "Halic (Golden Horn) means inlet in English separates the old and new sections of Istanbul. The views of this water body is magnificent, especially at dawn or dusk"
      },
      {
        "id": "5d4d3558-540f-4f2c-a7ab-887c2cdcf0af",
        "tour_id": "6a23d263-92ee-4e09-93cb-64febae46f35",
        "day_number": 7,
        "title": "Ecumenical Patriarchate (seen from outside)",
        "body": "Ecumenical Patriarchate is recognized as the spiritual center (basically the “Vatican”) of the Eastern Orthodox Christians."
      },
      {
        "id": "54589d4b-0c31-4b2d-908c-d1ed54db6e7a",
        "tour_id": "6a23d263-92ee-4e09-93cb-64febae46f35",
        "day_number": 8,
        "title": "Fener and Balat Neighborhoods",
        "body": "Colorful streets of Fener and Balat await you. One could describe the combined neighborhoods of Ayvansaray, Balat, and Fener as a miniature chronicle of the Byzantine, Ottoman, and modern times. These streets have hosted the most influential of empires along with their monuments; housed a mosaic of communities."
      },
      {
        "id": "ec0ba3b6-02ac-44dc-aa67-6b076976e33e",
        "tour_id": "6a23d263-92ee-4e09-93cb-64febae46f35",
        "day_number": 9,
        "title": "Saint Stephen’s Orthodox Church",
        "body": "This is a curious, neo-Gothic white-painted church and interestingly made up from cast iron sections. Built or should say “cast” in Vienna in 1896 and carted all the way to Istanbul."
      },
      {
        "id": "b6ec9b02-692f-4e3c-be00-1321c932aa26",
        "tour_id": "6a23d263-92ee-4e09-93cb-64febae46f35",
        "day_number": 10,
        "title": "Vlaherna Meryem Ana Church (seen from outside)",
        "body": "Very emotional and spiritual place."
      },
      {
        "id": "0b919e46-0a2a-4e8e-a121-a5aa56f06a0f",
        "tour_id": "6a23d263-92ee-4e09-93cb-64febae46f35",
        "day_number": 11,
        "title": "The Walls of Constantinople",
        "body": "The walls of Constantinople were the greatest fortifications of the medieval age. With various towers and gates, large sections still stand more or less intact today."
      },
      {
        "id": "46a0eb9c-d145-4b8f-8936-823daf2e4508",
        "tour_id": "6a23d263-92ee-4e09-93cb-64febae46f35",
        "day_number": 12,
        "title": "Historic Areas of Istanbul",
        "body": "The historical city of Istanbul, the only city in the world located on two continents, was the capital of three great empires; Roman, Byzantine and the Ottoman Empire."
      },
      {
        "id": "19907d39-b7a8-4456-a51d-3146509243cf",
        "tour_id": "6a23d263-92ee-4e09-93cb-64febae46f35",
        "day_number": 13,
        "title": "Karaköy",
        "body": "Karaköy is one of the oldest and most historic districts of the city, and is today an important commercial center and transport hub."
      }
    ],
    "departuresList": [],
    "departure_days": "6 Days a Week"
  },
  {
    "id": "4980f6f8-b5dd-4874-aa7b-f63c535b9615",
    "slug": "best-of-istanbul-basilica-cistern-blue-mosque-grand-bazaar",
    "title": "Best of Istanbul: Basilica Cistern, Blue Mosque and Grand Bazaar",
    "code": "BOI",
    "summary": "Discover the highlights of Sultanahmet, Istanbul's historic 'old town' on this half-day walking tour. Join your guide for a curated Istanbul experience, and avoid common Sultanahmet experiences like getting lost or being targeted by aggressive touts.",
    "description": "Explore the vibrant and storied \"old town\" of Istanbul on this tour, where you'll have the chance to capture incredible photographs at renowned landmarks such as the subterranean Basilica Cistern and the Blue Mosque in Sultanahmet. Take in the aromatic delights of the spice markets and delve into the rich Byzantine heritage of the Hippodrome. Be inspired by the local art and craft scene, and discover the secrets of traditional carpet weaving during a visit to a historic carpet workshop.\n\n• Enjoy priority access and skip the ticket lines at the Basilica Cistern\n• Indulge in Turkish delights at the bustling Grand Bazaar\n• Try your hand at weaving loom if you're feeling adventurous.\n• Benefit from a smaller tour group that can be customised to your interests",
    "hero_image": "https://bokun.s3.amazonaws.com/b68194ff-cfa5-405e-aae1-2e880d47d0aa.jpg",
    "gallery": [
      "https://bokun.s3.amazonaws.com/b68194ff-cfa5-405e-aae1-2e880d47d0aa.jpg",
      "https://bokun.s3.amazonaws.com/46b68964-45d1-4bd8-ae30-28b8126617b0.jpg",
      "https://bokun.s3.amazonaws.com/495e057c-d9d7-44a2-a979-7e2b2d7620fb.jpg",
      "https://bokun.s3.amazonaws.com/ae38011e-e0cb-4582-be04-42a8c20ddb57.jpg",
      "/images/tours/istanbul/grand-bazaar.webp",
      "https://bokun.s3.amazonaws.com/df699608-eb2d-42e8-9299-9e9466c430b3.jpg",
      "/images/tours/istanbul/blue-mosque-domes.webp",
      "https://bokun.s3.amazonaws.com/f8f071ba-b363-4dc6-b51a-cd2c977d16c8.jpg",
      "https://bokun.s3.amazonaws.com/e8221cae-e4ff-40d8-adc9-6ccd14d7dd14.jpg",
      "https://bokun.s3.amazonaws.com/4f4e826a-2cc8-4740-8dd7-b9baac99ac91.jpg",
      "https://bokun.s3.amazonaws.com/49dbf1b3-a83c-44a4-8061-6608e94461ee.jpg",
      "https://bokun.s3.amazonaws.com/0b84b689-51ba-48c2-8f48-e9676840d292.jpg",
      "https://bokun.s3.amazonaws.com/1558388d-bbd3-4861-8343-1ddd540fde3d.jpg",
      "https://bokun.s3.amazonaws.com/a9ebdef2-aec8-4466-a739-1b59062e8ec2.jpg",
      "https://bokun.s3.amazonaws.com/9ec22ece-fb84-4f1e-af37-b9759f554463.jpg",
      "https://bokun.s3.amazonaws.com/df1a2cf4-3836-4c05-99e8-c0f1dc3e0545.jpg",
      "https://bokun.s3.amazonaws.com/3da6bc38-e9ed-4aba-b63f-93fd09e16a7c.jpg",
      "https://bokun.s3.amazonaws.com/784b260e-474a-4b0a-ac04-0095d46b0c63.jpg",
      "/images/tours/istanbul/basilica-cistern.webp",
      "https://bokun.s3.amazonaws.com/341fc178-b30c-4862-b00b-d867bb7699f9.jpg",
      "https://bokun.s3.amazonaws.com/13779f99-7a3c-4615-8363-8849ccdc82b6.jpg",
      "https://bokun.s3.amazonaws.com/53d5238b-74db-4e91-9d8f-26ca9d66653e.jpg",
      "https://bokun.s3.amazonaws.com/7067e8c1-240b-4eb6-b09b-021b0f816ec2.jpg",
      "https://bokun.s3.amazonaws.com/d5a874df-0c28-4cef-8925-3c9cd3d71e65.jpg"
    ],
    "days": 1,
    "nights": 0,
    "price_cents": 6000,
    "deposit_cents": 6000,
    "currency": "EUR",
    "min_pax": 1,
    "max_pax": 10,
    "difficulty": "Easy",
    "themes": [
      "Istanbul",
      "Bazaars & Souqs",
      "Byzantine Wonders"
    ],
    "region": "Istanbul & Marmara",
    "continent": "Europe",
    "place": "Istanbul - Grand Bazaar & Cistern",
    "countries": [
      "Türkiye"
    ],
    "includes": [
      "Professional, officially licensed tour guide",
      "Small Group",
      "Basilica Cistern entrance ticket (*if all-inclusive option selected)"
    ],
    "excludes": [
      "Hotel pickup and drop-off",
      "Gratuities",
      "Basilica Cistern"
    ],
    "adventure_level": 3,
    "culture_level": 4,
    "relaxation_level": 3,
    "is_featured": false,
    "is_published": true,
    "created_at": "2026-08-21T18:54:49.667633+00:00",
    "updated_at": "2026-11-23T00:00:00.000Z",
    "tour_type": "day",
    "duration_hours": 3,
    "meeting_point": "Foodie-ist Cafe and Brasserie",
    "activity_level": "3 - Active",
    "travel_style": "Spotlight",
    "best_time": "Apr–Jun & Sep–Oct",
    "meals_breakfasts": 0,
    "meals_lunches": 0,
    "meals_dinners": 0,
    "daysList": [
      {
        "id": "09e53bdd-dd33-4c2c-93a7-13ec97842f27",
        "tour_id": "4980f6f8-b5dd-4874-aa7b-f63c535b9615",
        "day_number": 1,
        "title": "Basilica Cistern",
        "body": "This spacious Roman built cistern shows off impressive Roman engineering was commissioned by Emperor Justinian, largest surviving Byzantine cistern in Istanbul and has been backdrop for many movies over time."
      },
      {
        "id": "53c03961-620a-4016-8283-d69270eb1b8d",
        "tour_id": "4980f6f8-b5dd-4874-aa7b-f63c535b9615",
        "day_number": 2,
        "title": "Sultanahmet Mosque ( Blue Mosque )",
        "body": "Sultan Ahmed Mosque, known as the Blue Mosque by many tourists because of its bluish interior decoration( blue tiles surrounding the walls of interior design), is the most important mosque of Istanbul standing next to the Byzantine Hippodrome in the old city center.."
      },
      {
        "id": "6b08fa4d-1b03-4e24-b1b9-74562e4cc4e1",
        "tour_id": "4980f6f8-b5dd-4874-aa7b-f63c535b9615",
        "day_number": 3,
        "title": "Hippodrome",
        "body": "The Hippodrome of Constantinople was a circus that was the sporting and social center of Constantinople. Today it is a square with a few fragments of the original structure surviving. Monuments decorating the Hippodrome include the 3500-year-old Egyptian Obelisk, Serpentine Column..."
      },
      {
        "id": "09ca689e-14a6-4f69-b6bc-9759c7686a3a",
        "tour_id": "4980f6f8-b5dd-4874-aa7b-f63c535b9615",
        "day_number": 4,
        "title": "Hagia Sophia Mosque (Pass by)",
        "body": "Began its life as a church in 532 AD, converted into a mosque after the Ottoman conquest of Constantinople in 1453, a museum from 1935 and a mosque again since 2020. By general consensus, it is the most important Byzantine structure and one of the world’s great monuments built under the direction of the Byzantine emperor Justinian I. Part of the UNESCO World Heritage site in Istanbul and famous for its lofty interior, stunning surviving mosaics and the massive dome..."
      },
      {
        "id": "d500b189-5d30-45f3-bff9-10c5a0686e9b",
        "tour_id": "4980f6f8-b5dd-4874-aa7b-f63c535b9615",
        "day_number": 5,
        "title": "Sultanahmet Square",
        "body": "This beautiful square and a great place to make a stop, relax and take photos of Hagia Sophia and the Blue Mosque. \"Sultan Ahmet Center\", the heart of the \"Old City\" from where the Byzantine and Ottoman Empires were ruled"
      },
      {
        "id": "8278da5b-011f-47fd-9275-4979f65c53d2",
        "tour_id": "4980f6f8-b5dd-4874-aa7b-f63c535b9615",
        "day_number": 6,
        "title": "Kapalı Carşı ( Grand Bazaar )",
        "body": "Istanbul's Grand Bazaar is high on most tourists' itineraries, and for a good reason. This enormous site is the largest covered market in the world with 61 covered streets and over 4,000 shops on a total area of 30,700 m², attracting between 250,000 and 400,000 visitors daily..."
      }
    ],
    "departuresList": [],
    "departure_days": "6 Days a Week"
  },
  {
    "id": "8d2caa23-e9d9-45a5-a8f4-9dc3ab955c74",
    "slug": "istanbul-modern-city-walking-taksim-to-galata-with-secret-passages",
    "title": "Istanbul Modern City Walking: Taksim to Galata with Secret Passages",
    "code": "IMW",
    "summary": "This tour takes you into the heart of the modern section of Istanbul to be shown the unmistakable icons as well as the hard-to-find secret spots that make Beyoğlu so captivating.",
    "description": "This tour takes you into the heart of the modern section of Istanbul to be shown the unmistakable icons as well as the hard-to-find secret spots that make Beyoğlu so captivating. Veer away from the hustle and bustle of Istiklal Avenue to discover the beautiful side streets and historical passages that get missed by tourists and Turks alike. See the Pera district through a local’s eyes and learn about its cosmopolitan history. Area is also famous across Istanbul for its outstanding street food but discovering good eateries in a big city is not always easy. Not to worry, as we stroll Istiklal Avenue, your guide will point out best local eating places, cafés and bars, as well as show you the main points of interest along the way. \n\n• Let your guide take you to the hidden backstreets and passages of Beyoğlu\n• Discover the secret haunts of locals, best local eating places and bars\n• Sample top-notch Beyoğlu Chocolate suggested by your guide \n• Enjoy the relaxed pace of a walking tour",
    "hero_image": "https://bokun.s3.amazonaws.com/9be900ed-b52f-4669-8ae8-5d80ae2e2537.jpg",
    "gallery": [
      "https://bokun.s3.amazonaws.com/9be900ed-b52f-4669-8ae8-5d80ae2e2537.jpg",
      "https://bokun.s3.amazonaws.com/d385ee9a-e618-49d5-8208-b70541d7b0cf.jpg",
      "https://bokun.s3.amazonaws.com/c847e2d8-a4bf-418c-9852-79f73b833201.jpg",
      "https://bokun.s3.amazonaws.com/32eaa3b8-8f7d-4f50-ba37-c4c8a3000f4e.jpg",
      "https://bokun.s3.amazonaws.com/102bff7f-9ecc-4843-87fb-82385e5b387e.jpg",
      "https://bokun.s3.amazonaws.com/ffee44ce-e90c-4945-aba0-9a454f6df417.jpg",
      "https://bokun.s3.amazonaws.com/b9e8dc5f-d9bd-4614-82fe-e33104934ffd.jpg",
      "https://bokun.s3.amazonaws.com/32b5c228-2e30-4ae7-a5e5-8befcb73cf1f.jpg",
      "https://bokun.s3.amazonaws.com/8ce1f151-0bd1-4e14-b690-3fa554d8d326.jpg",
      "https://bokun.s3.amazonaws.com/eacd1ecd-4e4e-4f3c-a09b-9281a77b46ba.jpg",
      "https://bokun.s3.amazonaws.com/276d1685-5a23-4fbf-8bc6-5ca2cc8877b8.jpg",
      "https://bokun.s3.amazonaws.com/0372b65e-3ecf-424e-ba69-310acaba551b.jpg",
      "https://bokun.s3.amazonaws.com/9a2b59df-802d-4716-9334-99999a272962.jpg",
      "https://bokun.s3.amazonaws.com/ecaacc6e-cb02-41d3-bd77-f2c8a7bf76f7.jpg",
      "https://bokun.s3.amazonaws.com/5769dba2-f42b-46c6-954b-2aae8f5f4573.jpg",
      "https://bokun.s3.amazonaws.com/d385da09-0ec6-49fe-9436-8f243f3ba938.jpg",
      "https://bokun.s3.amazonaws.com/4fc2bf83-f194-42f8-9265-8fd73b942c71.jpg",
      "https://bokun.s3.amazonaws.com/85795e78-192c-46d7-953d-d6e0f7d73abf.jpg",
      "https://bokun.s3.amazonaws.com/3c733ff0-9945-4eb5-8e6e-3c9673094c24.jpg",
      "https://bokun.s3.amazonaws.com/f0847bd5-3440-4551-9122-ce3cf66636ea.jpg"
    ],
    "days": 1,
    "nights": 0,
    "price_cents": 5500,
    "deposit_cents": 5500,
    "currency": "EUR",
    "min_pax": 1,
    "max_pax": 10,
    "difficulty": "Easy",
    "themes": [
      "Istanbul",
      "Secret Passages",
      "Pera & Art Nouveau",
      "Modern History"
    ],
    "region": "Istanbul & Marmara",
    "continent": "Europe",
    "place": "Istanbul - Taksim & Pera",
    "countries": [
      "Türkiye"
    ],
    "includes": [
      "Professional, officially licensed tour guide",
      "Small Group"
    ],
    "excludes": [
      "Hotel pickup and drop-off",
      "Gratuities"
    ],
    "adventure_level": 3,
    "culture_level": 4,
    "relaxation_level": 3,
    "is_featured": false,
    "is_published": true,
    "created_at": "2026-08-21T18:54:49.946165+00:00",
    "updated_at": "2026-11-23T00:00:00.000Z",
    "tour_type": "day",
    "duration_hours": 3,
    "meeting_point": "CAFE MARMARA, located beneath The Marmara Taksim Hotel at Taksim Square",
    "activity_level": "3 - Active",
    "travel_style": "Spotlight",
    "best_time": "Apr–Jun & Sep–Oct",
    "meals_breakfasts": 0,
    "meals_lunches": 0,
    "meals_dinners": 0,
    "daysList": [
      
      {
        "id": "1a5edba8-3920-4d9c-b88a-f34bc9b75e30",
        "tour_id": "8d2caa23-e9d9-45a5-a8f4-9dc3ab955c74",
        "day_number": 1,
        "title": "Taksim Square",
        "body": "Every great city has a central square, and Istanbul does not disappoint. Taksim square has a little bit of everything and is worth a trip to witness people and their interactions."
      },
      {
        "id": "54ef5805-5dfb-4845-8af9-3c18a1f84c58",
        "tour_id": "8d2caa23-e9d9-45a5-a8f4-9dc3ab955c74",
        "day_number": 2,
        "title": "Taksim Gezi Park",
        "body": "The park beside Taksim Square, one of the few green spaces in central Beyoğlu."
      },
      {
        "id": "ac46c3a1-d05e-4f95-a62d-184f765ca56b",
        "tour_id": "8d2caa23-e9d9-45a5-a8f4-9dc3ab955c74",
        "day_number": 3,
        "title": "Republic Monument",
        "body": "Situated at Taksim Square, the heart of modern Istanbul, commemorate the formation of the Turkish Republic in 1923"
      },
      {
        "id": "b5deb600-37eb-4a66-88c4-a40ee39b1bb4",
        "tour_id": "8d2caa23-e9d9-45a5-a8f4-9dc3ab955c74",
        "day_number": 4,
        "title": "Balık Pazarı",
        "body": "A must see street full of amazing bars and fish meze restaurants."
      },
      {
        "id": "03209fc8-8674-4f10-aa35-80ce95557d75",
        "tour_id": "8d2caa23-e9d9-45a5-a8f4-9dc3ab955c74",
        "day_number": 5,
        "title": "Beyoğlu",
        "body": "Get to know the cosmopolitan culture of Istanbul on this guided walking tour. Explore the out of the beaten path of Beyoğlu neighborhood and learn where local people hang out, eat and drink."
      },
      {
        "id": "ae96dc5e-30f3-4fde-a72a-9a4b63b8fb4a",
        "tour_id": "8d2caa23-e9d9-45a5-a8f4-9dc3ab955c74",
        "day_number": 6,
        "title": "Hagia Triada Church",
        "body": "Beyoğlu was the primary neighborhood of the foreign community as well as non-Muslim Ottoman subjects. You will learn about how cosmopolitan the neighborhood once was."
      },
      {
        "id": "c7266ac5-5f66-4e44-9658-5ba28e2570a4",
        "tour_id": "8d2caa23-e9d9-45a5-a8f4-9dc3ab955c74",
        "day_number": 7,
        "title": "Çiçek Pasajı",
        "body": "Beyoglu is famous for its \"passages\", or arcades – part covered and part free in the sun – abounding with shops and restaurants. The most famous of these, the Çiçek Pasajı."
      },
      {
        "id": "4144a0da-bdca-433e-a1c2-0b68e1b21cd1",
        "tour_id": "8d2caa23-e9d9-45a5-a8f4-9dc3ab955c74",
        "day_number": 8,
        "title": "Avrupa Pasajı",
        "body": "Beyoglu the old European quarter of the city is Istanbul’s bohemian quarter, full of cafes, street performers and trendy young people."
      },
      {
        "id": "bf61dac2-ce83-43f4-b7f0-ffd80e81c2c8",
        "tour_id": "8d2caa23-e9d9-45a5-a8f4-9dc3ab955c74",
        "day_number": 9,
        "title": "Passage Hazzopulo",
        "body": "One of Beyoğlu’s historic arcades: a quiet courtyard passage off İstiklal Street with an old tea garden."
      },
      {
        "id": "af5e0c3d-20bd-418b-b9da-4bebfe760fca",
        "tour_id": "8d2caa23-e9d9-45a5-a8f4-9dc3ab955c74",
        "day_number": 10,
        "title": "St Anthony of Padua",
        "body": "Venetian Neogotic Style largest Roman Catholic Church in Istanbul and has the largest community following its masses."
      },
      {
        "id": "85f153ba-0b78-4916-989d-82598ce96c39",
        "tour_id": "8d2caa23-e9d9-45a5-a8f4-9dc3ab955c74",
        "day_number": 11,
        "title": "İstiklal Street",
        "body": "In the Ottoman era, Beyoğlu (then known as Pera) was the European Quarter of Istanbul. Home to embassies and trading centers, as well as fine 19th-century, Parisian-style apartment houses."
      },
      {
        "id": "9a970e07-270c-457c-b2f6-c19c72600786",
        "tour_id": "8d2caa23-e9d9-45a5-a8f4-9dc3ab955c74",
        "day_number": 12,
        "title": "Pera Museum",
        "body": "A private art museum in a 19th-century building on Meşrutiyet Street, best known for its Orientalist paintings, including Osman Hamdi Bey’s The Tortoise Trainer."
      },
      {
        "id": "004c81b9-442a-4ec1-b0bd-577058ddd386",
        "tour_id": "8d2caa23-e9d9-45a5-a8f4-9dc3ab955c74",
        "day_number": 13,
        "title": "The Quincentennial Foundation Museum of Turkish Jews (seen from outside)",
        "body": "Beyoğlu (formerly Pera) was the primary neighborhood of the foreign community as well as non-Muslim Ottoman subjects and gradually attained an European look with the arrival of foreign embassies."
      },
      {
        "id": "a5199db2-745e-443a-9d64-fd7b01277145",
        "tour_id": "8d2caa23-e9d9-45a5-a8f4-9dc3ab955c74",
        "day_number": 14,
        "title": "Galata Tower (seen from outside)",
        "body": "One of the city's most distinctive sights, this great fortification dating back to 1348 was erected by the mercantile Genoese Italians."
      },
      {
        "id": "2e7db5e9-c504-476d-aa4d-e0a3b733cb1c",
        "tour_id": "8d2caa23-e9d9-45a5-a8f4-9dc3ab955c74",
        "day_number": 15,
        "title": "Kamondo Stairs",
        "body": "The curving art nouveau staircase built by the Camondo banking family in the late 19th century, linking Karaköy’s old banking street to the Galata Tower."
      },
      {
        "id": "0e04fdb9-1f32-476e-bf37-eeeb0877fac1",
        "tour_id": "8d2caa23-e9d9-45a5-a8f4-9dc3ab955c74",
        "day_number": 16,
        "title": "Historic Areas of Istanbul",
        "body": "The historical city of Istanbul, the only city in the world located on two continents, was the capital of three great empires; Roman, Byzantine and the Ottoman Empire."
      },
      {
        "id": "72c1382a-c21b-4728-bdff-5b8be1f8b2ad",
        "tour_id": "8d2caa23-e9d9-45a5-a8f4-9dc3ab955c74",
        "day_number": 17,
        "title": "Karaköy",
        "body": "Karaköy is one of the oldest and most historic districts of the city, and is today an important commercial center and transport hub."
      },
      {
        "id": "4ed6f1dd-b4d4-4f16-b342-c5a08174a4ad",
        "tour_id": "8d2caa23-e9d9-45a5-a8f4-9dc3ab955c74",
        "day_number": 18,
        "title": "Galata köprüsü (seen from outside)",
        "body": "The bridge, which spans the two sides of the Golden Horn is an important place in the the daily life of the city."
      },
      {
        "id": "1024717a-01bc-4939-99cb-d39b487e9bac",
        "tour_id": "8d2caa23-e9d9-45a5-a8f4-9dc3ab955c74",
        "day_number": 19,
        "title": "Haliç",
        "body": "Halic (Golden Horn) means inlet in English separates the old and new sections of Istanbul."
      }
    ],
    "departuresList": [],
    "departure_days": "6 Days a Week"
  },
  {
    "id": "cac84395-f80e-4bd0-a2e8-108f3748f752",
    "slug": "byzantium-hagia-sophia-and-basilica-cistern-shared-tour",
    "title": "Byzantium Hagia Sophia and Basilica Cistern Shared Tour",
    "code": "BHS",
    "summary": "Discover Istanbul’s history on a 2.5-hour small-group tour of Hagia Sophia and the Basilica Cistern, guided by a licensed local expert. Enjoy a relaxed pace and easy ticket assistance.",
    "description": "Uncover Istanbul’s legendary past on this 2.5-hour walking tour of Hagia Sophia and the Basilica Cistern, guided by a licensed local expert. This small-group experience is perfect for travelers who want to explore at an easy pace, ask questions freely, and avoid getting lost in the crowds.\n\nEntrance tickets are not included in the tour price, but your guide will assist you with purchasing them at the meeting point — making it quick, simple, and stress-free.",
    "hero_image": "https://bokun.s3.amazonaws.com/31f6d936-2b0e-47bc-86c0-3801585c9dc0.jpg",
    "gallery": [
      "https://bokun.s3.amazonaws.com/31f6d936-2b0e-47bc-86c0-3801585c9dc0.jpg",
      "https://bokun.s3.amazonaws.com/5675dad6-72c8-4ce5-9cc1-9cc2f4a4dd0f.jpg",
      "https://bokun.s3.amazonaws.com/a7e3808f-3c53-4dcc-8bc2-02af9fc2bb44.jpg",
      "https://bokun.s3.amazonaws.com/7cbd070f-b73d-44ef-abf4-f12bb540ca88.jpg",
      "https://bokun.s3.amazonaws.com/7b823972-0219-4149-a478-9730d9c6741b.jpg",
      "https://bokun.s3.amazonaws.com/3559ac52-ee43-4bbe-82f4-9fe906994465.jpg",
      "https://bokun.s3.amazonaws.com/a17f9a87-c943-4680-9785-628d738300e0.jpg",
      "https://bokun.s3.amazonaws.com/3b2c2549-4ca6-4106-b7ab-8c60fa326717.jpg"
    ],
    "days": 1,
    "nights": 0,
    "price_cents": 11000,
    "deposit_cents": 11000,
    "currency": "EUR",
    "min_pax": 1,
    "max_pax": 10,
    "difficulty": "Easy",
    "themes": [
      "Istanbul",
      "Byzantium",
      "Hagia Sophia",
      "Ancient Engineering"
    ],
    "region": "Istanbul & Marmara",
    "continent": "Europe",
    "place": "Istanbul - Hagia Sophia & Underground",
    "countries": [
      "Türkiye"
    ],
    "includes": [
      "Guided tour with a professional, officially licensed English-speaking guide",
      "Small group experience (maximum 10 guests)",
      "Easy ticket purchase assistance at the start of the tour"
    ],
    "excludes": [
      "Hotel pickup/drop-off",
      "Meals or drinks",
      "If the all-inclusive option is not selected, the entrance fee of 80 EUR per person must be paid to the guide.",
      "You can pay the ticket prices your guide in cash (EUR/USD or TL) or by credit card"
    ],
    "adventure_level": 3,
    "culture_level": 4,
    "relaxation_level": 3,
    "is_featured": false,
    "is_published": true,
    "created_at": "2026-08-21T18:54:48.672309+00:00",
    "updated_at": "2026-11-23T00:00:00.000Z",
    "tour_type": "day",
    "duration_hours": 2,
    "meeting_point": "Foodie-ist Cafe and Brasserie, 13 Muhterem Efendi Sk",
    "activity_level": "3 - Active",
    "travel_style": "Spotlight",
    "best_time": "Apr–Jun & Sep–Oct",
    "meals_breakfasts": 0,
    "meals_lunches": 0,
    "meals_dinners": 0,
    "daysList": [
      {
        "id": "7b1cd142-436f-4f42-b6ee-16cf465c94b0",
        "tour_id": "cac84395-f80e-4bd0-a2e8-108f3748f752",
        "day_number": 1,
        "title": "Hagia Sophia",
        "body": "Step inside one of the world’s most historic landmarks — once a church, then a mosque, then a museum, and now a mosque again. Marvel at its incredible dome, calligraphy panels, and surviving mosaics."
      },
      {
        "id": "717ad740-1f3f-462b-b4a9-8e56d0ee1bef",
        "tour_id": "cac84395-f80e-4bd0-a2e8-108f3748f752",
        "day_number": 2,
        "title": "Basilica Cistern",
        "body": "Descend into the magical underworld of ancient Constantinople. Walk among marble columns and spot the eerie Medusa heads that guard this sunken palace."
      }
    ],
    "departuresList": [],
    "departure_days": "6 Days a Week"
  },
  {
    "id": "6437435b-4c98-4077-bb5d-6dbacfcfaf53",
    "slug": "immersive-eastern-turkiye",
    "title": "Immersive Eastern Türkiye: Culinary & Cultural Tour",
    "code": "IET",
    "summary": "Eastern Turkey is a land where history whispers through ancient stones, and every horizon reveals a story etched by time. This captivating region blends delicious cuisine, cultures, empires, and breathtaking natural beauty — a place where every destination leaves a lasting impression. We don't just show you destinations. we let you taste them. At Atlas global Tours, History and food come together",
    "description": "Eastern Turkey is a land where history whispers through ancient stones, and every horizon reveals a story etched by time. This captivating region blends delicious cuisine, cultures, empires, and breathtaking natural beauty — a place where every destination leaves a lasting impression. We don't just show you destinations. we let you taste them. At Atlas global Tours, History and food come together to create memories that last a lifetime. \n\nYour journey Starts in istanbul with Topkapi palace , blue mosque and delicious ottoman cuisine. Continues in Gaziantep, a culinary capital rich in culture and history. Visit the extraordinary Göbeklitepe, the world’s oldest known temple, Continue to Capital of Mezopotamia. Visit Mardin, Van & Kars city.\n\nStep further back in time as you explore these ancient settlements, then journey to Mount Nemrut for an unforgettable experience. Enjoy a rewarding hike to witness the colossal statues of the Commagene Kingdom and take in one of the most breathtaking sunset views in the region.\n\nMardin is the hidden gem of messopotamia. Amazing meals and great history blends here. Van Lake and Akdamar church , old Armenian Capital waits you...\n\nThis carefully curated journey offers the perfect blend of history, nature, and culture—an experience you will cherish long after your travels end.",
    "hero_image": "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-memet-soban-734730021-25893589-1-scaled.jpg",
    "gallery": [
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-memet-soban-734730021-25893589-1-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-husna-nur-ergin-478508509-27019882-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-osman-karagoz-314140183-18054264-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-bozanguzel-12651500-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-memet-soban-734730021-18466034-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-memet-soban-734730021-25893589-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-ozgursehrinfotografcisi-9283649-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-busra-bedel-1095132454-20808822-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-huseyin-kubat-297237942-29928093-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-osman-karagoz-314140183-18054267-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-furkanelveren-16161743-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-ahmet-hilmi-ermis-480844837-29996918-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/julia-char-S0Pd27QwbjU-unsplash-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/engin-akyurt-KYTCFLOuG60-unsplash-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/sanliurfa-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/victoria-shes-UC0HZdUitWY-unsplash-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/umit-yildirim-AcaR9tDeMmM-unsplash-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/gobeklitepe-in-sanliurfa-the-oldest-temple-of-the-2026-01-08-00-31-19-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/gobeklitepe-in-sanliurfa-the-oldest-temple-of-the-2026-01-08-00-31-13-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/gobeklitepe-in-sanliurfa-the-oldest-temple-of-the-2026-01-08-00-20-23-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/10/closeup-shot-of-traditional-syrian-food-meat-on-e-2025-02-11-16-51-05-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/10/close-up-of-middle-eastern-woman-serving-food-for-2026-01-07-02-27-49-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/10/bowl-with-various-pieces-of-turkish-delight-lokum-2026-01-06-10-19-30-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2022/03/snapsaga-nPDimBfQo6g-unsplash-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2022/03/pexels-sami-aksu-48867324-31028120-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2022/03/serhat-tug-uqWKfIgGnk8-unsplash-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2022/03/roxanne-desgagnes-jWqushQqmT4-unsplash-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2022/03/pexels-brc-sngn-959446-32142909-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2022/03/pexels-cihan-cimen-1725918569-28239906-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2022/03/pexels-ecenaz-keskin-17373847-32032333-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2022/03/pexels-efrail-tunc-746876534-18610068-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2022/03/igor-sporynin-XkJpVdda1BA-unsplash-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2022/03/aerial-drone-view-to-the-streets-of-the-old-city-m-2026-01-05-05-52-51-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2022/03/view-of-the-beautiful-old-town-of-matera-2026-01-08-06-42-40-utc-scaled.jpg"
    ],
    "days": 10,
    "nights": 9,
    "price_cents": 400000,
    "deposit_cents": 80000,
    "currency": "USD",
    "min_pax": 1,
    "max_pax": 10,
    "difficulty": "moderate",
    "themes": [
      "Kars & Ani",
      "Mount Ararat & Van",
      "Trabzon & Sümela",
      "Silk Road",
      "Culinary Heritage"
    ],
    "region": "Eastern & Southeastern Türkiye",
    "continent": "Europe",
    "place": "Eastern Türkiye & Black Sea",
    "countries": [
      "Türkiye"
    ],
    "includes": [
      "Accommodation for 9 nights in quality hotels with breakfast included",
      "Professional English-speaking guide throughout the tour",
      "Private transportation in air-conditioned vehicles",
      "All entrance fees",
      "2 Domestic Flights",
      "Meals: 9 breakfasts, 1 lunch and 6 dinners, including lunch with a local family"
    ],
    "excludes": [
      "Lunches and dinners not named in the itinerary",
      "International flights to/from Turkey",
      "Travel insurance (mandatory for participation)",
      "Tips and gratuities for guides, drivers, and service staff",
      "Visa fees and related entry permits for Turkey"
    ],
    "adventure_level": 3,
    "culture_level": 4,
    "relaxation_level": 3,
    "is_featured": false,
    "is_published": true,
    "created_at": "2026-08-21T18:37:18.641097+00:00",
    "updated_at": "2026-11-23T00:00:00.000Z",
    "tour_type": "multi_day",
    "duration_hours": null,
    "meeting_point": null,
    "activity_level": "3 - Active",
    "travel_style": "Spotlight",
    "best_time": "Apr–Jun & Sep–Oct",
    "meals_breakfasts": 9,
    "meals_lunches": 1,
    "meals_dinners": 6,
    "daysList": [
      {
        "id": "1e1d31ca-bdfc-4601-aafd-eb02e02ab52d",
        "tour_id": "6437435b-4c98-4077-bb5d-6dbacfcfaf53",
        "day_number": 1,
        "title": "istanbul Old Town & Traditional Ottoman Tastes",
        "body": "Merhaba ( Hello ) and Hoşgeldiniz ( Welcome ) to istanbul. Today we are looking forward to see you in the lobby at 1 pm. Your Guide will meet you with full of energy.\n\nAfter, you will starts old town City Tour With Your Professional Tour Guide. Your guide will show you historic city's hidden gems, including the amazing Blue Mosque, Hippodrome and listen amazing stories and myths...\n\nYou will learn lots about Ottoman life in TOPKAPI PALACE...\n\nYou will enjoy a traditional welcome dinner, where your guide will introduce you to some of the region’s most famous local dishes, including one of the finest specialties from Ottoman cuisine.\n\nOvernight in Istanbul\n\nAccommodation : Wyndham Istanbul old town or Similar"
      },
      {
        "id": "603368ed-78ab-4d4f-97ad-58ff7a0b826d",
        "tour_id": "6437435b-4c98-4077-bb5d-6dbacfcfaf53",
        "day_number": 2,
        "title": "Gaziantep & Famous Antep Baklava",
        "body": "This Morning we fly to Gaziantep city where the most famous baklava invented. Visit the world-renowned Zeugma Mosaic Museum, home to some of the most stunning Roman mosaics ever discovered, including the iconic “Gypsy Girl.” This museum offers a fascinating glimpse into the region’s ancient past. Wander through the charming alleys of the old bazaar area, including Bakırcılar Çarşısı (Coppersmith Bazaar), where you can watch artisans at work and shop for handcrafted souvenirs. For dinner, indulge in Gaziantep’s legendary cuisine at İmam Çağdaş, one of the most famous kebab restaurants in the country. Try local specialties such as Ali Nazik kebab, lamb skewers, and freshly baked lahmacun.\n\nOvernight in Gaziantep\n\nAccommodation : Hilton Garden inn or Similar"
      },
      {
        "id": "d811f296-26d2-4293-9f7f-2db08bb77c4d",
        "tour_id": "6437435b-4c98-4077-bb5d-6dbacfcfaf53",
        "day_number": 3,
        "title": "Adiyaman & Local Family Lunch",
        "body": "Enjoy a warm local family lunch in a village before continuing your journey to Mount Nemrut. In Adıyaman, you’ll experience authentic daily life as we visit a local Kurdish family in their home. Share a traditional meal, learn about their culture, and discover the stories behind their special dishes. Afterward, we drive to Mount Nemrut to see the giant stone heads and Watch the sun set over the colossal statues of this UNESCO World Heritage Site at 2,000 m.  \n\nOvernight in Adıyaman.\n\nAccommodation : Ramada by Wyndham Adiyaman or Similar"
      },
      {
        "id": "11f44968-bf45-4ddd-b81a-19ec06f235c1",
        "tour_id": "6437435b-4c98-4077-bb5d-6dbacfcfaf53",
        "day_number": 4,
        "title": "Göbeklitepe Temple & Traditional Sıra Gecesi Activity",
        "body": "Explore Göbeklitepe, the world’s oldest known temple complex and a UNESCO site. Visit the Şanlıurfa Archaeology Museum and the Mosaic Museum, home to the famous “Urfa Man” statue. Get ready this evening for enjoyable activity. Sıra Gecesi is a traditional social gathering from Şanlıurfa, combining music, food, and friendship into one unforgettable night.\n\nOvernight in sanliurfa\n\nAccommodation : Hilton Garden inn or similar"
      },
      {
        "id": "f0b20022-0ca3-49a5-85b9-e22975e562ca",
        "tour_id": "6437435b-4c98-4077-bb5d-6dbacfcfaf53",
        "day_number": 5,
        "title": "Şanlıurfa Old Town & Urfa Kebap Night",
        "body": "Head to Karahantepe and Soğmatar, mysterious ancient settlements linked to early civilizations. Overnight in Şanlıurfa. Visit the Şanlıurfa Archaeology Museum and the Mosaic Museum, home to the famous “Urfa Man” statue.\n\nToday you will try Urfa Kebab – The iconic local kebab made from seasoned minced meat grilled over charcoal. Less spicy than some other regional kebabs but deeply flavorful. Enjoy your meal.\n\nOvernight in Sanliurfa\n\nAccommodation : Hilton Garden inn or similar"
      },
      {
        "id": "264c7bc2-202d-4457-a8ea-7bac83a1ec11",
        "tour_id": "6437435b-4c98-4077-bb5d-6dbacfcfaf53",
        "day_number": 6,
        "title": "Mardin Old Town & Famous Turkish ice Cream",
        "body": "Today drive to Diyarbakir city to see unesco city walls and continue to Mesopotamia. After Hotel check-in, you will have orientation walk with your guide. Then treat yourself to delicious baklava served with traditional Turkish ice cream — a perfect way to end your journey with a sweet delight.\n\nOvernight in Mardin\n\nAccommodation : Kasım Efendi Konağı Boutique hotel or similar"
      },
      {
        "id": "a52cb1d0-f445-484a-a3d9-1997fa17887f",
        "tour_id": "6437435b-4c98-4077-bb5d-6dbacfcfaf53",
        "day_number": 7,
        "title": "Mardin & Traditional Mardin Tastes",
        "body": "Stroll through the atmospheric Old Town of Mardin with its golden stone houses. Explore Dara Ancient City, an important Byzantine site, and Deyrulzafaran Monastery, a spiritual center of the Syriac Orthodox Church.\n\nWe have a reservation for one of the popular traditional restaurant. You will have Mardin's signature meals like Kaburga Dolması Stuffed lamb ribs filled with rice, almonds, spices. Irok (Stuffed Kibbeh) and more interesting foods. Before we finish our experience, do not forget to have Kurdish traditional coffee Mırra.\n\nOvernight in Mardin\n\nAccommodation : Kasım Efendi Konağı Boutique hotel or similar"
      },
      {
        "id": "b0d94f9e-d2c8-47fc-9ac5-7375a4ce32fa",
        "tour_id": "6437435b-4c98-4077-bb5d-6dbacfcfaf53",
        "day_number": 8,
        "title": "Van & Traditional Local Dinner",
        "body": "Today we have long driving hours. Early Drive to scenic boat trip to Akdamar Island, where you will explore the beautifully preserved 10th-century Armenian Church of the Holy Cross set against the stunning backdrop of Lake Van. Afterwards, return to the mainland and visit the imposing Van Castle, offering breathtaking panoramic views over the lake and surrounding landscape. Continue your journey to Tatvan, a peaceful town nestled along the shores of Lake Van.\n\nOvernight in Van\n\nAccommodation : Double Tree by Hilton or Similar"
      },
      {
        "id": "7a1eb318-d0af-4188-bdff-3c8032043dce",
        "tour_id": "6437435b-4c98-4077-bb5d-6dbacfcfaf53",
        "day_number": 9,
        "title": "Kars & Famous Cheese Taste",
        "body": "Depart after delicious breakfast and Visit Ishak Paşa Palace on the way, an Ottoman-Persian architectural masterpiece, with views of Mount Ararat.\n\nWe will visit a cheese shop. Kars is famous for its Gravyer cheese (Swiss-style, nutty, aged) and rich Kars kaşar. The high-altitude pastures give the milk a unique aroma.\n\nOvernight in Kars\n\nAccommodation : Katarina Palace Hotel or Similar"
      },
      {
        "id": "f541f49d-fc91-4861-b11e-3fb811afb692",
        "tour_id": "6437435b-4c98-4077-bb5d-6dbacfcfaf53",
        "day_number": 10,
        "title": "Kars Ani Ruins & Fly back to istanbul",
        "body": "A city where the echoes of empires still linger in its streets. Discover Kars’s fascinating blend of Russian-era architecture, Ottoman heritage, and vibrant local culture. \n\nThis Afternoon, journey to the awe-inspiring Ani Ruins, the once-glorious medieval capital known as the “City of 1,001 Churches.” Perched dramatically on the border overlooking the Arpaçay River, Ani’s silent stone walls and towering cathedrals whisper tales of Silk Road traders, ancient kingdoms, and lost civilizations. Stroll among its hauntingly beautiful remains, from the grand Cathedral of Ani to the Church of the Redeemer, and feel the weight of history beneath your feet.\n\nWe have a afternoon flight to istanbul and Tour Ends in istanbul airport"
      }
    ],
    "departureRuns": [
      {
        "run": {
          "first": "2026-11-30",
          "count": 109,
          "everyDays": 7,
          "lengthDays": 9,
          "idPrefix": "dep-iet-"
        },
        "tour_id": "6437435b-4c98-4077-bb5d-6dbacfcfaf53",
        "price_cents": 400000,
        "deposit_cents": 80000,
        "capacity": 10,
        "seats_booked": 0,
        "status": "guaranteed",
        "created_at": "2026-11-23T00:00:00.000Z"
      }
    ],
    "single_supplement_cents": 50000,
    "single_supplement_percent": 14,
    "departure_days": "Every Monday"
  },
  {
    "id": "32aa3df5-92bb-4f5f-8f20-a4df3f242746",
    "slug": "hike-bike-kayak-in-kas-turkey",
    "title": "Kaş: Hike, Bike, Kayak & Dive",
    "code": "KAS",
    "summary": "Explore Kaş: Nature, History, and the Sea – A Perfect Mediterranean Escape",
    "description": "Explore Kaş: Nature, History, and the Sea – A Perfect Mediterranean Escape\n\nNestled along the stunning turquoise coast of Turkey, Kaş offers the perfect mix of adventure, culture, and relaxation. Start your journey with trade two wheels for a paddle and head out on a kayaking adventure over the sunken city of Kekova. Glide across crystal-clear waters as you pass over ancient ruins submerged just beneath the surface, and stop by the charming village of Kaleköy (Simena), only accessible by boat or foot. It’s a peaceful, unforgettable way to connect with the region’s deep history. Bike ride through the scenic hills and coastline, where olive groves, ancient ruins, and panoramic sea views await at every turn. Whether you're cycling through peaceful villages or challenging yourself on mountain paths, it's a refreshing way to experience the natural beauty of the region. For a journey even further back in time, visit the ancient Lycian sites of Letoon and Xanthos. These UNESCO World Heritage Sites are home to stunning temple ruins, grand theaters, and mysterious inscriptions. Walking among the stones, you’ll feel the echoes of civilizations that flourished thousands of years ago. To cool off, head inland to Saklıkent Gorge, one of the deepest canyons in Turkey. Walk through the icy mountain stream, splash through narrow passages carved by centuries of water, or just relax in one of the riverside cafes with your feet in the water. It’s the perfect spot to recharge and escape the summer heat.\n\nCap off your Kaş adventure with a full-day boat trip along the coast. Sail to hidden bays, swim in secluded coves, and snorkel above vibrant underwater life. Enjoy a freshly prepared Turkish lunch onboard, bask in the sun, and let the rhythm of the waves carry your worries away. It’s the ultimate blend of leisure and exploration.\n\nDay By Day itinerary\n\nDay 1. Free Arrival Transfer & Welcome Meeting\n\nDay 2. Sea Kayaking at Kekova Area\n\nDay 3. Biking in Kaş\n\nDay 4. Hike in Lycian Way ( 15 km )\n\nDay 5. Letoon Santhos ( unesco ) and Saklıkent Gorge\n\nDay 6. Hike Lycian Way & Full Day Boat Trip\n\nDay 7. Departure",
    "hero_image": "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/04/panoramic-view-from-the-mountain-over-the-kas-rive-2026-01-07-02-04-16-utc-scaled.jpg",
    "gallery": [
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/04/panoramic-view-from-the-mountain-over-the-kas-rive-2026-01-07-02-04-16-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/04/people-traveling-along-the-sea-coast-of-turkey-2026-01-06-09-42-00-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/04/summer-vacation-background-2026-01-08-06-13-59-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/04/tourist-enjoying-and-watching-the-panoramic-coastl-2026-01-09-14-11-47-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/04/man-with-sitting-on-top-of-hill-and-enjoying-on-vi-2026-01-05-00-15-22-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/04/man-hiker-relaxing-in-the-mountains-2026-01-08-08-13-10-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/04/lycian-way-2026-01-07-01-31-14-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/04/couple-hiking-mount-charleston-wilderness-trail-2026-01-09-09-15-38-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/04/beautiful-nature-landscapes-in-turkey-mountains-l-2026-01-11-10-03-52-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/04/ancient-lycian-city-of-arykanda-2026-01-08-00-55-33-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/04/wonderful-sandy-beach-at-aegean-sea-on-sithonia-h-2026-01-09-13-41-45-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/04/woman-with-mountain-bike-watching-a-valley-below-2026-01-09-10-07-50-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/04/woman-standing-on-rocky-trail-in-forest-holding-pu-2026-01-09-11-57-43-utc.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/04/view-of-two-bicycles-by-an-old-tall-tree-in-a-fiel-2026-01-07-23-12-50-utc-scaled.jpeg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/04/vertical-low-angle-shot-of-a-happy-young-woman-cyc-2026-01-11-08-39-31-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/04/two-young-couples-taking-a-picture-of-themselves-2026-01-11-08-05-23-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/04/two-young-couples-standing-with-mountain-bikes-2026-01-11-08-05-52-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/04/two-professional-male-cyclists-riding-their-racing-2026-01-08-06-56-32-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/04/two-canoe-kayak-with-oar-in-vast-blue-calm-greek-s-2026-01-06-09-40-59-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/04/tourist-standing-on-turkish-mountains-background-2026-01-09-00-44-31-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/04/sea-kayaking-in-dubrovnik-tourists-kayak-past-buz-2026-01-05-00-57-02-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/04/overjoyed-couple-of-caucasian-adult-tourist-man-an-2026-01-08-06-33-30-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/04/mountain-biking-2026-01-11-10-31-51-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/04/mother-and-kids-kayaking-on-sea-near-korcula-islan-2026-01-08-06-57-12-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/04/men-cycling-mountain-road-at-morning-2026-01-06-11-01-14-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/04/kayaking-in-the-koh-tao-island-2026-01-09-06-33-16-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/04/kayaking-in-mediterranean-sea-2026-01-09-14-04-58-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/04/happy-couple-of-tourist-taking-selfie-inside-a-kay-2026-01-08-06-37-36-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/04/greece-kefalonia-fiskardo-kayaks-in-a-row-on-s-2026-01-11-09-52-50-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/04/active-couples-wearing-helmets-riding-bikes-in-cou-2026-01-11-09-58-13-utc-scaled.jpg"
    ],
    "days": 7,
    "nights": 6,
    "price_cents": 280000,
    "deposit_cents": 56000,
    "currency": "USD",
    "min_pax": 1,
    "max_pax": 10,
    "difficulty": "moderate",
    "themes": [
      "Active & Adventure",
      "Sea Kayaking",
      "Lycian Coast",
      "Mediterranean Sea"
    ],
    "region": "Aegean & Turquoise Coast",
    "continent": "Europe",
    "place": "Kaş & Kekova Sunken City",
    "countries": [
      "Türkiye"
    ],
    "includes": [
      "6 nights accommodation in centrally located boutique hotel in Kaş",
      "Daily breakfast",
      "Welcome dinner on Day 1",
      "Professional English-speaking local guide throughout the tour",
      "All activities listed in the itinerary, including:",
      "Sea kayaking tour in Kekova",
      "Guided mountain biking tour",
      "Letoon, Xanthos & Saklıkent Gorge day tour",
      "Apollonia to Aperlai Hike & Boat Trip",
      "All necessary equipment (kayak, paddles, bikes, helmets, life vests)",
      "Transportation for all excursions and transfers during the tour",
      "Entrance fees to archaeological sites, national parks, and museums listed",
      "Lunches on Days 2, 5 and 6 (Day 6 on the boat)",
      "Airport Arrival transfer"
    ],
    "excludes": [
      "International and domestic flights",
      "Travel insurance (required)",
      "Lunches and dinners not specified in the itinerary",
      "Personal expenses (souvenirs, drinks, etc.)",
      "Gratuities for guides and drivers",
      "Optional activities or excursions not included in the program",
      "Entry fees to additional sites not listed in the inclusions"
    ],
    "adventure_level": 3,
    "culture_level": 4,
    "relaxation_level": 3,
    "is_featured": false,
    "is_published": true,
    "created_at": "2026-08-21T18:37:16.315951+00:00",
    "updated_at": "2026-11-23T00:00:00.000Z",
    "tour_type": "multi_day",
    "duration_hours": null,
    "meeting_point": null,
    "activity_level": "3 - Active",
    "travel_style": "Spotlight",
    "best_time": "Apr–Jun & Sep–Oct",
    "meals_breakfasts": 6,
    "meals_lunches": 3,
    "meals_dinners": 1,
    "daysList": [
      {
        "id": "d17e038f-82f7-4aca-937a-8f2d70d430d8",
        "tour_id": "32aa3df5-92bb-4f5f-8f20-a4df3f242746",
        "day_number": 1,
        "title": "Airport to Kaş - Welcome Day",
        "body": "Arrive to Dalaman Airport. Drive to charming coastal town of Kaş and settle into your accommodation. Take time to explore the harbor, local boutiques, and ancient theater. In the evening, meet your guide and fellow adventurers for a welcome dinner and briefing on the exciting week ahead.\n\nIncluded: Airport transfer (optional), hotel check-in, welcome dinner, orientation. Welcome meeting at 6pm and welcome dinner included.\n\nAccommodation : Payam Boutique Hotel or Similar"
      },
      {
        "id": "45eb2c9a-0e47-4b2a-b1a5-a33c1bd95450",
        "tour_id": "32aa3df5-92bb-4f5f-8f20-a4df3f242746",
        "day_number": 2,
        "title": "Kaş - Sea kayaking - Paddle Through History",
        "body": "Head to the calm turquoise waters of Kekova for a guided sea kayaking tour over the sunken city of Simena. Glide past Lycian tombs, ancient ruins, and charming island villages. Swim in hidden coves and enjoy a local lunch by the sea. ( included )\n\nAccommodation : Payam Boutique Hotel or Similar\n\nHighlights:\n\nPaddle over submerged ruins\n\nVisit Simena Castle (optional hike)\n\nSnorkeling break in crystal-clear waters"
      },
      {
        "id": "f2878cb3-f96f-4f3a-a737-82454fe325d9",
        "tour_id": "32aa3df5-92bb-4f5f-8f20-a4df3f242746",
        "day_number": 3,
        "title": "Kaş - Mountain Biking in Kaş – Rugged, Real, and Wildly Beautiful",
        "body": "Get off the beaten path with a mountain biking tour through pine forests, mountain villages, and panoramic viewpoints. This route blends dirt trails and quiet rural roads, offering a thrilling yet accessible ride.\n\nAccommodation : Payam Boutique Hotel or Similar\n\nHighlights:\n\nScenic countryside and sea views\n\nLocal tea house stop in a traditional village\n\nOption to ride down to Limanağzı beach"
      },
      {
        "id": "a7c91ffd-d142-4281-bc78-4507133e0713",
        "tour_id": "32aa3df5-92bb-4f5f-8f20-a4df3f242746",
        "day_number": 4,
        "title": "Kaş Famous Diving Experience – Discover the Underwater World",
        "body": "Today, explore why Kaş is considered one of the best diving destinations in Turkey. With its crystal-clear Mediterranean waters, rich marine life, and fascinating underwater archaeological sites, Kaş offers an unforgettable scuba diving adventure.\n\nAccommodation : Payam Boutique Hotel or Similar\n\nDive Program:\n\n2 guided dives (for certified divers)\n\nIntroductory dive option available for beginners\n\nSmall groups with experienced dive masters\n\nAll equipment included\n\nBetween dives, relax on the boat, swim in turquoise waters, and enjoy the stunning coastal views of Kaş.\n\nDifficulty: Easy to Moderate (no experience required for discovery dive)\n\nOvernight in Kaş."
      },
      {
        "id": "d1751744-a4c0-4bc5-a498-c3c758cd51e7",
        "tour_id": "32aa3df5-92bb-4f5f-8f20-a4df3f242746",
        "day_number": 5,
        "title": "Kaş - Letoon, Xanthos & Saklıkent Gorge (UNESCO & Natural Wonders)",
        "body": "Discover the ancient Lycian capital Xanthos and the sacred city of Letoon, both UNESCO World Heritage Sites. After exploring the ruins, cool off with a walk through Saklıkent Gorge, one of Turkey’s deepest canyons.\n\nAccommodation : Payam Boutique Hotel or Similar\n\nHighlights:\n\nWalk in icy mountain waters\n\nExplore temples, theaters, and tombs\n\nLunch by the river"
      },
      {
        "id": "f827a710-35e8-4531-ad4d-da04e6a7e1c7",
        "tour_id": "32aa3df5-92bb-4f5f-8f20-a4df3f242746",
        "day_number": 6,
        "title": "Kaş - Hike from Apollonia to Aperlai & Boat Trip Adventure",
        "body": "Begin with a beautiful Lycian hike from the hilltop ruins of Apollonia to the hidden bay of Aperlai. After arriving at the sea, enjoy a relaxing boat trip with swimming stops and a freshly prepared lunch on board.\n\nAccommodation : Payam Boutique Hotel or Similar\n\nHighlights:\n\nRemote Lycian ruins\n\nForested trails and wild herbs\n\nBoat cruise in crystal-clear waters"
      },
      {
        "id": "a12cb21a-2ed4-4d75-b26d-a02057b43a9f",
        "tour_id": "32aa3df5-92bb-4f5f-8f20-a4df3f242746",
        "day_number": 7,
        "title": "Kaş - Departure Day",
        "body": "After breakfast, say goodbye to your guide and group. Take home unforgettable memories of ancient trails, wild landscapes, and turquoise waters.\n\nAs you embark on your journey home, may the memories you've gathered during our trip stay with you like treasures in your heart.\nSafe travels and may your path ahead be as enriching and joyful as your time here. Until we meet again, cherish the moments and carry a piece of Turkey's spirit with you wherever you go.\nFarewell and best wishes for your future adventures!\n\nWarm regards\nAGT GROUP LLC TEAM"
      }
    ],
    "departureRuns": [
      {
        "run": {
          "first": "2026-11-29",
          "count": 110,
          "everyDays": 7,
          "lengthDays": 6,
          "idPrefix": "dep-kas-"
        },
        "tour_id": "32aa3df5-92bb-4f5f-8f20-a4df3f242746",
        "price_cents": 280000,
        "deposit_cents": 56000,
        "capacity": 10,
        "seats_booked": 0,
        "status": "guaranteed",
        "created_at": "2026-11-23T00:00:00.000Z"
      }
    ],
    "single_supplement_cents": 55000,
    "single_supplement_percent": 22,
    "departure_days": "Every Sunday"
  },
  {
    "id": "1e90f326-7aec-4c07-9ebe-56787e59a3b7",
    "slug": "immersive-aegean-turkiye-culinary-cultural-tour",
    "title": "Immersive Aegean Türkiye: Culinary & Cultural Tour",
    "code": "IAT",
    "summary": "Trace the legendary stories of Western Türkiye as ancient history, natural wonders, and delicious cuisine of course ... We don’t just show you destinations – we let you taste them. At Atlas Global Tours, history and food come together to create memories that last a lifetime.",
    "description": "Trace the legendary stories of Western Türkiye as ancient history, natural wonders, and delicious cuisine of course ... We don’t just show you destinations – we let you taste them. At Atlas Global Tours, history and food come together to create memories that last a lifetime.\n\nWelcome to More than 1000 years capital Constantinople today's istanbul, visit Topkapi palace and Blue mosque.\n\nBegin on the windswept cliffs of Gallipoli, where the Aegean Sea meets a powerful legacy. Walk through memorials and quiet cemeteries, reflecting on the courage and sacrifice of the ANZAC soldiers.\n\nJourney to the myth-laden ruins of Troy, where archaeologists unearthed layers of civilizations and where the legendary Trojan War is said to have taken place. Stand where myths met reality and imagine the echo of ancient footsteps.\n\nVisit Ephesus Capital of Roman Asia Minor.\n\nNext, soak in the surreal beauty of Pamukkale. Walk barefoot along warm, white travertine terraces filled with mineral-rich pools, and explore Hierapolis, an ancient city built above a thermal spring.",
    "hero_image": "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/04/pexels-okan-demi-rcan-694014155-33278533-scaled.jpg",
    "gallery": [
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/04/pexels-okan-demi-rcan-694014155-33278533-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/04/pexels-okan-demi-rcan-694014155-33278525-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/04/pexels-nicole-ashley-rahayu-densmoor-3632088-9376012-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/04/pexels-okan-demi-rcan-694014155-33278535-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/03/beautiful-new-mosque-fatih-mosque-in-istanbul-tur-2026-01-07-07-30-27-utc-scaled.jpeg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/03/person-fishing-on-galata-bridge-with-istanbul-city-2025-12-31-01-01-36-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/03/maiden-tower-kiz-kulesi-istanbul-turkey-2026-01-09-07-56-05-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/03/variety-of-blue-fatima-eye-protective-amulets-aga-2026-01-08-22-26-55-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/03/spices-in-a-market-in-marrakesh-2026-01-05-00-24-57-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/03/top-view-of-suleymaniye-mosque-with-four-minaret-i-2026-01-06-08-58-06-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/03/glowing-lantern-lamp-in-a-row-2026-01-07-00-01-03-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/03/traditional-colorful-ceramic-plates-and-souvenirs-2026-01-07-05-50-03-utc-scaled.jpeg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/03/istanbul-view-on-the-bosphorus-with-a-ship-yacht-s-2026-01-06-09-21-16-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/04/anzac3-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/04/pexels-osmanozumut-8120863-scaled.jpg"
    ],
    "days": 7,
    "nights": 6,
    "price_cents": 280000,
    "deposit_cents": 56000,
    "currency": "USD",
    "min_pax": 1,
    "max_pax": 10,
    "difficulty": "moderate",
    "themes": [
      "Ephesus & Ancient Ionia",
      "Olive Groves & Wine",
      "Culinary Heritage",
      "Aegean Coast"
    ],
    "region": "Aegean & Turquoise Coast",
    "continent": "Europe",
    "place": "Aegean & Ephesus",
    "countries": [
      "Türkiye"
    ],
    "includes": [
      "Unique Boutique Hotels or Brand Hotels",
      "Meals: 6 breakfasts, 1 lunch and 4 dinners",
      "Private Mini Bus with A/C.",
      "All Entrance fees",
      "Tour Leader / Tour Guide, 5+ More Years Experience",
      "Cooking Class"
    ],
    "excludes": [
      "Lunches and dinners not named in the itinerary",
      "International Airfare",
      "Your travel and medical insurance",
      "Tip & Gestures",
      "Optional Activity, Hot Air Ballooning"
    ],
    "adventure_level": 3,
    "culture_level": 4,
    "relaxation_level": 3,
    "is_featured": false,
    "is_published": true,
    "created_at": "2026-08-21T18:37:15.411278+00:00",
    "updated_at": "2026-11-23T00:00:00.000Z",
    "tour_type": "multi_day",
    "duration_hours": null,
    "meeting_point": null,
    "activity_level": "3 - Active",
    "travel_style": "Spotlight",
    "best_time": "Apr–Jun & Sep–Oct",
    "meals_breakfasts": 6,
    "meals_lunches": 1,
    "meals_dinners": 4,
    "daysList": [
      {
        "id": "0eb2bf45-9657-446b-985f-389c73c86729",
        "tour_id": "1e90f326-7aec-4c07-9ebe-56787e59a3b7",
        "day_number": 1,
        "title": "Old Town Visit & Traditional Ottoman Tastes",
        "body": "Merhaba ( Hello ) and Hoşgeldiniz ( Welcome ) to istanbul. Today we are looking forward to see you in the lobby at 1 pm. Your Guide will meet you with full of energy.\n\nAfter, you will starts old town City Tour With Your Professional Tour Guide. Your guide will show you historic city's hidden gems, including the amazing Blue Mosque, Hippodrome and listen amazing stories and myths...\n\nYou will learn lots about Ottoman life in TOPKAPI PALACE...\n\nYou will enjoy a traditional welcome dinner, where your guide will introduce you to some of the region’s most famous local dishes, including one of the finest specialties from Ottoman cuisine.\n\nAccommodation : Wyndham Istanbul old town or Similar"
      },
      {
        "id": "b89a49bc-6851-44c2-89f1-b41b3e8fc78f",
        "tour_id": "1e90f326-7aec-4c07-9ebe-56787e59a3b7",
        "day_number": 2,
        "title": "Gallipoli & Meyhane Food Culture",
        "body": "Today we sett off from istanbul to visit famous Gallipoli Anzac site. After a 4 hours short driving, We reach the site of Gallipoli's key Battlefields, Memorials and cemeteries. Reflect at an Anzac cove, Lone Pine cemetery and Chunuk Bair, while gaining deep insights into bravery and sacrifice of Anzac troops through expert commentary. This journey offers a respectful  and moving tribute to a significant chapter in history.\n\nToday you will experience Meyhane culture which is a central part of traditional Ottoman and modern Turkish social life, especially in Istanbul and coastal cities.\n\nOvernight in Canakkale\n\nAccommodation : DoubleTree by Hilton or Similar"
      },
      {
        "id": "d90c35cf-7af3-4a71-8cd1-8d448edac014",
        "tour_id": "1e90f326-7aec-4c07-9ebe-56787e59a3b7",
        "day_number": 3,
        "title": "Legendary Troy & Famous Turkish Cheese Taste",
        "body": "Today we will depart from Çanakkale and head to Ephesus. Our first stop will be the historic site of Troy and Archeologican Museum, where you will explore the legendary ruins of this ancient city. \n\nToday at lunch , We will try Ezine cheese (Ezine peyniri) is one of Türkiye’s most famous and protected cheeses. Ezine cheese , some bread and Traditional Turkish tea is one of the best.\n\nOvernight in Selcuk.\n\nAccommodation : Celsus Boutique Hotel or Similar"
      },
      {
        "id": "13d196aa-9621-47e5-9e44-45fce4c0fd16",
        "tour_id": "1e90f326-7aec-4c07-9ebe-56787e59a3b7",
        "day_number": 4,
        "title": "Ancient Ephesus & Cooking Class",
        "body": "Begin with a visit to the grand Library of Celsus, visit St.john church an iconic symbol of the city's former glory. Explore the impressive Great Theater and stroll through the Historic Arcadian way. Marvel at the well-preserved Temple of Hadrian and the remains of the Roman Baths. Conclude with a visit to the Terrace Houses, showcasing the opulent lifestyle of Ephesus' elite. This immersive tour offers a deep dive into the rich history and architectural splendor of one of the best-preserved ancient cities. \n\nToday we have Turkish Cooking Class. Are you Ready for it ? Let cook with local chef and have a great dinner all together.\n\nOvernight in Selcuk\n\nAccommodation : Celsus Boutique Hotel or Similar"
      },
      {
        "id": "7471abd6-9d54-4ec7-9438-2b333fd3d3f9",
        "tour_id": "1e90f326-7aec-4c07-9ebe-56787e59a3b7",
        "day_number": 5,
        "title": "Antalya & Pamukkale",
        "body": "Experience the natural wonder of Pamukkale with our detailed itinerary. Start your day exploring the stunning white terraces of Pamukkale, formed by thermal mineral waters that create cascading pools. Enjoy s soak in the warm, mineral-rich waters of the thermal pools, taking in the breathtaking views of the surrounding landscape. Next, visit the ancient city of Hierapolis, where you can wander through the well-preserved ruins, including the ancient theater and Roman baths.\n\nOvernight in Antalya\n\nAccommodation : Ruin Adalia Boutique Hotel or Similar"
      },
      {
        "id": "35e106b8-4417-40e0-99de-b37395df4bb4",
        "tour_id": "1e90f326-7aec-4c07-9ebe-56787e59a3b7",
        "day_number": 6,
        "title": "Antalya & Mediterranian Sea Food Experience",
        "body": "This morning, we begin our exploration of the Old Town with a guided city tour. Our first stop is Hadrian’s Gate, one of the most iconic landmarks of the city. From there, we take a pleasant walk to the Roman Necropolis Museum, where you will gain insight into ancient burial traditions and local history.\n\nAlong the way, we’ll enjoy a taste of delicious Turkish ice cream before continuing to discover the remains of the Old Seljuk civilization settlements. After the guided visits, you will have some free time to wander through the charming streets and enjoy shopping at your own pace.\n\nIn the evening, get ready for a memorable sunset dinner, the perfect way to end a day full of history and culture.\n\nOvernight in Antalya\n\nAccommodation : Ruin Adalia Boutique Hotel or Similar"
      },
      {
        "id": "94403bf2-d3fb-46eb-bc6d-f0f5bd7bb7ab",
        "tour_id": "1e90f326-7aec-4c07-9ebe-56787e59a3b7",
        "day_number": 7,
        "title": "Flight Back to istanbul & Tour ends",
        "body": "Today we fly back to istanbul in the morning and tour ends at the airport\n\nAs you embark on your journey home, may the memories you're gathered during our trip stay with you like treasures in your heart.\n\nOur team will ensure you have all the details for your onward journey, whether you're heading to the airport or continuing your travels.  Safe travels and thank you for joining us on this incredible adventure !\n\nFarewell and Best wishes for your future adventures!\n\nWe wish to see you again in another great Atlas Global Tours."
      }
    ],
    "departureRuns": [
      {
        "run": {
          "first": "2026-11-29",
          "count": 110,
          "everyDays": 7,
          "lengthDays": 6,
          "idPrefix": "dep-iat-"
        },
        "tour_id": "1e90f326-7aec-4c07-9ebe-56787e59a3b7",
        "price_cents": 280000,
        "deposit_cents": 56000,
        "capacity": 10,
        "seats_booked": 0,
        "status": "guaranteed",
        "created_at": "2026-11-23T00:00:00.000Z"
      }
    ],
    "single_supplement_cents": 50000,
    "single_supplement_percent": 22,
    "departure_days": "Every Sunday"
  },
  {
    "id": "df52c4a9-5a45-442c-a8f6-ff6e9c8b0545",
    "slug": "seven-churches-turkey",
    "title": "Christian Heritage Tour: Seven Churches of Revelation, Hagia Sophia, Chora & Nicaea",
    "code": "7CR",
    "summary": "Follow the footsteps of early Christianity on an extraordinary journey through the spiritual and historical heritage of Türkiye. Discover the Seven Churches of Revelation, explore some of the most remarkable Byzantine monuments in Istanbul, and visit Nicaea, the historic city where pivotal decisions shaped the foundati",
    "description": "Follow the footsteps of early Christianity on an extraordinary journey through the spiritual and historical heritage of Türkiye. Discover the Seven Churches of Revelation, explore some of the most remarkable Byzantine monuments in Istanbul, and visit Nicaea, the historic city where pivotal decisions shaped the foundations of Christian faith.\n\nBeginning in Istanbul, this journey takes you beyond the familiar landmarks to explore the stories, places, and communities that shaped Christianity throughout the centuries. Visit the magnificent Hagia Sophia, admire the extraordinary Byzantine mosaics and frescoes of the Chora Church, and discover Nicaea (modern-day İznik), where the First Council of Nicaea was held in AD 325, establishing a defining moment in Christian history.\n\nContinue into Western Türkiye, following the biblical route of the Seven Churches of Revelation: Ephesus, Smyrna, Pergamum, Thyatira, Sardis, Philadelphia, and Laodicea. Mentioned in the Book of Revelation, these ancient cities were important centres of early Christian life. Walk among impressive archaeological remains, explore ancient streets and sacred sites, and learn about the messages addressed to each church and their significance in the early Christian world.\n\nAlong the way, experience the remarkable connection between biblical history, Roman civilization, and Byzantine heritage. From the ancient city of Ephesus and the monumental remains of Pergamum to the impressive ruins of Sardis and Laodicea, every destination reveals another chapter in the story of Christianity.\n\nMore than a sightseeing tour, this is a meaningful cultural and spiritual journey through the landscapes where early Christianity took root and flourished. Accompanied by knowledgeable local guides, discover the history, traditions, and enduring legacy of Christian heritage in Türkiye.",
    "hero_image": "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/pexels-okan-demi-rcan-694014155-33278525-scaled.jpg",
    "gallery": [
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/pexels-okan-demi-rcan-694014155-33278525-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/pexels-ayse-58498816-17314051-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/pexels-okan-demi-rcan-694014155-33278533-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/pexels-okan-demi-rcan-694014155-33278535-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/pexels-okan-demi-rcan-694014155-33278536-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/pexels-okan-demi-rcan-694014155-33278539-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/12/hierapolis-ancient-city-pamukkale-turkey-young-wo-2025-01-09-15-33-57-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/vladyslav-cherkasenko-xH-cy_RP0tI-unsplash-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/sardis-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/smryna-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/pergamon-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/pergamon2-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/hagia-sophia-in-the-evening-istanbul-turkey-2026-03-17-04-24-17-utc-2.jpg"
    ],
    "days": 10,
    "nights": 9,
    "price_cents": 400000,
    "deposit_cents": 80000,
    "currency": "USD",
    "min_pax": 1,
    "max_pax": 10,
    "difficulty": "moderate",
    "themes": [
      "7 Churches of Revelation",
      "Ephesus & Sardis",
      "Early Christianity",
      "Biblical History"
    ],
    "region": "Aegean & Turquoise Coast",
    "continent": "Europe",
    "place": "Biblical Asia Minor & Aegean",
    "countries": [
      "Türkiye"
    ],
    "includes": [
      "Professional guide",
      "Private transport between sites",
      "Entry fees to archaeological sites & Museums",
      "Accommodation with breakfast",
      "1 Domestic Flight",
      "Welcome dinner on day 1"
    ],
    "excludes": [
      "Lunches, and dinners after day 1",
      "Tips for guide/driver",
      "Personal expenses",
      "Travel insurance"
    ],
    "adventure_level": 3,
    "culture_level": 4,
    "relaxation_level": 3,
    "is_featured": false,
    "is_published": true,
    "created_at": "2026-08-21T18:37:17.626457+00:00",
    "updated_at": "2026-11-23T00:00:00.000Z",
    "tour_type": "multi_day",
    "duration_hours": null,
    "meeting_point": null,
    "activity_level": "3 - Active",
    "travel_style": "Spotlight",
    "best_time": "Apr–Jun & Sep–Oct",
    "meals_breakfasts": 9,
    "meals_lunches": 0,
    "meals_dinners": 1,
    "daysList": [
      {
        "id": "c023af89-9e8f-4e23-b6ae-3428928b532b",
        "tour_id": "df52c4a9-5a45-442c-a8f6-ff6e9c8b0545",
        "day_number": 1,
        "title": "Arrival in Istanbul",
        "body": "Arrival, airport transfer and hotel check-in. 6 pm welcome meeting and dinner.\n\nAccommodation: Wyndham Old Town Hotel or Similar ( 4 * )"
      },
      {
        "id": "95d2d6c1-b16e-40fe-a428-87c168751024",
        "tour_id": "df52c4a9-5a45-442c-a8f6-ff6e9c8b0545",
        "day_number": 2,
        "title": "Byzantine & Christian Istanbul",
        "body": "Visit Hagia Sophia, the Hippodrome, Chora Church and the Ecumenical Patriarchate at Fener.\n\nAccommodation: Wyndham Old Town Hotel or Similar ( 4 * )"
      },
      {
        "id": "33fc61c0-550c-498d-b9c9-1ad86e189fab",
        "tour_id": "df52c4a9-5a45-442c-a8f6-ff6e9c8b0545",
        "day_number": 3,
        "title": "Istanbul | Nicaea (İznik)",
        "body": "Travel to historic Nicaea. Visit the Hagia Sophia of Nicaea, ancient city walls and sites associated with the First and Seventh Ecumenical Councils.\n\nAccommodation: Limeades Hotel or Similar | Iznik"
      },
      {
        "id": "e53d10f5-636d-4f76-951e-c6ab6e9dccc9",
        "tour_id": "df52c4a9-5a45-442c-a8f6-ff6e9c8b0545",
        "day_number": 4,
        "title": "iznik | Pergamon",
        "body": "Drive to Pegamon. Visit ancient Pergamon, one of the Seven Churches of Revelation. Explore the Acropolis and ancient city.\n\nAccommodation: Hera Boutique Hotel or Similar ( 4 * )"
      },
      {
        "id": "c4fe1e53-b592-49cd-bdf4-5394e3eae114",
        "tour_id": "df52c4a9-5a45-442c-a8f6-ff6e9c8b0545",
        "day_number": 5,
        "title": "Pergamon | Thyatira | Sardis",
        "body": "Visit Thyatira in Akhisar, followed by Sardis, the ancient capital of Lydia and another important Christian community.\n\nAccommodation:  Double Tree by Hilton or similar ( 4 * )"
      },
      {
        "id": "c8d079aa-0b36-4237-ad19-cbd604c22dde",
        "tour_id": "df52c4a9-5a45-442c-a8f6-ff6e9c8b0545",
        "day_number": 6,
        "title": "Philadelphia | Laodicea",
        "body": "Visit Philadelphia (Alaşehir), the sixth Church of Revelation. Continue to Laodicea and explore the Laodicea. The seventh Church of Revelation. Explore its impressive archaeological remains before visiting Hierapolis and the Tomb of St. Philip.\n\nAccommodation: Hierapark Hotel or Similar ( 5 * )"
      },
      {
        "id": "b67439fc-b2b1-4ac2-9fc6-8f7b8c0c6a1c",
        "tour_id": "df52c4a9-5a45-442c-a8f6-ff6e9c8b0545",
        "day_number": 7,
        "title": "Pamukkale | Hierapolis",
        "body": "Explore its impressive archaeological remains before visiting Hierapolis and the Tomb of St. Philip.\n\nAccommodation: Hierapark Hotel or Similar ( 5 * )"
      },
      {
        "id": "981daffc-6ceb-4b1d-a18f-71a0991eba24",
        "tour_id": "df52c4a9-5a45-442c-a8f6-ff6e9c8b0545",
        "day_number": 8,
        "title": "Pamukkale | Ephesus",
        "body": "Travel to Ephesus. Explore the ancient city, including the Library of Celsus and Great Theatre. Visit the House of the Virgin Mary and Basilica of St. John.\n\nAccommodation: La Vista Boutique Hotel or Similar"
      },
      {
        "id": "79ba6778-a309-4408-a5ac-186b63edddc2",
        "tour_id": "df52c4a9-5a45-442c-a8f6-ff6e9c8b0545",
        "day_number": 9,
        "title": "Ephesus | Izmir",
        "body": "Explore the Agora of Smyrna and the Church of St. Polycarp.\n\nAccommodation: La Vista Boutique Hotel or Similar"
      },
      {
        "id": "a8953db0-d47c-4ca6-8c84-2f2d3df45959",
        "tour_id": "df52c4a9-5a45-442c-a8f6-ff6e9c8b0545",
        "day_number": 10,
        "title": "Flight to Istanbul",
        "body": "Morning flight to istanbul and Tour Finishes at the airport.\n\nThank you for Choosing Atlas Global Tours"
      }
    ],
    "departureRuns": [
      {
        "run": {
          "first": "2026-11-29",
          "count": 110,
          "everyDays": 7,
          "lengthDays": 9,
          "idPrefix": "dep-7cr-"
        },
        "tour_id": "df52c4a9-5a45-442c-a8f6-ff6e9c8b0545",
        "price_cents": 400000,
        "deposit_cents": 80000,
        "capacity": 10,
        "seats_booked": 0,
        "status": "guaranteed",
        "created_at": "2026-11-23T00:00:00.000Z"
      }
    ],
    "single_supplement_cents": 50000,
    "single_supplement_percent": 14,
    "departure_days": "Every Sunday"
  },
  {
    "id": "25d9f18c-e79f-4e38-a9a3-4761533869d6",
    "slug": "shortbreak-eastern-turkiye",
    "title": "Immersive Southeastern Türkiye: Culinary & Cultural Tour",
    "code": "ISET",
    "summary": "Experience the timeless beauty and cultural depth of Türkiye on this unforgettable 6-day journey. Ancient history, natural wonders, and delicious cuisines ... We don’t just show you destinations – we let you taste them. At Atlas Global Tours, history and food come together to create memories that last a lifetime.",
    "description": "Experience the timeless beauty and cultural depth of Türkiye on this unforgettable 6-day journey. Ancient history, natural wonders, and delicious cuisines ... We don’t just show you destinations – we let you taste them. At Atlas Global Tours, history and food come together to create memories that last a lifetime.\n\nBegin your adventure in Istanbul, where East meets West, and explore the city’s most iconic landmarks — the majestic Topkapı Palace, the awe-inspiring Blue Mosque and the vibrant Grand Bazaar.\n\nContinue to Gaziantep famous with Baklava and kebabs, Şanlıurfa, the cradle of civilization, to uncover the mysteries of the ancient world at Göbeklitepe — the world’s oldest known temple. Immerse yourself in history at the Şanlıurfa Archaeological Museum and the Haleplibahçe Mosaic Museum, home to exquisite Roman-era artworks.\n\nYour journey concludes with an ascent to Mount Nemrut, a UNESCO World Heritage Site, where colossal stone statues stand guard over the tomb of King Antiochus I. Witness one of the most spectacular sunsets in Türkiye, a perfect finale to a tour that blends history, adventure, and breathtaking landscapes.",
    "hero_image": "https://oldsite.atlasglobaltours.com/wp-content/uploads/2022/03/2D8C3436_20180704160312891.jpg",
    "gallery": [
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2022/03/2D8C3436_20180704160312891.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2022/03/SANLIURFA-MUZESI-HALEPLIBAHCE-GULCANACAR-931.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2022/03/SANLIURFA-GOBEKLITEPE-AFIS-21.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/julia-char-S0Pd27QwbjU-unsplash-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/engin-akyurt-KYTCFLOuG60-unsplash-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/sanliurfa-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/victoria-shes-UC0HZdUitWY-unsplash-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/umit-yildirim-AcaR9tDeMmM-unsplash-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/gobeklitepe-in-sanliurfa-the-oldest-temple-of-the-2026-01-08-00-20-23-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2022/03/sanliurfa-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2022/03/tolga-ahmetler-rt7J3iHNpuo-unsplash-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2022/03/Topkapi-palace-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2022/03/umit-yildirim-AcaR9tDeMmM-unsplash-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2022/03/birgul-zengin-78h6uHmSUNk-unsplash-scaled.jpg"
    ],
    "days": 6,
    "nights": 5,
    "price_cents": 240000,
    "deposit_cents": 48000,
    "currency": "USD",
    "min_pax": 1,
    "max_pax": 10,
    "difficulty": "moderate",
    "themes": [
      "Göbeklitepe",
      "Gaziantep Food & Baklava",
      "Şanlıurfa & Nemrut",
      "Ancient Mesopotamia"
    ],
    "region": "Eastern & Southeastern Türkiye",
    "continent": "Europe",
    "place": "Southeastern Türkiye (Göbeklitepe & Urfa)",
    "countries": [
      "Türkiye"
    ],
    "includes": [
      "Unique Boutique Hotels or Brand Hotels",
      "Meals: 5 breakfasts, 1 lunch and 4 dinners",
      "Private Mini Bus with A/C. & Domestic Flights",
      "All Entrance Fees",
      "Tour Leader / Tour Guide : 5+ More Years Experience",
      "Lunch with Local Family",
      "Domestic flights"
    ],
    "excludes": [
      "Lunches and dinners not named in the itinerary",
      "Personal expenses",
      "Tips & Gestures",
      "Travel insurance"
    ],
    "adventure_level": 3,
    "culture_level": 4,
    "relaxation_level": 3,
    "is_featured": false,
    "is_published": true,
    "created_at": "2026-08-21T18:37:19.570765+00:00",
    "updated_at": "2026-11-23T00:00:00.000Z",
    "tour_type": "multi_day",
    "duration_hours": null,
    "meeting_point": null,
    "activity_level": "3 - Active",
    "travel_style": "Spotlight",
    "best_time": "Apr–Jun & Sep–Oct",
    "meals_breakfasts": 5,
    "meals_lunches": 1,
    "meals_dinners": 4,
    "daysList": [
      {
        "id": "dbe6f9dc-ae0b-46e6-bbfe-dd68551f8c48",
        "tour_id": "25d9f18c-e79f-4e38-a9a3-4761533869d6",
        "day_number": 1,
        "title": "istanbul Old Town & Traditional Ottoman Tastes",
        "body": "Welcome to Türkiye! Your adventure begins in the captivating city of Istanbul, celebrated for its rich history and unique location straddling two continents. Meet your tour leader and fellow travelers at 1:00 pm for a welcome meeting in the hotel and trip briefing.\n\nAfter introductions, embark on a guided exploration of Istanbul’s enchanting Old Town. Visit the Topkapı Palace, the opulent residence of Ottoman sultans; admire the architectural splendor of the Blue Mosque; and stroll through the historic Hippodrome, once the heart of Byzantine civic life. Continue to the vibrant Grand Bazaar, one of the world’s oldest and largest covered markets, filled with colorful shops and local treasures.\n\nYou will enjoy a traditional welcome dinner, where your guide will introduce you to some of the region’s most famous local dishes, including one of the finest specialties from Ottoman cuisine.\n\nOvernight in istanbul\n\nAccommodation : Wyndham old Town or Similar"
      },
      {
        "id": "ee3b507f-01f4-4ae1-8ebe-3f1d64200e5e",
        "tour_id": "25d9f18c-e79f-4e38-a9a3-4761533869d6",
        "day_number": 2,
        "title": "Gaziantep & Famous Antep Baklava",
        "body": "This Morning we fly to Gaziantep city where the most famous baklava invented. Visit the world-renowned Zeugma Mosaic Museum, home to some of the most stunning Roman mosaics ever discovered, including the iconic “Gypsy Girl.” This museum offers a fascinating glimpse into the region’s ancient past. Wander through the charming alleys of the old bazaar area, including Bakırcılar Çarşısı (Coppersmith Bazaar), where you can watch artisans at work and shop for handcrafted souvenirs. For dinner, indulge in Gaziantep’s legendary cuisine at İmam Çağdaş, one of the most famous kebab restaurants in the country. Try local specialties such as Ali Nazik kebab, lamb skewers, and freshly baked lahmacun.\n\nOvernight in Gaziantep\n\nAccommodation : Hilton Garden inn or Similar"
      },
      {
        "id": "46580a67-e923-44b2-b086-e5f27a942031",
        "tour_id": "25d9f18c-e79f-4e38-a9a3-4761533869d6",
        "day_number": 3,
        "title": "Adiyaman & Local Family Lunch",
        "body": "Enjoy a warm local family lunch in a village before continuing your journey to Mount Nemrut. In Adıyaman, you’ll experience authentic daily life as we visit a local Kurdish family in their home. Share a traditional meal, learn about their culture, and discover the stories behind their special dishes. Afterward, we drive to Mount Nemrut to see the giant stone heads and Watch the sun set over the colossal statues of this UNESCO World Heritage Site at 2,000 m.  \n\nOvernight in Adıyaman.\n\nAccommodation : Ramada by Wyndham Adiyaman or Similar"
      },
      {
        "id": "e5eaad7b-e860-42c7-908c-b6acbce5b8e8",
        "tour_id": "25d9f18c-e79f-4e38-a9a3-4761533869d6",
        "day_number": 4,
        "title": "Göbeklitepe Temple & Traditional Sıra Gecesi Activity",
        "body": "Explore Göbeklitepe, the world’s oldest known temple complex and a UNESCO site. Visit the Şanlıurfa Archaeology Museum and the Mosaic Museum, home to the famous “Urfa Man” statue. Get ready this evening for enjoyable activity. Sıra Gecesi is a traditional social gathering from Şanlıurfa, combining music, food, and friendship into one unforgettable night.\n\nOvernight in sanliurfa\n\nAccommodation : Hilton Garden inn or similar"
      },
      {
        "id": "65a8e673-b016-4bca-88f8-5e8133d95edc",
        "tour_id": "25d9f18c-e79f-4e38-a9a3-4761533869d6",
        "day_number": 5,
        "title": "Şanlıurfa Old Town & Urfa Kebap Night",
        "body": "Head to Karahantepe and Soğmatar, mysterious ancient settlements linked to early civilizations. Overnight in Şanlıurfa. Visit the Şanlıurfa Archaeology Museum and the Mosaic Museum, home to the famous “Urfa Man” statue.\n\nToday you will try Urfa Kebab – The iconic local kebab made from seasoned minced meat grilled over charcoal. Less spicy than some other regional kebabs but deeply flavorful. Enjoy your meal.\n\nAccommodation : Hilton Garden inn or similar"
      },
      {
        "id": "955cd6ab-a517-4219-946c-a5f92fff8f30",
        "tour_id": "25d9f18c-e79f-4e38-a9a3-4761533869d6",
        "day_number": 6,
        "title": "Return Flight & The Tour Ends",
        "body": "Today marks the final day of your journey. After breakfast, we’ll transfer you to sanliurfa Airport for your domestic flight back to Istanbul. We aim to secure the earliest available flight, but if morning flights are fully booked, you will be scheduled on the next available afternoon departure.\n\nThank you for visiting Türkiye and for choosing to travel with Atlas Global Tours LLC. It has been our pleasure to host you, and we hope to welcome you again on another unforgettable adventure in the future.\n\nTour ends in the airport"
      }
    ],
    "departureRuns": [
      {
        "run": {
          "first": "2026-11-30",
          "count": 109,
          "everyDays": 7,
          "lengthDays": 5,
          "idPrefix": "dep-iset-"
        },
        "tour_id": "25d9f18c-e79f-4e38-a9a3-4761533869d6",
        "price_cents": 240000,
        "deposit_cents": 48000,
        "capacity": 10,
        "seats_booked": 0,
        "status": "guaranteed",
        "created_at": "2026-11-23T00:00:00.000Z"
      }
    ],
    "single_supplement_cents": 65000,
    "single_supplement_percent": 31,
    "departure_days": "Every Monday"
  },
  {
    "id": "bcb621d1-3993-42d2-8cdc-465699c5138d",
    "slug": "immersive-western-turkiye",
    "title": "The Premium Journey Across Türkiye",
    "code": "PJT",
    "summary": "Straddling two continents, with one foot in Europe and the other in Asia, Türkiye has been the meeting point of civilizations for thousands of years. From mighty empires to remarkable archaeological treasures, its extraordinary heritage is unlike anywhere else in the world.",
    "description": "Straddling two continents, with one foot in Europe and the other in Asia, Türkiye has been the meeting point of civilizations for thousands of years. From mighty empires to remarkable archaeological treasures, its extraordinary heritage is unlike anywhere else in the world.\n\nWith Atlas Global Tours, this rich history comes alive. Accompanied by our knowledgeable local experts, journey from the imperial splendor of Istanbul to the timeless ruins of Ephesus, the surreal landscapes of Cappadocia, and beyond. Along the way, uncover fascinating stories, experience authentic traditions, and gain a deeper appreciation of Türkiye's remarkable cultural legacy.\n\nEvery aspect of your journey has been thoughtfully curated with your comfort in mind. We have carefully selected elegant hotels, exceptional restaurants, experienced professional guides, and first-class domestic flights to ensure a seamless and luxurious travel experience. From the moment you arrive until your departure, every detail is designed to provide effortless comfort, authentic experiences, and impeccable service.\n\nBecause at Atlas Global Tours, you are more than our guest, you are at the heart of everything we do.",
    "hero_image": "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-hasan-olker-2148049930-30050170-scaled.jpg",
    "gallery": [
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-hasan-olker-2148049930-30050170-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2022/03/luxury-yacht-deck-at-golden-hour-over-the-sea-2026-03-09-02-54-28-utc-scaled.jpeg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2022/03/whirling-figure-in-red-robe-in-darkness-2026-03-18-05-43-08-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-kubra-aydin-85161907-27137417-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-caglar-gelmis-762374035-27637374-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/10/closeup-shot-of-traditional-syrian-food-meat-on-e-2025-02-11-16-51-05-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/10/cooking-course-senior-male-chef-in-cook-uniform-2026-01-08-22-42-40-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/10/raki-glasses-and-seafood-appetizers-background-cl-2026-01-07-02-06-21-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/10/authentic-turkish-testi-kebab-cooked-in-earthenwar-2026-01-09-09-19-55-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/10/bowl-with-various-pieces-of-turkish-delight-lokum-2026-01-06-10-19-30-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/10/a-traditional-israeli-lunch-2026-01-07-23-16-51-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/10/caroline-attwood-z38uTGNpNnA-unsplash-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2022/03/igor-sporynin-XkJpVdda1BA-unsplash-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2022/03/roxanne-desgagnes-jWqushQqmT4-unsplash-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/julia-char-S0Pd27QwbjU-unsplash-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/engin-akyurt-KYTCFLOuG60-unsplash-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/victoria-shes-UC0HZdUitWY-unsplash-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2022/03/hierapolis-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2022/03/hierapolis2-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2022/03/amazing-sunset-over-cappadocia-turkey-europe-2026-01-08-23-30-12-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2022/03/balloons-in-love-valley-cappadocia-flights-in-go-2026-01-07-06-42-34-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2022/03/cappadocia-2026-01-07-00-11-52-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2022/03/horse-in-cappadocia-2026-01-07-01-44-38-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2022/03/hot-air-balloon-flying-over-rock-landscape-at-capp-2026-01-09-00-12-40-utc-scaled.jpg"
    ],
    "days": 10,
    "nights": 9,
    "price_cents": 1250000,
    "deposit_cents": 250000,
    "currency": "USD",
    "min_pax": 1,
    "max_pax": 10,
    "difficulty": "moderate",
    "themes": [
      "Istanbul to Cappadocia",
      "Pamukkale & Hierapolis",
      "Ephesus",
      "Highlights Circuit"
    ],
    "region": "Grand Türkiye & Rail",
    "continent": "Europe",
    "place": "Western Türkiye Classic Circuit",
    "countries": [
      "Türkiye"
    ],
    "includes": [
      "PREMIUM HOTELS WITH BUTLER SERVICE",
      "EXCLUSIVE ARCHAEOLOGICAL SITE VISIT - With your expert Private Guide and Dedicated Butler Service",
      "EXCLUSIVE DINING EXPERIENCES - The Michelin Guide and Gault&Millau Selections",
      "TURKISH AIRLINES FIRST CLASS FLIGHTS",
      "SPA AND WELLNESS TREATMENTS",
      "HOT AIR BALLOON RIDE",
      "PRIVATE BOSPHORUS SUNSET YACHT TOUR",
      "VIP TRANSPORTATION SERVICE",
      "PREMIUM GOURMET WINE TASTING EXPERIENCE",
      "UNIQUE WHIRLING DERVISH EXPERIENCE",
      "UNIQUE HAMAM EXPERIENCE",
      "MEALS: 9 BREAKFASTS, 1 LUNCH AND 7 DINNERS, PLUS A LUNCH OR DINNER ON DAY 2"
    ],
    "excludes": [
      "Tip & Gestures",
      "International Flights",
      "Travel insurance",
      "Lunches and dinners not named in the itinerary"
    ],
    "adventure_level": 3,
    "culture_level": 4,
    "relaxation_level": 3,
    "is_featured": true,
    "is_published": true,
    "created_at": "2026-08-21T18:37:19.299705+00:00",
    "updated_at": "2026-11-23T00:00:00.000Z",
    "tour_type": "multi_day",
    "duration_hours": null,
    "meeting_point": null,
    "activity_level": "3 - Active",
    "travel_style": "Spotlight",
    "best_time": "Apr–Jun & Sep–Oct",
    "meals_breakfasts": 9,
    "meals_lunches": 1,
    "meals_dinners": 7,
    "daysList": [
      {
        "id": "e83c5bc3-c62b-432a-819f-5f183edf1c8f",
        "tour_id": "bcb621d1-3993-42d2-8cdc-465699c5138d",
        "day_number": 1,
        "title": "Istanbul - Welcome meeting & Traditional Ottoman Tastes",
        "body": "Welcome to istanbul,  Today, You will have our VIP airport Greet & Meeting. After a short drive you will have a welcome cocktail in Ciragan Palace Kempinski hotel at 6:00 PM, where you’ll meet your tour guide and receive an overview of the journey ahead.\n\nThe history of the Çırağan Palace is much older than expected, dating back to 17th century. In that century, the location of the Palace was famously known as the \"Kazancıoğlu Gardens\". It was an important location that was designated as an Imperial Garden, a Hasbahçe, during the reign of . Sultan Ahmed I (r. 1603 - 1617) for the exclusive use of the sultan and his family. During the reign, Sultan Murad (r. 1623 - 1640) gifted the land to his daughter Kaya Sultan. It was then that the first imperial structure was built on the grounds.\n\nYou will enjoy a traditional welcome dinner in Michelin recommended Dinner, where your guide will introduce you to some of the region’s most famous local dishes, including one of the finest specialties from Ottoman cuisine.\n\nMeal : Welcome Dinner\n\nAccommodation : Ciragan Palace Kempinski Or Shangri-La Bosphorus"
      },
      {
        "id": "20d899ef-0b36-4d59-a09f-a91b50e08461",
        "tour_id": "bcb621d1-3993-42d2-8cdc-465699c5138d",
        "day_number": 2,
        "title": "istanbul - Ottoman Splendor & Bosphorus Luxury",
        "body": "After breakfast, meet your Well experinced Private guide and visit the magnificent Hagia Sophia and the Historic Topkapi Palace, including the fascinating Harem Section.\n\nIn the evening, board a Private Luxury Yacht Sunset Cruise with champagne service on the Bosphorus. Admire Istanbul's stunning skyline while enjoying champagne and gourmet canapés onboard.\n\nFor Lunch or Dinner, savor contemporary Turkish cuisine at a Michelin-recommended restaurant.\n\nAccommodation : Ciragan Palace Kempinski Or Shangri-La Bosphorus\n\nMeals : Breakfast & Lunch or Dinner"
      },
      {
        "id": "8c9062e1-5cd8-4a49-bb52-f3facf299088",
        "tour_id": "bcb621d1-3993-42d2-8cdc-465699c5138d",
        "day_number": 3,
        "title": "Bodrum - From Imperial Splendor to Aegean Serenity",
        "body": "Luxury Transfer to the airport for your morning Turkish Airlines first class flight to Bodrum. Upon arrival, check in to your luxury beachfront resort and enjoy time to relax by the Aegean Sea.\n\nLater, head to Yalıkavak Marina to enjoy a stylish sunset aperitif overlooking the yachts and waterfront.\n\nIn the afternoon, explore Bodrum's charming Old Town with your experienced private guide, including a visit to the impressive Bodrum Castle and its fascinating history.\n\nEnd the day with a seafood tasting dinner featuring the freshest local Aegean specialties.\n\nAccommodation : The Bodrum Edition or Susona Bodrum LXR Hotels & Resorts\n\nMeals: Breakfast & Dinner"
      },
      {
        "id": "756e3f45-5614-496e-95c8-57aaa31d12e1",
        "tour_id": "bcb621d1-3993-42d2-8cdc-465699c5138d",
        "day_number": 4,
        "title": "Bodrum - Premier Ephesus / Vineyard & Wellness Experience",
        "body": "After breakfast, depart with your experienced private guide for a full-day exploration of the ancient city of Ephesus, one of the best-preserved archaeological sites in the world. Discover its remarkable monuments and enjoy access to the fascinating Terrace Houses, once home to the city's wealthiest residents.\n\nIn the afternoon, savor a Tasting of Premium Anatolian wines during delicious Lunch and Exclusive visit to the Anatolian Weavers Association, where master artisans preserve the centuries-old tradition of Anatolian carpet weaving.\n\nReturn to Bodrum in the late afternoon and unwind with an included spa treatment at your luxury resort.\n\nAccommodation : The Bodrum Edition or Susona Bodrum LXR Hotels & Resorts\nMeals: Breakfast, Gourmet Lunch"
      },
      {
        "id": "2cf6ad59-c75d-4d20-b21d-97efc717b663",
        "tour_id": "bcb621d1-3993-42d2-8cdc-465699c5138d",
        "day_number": 5,
        "title": "Bodrum - Aphrodisias / Pamukkale & Thermal Wellness",
        "body": "Enjoy an early VIP departure from Bodrum and travel to the magnificent Aphrodisias, one of Türkiye's most impressive ancient cities, renowned for its remarkably preserved stadium, temple, and marble sculptures.\n\nContinue to Pamukkale to admire its iconic white travertine terraces and explore the ancient city of Hierapolis. Enjoy a private thermal spa experience, taking advantage of the region's famous mineral-rich waters.\n\nIn the late afternoon, drive back to Bodrum. This evening, enjoy dinner at your selected restaurant in town, celebrating another memorable day in Türkiye.\n\nAccommodation : The Bodrum Edition or Susona Bodrum LXR Hotels & Resorts\nMeals: Breakfast, Gourmet Dinner"
      },
      {
        "id": "50bfa70d-383c-4654-8720-8c84b6c65a1b",
        "tour_id": "bcb621d1-3993-42d2-8cdc-465699c5138d",
        "day_number": 6,
        "title": "Cappadocia - Luxury Escape / Valley Hike",
        "body": "After breakfast, transfer to the airport for your first class flight to Cappadocia. Upon arrival, check in to your luxury cave hotel and enjoy the unique atmosphere of this extraordinary region.\n\nIn the afternoon, join your private guide for a scenic valley walk through Cappadocia's spectacular landscapes, fairy chimneys, and rock-carved formations.\n\nAs the sun begins to set, head to an exclusive viewpoint and enjoy handcrafted cocktails while taking in the breathtaking panoramic views.\n\nThis evening, savor a traditional fine dining experience featuring refined Anatolian cuisine in an elegant setting.\n\nAccommodation : Museum Hotel or Argos Hotel\n\nMeal : Breakfast & Dinner"
      },
      {
        "id": "ade5365c-9b0a-413c-8b8a-7eef7999f354",
        "tour_id": "bcb621d1-3993-42d2-8cdc-465699c5138d",
        "day_number": 7,
        "title": "Cappadocia - Signature Experience / Hot Air Balloon Ride",
        "body": "Rise before dawn for an unforgettable hot air balloon flight over Cappadocia's breathtaking landscape.\n\nExplore the nearby volcanic stone \"fairy chimneys.” Later, enjoy access to the rock-carved churches of Goreme, and visit the Dark Church... This evening, indulge in an exclusive private wine-pairing dinner in a cave restaurant, where carefully selected regional wines complement a refined menu inspired by Anatolian cuisine.\n\nAccommodation : Museum Hotel or Argos Hotel\n\nMeal : Breakfast & Dinner"
      },
      {
        "id": "443fb972-75b4-4143-8c6f-08064a7a06ef",
        "tour_id": "bcb621d1-3993-42d2-8cdc-465699c5138d",
        "day_number": 8,
        "title": "Cappadocia – The Ancient Anatolian Art & Culture",
        "body": "Begin the day with an exclusive visit to the Pottery Art Workshop, where master artisans preserve the centuries-old tradition of Cappadocian pottery art.\n\nIn the afternoon, savor a Tasting of premium Cappadocian wines, showcasing the unique flavors of the region's volcanic terroir.\n\nThis evening, attend a mesmerizing Whirling Dervish ceremony before enjoying dinner at a Michelin-recommended restaurant, offering a refined interpretation of traditional Turkish flavors.\n\nAccommodation : Museum Hotel or Argos Hotel\n\nMeal : Breakfast & Dinner"
      },
      {
        "id": "7049e9c8-43fe-4cb0-91dc-0a32be957f68",
        "tour_id": "bcb621d1-3993-42d2-8cdc-465699c5138d",
        "day_number": 9,
        "title": "Istanbul Finale - Heritage & Indulgence",
        "body": "Private vip transfer to the airport for your Turkish airline first class flight to Istanbul. Upon arrival, visit the enchanting Basilica Cistern, one of the city's most atmospheric Byzantine landmarks.\n\nContinue to the historic Spice Bazaar, where your personal shopping guide will assist you in discovering the finest Turkish treasures, from handcrafts and spices..\n\nLater, unwind with a luxury hamam experience, enjoying traditional Turkish wellness rituals in an elegant setting.\n\nThis evening, celebrate your final night in Türkiye with a farewell tasting-menu dinner overlooking the Bosphorus, featuring exceptional cuisine and spectacular views of Istanbul's illuminated skyline.\n\nAccommodation : Ciragan Palace Kempinski Or Shangri-La Bosphorus\n\nMeal : Breakfast & Dinner"
      },
      {
        "id": "a843d4a8-fbbd-4578-86b6-490249aa681b",
        "tour_id": "bcb621d1-3993-42d2-8cdc-465699c5138d",
        "day_number": 10,
        "title": "istanbul / Departure",
        "body": "Enjoy a private VIP transfer to Istanbul Airport for your onward flight.\n\nAs your unforgettable journey through Türkiye comes to an end, we thank you for choosing Atlas Global Tours. We hope the memories of its rich history, spectacular landscapes, exceptional cuisine, and warm hospitality will stay with you for years to come.\n\nMeals: Breakfast"
      }
    ],
    "departureRuns": [
      {
        "run": {
          "first": "2026-11-29",
          "count": 110,
          "everyDays": 7,
          "lengthDays": 9,
          "idPrefix": "dep-pjt-"
        },
        "tour_id": "bcb621d1-3993-42d2-8cdc-465699c5138d",
        "price_cents": 1250000,
        "deposit_cents": 250000,
        "capacity": 10,
        "seats_booked": 0,
        "status": "guaranteed",
        "created_at": "2026-11-23T00:00:00.000Z"
      }
    ],
    "single_supplement_cents": 200000,
    "single_supplement_percent": 16,
    "departure_days": "Every Sunday"
  },
  {
    "id": "eed03f9d-2940-48eb-b2da-32d0925f81a0",
    "slug": "immersive-eastern-western-turkey",
    "title": "Immersive Western & Eastern Türkiye: Culinary & Cultural Tour",
    "code": "IEW",
    "summary": "Welcome to Turkey. We are very happy to see you here. This tour combines eastern and western Highlights. Ancient history, natural wonders, and delicious cuisines ... We don’t just show you destinations – we let you taste them. At Atlas Global Tours, history and food come together to create memories that last a lifetime.",
    "description": "Welcome to Turkey. We are very happy to see you here. This tour combines eastern and western Highlights. Ancient history, natural wonders, and delicious cuisines ... We don’t just show you destinations – we let you taste them. At Atlas Global Tours, history and food come together to create memories that last a lifetime.\n\nBegin in Istanbul, where iconic landmarks such as Topkapı Palace, Blue Mosque, and the vibrant Grand Bazaar showcase the city’s rich history and dynamic culture.\n\nContinue to the moving battlefields of Gallipoli and the legendary ancient city of Troy. Discover the remarkably preserved ruins of Ephesus, then marvel at the dazzling white terraces of Pamukkale.\n\nRelax along the Mediterranean coast in Antalya before heading inland to explore the unique landscapes of Cappadocia.\n\nYour journey continues in Gaziantep, a culinary capital rich in culture and history. Visit the extraordinary Göbeklitepe, the world’s oldest known temple, along with its sister site Karahantepe—both offering a fascinating glimpse into early human civilization and increasingly gaining global recognition.\n\nStep further back in time as you explore these ancient settlements, then journey to Mount Nemrut for an unforgettable experience. Enjoy a rewarding hike to witness the colossal statues of the Commagene Kingdom and take in one of the most breathtaking sunset views in the region.\n\nThis carefully curated journey offers the perfect blend of history, nature, and culture—an experience you will cherish long after your travels end.",
    "hero_image": "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/anna-berdnik-0n0AHB1fgTQ-unsplash.jpg",
    "gallery": [
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/anna-berdnik-0n0AHB1fgTQ-unsplash.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/mar-cerdeira-bBF9e2UUh88-unsplash-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/max-kukurudziak-xj8w7_NlXpw-unsplash-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/pexels-alexazabache-3185493-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/pexels-artekm-30380764-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/pexels-axp-photography-500641970-27634358-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/pexels-brc-sngn-959446-32142909-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/10/authentic-turkish-testi-kebab-cooked-in-earthenwar-2026-01-09-09-19-55-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/10/closeup-shot-of-traditional-syrian-food-meat-on-e-2025-02-11-16-51-05-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/10/close-up-of-middle-eastern-woman-serving-food-for-2026-01-07-02-27-49-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/10/bowl-with-various-pieces-of-turkish-delight-lokum-2026-01-06-10-19-30-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/10/a-traditional-israeli-lunch-2026-01-07-23-16-51-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/gobeklitepe-in-sanliurfa-the-oldest-temple-of-the-2026-01-08-00-20-23-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/gobeklitepe-in-sanliurfa-the-oldest-temple-of-the-2026-01-08-00-31-13-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/gobeklitepe-in-sanliurfa-the-oldest-temple-of-the-2026-01-08-00-31-19-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/victoria-shes-UC0HZdUitWY-unsplash-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/umit-yildirim-AcaR9tDeMmM-unsplash-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/sanliurfa-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/pexels-sami-aksu-48867324-31028120-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/pexels-shvets-2563602-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/pexels-shvets-2563680-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/engin-akyurt-KYTCFLOuG60-unsplash-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/julia-char-S0Pd27QwbjU-unsplash-scaled.jpg"
    ],
    "days": 14,
    "nights": 13,
    "price_cents": 560000,
    "deposit_cents": 112000,
    "currency": "USD",
    "min_pax": 1,
    "max_pax": 10,
    "difficulty": "moderate",
    "themes": [
      "Grand Circuit",
      "Across Anatolia",
      "Ancient & Classical",
      "East Meets West"
    ],
    "region": "Grand Türkiye & Rail",
    "continent": "Europe",
    "place": "Grand East & West Türkiye",
    "countries": [
      "Türkiye"
    ],
    "includes": [
      "Handpicked boutique hotels",
      "Professional English-speaking tour leader throughout the tour",
      "Local expert guides at the archaeological sites and museums",
      "All entrance fees",
      "All ground transportation in a comfortable, air-conditioned vehicle",
      "Domestic flight ( Şanlıurfa → Istanbul)",
      "Meals: 13 breakfasts, 2 lunches and 10 dinners"
    ],
    "excludes": [
      "International flights to/from Turkey",
      "Travel insurance (mandatory and must cover domestic flights and activities)",
      "Lunches and dinners not named in the itinerary",
      "Optional activities (e.g., hot air balloon ride in Cappadocia)",
      "Personal expenses (souvenirs, snacks, drinks, etc.)",
      "Tips and gratuities for guides, drivers, and hotel staff",
      "Visa fees (if applicable, depending on nationality)",
      "Additional site visits or experiences not specified in the itinerary"
    ],
    "adventure_level": 3,
    "culture_level": 4,
    "relaxation_level": 3,
    "is_featured": false,
    "is_published": true,
    "created_at": "2026-08-21T18:37:17.315297+00:00",
    "updated_at": "2026-11-23T00:00:00.000Z",
    "tour_type": "multi_day",
    "duration_hours": null,
    "meeting_point": null,
    "activity_level": "3 - Active",
    "travel_style": "Spotlight",
    "best_time": "Apr–Jun & Sep–Oct",
    "meals_breakfasts": 13,
    "meals_lunches": 2,
    "meals_dinners": 10,
    "daysList": [
      {
        "id": "f3630691-1e36-4b1c-a319-b939430d330f",
        "tour_id": "eed03f9d-2940-48eb-b2da-32d0925f81a0",
        "day_number": 1,
        "title": "istanbul Old Town & Traditional Ottoman Tastes",
        "body": "Merhaba ( Hello ) and Hoşgeldiniz ( Welcome ) to istanbul. Today we are looking forward to see you in the lobby at 1 pm. Your Guide will meet you with full of energy.\n\nAfter, you will starts old town City Tour With Your Professional Tour Guide. Your guide will show you historic city's hidden gems, including the amazing Blue Mosque, Hippodrome and listen amazing stories and myths...\n\nYou will learn lots about Ottoman life in TOPKAPI PALACE...\n\nYou will enjoy a traditional welcome dinner, where your guide will introduce you to some of the region’s most famous local dishes, including one of the finest specialties from Ottoman cuisine.\n\nOvernight in Istanbul\n\nAccommodation : Wyndham Istanbul old town or Similar"
      },
      {
        "id": "f4540473-47a4-4749-b79e-b8ade60c3990",
        "tour_id": "eed03f9d-2940-48eb-b2da-32d0925f81a0",
        "day_number": 2,
        "title": "Gallipoli & Meyhane Food Culture",
        "body": "Today we sett off from istanbul to visit famous Gallipoli Anzac site. After a 4 hours short driving, We reach the site of Gallipoli's key Battlefields, Memorials and cemeteries. Reflect at an Anzac cove, Lone Pine cemetery and ChunukBair, while gaining deep insights into bravery and sacrifice of Anzac troops through expert commentary. This journey offers a respectful  and moving tribute to a significant chapter in history.\n\nToday you will experience Meyhane culture which is a central part of traditional Ottoman and modern Turkish social life, especially in Istanbul and coastal cities.\n\nOvernight in Canakkale\n\nAccommodation : DoubleTree by Hilton or Similar"
      },
      {
        "id": "70fdead9-e32a-40be-8b36-02ab41c43f0b",
        "tour_id": "eed03f9d-2940-48eb-b2da-32d0925f81a0",
        "day_number": 3,
        "title": "Legendary Troy & Famous Turkish Cheese Taste",
        "body": "Today we will depart from Çanakkale and head to Ephesus. Our first stop will be the historic site of Troy and Archeologican Museum, where you will explore the legendary ruins of this ancient city.\n\nToday at lunch , We will try Ezine cheese (Ezine peyniri) is one of Türkiye’s most famous and protected cheeses. Ezine cheese , some bread and Traditional Turkish tea is one of the best.\n\nOvernight in Selcuk\n\nAccommodation : Celsus Boutique Hotel or Similar"
      },
      {
        "id": "bcd8cb9f-d3ef-4615-b62d-2eb6c5b9e8fd",
        "tour_id": "eed03f9d-2940-48eb-b2da-32d0925f81a0",
        "day_number": 4,
        "title": "Ancient Ephesus & Cooking Class",
        "body": "Begin with a visit to the grand Library of Celsus, visit St.john church is an iconic symbol of the city's former glory. Explore the impressive Great Theater and stroll through the Historic Arcadian way. Marvel at the well-preserved Temple of Hadrian and the remains of the Roman Baths. Conclude with a visit to the Terrace Houses, showcasing the opulent lifestyle of Ephesus' elite. This immersive tour offers a deep dive into the rich history and architectural splendor of one of the best-preserved ancient cities.\n\nToday we have Turkish Cooking Class. Are you Ready for it ? Let cook with local chef and have a great dinner all together.\n\nOvernight in Ephesus\n\nAccommodation : Celsus Boutique Hotel or Similar"
      },
      {
        "id": "d3ef41a6-d518-4cfd-afd0-625c5b8243ce",
        "tour_id": "eed03f9d-2940-48eb-b2da-32d0925f81a0",
        "day_number": 5,
        "title": "Antalya & Traditional Turkish Pide taste",
        "body": "Experience the natural wonder of Pamukkale with our detailed itinerary. Start your day exploring the stunning white terraces of Pamukkale, formed by thermal mineral waters that create cascading pools. Enjoy s soak in the warm, mineral-rich waters of the thermal pools, taking in the breathtaking views of the surrounding landscape. Next, visit the ancient city of Hierapolis, where you can wander through the well-preserved ruins, including the ancient theater and Roman baths.\n\nOvernight in Antalya\n\nAccommodation : Ruin Adalia Boutique Hotel or Similar"
      },
      {
        "id": "30e94fbc-7f16-444a-a42f-e1581a2da2c4",
        "tour_id": "eed03f9d-2940-48eb-b2da-32d0925f81a0",
        "day_number": 6,
        "title": "Antalya & Mediterranian Sea Food Experience",
        "body": "This morning, we begin our exploration of the Old Town with a guided city tour. Our first stop is Hadrian’s Gate, one of the most iconic landmarks of the city. From there, we take a pleasant walk to the Roman Necropolis Museum, where you will gain insight into ancient burial traditions and local history.\n\nAlong the way, we’ll enjoy a taste of delicious Turkish ice cream before continuing to discover the remains of the Old Seljuk civilization settlements. After the guided visits, you will have some free time to wander through the charming streets and enjoy shopping at your own pace.\n\nIn the evening, get ready for a memorable sunset dinner, the perfect way to end a day full of history and culture.\n\nOvernight in Antalya\n\nAccommodation : Ruin Adalia Boutique Hotel or Similar"
      },
      {
        "id": "352abd94-1d87-4315-b841-5bff9110fa66",
        "tour_id": "eed03f9d-2940-48eb-b2da-32d0925f81a0",
        "day_number": 7,
        "title": "Konya - Traditional Central Anatolian Tastes",
        "body": "Upon arrival in the afternoon, we begin exploring the city’s rich cultural heritage with a visit to the renowned Mevlana Museum, the resting place of the great Sufi mystic Rumi. Here, you will gain a deeper understanding of Sufi philosophy, spirituality, and the Whirling Dervish tradition.\n\nWe then continue to the elegant Karatay Tile Museum, where you will admire exquisite examples of 13th-century Seljuk tile art and craftsmanship, reflecting the artistic brilliance of the Seljuk era.\n\nIn the evening, enjoy a delicious dinner featuring authentic Central Anatolian cuisine at one of Konya’s well-known traditional restaurants and a perfect opportunity to savor the local flavors and unwind after a culturally enriching day.\n\nOvernight in Konya\n\nAccommodation : Hilton Garden inn Hotel or Similar"
      },
      {
        "id": "74dfdf46-e4aa-4bba-bd69-4d7469216478",
        "tour_id": "eed03f9d-2940-48eb-b2da-32d0925f81a0",
        "day_number": 8,
        "title": "Cappadocia & Catalhoyuk Ancient City",
        "body": "Start with a visit to Çatalhöyük well-preserved 9.000 years old Neolithic settlement, one of the oldest urban centers. This itinerary offers a rich blend of spiritual, historical and cultural experiences in Konya and especially provides a fascinating glimpse into early human civilization and its development.\n\nWe drive 3 hours to Cappadocia and most unique part of the country will welcome you. Get ready for unforgettable valley walk with your guide. it is one of the best way to start exploring Cappadocia. At dinner we will have a Cappadocia signature dish Testi Kebabı (Pottery Kebab).\n\nOvernight in Cappadocia\n\nAccommodation : Barceló Cappadocia or Similar"
      },
      {
        "id": "23d0b612-87aa-4c56-a016-8c9429f83e26",
        "tour_id": "eed03f9d-2940-48eb-b2da-32d0925f81a0",
        "day_number": 9,
        "title": "Cappadocia & Local Family Dinner",
        "body": "Begin the day with a Sunrise Hot Air Balloon Ride ( optional ), offering panoramic views of the region's surreal rock formations and fairy chimneys. after landing, enjoy a traditional Turkish breakfast . Next, explore the grime Open-Air Museum, a UNESCO World Heritage Site with its rock-cut churches and frescoes. we drive 30 min. to Derinkuyu underground city is another highlight to discover. Today You eat home-cooked food in a real family house, not a restaurant. You will learn Local recipes, daily life traditions, Table etiquette and family Stories.\n\nOvernight in Cappadocia\n\nAccommodation : Barceló Cappadocia or Similar"
      },
      {
        "id": "95a01616-dd49-44a3-954f-1ee9fcad4016",
        "tour_id": "eed03f9d-2940-48eb-b2da-32d0925f81a0",
        "day_number": 10,
        "title": "Gaziantep & Famous Antep Baklava",
        "body": "Visit the world-renowned Zeugma Mosaic Museum, home to some of the most stunning Roman mosaics ever discovered, including the iconic “Gypsy Girl.” This museum offers a fascinating glimpse into the region’s ancient past. Wander through the charming alleys of the old bazaar area, including Bakırcılar Çarşısı (Coppersmith Bazaar), where you can watch artisans at work and shop for handcrafted souvenirs. For dinner, indulge in Gaziantep’s legendary cuisine at İmam Çağdaş, one of the most famous kebab restaurants in the country. Try local specialties such as Ali Nazik kebab, lamb skewers, and freshly baked lahmacun.\n\nOvernight in Gaziantep\n\nAccommodation : Hilton Garden inn or Similar"
      },
      {
        "id": "42ba251b-2d50-4e36-9170-1512c7fcf0f4",
        "tour_id": "eed03f9d-2940-48eb-b2da-32d0925f81a0",
        "day_number": 11,
        "title": "Adiyaman & Local Family Lunch",
        "body": "Enjoy a warm local family lunch in a village before continuing your journey to Mount Nemrut. In Adıyaman, you’ll experience authentic daily life as we visit a local Kurdish family in their home. Share a traditional meal, learn about their culture, and discover the stories behind their special dishes. Afterward, we drive to Mount Nemrut to see the giant stone heads and Watch the sun set over the colossal statues of this UNESCO World Heritage Site at 2,000 m.  Overnight in Adıyaman.\n\nAccommodation : Ramada by Wyndham Adiyaman or Similar"
      },
      {
        "id": "2c4956fe-fd19-431b-96ed-40dc10d660c8",
        "tour_id": "eed03f9d-2940-48eb-b2da-32d0925f81a0",
        "day_number": 12,
        "title": "Göbeklitepe Temple & Traditional Sıra Gecesi Activity",
        "body": "Explore Göbeklitepe, the world’s oldest known temple complex and a UNESCO site.\n\nGet ready this evening for enjoyable activity. Sıra Gecesi is a traditional social gathering from Şanlıurfa, combining music, food, and friendship into one unforgettable night.\n\nAccommodation : Hilton Garden inn or similar"
      },
      {
        "id": "7a4b3eb6-8d3f-4f22-9702-64a0f1a55623",
        "tour_id": "eed03f9d-2940-48eb-b2da-32d0925f81a0",
        "day_number": 13,
        "title": "Şanlıurfa Old Town & Urfa Kebap Night",
        "body": "Head to Karahantepe and Soğmatar, mysterious ancient settlements linked to early civilizations. Overnight in Şanlıurfa. Visit the Şanlıurfa Archaeology Museum and the Mosaic Museum, home to the famous “Urfa Man” statue.\n\nToday you will try Urfa Kebab – The iconic local kebab made from seasoned minced meat grilled over charcoal. Less spicy than some other regional kebabs but deeply flavorful. Enjoy your meal.\n\nAccommodation : Hilton Garden inn or similar"
      },
      {
        "id": "5be86f4f-d8e2-4344-9aa7-699467e91f10",
        "tour_id": "eed03f9d-2940-48eb-b2da-32d0925f81a0",
        "day_number": 14,
        "title": "Fly Back to istanbul & Tour Ends",
        "body": "This morning, bid farewell to the enchanting landscapes and timeless heritage of Eastern Turkey as you fly back to Istanbul, where your unforgettable journey began. Upon arrival in Istanbul, your tour comes to an end — but the memories of majestic palaces, mystical ruins, sacred sites, and the vibrant spirit of Anatolia will stay with you long after you return home.\n\nSafe travels and may your path ahead be as enriching and joyful as your time here. Until we meet again, cherish the moments and carry a piece of Turkey's spirit with you wherever you go.\n\nFarewell and best wishes for your future adventures!\n\nAtlas Global Tours LLC"
      }
    ],
    "departureRuns": [
      {
        "run": {
          "first": "2026-11-29",
          "count": 110,
          "everyDays": 7,
          "lengthDays": 13,
          "idPrefix": "dep-iew-"
        },
        "tour_id": "eed03f9d-2940-48eb-b2da-32d0925f81a0",
        "price_cents": 560000,
        "deposit_cents": 112000,
        "capacity": 10,
        "seats_booked": 0,
        "status": "guaranteed",
        "created_at": "2026-11-23T00:00:00.000Z"
      }
    ],
    "single_supplement_cents": 125000,
    "single_supplement_percent": 28,
    "departure_days": "Every Sunday"
  },
  {
    "id": "ac731593-1f57-4a2f-940e-9b5036ec0202",
    "slug": "istanbul-short-break-tour",
    "title": "Istanbul Short Break Tour",
    "code": "ISB",
    "summary": "This 3-day Istanbul itinerary offers a perfect mix of history, culture, and scenic views and especially we offer you hidden Gems of Istanbul. Explore the Old Town by walking  with your licensed local guide On Day 1, it will be unforgettable orientation walk and learning about the city. We fokus immersive trip more than spending time with crowd. We will visit iconic landmarks like Blue Mosque and T",
    "description": "This 3-day Istanbul itinerary offers a perfect mix of history, culture, and scenic views and especially we offer you hidden Gems of Istanbul. Explore the Old Town by walking  with your licensed local guide On Day 1, it will be unforgettable orientation walk and learning about the city. We fokus immersive trip more than spending time with crowd. We will visit iconic landmarks like Blue Mosque and Topkapi Palace  and You will learn about Great Ottoman Empire History. On Day 2, Enjoy a Bosphorus boat trip and discover the charming, colorful streets of Balat District. Finally, on Day 3, step into the grandeur of Dolmabahçe Palace and experience the modern side of Istanbul with visits to Galata Tower, Istiklal Street, and Taksim Square. This trip blends tradition and modernity, making for an unforgettable experience!",
    "hero_image": "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/pexels-artekm-30380764-scaled.jpg",
    "gallery": [
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/pexels-artekm-30380764-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/pexels-axp-photography-500641970-27634358-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/anna-berdnik-0n0AHB1fgTQ-unsplash.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/pexels-osmanozumut-8120863-scaled.jpg"
    ],
    "days": 3,
    "nights": 2,
    "price_cents": 75000,
    "deposit_cents": 15000,
    "currency": "USD",
    "min_pax": 1,
    "max_pax": 10,
    "difficulty": "moderate",
    "themes": [
      "Istanbul",
      "City Break",
      "Weekend Getaway",
      "Bosphorus Cruise"
    ],
    "region": "Istanbul & Marmara",
    "continent": "Europe",
    "place": "Istanbul - City Break",
    "countries": [
      "Türkiye"
    ],
    "includes": [
      "Licensed Tour Guide",
      "Transportation",
      "Entrance Tickets"
    ],
    "excludes": [
      "Meals",
      "Tips & Gestures",
      "Travel insurance"
    ],
    "adventure_level": 3,
    "culture_level": 4,
    "relaxation_level": 3,
    "is_featured": false,
    "is_published": true,
    "created_at": "2026-08-21T18:37:17.01902+00:00",
    "updated_at": "2026-11-23T00:00:00.000Z",
    "tour_type": "multi_day",
    "duration_hours": null,
    "meeting_point": null,
    "activity_level": "3 - Active",
    "travel_style": "Spotlight",
    "best_time": "Apr–Jun & Sep–Oct",
    "meals_breakfasts": 0,
    "meals_lunches": 0,
    "meals_dinners": 0,
    "daysList": [
      {
        "id": "e26b443d-873b-4dd8-b25f-ae19956444e9",
        "tour_id": "ac731593-1f57-4a2f-940e-9b5036ec0202",
        "day_number": 1,
        "title": "ISTANBUL - Topkapı Palace, Blue Mosque,  Hippodrome",
        "body": "Welcome to Türkiye. Your adventure will start in istanbul city, known for its rich history and unique geographical location. Meet your leader and fellow travelers at 9  am  Welcome Meeting and after, We are heading to old town. Discover Topkapı Palace, Blue Mosque, Hippodrome and Grand Bazaar. Learn about Famous Ottoman Life and Constantinapol roman city. Maybe head out together to seek out some tasty Turkish cuisine in a local popular restaurant.\n\nAccommodation : N/A\n\nMeeting Point :  Caferağa Medresesi\n\nCaferiye Sokak, Soğukkuyu Çk. No:5, 34122 Fatih"
      },
      {
        "id": "440ab2fa-b743-4793-9704-a48e5176c4f3",
        "tour_id": "ac731593-1f57-4a2f-940e-9b5036ec0202",
        "day_number": 2,
        "title": "ISTANBUL - Bosphorus Boat Trip & Balat District",
        "body": "Today we have  Bosphorus Cruise – Take a 1.5-2 hour ferry ride along the Bosphorus to see palaces, bridges, and waterfront mansions. We will take a public ferry from Eminönü. Your local Tour Guide will tell you all stories from water side.\n\nLunch time We Eat in Karaköy, an artsy neighborhood with cool cafes like Karaköy Güllüoğlu for baklava. The Best.\n\nThis Afternoon we will visit  Balat District\n\nWander the colorful streets filled with historic wooden houses and street art.\n\nEcumenical Patriarchate of Constantinople – The spiritual center of Orthodox Christianity. Ahrida Synagogue (outside view) – One of the oldest synagogues in Istanbul."
      },
      {
        "id": "b6afd582-0e69-440b-8be0-05a5673d2308",
        "tour_id": "ac731593-1f57-4a2f-940e-9b5036ec0202",
        "day_number": 3,
        "title": "ISTANBUL - Dolmabahçe Palace & Modern Istanbul",
        "body": "This Morning we will visit Dolmabahçe Palace – A breathtaking 19th-century palace with stunning interiors. Arrive early to beat the crowds.\n\nWe head to Istiklal Street & Galata Tower – Walk down Istiklal Street, shop, and visit the historic Galata Tower for panoramic city views. Taksim Square is a lively area with modern shops and restaurants.\n\nToday is the last day of our trip. We hope you enjoyed being with us.\n\nhope to see you again in other destinations.\n\nAtlas Global LLC."
      }
    ],
    "departureRuns": [
      {
        "run": {
          "first": "2026-11-29",
          "count": 110,
          "everyDays": 7,
          "lengthDays": 2,
          "idPrefix": "dep-wte7534-"
        },
        "tour_id": "ac731593-1f57-4a2f-940e-9b5036ec0202",
        "price_cents": 75000,
        "deposit_cents": 15000,
        "capacity": 10,
        "seats_booked": 0,
        "status": "guaranteed",
        "created_at": "2026-11-23T00:00:00.000Z"
      }
    ],
    "departure_days": "Every Sunday"
  },
  {
    "id": "650fd423-d161-4f36-a15a-28381b5e114a",
    "slug": "cappadocia-hiking-adventure",
    "title": "Cappadocia 7-Day Hiking Adventure",
    "code": "CAT",
    "summary": "Discover the magical landscape of Cappadocia on an immersive 7-day Hiking journey through hidden valleys, ancient cave churches, traditional villages, and breathtaking viewpoints. From the colorful trails of rose and red valleys to the peaceful riverside paths of ihlara canyon, this experience combines nature, culture, and local life. Enjoy authentic encounters, panoramic hikes, underground cities",
    "description": "Discover the magical landscape of Cappadocia on an immersive 7-day Hiking journey through hidden valleys, ancient cave churches, traditional villages, and breathtaking viewpoints. From the colorful trails of rose and red valleys to the peaceful riverside paths of ihlara canyon, this experience combines nature, culture, and local life. Enjoy authentic encounters, panoramic hikes, underground cities, Optional hot air balloon adventures while exploring Cappadocia beyond the typical tourist routes.",
    "hero_image": "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/02/woman-with-backpack-walking-along-a-national-park-2026-01-06-10-58-18-utc-scaled.jpg",
    "gallery": [
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/02/woman-with-backpack-walking-along-a-national-park-2026-01-06-10-58-18-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/02/woman-on-the-top-of-the-world-sitting-on-a-mounta-2026-01-05-04-56-45-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/02/rock-formations-in-rose-valley-capadoccia-in-gorem-2026-01-07-23-15-25-utc-scaled.jpeg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/02/male-tourist-exploring-cappadocia-red-and-rose-val-2026-01-09-00-43-27-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/02/hot-air-balloons-cave-city-in-cappadocia-turkey-2026-01-06-15-29-44-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/02/hot-air-balloon-in-cappadocia-valleys-turkey-2026-01-11-09-23-08-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/02/man-with-umbrella-walking-between-unique-geologica-2026-01-09-06-19-35-utc-scaled.jpg"
    ],
    "days": 7,
    "nights": 6,
    "price_cents": 210000,
    "deposit_cents": 42000,
    "currency": "USD",
    "min_pax": 1,
    "max_pax": 10,
    "difficulty": "moderate",
    "themes": [
      "Hiking & Trekking",
      "Fairy Chimneys",
      "Cave Valleys",
      "Hot Air Balloons"
    ],
    "region": "Cappadocia & Central Anatolia",
    "continent": "Europe",
    "place": "Cappadocia & Pigeon Valley",
    "countries": [
      "Türkiye"
    ],
    "includes": [
      "Guided everyday Hikes",
      "3 * Hotel Accommodation",
      "Private Bus",
      "Local Tour Guide"
    ],
    "excludes": [
      "Tip & Gestures",
      "Travel insurance",
      "Optional Hot Air Balloon ride",
      "Lunches and dinners"
    ],
    "adventure_level": 3,
    "culture_level": 4,
    "relaxation_level": 3,
    "is_featured": true,
    "is_published": true,
    "created_at": "2026-08-21T18:37:14.729282+00:00",
    "updated_at": "2026-11-23T00:00:00.000Z",
    "tour_type": "multi_day",
    "duration_hours": null,
    "meeting_point": null,
    "activity_level": "3 - Active",
    "travel_style": "Spotlight",
    "best_time": "Apr–Jun & Sep–Oct",
    "meals_breakfasts": 6,
    "meals_lunches": 0,
    "meals_dinners": 0,
    "daysList": [
      {
        "id": "4f54fa6f-cfe6-4baa-97c7-f1ef4104ab5d",
        "tour_id": "650fd423-d161-4f36-a15a-28381b5e114a",
        "day_number": 1,
        "title": "Welcome to Cappadocia",
        "body": "Merhaba ( Hello ). Today we will have a Welcome meeting at 6 pm where you will meet your tour guide and fellow travelers. After the briefing, orientation walk starts in Goreme Town. Welcome dinner in Goreme town. Try delicious and famous pottery kebap\n\nMeal : Dinner optional\n\nAccommodation : Ciner hotel or similar"
      },
      {
        "id": "94c74901-55cd-47ab-9855-59f811281348",
        "tour_id": "650fd423-d161-4f36-a15a-28381b5e114a",
        "day_number": 2,
        "title": "Red & Rose Valley Hike ( 10 - 12 km )",
        "body": "Enjoy a scenic hike through Cappadocia’s beautiful Red and Rose Valleys, famous for their colorful rock formations, fairy chimneys, cave churches, and peaceful vineyard trails. Walk along winding paths and narrow canyon passages while discovering hidden chapels carved into the cliffs.\n\nTake a relaxing break at a local valley café before continuing toward the panoramic viewpoints of Red Valley, where the landscape glows with stunning shades of red and pink, especially at sunset.\n\nHiking Distance: Approx. 10–12 km\n\nAccommodation : Tas Konak Cave Hotel or Similar"
      },
      {
        "id": "302fd26a-9913-456f-99dd-1f96c22db688",
        "tour_id": "650fd423-d161-4f36-a15a-28381b5e114a",
        "day_number": 3,
        "title": "Love Valley Hike ( 8 - 10 km )",
        "body": "After breakfast, set out for a scenic nature trek through the beautiful Love Valley, famous for its towering fairy chimneys and unique volcanic rock formations. Walk along peaceful trails surrounded by vineyards, orchards, and dramatic canyon scenery while enjoying spectacular views of Cappadocia’s landscape.\n\nContinue toward Uçhisar, the highest point in Cappadocia, passing through quiet village paths and natural valleys along the way. Enjoy panoramic views of the region and explore the charming atmosphere of Uçhisar Village beneath its impressive rock castle.\n\nThis easy to moderate hike offers a perfect combination of nature, local life, and breathtaking scenery.\n\nHiking Distance : Approx. 8–10 km\n\nAccommodation : Ciner Hotel or Similar"
      },
      {
        "id": "3752e23d-dea4-4422-85f6-208079f1eb34",
        "tour_id": "650fd423-d161-4f36-a15a-28381b5e114a",
        "day_number": 4,
        "title": "Ihlara Valley Nature & River Hike ( 12 - 14 km )",
        "body": "Drive to the stunning Ihlara Valley, one of Cappadocia’s most beautiful canyon landscapes. Enjoy a scenic trek along the Melendiz River surrounded by lush greenery, towering cliffs, and peaceful nature far from the crowds.\n\nWalk through the canyon while discovering ancient rock-cut churches, hidden cave dwellings, and frescoed chapels carved into the valley walls by early Christian communities centuries ago. Along the route, enjoy relaxing riverside breaks at local cafés set beside the flowing river.\n\nThis refreshing hike combines nature, history, and local atmosphere, offering a completely different side of Cappadocia.\n\nHiking Distance: Approx. 12–14 km\n\nAccommodation : Ciner Hotel or Similar"
      },
      {
        "id": "f6093eda-ca72-4e63-8092-3434aa6832b9",
        "tour_id": "650fd423-d161-4f36-a15a-28381b5e114a",
        "day_number": 5,
        "title": "Pigeon Valley Hike ( 6 - 8 km )",
        "body": "Continue with a scenic hike through Pigeon Valley, famous for its panoramic views, cave dwellings, and traditional pigeon houses carved into the cliffs. Walk along peaceful valley trails surrounded by unique rock formations and beautiful Cappadocian landscapes stretching between Uçhisar and Göreme.\n\nThis experience offers a perfect blend of Cappadocia’s rich history, local culture, and stunning natural scenery.\n\nHiking Distance: Approx. 6–8 km\n\nAccommodation : Ciner Hotel or Similar"
      },
      {
        "id": "9024bab0-8087-416c-9db1-430185605a66",
        "tour_id": "650fd423-d161-4f36-a15a-28381b5e114a",
        "day_number": 6,
        "title": "Ortahisar Hidden Valley Hike ( 7 - 9 km )",
        "body": "After breakfast, explore the authentic village atmosphere of Ortahisar, one of Cappadocia’s most traditional and less-visited towns. Walk through quiet stone streets, local neighborhoods, and scenic countryside paths beneath the impressive Ortahisar Rock Castle.\n\nContinue with a peaceful hike through hidden valleys away from the crowds, surrounded by dramatic rock formations, cave dwellings, orchards, and small local farms. Along the way, enjoy beautiful panoramic viewpoints and experience the untouched side of Cappadocia’s natural landscape.\n\nThis easy to moderate hike offers a perfect combination of local culture, nature, and off-the-beaten-path discovery. Hiking Distance: Approx. 7–9 km.\n\nHiking Distance: Approx. 7–9 km\n\nAccommodation : Ciner Hotel or Similar"
      },
      {
        "id": "8e20557e-fdb6-4917-9abf-206ed6de3cb7",
        "tour_id": "650fd423-d161-4f36-a15a-28381b5e114a",
        "day_number": 7,
        "title": "Departure",
        "body": "Early this morning, enjoy an unforgettable Sunrise hot air balloon ride over Cappadocia’s magical landscape. Drift above fairy chimneys, colorful valleys, rock formations, and cave villages while watching the sunrise illuminate the region in stunning shades of gold and pink.\n\nAfter the flight, celebrate with a traditional certificate and light refreshment before returning to your hotel for breakfast and check-out.\n\nDepending on your flight time, enjoy some free time for last-minute shopping, relaxing at a local café.\n\nOptional Hot Air Balloon Ride. Depends on weather forecast, it may be any available previous Day."
      }
    ],
    "departureRuns": [
      {
        "run": {
          "first": "2026-11-29",
          "count": 110,
          "everyDays": 7,
          "lengthDays": 6,
          "idPrefix": "dep-cat-"
        },
        "tour_id": "650fd423-d161-4f36-a15a-28381b5e114a",
        "price_cents": 210000,
        "deposit_cents": 42000,
        "capacity": 10,
        "seats_booked": 0,
        "status": "guaranteed",
        "created_at": "2026-11-23T00:00:00.000Z"
      }
    ],
    "single_supplement_cents": 35000,
    "single_supplement_percent": 32,
    "departure_days": "Every Sunday"
  },
  {
    "id": "3d5e8383-74b2-410a-9c82-5d1912e38348",
    "slug": "lycian-way-hike-in-turkey",
    "title": "Lycian Way Hike with Boat Trip",
    "code": "LWT",
    "summary": "Embark on an unforgettable 7-day journey along Turkey’s Lycian Way, where rugged mountain trails meet the sparkling Mediterranean. Starting in a tranquil village, you’ll hike through abandoned stone settlements, pine-covered slopes, dramatic cliffs, and ancient ruins, covering scenic stretches from Kayakoy to Oludeniz, Faralya, Alinca, and Patara Village. Each day reveals breathtaking sea views, c",
    "description": "Embark on an unforgettable 7-day journey along Turkey’s Lycian Way, where rugged mountain trails meet the sparkling Mediterranean. Starting in a tranquil village, you’ll hike through abandoned stone settlements, pine-covered slopes, dramatic cliffs, and ancient ruins, covering scenic stretches from Kayakoy to Oludeniz, Faralya, Alinca, and Patara Village. Each day reveals breathtaking sea views, cultural heritage, and the warmth of rural Turkish life. The adventure culminates with a private boat trip in the Kekova region, where you’ll swim in hidden coves, explore a sunken Lycian city, and unwind on deck. This trip blends active exploration, history, and coastal relaxation for the ultimate Mediterranean experience.",
    "hero_image": "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/etienne-dayer-2UtaMJPEUuY-unsplash-scaled.jpg",
    "gallery": [
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/etienne-dayer-2UtaMJPEUuY-unsplash-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/oguzhan-tasimaz-vqhnuy8M05M-unsplash-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/oscar-sky-3tMCc9k10kQ-unsplash-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/oscar-sky-DTegIzOK78Y-unsplash-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/oscar-sky-HHsZb1pYUC4-unsplash-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/oscar-sky-P1OGtjlyj3E-unsplash-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/oscar-sky-pHDNG9hIy1U-unsplash-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/oscar-sky-Q7iyA3CUw0g-unsplash-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/04/turkey-travel-mediterranean-area-on-warm-summer-d-2026-01-07-02-09-35-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/04/tourist-enjoying-and-watching-the-panoramic-coastl-2026-01-09-14-11-47-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/04/summer-vacation-background-2026-01-08-06-13-59-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/04/people-traveling-along-the-sea-coast-of-turkey-2026-01-06-09-42-00-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/04/panoramic-view-from-the-mountain-over-the-kas-rive-2026-01-07-02-04-16-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/04/man-with-sitting-on-top-of-hill-and-enjoying-on-vi-2026-01-05-00-15-22-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/04/man-hiker-relaxing-in-the-mountains-2026-01-08-08-13-10-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/04/lycian-way-2026-01-07-01-31-14-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/04/couple-hiking-mount-charleston-wilderness-trail-2026-01-09-09-15-38-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/04/beautiful-nature-landscapes-in-turkey-mountains-l-2026-01-11-10-03-52-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/04/ancient-lycian-city-of-arykanda-2026-01-08-00-55-33-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/04/wonderful-sandy-beach-at-aegean-sea-on-sithonia-h-2026-01-09-13-41-45-utc-scaled.jpg"
    ],
    "days": 7,
    "nights": 6,
    "price_cents": 210000,
    "deposit_cents": 42000,
    "currency": "USD",
    "min_pax": 1,
    "max_pax": 10,
    "difficulty": "moderate",
    "themes": [
      "Trekking",
      "Ancient Lycia",
      "Private Gulet Boat",
      "Coastal Trails"
    ],
    "region": "Aegean & Turquoise Coast",
    "continent": "Europe",
    "place": "Lycian Way Trail",
    "countries": [
      "Türkiye"
    ],
    "includes": [
      "Accommodation for 6 nights in boutique hotels, village guesthouses, or mountain lodges",
      "Daily breakfast",
      "Professional English-speaking hiking guide throughout the tour",
      "Private transportation for transfers and luggage delivery between hiking points",
      "All entrance fees to historical and archaeological sites mentioned in the itinerary",
      "Full-day private boat trip in Kekova with onboard lunch"
    ],
    "excludes": [
      "International or domestic flights to/from Turkey",
      "Travel insurance (mandatory for participation)",
      "Lunches (except lunch included on the Kekova boat trip)",
      "Personal expenses such as drinks, snacks, and souvenirs",
      "Tips for guide, driver, and boat crew",
      "Optional activities or site visits not mentioned in the itinerary",
      "Hiking gear and personal equipment",
      "Dinners"
    ],
    "adventure_level": 3,
    "culture_level": 4,
    "relaxation_level": 3,
    "is_featured": true,
    "is_published": true,
    "created_at": "2026-08-21T18:37:17.903181+00:00",
    "updated_at": "2026-11-23T00:00:00.000Z",
    "tour_type": "multi_day",
    "duration_hours": null,
    "meeting_point": null,
    "activity_level": "3 - Active",
    "travel_style": "Spotlight",
    "best_time": "Apr–Jun & Sep–Oct",
    "meals_breakfasts": 6,
    "meals_lunches": 1,
    "meals_dinners": 0,
    "daysList": [
      {
        "id": "4383f319-b494-45a6-86e8-7a4c44275587",
        "tour_id": "3d5e8383-74b2-410a-9c82-5d1912e38348",
        "day_number": 1,
        "title": "Welcome to Fethiye",
        "body": "Welcome to Fethiye !\nToday, we have arranged your hotel reservation for a comfortable start to your journey. You are welcome to check in at any time after your arrival.\nYour welcome meeting at 6 pm. with your tour guide and meet your travel mates in the hotel lobby.\nYour hotel is centrally located, giving you easy access to the city's highlights. For your first evening, we highly recommend visiting a traditional local fish market, where you can experience the authentic flavors of Türkiye and enjoy freshly prepared seafood in a lively local atmosphere. if you are wiling to go dinner with your group, your guide will book a table of you.\n\nAccommodation : Telmessos City Hotel or Similar"
      },
      {
        "id": "ad9937e1-2787-403b-ab27-ec2e50e67385",
        "tour_id": "3d5e8383-74b2-410a-9c82-5d1912e38348",
        "day_number": 2,
        "title": "Ovacık to Faralya Hike ( 12 km)",
        "body": "We check out the hotel and drive to Lycian way starting point. Driver will take all belongings to next hotel. Set off from Ovacık and walk along the start of the Lycian Way. Pass fragrant pine forests, dramatic cliffs, and panoramic views over Butterfly Valley before arriving in the quiet village of Faralya until the hotel.\n\nimportant Note : Summer is extremely hot. We can start the day very early June - July - August. Your guide will decide it.\n\nAccommodation : Casa di Pietta hotel or Similar\nMeal : Breakfast"
      },
      {
        "id": "de92b1ef-7873-4089-a2c9-16d28b389ce8",
        "tour_id": "3d5e8383-74b2-410a-9c82-5d1912e38348",
        "day_number": 3,
        "title": "Faralya to Kabak Hike ( 12 km)",
        "body": "You start high above the sea in Faralya, with sweeping views over the cliffs near Butterfly Valley. The trail quickly pulls you into nature quiet pine forests, rocky paths, and open ridgelines with constant views of the Mediterranean.\n\nAccommodation : Casa Di Pieta or Similar in Kabak\nMeal : Breakfast"
      },
      {
        "id": "cb0564c5-450f-424c-be13-7414319fb48d",
        "tour_id": "3d5e8383-74b2-410a-9c82-5d1912e38348",
        "day_number": 4,
        "title": "Kabak to Alinca ( Sarnic ) (12 km)",
        "body": "The hike from Kabak Valley to Alınca (Sarnıç area) is one of the most challenging but breathtaking sections of the Lycian Way. It’s famous for its steep ascent and incredible “balcony” views over the coastline.\n\nAccommodation : Golden light hotel hotel patara or Similar\nMeal : Breakfast"
      },
      {
        "id": "51beb9ef-4c56-4552-8056-bedfb710d767",
        "tour_id": "3d5e8383-74b2-410a-9c82-5d1912e38348",
        "day_number": 5,
        "title": "Alinca to Sidyma ( 10-12 km)",
        "body": "The hike from Alınca to Sidyma is a quieter, more historical stretch of the Lycian Way. Compared to the dramatic Kabak climb, this day feels more remote, rural, and culturally rich, with ruins appearing right inside a living village.\n\nAccommodation : Golden Light House Patara hotel or Similar\nMeal : Breakfast"
      },
      {
        "id": "e7f64ded-9f74-4696-a988-f78c071acf17",
        "tour_id": "3d5e8383-74b2-410a-9c82-5d1912e38348",
        "day_number": 6,
        "title": "Private Boat Trip in Kekova",
        "body": "Relax after days of hiking with a full-day boat trip in the Kekova region. Swim in hidden coves, explore the sunken ruins of an ancient Lycian city, and enjoy a freshly prepared lunch onboard.\n\nAccommodation : Hebesos Hotel Kas or Similar\nMeal : Breakfast ( included ) | Lunch ( included )"
      },
      {
        "id": "4cf53ed5-e0de-4acc-b9a6-bb906ead66c9",
        "tour_id": "3d5e8383-74b2-410a-9c82-5d1912e38348",
        "day_number": 7,
        "title": "DEPARTURE DAY",
        "body": "As you embark on your journey home, may the memories you've gathered during our trip stay with you like treasures in your heart. \n\nSafe travels and may your path ahead be as enriching and joyful as your time here. Until we meet again, cherish the moments and carry a piece of Turkey's spirit with you wherever you go.\n\nFarewell and best wishes for your future adventures!\n\nWarm regards\n\nAGT GROUP LLC TEAM"
      }
    ],
    "departureRuns": [
      {
        "run": {
          "first": "2026-11-29",
          "count": 110,
          "everyDays": 7,
          "lengthDays": 6,
          "idPrefix": "dep-lwt-"
        },
        "tour_id": "3d5e8383-74b2-410a-9c82-5d1912e38348",
        "price_cents": 210000,
        "deposit_cents": 42000,
        "capacity": 10,
        "seats_booked": 0,
        "status": "guaranteed",
        "created_at": "2026-11-23T00:00:00.000Z"
      }
    ],
    "single_supplement_cents": 35000,
    "single_supplement_percent": 22,
    "departure_days": "Every Sunday"
  },
  {
    "id": "55cdd7c9-1296-4483-baf1-809f8a6c98c5",
    "slug": "6-day-istanbul-adventure-culture-nature-sea",
    "title": "Istanbul Adventure: Hike, Bike & Kayak",
    "code": "IAK",
    "summary": "Experience Istanbul beyond the ordinary on this active 6-day journey blending history, outdoor adventure, and authentic local traditions. Enjoy a traditional Ottoman welcome dinner before exploring the architectural legacy of Mimar Sinan, including the magnificent Süleymaniye Mosque.",
    "description": "Experience Istanbul beyond the ordinary on this active 6-day journey blending history, outdoor adventure, and authentic local traditions. Enjoy a traditional Ottoman welcome dinner before exploring the architectural legacy of Mimar Sinan, including the magnificent Süleymaniye Mosque.\n\nRelax with a centuries-old Turkish bath ritual at Çemberlitaş Hamamı, then escape to the peaceful Princes' Islands for a scenic biking experience on Büyükada.\n\nPaddle between Europe and Asia during a guided sea kayaking adventure on the iconic Bosphorus, and hike through the lush trails of Belgrad Forest.\n\nPerfect for active travelers seeking culture, nature, and unforgettable perspectives of Istanbul.",
    "hero_image": "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/03/young-caucasian-female-hiking-in-the-wood-2026-01-11-08-49-24-utc-scaled.jpg",
    "gallery": [
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/03/young-caucasian-female-hiking-in-the-wood-2026-01-11-08-49-24-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/03/woman-hiking-in-the-woods-in-autumn-2026-01-08-08-00-32-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/03/woman-chooses-in-the-market-nuts-and-dried-fruit-2026-01-05-00-55-51-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/03/view-on-colorful-autumn-prague-city-with-its-tower-2026-01-09-13-09-24-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/03/variety-of-blue-fatima-eye-protective-amulets-aga-2026-01-08-22-26-55-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/03/trees-the-soderasen-national-park-in-sweden-2026-01-09-08-27-40-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/03/traditional-colorful-ceramic-plates-and-souvenirs-2026-01-07-05-50-03-utc-scaled.jpeg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/03/towel-bucket-and-scoop-in-sauna-2026-01-05-23-14-56-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/03/top-view-of-suleymaniye-mosque-with-four-minaret-i-2026-01-06-08-58-06-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/03/the-pristine-bosphorus-strait-is-framed-by-colorfu-2026-01-09-06-26-38-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/03/stone-roman-construction-in-spain-2026-01-08-22-47-56-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/03/spices-in-a-market-in-marrakesh-2026-01-05-00-24-57-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/03/spa-turkish-hammam-foam-peeling-for-young-woman-to-2026-02-28-23-50-41-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/03/senior-cyclist-man-wearing-helmet-standing-with-op-2026-01-05-23-28-07-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/02/women-in-hamam-2026-01-05-01-03-18-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/03/glowing-lantern-lamp-in-a-row-2026-01-07-00-01-03-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/03/hiker-walking-across-woods-montseny-barcelona-c-2026-01-09-08-28-22-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/03/istanbul-turkey-january-2022-suleymaniye-mosqu-2026-01-05-05-29-19-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/03/istanbul-view-on-the-bosphorus-with-a-ship-yacht-s-2026-01-06-09-21-16-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/03/maiden-tower-kiz-kulesi-istanbul-turkey-2026-01-09-07-56-05-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/03/namazgah-hamam-in-izmir-the-aegean-region-of-turk-2026-01-08-00-25-24-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/03/person-fishing-on-galata-bridge-with-istanbul-city-2025-12-31-01-01-36-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/03/plovdiv-cityscape-bulgaria-2026-01-09-13-08-53-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/03/portrait-of-beautiful-brunette-woman-riding-white-2026-01-08-07-38-17-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/03/a-high-angle-shot-of-a-group-of-people-paddling-on-2026-01-11-10-10-27-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/03/adventurous-woman-on-a-kayak-paddling-in-the-medit-2026-01-09-09-03-42-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/03/bath-spa-accessories-on-the-pool-2026-01-09-06-23-45-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/03/beautiful-green-forest-2026-01-11-08-02-41-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/03/beautiful-new-mosque-fatih-mosque-in-istanbul-tur-2026-01-07-07-30-27-utc-scaled.jpeg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/03/beautiful-shot-of-travelling-tourist-in-the-sea-s-2026-01-11-08-17-46-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/03/blue-mosque-sultan-ahmet-mosque-and-cupolas-seen-2026-01-05-00-45-24-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/03/couple-in-life-jackets-kayaking-on-river-back-vie-2026-01-02-21-42-33-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/03/couple-in-love-sitting-on-roof-with-view-of-eveni-2026-01-05-01-04-47-utc-scaled.jpg"
    ],
    "days": 6,
    "nights": 5,
    "price_cents": 180000,
    "deposit_cents": 36000,
    "currency": "USD",
    "min_pax": 1,
    "max_pax": 10,
    "difficulty": "moderate",
    "themes": [
      "Istanbul Adventure",
      "Kayaking Golden Horn",
      "Princes Islands",
      "Biking & Forest Trails"
    ],
    "region": "Istanbul & Marmara",
    "continent": "Europe",
    "place": "Istanbul - Prince Islands & Belgrad Forest",
    "countries": [
      "Türkiye"
    ],
    "includes": [
      "Handpicked Boutique Hotel or Brand Hotel",
      "Private Arrival Transfer",
      "Traditional Ottoman welcome dinner",
      "Guided tour of Mimar Sinan’s masterpieces including Süleymaniye Mosque",
      "Traditional Turkish bath experience",
      "Ferry to Princes’ Islands and guided biking on Büyükada",
      "Guided sea kayaking on the Bosphorus (all equipment included)",
      "Guided hike in Belgrad Forest",
      "English-speaking professional guides throughout the itinerary",
      "All entry fees and activity permits mentioned in the itinerary",
      "Seaside lunch on Büyükada (day 3)"
    ],
    "excludes": [
      "International or domestic flights to/from Istanbul",
      "Travel insurance (mandatory)",
      "Tips for guides, drivers, or service staff",
      "Lunches and dinners not named in the itinerary"
    ],
    "adventure_level": 3,
    "culture_level": 4,
    "relaxation_level": 3,
    "is_featured": false,
    "is_published": true,
    "created_at": "2026-08-21T18:37:15.700413+00:00",
    "updated_at": "2026-11-23T00:00:00.000Z",
    "tour_type": "multi_day",
    "duration_hours": null,
    "meeting_point": null,
    "activity_level": "3 - Active",
    "travel_style": "Spotlight",
    "best_time": "Apr–Jun & Sep–Oct",
    "meals_breakfasts": 5,
    "meals_lunches": 1,
    "meals_dinners": 1,
    "daysList": [
      {
        "id": "42ca06fa-84d1-493e-9204-2966937aa67a",
        "tour_id": "55cdd7c9-1296-4483-baf1-809f8a6c98c5",
        "day_number": 1,
        "title": "Arrival & Traditional Ottoman Welcome Dinner",
        "body": "Upon arrival in Istanbul, private transfer to your hotel.\n\nWe have a welcome meeting at 6pm. After welcome meeting, begin your journey with a traditional Ottoman-style welcome dinner. Enjoy refined flavors inspired by imperial palace cuisine in a historic setting — a perfect introduction to Turkish hospitality and culinary heritage.\n\nOvernight in Istanbul."
      },
      {
        "id": "36fe3e2a-333c-49ce-ada6-646ecd8306f4",
        "tour_id": "55cdd7c9-1296-4483-baf1-809f8a6c98c5",
        "day_number": 2,
        "title": "Architect Sinan’s Path & Turkish Hamam Ritual",
        "body": "Discover the architectural legacy of the legendary Ottoman master Mimar Sinan.\nWalk through historic districts while visiting some of his most impressive works, including the magnificent Süleymaniye Mosque overlooking the Golden Horn and continue with Şehzade Mosque, Mihriman Sultan Mosque, Valens Aqueduct, Rüstem Pasha mosque, Spice Market. Learn how Sinan shaped the skyline of Istanbul and defined classical Ottoman architecture.\nIn the afternoon, experience a traditional Turkish bath ritual at the historic Çemberlitaş Hamamı — a centuries-old cleansing and relaxation ceremony combining steam, exfoliation, and foam massage.\nOvernight in Istanbul."
      },
      {
        "id": "fa011372-3d27-4e95-b68e-328b4e2fb189",
        "tour_id": "55cdd7c9-1296-4483-baf1-809f8a6c98c5",
        "day_number": 3,
        "title": "Princes’ Islands Escape & Biking Adventure",
        "body": "Escape the city crowds with a ferry ride to the serene Princes' Islands.\n\nOn Büyükada, explore charming wooden mansions and pine-lined roads by bicycle. Ride along scenic coastal paths, stop for panoramic viewpoints, and enjoy a relaxed seaside lunch.\n\nReturn to Istanbul in the late afternoon.\n\nOvernight in Istanbul."
      },
      {
        "id": "d3da5473-2038-43e4-9481-50c8c4ac9215",
        "tour_id": "55cdd7c9-1296-4483-baf1-809f8a6c98c5",
        "day_number": 4,
        "title": "Bosphorus Sea Kayaking: Between Two Continents",
        "body": "Start your morning with an unforgettable guided kayaking experience on the legendary Bosphorus.\n\nPaddle between Europe and Asia, gliding past Ottoman waterfront mansions and enjoying unique views of the city skyline from sea level. Depending on conditions, you may paddle near landmarks such as Dolmabahçe Palace and beneath the iconic Bosphorus Bridge.\n\nA safety briefing and professional guide ensure a secure and enjoyable experience. Suitable for beginners in calm-weather conditions.\n\nAfternoon at leisure.\n\nOvernight in Istanbul."
      },
      {
        "id": "8bb865c7-8f32-40dd-83a8-3e1c26e01fe7",
        "tour_id": "55cdd7c9-1296-4483-baf1-809f8a6c98c5",
        "day_number": 5,
        "title": "Belgrad Forest Hiking Experience",
        "body": "Today, trade the urban landscape for nature with a guided hike in Belgrad Forest.\n\nFollow shaded woodland trails, breathe fresh air, and discover Istanbul’s green side. The hike is moderate and suitable for active travelers, with scenic breaks along lakes and historic aqueducts.\n\nReturn to the city in the afternoon.\n\nFarewell dinner (optional).\n\nOvernight in Istanbul."
      },
      {
        "id": "b1dce59e-8102-4940-8cf6-8fd77732ac42",
        "tour_id": "55cdd7c9-1296-4483-baf1-809f8a6c98c5",
        "day_number": 6,
        "title": "Departure",
        "body": "As you embark on your journey home, may the memories you're gathered during our trip stay with you like treasures in your heart.\n\nOur team will ensure you have all the details for your onward journey, whether you're heading to the airport or continuing your travels.  Safe travels and thank you for joining us on this incredible adventure !\n\nFarewell and Best wishes for your future adventures!\n\nWe wish to see you again in another great Atlas Global Tours."
      }
    ],
    "departureRuns": [
      {
        "run": {
          "first": "2026-11-29",
          "count": 110,
          "everyDays": 7,
          "lengthDays": 5,
          "idPrefix": "dep-wte9078-"
        },
        "tour_id": "55cdd7c9-1296-4483-baf1-809f8a6c98c5",
        "price_cents": 180000,
        "deposit_cents": 36000,
        "capacity": 10,
        "seats_booked": 0,
        "status": "guaranteed",
        "created_at": "2026-11-23T00:00:00.000Z"
      }
    ],
    "single_supplement_cents": 110000,
    "single_supplement_percent": 46,
    "departure_days": "Every Sunday"
  },
  {
    "id": "9bb28adf-7540-458a-a7d1-e25dbf23790d",
    "slug": "immersive-all-turkiye-culinary-cultural-tour",
    "title": "Immersive All Türkiye: Culinary & Cultural Tour",
    "code": "IAlT",
    "summary": "Begin in Istanbul, where iconic landmarks such as Topkapı Palace, Blue Mosque, and the vibrant Grand Bazaar showcase the city’s rich history and dynamic culture.",
    "description": "Begin in Istanbul, where iconic landmarks such as Topkapı Palace, Blue Mosque, and the vibrant Grand Bazaar showcase the city’s rich history and dynamic culture.\n\nContinue to the moving battlefields of Gallipoli and the legendary ancient city of Troy. Discover the remarkably preserved ruins of Ephesus, then marvel at the dazzling white terraces of Pamukkale.\n\nRelax along the Mediterranean coast in Antalya before heading inland to explore the unique landscapes of Cappadocia.\n\nYour journey continues in Gaziantep, a culinary capital rich in culture and history. Visit the extraordinary Göbeklitepe, the world’s oldest known temple, Continue to Capital of Mezopotamia. Visit Mardin, Van & Kars city.\n\nStep further back in time as you explore these ancient settlements, then journey to Mount Nemrut for an unforgettable experience. Enjoy a rewarding hike to witness the colossal statues of the Commagene Kingdom and take in one of the most breathtaking sunset views in the region.\n\nMardin is the hidden gem of messopotamia. Amazing meals and great history blends here. Van Lake and Akdamar church , old Armenian Capital waits you...\n\nThis carefully curated journey offers the perfect blend of history, nature, and culture—an experience you will cherish long after your travels end.",
    "hero_image": "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/03/glowing-lantern-lamp-in-a-row-2026-01-07-00-01-03-utc-scaled.jpg",
    "gallery": [
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/03/glowing-lantern-lamp-in-a-row-2026-01-07-00-01-03-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/03/istanbul-view-on-the-bosphorus-with-a-ship-yacht-s-2026-01-06-09-21-16-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/03/variety-of-blue-fatima-eye-protective-amulets-aga-2026-01-08-22-26-55-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/03/top-view-of-suleymaniye-mosque-with-four-minaret-i-2026-01-06-08-58-06-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/03/spices-in-a-market-in-marrakesh-2026-01-05-00-24-57-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/02/woman-on-the-top-of-the-world-sitting-on-a-mounta-2026-01-05-04-56-45-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/02/cooking-course-close-up-female-cooking-class-stu-2026-01-08-06-58-05-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2022/03/balloons-in-love-valley-cappadocia-flights-in-go-2026-01-07-06-42-34-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2022/03/birgul-zengin-78h6uHmSUNk-unsplash-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2022/03/Topkapi-palace-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2022/03/hierapolis-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2022/03/hierapolis2-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2022/03/amazing-sunset-over-cappadocia-turkey-europe-2026-01-08-23-30-12-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2022/03/aerial-drone-view-to-the-streets-of-the-old-city-m-2026-01-05-05-52-51-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2022/03/igor-sporynin-XkJpVdda1BA-unsplash-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2022/03/pexels-efrail-tunc-746876534-18610068-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/04/birgul-zengin-78h6uHmSUNk-unsplash-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/04/pexels-brc-sngn-959446-32142909-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/04/pexels-cihan-cimen-1725918569-28239906-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/04/pexels-msglc-18134731-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/04/pexels-nicole-ashley-rahayu-densmoor-3632088-9376012-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/04/pexels-okan-demi-rcan-694014155-33278525-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/04/pexels-okan-demi-rcan-694014155-33278533-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/04/pexels-okan-demi-rcan-694014155-33278535-scaled.jpg"
    ],
    "days": 18,
    "nights": 17,
    "price_cents": 720000,
    "deposit_cents": 144000,
    "currency": "USD",
    "min_pax": 1,
    "max_pax": 10,
    "difficulty": "moderate",
    "themes": [
      "Epic Grand Tour",
      "18-Day Expedition",
      "Culinary Odyssey",
      "All Regions"
    ],
    "region": "Grand Türkiye & Rail",
    "continent": "Europe",
    "place": "Grand All-Türkiye Explorer",
    "countries": [
      "Türkiye"
    ],
    "includes": [
      "Accommodation for 17 nights in quality hotels with breakfast included",
      "Professional English-speaking guide throughout the tour",
      "Private transportation in air-conditioned vehicles",
      "All entrance fees",
      "1 Domestic Flight",
      "Meals: 17 breakfasts, 2 lunches and 12 dinners, including lunch with a local family"
    ],
    "excludes": [
      "Lunches and dinners not named in the itinerary",
      "International flights to/from Turkey",
      "Travel insurance (mandatory for participation)",
      "Tips and gratuities for guides, drivers, and service staff",
      "Visa fees and related entry permits for Turkey"
    ],
    "adventure_level": 3,
    "culture_level": 4,
    "relaxation_level": 3,
    "is_featured": false,
    "is_published": true,
    "created_at": "2026-08-21T18:37:15.098777+00:00",
    "updated_at": "2026-11-23T00:00:00.000Z",
    "tour_type": "multi_day",
    "duration_hours": null,
    "meeting_point": null,
    "activity_level": "3 - Active",
    "travel_style": "Spotlight",
    "best_time": "Apr–Jun & Sep–Oct",
    "meals_breakfasts": 17,
    "meals_lunches": 2,
    "meals_dinners": 12,
    "daysList": [
      {
        "id": "7cf8f883-5981-4338-af45-9c81019dd4aa",
        "tour_id": "9bb28adf-7540-458a-a7d1-e25dbf23790d",
        "day_number": 1,
        "title": "istanbul Old Town & Traditional Ottoman Tastes",
        "body": "Merhaba ( Hello ) and Hoşgeldiniz ( Welcome ) to istanbul. Today we are looking forward to see you in the lobby at 1 pm. Your Guide will meet you with full of energy.\n\nAfter, you will starts old town City Tour With Your Professional Tour Guide. Your guide will show you historic city's hidden gems, including the amazing Blue Mosque, Hippodrome and listen amazing stories and myths...\n\nYou will learn lots about Ottoman life in TOPKAPI PALACE...\n\nYou will enjoy a traditional welcome dinner, where your guide will introduce you to some of the region’s most famous local dishes, including one of the finest specialties from Ottoman cuisine.\n\nOvernight in Istanbul\n\nAccommodation : Wyndham Istanbul old town or Similar"
      },
      {
        "id": "e580f0e4-afe5-40c8-a207-da23009d3886",
        "tour_id": "9bb28adf-7540-458a-a7d1-e25dbf23790d",
        "day_number": 2,
        "title": "Gallipoli & Meyhane Food Culture",
        "body": "Today we sett off from istanbul to visit famous Gallipoli Anzac site. After a 4 hours short driving, We reach the site of Gallipoli's key Battlefields, Memorials and cemeteries. Reflect at an Anzac cove, Lone Pine cemetery and ChunukBair, while gaining deep insights into bravery and sacrifice of Anzac troops through expert commentary. This journey offers a respectful  and moving tribute to a significant chapter in history.\n\nToday you will experience Meyhane culture which is a central part of traditional Ottoman and modern Turkish social life, especially in Istanbul and coastal cities.\n\nOvernight in Canakkale\n\nAccommodation : DoubleTree by Hilton or Similar"
      },
      {
        "id": "3edeaa3c-d937-416a-9e36-4300bc02b982",
        "tour_id": "9bb28adf-7540-458a-a7d1-e25dbf23790d",
        "day_number": 3,
        "title": "Legendary Troy & Famous Turkish Cheese Taste",
        "body": "Today we will depart from Çanakkale and head to Ephesus. Our first stop will be the historic site of Troy and Archeologican Museum, where you will explore the legendary ruins of this ancient city.\n\nToday at lunch , We will try Ezine cheese (Ezine peyniri) is one of Türkiye’s most famous and protected cheeses. Ezine cheese , some bread and Traditional Turkish tea is one of the best.\n\nOvernight in Selcuk\n\nAccommodation : Celsus Boutique Hotel or Similar"
      },
      {
        "id": "9b0d2782-fbfa-4b09-ae93-4fcbaf261d22",
        "tour_id": "9bb28adf-7540-458a-a7d1-e25dbf23790d",
        "day_number": 4,
        "title": "Ancient Ephesus & Cooking Class",
        "body": "Begin with a visit to the grand Library of Celsus, visit St.john church is an iconic symbol of the city's former glory. Explore the impressive Great Theater and stroll through the Historic Arcadian way. Marvel at the well-preserved Temple of Hadrian and the remains of the Roman Baths. Conclude with a visit to the Terrace Houses, showcasing the opulent lifestyle of Ephesus' elite. This immersive tour offers a deep dive into the rich history and architectural splendor of one of the best-preserved ancient cities.\n\nToday we have Turkish Cooking Class. Are you Ready for it ? Let cook with local chef and have a great dinner all together.\n\nOvernight in Ephesus\n\nAccommodation : Celsus Boutique Hotel or Similar"
      },
      {
        "id": "6040c16a-567e-446d-940a-da405136f5ef",
        "tour_id": "9bb28adf-7540-458a-a7d1-e25dbf23790d",
        "day_number": 5,
        "title": "Antalya & Pamukkale",
        "body": "Experience the natural wonder of Pamukkale with our detailed itinerary. Start your day exploring the stunning white terraces of Pamukkale, formed by thermal mineral waters that create cascading pools. Enjoy s soak in the warm, mineral-rich waters of the thermal pools, taking in the breathtaking views of the surrounding landscape. Next, visit the ancient city of Hierapolis, where you can wander through the well-preserved ruins, including the ancient theater and Roman baths.\n\nOvernight in Antalya\n\nAccommodation : Ruin Adalia Boutique Hotel or Similar"
      },
      {
        "id": "41ebf0f1-0084-46ff-bc43-c59f9533be67",
        "tour_id": "9bb28adf-7540-458a-a7d1-e25dbf23790d",
        "day_number": 6,
        "title": "Antalya & Mediterranian Sea Food Experience",
        "body": "This morning, we begin our exploration of the Old Town with a guided city tour. Our first stop is Hadrian’s Gate, one of the most iconic landmarks of the city. From there, we take a pleasant walk to the Roman Necropolis Museum, where you will gain insight into ancient burial traditions and local history.\n\nAlong the way, we’ll enjoy a taste of delicious Turkish ice cream before continuing to discover the remains of the Old Seljuk civilization settlements. After the guided visits, you will have some free time to wander through the charming streets and enjoy shopping at your own pace.\n\nIn the evening, get ready for a memorable sunset dinner, the perfect way to end a day full of history and culture.\n\nOvernight in Antalya\n\nAccommodation : Ruin Adalia Boutique Hotel or Similar"
      },
      {
        "id": "a1dd3342-0bc4-47ba-9893-f6c1093536ec",
        "tour_id": "9bb28adf-7540-458a-a7d1-e25dbf23790d",
        "day_number": 7,
        "title": "Konya - Traditional Central Anatolian Tastes",
        "body": "Upon arrival in the afternoon, we begin exploring the city’s rich cultural heritage with a visit to the renowned Mevlana Museum, the resting place of the great Sufi mystic Rumi. Here, you will gain a deeper understanding of Sufi philosophy, spirituality, and the Whirling Dervish tradition.\n\nWe then continue to the elegant Karatay Tile Museum, where you will admire exquisite examples of 13th-century Seljuk tile art and craftsmanship, reflecting the artistic brilliance of the Seljuk era.\n\nIn the evening, enjoy a delicious dinner featuring authentic Central Anatolian cuisine at one of Konya’s well-known traditional restaurants and a perfect opportunity to savor the local flavors and unwind after a culturally enriching day.\n\nOvernight in Konya\n\nAccommodation : Hilton Garden inn Hotel or Similar"
      },
      {
        "id": "8b58f224-f736-4312-9dab-96f3634e801f",
        "tour_id": "9bb28adf-7540-458a-a7d1-e25dbf23790d",
        "day_number": 8,
        "title": "Cappadocia & Catalhoyuk Ancient City",
        "body": "Start with a visit to Çatalhöyük well-preserved 9.000 years old Neolithic settlement, one of the oldest urban centers. This itinerary offers a rich blend of spiritual, historical and cultural experiences in Konya and especially provides a fascinating glimpse into early human civilization and its development.\n\nWe drive 3 hours to Cappadocia and most unique part of the country will welcome you. Get ready for unforgettable valley walk with your guide. it is one of the best way to start exploring Cappadocia. At dinner we will have a Cappadocia signature dish Testi Kebabı (Pottery Kebab).\n\nOvernight in Cappadocia\n\nAccommodation : Barceló Cappadocia or Similar"
      },
      {
        "id": "265cb4de-7b35-4f3b-986c-cbce09ea7792",
        "tour_id": "9bb28adf-7540-458a-a7d1-e25dbf23790d",
        "day_number": 9,
        "title": "Cappadocia & Local Family Dinner",
        "body": "Begin the day with a Sunrise Hot Air Balloon Ride ( optional ), offering panoramic views of the region's surreal rock formations and fairy chimneys. after landing, enjoy a traditional Turkish breakfast . Next, explore the grime Open-Air Museum, a UNESCO World Heritage Site with its rock-cut churches and frescoes. we drive 30 min. to Derinkuyu underground city is another highlight to discover. Today You eat home-cooked food in a real family house, not a restaurant. You will learn Local recipes, daily life traditions, Table etiquette and family Stories.\n\nOvernight in Cappadocia\n\nAccommodation : Barceló Cappadocia or Similar"
      },
      {
        "id": "706fa757-d92f-4441-b782-f71cbe91bed2",
        "tour_id": "9bb28adf-7540-458a-a7d1-e25dbf23790d",
        "day_number": 10,
        "title": "Gaziantep & Famous Antep Baklava",
        "body": "Visit the world-renowned Zeugma Mosaic Museum, home to some of the most stunning Roman mosaics ever discovered, including the iconic “Gypsy Girl.” This museum offers a fascinating glimpse into the region’s ancient past. Wander through the charming alleys of the old bazaar area, including Bakırcılar Çarşısı (Coppersmith Bazaar), where you can watch artisans at work and shop for handcrafted souvenirs. For dinner, indulge in Gaziantep’s legendary cuisine at İmam Çağdaş, one of the most famous kebab restaurants in the country. Try local specialties such as Ali Nazik kebab, lamb skewers, and freshly baked lahmacun.\n\nOvernight in Gaziantep\n\nAccommodation : Hilton Garden inn or Similar"
      },
      {
        "id": "27d3b1a1-0788-498e-afde-d469328d89e8",
        "tour_id": "9bb28adf-7540-458a-a7d1-e25dbf23790d",
        "day_number": 11,
        "title": "Adiyaman & Local Family Lunch",
        "body": "Enjoy a warmlocal family lunch in a village before continuing your journey to Mount Nemrut. In Adıyaman, you’ll experience authentic daily life as we visit a local Kurdish family in their home. Share a traditional meal, learn about their culture, and discover the stories behind their special dishes. Afterward, we drive to Mount Nemrut to see the giant stone heads and Watch the sun set over the colossal statues of this UNESCO World Heritage Site at 2,000 m.  \n\nOvernight in Adıyaman.\n\nAccommodation : Ramada by Wyndham Adiyaman or Similar"
      },
      {
        "id": "0270d773-1db2-49b9-b9c6-bf85692376e1",
        "tour_id": "9bb28adf-7540-458a-a7d1-e25dbf23790d",
        "day_number": 12,
        "title": "Göbeklitepe Temple & Traditional Sıra Gecesi Activity",
        "body": "Explore Göbeklitepe, the world’s oldest known temple complex and a UNESCO site. Visit the Şanlıurfa Archaeology Museum and the Mosaic Museum, home to the famous “Urfa Man” statue. Get ready this evening for enjoyable activity. Sıra Gecesi is a traditional social gathering from Şanlıurfa, combining music, food, and friendship into one unforgettable night.\n\nOvernight in sanliurfa\n\nAccommodation : Hilton Garden inn or similar"
      },
      {
        "id": "b0930e17-21b8-4b64-bbe7-e34bbab68f97",
        "tour_id": "9bb28adf-7540-458a-a7d1-e25dbf23790d",
        "day_number": 13,
        "title": "Şanlıurfa Old Town & Urfa Kebap Night",
        "body": "Head to Karahantepe and Soğmatar, mysterious ancient settlements linked to early civilizations. Overnight in Şanlıurfa. Visit the Şanlıurfa Archaeology Museum and the Mosaic Museum, home to the famous “Urfa Man” statue.\nToday you will try Urfa Kebab – The iconic local kebab made from seasoned minced meat grilled over charcoal. Less spicy than some other regional kebabs but deeply flavorful. Enjoy your meal.\nOvernight in Sanliurfa\nAccommodation : Hilton Garden inn or similar"
      },
      {
        "id": "1a6a322a-f5bd-42d2-ab06-4f9f8e14c946",
        "tour_id": "9bb28adf-7540-458a-a7d1-e25dbf23790d",
        "day_number": 14,
        "title": "Mardin Old Town & Famous Turkish ice cream with Baklava",
        "body": "Today drive to Diyarbakir city to see unesco city walls and continue to Mesopotamia. After Hotel check-in, you will have orientation walk with your guide. Then treat yourself to delicious baklava served with traditional Turkish ice cream — a perfect way to end your journey with a sweet delight.\n\nOvernight in Mardin\n\nAccommodation : Kasım Efendi Konağı Boutique hotel or similar"
      },
      {
        "id": "548c839e-51bf-4a45-b9b5-83cbd34772ef",
        "tour_id": "9bb28adf-7540-458a-a7d1-e25dbf23790d",
        "day_number": 15,
        "title": "Mardin & & Traditional Mardin Tastes",
        "body": "Stroll through the atmospheric Old Town of Mardin with its golden stone houses. Explore Dara Ancient City, an important Byzantine site, and Deyrulzafaran Monastery, a spiritual center of the Syriac Orthodox Church.\n\nWe have a reservation for one of the popular traditional restaurant. You will have Mardin's signature meals like Kaburga Dolması Stuffed lamb ribs filled with rice, almonds, spices. Irok (Stuffed Kibbeh) and more interesting foods. Before we finish our experience, do not forget to have Kurdish traditional coffee Mırra.\n\nOvernight in Mardin\n\nAccommodation : Kasım Efendi Konağı Boutique hotel or similar"
      },
      {
        "id": "44c54fa2-0067-493e-a410-08a0d5db9aa7",
        "tour_id": "9bb28adf-7540-458a-a7d1-e25dbf23790d",
        "day_number": 16,
        "title": "Van & Traditional Local Dinner",
        "body": "After Turkey's most famous breakfast, Early Drive to scenic boat trip to Akdamar Island, where you will explore the beautifully preserved 10th-century Armenian Church of the Holy Cross set against the stunning backdrop of Lake Van. Afterwards, return to the mainland and visit the imposing Van Castle, offering breathtaking panoramic views over the lake and surrounding landscape.\n\nOvernight in Van\n\nAccommodation : Double Tree by Hilton or Similar"
      },
      {
        "id": "eb4e133e-9091-4747-b6f7-bfd94a4a5d53",
        "tour_id": "9bb28adf-7540-458a-a7d1-e25dbf23790d",
        "day_number": 17,
        "title": "Kars & Famous Cheese Taste",
        "body": "Depart after delicious breakfast and Visit Ishak Paşa Palace, an Ottoman-Persian architectural masterpiece, with views of Mount Ararat.\n\nWe will visit a cheese shop. Kars is famous for its Gravyer cheese (Swiss-style, nutty, aged) and rich Kars kaşar. The high-altitude pastures give the milk a unique aroma.\n\nOvernight in Kars\n\nAccommodation : Katarina Palace Hotel or Similar"
      },
      {
        "id": "ff202cb6-3f5f-4b4f-b984-976b08ff30e6",
        "tour_id": "9bb28adf-7540-458a-a7d1-e25dbf23790d",
        "day_number": 18,
        "title": "Kars Ani Ruins & Fly back to istanbul",
        "body": "A city where the echoes of empires still linger in its streets. Discover Kars’s fascinating blend of Russian-era architecture, Ottoman heritage, and vibrant local culture. \n\nThis Afternoon, journey to the awe-inspiring Ani Ruins, the once-glorious medieval capital known as the “City of 1,001 Churches.” Perched dramatically on the border overlooking the Arpaçay River, Ani’s silent stone walls and towering cathedrals whisper tales of Silk Road traders, ancient kingdoms, and lost civilizations. Stroll among its hauntingly beautiful remains, from the grand Cathedral of Ani to the Church of the Redeemer, and feel the weight of history beneath your feet.\n\nWe have a afternoon flight to istanbul and Tour ends in the airport"
      }
    ],
    "departureRuns": [
      {
        "run": {
          "first": "2026-11-29",
          "count": 110,
          "everyDays": 7,
          "lengthDays": 17,
          "idPrefix": "dep-ialt-"
        },
        "tour_id": "9bb28adf-7540-458a-a7d1-e25dbf23790d",
        "price_cents": 720000,
        "deposit_cents": 144000,
        "capacity": 10,
        "seats_booked": 0,
        "status": "guaranteed",
        "created_at": "2026-11-23T00:00:00.000Z"
      }
    ],
    "single_supplement_cents": 70000,
    "single_supplement_percent": 11,
    "departure_days": "Every Sunday"
  },
  {
    "id": "6ecdb054-9388-4ddc-8818-4b4c5bab5ebd",
    "slug": "immersive-western-turkiye-tour-gallipoli-dalyan-aphrodisias",
    "title": "Immersive Western Türkiye: Culinary & Cultural Tour",
    "code": "IWT",
    "summary": "Trace the legendary stories of Western and Central Türkiye as ancient history, natural wonders, and delicious cuisine of course ... We don’t just show you destinations – we let you taste them. At Atlas Global Tours, history and food come together to create memories that last a lifetime.",
    "description": "Trace the legendary stories of Western and Central Türkiye as ancient history, natural wonders, and delicious cuisine of course ... We don’t just show you destinations – we let you taste them. At Atlas Global Tours, history and food come together to create memories that last a lifetime.\n\nWelcome to More than 1000 years capital Constantinople today's istanbul, visit Topkapi palace and Blue mosque.\n\nBegin on the windswept cliffs of Gallipoli, where the Aegean Sea meets a powerful legacy. Walk through memorials and quiet cemeteries, reflecting on the courage and sacrifice of the ANZAC soldiers.\n\nJourney to the myth-laden ruins of Troy, where archaeologists unearthed layers of civilizations and where the legendary Trojan War is said to have taken place. Stand where myths met reality and imagine the echo of ancient footsteps.\n\nVisit Ephesus Capital of Roman Asia Minor.\n\nNext, soak in the surreal beauty of Pamukkale. Walk barefoot along warm, white travertine terraces filled with mineral-rich pools, and explore Hierapolis, an ancient city built above a thermal spring.\n\nStay 2 nights in Antalya, often called the “Turkish Dubrovnik” thanks to its charming old town, dramatic coastline, and Mediterranean atmosphere.\n\nCross into the heart of Anatolia and arrive in mystical Konya, home of the Whirling Dervishes. Discover the teachings of Rumi as you explore this spiritual and soulful city.\n\nYour adventure reaches its grand finale in Cappadocia, a fairytale landscape of volcanic valleys and cave-carved homes. At sunrise, take to the sky in a hot-air balloon, drifting over chimneys of stone and endless horizons—a once-in-a-lifetime moment.",
    "hero_image": "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/pexels-okan-demi-rcan-694014155-33278533-scaled.jpg",
    "gallery": [
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/pexels-okan-demi-rcan-694014155-33278533-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/pexels-okan-demi-rcan-694014155-33278525-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/pexels-osmanozumut-8120863-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/pexels-okan-demi-rcan-694014155-33278535-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/pexels-okan-demi-rcan-694014155-33278536-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/pexels-okan-demi-rcan-694014155-33278539-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/pexels-alexazabache-3185493-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/pexels-artekm-30380764-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/pexels-axp-photography-500641970-27634358-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/pexels-adem-albayrak-383796555-17998841-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/mar-cerdeira-bBF9e2UUh88-unsplash-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/anna-berdnik-0n0AHB1fgTQ-unsplash.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/10/a-mediterranean-feast-an-array-of-seafood-and-sala-2026-01-09-09-24-40-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/10/caroline-attwood-z38uTGNpNnA-unsplash-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/10/a-picture-from-above-of-a-table-with-dishes-of-fis-2026-01-05-00-23-03-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/10/a-traditional-israeli-lunch-2026-01-07-23-16-51-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/10/bowl-with-various-pieces-of-turkish-delight-lokum-2026-01-06-10-19-30-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/10/close-up-of-middle-eastern-woman-serving-food-for-2026-01-07-02-27-49-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/10/closeup-shot-of-traditional-syrian-food-meat-on-e-2025-02-11-16-51-05-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/10/cooking-course-senior-male-chef-in-cook-uniform-2026-01-08-22-42-40-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/10/authentic-turkish-testi-kebab-cooked-in-earthenwar-2026-01-09-09-19-55-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/10/derek-lu-QG8f_B2m6O4-unsplash-scaled.jpg"
    ],
    "days": 10,
    "nights": 9,
    "price_cents": 400000,
    "deposit_cents": 80000,
    "currency": "USD",
    "min_pax": 1,
    "max_pax": 10,
    "difficulty": "moderate",
    "themes": [
      "Gallipoli & Troy",
      "Dalyan Turtle Beach",
      "Aphrodisias",
      "Ancient Caria"
    ],
    "region": "Aegean & Turquoise Coast",
    "continent": "Europe",
    "place": "Gallipoli, Troy & Lycian Coast",
    "countries": [
      "Türkiye"
    ],
    "includes": [
      "Unique Boutique Hotels or Brand Hotels",
      "Meals: 9 breakfasts, 1 lunch and 7 dinners",
      "Private Mini Bus with A/C.",
      "All Entrance fees",
      "Tour Leader / Tour Guide, 5+ More Years Experience",
      "Cooking Class"
    ],
    "excludes": [
      "Lunches and dinners not named in the itinerary",
      "International Airfare",
      "Your travel and medical insurance",
      "Tip & Gestures",
      "Optional Activity, Hot Air Ballooning"
    ],
    "adventure_level": 3,
    "culture_level": 4,
    "relaxation_level": 3,
    "is_featured": false,
    "is_published": true,
    "created_at": "2026-08-21T18:37:16.035451+00:00",
    "updated_at": "2026-11-23T00:00:00.000Z",
    "tour_type": "multi_day",
    "duration_hours": null,
    "meeting_point": null,
    "activity_level": "3 - Active",
    "travel_style": "Spotlight",
    "best_time": "Apr–Jun & Sep–Oct",
    "meals_breakfasts": 9,
    "meals_lunches": 1,
    "meals_dinners": 7,
    "daysList": [
      {
        "id": "8ccbbc87-f17a-4b40-a89f-b0bf861adfb6",
        "tour_id": "6ecdb054-9388-4ddc-8818-4b4c5bab5ebd",
        "day_number": 1,
        "title": "Old Town Visit & Traditional Ottoman Tastes",
        "body": "Merhaba ( Hello ) and Hoşgeldiniz ( Welcome ) to istanbul. Today we are looking forward to see you in the lobby at 1 pm. Your Guide will meet you with full of energy.\n\nAfter, you will starts old town City Tour With Your Professional Tour Guide. Your guide will show you historic city's hidden gems, including the amazing Blue Mosque, Hippodrome and listen amazing stories and myths...\n\nYou will learn lots about Ottoman life in TOPKAPI PALACE...\n\nYou will enjoy a traditional welcome dinner, where your guide will introduce you to some of the region’s most famous local dishes, including one of the finest specialties from Ottoman cuisine.\n\nAccommodation : Wyndham Istanbul old town or Similar"
      },
      {
        "id": "b48fedc3-28f1-426b-8e42-383455868418",
        "tour_id": "6ecdb054-9388-4ddc-8818-4b4c5bab5ebd",
        "day_number": 2,
        "title": "Gallipoli & Meyhane Food Culture",
        "body": "Today we sett off from istanbul to visit famous Gallipoli Anzac site. After a 4 hours short driving, We reach the site of Gallipoli's key Battlefields, Memorials and cemeteries. Reflect at an Anzac cove, Lone Pine cemetery and Chunuk Bair, while gaining deep insights into bravery and sacrifice of Anzac troops through expert commentary. This journey offers a respectful  and moving tribute to a significant chapter in history.\n\nToday you will experience Meyhane culture which is a central part of traditional Ottoman and modern Turkish social life, especially in Istanbul and coastal cities.\n\nOvernight in Canakkale\n\nAccommodation : DoubleTree by Hilton or Similar"
      },
      {
        "id": "feae8970-2fce-4cc7-aac7-c44dbf63fee5",
        "tour_id": "6ecdb054-9388-4ddc-8818-4b4c5bab5ebd",
        "day_number": 3,
        "title": "Legendary Troy & Famous Turkish Cheese Taste",
        "body": "Today we will depart from Çanakkale and head to Ephesus. Our first stop will be the historic site of Troy and Archeologican Museum, where you will explore the legendary ruins of this ancient city. \n\nToday at lunch , We will try Ezine cheese (Ezine peyniri) is one of Türkiye’s most famous and protected cheeses. Ezine cheese , some bread and Traditional Turkish tea is one of the best.\n\nOvernight in Selcuk.\n\nAccommodation : Celsus Boutique Hotel or Similar"
      },
      {
        "id": "95428c24-f3a7-4391-966b-b589037267b4",
        "tour_id": "6ecdb054-9388-4ddc-8818-4b4c5bab5ebd",
        "day_number": 4,
        "title": "Ancient Ephesus & Cooking Class",
        "body": "Begin with a visit to the grand Library of Celsus, visit St.john church an iconic symbol of the city's former glory. Explore the impressive Great Theater and stroll through the Historic Arcadian way. Marvel at the well-preserved Temple of Hadrian and the remains of the Roman Baths. Conclude with a visit to the Terrace Houses, showcasing the opulent lifestyle of Ephesus' elite. This immersive tour offers a deep dive into the rich history and architectural splendor of one of the best-preserved ancient cities. \n\nToday we have Turkish Cooking Class. Are you Ready for it ? Let cook with local chef and have a great dinner all together.\n\nOvernight in Selcuk\n\nAccommodation : Celsus Boutique Hotel or Similar"
      },
      {
        "id": "b0d23a1f-360f-4da8-9894-c73326cc4994",
        "tour_id": "6ecdb054-9388-4ddc-8818-4b4c5bab5ebd",
        "day_number": 5,
        "title": "Antalya & Traditional Turkish Pide Taste",
        "body": "Experience the natural wonder of Pamukkale with our detailed itinerary. Start your day exploring the stunning white terraces of Pamukkale, formed by thermal mineral waters that create cascading pools. Enjoy s soak in the warm, mineral-rich waters of the thermal pools, taking in the breathtaking views of the surrounding landscape. Next, visit the ancient city of Hierapolis, where you can wander through the well-preserved ruins, including the ancient theater and Roman baths.\n\nOvernight in Antalya\n\nAccommodation : Ruin Adalia Boutique Hotel or Similar"
      },
      {
        "id": "c5b9b138-fd47-4c5a-8daa-544f894f1287",
        "tour_id": "6ecdb054-9388-4ddc-8818-4b4c5bab5ebd",
        "day_number": 6,
        "title": "Antalya & Mediterranian Sea Food Experience",
        "body": "This morning, we begin our exploration of the Old Town with a guided city tour. Our first stop is Hadrian’s Gate, one of the most iconic landmarks of the city. From there, we take a pleasant walk to the Roman Necropolis Museum, where you will gain insight into ancient burial traditions and local history.\n\nAlong the way, we’ll enjoy a taste of delicious Turkish ice cream before continuing to discover the remains of the Old Seljuk civilization settlements. After the guided visits, you will have some free time to wander through the charming streets and enjoy shopping at your own pace.\n\nIn the evening, get ready for a memorable sunset dinner, the perfect way to end a day full of history and culture.\n\nOvernight in Antalya\n\nAccommodation : Ruin Adalia Boutique Hotel or Similar"
      },
      {
        "id": "a15c4e5c-30ba-4dd4-bb92-4dbd9cea1e9d",
        "tour_id": "6ecdb054-9388-4ddc-8818-4b4c5bab5ebd",
        "day_number": 7,
        "title": "Konya - Traditional Central Anatolian Tastes",
        "body": "Today, we embark on a scenic 4-hour drive through the breathtaking Taurus Mountains toward the spiritual heart of Central Anatolia, Konya. Enjoy the changing landscapes along the way as we journey inland.\n\nUpon arrival in the afternoon, we begin exploring the city’s rich cultural heritage with a visit to the renowned Mevlana Museum, the resting place of the great Sufi mystic Rumi. Here, you will gain a deeper understanding of Sufi philosophy, spirituality, and the Whirling Dervish tradition.\n\nWe then continue to the elegant Karatay Tile Museum, where you will admire exquisite examples of 13th-century Seljuk tile art and craftsmanship, reflecting the artistic brilliance of the Seljuk era.\n\nIn the evening, enjoy a delicious dinner featuring authentic Central Anatolian cuisine at one of Konya’s well-known traditional restaurants and a perfect opportunity to savor the local flavors and unwind after a culturally enriching day.\n\nOvernight in Konya\n\nAccommodation : Hilton Garden inn Hotel or Similar"
      },
      {
        "id": "735c9c48-8def-4d85-a33a-b51972a4c397",
        "tour_id": "6ecdb054-9388-4ddc-8818-4b4c5bab5ebd",
        "day_number": 8,
        "title": "Cappadocia & Catalhoyuk Ancient City",
        "body": "Start with a visit to Çatalhöyük well-preserved 9.000 years old Neolithic settlement, one of the oldest urban centers. This itinerary offers a rich blend of spiritual, historical and cultural experiences in Konya and especially provides a fascinating glimpse into early human civilization and its development.\n\nWe drive 3 hours to Cappadocia and most unique part of the country will welcome you. Get ready for unforgettable valley walk with your guide. it is one of the best way to start exploring Cappadocia. At dinner we will have a Cappadocia signature dish Testi Kebabı (Pottery Kebab).\n\nOvernight in Cappadocia\n\nAccommodation : Barceló Cappadocia or Similar"
      },
      {
        "id": "48c6f2f9-7453-44e4-9926-9440b2261fb9",
        "tour_id": "6ecdb054-9388-4ddc-8818-4b4c5bab5ebd",
        "day_number": 9,
        "title": "Cappadocia & Local Family Dinner",
        "body": "Begin the day with a Sunrise Hot Air Balloon Ride ( optional ), offering panoramic views of the region's surreal rock formations and fairy chimneys. after landing, enjoy a traditional Turkish breakfast . Next, explore the grime Open-Air Museum, a UNESCO World Heritage Site with its rock-cut churches and frescoes. we drive 30 min. to Derinkuyu underground city is another highlight to discover. Today You eat home-cooked food in a real family house, not a restaurant. You will learn Local recipes, daily life traditions, Table etiquette and family Stories.\n\nOvernight in Cappadocia\n\nAccommodation : Barceló Cappadocia or Similar"
      },
      {
        "id": "3c055637-ea61-443e-9902-63e148faf3e3",
        "tour_id": "6ecdb054-9388-4ddc-8818-4b4c5bab5ebd",
        "day_number": 10,
        "title": "Flight Back to istanbul & Tour ends",
        "body": "Today we fly back to istanbul in the morning and tour ends at the airport\n\nAs you embark on your journey home, may the memories you're gathered during our trip stay with you like treasures in your heart.\n\nFarewell and Best wishes for your future adventures!\n\nWe wish to see you again in another great Atlas Global Tours."
      }
    ],
    "departureRuns": [
      {
        "run": {
          "first": "2026-11-29",
          "count": 110,
          "everyDays": 7,
          "lengthDays": 9,
          "idPrefix": "dep-iwt-"
        },
        "tour_id": "6ecdb054-9388-4ddc-8818-4b4c5bab5ebd",
        "price_cents": 400000,
        "deposit_cents": 80000,
        "capacity": 10,
        "seats_booked": 0,
        "status": "guaranteed",
        "created_at": "2026-11-23T00:00:00.000Z"
      }
    ],
    "single_supplement_cents": 50000,
    "single_supplement_percent": 14,
    "departure_days": "Every Sunday"
  },
  {
    "id": "tour-turkiye-by-rail",
    "slug": "turkiye-by-rail",
    "title": "Eastern Türkiye by Rail",
    "code": "DTR",
    "summary": "Discover a different side of Türkiye on an immersive journey combining iconic cities, ancient civilizations, dramatic landscapes, and unforgettable railway experiences—from Istanbul to Ankara, UNESCO-listed Divriği, Trabzon, Sümela Monastery, Erzurum, and ancient Ani in Kars.",
    "description": "Discover a different side of Türkiye on an immersive journey combining iconic cities, ancient civilizations, dramatic landscapes, and unforgettable railway experiences. From Istanbul’s historic streets to the cultural heart of Ankara, the remote heritage of Divriği, the spectacular Black Sea mountains, and the ancient ruins of Ani, this itinerary takes you beyond the classic tourist route.\n\nYour journey begins in Istanbul, where you explore the magnificent Ottoman heritage and treasures of the Old Town. Travel by high-speed train to Ankara, Türkiye’s capital, to discover Anıtkabir, the Museum of Anatolian Civilizations, and the city’s Roman heritage.\n\nFrom Ankara, board an overnight train toward Divriği, home to the UNESCO-listed Great Mosque and Hospital, celebrated for its extraordinary medieval architecture and stone craftsmanship.\n\nThe journey then takes you toward the Black Sea region, where dramatic mountain scenery and lush landscapes lead to Trabzon. Discover the region's unique culture and visit the spectacular Sümela Monastery, dramatically built into a mountainside overlooking a forested valley.\n\nContinue east toward Erzurum, discovering its rich Seljuk heritage and historic landmarks before traveling onward to Kars. Explore the distinctive Russian-era architecture and the remarkable ruins of Ani, the medieval city once known as the City of a Thousand and One Churches.\n\nThis railway adventure brings together Türkiye’s ancient civilizations, diverse regional cultures, fascinating architecture, local cuisines, and scenic train journeys in one unforgettable experience.\n\nHighlights include: Istanbul’s Ottoman heritage, Ankara and Anıtkabir, UNESCO-listed Divriği, overnight train experiences, Erzurum, Kars and Ani, Trabzon and the Black Sea region, and the spectacular Sümela Monastery.\n\nThis is a journey designed for travelers who want to see more of Türkiye, travel more meaningfully, and discover the country beyond its most familiar destinations.",
    "hero_image": "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/09/train-going-over-the-glenfinnan-railway-viaduct-in-2026-03-18-06-58-09-utc-scaled.jpeg",
    "gallery": [
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/09/train-going-over-the-glenfinnan-railway-viaduct-in-2026-03-18-06-58-09-utc-scaled.jpeg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/09/train-traveling-through-autumn-scenery-by-turquois-2026-03-16-01-25-58-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/09/aerial-view-of-the-landscape-of-hattusa-bogazkale-2026-03-18-05-43-59-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/09/ataturk-mausoleum-in-ankara-building-landmark-in-2026-03-25-05-27-29-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/09/blue-and-white-train-travelling-through-green-coun-2026-03-16-01-08-11-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/09/cliffside-architecture-historic-monastery-carved-2026-03-25-09-07-21-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/09/closeup-of-stone-sculptures-at-the-sphinx-gate-of-2026-03-18-06-38-52-utc-scaled.jpeg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/09/eastern-anatolia-turkey-cityscape-of-the-kars-to-2026-03-18-16-03-38-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/09/red-train-traveling-through-golden-autumn-mountain-2026-09-08-00-49-41-utc-scaled.jpg"
    ],
    "days": 10,
    "nights": 9,
    "price_cents": 400000,
    "deposit_cents": 80000,
    "currency": "USD",
    "min_pax": 1,
    "max_pax": 10,
    "difficulty": "Moderate",
    "themes": [
      "Rail & Train Journeys",
      "Eastern Express",
      "Black Sea & Sümela",
      "Kars & Ani"
    ],
    "region": "Grand Türkiye & Rail",
    "continent": "Europe",
    "place": "Eastern Express & Anatolian Railway",
    "countries": [
      "Türkiye"
    ],
    "includes": [
      "Accommodation local boutique hotels",
      "Daily breakfast",
      "Selected dinners featuring regional Turkish cuisine",
      "Erzurum-Kars train journey",
      "Ankara-Divriği overnight train journey",
      "Istanbul–Ankara high-speed train journey",
      "Private transportation for road journeys and day trips",
      "Professional English-speaking local guides",
      "Entrance fees to all sites included in the itinerary",
      "Guided visits to Topkapı Palace, Ani, Sümela Monastery, Divriği Great Mosque and Hospital, Anıtkabir, Museum of Anatolian Civilizations.",
      "Welcome dinner in Istanbul",
      "Local culinary experiences as specified in the itinerary"
    ],
    "excludes": [
      "Travel insurance",
      "Tips for guides and drivers"
    ],
    "adventure_level": 3,
    "culture_level": 5,
    "relaxation_level": 3,
    "is_featured": true,
    "is_published": true,
    "tour_type": "multi_day",
    "duration_hours": null,
    "meeting_point": "Legacy Ottoman Hotel, Istanbul (6:00 PM welcome meeting)",
    "activity_level": "Moderate",
    "travel_style": "Small Group Rail & Cultural Immersion",
    "best_time": "May – October",
    "meals_breakfasts": 9,
    "meals_lunches": 0,
    "meals_dinners": 5,
    "daysList": [
      {
        "id": "day-turkiye-by-rail-1",
        "tour_id": "turkiye-by-rail",
        "day_number": 1,
        "title": "Istanbul | Ottoman Heritage",
        "body": "Welcome to Istanbul!\n\nYour Türkiye by Rail journey begins at 6:00 PM with a welcome meeting with your local guide.\n\nAfter hotel check-in, enjoy some free time to relax or explore the surrounding historic streets before gathering for a welcome dinner featuring traditional Turkish cuisine.\n\nAccommodation: Legacy Ottoman Hotel or Similar\nMeals: Welcome Dinner"
      },
      {
        "id": "day-turkiye-by-rail-2",
        "tour_id": "turkiye-by-rail",
        "day_number": 2,
        "title": "Istanbul | Old Town",
        "body": "Begin with an orientation walk through Istanbul’s historic Old Town, taking in the atmosphere of Sultanahmet and learning about the city’s Byzantine and Ottoman heritage.\n\nContinue to Topkapı Palace, the former imperial residence and administrative center of the Ottoman sultans for nearly four centuries. Explore its impressive courtyards, royal collections and spectacular views over the Bosphorus. Visit Blue Mosque and take a Bosphorus Cruise Tour with your guide.\n\nAccommodation: Legacy Ottoman Hotel or Similar"
      },
      {
        "id": "day-turkiye-by-rail-3",
        "tour_id": "turkiye-by-rail",
        "day_number": 3,
        "title": "Ankara | High-Speed Train",
        "body": "Arrive in Ankara at approximately 11:30 AM after your overnight train journey. Begin exploring Türkiye’s capital.\n\nStart with Anıtkabir, the monumental mausoleum of Mustafa Kemal Atatürk and one of the most important symbols of modern Türkiye.\n\nIn the afternoon, visit the Museum of Anatolian Civilizations, home to an exceptional collection tracing thousands of years of Anatolian history, including the remarkable heritage of the Hittites.\n\nContinue with a walk through Ankara’s ancient past, visiting the Temple of Augustus, an important Roman monument, followed by the Roman Baths of Ankara, where you can see the remains of the city's Roman-era public life.\n\nAfter a full day exploring Ankara from its ancient civilizations to the foundation of the modern Turkish Republic, enjoy the evening at leisure.\n\nOvernight: Gordion Hotel - Special Class\nMeals: Breakfast"
      },
      {
        "id": "day-turkiye-by-rail-4",
        "tour_id": "turkiye-by-rail",
        "day_number": 4,
        "title": "Divriği | Overnight Train Journey",
        "body": "This Afternoon we have overnight train experience to Eastern Turkiye. it will be very enjoyable train journey. Maybe you can get a bottle of wine and enjoy it with your travel mates.\n\nAccommodation: Overnight Train"
      },
      {
        "id": "day-turkiye-by-rail-5",
        "tour_id": "turkiye-by-rail",
        "day_number": 5,
        "title": "Divriği | UNESCO Heritage",
        "body": "After breakfast, arrive to Divriği, a historic town known for one of Türkiye’s greatest masterpieces of medieval Islamic architecture.\n\nThe highlight of the day is a visit to the Divriği Great Mosque and Hospital (Divriği Ulu Camii ve Darüşşifası), a spectacular 13th-century monument celebrated for its extraordinary stone carvings and architectural detail. The site is a UNESCO World Heritage Site and one of the most important examples of Seljuk-era architecture in Türkiye.\n\nOvernight: The Yücedağ Hotel or similar"
      },
      {
        "id": "day-turkiye-by-rail-6",
        "tour_id": "turkiye-by-rail",
        "day_number": 6,
        "title": "Divriği to Trabzon | From the Highlands to the Black Sea",
        "body": "After breakfast, leave Divrigi and travel towards Trabzon, descending from the highlands towards the lush landscapes of Türkiye’s Black Sea coast.\n\nUpon arrival, begin your exploration of Trabzon with a visit to the historic Hagia Sophia, a remarkable Byzantine monument reflecting the city’s long history between the Black Sea, Byzantium and the Ottoman Empire. Continue to Atatürk Mansion, surrounded by gardens and overlooking the city.\n\nLater, explore Trabzon’s lively historic center with an orientation walk through Meydan, Uzun Sokak and the traditional bazaar streets.\n\nEnd the afternoon at Boztepe, one of the city’s best viewpoints, where you can enjoy panoramic views across Trabzon and the Black Sea.\n\nIn the evening, enjoy a relaxed dinner featuring Black Sea cuisine, with local specialties such as kuymak, fresh fish or Akçaabat köfte.\n\nOvernight: Park Dedeman Hotel or similar"
      },
      {
        "id": "day-turkiye-by-rail-7",
        "tour_id": "turkiye-by-rail",
        "day_number": 7,
        "title": "Trabzon | Sümela Monastery & Black Sea Culture",
        "body": "Our highlight is Sümela Monastery, dramatically built into the cliffs of Altındere Valley. Explore the monastery, its chapels, rock church and historic frescoes while enjoying the spectacular forested landscape of the national park.\n\nContinue through the Maçka Valley, stopping in Hamsiköy, a traditional mountain village famous for its local cuisine and particularly its celebrated rice pudding.\n\nReturn to Trabzon in the afternoon with time to relax or explore the city independently.\n\nIn the evening, enjoy a local Black Sea dinner, completing your two days in Trabzon with the flavors and hospitality of the region.\n\nOvernight: Park Dedeman Hotel or Similar"
      },
      {
        "id": "day-turkiye-by-rail-8",
        "tour_id": "turkiye-by-rail",
        "day_number": 8,
        "title": "Erzurum | Old Town",
        "body": "After breakfast, we drive to Erzurum.\n\nSit back and enjoy the changing landscapes of eastern Türkiye as the train travels through the dramatic highlands and mountains of the region.\n\nUpon arrival in Erzurum, and begin exploring this historic city, once an important stop along the ancient Silk Road.\n\nVisit the Çifte Minareli Medrese, one of Erzurum’s most impressive Seljuk monuments, before taking an orientation walk through Erzurum’s historic streets.\n\nIn the evening, enjoy a special traditional dinner in one of Erzurum’s historic houses, experiencing authentic local cuisine and the warm hospitality of eastern Türkiye.\n\nOvernight: Butik Rafo Hotel or Similar"
      },
      {
        "id": "day-turkiye-by-rail-9",
        "tour_id": "turkiye-by-rail",
        "day_number": 9,
        "title": "Kars | Russian Heritage & Ancient Kars",
        "body": "After breakfast, take a Train Journey to Kars, gateway to the far east of Türkiye.\n\nToday’s highlight is a journey to the ancient ruins of Ani, one of Türkiye’s most remarkable archaeological sites and once a thriving medieval capital on the Silk Road.\n\nAfter breakfast, travel from Kars to Ani, passing through the dramatic landscapes of eastern Türkiye. Explore the atmospheric ruins with your guide, including the Cathedral of Ani, Church of St. Gregory, Church of the Redeemer and the ancient city walls.\n\nIn the evening, enjoy dinner at a local restaurant, experiencing some of the distinctive flavors of eastern Türkiye.\n\nOvernight: Cheltikov Hotel or Similar"
      },
      {
        "id": "day-turkiye-by-rail-10",
        "tour_id": "turkiye-by-rail",
        "day_number": 10,
        "title": "Departure Day",
        "body": "The tour ends after breakfast. Thank you for choosing Atlas Global Tours. We look forward to see you again in the future."
      }
    ],
    "departureRuns": [
      {
        "run": {
          "first": "2026-12-16",
          "count": 107,
          "everyDays": 7,
          "lengthDays": 9,
          "idPrefix": "dep-dtr-"
        },
        "tour_id": "tour-turkiye-by-rail",
        "price_cents": 400000,
        "deposit_cents": 80000,
        "capacity": 10,
        "seats_booked": 0,
        "status": "guaranteed",
        "created_at": "2026-12-10T00:00:00.000Z"
      }
    ],
    "single_supplement_cents": 50000,
    "single_supplement_percent": 17,
    "updated_at": "2026-12-10T22:00:00.000Z",
    "departure_days": "Every Wednesday"
  },
  {
    "id": "tour-western-turkiye-by-rail",
    "slug": "western-turkiye-by-rail",
    "title": "Western Türkiye by Rail",
    "code": "WTR",
    "summary": "Discover Türkiye by rail on an unforgettable 10-day journey through rich history, diverse landscapes, and living traditions—spanning Istanbul, high-speed rail to Ankara, Cappadocia, Konya, overnight train to Ephesus, Pamukkale, Troy, and Gallipoli.",
    "description": "Discover Türkiye By Rail on an unforgettable journey through its rich history, diverse landscapes, and living traditions. From Istanbul's magnificent Ottoman landmarks to Ankara's modern history, explore Cappadocia's underground cities, experience traditional pottery and weaving workshops, and enjoy a hot air balloon adventure.\n\nContinue to Konya, Ephesus, and Pamukkale, combining ancient wonders with authentic Turkish culinary experiences. Discover legendary Troy and the historic battlefields of Gallipoli before returning to Istanbul.\n\nMore than sightseeing, this journey offers a genuine connection with Türkiye's history, culture, traditions, and people.\n\nHighlights include: Istanbul’s Hagia Sophia, Blue Mosque, and Topkapı Palace; high-speed train from Istanbul to Ankara and Anıtkabir; Cappadocia’s fairy chimneys, underground cities, optional hot-air balloon flight, pottery and carpet weaving workshops; Konya’s Mevlana Museum and overnight sleeper train; Ephesus and an authentic Turkish cooking class; Pamukkale’s white travertine terraces and Hierapolis; ancient Troy; and the historic battlefields of Gallipoli.",
    "hero_image": "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/09/train-traveling-through-autumn-scenery-by-turquois-2026-03-16-01-25-58-utc-scaled.jpg",
    "gallery": [
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/09/train-traveling-through-autumn-scenery-by-turquois-2026-03-16-01-25-58-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/08/hagia-sophia-2026-03-09-23-05-09-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/04/anzac3-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/04/pexels-okan-demi-rcan-694014155-33278533-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/04/pexels-nicole-ashley-rahayu-densmoor-3632088-9376012-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/03/istanbul-view-on-the-bosphorus-with-a-ship-yacht-s-2026-01-06-09-21-16-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/02/male-tourist-exploring-cappadocia-red-and-rose-val-2026-01-09-00-43-27-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/02/cooking-course-close-up-female-cooking-class-stu-2026-01-08-06-58-05-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/02/diverse-people-joining-cooking-class-2026-01-07-23-17-54-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/02/cappadocia-2026-01-07-01-30-09-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2022/03/Topkapi-palace-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2022/03/hierapolis-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/engin-akyurt-KYTCFLOuG60-unsplash-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/pexels-shvets-2563602-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/10/cooking-course-senior-male-chef-in-cook-uniform-2026-01-08-22-42-40-utc-scaled.jpg"
    ],
    "days": 10,
    "nights": 9,
    "price_cents": 400000,
    "deposit_cents": 80000,
    "currency": "USD",
    "min_pax": 1,
    "max_pax": 10,
    "difficulty": "Moderate",
    "themes": [
      "Rail & Train Journeys",
      "Cappadocia & Konya",
      "Ephesus & Pamukkale",
      "Troy & Gallipoli"
    ],
    "region": "Grand Türkiye & Rail",
    "continent": "Europe",
    "place": "Western & Central Anatolian Railway",
    "countries": [
      "Türkiye"
    ],
    "includes": [
      "All Accommodations",
      "All Entrance Fees",
      "Local Tour Guide",
      "Transportation - Train & Private Bus",
      "All Breakfast and some Dinners"
    ],
    "excludes": [
      "Travel Insurance",
      "Tips & Gestures"
    ],
    "adventure_level": 3,
    "culture_level": 5,
    "relaxation_level": 3,
    "is_featured": true,
    "is_published": true,
    "tour_type": "multi_day",
    "duration_hours": null,
    "meeting_point": "Legacy Ottoman Hotel, Istanbul (6:00 PM welcome meeting)",
    "activity_level": "Moderate",
    "travel_style": "Small Group Rail & Cultural Immersion",
    "best_time": "April – November",
    "meals_breakfasts": 9,
    "meals_lunches": 1,
    "meals_dinners": 4,
    "daysList": [
      {
        "id": "day-western-turkiye-by-rail-1",
        "tour_id": "western-turkiye-by-rail",
        "day_number": 1,
        "title": "Welcome to Istanbul: The Heart of Empires",
        "body": "Begin your journey in Istanbul, the former capital of the Byzantine and Ottoman Empires. Today we have welcome meeting at 6 pm and welcome dinner.\n\nAccommodation: Legacy Ottoman Hotel or Similar"
      },
      {
        "id": "day-western-turkiye-by-rail-2",
        "tour_id": "western-turkiye-by-rail",
        "day_number": 2,
        "title": "Istanbul – Old Town Tour",
        "body": "Visit the magnificent Blue Mosque, explore the iconic Hagia Sophia, and discover Topkapi Palace, once home to Ottoman sultans.\n\nAccommodation: Legacy Ottoman Hotel or Similar"
      },
      {
        "id": "day-western-turkiye-by-rail-3",
        "tour_id": "western-turkiye-by-rail",
        "day_number": 3,
        "title": "Istanbul to Ankara: High Speed Train Journey",
        "body": "Travel from Istanbul to Ankara aboard Türkiye's high speed train. Upon arrival, visit Anıtkabir, the impressive mausoleum of Mustafa Kemal Atatürk, founder of the Republic of Türkiye. Afterwards, continue by road towards Cappadocia.\n\nImmersive Activity: Dinner with local family\n\nAccommodation: Hu of Cappadocia Cave Hotel or Similar"
      },
      {
        "id": "day-western-turkiye-by-rail-4",
        "tour_id": "western-turkiye-by-rail",
        "day_number": 4,
        "title": "Cappadocia: Fairy Chimneys & Underground Cities",
        "body": "Start the day with an optional hot air balloon flight over Cappadocia's extraordinary landscapes. Explore an ancient underground city and visit Göreme Open-Air Museum, famous for its rock-cut churches and Byzantine frescoes. Discover the region's fascinating history and unique geology.\n\nImmersive Activity: Pottery Workshop & Wine Tasting\n\nAccommodation: Hu of Cappadocia Cave Hotel or Similar"
      },
      {
        "id": "day-western-turkiye-by-rail-5",
        "tour_id": "western-turkiye-by-rail",
        "day_number": 5,
        "title": "Konya & Overnight Train Journey Experience",
        "body": "Experience Cappadocia beyond its landscapes through traditional carpet weaving workshops. Meet local artisans and learn about crafts passed down through generations. Later, drive to Konya and visit the Mevlana Museum, dedicated to the famous philosopher and poet Rumi. In the evening, board the overnight train to your next destination.\n\nAccommodation: Overnight Train\n\nImmersive Activity: Weaving Workshop"
      },
      {
        "id": "day-western-turkiye-by-rail-6",
        "tour_id": "western-turkiye-by-rail",
        "day_number": 6,
        "title": "Ephesus: Ancient Wonders & Turkish Cuisine",
        "body": "Arrive in the İzmir region and travel to Ephesus, one of the best preserved ancient cities in the Mediterranean. Explore the Library of Celsus, the Great Theatre, and the remarkable streets of this ancient Roman city. Later, enjoy an authentic Turkish cooking class and discover the secrets of local cuisine.\n\nImmersive Activity: Cooking Class\n\nAccommodation: La Vista Hotel or Similar"
      },
      {
        "id": "day-western-turkiye-by-rail-7",
        "tour_id": "western-turkiye-by-rail",
        "day_number": 7,
        "title": "Pamukkale & Hierapolis",
        "body": "Enjoy a full day excursion to Pamukkale, famous for its spectacular white travertine terraces and thermal waters. Explore the ancient city of Hierapolis, including its impressive theatre and archaeological remains. Discover the fascinating connection between this natural wonder and the ancient Roman world.\n\nImmersive Activity: Swimming in Cleopatra Thermal pool\n\nAccommodation: La Vista Boutique Hotel or Similar"
      },
      {
        "id": "day-western-turkiye-by-rail-8",
        "tour_id": "western-turkiye-by-rail",
        "day_number": 8,
        "title": "Journey to Troy & Çanakkale",
        "body": "Travel north towards Çanakkale and Visit the legendary ancient city of Troy, immortalized in Homer's Iliad. Explore its archaeological layers and discover the stories behind one of the world's most famous ancient civilizations. Overnight in Çanakkale.\n\nAccommodation: Artur Boutique Hotel or Similar"
      },
      {
        "id": "day-western-turkiye-by-rail-9",
        "tour_id": "western-turkiye-by-rail",
        "day_number": 9,
        "title": "Gallipoli: History & Remembrance",
        "body": "Discover the Gallipoli Peninsula and its historically significant battlefields. Visit important memorials, cemeteries, and historical sites that commemorate the Gallipoli Campaign of World War I. Learn about the events that shaped modern Turkish and international history. Afterwards, return to Istanbul.\n\nAccommodation: Legacy Ottoman Hotel or Similar"
      },
      {
        "id": "day-western-turkiye-by-rail-10",
        "tour_id": "western-turkiye-by-rail",
        "day_number": 10,
        "title": "Istanbul: End of the Journey",
        "body": "Your journey concludes in Istanbul. Enjoy your final morning in the city before departure. Take home unforgettable memories of Türkiye's history, landscapes, traditions, and people.\n\nThank you for choosing ATLAS GLOBAL TOURS"
      }
    ],
    "departureRuns": [
      {
        "run": {
          "first": "2026-12-13",
          "count": 108,
          "everyDays": 7,
          "lengthDays": 9,
          "idPrefix": "dep-wtr-"
        },
        "tour_id": "tour-western-turkiye-by-rail",
        "price_cents": 400000,
        "deposit_cents": 80000,
        "capacity": 10,
        "seats_booked": 0,
        "status": "guaranteed",
        "created_at": "2026-12-10T00:00:00.000Z"
      }
    ],
    "single_supplement_cents": 50000,
    "single_supplement_percent": 17,
    "updated_at": "2026-12-10T22:00:00.000Z",
    "departure_days": "Every Sunday"
  },
  {
    "id": "tour-sunrise-walking-tour-of-istanbul-with-traditional-breakfast",
    "slug": "sunrise-walking-tour-of-istanbul-with-traditional-breakfast",
    "title": "Sunrise Walking Tour of Istanbul with Traditional Breakfast",
    "code": "SWT",
    "summary": "Experience Istanbul before the city wakes up on our Sunrise Walking Tour, a peaceful and unforgettable way to discover the historic heart of the city.",
    "description": "Experience Istanbul before the city wakes up on our Sunrise Walking Tour, a peaceful and unforgettable way to discover the historic heart of the city.\n\nStart your morning in Sultanahmet, where the streets and squares are beautifully quiet at sunrise. Walk through the historic Hippodrome and admire the magnificent Blue Mosque and Hagia Sophia in the soft morning light. Continue through the atmospheric streets of the Old City, discovering Istanbul’s fascinating history while avoiding the crowds of the later hours.\n\nAfter your morning walk, cross to the Asian side of Istanbul by local ferry and enjoy the city from the water as the Bosphorus comes alive. Finish your experience with a traditional Turkish breakfast, featuring fresh bread, cheeses, olives, eggs, tomatoes, cucumbers, jams, honey, and Turkish tea.\n\nThis experience combines history, local life, the Bosphorus, and authentic Turkish cuisine—all in one beautiful morning.",
    "hero_image": "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/08/sultan-ahmet-camii-the-blue-mosque-at-sunset-is-2026-03-13-01-58-11-utc-scaled.jpg",
    "gallery": [
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/08/sultan-ahmet-camii-the-blue-mosque-at-sunset-is-2026-03-13-01-58-11-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/08/hagia-sophia-2026-03-09-23-05-09-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/08/inviting-breakfast-platter-with-bagel-cheese-cof-2026-01-05-01-01-01-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/08/flying-seagull-over-sultan-ahmed-mosque-istanbul-2026-01-08-07-27-30-utc-scaled.jpg"
    ],
    "days": 1,
    "nights": 0,
    "price_cents": 15000,
    "deposit_cents": 3000,
    "currency": "USD",
    "min_pax": 1,
    "max_pax": 10,
    "difficulty": "Moderate",
    "themes": [
      "Istanbul",
      "Turkish Breakfast",
      "Sunrise Photography",
      "Hidden Viewpoints"
    ],
    "region": "Istanbul & Marmara",
    "continent": "Europe",
    "place": "Istanbul - Sunrise & Bosphorus",
    "countries": [
      "Türkiye"
    ],
    "includes": [
      "Professional, officially licensed local tour guide",
      "Transportation",
      "Traditional Breakfast"
    ],
    "excludes": [
      "Travel Insurance",
      "Tiprs and Gestures"
    ],
    "adventure_level": 3,
    "culture_level": 5,
    "relaxation_level": 3,
    "is_featured": true,
    "is_published": true,
    "tour_type": "day",
    "duration_hours": 6,
    "meeting_point": "Sultanahmet Square, Istanbul",
    "activity_level": "Moderate",
    "travel_style": "Small Group Cultural Immersion",
    "best_time": "Spring & Autumn",
    "meals_breakfasts": 1,
    "meals_lunches": 0,
    "meals_dinners": 0,
    "daysList": [
      {
        "id": "sunrise-stop-1",
        "tour_id": "tour-sunrise-walking-tour-of-istanbul-with-traditional-breakfast",
        "day_number": 1,
        "title": "Sultanahmet Square at Sunrise",
        "body": "Meet your guide in Sultanahmet Square while the old city is still quiet, as the first light reaches the domes and minarets."
      },
      {
        "id": "sunrise-stop-2",
        "tour_id": "tour-sunrise-walking-tour-of-istanbul-with-traditional-breakfast",
        "day_number": 2,
        "title": "The Hippodrome",
        "body": "Walk the line of the Byzantine Hippodrome, once the chariot-racing heart of Constantinople, past the Egyptian Obelisk and the Serpentine Column."
      },
      {
        "id": "sunrise-stop-3",
        "tour_id": "tour-sunrise-walking-tour-of-istanbul-with-traditional-breakfast",
        "day_number": 3,
        "title": "Blue Mosque and Hagia Sophia from Outside",
        "body": "See the Blue Mosque and Hagia Sophia in the soft morning light, before the crowds, and hear how each shaped the city. Both are seen from the outside."
      },
      {
        "id": "sunrise-stop-4",
        "tour_id": "tour-sunrise-walking-tour-of-istanbul-with-traditional-breakfast",
        "day_number": 4,
        "title": "Old City Back Streets",
        "body": "Continue through the atmospheric streets of the old city as shops open and local life starts, learning the history behind what you pass."
      },
      {
        "id": "sunrise-stop-5",
        "tour_id": "tour-sunrise-walking-tour-of-istanbul-with-traditional-breakfast",
        "day_number": 5,
        "title": "Ferry to the Asian Side",
        "body": "Take a local ferry across the Bosphorus to the Asian side, watching the city and the water come alive from the deck."
      },
      {
        "id": "sunrise-stop-6",
        "tour_id": "tour-sunrise-walking-tour-of-istanbul-with-traditional-breakfast",
        "day_number": 6,
        "title": "Traditional Turkish Breakfast",
        "body": "Finish with a traditional Turkish breakfast of fresh bread, cheeses, olives, eggs, tomatoes, cucumbers, jams, honey and Turkish tea."
      }
    ],
    "departuresList": [],
    "updated_at": "2026-11-23T00:00:00.000Z",
    "departure_days": "6 Days a Week"
  },
  {
    "id": "tour-immersive-classic-vietnam",
    "slug": "immersive-classic-vietnam",
    "title": "Immersive Classic Vietnam",
    "code": "ICV",
    "summary": "Experience the very best of Vietnam on an unforgettable journey from the historic capital of Hanoi to the spectacular limestone islands of Lan Ha Bay, the imperial city of Hue, the lantern-lit streets of Hoi An, and the vibrant energy of Ho Chi Minh City. This carefully designed itinerary combines authentic cultural en",
    "description": "Experience the very best of Vietnam on an unforgettable journey from the historic capital of Hanoi to the spectacular limestone islands of Lan Ha Bay, the imperial city of Hue, the lantern-lit streets of Hoi An, and the vibrant energy of Ho Chi Minh City. This carefully designed itinerary combines authentic cultural encounters, UNESCO World Heritage Sites, breathtaking landscapes, delicious cuisine, and immersive local experiences.",
    "hero_image": "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/07/beautiful-woman-with-vietnam-culture-traditional-d-2026-03-26-11-57-00-utc-scaled.jpg",
    "gallery": [
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/07/beautiful-woman-with-vietnam-culture-traditional-d-2026-03-26-11-57-00-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/07/hanoi-pagoda-and-lake-at-night-2026-01-08-01-43-38-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/07/ha-long-bay-south-china-sea-vietnam-2026-01-05-04-56-16-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/07/floating-markets-are-a-common-tradition-throughout-2026-03-25-00-57-45-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/07/beautiful-limestone-rocks-and-secluded-beaches-in-2026-03-24-22-45-36-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/07/back-view-of-a-woman-meditating-on-the-stone-by-th-2026-01-07-07-20-00-utc-scaled.jpeg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/07/hoi-an-vietnam-street-view-with-traditional-boat-2026-03-16-02-45-45-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/07/kaohsiung-lotus-pond-2026-03-24-11-16-29-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/07/old-temple-in-the-middle-of-vietnamese-nature-2026-03-18-20-44-59-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/07/panorama-of-yuantong-temple-refletion-with-waterfr-2026-03-10-02-09-57-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/07/sarmat-batagov-cuZbrYoimv8-unsplash-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/07/shashank-hudkar-KYBc1eq0dJo-unsplash-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/07/skyline-of-hanoi-at-dusk-turtle-tower-on-hoan-kie-2026-03-18-17-45-51-utc-scaled.jpg"
    ],
    "days": 10,
    "nights": 9,
    "price_cents": 235000,
    "deposit_cents": 47000,
    "currency": "USD",
    "min_pax": 1,
    "max_pax": 10,
    "difficulty": "Moderate",
    "themes": [
      "Halong Bay Cruise",
      "Ancient Hoi An",
      "Mekong Delta",
      "Culinary & Street Food"
    ],
    "region": "Asia & Indian Ocean",
    "continent": "Asia",
    "place": "Vietnam (Hanoi, Halong, Hoi An, Mekong)",
    "countries": [
      "Vietnam"
    ],
    "includes": [
      "8 Nights 4* Accommodations",
      "1 overnight premium cruise in Lan Ha Bay",
      "Daily breakfast (9)",
      "1 Welcome Dinner in Hanoi",
      "1 Lunch and 1 Dinner onboard the Lan Ha Bay cruise",
      "1 Brunch onboard before disembarkation",
      "Airport transfers on arrival and departure",
      "Domestic flights:",
      "Hanoi → Hue",
      "Da Nang → Ho Chi Minh City",
      "Comfortable private, air-conditioned transportation throughout the tour",
      "Professional English-speaking local tour leader and licensed local guides",
      "All sightseeing and excursions as per itinerary",
      "Entrance fees to all included attractions",
      "Visit to the Temple of Literature",
      "Traditional Vietnamese tea house experience",
      "Hoan Kiem Lake & Ngoc Son Temple",
      "Hanoi Train Street visit",
      "Guided Hanoi Old Quarter Street Food Tour",
      "Tailor consultation experience in Hanoi",
      "Lan Ha Bay overnight cruise",
      "Sea kayaking in Lan Ha Bay",
      "Visit to the Imperial Citadel of Hue",
      "Ba Na Hills Cable Car",
      "Golden Bridge",
      "Dragon Bridge visit in Da Nang",
      "Guided walking tour of Hoi An Ancient Town (UNESCO World Heritage Site)",
      "Tailor consultation experience in Hoi An",
      "Cu Chi Tunnels excursion",
      "Full-day Mekong Delta experience",
      "Bottled drinking water during sightseeing and transfers",
      "All applicable taxes and service charges"
    ],
    "excludes": [
      "International airfare",
      "Vietnam visa (if required)",
      "Travel insurance (highly recommended)",
      "Meals not mentioned in the itinerary",
      "Alcoholic beverages and personal expenses",
      "Optional excursions and activities",
      "Tips and gratuities for guides, drivers, and cruise staff",
      "Laundry, telephone, and minibar expenses",
      "Personal shopping and tailor-made clothing purchases",
      "Early check-in and late check-out (unless specified)"
    ],
    "adventure_level": 3,
    "culture_level": 5,
    "relaxation_level": 3,
    "is_featured": true,
    "is_published": true,
    "tour_type": "multi_day",
    "duration_hours": null,
    "meeting_point": "Hotel pickup or central meeting point",
    "activity_level": "Moderate",
    "travel_style": "Small Group Cultural Immersion",
    "best_time": "February – April",
    "meals_breakfasts": 9,
    "meals_lunches": 1,
    "meals_dinners": 2,
    "daysList": [
      {
        "id": "day-immersive-classic-vietnam-1",
        "tour_id": "tour-immersive-classic-vietnam",
        "day_number": 1,
        "title": "Welcome to Hanoi | Welcome Meeting & Traditional Vietnamese Dinner",
        "body": "Upon arrival in Vietnam's charming capital, you'll be transferred to your hotel where you can relax before meeting your fellow travelers.\n\nIn the evening, join your tour leader for a welcome meeting introducing the adventure ahead, followed by a traditional Vietnamese dinner at one of Hanoi's carefully selected local restaurants. Enjoy your first taste of Vietnam's rich culinary heritage while learning about local customs and culture.\n\nMeals: Welcome Dinner\n\nAccommodation :  The Ann Hanoi Hotel & Spa or Similar"
      },
      {
        "id": "day-immersive-classic-vietnam-2",
        "tour_id": "tour-immersive-classic-vietnam",
        "day_number": 2,
        "title": "Discover the Soul of Hanoi | History • Culture • Local Life • Street Food",
        "body": "Begin your day with a visit to the Temple of Literature, Vietnam's first national university and one of Hanoi's most beautiful historical landmarks.\n\nContinue to a traditional local tea house where you'll discover Vietnam's centuries-old tea culture while enjoying a relaxing tasting experience.\n\nStroll around the peaceful Hoan Kiem Lake before visiting the picturesque Ngoc Son Temple, located on a small island connected by the iconic red bridge.\n\nLater, explore the famous Train Street, where local life unfolds just inches from the railway tracks.\n\nIn the afternoon, enjoy free time for a tailor-made clothing experience, with skilled Vietnamese artisans creating custom garments to your measurements.\n\nAs evening falls, dive into Hanoi's legendary food scene on a guided Old Quarter Street Food Tour, sampling authentic Vietnamese specialties including pho, bun cha, fresh spring rolls, banh mi, egg coffee, and many local favorites.\n\nMeals: Breakfast\n\nAccommodation : The Ann Hanoi Hotel & Spa or Similar"
      },
      {
        "id": "day-immersive-classic-vietnam-3",
        "tour_id": "tour-immersive-classic-vietnam",
        "day_number": 3,
        "title": "Hanoi to Ha Long & Lan Ha Bay | Luxury Cruise • Sea Kayaking • Overnight on Board",
        "body": "After breakfast, travel through northern Vietnam's countryside to the spectacular coastline.\n\nBoard your premium cruise and begin sailing through the emerald waters of Lan Ha Bay, a quieter and equally beautiful extension of the famous Ha Long Bay.\n\nFollowing lunch onboard, paddle through hidden lagoons and dramatic limestone formations during an included sea kayaking adventure, allowing you to experience the bay from a unique perspective.\n\nEnjoy sunset on deck before an elegant dinner onboard. Spend the evening surrounded by one of Vietnam's most spectacular natural landscapes.\n\nOvernight: Cruise Ship\n\nMeals: Breakfast, Lunch, Dinner"
      },
      {
        "id": "day-immersive-classic-vietnam-4",
        "tour_id": "tour-immersive-classic-vietnam",
        "day_number": 4,
        "title": "Lan Ha Bay to Hanoi | Cruising the Limestone Islands",
        "body": "Wake up surrounded by breathtaking scenery and enjoy a peaceful morning cruise through the tranquil waters of Lan Ha Bay.\n\nTake advantage of the final hours onboard before returning to the harbor.\n\nTravel back to Hanoi where the remainder of the afternoon is yours to relax or explore independently.\n\nMeals: Breakfast, Brunch\n\nAccommodation : The Ann Hanoi Hotel & Spa or Similar"
      },
      {
        "id": "day-immersive-classic-vietnam-5",
        "tour_id": "tour-immersive-classic-vietnam",
        "day_number": 5,
        "title": "Hanoi to Hue | Flight Included • Imperial Heritage",
        "body": "After breakfast, transfer to the airport for your included domestic flight to Hue, Vietnam's former imperial capital.\n\nUpon arrival, explore the magnificent Imperial Citadel, a UNESCO World Heritage Site that served as the political and cultural heart of the Nguyen Dynasty.\n\nWalk through impressive gates, royal palaces, temples, and beautifully landscaped gardens while discovering Vietnam's fascinating imperial history.\n\nEnjoy the relaxed atmosphere of this historic riverside city during the evening.\n\nMeals: Breakfast\n\nAccommodation : Legacy Hoi An Resort or similar"
      },
      {
        "id": "day-immersive-classic-vietnam-6",
        "tour_id": "tour-immersive-classic-vietnam",
        "day_number": 6,
        "title": "Hue to Da Nang | Coastal Journey • Beach Resort • Ba Na Hills",
        "body": "Travel south along one of Vietnam's most scenic coastal routes toward Da Nang.\n\nVisit the famous Ba Na Hills, reaching the mountaintop by one of the world's longest and most spectacular cable car rides.\n\nWalk across the iconic Golden Bridge, dramatically supported by giant stone hands overlooking the surrounding mountains.\n\nLater, check into your beach resort where you can relax beside the ocean before visiting Da Nang's famous Dragon Bridge, particularly impressive after sunset when illuminated.\n\nMeals: Breakfast\n\nAccommodation : Legacy Hoi An Resort or similar"
      },
      {
        "id": "day-immersive-classic-vietnam-7",
        "tour_id": "tour-immersive-classic-vietnam",
        "day_number": 7,
        "title": "Explore Hoi An | UNESCO Heritage • Tailor Experience",
        "body": "Today visit the enchanting ancient town of Hoi An, one of Southeast Asia's best-preserved trading ports and a UNESCO World Heritage Site.\n\nExplore its charming pedestrian streets lined with beautifully preserved merchant houses, temples, colorful lanterns, local markets, and riverside cafés.\n\nVisit the town's historic landmarks while learning about its multicultural trading history.\n\nHoi An is internationally renowned for its exceptional tailoring. Enjoy time to visit one of the city's famous tailor shops where custom clothing can be created in just a day or two.\n\nSpend the evening soaking in the magical atmosphere as thousands of lanterns illuminate the ancient streets.\n\nMeals: Breakfast\n\nAccommodation : Legacy Hoi An Resort or similar"
      },
      {
        "id": "day-immersive-classic-vietnam-8",
        "tour_id": "tour-immersive-classic-vietnam",
        "day_number": 8,
        "title": "Hoi An to Ho Chi Minh City | Morning Flight • Cu Chi Tunnels",
        "body": "Transfer to the airport for your included morning flight to vibrant Ho Chi Minh City.\n\nThis afternoon, visit the remarkable Cu Chi Tunnels, an extensive underground network used during the Vietnam War.\n\nDiscover hidden entrances, command centers, living quarters, and learn about the extraordinary resilience and resourcefulness of those who lived and fought here.\n\nReturn to Ho Chi Minh City for an evening at leisure.\n\nMeals: Breakfast\n\nAccommodation : Rex Saigon Hotel or Similar"
      },
      {
        "id": "day-immersive-classic-vietnam-9",
        "tour_id": "tour-immersive-classic-vietnam",
        "day_number": 9,
        "title": "Mekong Delta Experience | Floating Villages • River Life • Local Culture",
        "body": "Today journey into the lush landscapes of the Mekong Delta, known as Vietnam's \"Rice Bowl.\"\n\nCruise along the intricate waterways while witnessing everyday life on the river.\n\nVisit traditional villages, tropical orchards, local workshops, and family-run businesses producing regional specialties.\n\nExperience authentic Delta hospitality while learning about the unique culture that has flourished along the Mekong River for generations.\n\nReturn to Ho Chi Minh City in the evening for your final night in Vietnam.\n\nMeals: Breakfast\n\nAccommodation : Rex Saigon hotel or similar"
      },
      {
        "id": "day-immersive-classic-vietnam-10",
        "tour_id": "tour-immersive-classic-vietnam",
        "day_number": 10,
        "title": "Departure | Farewell Vietnam",
        "body": "After breakfast, your unforgettable Vietnamese adventure comes to an end.\n\nAt the appropriate time, transfer to the airport for your onward flight.\n\nThank you for choosing Atlas Global Tours. We hope to welcome you again on another immersive journey around the world.\n\nMeals: Breakfast"
      }
    ],
    "departureRuns": [
      {
        "run": {
          "first": "2026-11-29",
          "count": 110,
          "everyDays": 7,
          "lengthDays": 9,
          "idPrefix": "dep-icv-"
        },
        "tour_id": "tour-immersive-classic-vietnam",
        "price_cents": 235000,
        "deposit_cents": 47000,
        "capacity": 10,
        "seats_booked": 0,
        "status": "guaranteed",
        "created_at": "2026-11-23T00:00:00.000Z"
      }
    ],
    "single_supplement_cents": 65000,
    "single_supplement_percent": 28,
    "updated_at": "2026-11-23T00:00:00.000Z",
    "departure_days": "Every Sunday"
  },
  {
    "id": "tour-b0deaacc",
    "slug": "immersive-japan",
    "title": "Immersive Japan: Culture, Cuisine & Timeless Traditions",
    "code": "IJP",
    "summary": "A 10-day small group tour of Japan for up to 10 travelers, by bullet train from Tokyo to Osaka. Train with a katana, make your own sushi, watch a sumo show, look for Mount Fuji from Hakone, share a tea ceremony in Kyoto, and visit Hiroshima and Miyajima.",
    "description": "See Japan's classic route in 10 days, on a guided tour for no more than 10 people. You travel from Tokyo to Hakone, Kyoto, Hiroshima, Miyajima and Osaka with English-speaking local guides, and take the Shinkansen bullet train for the long distances. Hotels, daily breakfast and entrance fees are arranged for you.\n\nFive experiences set this Japan tour apart. In Tokyo you learn to handle a katana with a samurai instructor, walk the Tsukiji Outer Market, press your own nigiri sushi with a chef, and sit close to the ring at a sumo show in Shibuya. In Hakone you look for Mount Fuji from the mountain slopes and Lake Ashi, then sleep in a ryokan with hot spring baths. In Kyoto a host prepares matcha for you in a tea ceremony.\n\nThe famous places are here too: Senso-ji, Meiji Jingu and Shibuya Crossing in Tokyo; Fushimi Inari, Kiyomizu-dera, the Arashiyama bamboo grove and the Golden Pavilion in Kyoto; the Peace Memorial Park in Hiroshima; and the great torii gate of Miyajima.\n\nMany first trips follow the Golden Route: Tokyo, the Mount Fuji area, Kyoto and Osaka. This itinerary keeps that route and adds a night in Hiroshima, so you can see the Peace Memorial Museum without hurry and reach Miyajima in the morning. You cross the country in one direction and fly home from Osaka, with no long ride back to Tokyo.\n\nThe parts of a Japan trip that take the most planning are done for you: train tickets for the right days, a ryokan with dinner, and places at the samurai, sushi, sumo and tea sessions. Your guides explain what you are looking at, from how to pray at a shrine to what the donors' names on the Fushimi Inari gates mean.\n\nThis tour suits first-time visitors who want the highlights with time to take part, and couples, friends and solo travelers who like good company in a small group. Expect full days, plenty of walking and some free evenings.",
    "hero_image": "/images/envato/japan-lake-ashi-fuji.webp",
    "gallery": [
      "/images/envato/japan-lake-ashi-fuji.webp",
      "/images/envato/japan-samurai.webp",
      "/images/envato/japan-sushi-making.webp",
      "/images/envato/japan-tea-ceremony.webp",
      "/images/envato/japan-sumo.webp",
      "/images/envato/japan-fushimi-inari.webp",
      "/images/envato/japan-sensoji.webp",
      "/images/envato/japan-shibuya-crossing.webp",
      "/images/envato/japan-kyoto-lane.webp",
      "/images/envato/japan-bamboo-grove.webp",
      "/images/envato/japan-hiroshima-dome.webp",
      "/images/envato/japan-dotonbori.webp",
      "/images/envato/japan-fish-market.webp",
      "/images/envato/japan-akihabara.webp"
    ],
    "days": 10,
    "nights": 9,
    "price_cents": 495000,
    "deposit_cents": 49500,
    "currency": "USD",
    "min_pax": 1,
    "max_pax": 10,
    "difficulty": "Moderate",
    "themes": [
      "Samurai & Sumo",
      "Sushi & Food Markets",
      "Tea Ceremony",
      "Mount Fuji & Onsen"
    ],
    "region": "Asia & Indian Ocean",
    "continent": "Asia",
    "place": "Japan",
    "countries": [
      "Japan"
    ],
    "includes": [
      "9 nights in hotels as listed or similar, including 1 night in a Hakone ryokan (traditional inn) with hot spring baths",
      "Daily breakfast (9)",
      "Welcome dinner in Tokyo",
      "Traditional multi-course dinner at the ryokan",
      "Traditional dinner in Kyoto",
      "Airport transfer on arrival in Tokyo",
      "Shinkansen bullet train tickets: Odawara to Kyoto, Kyoto to Hiroshima, Hiroshima to Osaka",
      "Authentic samurai experience with an instructor in Tokyo",
      "Market visit and sushi making experience in Tokyo, with lunch",
      "Shibuya sumo show with a drink and a photo",
      "Tea ceremony in Kyoto",
      "Hakone Ropeway (or replacement bus during maintenance) and Lake Ashi",
      "Ferry to Miyajima Island",
      "English-speaking local guides",
      "Entrance fees for the visits in the itinerary"
    ],
    "excludes": [
      "International flights",
      "Airport transfer in Osaka on departure",
      "Visa fees, if you need one",
      "Travel insurance (required)",
      "Meals not listed in the itinerary",
      "Optional visits and activities",
      "Personal expenses"
    ],
    "adventure_level": 2,
    "culture_level": 5,
    "relaxation_level": 3,
    "is_featured": true,
    "is_published": true,
    "tour_type": "multi_day",
    "duration_hours": null,
    "meeting_point": "Hamacho Hotel Tokyo or similar",
    "activity_level": "Moderate",
    "travel_style": "Small Group Cultural Immersion",
    "best_time": "March – May, October – November",
    "meals_breakfasts": 9,
    "meals_lunches": 1,
    "meals_dinners": 3,
    "daysList": [
      {
        "id": "day-immersive-japan-1",
        "tour_id": "tour-b0deaacc",
        "day_number": 1,
        "title": "Arrive in Tokyo: Transfer & Welcome Dinner",
        "body": "Welcome to Japan. A driver meets you at the airport in Tokyo and takes you to your hotel in the Nihonbashi area, one of the city's old merchant quarters. You can land at any time of day.\n\nIf you arrive early, rest or take a short walk around Ningyocho, a quiet neighborhood of craft shops and family-run sweet makers.\n\nIn the evening, meet your guide and fellow travelers over a welcome dinner, your first taste of Japanese cooking.\n\nMeals: Welcome dinner\n\nOvernight: Hamacho Hotel Tokyo or similar"
      },
      {
        "id": "day-immersive-japan-2",
        "tour_id": "tour-b0deaacc",
        "day_number": 2,
        "title": "Tokyo: Tsukiji Market, Sushi Making & Samurai Experience",
        "body": "Market visit and sushi making: Walk the lanes of Tsukiji Outer Market with your guide, past stalls of seafood, knives, tea and dried goods, and learn how to choose good fish. Then put on an apron. A sushi chef shows you how to season the rice, slice the fish and press nigiri by hand, and you eat what you make for lunch.\n\nAsakusa and Senso-ji: In the afternoon, visit Senso-ji, Tokyo's oldest temple. By legend it began in 628, when two brothers pulled a statue of Kannon from the river in their fishing net. The Nakamise shopping street leads to its main gate, lined with crafts and snacks.\n\nSamurai experience: Dress in hakama, the wide trousers of the samurai. Learn how a katana is held, drawn and respected, then practice the basic movements with an instructor. No experience is needed.\n\nYour evening is free. Ueno and the bright signs of Akihabara are a short train ride away.\n\nMeals: Breakfast, sushi lunch\n\nOvernight: Hamacho Hotel Tokyo or similar"
      },
      {
        "id": "day-immersive-japan-3",
        "tour_id": "tour-b0deaacc",
        "day_number": 3,
        "title": "Tokyo: Meiji Shrine, Shibuya Crossing & Sumo Show",
        "body": "Meiji Jingu: Start under tall trees at this Shinto shrine, opened in 1920 and dedicated to Emperor Meiji and Empress Shoken. Its forest was planted by hand in the middle of the city. Your guide shows you how to make an offering.\n\nHarajuku and Shibuya: Walk on through Harajuku, known for street fashion and crêpe stands, to Shibuya Crossing, one of the busiest pedestrian crossings in the world.\n\nShibuya sumo show: Take your seat close to the ring. Wrestlers show the rituals and training moves of sumo, then face each other in short bouts. A drink and a photo with the wrestlers are included. This is a live show for visitors; official tournaments are held in Tokyo only in January, May and September.\n\nEnd the day in Shinjuku, among its lit-up towers and small izakaya, the casual pubs where Tokyo goes for dinner.\n\nMeals: Breakfast\n\nOvernight: Hamacho Hotel Tokyo or similar"
      },
      {
        "id": "day-immersive-japan-4",
        "tour_id": "tour-b0deaacc",
        "day_number": 4,
        "title": "Hakone: Mount Fuji Views, Lake Ashi & Ryokan Night",
        "body": "Leave the city for Hakone, a mountain region of forest, volcanic valleys and hot springs southwest of Tokyo.\n\nOwakudani: Ride the Hakone Ropeway over a valley where steam rises from the rock. On a clear day, Mount Fuji stands on the horizon. From January 12 to February 26, 2027, part of the ropeway is closed for its yearly inspection, and replacement buses cover that section.\n\nLake Ashi and Hakone Shrine: Visit the shrine in the cedar forest and its red torii gate standing in the water. In good weather, Mount Fuji appears beyond the lake. Cloud often hides the mountain, most of all in summer, so your guide follows the forecast and times the stops for the best chance.\n\nRyokan and onsen: Spend the night in a traditional Japanese inn. Change into a yukata, relax in the hot spring baths and sit down to a multi-course dinner.\n\nMeals: Breakfast, ryokan dinner\n\nOvernight: Hakone Kowakien Mikawaya Ryokan or similar"
      },
      {
        "id": "day-immersive-japan-5",
        "tour_id": "tour-b0deaacc",
        "day_number": 5,
        "title": "Kyoto by Bullet Train: Higashiyama & Gion",
        "body": "Shinkansen to Kyoto: From Odawara Station, the bullet train takes around two hours to Kyoto, Japan's capital for more than a thousand years.\n\nHigashiyama: After check-in, walk through the old eastern district, where wooden houses, small shops and teahouses line the lanes.\n\nGion: Reach Kyoto's best-known geisha district as the lanterns come on. Your guide explains how geiko and maiko, as geisha and their apprentices are called here, still train and work. Dinner tonight is traditional Kyoto cooking.\n\nMeals: Breakfast, Kyoto dinner\n\nOvernight: Kyoto Hot Spring Hatoya Zuihokaku Hotel or similar"
      },
      {
        "id": "day-immersive-japan-6",
        "tour_id": "tour-b0deaacc",
        "day_number": 6,
        "title": "Kyoto: Fushimi Inari, Kiyomizu-dera & Tea Ceremony",
        "body": "Fushimi Inari Taisha: Start early, before the crowds, and walk beneath thousands of red torii gates that climb the wooded hillside. Each gate was given by a person or a company, and the donor's name is written on the back.\n\nKiyomizu-dera: This UNESCO World Heritage temple is known for its great wooden terrace, high above the trees with a view over Kyoto. Walk down through the stone lanes of Sannenzaka and Ninenzaka, good places to find pottery and sweets.\n\nTea ceremony: In the afternoon, join a Japanese tea ceremony. Watch the host prepare matcha step by step, learn what each gesture means, and taste the tea with a seasonal sweet.\n\nMeals: Breakfast\n\nOvernight: Kyoto Hot Spring Hatoya Zuihokaku Hotel or similar"
      },
      {
        "id": "day-immersive-japan-7",
        "tour_id": "tour-b0deaacc",
        "day_number": 7,
        "title": "Kyoto: Arashiyama Bamboo Grove & Golden Pavilion",
        "body": "Arashiyama bamboo grove: Go early to the western edge of Kyoto and walk the path between tall green stems while it is still quiet.\n\nTenryu-ji: Visit this Zen temple, founded in 1339. Its pond garden, designed by the monk Muso Soseki, uses the hills behind it as part of the view. Continue to Togetsukyo Bridge for the river and the mountains.\n\nKinkaku-ji: See the Golden Pavilion, its top two floors covered in gold leaf, reflected in the pond.\n\nYour last evening in Kyoto is free.\n\nMeals: Breakfast\n\nOvernight: Kyoto Hot Spring Hatoya Zuihokaku Hotel or similar"
      },
      {
        "id": "day-immersive-japan-8",
        "tour_id": "tour-b0deaacc",
        "day_number": 8,
        "title": "Hiroshima: Peace Memorial Park & Museum",
        "body": "Take the Shinkansen from Kyoto to Hiroshima, a ride of under two hours.\n\nPeace Memorial Park: Walk through the park dedicated to the victims of the atomic bomb of August 6, 1945. The Atomic Bomb Dome, a UNESCO World Heritage site, is preserved as it stood after the blast.\n\nPeace Memorial Museum: The museum tells the story through the belongings and words of the people who were there. It is a moving visit, and you have time to go at your own pace.\n\nIn the evening, explore the city center and try Hiroshima-style okonomiyaki, a savory pancake cooked in layers with cabbage, noodles and egg.\n\nMeals: Breakfast\n\nOvernight: Via Inn Prime Hiroshima Shinkansenguchi or similar"
      },
      {
        "id": "day-immersive-japan-9",
        "tour_id": "tour-b0deaacc",
        "day_number": 9,
        "title": "Miyajima Island & an Evening in Osaka's Dotonbori",
        "body": "Miyajima: Make an early start and take the short ferry from Miyajimaguchi to the island.\n\nItsukushima Shrine: This UNESCO World Heritage shrine stands on posts over the sea, facing its great torii gate. At high tide the gate seems to float; at low tide you can walk out to it. In the old streets nearby, taste momiji manju, small cakes shaped like maple leaves.\n\nShinkansen to Osaka: Return to Hiroshima in the afternoon and ride the bullet train to Osaka, about an hour and a half away.\n\nDotonbori: After check-in, walk to Osaka's canal-side food district for neon signs and street food such as takoyaki, hot octopus dumplings. Today is a full day, and the evening is at your own pace.\n\nMeals: Breakfast\n\nOvernight: Hotel Vista Osaka Namba or similar"
      },
      {
        "id": "day-immersive-japan-10",
        "tour_id": "tour-b0deaacc",
        "day_number": 10,
        "title": "Osaka Castle, Kuromon Market & Departure",
        "body": "How much you see today depends on your flight. With an evening flight there is time for both visits. With a morning flight, go straight to the airport after breakfast.\n\nOsaka Castle: Walk among the moats, gardens and huge stone walls of the castle first built by the warlord Toyotomi Hideyoshi in the 1580s.\n\nKuromon Ichiba Market: Close to your hotel, this covered market is a good last stop for seafood, snacks and gifts.\n\nYour tour ends in Osaka. Kansai International Airport is about an hour away; plan to be there three hours before an international flight. The transfer to the airport is not included, and your guide can help you choose a train or taxi.\n\nMeals: Breakfast"
      }
    ],
    "departureRuns": [
      {
        "run": {
          "first": "2027-01-03",
          "count": 105,
          "everyDays": 7,
          "lengthDays": 9,
          "idPrefix": "dep-ijp-"
        },
        "tour_id": "tour-b0deaacc",
        "price_cents": 495000,
        "deposit_cents": 49500,
        "capacity": 10,
        "seats_booked": 0,
        "status": "guaranteed",
        "created_at": "2026-12-26T00:00:00.000Z"
      }
    ],
    "departure_days": "Every Sunday",
    "single_supplement_percent": 15,
    "updated_at": "2026-12-26T00:00:00.000Z"
  },
  {
    "id": "tour-immersive-kenya-safari",
    "slug": "immersive-kenya-safari",
    "title": "Immersive Kenya Safari",
    "code": "IKS",
    "summary": "Immerse yourself in the breathtaking landscapes and extraordinary wildlife of Kenya on this carefully designed 8-day private safari. Combining iconic national parks with exceptional wildlife encounters and scenic beauty, this journey offers the perfect balance of adventure, comfort, and authentic East African experienc",
    "description": "Immerse yourself in the breathtaking landscapes and extraordinary wildlife of Kenya on this carefully designed 8-day private safari. Combining iconic national parks with exceptional wildlife encounters and scenic beauty, this journey offers the perfect balance of adventure, comfort, and authentic East African experiences.\n\nYour safari begins in Nairobi, before travelling to Amboseli National Park, one of Kenya's most spectacular wildlife destinations. Renowned for its impressive elephant herds and magnificent views of Mount Kilimanjaro, Amboseli provides one of Africa's most iconic safari settings. Over two unforgettable days, enjoy expertly guided game drives in a private 4x4 Land Cruiser, searching for elephants, lions, cheetahs, buffaloes, giraffes, zebras, and an abundance of other wildlife against the backdrop of Africa's highest peak.\n\nFrom Amboseli, continue to the tranquil shores of Lake Naivasha, a freshwater lake nestled within the Great Rift Valley. Here, enjoy a relaxing boat cruise among resident hippos and abundant birdlife, followed by a guided nature walk on Crescent Island, where giraffes, zebras, wildebeests, antelopes, and other free-roaming wildlife can be observed on foot. This peaceful interlude offers a refreshing contrast to the traditional safari experience.\n\nYour journey then takes you to Lake Nakuru National Park, celebrated for its diverse ecosystems and remarkable concentration of wildlife. The park is one of Kenya's premier destinations for spotting both black and white rhinos, while also offering excellent opportunities to see Rothschild's giraffes, lions, leopards, buffaloes, zebras, flamingos, and hundreds of bird species amidst beautiful lake scenery.\n\nThe adventure culminates in the legendary Masai Mara National Reserve, Kenya's most celebrated safari destination and one of Africa's finest wildlife reserves. Famed for its exceptional concentration of big cats and the legendary Big Five, the Masai Mara delivers unforgettable game-viewing opportunities across its vast savannahs. Depending on the season, guests may also witness the spectacular Great Migration, one of the world's greatest natural phenomena.\n\nThroughout the journey, travel in the comfort of a private safari vehicle accompanied by an experienced professional guide, allowing complete flexibility to tailor game drive schedules according to your interests and wildlife sightings.\n\nThis 8-day private Kenya safari is ideal for couples, families, photographers, first-time visitors, small groups, and discerning travellers seeking a comprehensive safari experience. Blending world-renowned wildlife reserves, dramatic landscapes, serene lakes, and authentic nature experiences, this itinerary showcases the very best of Kenya in comfort and style.",
    "hero_image": "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/06/a-beautiful-tanzania-wildlife-picture-of-world-2026-03-19-02-06-52-utc-scaled.jpg",
    "gallery": [
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/06/a-beautiful-tanzania-wildlife-picture-of-world-2026-03-19-02-06-52-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/06/cheetah-sitting-atop-a-fallen-tree-branch-2026-03-19-01-51-51-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/06/elephant-in-savannah-with-buffalo-herd-and-trees-2026-03-18-06-42-11-utc-scaled.jpeg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/06/elephants-at-sunrise-in-thailand-2026-01-08-08-24-18-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/06/elephants-in-park-2026-03-19-10-44-57-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/06/giraffes-in-wilderness-habitat-green-foliage-2026-03-26-10-25-55-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/06/herd-of-zebra-standing-on-dry-grass-field-2026-03-26-23-49-42-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/06/herd-of-zebras-and-ostrich-in-the-wild-in-park-on-2026-03-25-00-06-46-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/06/lion-and-lioness-greeting-each-other-in-masai-mara-2026-03-27-01-34-09-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/06/rothschild-giraffe-in-lake-nakuru-kenya-2026-03-09-04-52-25-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/06/two-elephants-fighting-at-the-savannah-in-kenya-2026-03-13-01-53-40-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/06/wildebeests-in-the-ngorongoro-crater-tanzania-2026-03-26-00-07-01-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/06/zebras-and-wildebeests-in-the-ngorongoro-crater-t-2026-03-26-00-16-14-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/06/zebras-and-wildebeests-in-the-serengeti-national-p-2026-03-26-01-00-39-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/06/zebras-grazing-under-the-shade-of-a-tree-2026-03-09-07-58-36-utc-scaled.jpg"
    ],
    "days": 8,
    "nights": 7,
    "price_cents": 485000,
    "deposit_cents": 97000,
    "currency": "USD",
    "min_pax": 1,
    "max_pax": 10,
    "difficulty": "Moderate",
    "themes": [
      "Big Five Safari",
      "Masai Mara",
      "Great Migration",
      "African Wildlife"
    ],
    "region": "East Africa",
    "continent": "Africa",
    "place": "Kenya (Masai Mara & Great Rift)",
    "countries": [
      "Kenya"
    ],
    "includes": [
      "All transfers by safari pop-up roof Land Cruiser",
      "All listed activities",
      "Meals: 7 breakfasts, 8 lunches and 7 dinners",
      "Accommodations as per itinerary",
      "All national park entry fees",
      "Professional English-speaking safari guide",
      "Non-alcoholic beverages in safari vehicle",
      "Government taxes and VAT",
      "Drinking water throughout the safari",
      "Airport pickup and drop-off",
      "Wi-Fi in safari vehicle",
      "Charging ports in vehicle",
      "Fire extinguisher",
      "RF radio communication system",
      "First aid kit",
      "Safari gift pack for every guest",
      "Cooler box",
      "24/7 emergency contact support",
      "Binoculars available on request",
      "Amref Flying Doctors emergency evacuation insurance",
      "Complimentary mineral water",
      "Boat safari as per itinerary"
    ],
    "excludes": [
      "International flights",
      "Laundry",
      "Visa and travel documentation fees",
      "Tips and gratuities (suggested USD 10+ per person per day)",
      "Activities or meals not specified in the itinerary",
      "Optional hot air balloon safari",
      "Extra activities not listed",
      "Travel insurance"
    ],
    "adventure_level": 3,
    "culture_level": 5,
    "relaxation_level": 3,
    "is_featured": true,
    "is_published": true,
    "tour_type": "multi_day",
    "duration_hours": null,
    "meeting_point": "Hotel pickup or central meeting point",
    "activity_level": "Moderate",
    "travel_style": "Small Group Cultural Immersion",
    "best_time": "July – October & January – February",
    "meals_breakfasts": 7,
    "meals_lunches": 8,
    "meals_dinners": 7,
    "daysList": [
      {
        "id": "day-immersive-kenya-safari-1",
        "tour_id": "immersive-kenya-safari",
        "day_number": 1,
        "title": "Nairobi Wildlife Experience | Nairobi & Sheldrick Wild Life | Giraffe Centre",
        "body": "Welcome to Kenya! Upon arrival at Jomo Kenyatta International Airport, you will be warmly welcomed by your private safari guide before setting off on your first wildlife adventure.\n\n\n\nBegin with a game drive through Nairobi National Park, the world's only national park bordering a capital city. Despite its urban setting, the park is home to lions, rhinos, buffaloes, giraffes, zebras, antelopes, and a remarkable variety of birdlife.\n\n\n\nContinue to the renowned Sheldrick Wildlife Trust, where you'll learn about the inspiring rescue and rehabilitation of orphaned elephants. Afterwards, visit the Giraffe Centre for a close encounter with the endangered Rothschild's giraffe and discover the conservation efforts dedicated to protecting this remarkable species.\n\n\n\nLater, transfer to your carefully selected hotel in Nairobi and enjoy a relaxing evening before your unforgettable safari journey begins.\n\n\n\nWildlife You may see ( 12 ) : African Lion | African Leopard | Black Rhinoceros | Cheetah | Hyena | Masai Giraffe | Reticulated Giraffe | Cape Buffalo | Eland | Common Ostrich | Ostrich | Vulture \n\n\n\nMeals: Lunch | DinnerOvernight: Double Tree By Hilton or Similar ( 4 * )"
      },
      {
        "id": "day-immersive-kenya-safari-2",
        "tour_id": "immersive-kenya-safari",
        "day_number": 2,
        "title": "Amboseli National Park – Evening Game Drive",
        "body": "After breakfast, depart Nairobi for the scenic drive to Amboseli National Park, enjoying views of Kenya's countryside and rural landscapes along the way. Arrive at your safari lodge in time for lunch and a chance to relax before your first wildlife adventure.\n\n\n\nIn the late afternoon, embark on an exciting game drive through Amboseli, renowned for its magnificent elephant herds, sweeping plains, wetlands, and breathtaking views of Mount Kilimanjaro. Keep watch for elephants, giraffes, zebras, buffaloes, wildebeests, and, with a little luck, predators such as lions and cheetahs.\n\n\n\nReturn to your lodge for dinner and a relaxing overnight stay in the heart of the African wilderness.\n\n\n\nWildlife You May See ( 7 ) : African Elephant | African Leopard | African Lion | Black Rhinoceros | Cape Buffalo | Hyena | Cheetah\n\n\n\nMeals: Breakfast, Lunch & DinnerAccommodation : Amboseli Sopa Lodge or similar"
      },
      {
        "id": "day-immersive-kenya-safari-3",
        "tour_id": "immersive-kenya-safari",
        "day_number": 3,
        "title": "Full Day Safari in Amboseli National Park",
        "body": "After breakfast, enjoy a full-day safari in Amboseli National Park, exploring its open plains, wetlands, and acacia woodlands with your expert guide. Renowned for its large elephant herds, the park is also home to lions, cheetahs, buffaloes, giraffes, zebras, wildebeests, hyenas, and abundant birdlife.\n\n\n\nOn clear days, the snow-capped peak of Mount Kilimanjaro provides a spectacular backdrop for unforgettable wildlife viewing and photography. Enjoy a picnic lunch in the park before continuing your afternoon game drive.\n\n\n\nReturn to your lodge in the evening for dinner and a relaxing overnight stay.\n\n\n\nWildlife You May See ( 6 ) : African Elephant | African Leopard | African Lion | Black Rhinoceros | Cheetah | Hyena\n\n\n\nMeals: Breakfast, Lunch & DinnerAccommodation : Amboseli Sopa Lodge or Similar"
      },
      {
        "id": "day-immersive-kenya-safari-4",
        "tour_id": "immersive-kenya-safari",
        "day_number": 4,
        "title": "Amboseli to Lake Naivasha",
        "body": "After breakfast, depart Amboseli for a scenic 6-hour drive to Lake Naivasha, passing through the spectacular landscapes of the Great Rift Valley. Upon arrival, enjoy lunch and check in to your lodge.\n\n\n\nIn the afternoon, embark on a relaxing boat safari across Lake Naivasha, where you may spot hippos, fish eagles, pelicans, and a variety of birdlife. Continue to Crescent Island for a guided walking safari among free-roaming giraffes, zebras, wildebeests, and antelopes in a peaceful natural setting.\n\n\n\nReturn to your lodge for dinner and a relaxing overnight stay.\n\n\n\nWildlife You May See ( 6 ) : Blue Wildebeest | Hippopotamus | Plains Zebra | Reticulated Giraffe | WaterBuck | Cape Buffalo\n\n\n\nMeals: Breakfast, Lunch & DinnerAccommodation : Avian Court Hotel or similar"
      },
      {
        "id": "day-immersive-kenya-safari-5",
        "tour_id": "immersive-kenya-safari",
        "day_number": 5,
        "title": "Lake Naivasha to Lake Nakuru National Park",
        "body": "After breakfast, visit Hell's Gate National Park, renowned for its dramatic cliffs, volcanic landscapes, and geothermal scenery. Depending on your preference, enjoy sightseeing, a guided walk, or an optional cycling experience through the park.\n\n\n\nContinue to Lake Nakuru National Park, arriving in time for lunch and check-in at your lodge. In the late afternoon, embark on an exciting game drive in one of Kenya's finest wildlife reserves, home to black and white rhinos, Rothschild's giraffes, buffaloes, zebras, lions, and a rich variety of birdlife, including seasonal flamingos.\n\n\n\nReturn to your lodge for dinner and a relaxing overnight stay.\n\n\n\nWildlife You May See ( 9) : African Lion | African Leopard | Black Rhinoceros | Cape Buffalo | Hyena | Reticulated Giraffe | Plains Zebra | WaterBuck | Eland\n\n\n\nMeals: Breakfast, Lunch & DinnerAccommodation : Ziwa Bush Lodge or Similar"
      },
      {
        "id": "day-immersive-kenya-safari-6",
        "tour_id": "immersive-kenya-safari",
        "day_number": 6,
        "title": "Lake Nakuru to Maasai Mara National Reserve",
        "body": "After breakfast, depart Lake Nakuru National Park for the legendary Maasai Mara National Reserve, travelling through the scenic Great Rift Valley and Kenya's picturesque countryside. Arrive at your safari lodge in time for lunch and a chance to relax.\n\n\n\nIn the late afternoon, visit a traditional Maasai village, where you'll gain insight into the customs, traditions, and daily life of one of Africa's most iconic communities. Enjoy cultural performances and learn about the Maasai's rich heritage before returning to your lodge.\n\n\n\nSpend the evening at leisure, followed by dinner and an overnight stay in the heart of the Masai Mara.\n\n\n\nWildlife You may See ( 7 ) : African Elephant | African Leopard | African Lion | Cape Buffalo | Cheetah | Hyena | Plains Zebra\n\n\n\nMeals: Breakfast, Lunch & DinnerAccommodation :  Maasai Kimana Camp or Similar"
      },
      {
        "id": "day-immersive-kenya-safari-7",
        "tour_id": "immersive-kenya-safari",
        "day_number": 7,
        "title": "Full Day Safari in Masai Mara National Reserve",
        "body": "After an early breakfast, set out with picnic lunches for a full-day safari in the world-renowned Masai Mara National Reserve. Explore its vast savannahs and wildlife-rich landscapes alongside your expert guide, maximizing your chances of spotting the Big Five as well as cheetahs, giraffes, zebras, wildebeests, hyenas, and an abundance of birdlife.\n\n\n\nDepending on the season, you may also witness the spectacular Great Migration, one of the world's greatest natural events. Enjoy a picnic lunch at a scenic location within the reserve before continuing your afternoon game drive in search of more unforgettable wildlife encounters.\n\n\n\nReturn to your lodge in the evening for dinner and a relaxing overnight stay.\n\n\n\nWildlife You May See ( 8 ) : African Leopard | African Elephant | African Lion | Black Rhinoceros | Cape Buffalo | Cheetah | Hyena | Plains Zebra\n\n\n\nMeals: Breakfast, Lunch & DinnerAccommodation :  Mara Kimana Camp or Similar"
      },
      {
        "id": "day-immersive-kenya-safari-8",
        "tour_id": "immersive-kenya-safari",
        "day_number": 8,
        "title": "Maasai Mara to Nairobi",
        "body": "After breakfast, bid farewell to the Masai Mara and begin the 5–6-hour scenic drive back to Nairobi, reflecting on the unforgettable wildlife encounters, breathtaking landscapes, and cultural experiences of your Kenyan adventure. Lunch will be enjoyed en route, depending on your travel schedule.\n\n\n\nUpon arrival in Nairobi, you will be transferred to Jomo Kenyatta International Airport, your hotel, or your preferred location, marking the conclusion of your Immersive Kenya Safari with Atlas Global Tours.\n\n\n\nMeals: Breakfast & Lunch"
      }
    ],
    "departureRuns": [
      {
        "run": {
          "first": "2026-11-29",
          "count": 110,
          "everyDays": 7,
          "lengthDays": 7,
          "idPrefix": "dep-iks-"
        },
        "tour_id": "tour-immersive-kenya-safari",
        "price_cents": 485000,
        "deposit_cents": 97000,
        "capacity": 10,
        "seats_booked": 0,
        "status": "guaranteed",
        "created_at": "2026-11-23T00:00:00.000Z"
      }
    ],
    "single_supplement_cents": 115000,
    "single_supplement_percent": 24,
    "updated_at": "2026-11-23T00:00:00.000Z",
    "departure_days": "Every Sunday"
  },
  {
    "id": "tour-immersive-sri-lanka-tour",
    "slug": "immersive-sri-lanka-tour",
    "title": "Immersive Sri Lanka: Culture, Nature & Wildlife",
    "code": "ISLK",
    "summary": "Discover the highlights of Sri Lanka on this immersive 10-day journey through the island’s rich cultural heritage, lush landscapes, and stunning coastline. Explore the ancient cities of the Cultural Triangle, visit sacred temples and UNESCO-listed sites, enjoy a scenic train journey through the tea-covered hills of the",
    "description": "Discover the highlights of Sri Lanka on this immersive 10-day journey through the island’s rich cultural heritage, lush landscapes, and stunning coastline. Explore the ancient cities of the Cultural Triangle, visit sacred temples and UNESCO-listed sites, enjoy a scenic train journey through the tea-covered hills of the central highlands, and encounter wildlife in a national park safari. Relax on golden beaches, experience vibrant local culture, and savor Sri Lanka’s renowned cuisine. This well-balanced itinerary offers the perfect introduction to one of Asia’s most captivating destinations.",
    "hero_image": "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/06/elephants-bathing-in-the-river-pinnawala-elephant-2026-03-17-00-02-19-utc-scaled.jpg",
    "gallery": [
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/06/elephants-bathing-in-the-river-pinnawala-elephant-2026-03-17-00-02-19-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/06/siarhei-palishchuk-kSUDzuVslS0-unsplash-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/06/hendrik-cornelissen-jpTT_SAU034-unsplash-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/06/fishing-boat-on-the-beach-at-sunset-sri-lanka-2026-03-17-08-40-15-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/06/elephants-bathing-in-the-river-pinnawala-elephant-2026-03-17-00-02-19-utc-1-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/06/elephants-bathing-in-the-river-2026-03-09-22-25-59-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/06/daniel-klein-Qx8_d5dGhrs-unsplash-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/06/ancient-dagoba-with-detailed-sky-in-sri-lanka-2026-03-10-01-02-28-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/06/alex-azabache-hZhhVLLKJQ4-unsplash-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/06/woman-enjoying-freedom-in-scenic-rural-landscape-2026-03-20-01-02-31-utc-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2026/06/girl-meets-sunrise-in-the-mountains-girl-travelin-2026-03-16-22-44-46-utc-scaled.jpg"
    ],
    "days": 10,
    "nights": 9,
    "price_cents": 200000,
    "deposit_cents": 40000,
    "currency": "USD",
    "min_pax": 1,
    "max_pax": 10,
    "difficulty": "Moderate",
    "themes": [
      "Cultural Triangle",
      "Sigiriya Fortress",
      "Tea Plantations",
      "Leopard Safari"
    ],
    "region": "Asia & Indian Ocean",
    "continent": "Asia",
    "place": "Sri Lanka (Sigiriya, Kandy, Yala)",
    "countries": [
      "Sri Lanka"
    ],
    "includes": [
      "• Airport pick-up & drop-off",
      "• English-speaking chauffeur guide for the entire tour (other language-speaking chauffeur guides",
      "can be arranged on request)",
      "• Complimentary water bottles",
      "• Complimentary dinner on the first day of arrival",
      "• 24/7 emergency local contact & assistance",
      "• All days breakfast",
      "• Dambulla cave temple entrance fees",
      "• Sigiriya village tour",
      "• Traditional bullock cart ride",
      "• Catamaran boat ride",
      "• village home hospitality experience",
      "• Authentic Sri Lankan cooking session with ancient methods",
      "• Traditional Sri Lankan lunch",
      "• Visit Matale spice garden",
      "• Tea plantation visit",
      "• Tea tasting & factory experience",
      "• Tea making process",
      "• From Nanuoya to Ella train tickets",
      "• Complimentary Ravana pool club voucher"
    ],
    "excludes": [
      "• Airfare",
      "• Insurance",
      "• All entrance Tickets excluding Dambulla cave temple",
      "• Traditional Kandyan dance show",
      "• Ella spice garden cooking demonstration",
      "• Ravana pool club additional activities",
      "• Any expense of a personal nature",
      "• Yala jeep safari",
      "• Water sports in bentota",
      "• Sea turtle hatchery",
      "• Lunches and dinners not named in the itinerary"
    ],
    "adventure_level": 3,
    "culture_level": 5,
    "relaxation_level": 3,
    "is_featured": true,
    "is_published": true,
    "tour_type": "multi_day",
    "duration_hours": null,
    "meeting_point": "Hotel pickup or central meeting point",
    "activity_level": "Moderate",
    "travel_style": "Small Group Cultural Immersion",
    "best_time": "January – April",
    "meals_breakfasts": 9,
    "meals_lunches": 1,
    "meals_dinners": 1,
    "daysList": [
      {
        "id": "day-immersive-sri-lanka-tour-1",
        "tour_id": "immersive-sri-lanka-tour",
        "day_number": 1,
        "title": "WELCOME TO SRI LANKA: ISLAND BEGINNINGS",
        "body": "Upon arrival at Colombo Bandaranaike International Airport, you will be warmly welcomed by your Atlas Global Tour representative and transferred to your hotel in Negombo.\n\n\n\nAt 1:00 PM, meet your Tour Leader and fellow travelers for a Welcome Meeting and tour briefing. After some time to relax, enjoy a guided tour of Negombo, visiting the historic Dutch Canal, lively Fish Market, and colonial-era churches.\n\n\n\nIn the evening, join a complimentary Welcome Dinner featuring authentic Sri Lankan cuisine and a chance to get to know your travel companions as your island adventure begins.\n\n\n\nMeal : Complimentary Dinner\n\n\n\nAccommodation : Jetwing Sea (4 -5 Star) Or Similar\n\n\n\nACTIVITIES: Negombo City Tour, Fish Market, Dutch Canel\n\n\n\nPHYSICAL RATING: Low (light walking if city tour is done)"
      },
      {
        "id": "day-immersive-sri-lanka-tour-2",
        "tour_id": "immersive-sri-lanka-tour",
        "day_number": 2,
        "title": "ANCIENT WONDERS & VILLAGE LIFE",
        "body": "After breakfast, travel into the heart of Sri Lanka’s Cultural Triangle. Begin with a visit to the UNESCO-listed Dambulla Cave Temple, home to remarkable Buddhist murals and centuries-old statues.\n\n\n\nContinue to a traditional village near Sigiriya for an authentic cultural experience, including a bullock cart ride, a peaceful catamaran journey, and a Sri Lankan cooking demonstration followed by a delicious local lunch.\n\n\n\nLater, ascend the legendary Sigiriya Rock Fortress. Explore ancient palace ruins, colorful frescoes, and stunning gardens before enjoying breathtaking views from the summit.\n\n\n\nINCLUSION\n\n\n\nDambulla Cave Entry Tickets\n\n\n\nSigiriya Village tour, Bullock cart ride, Catamaran ride, and A cooking session\n\n\n\nACCOMMODATION : Fresco Water Villa (4 – 5 Star) Or Similar\n\n\n\nMEALS: Breakfast and Lunch\n\n\n\nACTIVITIES: Dambulla Cave Temple, Sigiriya Village Tour, Sigiriya Rock Fortress\n\n\n\nPHYSICAL RATING: Medium"
      },
      {
        "id": "day-immersive-sri-lanka-tour-3",
        "tour_id": "immersive-sri-lanka-tour",
        "day_number": 3,
        "title": "ANCIENT MARVELS OF POLONNARUWA",
        "body": "Journey to the ancient city of Polonnaruwa, a UNESCO World Heritage Site and former royal capital of Sri Lanka. Explore impressive temple complexes, royal palaces, and sacred monuments that reveal the grandeur of the island’s medieval kingdom.\n\n\n\nDiscover highlights including the Sacred Quadrangle, Rankoth Vihara, Lankathilaka Image House, and the magnificent Gal Vihara Buddha statues, celebrated as masterpieces of ancient stone craftsmanship.\n\n\n\nReturn to Sigiriya in the afternoon and enjoy a relaxing evening at leisure.\n\n\n\nACCOMMODATION: Fresco Water Villa (4 - 5 Star) Or Similar\n\n\n\nMEALS: Breakfast\n\n\n\nACTIVITIES: Guided City Tour in Polonnaruwa, Lankathilaka Image House, Rankoth Vihara, Sacred\n\n\n\nQuadrangle\n\n\n\nPHYSICAL RATING: Medium"
      },
      {
        "id": "day-immersive-sri-lanka-tour-4",
        "tour_id": "immersive-sri-lanka-tour",
        "day_number": 4,
        "title": "KANDY: THE CULTURAL HEART OF SRI LANKA",
        "body": "Journey into Sri Lanka’s scenic hill country and the cultural heart of Kandy. En route, visit a fragrant spice garden in Matale, where you'll discover the island’s famous spices and traditional Ayurvedic practices.\n\n\n\nUpon arrival, explore the peaceful Kandy Lake and visit the sacred Temple of the Tooth Relic, Sri Lanka’s most revered Buddhist shrine.\n\n\n\nThis evening, experience the energy of a traditional Kandyan cultural performance before enjoying free time to wander Kandy’s vibrant streets and local markets.\n\n\n\nACCOMMODATION: Thilanka Hotel (4-5 Star) Or Similar\n\n\n\nMEALS: Breakfast\n\n\n\nACTIVITIES: Matale Spice Garden, Kandy Lake, Temple Of Tooth Relic, Kandy View Point, Kandy Traditional Dance \n\n\n\nPHYSICAL RATING: Medium (Walk Around spice Garden and Kandy Lake)"
      },
      {
        "id": "day-immersive-sri-lanka-tour-5",
        "tour_id": "immersive-sri-lanka-tour",
        "day_number": 5,
        "title": "TEA TRAILS TO ELLA & THE ICONIC NINE ARCHES BRIDGE",
        "body": "Travel through Sri Lanka’s beautiful tea country, visiting a tea plantation and factory to discover the story behind world-famous Ceylon Tea.\n\n\n\nThen board the scenic train from Nanu Oya to Ella, a spectacular journey through rolling tea estates, mist-covered mountains, and picturesque villages.\n\n\n\nUpon arrival, visit the iconic Nine Arches Bridge, beautifully set among lush greenery and one of Ella’s most photographed landmarks. Enjoy the rest of the evening at leisure, surrounded by the tranquil charm of the hill country.\n\n\n\nINCLUDED : Train Tickets For Nanuoya Ella Train Journey\n\n\n\nACCOMMODATION: Ella Flower Garden (4-5 Star) Or Similar\n\n\n\nMEALS: Breakfast\n\n\n\nACTIVITIES: Tea Plantation and Tea Tasting, Scenic Train Journey, Nine Arch Bridge\n\n\n\nPHYSICAL RATING: Medium (Walk in Tea plantation and Nine Arch Bridge)"
      },
      {
        "id": "day-immersive-sri-lanka-tour-6",
        "tour_id": "immersive-sri-lanka-tour",
        "day_number": 6,
        "title": "LITTLE ADAM’S PEAK, RAVANA FALLS & RAVANA POOL CLUB",
        "body": "Start the day with a sunrise hike to Little Adam’s Peak, where breathtaking views of Ella’s rolling hills and tea-covered landscapes await. After breakfast, visit the beautiful Ravana Falls, one of Sri Lanka’s most scenic waterfalls.\n\n\n\nIn the afternoon, relax at the Ravana Pool Club or, for the adventurous, experience the excitement of the Flying Ravana Zipline. Enjoy a free evening in Ella, exploring its charming cafes and mountain views.\n\n\n\nINCLUDED : Complementary Ravana pool Club Voucher\n\n\n\nACCOMMODATION:  Ella Flower Garden (4-5 Star) Or Similar\n\n\n\nMEALS: Breakfast\n\n\n\nACTIVITIES: Little Adams Peak, Ravana Water Falls, Ravana Pool Club Activities\n\n\n\nPHYSICAL RATING: Medium (Light Hike & Walking Involved)"
      },
      {
        "id": "day-immersive-sri-lanka-tour-7",
        "tour_id": "immersive-sri-lanka-tour",
        "day_number": 7,
        "title": "WILDLIFE & TRANSFER TO MIRISSA",
        "body": "Wildlife reserve. Keep watch for elusive leopards, elephants, crocodiles, and an array of birdlife as you explore its untamed landscapes.\n\n\n\nAfter your safari adventure, continue to the golden shores of Mirissa. Check in to your beachside resort and unwind by the Indian Ocean, enjoying a relaxing evening in this tropical paradise.\n\n\n\nACCOMMODATION: Triple O Six (4 -5 Star) Or Similar\n\n\n\nMEALS: Breakfast\n\n\n\nACTIVITIES: Jeep Safari in Yala, Mirissa Beach\n\n\n\nPHYSICAL RATING: Low (Light Walks In Beach)"
      },
      {
        "id": "day-immersive-sri-lanka-tour-8",
        "tour_id": "immersive-sri-lanka-tour",
        "day_number": 8,
        "title": "MIRISSA PARADISE & COASTAL VIEWS",
        "body": "Wake up to the sound of the Indian Ocean and enjoy a leisurely breakfast. This morning, visit Mirissa’s iconic Parrot Rock and the famous Coconut Tree Hill, where breathtaking coastal views and swaying palm trees create the perfect tropical setting.\n\n\n\nThe rest of the day is yours to relax on the beach, swim in the warm waters, or enjoy the laid-back atmosphere of Mirissa. Optional activities such as whale watching (seasonal), snorkeling, or surfing are available for those seeking adventure.\n\n\n\nACCOMMODATION: Triple O Six (4-5 Star) Or Similar\n\n\n\nMEALS: Breakfast\n\n\n\nACTIVITIES: Parrot Rock, Coconut Tree Hill, Beach Leisure\n\n\n\nPHYSICAL RATING: Medium"
      },
      {
        "id": "day-immersive-sri-lanka-tour-9",
        "tour_id": "immersive-sri-lanka-tour",
        "day_number": 9,
        "title": "MIRISSA → GALLE DUTCH FORT → BENTOTA",
        "body": "After breakfast, follow Sri Lanka’s beautiful southern coastline to Galle. Explore the UNESCO-listed Galle Fort, where colonial architecture, charming streets, and ocean views blend to create one of the island’s most captivating destinations.\n\n\n\nLater, continue to the tranquil beach town of Bentota. Upon arrival, check in to your hotel and spend the rest of the day relaxing by the beach, soaking up the peaceful coastal atmosphere.\n\n\n\nACCOMMODATION: Wunderbar Beach Hotel (4 Star) Or Similar\n\n\n\nMEALS: Breakfast\n\n\n\nACTIVITIES: Galle Fort, Lighthouse, Bentota Beach\n\n\n\nPHYSICAL RATING: Low"
      },
      {
        "id": "day-immersive-sri-lanka-tour-10",
        "tour_id": "immersive-sri-lanka-tour",
        "day_number": 10,
        "title": "BENTOTA - Departure Day",
        "body": "Enjoy your final breakfast in Bentota. Your private driver will take you to the Colombo Bandaranaike International Airport for your departure.\n\n\n\nCarry home the unforgettable memories of your Sri Lankan adventure its warm hospitality, breathtaking, nature, and vibrant culture.\n\n\n\nThank You For Traveling With Atlas Global Tours\n\n\n\ninclusion : Departure Transfer"
      }
    ],
    "departureRuns": [
      {
        "run": {
          "first": "2026-11-29",
          "count": 110,
          "everyDays": 7,
          "lengthDays": 9,
          "idPrefix": "dep-islk-"
        },
        "tour_id": "tour-immersive-sri-lanka-tour",
        "price_cents": 200000,
        "deposit_cents": 40000,
        "capacity": 10,
        "seats_booked": 0,
        "status": "guaranteed",
        "created_at": "2026-11-23T00:00:00.000Z"
      }
    ],
    "single_supplement_cents": 50000,
    "single_supplement_percent": 25,
    "updated_at": "2026-11-23T00:00:00.000Z",
    "departure_days": "Every Sunday"
  },
  {
    "id": "tour-immersive-jordan",
    "slug": "immersive-jordan",
    "title": "Immersive Jordan: Petra to Wadi Rum",
    "code": "IJT",
    "summary": "Discover the natural wonders and ancient ruins of Jordan on a 7-day small-group journey from Amman to Petra and Wadi Rum. Explore Jerash and Ajloun Castle, spend a full day in Petra, and sleep under the stars in a Bedouin camp in Wadi Rum.",
    "description": "Discover the natural wonders and ancient ruins of Jordan on a 7-day small-group journey from Amman to Petra and Wadi Rum. Begin with an orientation walk in Amman. Explore the Roman ruins of Jerash and the hilltop Ajloun Castle, then cook a Jordanian meal at a cooking class. Experience the breathtaking landscapes of Wadi Rum with a jeep tour and a night under the stars in a Bedouin camp. Spend a full day in Petra, marveling at its rock-carved architecture, then float in the Dead Sea and visit Shobak Castle before your departure from Amman.\n\nDay 1 -  Amman City ( Orientation walk )\n\nDay 2 - Amman City ( jerash Amman visit, Ajloun Castle, Cooking Class )\n\nDay 3 - Amman Wadi Rum ( Lawrence's Spring, Seven Pillars of Wisdom, Dramatic Sand Dunes, Ancient Rock petroglyphs ) UNESCO\n\nDay 4 - Amman City ( Petra & Paraoh's Castle, triumphal Arch, Amphitheatre ) UNESCO\n\nDay 5 - Amman City ( Dead Sea, Swimming Stop, Shobakcastle )\n\nDay 6 - Departure Day",
    "hero_image": "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-spencer-4388167-scaled.jpg",
    "gallery": [
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-spencer-4388167-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-andrea-imre-151632551-17472768-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-kxrz-3846629-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-axp-photography-500641970-18717343-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-jodaarba-4250980-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-vincent-ma-janssen-3258236-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-bycmdcrey-13458330-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-marco-casella-370088636-14743453-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-axp-photography-500641970-18717329-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-bycmdcrey-13458338-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-alexazabache-3214958-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-vincent-pelletier-113252-720254-scaled.jpg"
    ],
    "days": 7,
    "nights": 6,
    "price_cents": 300000,
    "deposit_cents": 60000,
    "currency": "USD",
    "min_pax": 1,
    "max_pax": 10,
    "difficulty": "Moderate",
    "themes": [
      "Rose-Red Petra",
      "Wadi Rum Glamping",
      "Dead Sea Floating",
      "Bedouin Culture"
    ],
    "region": "Middle East",
    "continent": "Asia",
    "place": "Jordan (Petra, Wadi Rum, Dead Sea)",
    "countries": [
      "Jordan"
    ],
    "includes": [
      "5 nights’ accommodation in carefully selected hotels and 1 night in a Wadi Rum desert camp",
      "Daily breakfast and selected dinners as per itinerary",
      "Private transportation with air-conditioned vehicle",
      "Officially licensed, English-speaking local guide",
      "All entrance fees to mentioned sites (Jerash, Ajloun Castle, Wadi Rum, Petra, Shobak Castle, Dead Sea access)",
      "Guided orientation walk in Amman",
      "Jordanian cooking class experience",
      "Wadi Rum jeep tour and desert activities",
      "Airport transfers on arrival and departure",
      "Bottled water during tours"
    ],
    "excludes": [
      "International airfare to/from Jordan",
      "Travel insurance (highly recommended)",
      "Visa fees and border taxes (if applicable)",
      "Meals not specified in the itinerary",
      "Optional activities or excursions not listed as included",
      "Tips for guides, drivers, and hotel staff",
      "Personal expenses (souvenirs, laundry, minibar, etc.)",
      "Beverages other than those provided during meals"
    ],
    "adventure_level": 3,
    "culture_level": 5,
    "relaxation_level": 3,
    "is_featured": true,
    "is_published": true,
    "tour_type": "multi_day",
    "duration_hours": null,
    "meeting_point": "Hotel pickup or central meeting point",
    "activity_level": "Moderate",
    "travel_style": "Small Group Cultural Immersion",
    "best_time": "March – May & September – November",
    "meals_breakfasts": 6,
    "meals_lunches": 3,
    "meals_dinners": 3,
    "daysList": [
      {
        "id": "day-immersive-jordan-1",
        "tour_id": "immersive-jordan",
        "day_number": 1,
        "title": "Amman City - Welcome Day",
        "body": "Arrive in Amman for the 2 pm welcome meeting with your guide and fellow travelers. Your Jordan journey begins with visits to the Citadel and Roman Theater. Get ready for an orientation walk through the city’s lively streets. Discover local cafes, markets, and the historic charm of the Jordanian capital. Evening at leisure.\n\n\n\nIn the evening, savor a street food experience featuring Jordanian favorites such as hummus, falafel, and kunafa — a perfect introduction to the flavors of Amman.\n\n\n\nWe have Complimentary arrival transfer today."
      },
      {
        "id": "day-immersive-jordan-2",
        "tour_id": "immersive-jordan",
        "day_number": 2,
        "title": "Jerash, Ajloun & Amman Cooking Class",
        "body": "After a delicious breakfast, drive to Jerash (approximately one hour) to explore one of the best-preserved ancient Roman cities in the world. Wander through the Oval Plaza, the Temple of Artemis, the North Theatre, and the Colonnaded Street, admiring the grandeur of this archaeological treasure.\n\n\n\nEnjoy a traditional Jordanian lunch at a local restaurant near Jerash before continuing to Ajloun Castle, a striking 12th-century fortress offering panoramic views of the Jordan Valley. Return to Amman in the evening for an authentic Jordanian cooking class experience, where you’ll learn to prepare and enjoy classic local dishes."
      },
      {
        "id": "day-immersive-jordan-3",
        "tour_id": "immersive-jordan",
        "day_number": 3,
        "title": "Amman to Wadi Rum (UNESCO)",
        "body": "Set out on an unforgettable journey to Wadi Rum, the “Valley of the Moon,” a landscape of breathtaking beauty and ancient history (approximately a 4-hour drive). Upon arrival, embark on a scenic jeep adventure through the desert, visiting iconic sites such as Lawrence’s Spring, the Seven Pillars of Wisdom, dramatic sand dunes, and ancient rock petroglyphs that tell stories of millennia past.\n\n\n\nSavor a packed lunch amid the serene desert scenery, then stop at a Bedouin camp to enjoy traditional tea and experience authentic desert hospitality. As the day ends, watch the sun set over the red sands, painting the landscape in golden hues — a perfect moment to relax and reflect.\n\n\n\nIn the evening, enjoy a traditional Jordanian dinner under the stars, followed by music and dance around the campfire, sharing stories and laughter with the welcoming people of Wadi Rum."
      },
      {
        "id": "day-immersive-jordan-4",
        "tour_id": "immersive-jordan",
        "day_number": 4,
        "title": "Discover the Wonders of Petra",
        "body": "Enjoy breakfast at your desert camp before departing for Petra (approximately a 1.5-hour drive). Upon arrival, prepare your camera and begin your exploration of this UNESCO World Heritage site with your expert Tour Guide. Walk through the Siq, a narrow, winding gorge that opens dramatically to reveal the iconic Treasury (Al-Khazneh) — one of the world’s most magnificent archaeological treasures.\n\n\n\nContinue your journey through Petra’s ancient streets, admiring the royal tombs, monuments, and rock-carved façades that narrate the city’s storied past. For those seeking adventure, hike to the Monastery (Ad-Deir) — a rewarding 1.5-hour climb offering spectacular panoramic views.\n\n\n\nSpend the day immersed in Petra’s timeless beauty, discovering landmarks such as the Pharaoh’s Castle, Triumphal Arch, Amphitheatre, the Siq, and the Treasury, before returning in the evening filled with awe and inspiration."
      },
      {
        "id": "day-immersive-jordan-5",
        "tour_id": "immersive-jordan",
        "day_number": 5,
        "title": " Dead Sea & Shobak Castle",
        "body": "In the morning, drive to Shobak Castle (approximately 1.5 hours), an impressive Crusader fortress perched dramatically on a hilltop. Explore its ancient walls and hidden passages, uncovering stories of medieval battles and resilience, while admiring the sweeping views of the surrounding countryside\n\n\n\nContinue your day by exploring the breathtaking shores of the Dead Sea, the lowest point on earth. Float effortlessly in its buoyant, mineral-rich waters and indulge in a soothing mud bath, renowned for its therapeutic properties. Enjoy a relaxing lunch at a beach resort or local restaurant, taking in panoramic views of this otherworldly landscape."
      },
      {
        "id": "day-immersive-jordan-6",
        "tour_id": "immersive-jordan",
        "day_number": 6,
        "title": "Free Day in Amman",
        "body": "After breakfast, the day is yours to enjoy Amman at your own pace. Return to a favorite café or market, look for spices and handicrafts in the old town, or simply rest before your journey home.\n\n\n\nOvernight in Amman."
      },
      {
        "id": "day-immersive-jordan-7",
        "tour_id": "immersive-jordan",
        "day_number": 7,
        "title": "Farewell from Jordan – Until We Meet Again",
        "body": "The Tour Ends where it starts in Amman. \n\n\n\nAs you embark on your journey home, may the memories you've gathered during our trip stay with you like treasures in your heart. \n\n\n\nSafe travels and may your path ahead be as enriching and joyful as your time here. Until we meet again, cherish the moments and carry a piece of JORDAN'S spirit with you wherever you go.\n\n\n\nFarewell and best wishes for your future adventures!\n\n\n\nWarm regards\n\n\n\nAGT GROUP LLC TEAM"
      }
    ],
    "departureRuns": [
      {
        "run": {
          "first": "2026-11-27",
          "count": 110,
          "everyDays": 7,
          "lengthDays": 6,
          "idPrefix": "dep-ijt-"
        },
        "tour_id": "tour-immersive-jordan",
        "price_cents": 300000,
        "deposit_cents": 60000,
        "capacity": 10,
        "seats_booked": 0,
        "status": "guaranteed",
        "created_at": "2026-11-23T00:00:00.000Z"
      }
    ],
    "single_supplement_cents": 100000,
    "single_supplement_percent": 33,
    "updated_at": "2026-11-23T00:00:00.000Z",
    "departure_days": "Every Friday"
  },
  {
    "id": "tour-immersive-egypt-jordan",
    "slug": "immersive-egypt-jordan",
    "title": "Immersive Egypt & Jordan Premium Journey",
    "code": "IEJ",
    "summary": "Embark on an extraordinary 15-day journey through two of the world’s most fascinating lands — Egypt and Jordan — where ancient wonders, desert adventures, and cultural treasures come together in one unforgettable experience.\nBegin in Cairo, Egypt’s bustling capital where ancient history and modern life blend seamlessly",
    "description": "Embark on an extraordinary 15-day journey through two of the world’s most fascinating lands — Egypt and Jordan — where ancient wonders, desert adventures, and cultural treasures come together in one unforgettable experience.\nBegin in Cairo, Egypt’s bustling capital where ancient history and modern life blend seamlessly. Stand in awe before the Great Pyramids of Giza and the enigmatic Sphinx, marvels of human achievement that have captivated travelers for millennia. Explore Historic Cairo, a UNESCO World Heritage Site, and visit the Grand Egyptian Museum, home to the glittering treasures of Tutankhamun.\nContinue to Aswan, where the tranquil waters of Lake Nasser cradle the Temple of Philae, and the rhythm of Nubian culture fills the air. Set sail on a luxurious Nile River cruise, following in the footsteps of pharaohs as you visit the monumental temples of Abu Simbel, Kom Ombo, Edfu, and Karnak. On the West Bank of Luxor, explore the Valley of the Kings, the Temple of Queen Hatshepsut, and the towering Colossi of Memnon.\nTravel onward to Hurghada, a Red Sea paradise offering crystal-clear waters, vibrant coral reefs, and opportunities for full day boat trip snorkeling, or simply relaxing by the sea.\nFly to Amman, the capital of Jordan, where the ancient world meets modern Middle Eastern culture. Discover the Roman ruins of Jerash, the medieval fortress of Ajloun, and Amman’s lively downtown.\nContinue to the vast desert of Wadi Rum, a UNESCO World Heritage Site, to explore Lawrence’s Spring, the Seven Pillars of Wisdom, and ancient rock petroglyphs among dramatic sand dunes. Journey onward to the legendary Rose City of Petra, a UNESCO treasure carved into rose-red cliffs — see the Pharaoh’s Castle, Triumphal Arch, and Roman Amphitheatre.\nYour adventure concludes at the Dead Sea, the lowest point on Earth, where you can float effortlessly in mineral-rich waters and visit the Shobak Castle before your departure.",
    "hero_image": "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/02/RamsesEgypt_1.jpeg",
    "gallery": [
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/02/RamsesEgypt_1.jpeg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/02/Ramses_Egypt_5.jpeg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/02/Ramses_Egypt_2.jpeg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/02/site_0086_0021-1000-666-20151104170237.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/02/abdul-raheem-kannath-C7UIhcX9UCw-unsplash-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/02/abu-simbel-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/02/adil-elouardii-cUHMAFyaprU-unsplash-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/02/betty-sun-vHwXbVAGfRU-unsplash-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/02/camping-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/02/cem-sagisman-yW8cnvDW6bA-unsplash-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/02/egypt-river-boat-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/02/heba-alwahsh-Y8XfKhqKNGc-unsplash-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/02/isis-temple-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/02/ismail-basidi-25jxwBFsgE4-unsplash-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/02/jordan1-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/02/jordan2-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/02/karnak-temple-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/02/mostafa-rzq-3JNYT7arNck-unsplash-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/02/petra1-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/02/petra2-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/02/petra3-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/02/phiale-temple-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/02/samer-khodeir-Hx5dPjnED14-unsplash-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/02/tommaso-delton-RmEYq3TCWY0-unsplash-scaled.jpg"
    ],
    "days": 15,
    "nights": 14,
    "price_cents": 850000,
    "deposit_cents": 170000,
    "currency": "USD",
    "min_pax": 1,
    "max_pax": 10,
    "difficulty": "Moderate",
    "themes": [
      "Pyramids & Dahabiya",
      "Abu Simbel",
      "Petra & Wadi Rum",
      "Nile Sailing"
    ],
    "region": "North Africa",
    "continent": "Africa",
    "place": "Egypt & Jordan Grand Journey",
    "countries": [
      "Egypt",
      "Jordan"
    ],
    "includes": [
      "Accommodation - Unique Boutique Hotels or Brand Hotels",
      "Transportations - Private Mini Bus with A/C. & Nile River Cruise Ship & Domestic Flight",
      "Meals - All Breakfasts & 9 Lunches & 7 Dinners",
      "Entrance Fees",
      "Complimentary Arrival Transfer",
      "Tour Leader / Tour Guide Escorts during the tour",
      "Cooking Class",
      "Welcome Dinner in Cairo",
      "Domestic Flights: Cairo to Aswan and Hurghada to Cairo",
      "International Flight: Cairo to Amman"
    ],
    "excludes": [
      "Travel insurance",
      "Hot air balloon ride in Luxor (optional, at extra cost)",
      "Tips & Gestures",
      "Personal Expenses"
    ],
    "adventure_level": 3,
    "culture_level": 5,
    "relaxation_level": 3,
    "is_featured": true,
    "is_published": true,
    "tour_type": "multi_day",
    "duration_hours": null,
    "meeting_point": "Hotel pickup or central meeting point",
    "activity_level": "Moderate",
    "travel_style": "Small Group Cultural Immersion",
    "best_time": "October – April",
    "meals_breakfasts": 14,
    "meals_lunches": 9,
    "meals_dinners": 7,
    "daysList": [
      {
        "id": "day-immersive-egypt-jordan-1",
        "tour_id": "immersive-egypt-jordan",
        "day_number": 1,
        "title": "Ahlan Wa Sahlan – Welcome to Egypt!",
        "body": "Ahlan wa Sahlan! Welcome to Cairo, the vibrant capital of Egypt. Upon arrival at Cairo International Airport, please look for our Atlas Global Tours sign — our representative will greet you and provide your complimentary transfer to the hotel.\n\n\n\nAt 6:00 PM, join your Tour Leader and fellow travelers for a welcome meeting, where you’ll receive important information about your upcoming journey.\n\n\n\nThis afternoon, your Tour Leader will introduce you to the city with a short orientation walk. Afterwards, join the group for a welcome dinner at a traditional Egyptian restaurant — a perfect opportunity to enjoy local flavors and get to know your travel companions.\n\n\n\nMeal : Welcome Dinner Included\n\n\n\nOvernight : Ramses Hilton hotel Cairo or Similar"
      },
      {
        "id": "day-immersive-egypt-jordan-2",
        "tour_id": "immersive-egypt-jordan",
        "day_number": 2,
        "title": "Grand Egyptian Museum & Cooking Class",
        "body": "Good morning, Great Adventurer ! After a delicious breakfast, begin your day with a visit to one of the world’s most iconic sites the Great Pyramids of Cheops, Chephren, and Mykerinus one of the Seven Wonders of the Ancient World, and the mysterious Sphinx and Valley Temple of King Khafre.\n\n\n\nContinue your journey through Egypt’s fascinating past at the Grand Egyptian Museum, home to an unparalleled collection of ancient artifacts. Discover the treasures of Tutankhamun, including his legendary golden mask, and gain a deeper appreciation for the artistry and achievements of ancient Egyptian civilization.\n\n\n\nHistoric Cairo is also part of your time in the city. Your Tour Leader will choose the best moment for it during your stay.\n\n\n\nToday, you will discover the rich flavors of Egyptian cuisine with a local family. Enjoy a hands-on and authentic culinary experience, learn traditional recipes, and share a delicious homemade meal together. It will be an unforgettable cultural experience and a wonderful opportunity to connect with local life. \n\n\n\nMeal : Breakfast & Cooking Class\n\n\n\nOvernight : Ramses Hilton Hotel Cairo or Similar"
      },
      {
        "id": "day-immersive-egypt-jordan-3",
        "tour_id": "immersive-egypt-jordan",
        "day_number": 3,
        "title": "NILE CRUISE - Morning Flight to Aswan",
        "body": "After a short morning flight from Cairo to Aswan, you will arrive and transfer to your Nile cruise, where you will check in before lunch.\n\n\n\nFollowing lunch on board, begin immersing yourself in the rich culture of Aswan. Visit the beautiful Philae Temple. In the evening, enjoy a welcome reception cocktail followed by dinner on board.\n\n\n\nMeals : Breakfast , Lunch , Dinner\n\n\n\nAccommodation : LUXURY DAHABIA BOAT"
      },
      {
        "id": "day-immersive-egypt-jordan-4",
        "tour_id": "immersive-egypt-jordan",
        "day_number": 4,
        "title": "NILE CRUISE - Abu Simbel Temple",
        "body": "Today we depart at 4:30 am to the Sun Temple of Ramses II at Abu Simbel Temples, along with the temple dedicated to his beloved queen, Nefertari. We will spend approximately 2 hours and drive back to your boat. We will be back at around 2 pm.\n\n\n\nThese extraordinary monuments, originally discovered in 1813 beneath the desert sands, were meticulously relocated in the 1960s by the Egyptian government in collaboration with UNESCO to protect them from the rising waters of the Nile. The grand temple stands as a powerful symbol of Ramesses II’s legacy, its walls adorned with detailed reliefs depicting his victory at the Battle of Kadesh. Nearby, the smaller yet equally captivating temple honors Queen Nefertari, celebrated for her beauty and importance, and stands as a remarkable tribute to royal devotion.\n\n\n\nMeals : Breakfast , Lunch , dinner\n\n\n\nAccommodation : LUXURY DAHABIA BOAT"
      },
      {
        "id": "day-immersive-egypt-jordan-5",
        "tour_id": "immersive-egypt-jordan",
        "day_number": 5,
        "title": "NILE CRUISE - Kom Ombo and Edfu Temples",
        "body": "Start your day with a delicious breakfast on board, then set sail to Kom Ombo Temple to explore the unique double temple dedicated to the gods Sobek and Haroeris. Later, sail onward to Edfu, home to one of the best-preserved cult temples in Egypt, the magnificent Temple of Horus.\n\n\n\nMeals : Breakfast, Lunch and Dinner\n\n\n\nAccommodation : LUXURY DAHABIA BOAT"
      },
      {
        "id": "day-immersive-egypt-jordan-6",
        "tour_id": "immersive-egypt-jordan",
        "day_number": 6,
        "title": "NILE CRUISE -  Karnak Temple",
        "body": "After breakfast, explore Luxor on both sides of the Nile: the legendary West Bank and, on the East Bank, the grand Karnak Temple Complex.\n\n\n\nAccommodation : LUXURY DAHABIA BOAT\n\n\n\nMeal : Breakfast - Lunch - Dinner"
      },
      {
        "id": "day-immersive-egypt-jordan-7",
        "tour_id": "immersive-egypt-jordan",
        "day_number": 7,
        "title": "Valley of the Kings & Drive to Hurghada",
        "body": "Early risers can add an optional hot air balloon ride over the West Bank of Luxor (not included in the tour price), drifting above the Nile and the ancient monuments as the desert landscape glows in the early morning light.\n\n\n\nVisit the famous Valley of the Kings, the royal burial ground where more than 60 pharaohs of ancient Egypt were laid to rest in tombs carved deep into the desert cliffs. On the West Bank, also see the Temple of Queen Hatshepsut and the Colossi of Memnon.\n\n\n\nToday we have a 4-hour drive to Hurghada.\n\n\n\nAccommodation : Hurghada Marriott Beach Resort or Similar"
      },
      {
        "id": "day-immersive-egypt-jordan-8",
        "tour_id": "immersive-egypt-jordan",
        "day_number": 8,
        "title": "Hurghada - Full Boat Trip",
        "body": "Begin your day with a delightful breakfast at the hotel, featuring a selection of Egyptian specialties and international favorites. Then, set out for a full-day boat trip to some of Hurghada’s most beautiful snorkeling and diving spots, such as Giftun Island or Dolphin Reef. Immerse yourself in the crystal-clear waters of the Red Sea, discovering vibrant coral reefs and colorful marine life.\n\n\n\nAccommodation : Marriott Beach Resort or Similar"
      },
      {
        "id": "day-immersive-egypt-jordan-9",
        "tour_id": "immersive-egypt-jordan",
        "day_number": 9,
        "title": "Fly to Jordan",
        "body": "Today, we have a morning flight to Jordan, connecting from Cairo. Your Egyptian guide will say goodbye to you in Cairo, and upon arrival in Jordan, you will meet your new tour guide who will accompany you on the next part of your journey.\n\n\n\nToday is another exciting day as we begin our adventure in Jordan!"
      },
      {
        "id": "day-immersive-egypt-jordan-10",
        "tour_id": "immersive-egypt-jordan",
        "day_number": 10,
        "title": "AMMAN CITY - Explore the old town",
        "body": "Meet your guide and fellow travelers at the 1 pm welcome meeting. Your Jordan journey begins with visits to the Citadel and Roman Theater. Get ready for an orientation walk through the city’s lively streets. Discover local cafes, markets, and the historic charm of the Jordanian capital. Evening at leisure.\n\n\n\nIn the evening, savor a street food experience featuring Jordanian favorites such as hummus, falafel, and kunafa — a perfect introduction to the flavors of Amman."
      },
      {
        "id": "day-immersive-egypt-jordan-11",
        "tour_id": "immersive-egypt-jordan",
        "day_number": 11,
        "title": "Jerash, Ajloun & Amman Cooking Class",
        "body": "After a delicious breakfast, drive to Jerash (approximately one hour) to explore one of the best-preserved ancient Roman cities in the world. Wander through the Oval Plaza, the Temple of Artemis, the North Theatre, and the Colonnaded Street, admiring the grandeur of this archaeological treasure.\n\n\n\nEnjoy a traditional Jordanian lunch at a local restaurant near Jerash before continuing to Ajloun Castle, a striking 12th-century fortress offering panoramic views of the Jordan Valley. Return to Amman in the evening for an authentic Jordanian cooking class experience, where you’ll learn to prepare and enjoy classic local dishes."
      },
      {
        "id": "day-immersive-egypt-jordan-12",
        "tour_id": "immersive-egypt-jordan",
        "day_number": 12,
        "title": "WADI RUM - Desert Camping",
        "body": "Set out on an unforgettable journey to Wadi Rum, the “Valley of the Moon,” a landscape of breathtaking beauty and ancient history (approximately a 4-hour drive). Upon arrival, embark on a scenic jeep adventure through the desert, visiting iconic sites such as Lawrence’s Spring, the Seven Pillars of Wisdom, dramatic sand dunes, and ancient rock petroglyphs that tell stories of millennia past.\n\n\n\nSavor a packed lunch amid the serene desert scenery, then stop at a Bedouin camp to enjoy traditional tea and experience authentic desert hospitality. As the day ends, watch the sun set over the red sands, painting the landscape in golden hues — a perfect moment to relax and reflect.\n\n\n\nIn the evening, enjoy a traditional Jordanian dinner under the stars, followed by music and dance around the campfire, sharing stories and laughter with the welcoming people of Wadi Rum."
      },
      {
        "id": "day-immersive-egypt-jordan-13",
        "tour_id": "immersive-egypt-jordan",
        "day_number": 13,
        "title": "Discover the Wonders of Petra",
        "body": "Enjoy breakfast at your desert camp before departing for Petra (approximately a 1.5-hour drive). Upon arrival, prepare your camera and begin your exploration of this UNESCO World Heritage site with your expert Tour Guide. Walk through the Siq, a narrow, winding gorge that opens dramatically to reveal the iconic Treasury (Al-Khazneh) — one of the world’s most magnificent archaeological treasures.\n\n\n\nContinue your journey through Petra’s ancient streets, admiring the royal tombs, monuments, and rock-carved façades that narrate the city’s storied past. For those seeking adventure, hike to the Monastery (Ad-Deir) — a rewarding 1.5-hour climb offering spectacular panoramic views.\n\n\n\nSpend the day immersed in Petra’s timeless beauty, discovering landmarks such as the Pharaoh’s Castle, Triumphal Arch, Amphitheatre, the Siq, and the Treasury, before returning in the evening filled with awe and inspiration."
      },
      {
        "id": "day-immersive-egypt-jordan-14",
        "tour_id": "immersive-egypt-jordan",
        "day_number": 14,
        "title": "Dead Sea & Shobak Castle",
        "body": "In the morning, drive to Shobak Castle (approximately 1.5 hours), an impressive Crusader fortress perched dramatically on a hilltop. Explore its ancient walls and hidden passages, uncovering stories of medieval battles and resilience, while admiring the sweeping views of the surrounding countryside\n\n\n\nContinue your day by exploring the breathtaking shores of the Dead Sea, the lowest point on earth. Float effortlessly in its buoyant, mineral-rich waters and indulge in a soothing mud bath, renowned for its therapeutic properties. Enjoy a relaxing lunch at a beach resort or local restaurant, taking in panoramic views of this otherworldly landscape."
      },
      {
        "id": "day-immersive-egypt-jordan-15",
        "tour_id": "immersive-egypt-jordan",
        "day_number": 15,
        "title": "Farewell from Jordan – Until We Meet Again",
        "body": "Drive back to Amman, where your incredible journey comes full circle.\n\n\n\nAs you prepare for your onward travels, may the memories you’ve created throughout this adventure remain with you as cherished treasures. Wishing you safe travels and a journey ahead filled with inspiration, discovery, and joy.\n\n\n\nUntil we meet again, may you carry a piece of Egypt’s timeless spirit with you wherever you go.\n\n\n\nFarewell and best wishes for your future adventures.\n\n\n\nWarm regards,\n\n\n\nThe AGT Group LLC Team"
      }
    ],
    "departureRuns": [
      {
        "run": {
          "first": "2026-11-25",
          "count": 110,
          "everyDays": 7,
          "lengthDays": 14,
          "idPrefix": "dep-iej-"
        },
        "tour_id": "tour-immersive-egypt-jordan",
        "price_cents": 850000,
        "deposit_cents": 170000,
        "capacity": 10,
        "seats_booked": 0,
        "status": "guaranteed",
        "created_at": "2026-11-23T00:00:00.000Z"
      }
    ],
    "single_supplement_cents": 100000,
    "single_supplement_percent": 12,
    "updated_at": "2026-11-23T00:00:00.000Z",
    "departure_days": "Every Wednesday"
  },
  {
    "id": "tour-immersive-transylvania",
    "slug": "immersive-transylvania",
    "title": "Immersive Transylvania Tour: Dracula's Land & Carpathians",
    "code": "ITR",
    "summary": "A Transylvania tour offers an unforgettable journey through one of Europe's most captivating and mystical regions. Located in central Romania, Transylvania is famous for its dramatic landscapes, medieval castles, fortified churches, and rich history steeped in myths and legends, including the story of Dracula. Brașov, ",
    "description": "A Transylvania tour offers an unforgettable journey through one of Europe's most captivating and mystical regions. Located in central Romania, Transylvania is famous for its dramatic landscapes, medieval castles, fortified churches, and rich history steeped in myths and legends, including the story of Dracula. Brașov, a charming medieval town known for its Gothic architecture and proximity to Bran Castle, often associated with Dracula. The tour might also include a visit to Peleș Castle, a stunning royal residence in the Carpathian Mountains, and Sighişoara, a UNESCO-listed fortified citadel that is the birthplace of Vlad the Impaler, the real-life inspiration for Dracula. Throughout the tour, visitors will have the opportunity to learn about the region's diverse cultural influences, including Hungarian, Saxon, and Romanian traditions.\n\nOverall, a Transylvania tour provides a blend of historical intrigue, natural beauty, folklore, and adventure, making it a must-see destination for travelers seeking both a cultural and thrilling experience.",
    "hero_image": "https://oldsite.atlasglobaltours.com/wp-content/uploads/2022/03/536de799-0f9c-44be-9bd5-48d9514c32a7.webp",
    "gallery": [
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2022/03/536de799-0f9c-44be-9bd5-48d9514c32a7.webp",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/dome-monumento-los-caidos-1-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/ferry-boat-river-quebec-city-with-blue-sky-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/young-adults-having-fun-while-folk-dancing-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/aerial-drone-view-historic-centre-sighisoara-romania-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/aerial-drone-view-council-square-brasov-romania-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/church-from-sucevita-monastery-bucovina-romania-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/beautiful-historical-castle-dark-cloudy-sky-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/dome-monumento-los-caidos-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/aerial-drone-view-rupea-fortress-romania.webp",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/aerial-drone-view-prefecture-tower-targu-mures-romania.webp",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/aerial-drone-view-fagaras-romania-church-saint-john-baptist-buildings-scaled.webp",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/patient-woman-doing-pottery-scaled.webp"
    ],
    "days": 10,
    "nights": 9,
    "price_cents": 500000,
    "deposit_cents": 100000,
    "currency": "USD",
    "min_pax": 1,
    "max_pax": 10,
    "difficulty": "Moderate",
    "themes": [
      "Bran Castle",
      "Sighișoara Citadel",
      "Carpathian Mountains",
      "Saxon Fortresses"
    ],
    "region": "Balkans & Eastern Europe",
    "continent": "Europe",
    "place": "Romania (Transylvania & Carpathians)",
    "countries": [
      "Romania",
      "Hungary"
    ],
    "includes": [
      "9 nights' accommodation in hotels",
      "Meals: 9 breakfasts, 6 lunches and 5 dinners",
      "Professional English-speaking tour guide",
      "Private transportation in an air-conditioned vehicle",
      "Entrance fees to the sites in the itinerary"
    ],
    "excludes": [
      "International flights to Budapest and from Sofia",
      "Visa fees (if required)",
      "Travel insurance (highly recommended)",
      "Lunches and dinners not specified in the itinerary",
      "Drinks, personal expenses, and optional activities",
      "Tips for guides and drivers",
      "Porterage at hotels",
      "Any entrance fees or services not explicitly mentioned under “Inclusions”"
    ],
    "adventure_level": 3,
    "culture_level": 5,
    "relaxation_level": 3,
    "is_featured": true,
    "is_published": true,
    "tour_type": "multi_day",
    "duration_hours": null,
    "meeting_point": "Hotel pickup or central meeting point",
    "activity_level": "Moderate",
    "travel_style": "Small Group Cultural Immersion",
    "best_time": "May – October",
    "meals_breakfasts": 9,
    "meals_lunches": 6,
    "meals_dinners": 5,
    "daysList": [
      {
        "id": "day-immersive-transylvania-1",
        "tour_id": "immersive-transylvania",
        "day_number": 1,
        "title": "Budapest Welcome Walk & Highlights",
        "body": "Welcome meeting at 1pm then orientation walk starts. Explore Buda Castle District (UNESCO) with panoramic views of the Danube.\n\n\n\nAdmire the Hungarian Parliament Building, one of Europe’s grandest.\n\n\n\nWalk through the Old Town of Pest, rich with cafés, shops, and history.\n\n\n\nOvernight in Budapest."
      },
      {
        "id": "day-immersive-transylvania-2",
        "tour_id": "immersive-transylvania",
        "day_number": 2,
        "title": "Maramureș Wooden Heritage Discovery",
        "body": "Travel to Maramureș, known for its wooden heritage.\n\n\n\nVisit the Șoștăi Village Museum showcasing traditional life.\n\n\n\nExplore the Surdești Wooden Church (UNESCO), a masterpiece of wooden architecture.\n\n\n\nOvernight in Maramureș."
      },
      {
        "id": "day-immersive-transylvania-3",
        "tour_id": "immersive-transylvania",
        "day_number": 3,
        "title": "SUCEAVA CITY - Painted churches ( UNESCO )",
        "body": "Journey into Parcul Național Călimani for nature and mountain landscapes.\nDiscover the Painted Monasteries of Bucovina (UNESCO) with vivid frescoes.\nOvernight in Suceava."
      },
      {
        "id": "day-immersive-transylvania-4",
        "tour_id": "immersive-transylvania",
        "day_number": 4,
        "title": "Voroneț Monastery, Teleki Castle & Mureș County Museum Highlights",
        "body": "Visit the Voroneț Monastery (UNESCO), famed for its “blue of Voroneț” frescoes.\n\n\nExplore Teleki Castle, a Baroque landmark.\n\n\nEnd the day at the Mureș County Museum.\n\n\nOvernight in Târgu Mureș."
      },
      {
        "id": "day-immersive-transylvania-5",
        "tour_id": "immersive-transylvania",
        "day_number": 5,
        "title": " Sighișoara Citadel & Biertan Fortified Church Discovery",
        "body": "Walk through the Medieval Citadel of Sighișoara (UNESCO), birthplace of Vlad the Impaler.\n\n\n\nVisit the Biertan Fortified Church (UNESCO).\n\n\n\nEnjoy evening strolls in the atmospheric Old Town.\n\n\n\nOvernight in Sighișoara."
      },
      {
        "id": "day-immersive-transylvania-6",
        "tour_id": "immersive-transylvania",
        "day_number": 6,
        "title": "Brașov Old Town & Black Church Views",
        "body": "Discover Brașov’s Old Town, with its charming square and narrow streets.\n\n\n\nVisit the Black Church, the largest Gothic church in Eastern Europe.\n\n\n\nOptional cable car ride to Tâmpa Mountain for city views.\n\n\n\nOvernight in Brașov."
      },
      {
        "id": "day-immersive-transylvania-7",
        "tour_id": "immersive-transylvania",
        "day_number": 7,
        "title": "BUCHAREST CITY - Dracula's Castle (Bran) & Capital Bucharest",
        "body": "Day excursion to Bran Castle (Dracula’s Castle).\n\n\n\nContinue to the fairy-tale Peleș Castle in Sinaia.\n\n\n\nEvening in Bucharest with free time in the Old Town.\n\n\n\nOvernight in Bucharest."
      },
      {
        "id": "day-immersive-transylvania-8",
        "tour_id": "immersive-transylvania",
        "day_number": 8,
        "title": " Ivanovo Rock-Hewn Churches & Arbanassi to Veliko Tarnovo Journey",
        "body": "Cross into Bulgaria.\n\n\n\nExplore Ivanovo Rock-Hewn Churches (UNESCO).\n\n\n\nVisit Arbanassi Village, known for its churches and traditional houses.\n\n\n\nEvening stroll in Veliko Tarnovo’s Old Town.\n\n\n\nOvernight in Veliko Tarnovo."
      },
      {
        "id": "day-immersive-transylvania-9",
        "tour_id": "immersive-transylvania",
        "day_number": 9,
        "title": "Boyana Church & Sofia Historic Walk",
        "body": "Visit Boyana Church (UNESCO) with medieval frescoes.\n\n\n\nWalk Sofia’s Old Town & historical landmarks (Alexander Nevsky Cathedral, Roman ruins).\n\n\n\nOvernight in Sofia.\n\n\n\n\n\n\n\nBreakfast ( included )"
      },
      {
        "id": "day-immersive-transylvania-10",
        "tour_id": "immersive-transylvania",
        "day_number": 10,
        "title": "DEPARTURE DAY - The Last Day",
        "body": "As you embark on your journey home, may the memories you've gathered during our trip stay with you like treasures in your heart. \n\n\n\nSafe travels and may your path ahead be as enriching and joyful as your time here. Until we meet again, cherish the moments and carry a piece of TRANSYLVANIA's spirit with you wherever you go.\n\n\n\nFarewell and best wishes for your future adventures!\n\n\n\nWarm regards\n\n\n\nAGT GROUP LLC TEAM"
      }
    ],
    "departureRuns": [
      {
        "run": {
          "first": "2026-11-29",
          "count": 110,
          "everyDays": 7,
          "lengthDays": 9,
          "idPrefix": "dep-itr-"
        },
        "tour_id": "tour-immersive-transylvania",
        "price_cents": 500000,
        "deposit_cents": 100000,
        "capacity": 10,
        "seats_booked": 0,
        "status": "guaranteed",
        "created_at": "2026-11-23T00:00:00.000Z"
      }
    ],
    "single_supplement_cents": 100000,
    "single_supplement_percent": 20,
    "updated_at": "2026-11-23T00:00:00.000Z",
    "departure_days": "Every Sunday"
  },
  {
    "id": "tour-immersive-tunisia",
    "slug": "immersive-tunisia",
    "title": "Immersive Tunisia Tour: From Carthage to the Sahara",
    "code": "ITU",
    "summary": "This itinerary combines Tunisia's Mediterranean coastline, ancient Roman heritage, traditional Berber villages, Sahara Desert landscapes, oasis towns, and historic Islamic architecture.",
    "description": "This itinerary combines Tunisia's Mediterranean coastline, ancient Roman heritage, traditional Berber villages, Sahara Desert landscapes, oasis towns, and historic Islamic architecture.\n\nThe route is designed around your selected accommodation plan, with a balance of sightseeing, cultural experiences, and comfortable travel.",
    "hero_image": "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-mahmoud-yahyaoui-20190775-scaled.jpg",
    "gallery": [
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-mahmoud-yahyaoui-20190775-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-robinvansergi-3274752-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-mahmoud-yahyaoui-20143211-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-mahmoud-yahyaoui-27967575-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-usaidphotos-14564077-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-bedis-elacheche-310026-891126-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-agallego007-2096866-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-chermitove-19862651-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-bedis-elacheche-310026-891116-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-mahmoud-yahyaoui-29679525-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-mahmoud-yahyaoui-29679511-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-burcin-sahin-1241783210-27592156-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-mahmoud-yahyaoui-27622076-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-mahmoud-yahyaoui-27680729-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-mahmoud-yahyaoui-27622077-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-baha-ferchichi-627772199-17420645-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-mahmoud-yahyaoui-27622069-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-mahdi-arfa-1299283169-27546755-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-mahmoud-yahyaoui-27631749-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-mahmoud-yahyaoui-27685453-scaled-e1736430059480.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-chermitove-27999036-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-nomino-12815872-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-mahmoud-yahyaoui-27637108-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-moujahed-jouini-806696-6603374-scaled.jpg"
    ],
    "days": 8,
    "nights": 7,
    "price_cents": 360000,
    "deposit_cents": 72000,
    "currency": "USD",
    "min_pax": 1,
    "max_pax": 10,
    "difficulty": "Moderate",
    "themes": [
      "Carthage Ruins",
      "Sahara Desert Dunes",
      "El Jem Amphitheatre",
      "Troglodyte Villages"
    ],
    "region": "North Africa",
    "continent": "Africa",
    "place": "Tunisia (Carthage to Sahara)",
    "countries": [
      "Tunisia"
    ],
    "includes": [
      "Accommodation: 7 nights, all with breakfast and dinner.",
      "Guiding: Licensed, English-speaking local guide for 6 days.",
      "Transportation: Transportation for 8 days, including arrival and departure airport transfers.",
      "Entrance fees: Carthage, Bardo National Museum, Dougga, Kairouan, Sbeitla and El Jem Amphitheatre.",
      "Mountain oasis excursion: Half-day 4×4 tour to Chebika and Tamerza, combining rocky landscapes and oasis scenery.",
      "All Breakfasts, 1 Lunch & 7 Dinners"
    ],
    "excludes": [
      "Travel Insurances",
      "Tips & Gestures",
      "Optional Activities"
    ],
    "adventure_level": 3,
    "culture_level": 5,
    "relaxation_level": 3,
    "is_featured": true,
    "is_published": true,
    "tour_type": "multi_day",
    "duration_hours": null,
    "meeting_point": "Hotel pickup or central meeting point",
    "activity_level": "Moderate",
    "travel_style": "Small Group Cultural Immersion",
    "best_time": "October – May",
    "meals_breakfasts": 7,
    "meals_lunches": 1,
    "meals_dinners": 7,
    "daysList": [
      {
        "id": "day-immersive-tunisia-1",
        "tour_id": "tour-immersive-tunisia",
        "day_number": 1,
        "title": "Arrival in Tunis – Transfer to Hammamet",
        "body": "Arrival at Tunis Carthage International Airport at anytime. Meet your local representative and comlimentay transfer to Hammamet. Check in at Le Sultan Hotel or similar. Enjoy the Mediterranean atmosphere and relax after your journey. Free time to explore Hammamet's old medina and seaside promenade. 7 pm Welcome Meeting & Dinner ( included )\n\nOvernight: Hammamet – Royal Azur 5★  or similar"
      },
      {
        "id": "day-immersive-tunisia-2",
        "tour_id": "tour-immersive-tunisia",
        "day_number": 2,
        "title": "ANCIENT HISTORY - Carthage, Sidi Bou Said & Tunis",
        "body": "Discover the ancient city of Carthage, once one of the most powerful civilizations of the Mediterranean. Visit the impressive Antonine Baths and explore the archaeological remains. Continue to Sidi Bou Said, the picturesque blue and white village overlooking the Mediterranean. Enjoy a traditional Tunisian lunch. Explore the historic Medina of Tunis, with its traditional souks, architecture, and lively streets.\n\nimmersive Activity: Lunch with local Tunisian Family\n\nOvernight: Hammamet – Royal Azur 5★  or similar"
      },
      {
        "id": "day-immersive-tunisia-3",
        "tour_id": "tour-immersive-tunisia",
        "day_number": 3,
        "title": "ROMAN HERITAGE - Dougga & Bulla Regia",
        "body": "After breakfast, travel inland to explore Tunisia's remarkable Roman heritage. Visit Dougga, one of North Africa's best-preserved Roman archaeological cities and a UNESCO World Heritage Site. Discover its ancient Capitol, theatre, temples, and Roman streets. Depending on timing and road conditions, continue to Bulla Regia, famous for its remarkable underground Roman villas.\n\nImmersive Activity : Enjoy a traditional Tunisian countryside break in a nearby village. Meet local residents, discover traditional rural life, and enjoy authentic Tunisian mint tea accompanied by homemade local pastries. Learn about regional traditions and the connection between local communities, agriculture, and the surrounding landscape.\n\nOvernight: Hammamet – Royal Azur 5★  or similar"
      },
      {
        "id": "day-immersive-tunisia-4",
        "tour_id": "tour-immersive-tunisia",
        "day_number": 4,
        "title": "INTO THE SAHARA - Hammamet – Matmata – Ksar Ghilane",
        "body": "Depart Hammamet and travel south towards the Sahara region. Discover Matmata, famous for its traditional underground Berber homes carved into the earth. Visit a traditional troglodyte house and learn about local life and architecture. Continue towards Ksar Ghilane, a beautiful desert oasis surrounded by golden dunes. Enjoy free time to relax at the natural hot spring. Experience the magic of the Sahara at sunset, with an optional camel ride or 4x4 desert excursion. Dinner and overnight at the desert camp.\n\nImmersive Activity: Camel Ride or 4x4 drive\n\nOvernight: Ksar Ghilane – Campement Pansy or similar"
      },
      {
        "id": "day-immersive-tunisia-5",
        "tour_id": "tour-immersive-tunisia",
        "day_number": 5,
        "title": "SAHARA LANDSCAPES - Ksar Ghilane – Douz – Chott el Jerid – Tozeur",
        "body": "Enjoy breakfast at the desert camp. Travel towards Douz, traditionally known as the gateway to the Sahara. Discover the local markets and experience the atmosphere of this desert town. Cross Chott el Jerid, Tunisia's spectacular salt lake, famous for its changing colours and mirage like landscapes. Continue to Tozeur, an oasis town surrounded by thousands of date palms. Explore the old town and admire its distinctive traditional brick architecture. Check in and enjoy the evening at leisure.\n\nImmersive Activity: Special local experience, visit a traditional artisan workshop and meet a local craftsman. Discover the techniques behind Tozeur's distinctive decorative brickwork and learn how these traditional skills have been passed down through generations.\n\nOvernight: Tozeur – Dar Saida Beya or similar"
      },
      {
        "id": "day-immersive-tunisia-6",
        "tour_id": "tour-immersive-tunisia",
        "day_number": 6,
        "title": "OASIS & DESERT CULTURE - Tozeur – Mountain Oases – Sbeitla – Kairouan",
        "body": "After breakfast, explore the spectacular mountain oases of southwest Tunisia. Visit Chebika, known for its natural springs, palm groves, and dramatic mountain scenery. Continue to Tamerza, where beautiful landscapes and traditional village ruins reveal another side of Tunisia. Travel towards Sbeitla and discover the impressive Roman archaeological site of Sufetula, featuring remarkably preserved temples and ancient streets. Continue to Kairouan, one of the most important historic cities in the Islamic world. Check in and enjoy the evening.\n\nimmersive Activity: Visit a traditional pastry workshop to discover how Kairouan's famous Makroudh is prepared. Meet local artisans, learn about the ingredients and traditional techniques, and enjoy a tasting of freshly prepared pastries accompanied by Tunisian mint tea.\n\nOvernight: Kairouan – La Kasbah 5★ or similar"
      },
      {
        "id": "day-immersive-tunisia-7",
        "tour_id": "tour-immersive-tunisia",
        "day_number": 7,
        "title": "ISLAMIC HERITAGE & MEDITERRANEAN COAST - Kairouan – El Jem – Sousse",
        "body": "Discover Kairouan, Tunisia's historic spiritual and cultural heartland. Visit the Great Mosque of Kairouan, one of the most significant Islamic monuments in North Africa. Explore the historic Medina and its traditional streets. Continue to El Jem to visit its magnificent Roman amphitheatre, one of the best-preserved examples in the world. Travel to Sousse, a beautiful coastal city overlooking the Mediterranean.\n\nimmersive Activity: Discover local craftsmanship and the city's famous traditional carpets\n\nOvernight: Sousse – Marriott 5★ or similar"
      },
      {
        "id": "day-immersive-tunisia-8",
        "tour_id": "tour-immersive-tunisia",
        "day_number": 8,
        "title": "DEPARTURE - Sousse & Tunis Airport",
        "body": "Enjoy breakfast at the hotel. Depending on your flight schedule, enjoy some free time in Sousse. Private transfer to Tunis-Carthage International Airport. Departure and end of your Tunisian journey.\n\nThank you for choosing for Atlas Global Tours"
      }
    ],
    "departureRuns": [
      {
        "run": {
          "first": "2026-11-29",
          "count": 110,
          "everyDays": 7,
          "lengthDays": 7,
          "idPrefix": "dep-itu-"
        },
        "tour_id": "tour-immersive-tunisia",
        "price_cents": 360000,
        "deposit_cents": 72000,
        "capacity": 10,
        "seats_booked": 0,
        "status": "guaranteed",
        "created_at": "2026-11-23T00:00:00.000Z"
      }
    ],
    "single_supplement_cents": 60000,
    "single_supplement_percent": 17,
    "updated_at": "2026-11-23T00:00:00.000Z",
    "departure_days": "Every Sunday"
  },
  {
    "id": "tour-immersive-morocco",
    "slug": "immersive-morocco",
    "title": "Immersive Morocco Tour",
    "code": "IMO",
    "summary": "This 12-day journey through Morocco offers the perfect balance of culture, history and Experience of local Tastes. We don’t believe in ordinary travel — we believe in experiencing Morocco with all your senses. Taste the country through its rich culinary traditions, share stories and meals with welcoming locals, and exp",
    "description": "This 12-day journey through Morocco offers the perfect balance of culture, history and Experience of local Tastes. We don’t believe in ordinary travel — we believe in experiencing Morocco with all your senses. Taste the country through its rich culinary traditions, share stories and meals with welcoming locals, and explore the layers of history hidden in ancient medinas, kasbahs, and desert paths. This journey is designed to connect you with authentic flavors, genuine people, and the timeless heritage that makes Morocco unforgettable. Begin in Casablanca with the grand Hassan II Mosque before continuing to the capital city of Rabat, a UNESCO World Heritage site. Travel north into the Rif Mountains to explore the enchanting blue-washed medina of Chefchaouen, then head to Fes, Morocco’s spiritual heart, where the medieval medina of Fes el-Bali (UNESCO) comes alive with vibrant souks, tanneries, and Islamic architecture.\n\nThe adventure continues south through the Middle Atlas Mountains to Merzouga, where you’ll ride camels into the Sahara and spend a magical night in a desert camp under the stars. From there, journey through the dramatic landscapes of the Todra Gorge and the Dades Valley, visit the iconic fortified ksar of Ait Ben Haddou (UNESCO), and cross the High Atlas to arrive in lively Marrakech. End your trip with a guided exploration of its colorful medina, palaces, and the famous Jemaa el-Fnaa Square. This itinerary captures the essence of Morocco in just one week — from imperial cities to desert dreams.",
    "hero_image": "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-postiglioni-943541-scaled.jpg",
    "gallery": [
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-postiglioni-943541-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-taryn-elliott-3889986-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-taryn-elliott-3889827-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-salahkuro28-2960752-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-taryn-elliott-3889849-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-taryn-elliott-3889764-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-henrik-le-botos-1588507-3878114-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-taryn-elliott-4652060-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-taryn-elliott-3889829-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-ryutaro-5472524-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-taryn-elliott-4502964-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-ryutaro-5472522-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-taryn-elliott-3889825-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-taryn-elliott-4502970-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-mographe-30081999-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-khalil-moufadil-2147765969-30046120-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-mahmoud-ezzaoutane-2148330047-30039516-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-flaviophotart-28356797-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-mehdi-el-marouazi-884979055-20700637-scaled.jpg"
    ],
    "days": 12,
    "nights": 11,
    "price_cents": 500000,
    "deposit_cents": 100000,
    "currency": "USD",
    "min_pax": 1,
    "max_pax": 10,
    "difficulty": "Moderate",
    "themes": [
      "Imperial Cities",
      "Sahara Erg Chebbi",
      "Medinas & Souqs",
      "High Atlas Mountains"
    ],
    "region": "North Africa",
    "continent": "Africa",
    "place": "Morocco (Marrakech, Fes, Sahara)",
    "countries": [
      "Morocco"
    ],
    "includes": [
      "Compimentary Arrival transfer",
      "Daily Breakfast at Hotels",
      "Private transportation in an air-conditioned vehicle",
      "Officially licensed, English-speaking local guide",
      "Airport transfers on arrival (Casablanca)",
      "All Entrance fees",
      "Camel trek into the Sahara Desert (sunset ride)",
      "Overnight stay in a traditional desert camp with dinner & cultural experience"
    ],
    "excludes": [
      "International flights to/from Morocco",
      "Travel insurance (mandatory)",
      "Visa fees (if applicable)",
      "Tips for guides, drivers, and hotel staff"
    ],
    "adventure_level": 3,
    "culture_level": 5,
    "relaxation_level": 3,
    "is_featured": true,
    "is_published": true,
    "tour_type": "multi_day",
    "duration_hours": null,
    "meeting_point": "Hotel pickup or central meeting point",
    "activity_level": "Moderate",
    "travel_style": "Small Group Cultural Immersion",
    "best_time": "September – May",
    "meals_breakfasts": 11,
    "meals_lunches": 7,
    "meals_dinners": 6,
    "daysList": [
      {
        "id": "day-immersive-morocco-1",
        "tour_id": "immersive-morocco",
        "day_number": 1,
        "title": "Casablanca | Arrival & Coastal Elegance",
        "body": "Welcome to Casablanca. Today welcome meeting at 1 pm. Meet with your travel mates and your tour Leader/Guide. Visit the stunning Hassan II Mosque, stroll the Corniche, and enjoy a seaside welcome dinner featuring fresh Atlantic seafood and Moroccan wines. \n\n\n\nStay in Casablanca tonight."
      },
      {
        "id": "day-immersive-morocco-2",
        "tour_id": "immersive-morocco",
        "day_number": 2,
        "title": "Rabat | Royal Heritage",
        "body": "Travel to Rabat, Morocco’s refined capital. Discover the Kasbah of the Udayas, Hassan Tower, and Royal Palace gates. Enjoy a home-style lunch hosted by a local family and learn how to prepare traditional mint tea.\n\n\n\nOvernight in Rabat"
      },
      {
        "id": "day-immersive-morocco-3",
        "tour_id": "immersive-morocco",
        "day_number": 3,
        "title": "Chefchaouen | The Blue Pearl",
        "body": "Journey into the Rif Mountains to the enchanting blue-washed town. Wander painted alleyways, meet local artisans, and taste goat cheese, olives, and regional breads. Sunset photography from the Spanish Mosque hill.\n\n\n\nOvernight in Chefchaouen."
      },
      {
        "id": "day-immersive-morocco-4",
        "tour_id": "immersive-morocco",
        "day_number": 4,
        "title": "Fes | Spiritual & Culinary Heart",
        "body": "Morning free for last strolls and photos in Chefchaouen. Drive to Fes, Morocco’s spiritual and cultural heart.\n\n\n\nGuided walk through the medieval medina and tanneries\n\n\n\nOvernight in Fes."
      },
      {
        "id": "day-immersive-morocco-5",
        "tour_id": "immersive-morocco",
        "day_number": 5,
        "title": "Fes | Spiritual & Culinary Heart",
        "body": "Guided walking tour of Fes el-Bali Medina (UNESCO), the world’s largest car-free urban area.\n\n\n\nVisit a pottery cooperative and traditional mosaic workshop. Hands-on cooking class inside a riad: tagine, pastilla, and Moroccan salads. \n\n\n\nEvening Andalusian music performance. \n\n\n\nOvernight in Fes."
      },
      {
        "id": "day-immersive-morocco-6",
        "tour_id": "immersive-morocco",
        "day_number": 6,
        "title": "Midelt | Atlas Mountain Life",
        "body": "Cross cedar forests and Berber villages of the Middle Atlas. Stop to see wild Barbary macaques. In Midelt, enjoy a farm-to-table dinner with local Amazing hosts and learn about mountain traditions.\n\n\n\nOvernight in Midelt."
      },
      {
        "id": "day-immersive-morocco-7",
        "tour_id": "immersive-morocco",
        "day_number": 7,
        "title": "Merzouga & Sahara | Desert Immersion",
        "body": "Enter the golden dunes for a true Sahara experience. Ride camels across sunset sands, then arrive at a luxury desert camp. Dinner under the stars with live Gnawa drums and storytelling by nomads.\n\n\n\nOvernight in Sahara desert Camp"
      },
      {
        "id": "day-immersive-morocco-8",
        "tour_id": "immersive-morocco",
        "day_number": 8,
        "title": "Todra Gorge | Oasis Walks & Berber Encounters",
        "body": "Morning arrival through the palm groves of Tinghir, one of Morocco’s most beautiful desert oases. Guided walk along irrigation channels and mud-brick ksar villages.\n\n\n\nExplore Todra’s towering canyon walls, rising up to 300 meters. Lunch with a local Amazing family featuring fresh bread, olive oil, dates, and tagine.\n\n\n\nAfternoon option: light canyon hike or photography session capturing shifting desert light.\n\n\n\nOvernight in a boutique kasbah lodge near the gorge."
      },
      {
        "id": "day-immersive-morocco-9",
        "tour_id": "immersive-morocco",
        "day_number": 9,
        "title": "Dades Valley | Valleys, Kasbahs & Scenic Routes",
        "body": "Scenic drive along the “Road of a Thousand Kasbahs.” Visit rose-growing villages (seasonal harvest May–June) and women’s cooperatives producing rosewater.\n\n\n\nShort hike through rock formations known as the “Monkey Fingers.” Traditional lunch in a valley guesthouse overlooking dramatic red cliffs.\n\n\n\nCultural stop in a nomadic settlement to learn about desert survival traditions and tea rituals.\n\n\n\nSunset viewpoints over winding mountain roads and layered canyon landscapes."
      },
      {
        "id": "day-immersive-morocco-10",
        "tour_id": "immersive-morocco",
        "day_number": 10,
        "title": "Ait Benhaddou & Atlas Crossing",
        "body": "Travel the legendary Caravan Road. Stop at Ait Benhaddou, a UNESCO-listed earthen village famous for film sets. Cross the High Atlas Mountains with panoramic passes and tea stops.\n\n\n\nOvernight in Ait Benhaddou"
      },
      {
        "id": "day-immersive-morocco-11",
        "tour_id": "immersive-morocco",
        "day_number": 11,
        "title": "Marrakech | Red City Magic",
        "body": "Discover Marrakech’s palaces, gardens, and souks. Highlights include Bahia Palace, Majorelle Garden, and spice markets. Evening food tour through Jemaa el-Fnaa tasting street delicacies like snail soup, msemen, and fresh juices.\n\n\n\nOvernight in Marrakech"
      },
      {
        "id": "day-immersive-morocco-12",
        "tour_id": "immersive-morocco",
        "day_number": 12,
        "title": "Departure Day",
        "body": "As you embark on your journey home, may the memories you've gathered during our trip stay with you like treasures in your heart.\n\n\n\nSafe travels and may your path ahead be as enriching and joyful as your time here. Until we meet again, cherish the moments and carry a piece of Morocco's spirit with you wherever you go.\n\n\n\nFarewell and best wishes for your future adventures!\n\n\n\nWarm regards\n\n\n\nAGT GROUP LLC TEAM"
      }
    ],
    "departureRuns": [
      {
        "run": {
          "first": "2026-11-29",
          "count": 110,
          "everyDays": 7,
          "lengthDays": 11,
          "idPrefix": "dep-imo-"
        },
        "tour_id": "tour-immersive-morocco",
        "price_cents": 500000,
        "deposit_cents": 100000,
        "capacity": 10,
        "seats_booked": 0,
        "status": "guaranteed",
        "created_at": "2026-11-23T00:00:00.000Z"
      }
    ],
    "single_supplement_cents": 100000,
    "single_supplement_percent": 20,
    "updated_at": "2026-11-23T00:00:00.000Z",
    "departure_days": "Every Sunday"
  },
  {
    "id": "tour-immersive-balkans",
    "slug": "immersive-balkans",
    "title": "Immersive Balkans: From Budapest to Kotor",
    "code": "IBT",
    "summary": "Embark on an unforgettable journey through the heart of the Balkans, where history, culture, and natural beauty intertwine to create a truly remarkable travel experience.",
    "description": "Embark on an unforgettable journey through the heart of the Balkans, where history, culture, and natural beauty intertwine to create a truly remarkable travel experience.\n\nBegin in Budapest, Hungary’s grand capital, where the Danube River elegantly divides Buda and Pest. Admire the stunning Buda Castle, the iconic Parliament Building, and soak in the city’s vibrant atmosphere. Continue south to Pécs, a charming Hungarian gem known for its Roman ruins, Ottoman mosques, and Mediterranean flair.\n\nCross into Serbia and discover Belgrade, an energetic capital where the Kalemegdan Fortress offers sweeping river views and Skadarlija Street captures the city’s bohemian soul. Nature enthusiasts will be captivated by Tara National Park, a pristine landscape of mountains, forests, and wildlife.\n\nIn Sarajevo, experience a unique blend of East and West, exploring the city’s historic bazaar, the poignant Tunnel Museum, and streets steeped in resilience and culture. Travel onward to Mostar, famed for its elegant Stari Most bridge, where cobblestone alleys and riverside cafés create a timeless atmosphere.\n\nContinue your adventure along the Adriatic coast to Split, where Diocletian’s Palace forms the living heart of the city, before reaching Dubrovnik, the “Pearl of the Adriatic.” Stroll its medieval walls, enjoy panoramic sea views, and feel the charm of its UNESCO-listed Old Town.\n\nConclude your journey in Kotor, Montenegro, a peaceful bay town surrounded by dramatic mountains and centuries-old fortifications. With its blend of ancient history, scenic landscapes, and coastal serenity, Kotor provides the perfect finale to your Balkan adventure.",
    "hero_image": "https://oldsite.atlasglobaltours.com/wp-content/uploads/2022/03/philippines-2429845_1920.jpg",
    "gallery": [
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2022/03/philippines-2429845_1920.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/02/Dubrovnik_Croatia5.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/02/Dubrovnik_Croatia6.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/02/Dubrovnik_Croatia8.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/02/Dubrovnik_Croatia10.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/02/Dubrovnik_Croatia11.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/02/Dubrovnik_Croatia3.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/02/Mostar6Bosnia.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/02/Mostar3Bosnia.jpg"
    ],
    "days": 10,
    "nights": 9,
    "price_cents": 500000,
    "deposit_cents": 100000,
    "currency": "USD",
    "min_pax": 1,
    "max_pax": 10,
    "difficulty": "Moderate",
    "themes": [
      "Adriatic Bay of Kotor",
      "Sarajevo Old Town",
      "Mostar Bridge",
      "Budapest Danube"
    ],
    "region": "Balkans & Eastern Europe",
    "continent": "Europe",
    "place": "Balkans (Budapest, Belgrade, Sarajevo, Kotor)",
    "countries": [
      "Hungary",
      "Serbia",
      "Bosnia",
      "Montenegro",
      "Croatia"
    ],
    "includes": [
      "Accommodations :  Unique Boutique Hotels or Brand Hotels",
      "Meals : All Breakfasts",
      "Transportations : Private Mini Bus with A/C.",
      "Danube River Cruise in Budapest",
      "Tour Leader / Tour Guide : 5+ More Years Experience",
      "Entrance Fees : Sites Stated Above"
    ],
    "excludes": [
      "International Airfare",
      "Visa Charges",
      "Travel insurance",
      "Tips & Gestures",
      "Personal Expenses"
    ],
    "adventure_level": 3,
    "culture_level": 5,
    "relaxation_level": 3,
    "is_featured": true,
    "is_published": true,
    "tour_type": "multi_day",
    "duration_hours": null,
    "meeting_point": "Hotel pickup or central meeting point",
    "activity_level": "Moderate",
    "travel_style": "Small Group Cultural Immersion",
    "best_time": "May – October",
    "meals_breakfasts": 9,
    "meals_lunches": 6,
    "meals_dinners": 5,
    "daysList": [
      {
        "id": "day-immersive-balkans-1",
        "tour_id": "immersive-balkans",
        "day_number": 1,
        "title": "Budapest City - Exploring Old Town ( UNESCO )",
        "body": "Welcome to Budapest, Hungary’s captivating capital where history meets modern charm. Your welcome meeting is scheduled for 1:00 PM.\n\n\n\nIf time allows, visit the Hungarian Parliament Building, a stunning architectural icon — advance booking is recommended. Later, explore St. Stephen’s Basilica and climb to the dome for breathtaking city views.\n\n\n\nIn the evening, enjoy a Danube River cruise as Budapest lights up at night, followed by dinner at a local restaurant or Ruin Bar in the Jewish Quarter, such as Mazel Tov or Szimpla Kert. End the night with a leisurely stroll along the Danube promenade or experience the city’s vibrant nightlife."
      },
      {
        "id": "day-immersive-balkans-2",
        "tour_id": "immersive-balkans",
        "day_number": 2,
        "title": "PECS CITY - Explore old town ( UNESCO )",
        "body": "This morning, depart Budapest and enjoy a scenic 2.5-hour drive to Pécs, a charming Hungarian town rich in history and culture.\n\n\n\nBegin your exploration with a visit to the magnificent Pécs Cathedral, a masterpiece of Romanesque architecture. Continue to the Early Christian Necropolis, a UNESCO World Heritage Site, where you’ll uncover fascinating stories from the city’s ancient past.\n\n\n\nAfterward, enjoy a leisurely stroll through Pécs’ picturesque streets, filled with colorful buildings, local shops, and inviting cafés. In the evening, dine at a local restaurant along Kossuth Lajos Street, known for its warm atmosphere and delicious regional cuisine."
      },
      {
        "id": "day-immersive-balkans-3",
        "tour_id": "immersive-balkans",
        "day_number": 3,
        "title": "BELGRADE CITY - Explore old city",
        "body": "Begin your day with a guided walking tour, Where the heart of Belgrade will unfold before you. Stroll through the bustling Republic Square, where history and culture converge, and wander along Knez Mihailova Street, the city's vibrant pedestrian thoroughfare. Let the charm of the city lead you to the peaceful Kalemegdan Park, perched above the meeting of the Danube and Sava Rivers. Here, in the shadow of the Belgrade Fortress, you'll witness stunning views that tell tales of centuries past.\n\n\n\nAs evening falls, immerse yourself in the atmosphere of Skadarska Street, Belgrade's bohemian heart, where traditional restaurants serve up authentic Serbian cuisine, and the air is thick with the hum of folk music. Here, among the cobblestone streets and colorful facades, you’ll join your group for a warm and welcoming dinner, embracing the city's rich culinary heritage in one of its most iconic quarters."
      },
      {
        "id": "day-immersive-balkans-4",
        "tour_id": "immersive-balkans",
        "day_number": 4,
        "title": "TARA NAT. PARK - Hiking Day",
        "body": "Depart Belgrade and travel toward the breathtaking Tara National Park, a natural gem in western Serbia. Known for its dense forests, dramatic canyons, and serene lakes, Tara offers a peaceful escape into nature.\n\n\n\nUpon arrival, explore scenic viewpoints such as Banjska Stena, where sweeping vistas overlook the Drina River and surrounding mountains. Enjoy a leisurely hike through pine-scented trails, keeping an eye out for local wildlife, including deer and eagles.\n\n\n\nIn the evening, relax at your mountain lodge, surrounded by tranquil landscapes. Savor a hearty local dinner, and unwind under the starry sky—a perfect end to a day immersed in nature’s beauty."
      },
      {
        "id": "day-immersive-balkans-5",
        "tour_id": "immersive-balkans",
        "day_number": 5,
        "title": "SARAJEVO CITY - Visit Sokulu Bridge ( UNESCO )",
        "body": "Today, journey to Sarajevo, a city where history and culture converge in remarkable harmony. On the way, stop in Višegrad to see the Sokulu (Mehmed Paša Sokolović) Bridge, a 16th-century Ottoman bridge over the Drina and a UNESCO World Heritage Site. In Sarajevo, as you stroll through the cobblestone streets of the Old Town (Baščaršija), feel the city’s vibrant spirit and timeless charm.\n\n\n\nVisit the Latin Bridge, the historic site that marked the beginning of World War I, and take a moment to reflect on the events that shaped the 20th century. Continue exploring Sarajevo’s unique architectural blend—mosques, synagogues, and churches standing side by side—symbolizing centuries of coexistence and resilience.\n\n\n\nEnjoy free time to savor Bosnian coffee or taste local delicacies like ćevapi before gathering for a cozy evening in this unforgettable city."
      },
      {
        "id": "day-immersive-balkans-6",
        "tour_id": "immersive-balkans",
        "day_number": 6,
        "title": "Sarajevo to the Adriatic Coast via Mostar",
        "body": "Today, we travel toward the shimmering Adriatic coast, stopping in the heart of Herzegovina to explore the enchanting city of Mostar. As you wander through the Old Town, its cobblestone streets and Ottoman architecture transport you back in time.\n\n\n\nPause at the Stari Most (Old Bridge)—Mostar’s crown jewel—an elegant arch spanning the emerald Neretva River, symbolizing unity and resilience through the centuries. Stroll through the vibrant čaršija (market), where local artisans display their crafts and the aroma of freshly brewed coffee fills the air.\n\n\n\nTake time to enjoy a traditional Bosnian meal at a riverside café, watching the reflection of the bridge dance on the water. With its blend of history, culture, and scenic beauty, Mostar offers an unforgettable glimpse into the soul of the Balkans."
      },
      {
        "id": "day-immersive-balkans-7",
        "tour_id": "immersive-balkans",
        "day_number": 7,
        "title": "SPLIT CITY - The Pearl of the Dalmatian Coast",
        "body": "Today, embark on a guided tour of the magnificent Diocletian’s Palace, a UNESCO World Heritage Site and one of Europe’s most remarkable Roman landmarks. Constructed from the gleaming white stone of Brač Island, this imperial residence stands as a lasting symbol of ancient grandeur and craftsmanship.\n\n\n\nAfter your tour, enjoy leisure time to explore Split’s enchanting streets, where history and coastal charm intertwine. Stroll along the lively Riva promenade, discover hidden courtyards, or relax at a seaside café as you take in the timeless beauty of this Adriatic treasure."
      },
      {
        "id": "day-immersive-balkans-8",
        "tour_id": "immersive-balkans",
        "day_number": 8,
        "title": "DUBROVNIK CITY - The Jewel of the Adriatic",
        "body": "Enclosed by majestic stone walls and crowned with a sea of terracotta rooftops, this UNESCO World Heritage city radiates timeless charm and cinematic beauty—famously known as “King’s Landing.”\n\n\n\nThe descent from the mountains offers breathtaking views of the Adriatic, setting the tone for an unforgettable day. Begin with a guided walking tour of the Old Town, where every cobblestone whispers a story of centuries past. Explore its narrow alleyways, walk along the ancient city walls, and take in sweeping vistas of sea and sky. Later, enjoy fresh seafood at a local tavern, or take a refreshing dip in Dubrovnik’s crystal-clear waters—a perfect blend of history, culture, and coastal serenity."
      },
      {
        "id": "day-immersive-balkans-9",
        "tour_id": "immersive-balkans",
        "day_number": 9,
        "title": "KOTOR CITY - The Timeless Beauty of Kotor",
        "body": "Arrive in Kotor after a scenic drive through Montenegro’s lush landscapes. Nestled between dramatic mountains and a sparkling bay, this hidden gem enchants with its ancient citadel and charming, winding streets.\n\n\n\nJoin your expert guide for a walking tour of the Old Town, where centuries of history come alive. Afterwards, enjoy free time to explore Kotor at your own pace—wander its narrow alleys, relax in rustic cafés, and soak in the breathtaking coastal views."
      },
      {
        "id": "day-immersive-balkans-10",
        "tour_id": "immersive-balkans",
        "day_number": 10,
        "title": "Departure Day - Farewell from the Balkans",
        "body": "As your journey comes to an end, may the memories you’ve created throughout the Balkans remain with you as treasured keepsakes of history, culture, and breathtaking landscapes.\n\n\n\nWe wish you safe travels and hope your path ahead is as enriching and joyful as your time spent exploring these remarkable destinations. Until we meet again, carry the spirit of the Balkans with you, wherever your adventures take you.\n\n\n\nFarewell and best wishes for all your future journeys!"
      }
    ],
    "departureRuns": [
      {
        "run": {
          "first": "2026-11-29",
          "count": 110,
          "everyDays": 7,
          "lengthDays": 9,
          "idPrefix": "dep-ibt-"
        },
        "tour_id": "tour-immersive-balkans",
        "price_cents": 500000,
        "deposit_cents": 100000,
        "capacity": 10,
        "seats_booked": 0,
        "status": "guaranteed",
        "created_at": "2026-11-23T00:00:00.000Z"
      }
    ],
    "single_supplement_cents": 100000,
    "single_supplement_percent": 20,
    "updated_at": "2026-11-23T00:00:00.000Z",
    "departure_days": "Every Sunday"
  },
  {
    "id": "tour-immersive-georgia-armenia-azarbaijan",
    "slug": "immersive-georgia-armenia-azerbaijan",
    "title": "Immersive Georgia, Armenia & Azerbaijan",
    "code": "GAA",
    "summary": "Embark on an unforgettable tour of Armenia & Georgia & Azerbaijan, where ancient history meets stunning landscapes. From the towering peaks of the Caucasus Mountains to the vibrant streets of Tbilisi and Yerevan, this journey will immerse you in the rich cultural tapestry of both countries.",
    "description": "Embark on an unforgettable tour of Armenia & Georgia & Azerbaijan, where ancient history meets stunning landscapes. From the towering peaks of the Caucasus Mountains to the vibrant streets of Tbilisi and Yerevan, this journey will immerse you in the rich cultural tapestry of both countries.e ancient monasteries of Armenia and the wine region of Kakheti in Georgia, savoring each moment as you delve into the local traditions.\n\nOne of the most delightful aspects of your tour will be the chance to indulge in the diverse and mouthwatering cuisines of Armenia and Georgia. Sample Armenian specialties like khorovats (grilled meats) and dolma (stuffed grape leaves), paired with rich, full-bodied wines. In Georgia, don’t miss out on traditional dishes such as khachapuri (cheese-filled bread) and khinkali (dumplings). Food is not just sustenance here; it’s a celebration of hospitality and culture, making every meal a memorable experience.\nWhether you're enjoying a home-cooked meal in a local guesthouse or dining at a charming restaurant with sweeping views, the culinary journey will be a highlight of your adventure. Pack your appetite and prepare for a feast that reflects the heart and soul of these remarkable countries!\n\nDay 1  - Yerevan City ( Genocide Memorial - History Museum - Yerevan Brandy Factory )\n\nDay 2 - Yerevan City ( Garni Temple - Zvartnots site - Geghard church ) 2 UNESCO\n\nDay 3 - Haghpat City ( Lake Sevan - Haghpat & Sanahin Monasteries ) UNESCO\n\nDay 4 - Kakheti City ( Vineyard & Winery visit )\n\nDay 5 - Tbilisi City ( Wine & Vineyards )\n\nDay 6 - Tbilisi City ( Cable-Car Ride - Narikala Fortress - Sulfur Bath, Jvari Monastery - Svetitskhoveli Cathedral ) UNESCO\n\nDay 7 - Kazbegi Mountain ( Kazbegi and High Peaks of Caucasus Mountain Range )\n\nDay 8 - Baku City ( Gori & Birthplace of Stalin & Uplistsikhe )\n\nDay 9 - Baku City ( Walled city of Baku with the Shirvanshah's palace and Maiden Tower ) UNESCO\n\nDay 10 - Departure Day",
    "hero_image": "https://oldsite.atlasglobaltours.com/wp-content/uploads/2022/03/85939147-b912-4ee3-a608-e2835d4b8df0.webp",
    "gallery": [
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2022/03/85939147-b912-4ee3-a608-e2835d4b8df0.webp",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-niksenges-3559972-2-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-tomas-malik-793526-2990848-2-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-orlovamaria-4916521-2-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-orlovamaria-4916524-2-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-julia-volk-5273004-2-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-hatice-baran-153179658-20335180-2-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-marina-m-8349009-2-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/02/Monastery-of-Haghpat5Armenia.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/02/Monastery-of-HaghpatArmenia.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/02/Monastery-of-Haghpat2Armenia.jpg"
    ],
    "days": 10,
    "nights": 9,
    "price_cents": 500000,
    "deposit_cents": 100000,
    "currency": "USD",
    "min_pax": 1,
    "max_pax": 10,
    "difficulty": "Moderate",
    "themes": [
      "Ancient Monasteries",
      "Cradle of Wine",
      "Caspian to Black Sea",
      "High Caucasus Peaks"
    ],
    "region": "The Caucasus",
    "continent": "Asia",
    "place": "Caucasus (Tbilisi, Yerevan, Baku)",
    "countries": [
      "Georgia",
      "Armenia",
      "Azerbaijan"
    ],
    "includes": [
      "Pick-up Complimentary service from Airport to Hotel (in our own vehicle)",
      "Accommodations : Unique Boutique Hotels or Brand Hotels",
      "Meals : All Breakfasts & 3 Dinners",
      "Transportations : Private Mini Bus With A/C.",
      "Flight from Tbilisi to Baku",
      "Officially licensed local guide with 5+ years of experience",
      "Cooking Class",
      "Entrance Fees : Sites Stated Above"
    ],
    "excludes": [
      "International Airfare",
      "Visa Charges",
      "Travel insurance",
      "Personal Expenses such as shopping, bar bills, hot shower, telephone, laundry, titbits etc",
      "Tips & Gestures",
      "Flights not stated above"
    ],
    "adventure_level": 3,
    "culture_level": 5,
    "relaxation_level": 3,
    "is_featured": true,
    "is_published": true,
    "tour_type": "multi_day",
    "duration_hours": null,
    "meeting_point": "Hotel pickup or central meeting point",
    "activity_level": "Moderate",
    "travel_style": "Small Group Cultural Immersion",
    "best_time": "May – June & September – October",
    "meals_breakfasts": 9,
    "meals_lunches": 0,
    "meals_dinners": 3,
    "daysList": [
      {
        "id": "day-immersive-georgia-armenia-azarbaijan-1",
        "tour_id": "tour-immersive-georgia-armenia-azarbaijan",
        "day_number": 1,
        "title": "YEREVAN CITY - Exploring the Capital",
        "body": "Welcome to the capital of Armenia. Experience the warmth of Armenia's hospitality and enjoy your Free Arrival transfer. This Afternoon we have a welcome meeting at 1 pm  where you will meet with your Tour Leader and Travel Mates. After welcome meeting explore the Genocide Memorial Museum and History Museum of Armenia.\n\nThis evening you can join an optional traditional Armenian dinner, at your own expense.  Immerse yourself in the rich heritage of Armenian brandy, a cherished part of the country’s social and culinary life since 1887. It’s a perfect way to experience the essence of Armenian tradition and craftsmanship!\n\nDriving Time\n\n30 min.\n\ninclusions\n\nGenocide Memorial - Visit\n\nHistory Museum of Armenia\n\nYerevan Brandy Factory - visit\n\nMeals\n\nBreakfast ( included )\n\nDinner ( optional )\n\nHotel\n\nArmenia Marriott Hotel Yerevan or Similar"
      },
      {
        "id": "day-immersive-georgia-armenia-azarbaijan-2",
        "tour_id": "tour-immersive-georgia-armenia-azarbaijan",
        "day_number": 2,
        "title": "YEREVAN CITY - ZVARTNOTS SITE & MONASTERY GEGHARD ( UNESCO )",
        "body": "Embark on a scenic drive to Echmiadzin, home to the renowned Echmiadzin Cathedral, one of the world’s oldest Christian churches, built in 301 AD. It is a UNESCO World Heritage Site. Enjoy the serene surroundings and learn about Armenia’s spiritual heritage in this beautiful, historic city. After a short drive ,  Delight in a visit to the stunning Roman temple of Garni, dedicated to the sun god Mithra. This remarkable site is one of the last surviving pagan structures in Armenia, offering a glimpse into ancient history and Archaeological site of Zvartnots waits for you.\n\nJoin a cooking class today, then enjoy a warm meal with a local family in Kond. Savor Armenia's famous lavash bread, freshly baked and shared in a cozy, inviting atmosphere. It's a wonderful opportunity to connect with the heart of Armenian culture and hospitality!\n\ninclusions\n\nCooking Class\n\nGarni Temple\n\nCathedral and Churches of Echmiadzin and the Archaeological site of Zvartnots ( UNESCO ) - Visit\n\nMonastery of Geghard and Upper Azat Valley ( UNESCO ) - Visit\n\nHotel\n\nArmenia Marriott Hotel Yerevan or Similar\n\nDriving Time\n\n3 hours\n\nMeals\n\nBreakfast & Dinner with Local Armenian family ( included )"
      },
      {
        "id": "day-immersive-georgia-armenia-azarbaijan-3",
        "tour_id": "tour-immersive-georgia-armenia-azarbaijan",
        "day_number": 3,
        "title": "HAGHPAT CITY - Monasteries of Haghpat and Sanahin ( UNESCO )",
        "body": "Today, venture to the stunning shores of Lake Sevan, the largest lake in the Caucasus region. Along the way, visit picturesque monasteries that offer insights into the rich history of the area. Enjoy the breathtaking scenery and the serene atmosphere as you delve into the cultural heritage of this remarkable region!\n\nOn your way to Haghpat, visit two iconic monasteries founded by King Ashot I in 874 AD. These sites served as both pilgrimage destinations and places of exile for disgraced Armenian noblemen. Continue your drive to the charming, forested town of Dilijan. Finally, venture into the heart of the forest to uncover the enchanting Haghartsin Monastery\n\nJoin a welcoming Molokan family for a delightful dinner, where you'll get to immerse yourself in their unique beliefs and traditions. Savor delicious Russian-influenced dishes, including hearty borscht, flavorful pirozhki (savory pies), and warm tea served from a traditional samovar. It’s a wonderful opportunity to connect, share stories, and experience the rich flavors of their culinary heritage!\n\nHotel\n\nTufenkian Avan Dzoraget Hotel\n\ninclusions\n\nLake Sevan - visit\n\nMonasteries of Haghpat and Sanahin ( UNESCO )\n\nMeals\n\nBreakfast & Local Dinner ( included )\n\nDriving Time\n\n3 hours 30 min."
      },
      {
        "id": "day-immersive-georgia-armenia-azarbaijan-4",
        "tour_id": "tour-immersive-georgia-armenia-azarbaijan",
        "day_number": 4,
        "title": "KAKHETI CITY - Wine & Vineyards",
        "body": "Start your day with a delightful breakfast at the hotel, featuring local produce and homemade specialties. Take a guided tour of the vineyard and winery at Chateau Artwine. Learn about their winemaking process and the unique qvevri method.\n\nHead to the nearby town of Telavi (about 30 minutes). Enjoy a meal at a nearby restaurant. Try traditional dishes like khachapuri or khinkali paired with local wines. Wander through the vibrant market, where you can sample local cheeses, bread, and fruits. Head back and unwind at the chateau. Enjoy a relaxing dinner at the hotel, sampling more local dishes and paired wines. If the sky is clear, take some time to stargaze from the terrace, as the region is known for its beautiful night skies.\n\nHotel\n\nChateau Artwine or similar\n\nDriving Time\n\n4 hours\n\nMeal\n\nBreakfast ( included )\n\ninclusions\n\nVineyard and winery - Guided Tour"
      },
      {
        "id": "day-immersive-georgia-armenia-azarbaijan-5",
        "tour_id": "tour-immersive-georgia-armenia-azarbaijan",
        "day_number": 5,
        "title": "KAKHETI CITY - Wine & Vineyards",
        "body": "After a delightful breakfast at the hotel, Drive to the charming town of Sighnaghi (about 1 hour ). Enjoy a tasting session at this renowned winery, known for its organic wines.  Explore the cobblestone streets, art galleries, and enjoy panoramic views of the Alazani Valley. Head back and unwind at the chateau.\n\nHotel\n\nChateau Artwine or similar\n\nDriving Time\n\n2 hours\n\ninclusions\n\nWine Tasting at Pheasant’s Tears\n\nMeal\n\nBreakfast ( included )"
      },
      {
        "id": "day-immersive-georgia-armenia-azarbaijan-6",
        "tour_id": "tour-immersive-georgia-armenia-azarbaijan",
        "day_number": 6,
        "title": "TBILISI CITY - Old Town & Mtskheta ( UNESCO )",
        "body": "Today we are heading to the capital of Georgia. It will take 2 hours 30 min. with stunning views. This afternoon embark on a sightseeing tour of Tbilisi with a local guide. Wander through the charming streets of Old Tbilisi. Don’t miss the colorful balconies and unique architecture. Enjoy a scenic cable car ride from Rike Park up to Narikala Fortress, where you can soak in breathtaking views of Tbilisi. After exploring the fortress, make your way down to the sulfur baths, nestled in the historic district, where the thermal springs that give the city its name await you. It’s a perfect blend of stunning sights and relaxation!\n\nToday also includes Mtskheta, the old capital, just 20 km from Tbilisi. Visit Jvari Monastery, a 6th-century church on a hilltop above the confluence of the Aragvi and Mtkvari rivers, and Svetitskhoveli Cathedral, a UNESCO World Heritage Site.\n\nHotel\n\nCourtyard Tbilisi Marriott hotel or similar\n\ninclusions\n\nOld Tbilisi - visit\n\nCable Car Ride\n\nNarikala Fortress - visit\n\nSulfur Baths\n\nHistorical monuments of Mtskheta ( UNESCO )\n\nDriving Time\n\n3 hours 30 min\n\nMeals\n\nBreakfast ( included )"
      },
      {
        "id": "day-immersive-georgia-armenia-azarbaijan-7",
        "tour_id": "tour-immersive-georgia-armenia-azarbaijan",
        "day_number": 7,
        "title": "KAZBEGI - High Peaks of the Caucasus",
        "body": "Today leave Tbilisi for Kazbegi, following the Georgian Military Road north into the high Caucasus. The road climbs through mountain valleys and over the pass at Gudauri before reaching Kazbegi, beneath the snow-capped peak of Mount Kazbek.\n\nVisit Gergeti Trinity Church, a 14th-century church on a hilltop high above the town, with views of Mount Kazbek on a clear day.\n\nSpend the rest of the day among some of the highest peaks of the Caucasus Mountain Range, and stay overnight in the Kazbegi region.\n\nHotel\n\nHotel in the Kazbegi region\n\nMeals\n\nBreakfast ( included )\n\nDriving Time\n\n3 hours\n\ninclusions\n\nGergeti Trinity Church - visit\n\nKazbegi and the high Caucasus"
      },
      {
        "id": "day-immersive-georgia-armenia-azarbaijan-8",
        "tour_id": "tour-immersive-georgia-armenia-azarbaijan",
        "day_number": 8,
        "title": "BAKU CITY - Gori & Birthplace of Stalin & Uplistsikhe",
        "body": "Today we have early departure from the Kazbegi region to Gori. Visit the Stalin Museum and Uplistsikhe, an unusual cave town dating back to 1st millennium BC.\n\nWe have a late 1 hour flight to BAKU today. We check-in to our hotel and having rest and get ready for an amazing day in Capital city of Azerbaijan tomorrow.\n\nHotel\n\nSheraton Baku Intourist or Similar\n\nMeal\n\nBreakfast ( included )\n\ninclusions\n\nGori - Stalin Museum visit\n\nCave Town Visit\n\nTransportation\n\n1 hour Flight ( included )"
      },
      {
        "id": "day-immersive-georgia-armenia-azarbaijan-9",
        "tour_id": "tour-immersive-georgia-armenia-azarbaijan",
        "day_number": 9,
        "title": "BAKU CITY - Walled city of Baku with the Shirvanshah's palace and Maiden Tower",
        "body": "Explore the old town of Baku, called Icherisheher. In the afternoon explore Absheron Peninsula; visit Ateshgah - fire worshipper's temple and Burning Mountain - Yanar Dagh. Walled city of Baku with the Shirvanshah's palace and Maiden Tower.\n\nHotel\n\nSheraton Baku Intourist or Similar\n\nMeal\n\nBreakfast ( included )\n\nFarewell Dinner ( included )"
      },
      {
        "id": "day-immersive-georgia-armenia-azarbaijan-10",
        "tour_id": "tour-immersive-georgia-armenia-azarbaijan",
        "day_number": 10,
        "title": "DEPARTURE DAY",
        "body": "As you embark on your journey home, may the memories you've gathered during our trip stay with you like treasures in your heart.\n\nSafe travels and may your path ahead be as enriching and joyful as your time here. Until we meet again, cherish the moments and carry a piece of GEORGIA & ARMENIA's spirit with you wherever you go.\n\nFarewell and best wishes for your future adventures!\n\nWarm regards\n\nAGT GROUP LLC TEAM"
      }
    ],
    "departureRuns": [
      {
        "run": {
          "first": "2026-11-29",
          "count": 110,
          "everyDays": 7,
          "lengthDays": 9,
          "idPrefix": "dep-agtimme-"
        },
        "tour_id": "tour-immersive-georgia-armenia-azarbaijan",
        "price_cents": 500000,
        "deposit_cents": 100000,
        "capacity": 10,
        "seats_booked": 0,
        "status": "guaranteed",
        "created_at": "2026-11-23T00:00:00.000Z"
      }
    ],
    "single_supplement_cents": 100000,
    "single_supplement_percent": 20,
    "updated_at": "2026-11-23T00:00:00.000Z",
    "departure_days": "Every Sunday"
  },
  {
    "id": "tour-immersive-egypt",
    "slug": "immersive-egypt",
    "title": "Immersive Egypt Tour: A Luxury Journey Through Ancient Wonders",
    "code": "IEG",
    "summary": "Begin your journey in Cairo, the bustling capital where ancient history and modern life intertwine. Stand in awe before the Great Pyramids of Giza and the enigmatic Sphinx, marvels of engineering that have captivated travelers for millennia. Explore Historic Cairo and wander through the Grand Egyptian Museum, home to the golden treasures of Tutankhamun and countless artifacts from Egypt’s illustrious past.",
    "description": "Welcome to Egypt – Land of Timeless Wonders\n\nBegin your journey in Cairo, the bustling capital where ancient history and modern life intertwine. Stand in awe before the Great Pyramids of Giza and the enigmatic Sphinx, marvels of engineering that have captivated travelers for millennia. Explore Historic Cairo and wander through the Grand Egyptian Museum, home to the golden treasures of Tutankhamun and countless artifacts from Egypt’s illustrious past.\n\nTravel south to Aswan, where the tranquil waters of Lake Nasser cradle the ancient Temple of Philae, and the rich Nubian culture adds vibrant color to the landscape. Embark on a Nile River cruise, a journey along a river of legends, where each day unveils new vistas and echoes of ancient civilizations.\n\nVisit Abu Simbel, where the colossal statues of Ramses II stand guard over the desert sands, and explore the unique Kom Ombo Temple, a rare dual sanctuary dedicated to the crocodile god Sobek and the falcon god Haroeris. On the West Bank of Luxor, discover the Valley of the Kings, one of the richest archaeological sites in the world, along with the striking Temple of Queen Hatshepsut and the iconic Colossi of Memnon.\n\nConclude your adventure in Hurghada, a coastal paradise on the Red Sea, perfect for Boat Trip snorkeling, swimming or simply relaxing under the sun. With its pristine beaches, vibrant marine life, and excellent dining, Hurghada offers the ideal balance of adventure, culture, and leisure.",
    "hero_image": "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-thais-cordeiro-2213281-3873663-scaled.jpg",
    "gallery": [
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-thais-cordeiro-2213281-3873663-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-pixabay-33571.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-davidmceachan-71241-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-pixabay-262780.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-simon73-931881-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-davidmceachan-91409-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-ozgomz-1755390-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-alexazabache-3185480-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-alexazabache-3243027-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-alexazabache-3214972-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-taryn-elliott-3889891-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-padrinan-2076370-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-taryn-elliott-3889908-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-taryn-elliott-3889909-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-alexazabache-3214970-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-yasmine-qasem-1054896-2034684-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-frans-van-heerden-201846-631339-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-alexazabache-3723031-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-ozgomz-7566888-scaled.jpg"
    ],
    "days": 9,
    "nights": 8,
    "price_cents": 550000,
    "deposit_cents": 110000,
    "currency": "USD",
    "min_pax": 1,
    "max_pax": 10,
    "difficulty": "Moderate",
    "themes": [
      "Giza Pyramids",
      "Valley of the Kings",
      "Karnak & Luxor",
      "Nile River Cruise"
    ],
    "region": "North Africa",
    "continent": "Africa",
    "place": "Egypt (Cairo, Luxor, Aswan, Nile)",
    "countries": [
      "Egypt"
    ],
    "includes": [
      "Complimentary arrival transfer",
      "Unique Boutique Hotels or Brand Hotels",
      "All Breakfasts & Some Lunches & Some Dinners",
      "Welcome Dinner in Cairo",
      "Entrance Fees",
      "Licensed Tour Guide",
      "Private Mini Bus with A/C.",
      "Domestic Flights: Cairo to Aswan and Hurghada to Cairo",
      "Luxury River Cruise"
    ],
    "excludes": [
      "International Airfare",
      "Visa Charges",
      "Hot air balloon ride in Luxor (optional, at extra cost)",
      "Travel insurance",
      "Personal Expenses such as shopping, bar bills, hot shower, telephone, laundry, titbits etc",
      "Tips & Gestures"
    ],
    "adventure_level": 3,
    "culture_level": 5,
    "relaxation_level": 3,
    "is_featured": true,
    "is_published": true,
    "tour_type": "multi_day",
    "duration_hours": null,
    "meeting_point": "Hotel pickup or central meeting point",
    "activity_level": "Moderate",
    "travel_style": "Small Group Cultural Immersion",
    "best_time": "October – April",
    "meals_breakfasts": 8,
    "meals_lunches": 5,
    "meals_dinners": 4,
    "daysList": [
      {
        "id": "day-immersive-egypt-1",
        "tour_id": "immersive-egypt",
        "day_number": 1,
        "title": "Ahlan Wa Sahlan – Welcome to Egypt!",
        "body": "Ahlan wa Sahlan! Welcome to Cairo, the vibrant capital of Egypt. Upon arrival at Cairo International Airport, please look for our Atlas Global Tours sign — our representative will greet you and provide your complimentary transfer to the hotel.\n\n\nAt 6:00 pm, join your Tour Leader and fellow travelers for a welcome meeting, where you’ll receive important information about your upcoming journey.\n\n\nYour Tour Leader will introduce you to the city with a short orientation walk. Afterwards, join the group for a welcome dinner at a traditional Egyptian restaurant — a perfect opportunity to enjoy local flavors and get to know your travel companions.\nMeal : Welcome dinner Included\nOvernight : Ramses Hilton hotel Cairo or Similar"
      },
      {
        "id": "day-immersive-egypt-2",
        "tour_id": "immersive-egypt",
        "day_number": 2,
        "title": "Grand Egyptian Museum & Cooking Class",
        "body": "Good morning, Great Adventurer ! After a delicious breakfast, begin your day with a visit to one of the world’s most iconic sites — the Great Pyramids of Cheops, Chephren, and Mykerinus one of the Seven Wonders of the Ancient World, and the mysterious Sphinx and Valley Temple of King Khafre. \n\n\n\nContinue your journey through Egypt’s fascinating past at the Grand Egyptian Museum, home to an unparalleled collection of ancient artifacts. Discover the treasures of Tutankhamun, including his legendary golden mask, and gain a deeper appreciation for the artistry and achievements of ancient Egyptian civilization.\n\n\n\nHistoric Cairo is also part of your time in the city. Your Tour Leader will choose the best moment for it during your stay.\n\n\n\nToday, you will discover the rich flavors of Egyptian cuisine with a local family. Enjoy a hands-on and authentic culinary experience, learn traditional recipes, and share a delicious homemade meal together. It will be an unforgettable cultural experience and a wonderful opportunity to connect with local life.\n\n\n\nMeal : Breakfast & Cooking Class\n\n\n\nOvernight : Ramses Hilton Hotel Cairo or Similar"
      },
      {
        "id": "day-immersive-egypt-3",
        "tour_id": "immersive-egypt",
        "day_number": 3,
        "title": "NILE CRUISE - Morning Flight to Aswan",
        "body": "After a short morning flight from Cairo to Aswan, you will arrive and transfer to your Nile cruise, where you will check in before lunch.\n\n\n\nFollowing lunch on board, begin immersing yourself in the rich culture of Aswan. Visit the beautiful Philae Temple. In the evening, enjoy a welcome reception cocktail followed by dinner on board.\n\n\n\nMeals : Breakfast , Lunch , Dinner\n\n\n\nAccommodation : LUXURY DAHABIA BOAT"
      },
      {
        "id": "day-immersive-egypt-4",
        "tour_id": "immersive-egypt",
        "day_number": 4,
        "title": "NILE CRUISE - Abu Simbel Temple",
        "body": "Today we depart at 4:30 am to the Sun Temple of Ramses II at Abu Simbel Temples, along with the temple dedicated to his beloved queen, Nefertari. We will spend approximately 2 hours and drive back to your boat. We will be back at around 2 pm.   \n\n\n\nThese extraordinary monuments, originally discovered in 1813 beneath the desert sands, were meticulously relocated in the 1960s by the Egyptian government in collaboration with UNESCO to protect them from the rising waters of the Nile. The grand temple stands as a powerful symbol of Ramesses II’s legacy, its walls adorned with detailed reliefs depicting his victory at the Battle of Kadesh. Nearby, the smaller yet equally captivating temple honors Queen Nefertari, celebrated for her beauty and importance, and stands as a remarkable tribute to royal devotion.\n\n\n\nMeals : Breakfast , Lunch , dinner\n\n\n\nAccommodation : LUXURY DAHABIA BOAT"
      },
      {
        "id": "day-immersive-egypt-5",
        "tour_id": "immersive-egypt",
        "day_number": 5,
        "title": "NILE CRUISE - Kom Ombo and Edfu Temples",
        "body": "Start your day with a delicious breakfast on board, then set sail to Kom Ombo Temple to explore the unique double temple dedicated to the gods Sobek and Haroeris. Later, sail onward to Edfu, home to one of the best-preserved cult temples in Egypt, the magnificent Temple of Horus. \n\n\n\nMeals : Breakfast, Lunch and Dinner\n\n\n\nAccommodation : LUXURY DAHABIA BOAT"
      },
      {
        "id": "day-immersive-egypt-6",
        "tour_id": "immersive-egypt",
        "day_number": 6,
        "title": "NILE CRUISE -  Karnak Temple",
        "body": "After breakfast, explore Luxor on both sides of the Nile: the legendary West Bank and, on the East Bank, the grand Karnak Temple Complex. \n\n\n\nAccommodation : LUXURY DAHABIA BOAT\n\n\n\nMeal : Breakfast - Lunch - Dinner"
      },
      {
        "id": "day-immersive-egypt-7",
        "tour_id": "immersive-egypt",
        "day_number": 7,
        "title": "Valley of the Kings & Drive to Hurghada",
        "body": "Early risers can add an optional hot air balloon ride over the West Bank of Luxor (not included in the tour price), drifting above the Nile and the ancient monuments as the desert landscape glows in the early morning light.\n\n\n\nVisit the famous Valley of the Kings, the royal burial ground where more than 60 pharaohs of ancient Egypt were laid to rest in tombs carved deep into the desert cliffs. On the West Bank, also see the Temple of Queen Hatshepsut and the Colossi of Memnon.\n\n\n\nToday we have a 4-hour drive to Hurghada.\n\n\n\nAccommodation : Hurghada Marriott Beach Resort or Similar"
      },
      {
        "id": "day-immersive-egypt-8",
        "tour_id": "immersive-egypt",
        "day_number": 8,
        "title": "Hurghada - Full Day Boat Trip",
        "body": "Begin your day with a delightful breakfast at the hotel, featuring a selection of Egyptian specialties and international favorites. Then, set out for a full-day boat trip to some of Hurghada’s most beautiful snorkeling and diving spots, such as Giftun Island or Dolphin Reef. Immerse yourself in the crystal-clear waters of the Red Sea, discovering vibrant coral reefs and colorful marine life.\n\n\n\nAccommodation : Marriott Hotel or Similar"
      },
      {
        "id": "day-immersive-egypt-9",
        "tour_id": "immersive-egypt",
        "day_number": 9,
        "title": "Tour Ends in Cairo Airport",
        "body": "This Morning we fly back to Cairo international Airport and Tour Ends where it started.\n\n\n\nWe hope you enjoyed every moment of Egypt Adventure and hope to see you again in another Atlas Global tours.\n\n\n\nWarm regards,The AGT Group LLC Team"
      }
    ],
    "departureRuns": [
      {
        "run": {
          "first": "2026-11-25",
          "count": 110,
          "everyDays": 7,
          "lengthDays": 8,
          "idPrefix": "dep-ieg-"
        },
        "tour_id": "tour-immersive-egypt",
        "price_cents": 550000,
        "deposit_cents": 110000,
        "capacity": 10,
        "seats_booked": 0,
        "status": "guaranteed",
        "created_at": "2026-11-23T00:00:00.000Z"
      }
    ],
    "single_supplement_cents": 100000,
    "single_supplement_percent": 18,
    "updated_at": "2026-11-23T00:00:00.000Z",
    "departure_days": "Every Wednesday"
  },
  {
    "id": "tour-immersive-oman-emirates",
    "slug": "immersive-oman-emirates",
    "title": "Immersive Oman & Emirates",
    "code": "IOE",
    "summary": "These two nations offer a journey where ultra-modern cities coexist with timeless traditions, inviting travelers to uncover the rich stories of the past while embracing the excitement of the present.",
    "description": "These two nations offer a journey where ultra-modern cities coexist with timeless traditions, inviting travelers to uncover the rich stories of the past while embracing the excitement of the present.\n\nBegin in the bustling ports of Muscat and Muttrah, where Oman's vibrant heritage comes alive. Explore magnificent Islamic forts, ancient mud-brick homes, and aromatic souqs filled with spices, textiles, and local crafts. Embark on thrilling adventures in the Wahiba Sands, meet the Bedouins, and soak in the breathtaking landscapes of Jebel Shams and Wadi Bani Awf. Conclude your journey in Abu Dhabi, where the blend of tradition and modernity leaves a lasting impression.",
    "hero_image": "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-mohamed-hamdi-510308652-20117731-scaled.jpg",
    "gallery": [
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-mohamed-hamdi-510308652-20117731-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-cleireny-19840387-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-theoriginalpem-691552-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-mauricio-k-1141363850-30052188-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-mauricio-k-1141363850-30052185-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-thais-cordeiro-2213281-3873659-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-saud-aloufi-1576572527-27307136-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-pareekshith-indeever-155333695-10919548-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-vincent-ma-janssen-19786030-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-franck-lemozy-704616779-30023502-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-darrian-bryan-24827991-16126147-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2022/03/christoph-schulz-7tb-b37yHx4-unsplash-scaled.jpg"
    ],
    "days": 10,
    "nights": 9,
    "price_cents": 500000,
    "deposit_cents": 100000,
    "currency": "USD",
    "min_pax": 1,
    "max_pax": 10,
    "difficulty": "Moderate",
    "themes": [
      "Muscat & Nizwa Forts",
      "Wahiba Sands Desert",
      "Old Dubai Souqs"
    ],
    "region": "Middle East",
    "continent": "Asia",
    "place": "Oman & UAE (Muscat, Wahiba, Dubai)",
    "countries": [
      "Oman",
      "United Arab Emirates"
    ],
    "includes": [
      "Complimentary Pick-up service from Airport (in our own vehicle)",
      "Accommodations : Unique Boutique Hotels or Brand Hotels",
      "Meals : All Breakfasts & 1 Lunch & 3 Dinners",
      "Transportation : Private Mini Bus with A/C.",
      "Officially licensed local guide with 5+ years of experience",
      "Local Activities : Camel Ride or 4x4 Drive - Omani Family Dinner",
      "Entrance fees"
    ],
    "excludes": [
      "International Airfare",
      "Visa Charges",
      "Your travel insurance",
      "Personal Expenses such as shopping, bar bills, hot shower, telephone, laundry, titbits etc",
      "Tips & Gestures"
    ],
    "adventure_level": 3,
    "culture_level": 5,
    "relaxation_level": 3,
    "is_featured": true,
    "is_published": true,
    "tour_type": "multi_day",
    "duration_hours": null,
    "meeting_point": "Hotel pickup or central meeting point",
    "activity_level": "Moderate",
    "travel_style": "Small Group Cultural Immersion",
    "best_time": "October – April",
    "meals_breakfasts": 9,
    "meals_lunches": 1,
    "meals_dinners": 3,
    "daysList": [
      {
        "id": "day-immersive-oman-emirates-1",
        "tour_id": "immersive-oman-emirates",
        "day_number": 1,
        "title": "MUSCAT CITY - Welcome Day",
        "body": "Arrive in the captivating seaside capital, Muscat, where your journey begins at 1:00 PM with a welcome meeting. Meet your expert tour guide and fellow travelers as you prepare to embark on an unforgettable adventure through the heart of Oman.\n\n\n\nStart your exploration at the magnificent Sultan Qaboos Grand Mosque, an architectural masterpiece and one of the largest mosques in the world. You see it from outside only, because visiting hours end at 11:00 AM, before the tour begins. Continue to the Royal Opera House, a stunning example of Omani elegance and cultural pride.\n\n\n\nAs evening descends, stroll through the lively Mutrah Souq, one of the oldest marketplaces in the Arab world, filled with the scent of frankincense and vibrant displays of traditional crafts and spices.\n\n\n\nConclude your day with a welcome dinner at Kargeen Café, where you’ll savor a delightful blend of traditional Omani and modern cuisine in a beautiful open-air garden setting—a perfect introduction to Oman’s warmth and hospitality."
      },
      {
        "id": "day-immersive-oman-emirates-2",
        "tour_id": "immersive-oman-emirates",
        "day_number": 2,
        "title": "Journey to Jebel Akhdar – The Green Mountain",
        "body": "This morning, depart for Jebel Akhdar, the legendary “Green Mountain” of Oman, renowned for its breathtaking vistas, cool climate, and terraced farms. Enjoy a scenic drive through winding mountain roads, offering panoramic views of deep canyons and rugged cliffs.\n\n\n\nIn the afternoon, set out on a guided hike through the region’s picturesque terraced orchards and traditional villages, where you can witness local life and centuries-old farming practices.\n\n\n\nAs evening falls, relax and unwind at your mountain resort or eco-lodge, surrounded by tranquil landscapes and fresh mountain air—an idyllic retreat in the heart of Oman’s highlands."
      },
      {
        "id": "day-immersive-oman-emirates-3",
        "tour_id": "immersive-oman-emirates",
        "day_number": 3,
        "title": "NIZWA CITY - Exploring the Falaj Daris ( UNESCO )",
        "body": "This morning, embark on a scenic 1.5-hour drive to Nizwa, one of Oman’s most historic and culturally rich cities. Begin your exploration with a visit to the impressive Nizwa Fort, renowned for its massive circular tower and commanding views of the old town. Stroll through the bustling Nizwa Souq, where you’ll find traditional crafts, silver jewelry, and aromatic spices. We can join for Pottery demonstration class and watch Nizwa Famous pottery master who creates unique potteries. \n\n\n\nIn the afternoon, visit Falaj Daris, a UNESCO World Heritage Site, showcasing Oman’s ingenious aflaj irrigation system, an ancient network that continues to sustain life in the desert. Continue to Bahla Fort, another UNESCO-listed treasure, and marvel at its fascinating blend of defensive architecture and history dating back to the 13th century.\n\n\n\nAs the day draws to a close, enjoy an authentic Omani dinner with a local family, where you’ll experience true Omani hospitality and savor traditional dishes such as shuwa (slow-cooked lamb) and majboos (spiced rice with meat or seafood)—a perfect way to connect with local culture and end the day on a memorable note."
      },
      {
        "id": "day-immersive-oman-emirates-4",
        "tour_id": "immersive-oman-emirates",
        "day_number": 4,
        "title": "Adventure in the Wahiba Sands Desert",
        "body": "This morning, embark on a 4.5-hour drive to Wahiba Sands, a breathtaking expanse of golden dunes that stretch endlessly across the horizon. Upon arrival, immerse yourself in the majestic desert landscape, where the shifting sands create an ever-changing panorama.\n\n\n\nIn the afternoon, experience the thrill of camel riding or an exhilarating 4x4 dune bashing adventure, gliding across the towering dunes for an unforgettable taste of desert life.\n\n\n\nAs evening falls, settle into your desert camp, surrounded by the serene beauty of the wilderness. Enjoy a traditional Omani dinner under the stars, accompanied by warm hospitality and the tranquil rhythm of the desert night—a truly magical experience."
      },
      {
        "id": "day-immersive-oman-emirates-5",
        "tour_id": "immersive-oman-emirates",
        "day_number": 5,
        "title": "From Wadi Bani Khalid to Ras Al Jinz – Nature and Coastal Wonders",
        "body": "This morning, embark on a scenic 2-hour drive to Wadi Bani Khalid, one of Oman’s most picturesque wadis. As you wind through the Eastern Hajar Mountains, take in breathtaking views of quaint villages perched among the rocky peaks. Upon arrival, enjoy a refreshing swim in the crystal-clear turquoise pools, shaded by lush palms and framed by dramatic cliffs—an idyllic oasis of serenity.\n\n\n\nContinue to the coastal city of Sur, famed for its centuries-old dhow shipyard, where traditional wooden boats are still handcrafted using time-honored techniques. In the afternoon, journey onward to Ras Al Jinz, home to Oman’s renowned turtle reserve. Here, you’ll learn about the country’s vital turtle conservation efforts and, in the evening, have the option to join a guided night tour to witness the unforgettable sight of green turtles nesting along the moonlit shore—a truly magical end to the day."
      },
      {
        "id": "day-immersive-oman-emirates-6",
        "tour_id": "immersive-oman-emirates",
        "day_number": 6,
        "title": "From Qalhat to the Bimmah Sinkhole – A Journey Through Nature and History",
        "body": "Begin your day with a visit to Qalhat, a UNESCO World Heritage Site that once thrived as a major trading hub during the 14th and 15th centuries. This ancient port city played a vital role in connecting Oman with Africa, India, and beyond, leaving behind traces of its rich maritime legacy.\n\n\n\nContinue your journey through Oman’s rugged coastal landscapes to Hawiyat Najm Park, home to the spectacular Bimmah Sinkhole. Formed by natural limestone erosion, this turquoise-water oasis is one of Oman’s geological marvels. Take a moment to relax by the shimmering pool or dip your feet in the refreshing waters while admiring the stunning surroundings.\n\n\n\nAs evening falls, return to Muscat, where you can unwind and reflect on the day’s adventures—an ideal way to close your journey through Oman’s blend of natural beauty and historical heritage."
      },
      {
        "id": "day-immersive-oman-emirates-7",
        "tour_id": "immersive-oman-emirates",
        "day_number": 7,
        "title": "SAHAR CITY - Exploring Old Town",
        "body": "Explore the historic Sohar Fort, a beautifully restored landmark that once stood as a key stronghold along Oman’s northern coast. Wander through its impressive courtyards and towers while uncovering stories of ancient trade and maritime heritage.\n\n\n\nAfterward, immerse yourself in authentic Omani culture with visits to nearby villages, where you’ll experience the warmth of local hospitality and witness traditional crafts and daily life firsthand—a perfect glimpse into the timeless rhythm of rural Oman."
      },
      {
        "id": "day-immersive-oman-emirates-8",
        "tour_id": "immersive-oman-emirates",
        "day_number": 8,
        "title": "Welcome to Dubai – Where Tradition Meets Modern Marvels",
        "body": "After a 2-hour drive from Sohar, begin your Dubai adventure in Old Dubai, where history and culture come alive. Stroll through the Spice Souk, filled with the rich aromas of saffron, cinnamon, and cardamom, and continue to the dazzling Deira Gold Souk, famous for its intricate craftsmanship and some of the purest gold jewelry in the world.\n\n\n\nEnjoy an authentic Emirati lunch at the Sheikh Mohammed Centre for Cultural Understanding, where you’ll not only savor traditional dishes but also gain meaningful insights into the local customs and way of life through engaging conversations with your hosts.\n\n\n\nIn the afternoon, experience Dubai’s modern splendor with a visit to the Burj Khalifa, the world’s tallest building. Ascend to its observation deck for breathtaking 360-degree views that stretch from the shimmering coastline to the golden desert—an unforgettable finale to a day that beautifully blends Dubai’s rich heritage with its futuristic skyline."
      },
      {
        "id": "day-immersive-oman-emirates-9",
        "tour_id": "immersive-oman-emirates",
        "day_number": 9,
        "title": "Discover the Grandeur of Abu Dhabi – The Cultural Heart of the Emirates",
        "body": "Embark on a journey to Abu Dhabi, one of the world’s most sophisticated and prosperous cities, known for its striking skyline, architectural innovation, and deep appreciation for art and culture.\n\n\n\nBegin your exploration at the Abu Dhabi Falcon Hospital and Museum, where you’ll gain fascinating insight into the care and significance of these majestic birds of prey, revered in Emirati tradition and history.\n\n\n\nContinue to the magnificent Sheikh Zayed Grand Mosque, Abu Dhabi’s most iconic landmark and a true masterpiece of Islamic architecture. Capable of accommodating over 41,000 worshippers, the mosque is adorned with exquisite marble, glittering chandeliers, and the world’s largest handwoven Persian carpet. Take time to admire its serene beauty and reflect on its spiritual and cultural importance.\n\n\n\nConclude your day at the world-renowned Louvre Abu Dhabi, the largest art museum in the Arabian Peninsula. Explore its vast collection that bridges Eastern and Western artistic traditions, housed beneath a breathtaking geometric dome that filters sunlight like stars through the desert sky—a fitting finale to your day in this remarkable city."
      },
      {
        "id": "day-immersive-oman-emirates-10",
        "tour_id": "immersive-oman-emirates",
        "day_number": 10,
        "title": "Farewell from Oman & The Emirates",
        "body": "As your incredible journey comes to an end, may the memories you’ve created across Oman and the Emirates remain as timeless treasures in your heart. From golden deserts and serene wadis to vibrant cities and architectural marvels, each experience tells a story worth remembering.\n\n\n\nWe wish you safe travels and hope your path ahead is as inspiring and joyful as the moments you’ve shared here. Until we meet again, carry with you the warmth, spirit, and beauty of this remarkable region wherever your adventures may lead.\n\n\n\nFarewell and best wishes for all your future journeys.\n\n\n\nWarm regards, AGT GROUP LLC TEAM"
      }
    ],
    "departureRuns": [
      {
        "run": {
          "first": "2026-11-25",
          "count": 110,
          "everyDays": 7,
          "lengthDays": 9,
          "idPrefix": "dep-ioe-"
        },
        "tour_id": "tour-immersive-oman-emirates",
        "price_cents": 500000,
        "deposit_cents": 100000,
        "capacity": 10,
        "seats_booked": 0,
        "status": "guaranteed",
        "created_at": "2026-11-23T00:00:00.000Z"
      }
    ],
    "single_supplement_cents": 100000,
    "single_supplement_percent": 20,
    "updated_at": "2026-11-23T00:00:00.000Z",
    "departure_days": "Every Wednesday"
  },
  {
    "id": "85bb014e-7994-464d-8820-1224b2032450",
    "slug": "cairo-old-town-walking-tour-with-local-guide",
    "title": "Giza Pyramids & Sphinx Half-Day Tour with Local Guide",
    "code": "COT",
    "summary": "Discover Cairo’s fascinating history on a private half day tour with a knowledgeable local guide and comfortable transportation. Explore iconic landmarks at your own pace, with no compulsory shopping stops, no hidden costs, and a seamless pickup and drop-off experience.",
    "description": "Discover Cairo’s fascinating history on a private half day tour with a knowledgeable local guide and comfortable transportation. Explore iconic landmarks at your own pace, with no compulsory shopping stops, no hidden costs, and a seamless pickup and drop-off experience.",
    "hero_image": "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-thais-cordeiro-2213281-3873663-scaled.jpg",
    "gallery": [
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-thais-cordeiro-2213281-3873663-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-alexazabache-3185480-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-frans-van-heerden-201846-631339-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-yasmine-qasem-1054896-2034684-scaled.jpg"
    ],
    "days": 1,
    "nights": 0,
    "price_cents": 15000,
    "deposit_cents": 15000,
    "currency": "USD",
    "min_pax": 1,
    "max_pax": 10,
    "difficulty": "Easy",
    "themes": [
      "Cairo & Giza",
      "Private Day Tour",
      "Ancient Egypt",
      "No Shopping Stops"
    ],
    "region": "Egypt & Nile Valley",
    "continent": "Africa",
    "place": "Cairo & Giza Plateau",
    "countries": [
      "Egypt"
    ],
    "includes": [
      "Local Tour Guide",
      "Transportation"
    ],
    "excludes": [
      "Entrance Fees",
      "Travel Insurance",
      "Tips & Gestures"
    ],
    "adventure_level": 2,
    "culture_level": 5,
    "relaxation_level": 3,
    "is_featured": false,
    "is_published": true,
    "created_at": "2026-10-19T11:41:56Z",
    "updated_at": "2026-11-23T00:00:00.000Z",
    "tour_type": "day",
    "duration_hours": 4,
    "meeting_point": "Cairo / Giza Hotel Pickup",
    "activity_level": "2 - Light Walking",
    "travel_style": "Private & Small Group",
    "best_time": "Year-round",
    "meals_breakfasts": 0,
    "meals_lunches": 0,
    "meals_dinners": 0,
    "daysList": [
      {
        "id": "40275e53-3a40-4d56-8e06-554ac8512c2a",
        "tour_id": "85bb014e-7994-464d-8820-1224b2032450",
        "day_number": 1,
        "title": "Hotel Pickup",
        "body": "Meet your guide and driver at your hotel and travel comfortably to the Giza Plateau."
      },
      {
        "id": "a72a3749-3f16-405f-9a87-c5a79a21a516",
        "tour_id": "85bb014e-7994-464d-8820-1224b2032450",
        "day_number": 2,
        "title": "Explore the Great Pyramids of Giza",
        "body": "Discover the legendary pyramids of Khufu, Khafre, and Menkaure while learning about their construction, history, and significance in ancient Egyptian civilization."
      },
      {
        "id": "b8a5829b-b093-48e4-8eb2-f9a1a64cfcaa",
        "tour_id": "85bb014e-7994-464d-8820-1224b2032450",
        "day_number": 3,
        "title": "Visit the Great Sphinx",
        "body": "Admire the iconic monument with the body of a lion and the face of a pharaoh. Learn about the mysteries and legends surrounding this remarkable ancient statue."
      },
      {
        "id": "a69849fb-3b3a-45a5-ba8b-44e7508152e7",
        "tour_id": "85bb014e-7994-464d-8820-1224b2032450",
        "day_number": 4,
        "title": "Discover the Valley Temple",
        "body": "Explore the ancient Valley Temple of Khafre and learn about the funerary rituals of Egypt’s Old Kingdom."
      },
      {
        "id": "adcf0540-0c19-44a5-b502-7e33a9b1aa4f",
        "tour_id": "85bb014e-7994-464d-8820-1224b2032450",
        "day_number": 5,
        "title": "Panoramic Photo Stop",
        "body": "Enjoy a spectacular panoramic view of the pyramids and take memorable photographs of one of the world’s most famous archaeological sites."
      },
      {
        "id": "0fe57b20-16fa-4a60-98dc-ac06be1282e7",
        "tour_id": "85bb014e-7994-464d-8820-1224b2032450",
        "day_number": 6,
        "title": "Return to Your Hotel",
        "body": "Relax during your comfortable transfer back to your hotel, concluding your half-day Cairo experience."
      }
    ],
    "departuresList": [],
    "departure_days": "Daily"
  },
  {
    "id": "d152c48e-49b3-46d9-93eb-ae97058fe4c0",
    "slug": "pure-ephesus-shore-excursion-avoid-the-carpet-leather-factory-stops",
    "title": "Pure Ephesus Shore Excursion: Avoid the Carpet & Leather Factory Stops",
    "code": "PES",
    "summary": "Discover the wonders of ancient Ephesus on a hassle-free shore excursion from Kusadasi Cruise Port, with no carpet or leather factory stops.",
    "description": "Discover the wonders of ancient Ephesus on a hassle-free shore excursion from Kusadasi Cruise Port, with no carpet or leather factory stops.\n\nYour guide will meet you at the cruise port upon arrival and take you comfortably to Ephesus. Explore the magnificent Library of Celsus, the Great Theatre, and ancient marble streets while learning about the city's fascinating Roman history.\n\nDepending on your selected tour option and available time, you may also visit the House of the Virgin Mary or the charming village of Şirince.\n\nAfter your visit, enjoy a comfortable transfer back to Kusadasi Cruise Port, with return timing planned around your ship's departure schedule.\n\nNo shopping detours — just history, culture, and an authentic Ephesus experience.",
    "hero_image": "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/pexels-okan-demi-rcan-694014155-33278533-scaled.jpg",
    "gallery": [
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/pexels-okan-demi-rcan-694014155-33278533-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/pexels-okan-demi-rcan-694014155-33278536-scaled.jpg",
      "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/03/pexels-okan-demi-rcan-694014155-33278535-scaled.jpg"
    ],
    "days": 1,
    "nights": 0,
    "price_cents": 60000,
    "deposit_cents": 60000,
    "currency": "USD",
    "min_pax": 1,
    "max_pax": 10,
    "difficulty": "Easy",
    "themes": [
      "Shore Excursion",
      "Ancient Ephesus",
      "UNESCO Heritage",
      "No Shopping Stops"
    ],
    "region": "Aegean & Turquoise Coast",
    "continent": "Europe",
    "place": "Ephesus & Kuşadası Port",
    "countries": [
      "Türkiye"
    ],
    "includes": [
      "Port pickup and drop-off at Kusadasi Cruise Port",
      "Private air-conditioned transportation",
      "Professional licensed local guide",
      "Parking Fees"
    ],
    "excludes": [
      "Ephesus & Mother Mary's House Entrance Tickets",
      "Tips & Gestures"
    ],
    "adventure_level": 2,
    "culture_level": 5,
    "relaxation_level": 3,
    "is_featured": false,
    "is_published": true,
    "created_at": "2026-10-08T15:45:12Z",
    "updated_at": "2026-11-23T00:00:00.000Z",
    "tour_type": "day",
    "duration_hours": 4,
    "meeting_point": "Kuşadası Cruise Port Terminal",
    "activity_level": "2 - Light Walking",
    "travel_style": "Shore Excursion",
    "best_time": "Year-round",
    "meals_breakfasts": 0,
    "meals_lunches": 0,
    "meals_dinners": 0,
    "daysList": [
      {
        "id": "90fdda98-1d4c-4b39-9b3c-0b9103b5baee",
        "tour_id": "d152c48e-49b3-46d9-93eb-ae97058fe4c0",
        "day_number": 1,
        "title": "Kuşadası Cruise Port Meet & Greet",
        "body": "Your licensed local historian guide meets you directly outside Kuşadası Cruise Port terminal upon ship arrival, bypassing queues in a private air-conditioned vehicle."
      },
      {
        "id": "8aa80d66-e497-4194-8337-ee8d3520c5fe",
        "tour_id": "d152c48e-49b3-46d9-93eb-ae97058fe4c0",
        "day_number": 2,
        "title": "Ancient City of Ephesus",
        "body": "Walk along the marble Curetes Street to explore the magnificent Library of Celsus, the Great Theatre (25,000 seats), Temple of Hadrian, Trajan Fountain, and Roman Agora — with zero carpet or leather factory sales stops."
      },
      {
        "id": "ad9cb204-6c85-4e41-865d-eb94a9102c98",
        "tour_id": "d152c48e-49b3-46d9-93eb-ae97058fe4c0",
        "day_number": 3,
        "title": "Optional House of the Virgin Mary or Şirince Village",
        "body": "Depending on your ship schedule and chosen option, visit the peaceful hillside sanctuary of the House of the Virgin Mary or stroll the stone lanes of historic Şirince village."
      },
      {
        "id": "f67980fc-c0f2-492f-8ce3-7a04f50964d9",
        "tour_id": "d152c48e-49b3-46d9-93eb-ae97058fe4c0",
        "day_number": 4,
        "title": "Guaranteed On-Time Port Return",
        "body": "Relax on your private transfer back to Kuşadası Cruise Port well ahead of your ship's all-aboard departure time."
      }
    ],
    "departuresList": [],
    "departure_days": "6 Days a Week"
  }
];

export const TOURS_DATA: Tour[] = RAW_TOURS_DATA.map(({ departureRuns, ...tour }) => {
  const listed = departureRuns ? expandDepartureRuns(departureRuns) : tour.departuresList || [];
  const rawDepartures =
    (tour.tour_type === 'day' || tour.days === 1) && listed.length === 0
      ? buildDayTourDeparturesThrough2028(tour as Tour)
      : listed;
  return withAvailableImages({
    ...tour,
    departuresList: filterUpcomingDepartures(rawDepartures),
  } as Tour);
});

export interface DestinationRegion {
  id: string;
  name: string;
  continent: "Europe" | "Asia" | "Africa";
  subtitle: string;
  description: string;
  heroImage: string;
  places: string[];
}

export const DESTINATION_REGIONS: DestinationRegion[] = [
  // EUROPE
  {
    id: "istanbul-marmara",
    name: "Istanbul & Marmara",
    continent: "Europe",
    subtitle: "Byzantine & Ottoman Crossroads",
    description: "The imperial capital where East meets West — historic Sultanahmet, secret rooftop passages, Bosphorus ferries, Galata, and the Princes Islands.",
    heroImage: "/countries/turkiye-europe.webp",
    places: ["Sultanahmet & Old City", "Topkapı Palace", "Galata, Fener & Balat", "Taksim & Pera", "Princes Islands"]
  },
  {
    id: "aegean-turquoise",
    name: "Aegean & Turquoise Coast",
    continent: "Europe",
    subtitle: "Ancient Ionia, Olive Groves & Mediterranean Coves",
    description: "Classical marble cities of Ephesus and Aphrodisias, crystalline Lycian coves for sea kayaking in Kaş, and private gulet cruises.",
    heroImage: "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/pexels-gokhan-gok-2092229628-30315233-scaled.jpg",
    places: ["Ephesus & Selçuk", "Kaş & Kekova", "Lycian Way Trail", "Dalyan Turtle Beach", "Pamukkale & Hierapolis"]
  },
  {
    id: "balkans-eastern-europe",
    name: "Balkans & Eastern Europe",
    continent: "Europe",
    subtitle: "Medieval Castles, Fjord-Like Bays & Forest Ranges",
    description: "From Danube riverfronts in Budapest through Sarajevo and the Bay of Kotor, to Transylvania fortified Saxon churches and the Carpathian range.",
    heroImage: "/countries/montenegro.webp",
    places: ["Budapest & Danube", "Sarajevo & Mostar", "Bay of Kotor Montenegro", "Transylvania Bran Castle", "Maramureș"]
  },

  {
    id: "cappadocia-central",
    name: "Cappadocia & Central Anatolia",
    continent: "Europe",
    subtitle: "Land of Fairy Chimneys & Underground Cities",
    description: "Surreal volcanic valleys, troglodyte rock-carved churches, subterranean labyrinth settlements, and dawn balloon flights over Göreme.",
    heroImage: "/countries/turkiye-asia.webp",
    places: ["Göreme & Rose Valley", "Pigeon Valley", "Uçhisar", "Derinkuyu Underground City", "Hattusa Hittite Capital"]
  },
  {
    id: "eastern-southeastern",
    name: "Eastern & Southeastern Türkiye",
    continent: "Europe",
    subtitle: "Cradle of Civilization & Mesopotamia",
    description: "The 12,000-year-old sanctuary of Göbeklitepe, Mount Nemrut summit statues, UNESCO gastronomy in Gaziantep, Urfa bazaars, and the ruins of Ani.",
    heroImage: "https://oldsite.atlasglobaltours.com/wp-content/uploads/2025/01/Mount-Nemrut-Turkey.jpg",
    places: ["Göbeklitepe", "Gaziantep", "Şanlıurfa & Harran", "Mount Nemrut", "Kars & Ancient Ani", "Trabzon & Sümela"]
  },
  {
    id: "grand-turkiye-rail",
    name: "Grand Türkiye & Rail",
    continent: "Europe",
    subtitle: "Epic Cross-Country Journeys",
    description: "Travel Türkiye the poetic way — onboard historic railways across Anatolian plateaus, or embark on seamless multi-region grand expeditions.",
    heroImage: "/countries/turkiye-asia.webp",
    places: ["Eastern Express Route", "Ankara to Kars", "Western & Eastern Combined Circuit", "All-Türkiye Expedition"]
  },

  // ASIA
  {
    id: "caucasus",
    name: "The Caucasus",
    continent: "Asia",
    subtitle: "Cradle of Wine & Mountain Strongholds",
    description: "Old Tbilisi balconies, 8,000 years of Georgian winemaking in Kakheti, Armenia cliff-hanging monasteries beneath Mount Ararat, and Baku.",
    heroImage: "/countries/georgia.webp",
    places: ["Tbilisi & Kazbegi", "Khor Virap Armenia", "Baku Old City", "Caucasus Mountain Passes"]
  },
  {
    id: "middle-east",
    name: "Middle East",
    continent: "Asia",
    subtitle: "Rose-Red Canyons, Bedouin Glamping & Desert Forts",
    description: "The ancient rock-hewn treasury of Petra, lunar red sands of Wadi Rum, golden dunes of the Wahiba Sands in Oman, and traditional spice souqs.",
    heroImage: "/countries/jordan.webp",
    places: ["Jordan (Petra & Wadi Rum)", "Dead Sea", "Oman (Muscat & Nizwa)", "Wahiba Sands Desert", "Dubai Heritage"]
  },
  {
    id: "asia-indian-ocean",
    name: "Asia & Indian Ocean",
    continent: "Asia",
    subtitle: "Emerald Waters, Ancient Citadels & Spice Hills",
    description: "Limestone karsts of Halong Bay and Hoi An lantern streets in Vietnam; Sigiriya Lion Rock and wild elephant sanctuaries in Sri Lanka.",
    heroImage: "/countries/vietnam.webp",
    places: ["Halong Bay & Hanoi", "Ancient Hoi An", "Sigiriya Rock Fortress", "Kandy & Tea Hills", "Yala National Park"]
  },

  // AFRICA
  {
    id: "north-africa",
    name: "North Africa",
    continent: "Africa",
    subtitle: "Pyramids, Sahara Dunes & Imperial Medinas",
    description: "Giza Pyramids and private Dahabiya Nile river sailing in Egypt; labyrinth souqs and Erg Chebbi dunes in Morocco; Carthage and troglodyte ksars in Tunisia.",
    heroImage: "/countries/egypt.webp",
    places: ["Egypt (Giza Pyramids & Nile)", "Morocco (Marrakech & Sahara)", "Tunisia (Carthage & El Jem)", "Abu Simbel"]
  },
  {
    id: "east-africa",
    name: "East Africa",
    continent: "Africa",
    subtitle: "The Great Migration & Savanna Wildlife",
    description: "Unfiltered wilderness in Masai Mara and Lake Nakuru — witness the Great Migration, tracking the Big Five with expert Maasai naturalists.",
    heroImage: "/countries/kenya.webp",
    places: ["Masai Mara National Reserve", "Lake Nakuru", "Great Rift Valley", "Nairobi Heritage"]
  }
];

export interface DestinationCountry {
  id: string;
  name: string;
  continent: "Europe" | "Asia" | "Africa";
  flag: string;
  subtitle: string;
  description: string;
  heroImage: string;
  places: string[];
  /**
   * Give the country its destination page even before it has published
   * tours (the page then says tours are coming soon).
   */
  listWithoutTours?: boolean;
}

export const DESTINATION_COUNTRIES: DestinationCountry[] = [
  // EUROPE
  {
    id: "turkiye",
    name: "Türkiye",
    continent: "Europe",
    flag: "🇹🇷",
    subtitle: "Istanbul Crossroads, Cappadocia & Turquoise Coast",
    description: "Imperial Sultanahmet, dawn hot air balloons over Cappadocia's fairy chimneys, ancient Ephesus, crystal-clear Lycian coves, and 12,000-year-old Göbeklitepe.",
    heroImage: "/countries/turkiye-europe.webp",
    places: ["Istanbul & Bosphorus", "Cappadocia & Göreme", "Ephesus & Pamukkale", "Kaş & Lycian Way", "Göbeklitepe & Mount Nemrut"]
  },
  {
    id: "hungary",
    name: "Hungary",
    continent: "Europe",
    flag: "🇭🇺",
    subtitle: "Danube Pearl & Central European Splendor",
    description: "The grand Danube riverfront in Budapest, Gothic Parliament, historic thermal baths, and royal castle vistas.",
    heroImage: "/countries/hungary.webp",
    places: ["Budapest Danube Riverfront", "Buda Castle District", "Fisherman's Bastion"]
  },
  {
    id: "romania",
    name: "Romania",
    continent: "Europe",
    flag: "🇷🇴",
    subtitle: "Transylvanian Castles & Carpathian Vistas",
    description: "Legendary Bran Castle, Saxon fortified churches, medieval Brașov, and wild Carpathian mountain routes.",
    heroImage: "/countries/romania.webp",
    places: ["Transylvania Bran Castle", "Brașov Citadel", "Carpathian Ranges", "Sighișoara"]
  },
  {
    id: "bosnia",
    name: "Bosnia & Herzegovina",
    continent: "Europe",
    flag: "🇧🇦",
    subtitle: "Ottoman Bridges & Emerald Neretva Valley",
    description: "Historic Mostar Old Bridge, cobblestone Baščaršija in Sarajevo, and lush Balkan gorge landscapes.",
    heroImage: "/countries/bosnia.webp",
    places: ["Mostar Old Bridge", "Sarajevo Old Town", "Neretva River Canyon"]
  },
  {
    id: "montenegro",
    name: "Montenegro",
    continent: "Europe",
    flag: "🇲🇪",
    subtitle: "Fjord of Kotor & Dinaric Alps",
    description: "Sublime fjord-like Bay of Kotor, Venetian coastal citadels, and dramatic mountain peaks meeting the Adriatic.",
    heroImage: "/countries/montenegro.webp",
    places: ["Bay of Kotor", "Perast Islets", "Kotor Old Town Fortress"]
  },
  {
    id: "croatia",
    name: "Croatia",
    continent: "Europe",
    flag: "🇭🇷",
    subtitle: "Dalmatian Coast & Adriatic Heritage",
    description: "The fortified marble walls of Dubrovnik, pristine Adriatic archipelagos, and ancient Roman palace cities.",
    heroImage: "/countries/croatia.webp",
    places: ["Dubrovnik Old City Walls", "Dalmatian Coastline", "Pelješac Peninsula"]
  },
  {
    id: "serbia",
    name: "Serbia",
    continent: "Europe",
    flag: "🇷🇸",
    subtitle: "Belgrade Fortress & Danube Confluence",
    description: "Where the Sava meets the Danube — historic Kalemegdan fortress, lively Bohemian quarters, and riverside culture.",
    heroImage: "/countries/serbia.webp",
    places: ["Belgrade Kalemegdan", "Skadarlija Quarter", "Danube Riverbanks"]
  },

  // ASIA
  {
    id: "jordan",
    name: "Jordan",
    continent: "Asia",
    flag: "🇯🇴",
    subtitle: "Rose-Red Petra & Mars-Like Wadi Rum",
    description: "Walk the Siq to the Treasury in ancient Nabataean Petra, sleep under desert stars in Wadi Rum, and float in the Dead Sea.",
    heroImage: "/countries/jordan.webp",
    places: ["Petra Rock Treasury", "Wadi Rum Red Dunes", "Dead Sea Floating", "Amman Citadel", "Jerash Ruins"]
  },
  {
    id: "georgia",
    name: "Georgia",
    continent: "Asia",
    flag: "🇬🇪",
    subtitle: "High Caucasus Peaks & 8,000-Year Wine Cradles",
    description: "Gergeti Trinity Church beneath Mount Kazbek, ancient amphora wine cellars of Kakheti, and Tbilisi's carved balconies.",
    heroImage: "/countries/georgia.webp",
    places: ["Tbilisi Old Town", "Kazbegi Mount Gergeti", "Kakheti Wine Valley", "Gudauri Pass"]
  },
  {
    id: "armenia",
    name: "Armenia",
    continent: "Asia",
    flag: "🇦🇲",
    subtitle: "Monasteries in the Shadow of Mount Ararat",
    description: "Cliffside Khor Virap monastery, pagan temple of Garni, azure Lake Sevan, and millennia of UNESCO sacred architecture.",
    heroImage: "/countries/armenia.webp",
    places: ["Khor Virap Monastery", "Yerevan Cascade", "Lake Sevan", "Garni Temple & Geghard"]
  },
  {
    id: "azerbaijan",
    name: "Azerbaijan",
    continent: "Asia",
    flag: "🇦🇿",
    subtitle: "Land of Fire, Silk Road & Caspian Winds",
    description: "Walled medieval fortress of Icherisheher in Baku, ancient Gobustan petroglyphs, bubbling mud volcanoes, and Sheki palaces.",
    heroImage: "/countries/azerbaijan.webp",
    places: ["Baku Icherisheher", "Gobustan Rock Art", "Sheki Silk Road Palace", "Ateshgah Fire Temple"]
  },
  {
    id: "oman",
    name: "Oman",
    continent: "Asia",
    flag: "🇴🇲",
    subtitle: "Frankincense Canyons, Oases & Wahiba Dunes",
    description: "Grand Sultan Qaboos Mosque, swimming through emerald pools of Wadi Shab, historic Nizwa fort, and Bedouin desert camps.",
    heroImage: "/countries/oman.webp",
    places: ["Muscat Grand Mosque", "Wadi Shab Canyon Pools", "Wahiba Sands Desert", "Nizwa Fort Souq"]
  },
  {
    id: "uae",
    name: "United Arab Emirates",
    continent: "Asia",
    flag: "🇦🇪",
    subtitle: "Futuristic Skylines & Arabian Heritage",
    description: "The gleaming white marble domes of Sheikh Zayed Grand Mosque, historic Al Fahidi creekside, and golden dunes.",
    heroImage: "/countries/uae.webp",
    places: ["Abu Dhabi Sheikh Zayed Mosque", "Dubai Old Creek & Souqs", "Liwa Desert Oasis"]
  },
  {
    id: "vietnam",
    name: "Vietnam",
    continent: "Asia",
    flag: "🇻🇳",
    subtitle: "Halong Bay Limestone Karsts & Hoi An Lanterns",
    description: "Sail emerald waters among towering karst islands in Halong Bay, explore Hanoi's French-colonial quarters, and stroll lantern-lit Hoi An.",
    heroImage: "/countries/vietnam.webp",
    places: ["Halong Bay Overnight Junk", "Hanoi Old Quarter", "Hoi An Ancient Town", "Mekong Delta"]
  },
  {
    id: "sri-lanka",
    name: "Sri Lanka",
    continent: "Asia",
    flag: "🇱🇰",
    subtitle: "Lion Rock Citadel, Tea Hills & Leopard Safaris",
    description: "Climb the ancient fifth-century palace fortress of Sigiriya, ride the scenic mountain tea train, and track leopards in Yala.",
    heroImage: "/countries/sri-lanka.webp",
    places: ["Sigiriya Rock Fortress", "Kandy Temple of Tooth", "Ella Scenic Tea Train", "Yala Wildlife Safari"]
  },
  {
    id: "japan",
    name: "Japan",
    continent: "Asia",
    flag: "🇯🇵",
    subtitle: "Temples, Bullet Trains & Mount Fuji",
    description: "Kyoto's temples and gardens, the neon streets of Tokyo, Mount Fuji, ryokan stays with hot spring baths, and the shinkansen between them.",
    heroImage: "/countries/japan.webp",
    places: ["Tokyo", "Kyoto", "Nara", "Mount Fuji & Hakone", "Hiroshima & Miyajima", "Osaka"]
  },

  // AFRICA
  {
    id: "egypt",
    name: "Egypt",
    continent: "Africa",
    flag: "🇪🇬",
    subtitle: "Pyramids of Giza & Private Dahabiya Nile Cruise",
    description: "The Great Pyramids and Sphinx, royal tombs in the Valley of the Kings, serene Nile sailing on a traditional Dahabiya, and colossal Abu Simbel.",
    heroImage: "/countries/egypt.webp",
    places: ["Giza Pyramids & Sphinx", "Valley of the Kings Luxor", "Nile Dahabiya Sailing", "Abu Simbel Sun Temples", "Aswan Philae"]
  },
  {
    id: "morocco",
    name: "Morocco",
    continent: "Africa",
    flag: "🇲🇦",
    subtitle: "Imperial Medinas, Atlas Passes & Sahara Erg Chebbi",
    description: "Spice-scented alleys of Marrakech and Fez, mudbrick kasbahs of Ouarzazate, and camel treks across shifting Sahara dunes.",
    heroImage: "/countries/morocco.webp",
    places: ["Marrakech Jemaa el-Fnaa", "Fez Ancient Medina", "Aït Benhaddou Kasbah", "Merzouga Sahara Dunes"]
  },
  {
    id: "tunisia",
    name: "Tunisia",
    continent: "Africa",
    flag: "🇹🇳",
    subtitle: "Carthage Antiquities & Blue-and-White Sidi Bou Said",
    description: "Legendary Roman Carthage, seaside cobblestones of Sidi Bou Said, magnificent Roman amphitheater of El Jem, and desert ksars.",
    heroImage: "/countries/tunisia.webp",
    places: ["Carthage Archaeological Site", "Sidi Bou Said Cliffs", "El Jem Roman Amphitheater", "Kairouan Medina"]
  },
  {
    id: "kenya",
    name: "Kenya",
    continent: "Africa",
    flag: "🇰🇪",
    subtitle: "Maasai Mara Big Five & Great Rift Valley",
    description: "Witness the legendary Great Migration across the endless plains of the Maasai Mara, guided by native naturalist trackers.",
    heroImage: "/countries/kenya.webp",
    places: ["Masai Mara National Reserve", "Lake Nakuru Rhino Sanctuary", "Great Rift Valley Scarp", "Amboseli Kilimanjaro Views"]
  }
];

export function tourMatchesCountry(tour: Tour, countryName: string, _continent?: string): boolean {
  if (!tour.countries || tour.countries.length === 0) return false;
  const target = countryName.toLowerCase().trim();
  if (target === "türkiye" || target === "turkey") {
    return tour.countries.some(c => c.toLowerCase().trim() === "türkiye" || c.toLowerCase().trim() === "turkey");
  }
  return tour.countries.some(c => {
    const cLower = c.toLowerCase().trim();
    if (cLower === target) return true;
    if (target.includes("bosnia") && cLower.includes("bosnia")) return true;
    if (target.includes("emirates") && (cLower.includes("emirates") || cLower === "uae")) return true;
    return false;
  });
}
