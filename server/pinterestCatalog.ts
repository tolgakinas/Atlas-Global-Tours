/**
 * Pinterest catalog data source (https://help.pinterest.com/business/article/data-source-ingestion),
 * served at /pinterest-catalog.csv. One row per published tour, built from the
 * same TouristTrip data the tour pages carry (tourJsonLd), so titles,
 * descriptions, images, prices and availability always match the site.
 *
 * Pure module: used by the Vite build (written into dist/ for the static host)
 * and by the Express server (server/seo.ts).
 */
import type { Tour } from '../src/data/toursData.ts';
import { tourJsonLd } from '../src/seo/routeMeta.ts';
import { SITE_NAME } from '../src/seo/siteConfig.ts';

export const PINTEREST_CATALOG_PATH = '/pinterest-catalog.csv';

const COLUMNS = [
  'id',
  'title',
  'description',
  'link',
  'image_link',
  'additional_image_link',
  'price',
  'sale_price',
  'availability',
  'condition',
  'brand',
  'product_type',
] as const;

type Row = Record<(typeof COLUMNS)[number], string>;

/** RFC 4180 field: quoted when it holds a comma, quote or line break. */
function csvField(value: string): string {
  const v = value.replace(/\r?\n/g, ' ');
  return /[",]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

function money(amount: string | number, currency: string): string {
  return `${Number(amount).toFixed(2)} ${currency}`;
}

function tourRow(tour: Tour): Row | null {
  const trip = tourJsonLd(tour) as Record<string, any>;
  const offer = trip.offers as Record<string, any> | undefined;
  if (!offer) return null; // no price, so Pinterest would reject the row

  const images: string[] = (trip.image || []).map((i: { url: string }) => i.url).filter(Boolean);
  if (images.length === 0) return null;

  // On a deal, the strikethrough price is the regular price and the offer price the sale price.
  const strike = (offer.priceSpecification || []).find(
    (p: Record<string, string>) => p.priceType === 'https://schema.org/StrikethroughPrice'
  );
  const price = strike ? money(strike.price, strike.priceCurrency) : money(offer.price, offer.priceCurrency);
  const salePrice = strike ? money(offer.price, offer.priceCurrency) : '';

  const isDay = trip.touristType === 'Day Tour';
  const duration = tour.days > 1 ? `${tour.days} days` : tour.duration_hours ? `${tour.duration_hours} hours` : '';
  const stops: string[] = (trip.itinerary?.itemListElement || []).map((s: { name: string }) => s.name);
  let description = String(trip.description || tour.title);
  if (duration) description += ` Duration: ${duration}.`;
  if (stops.length) description += ` Itinerary: ${stops.join(', ')}.`;

  return {
    id: tour.slug.slice(0, 127),
    title: String(trip.name).slice(0, 500),
    description: description.slice(0, 10000),
    link: trip.url,
    image_link: images[0],
    additional_image_link: images.slice(1, 11).join(','),
    price,
    sale_price: salePrice,
    availability: offer.availability === 'https://schema.org/InStock' ? 'in stock' : 'out of stock',
    condition: 'new',
    brand: SITE_NAME,
    product_type: isDay ? 'Tours > Day Tours' : 'Tours > Multi-Day Small Group Tours',
  };
}

export function buildPinterestCatalogCsv(tours: Tour[]): string {
  const rows = tours
    .filter((t) => t.is_published !== false)
    .map(tourRow)
    .filter((r): r is Row => r !== null);
  const lines = [COLUMNS.join(','), ...rows.map((r) => COLUMNS.map((c) => csvField(r[c])).join(','))];
  return `${lines.join('\n')}\n`;
}
