/**
 * What payments.php needs to work out a price by itself on the static site:
 * every bookable departure with its price, free places and booking deadline,
 * plus the promo codes and the sign-in project. Written as a PHP file, so its content is never served.
 */
import type { Tour } from '../src/data/toursData';
import { GROUP_TIER_CONFIG } from '../src/utils/dayTourPricing';
import {
  evaluateBookingCutoff,
  resolveDayTourDepartureTime,
  resolveTourTimezoneOffsetMinutes,
} from '../src/utils/paymentPlans';
import firebaseConfig from '../firebase-applet-config.json';
import { BOOTSTRAPPED_ADMIN_EMAIL } from '../src/utils/adminAccount';
import { DEFAULT_PROMO_CODES } from './promoDefaults';

export function buildPaymentData(tours: Tour[]) {
  return {
    // For booking-store.php, which asks Google who is signed in.
    firebase: {
      apiKey: firebaseConfig.apiKey,
      projectId: firebaseConfig.projectId,
      databaseId: firebaseConfig.firestoreDatabaseId,
      adminEmail: BOOTSTRAPPED_ADMIN_EMAIL,
    },
    dayTiers: GROUP_TIER_CONFIG.map((t) => [t.minGuests, t.maxGuests, t.discountPercent]),
    promos: DEFAULT_PROMO_CODES.map((p) => ({
      code: p.code,
      description: p.description,
      discountType: p.discountType,
      discountValue: p.discountValue,
      currency: p.currency,
      appliesTo: p.appliesTo,
      minOrderCents: p.minOrderCents,
      maxUses: p.maxUses,
      expiresAt: p.expiresAt,
      active: p.active,
      stackableWithFullPayDiscount: p.stackableWithFullPayDiscount,
    })),
    tours: Object.fromEntries(
      tours.map((tour) => {
        const isDayTour = tour.tour_type === 'day' || tour.days === 1;
        const departures = (tour.departuresList || []).map((d) => {
          const { cutoffDateTimeIso } = evaluateBookingCutoff(d.start_date, new Date(), {
            isDayTour,
            departureTime: isDayTour ? resolveDayTourDepartureTime(tour, d) : null,
            timezoneOffsetMinutes: resolveTourTimezoneOffsetMinutes(tour),
          });
          const left = d.status === 'sold_out' ? 0 : Math.max(0, d.capacity - d.seats_booked);
          return [
            d.start_date,
            [d.price_cents || tour.price_cents, left, cutoffDateTimeIso ? Date.parse(cutoffDateTimeIso) / 1000 : 0],
          ];
        });
        return [
          tour.slug,
          {
            id: tour.id,
            title: tour.title,
            day: isDayTour,
            currency: (tour.currency || 'USD').toUpperCase(),
            singlePercent: tour.single_supplement_percent ?? 15,
            singleCents: tour.single_supplement_cents || 0,
            departures: Object.fromEntries(departures),
          },
        ];
      })
    ),
  };
}

export function buildPaymentDataPhp(tours: Tour[]): string {
  const json = JSON.stringify(buildPaymentData(tours));
  if (json.includes('ATLAS_DATA')) throw new Error('Payment data contains the PHP nowdoc marker.');
  return `<?php\nreturn json_decode(<<<'ATLAS_DATA'\n${json}\nATLAS_DATA\n, true);\n`;
}
