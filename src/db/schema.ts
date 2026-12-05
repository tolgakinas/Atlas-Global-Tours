import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  phone: text('phone'),
  country: text('country'),
  photoUrl: text('photo_url'),
  passwordHash: text('password_hash'),
  role: text('role').notNull().default('traveller'),
  requestedRole: text('requested_role'),
  approvalStatus: text('approval_status').notNull().default('approved'),
  registrationProfileJson: jsonb('registration_profile_json'),
  reviewedByUid: text('reviewed_by_uid'),
  reviewedAt: timestamp('reviewed_at'),
  rejectionReason: text('rejection_reason'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const bookings = pgTable('bookings', {
  id: text('id').primaryKey(),
  userUid: text('user_uid').references(() => users.uid, { onDelete: 'set null' }),
  reference: text('reference').notNull().unique(),
  tourCode: text('tour_code'),
  tourType: text('tour_type'),
  tourId: text('tour_id').notNull(),
  tourSlug: text('tour_slug').notNull(),
  tourTitle: text('tour_title').notNull(),
  tourImage: text('tour_image').notNull().default(''),
  departureDate: text('departure_date').notNull(),
  guests: integer('guests').notNull(),
  totalPriceCents: integer('total_price_cents').notNull(),
  currency: text('currency').notNull().default('USD'),
  leadName: text('lead_name').notNull(),
  leadEmail: text('lead_email').notNull(),
  leadPhone: text('lead_phone').notNull().default(''),
  specialRequests: text('special_requests'),
  emergencyContactName: text('emergency_contact_name'),
  emergencyContactPhone: text('emergency_contact_phone'),
  dietaryNotes: text('dietary_notes'),
  travellersJson: jsonb('travellers_json'),
  flightDetailsJson: jsonb('flight_details_json'),
  paymentStatus: text('payment_status').notNull().default('paid'),
  paymentPlan: text('payment_plan'),
  installmentTerms: integer('installment_terms'),
  grossTotalCents: integer('gross_total_cents'),
  promoCode: text('promo_code'),
  promoDiscountCents: integer('promo_discount_cents'),
  fullPayDiscountCents: integer('full_pay_discount_cents'),
  paidAmountCents: integer('paid_amount_cents'),
  remainingBalanceCents: integer('remaining_balance_cents'),
  stripePaymentIntentId: text('stripe_payment_intent_id'),
  installmentsJson: jsonb('installments_json'),
  status: text('status').notNull().default('confirmed'),
  assignedGuide: text('assigned_guide'),
  internalNotes: text('internal_notes'),
  isAdvisorBooking: boolean('is_advisor_booking').notNull().default(false),
  advisorDetailsJson: jsonb('advisor_details_json'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const departures = pgTable('departures', {
  id: text('id').primaryKey(),
  tourCode: text('tour_code'),
  tourId: text('tour_id').notNull(),
  tourTitle: text('tour_title').notNull(),
  tourSlug: text('tour_slug').notNull(),
  startDate: text('start_date').notNull(),
  endDate: text('end_date').notNull(),
  capacity: integer('capacity').notNull(),
  bookedSeats: integer('booked_seats').notNull().default(0),
  priceCents: integer('price_cents').notNull(),
  depositCents: integer('deposit_cents').notNull().default(0),
  status: text('status').notNull().default('guaranteed'),
  assignedGuide: text('assigned_guide'),
  driverVehicle: text('driver_vehicle'),
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const inquiries = pgTable('inquiries', {
  id: text('id').primaryKey(),
  userUid: text('user_uid').references(() => users.uid, { onDelete: 'set null' }),
  name: text('name').notNull(),
  email: text('email').notNull(),
  phone: text('phone'),
  destination: text('destination'),
  travelDate: text('travel_date'),
  guests: text('guests'),
  message: text('message').notNull(),
  status: text('status').notNull().default('new'),
  assignedStaff: text('assigned_staff'),
  internalNotes: text('internal_notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const guides = pgTable('guides', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  licenseNo: text('license_no').notNull(),
  languagesJson: jsonb('languages_json').notNull(),
  speciality: text('speciality').notNull(),
  phone: text('phone').notNull(),
  email: text('email').notNull(),
  status: text('status').notNull().default('available'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const advisors = pgTable('advisors', {
  id: text('id').primaryKey(),
  userUid: text('user_uid').references(() => users.uid, { onDelete: 'set null' }),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  agencyName: text('agency_name').notNull(),
  iataClia: text('iata_clia'),
  phone: text('phone'),
  country: text('country'),
  defaultCommissionRate: integer('default_commission_rate').notNull().default(20),
  joinedDate: text('joined_date').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const reviews = pgTable('reviews', {
  id: text('id').primaryKey(),
  userUid: text('user_uid').references(() => users.uid, { onDelete: 'set null' }),
  tourSlug: text('tour_slug').notNull(),
  tourTitle: text('tour_title'),
  authorName: text('author_name').notNull(),
  authorLocation: text('author_location'),
  travelDate: text('travel_date'),
  rating: integer('rating').notNull(),
  title: text('title').notNull(),
  comment: text('comment').notNull(),
  recommended: boolean('recommended').notNull().default(true),
  verifiedBooking: boolean('verified_booking').notNull().default(false),
  helpfulCount: integer('helpful_count').notNull().default(0),
  categoryRatingsJson: jsonb('category_ratings_json'),
  hostReplyJson: jsonb('host_reply_json'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const siteContent = pgTable('site_content', {
  key: text('key').primaryKey(),
  dataJson: jsonb('data_json').notNull(),
  updatedByUid: text('updated_by_uid'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const tourOverrides = pgTable('tour_overrides', {
  tourId: text('tour_id').primaryKey(),
  deleted: boolean('deleted').notNull().default(false),
  dataJson: jsonb('data_json'),
  seatOverridesJson: jsonb('seat_overrides_json'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const promoCodes = pgTable('promo_codes', {
  id: text('id').primaryKey(),
  code: text('code').notNull().unique(),
  description: text('description').notNull().default(''),
  discountType: text('discount_type').notNull(),
  discountValue: integer('discount_value').notNull(),
  currency: text('currency').notNull().default('USD'),
  scope: text('scope').notNull().default('all'),
  minOrderCents: integer('min_order_cents').notNull().default(0),
  maxUses: integer('max_uses'),
  usedCount: integer('used_count').notNull().default(0),
  expiresAt: text('expires_at'),
  active: boolean('active').notNull().default(true),
  stackableWithFullPayDiscount: boolean('stackable_with_full_pay_discount').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const journalPosts = pgTable('journal_posts', {
  id: text('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  wpId: integer('wp_id'),
  soroArticleId: text('soro_article_id'),
  title: text('title').notNull(),
  excerpt: text('excerpt').notNull(),
  body: text('body').notNull(),
  coverImage: text('cover_image'),
  tagsJson: jsonb('tags_json').notNull(),
  category: text('category').notNull().default('Travel Journal'),
  metaDescription: text('meta_description'),
  focusKeyword: text('focus_keyword'),
  status: text('status').notNull().default('published'),
  source: text('source').notNull().default('local'),
  contentFormat: text('content_format').notNull().default('html'),
  readingTimeMinutes: integer('reading_time_minutes').notNull().default(4),
  authorName: text('author_name'),
  publishedAt: text('published_at').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const mediaAssets = pgTable('media_assets', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  category: text('category').notNull().default('general'),
  mimeType: text('mime_type').notNull(),
  byteSize: integer('byte_size').notNull(),
  storageUrl: text('storage_url').notNull(),
  dataBase64: text('data_base64'),
  altText: text('alt_text'),
  uploadedByUid: text('uploaded_by_uid').references(() => users.uid, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const appSettings = pgTable('app_settings', {
  key: text('key').primaryKey(),
  dataJson: jsonb('data_json').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  bookings: many(bookings),
  inquiries: many(inquiries),
  reviews: many(reviews),
  advisors: many(advisors),
  mediaAssets: many(mediaAssets),
}));

export const bookingsRelations = relations(bookings, ({ one }) => ({
  user: one(users, {
    fields: [bookings.userUid],
    references: [users.uid],
  }),
}));

export const inquiriesRelations = relations(inquiries, ({ one }) => ({
  user: one(users, {
    fields: [inquiries.userUid],
    references: [users.uid],
  }),
}));

export const reviewsRelations = relations(reviews, ({ one }) => ({
  user: one(users, {
    fields: [reviews.userUid],
    references: [users.uid],
  }),
}));

export const advisorsRelations = relations(advisors, ({ one }) => ({
  user: one(users, {
    fields: [advisors.userUid],
    references: [users.uid],
  }),
}));

export const mediaAssetsRelations = relations(mediaAssets, ({ one }) => ({
  uploader: one(users, {
    fields: [mediaAssets.uploadedByUid],
    references: [users.uid],
  }),
}));
