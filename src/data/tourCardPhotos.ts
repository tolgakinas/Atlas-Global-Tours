/**
 * Tours whose card shows a different photo from the tour page. The card photo
 * is used while the tour keeps the hero photo named here; a hero photo changed
 * by staff shows on the card too.
 */
export const TOUR_CARD_PHOTOS: Record<string, { hero: string; image: string; alt: string }> = {
  'immersive-japan': {
    hero: '/images/envato/japan-lake-ashi-fuji.webp',
    image: '/images/envato/japan-kyoto-parasol.webp',
    alt: 'Woman in a kimono with a red and cream parasol on Sannenzaka street, Kyoto',
  },
};
