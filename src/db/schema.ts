import {
  boolean,
  index,
  integer,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

// 1. User Health Profiles & Personalized Targets
export const htProfiles = pgTable(
  'ht_profiles',
  {
    id: serial('id').primaryKey(),
    uid: text('uid').notNull().unique(),
    email: text('email').notNull(),
    name: text('name').notNull(),
    age: integer('age').notNull().default(27),
    gender: text('gender').notNull().default('male'),
    heightCm: integer('height_cm').notNull().default(175),
    weightKg: numeric('weight_kg', { precision: 5, scale: 1 }).notNull().default('74.0'),
    targetWeightKg: numeric('target_weight_kg', { precision: 5, scale: 1 }).notNull().default('69.0'),
    activityLevel: text('activity_level').notNull().default('light'),
    goal: text('goal').notNull().default('lose'),
    dietPreference: text('diet_preference').notNull().default('veg'),
    theme: text('theme').notNull().default('light'),
    calorieTarget: integer('calorie_target').notNull().default(1940),
    proteinTargetG: integer('protein_target_g').notNull().default(136),
    carbsTargetG: integer('carbs_target_g').notNull().default(223),
    fatTargetG: integer('fat_target_g').notNull().default(56),
    fiberTargetG: integer('fiber_target_g').notNull().default(27),
    waterTargetMl: integer('water_target_ml').notNull().default(2600),
    stepsTarget: integer('steps_target').notNull().default(9000),
    onboarded: boolean('onboarded').notNull().default(true),
    role: text('role').notNull().default('user'), // user | admin
    isAdmin: boolean('is_admin').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('ht_profiles_uid_idx').on(table.uid)]
);

// 2. Daily Meal Diary Entries
export const htMealLogs = pgTable(
  'ht_meal_logs',
  {
    id: serial('id').primaryKey(),
    profileId: integer('profile_id')
      .references(() => htProfiles.id, { onDelete: 'cascade' })
      .notNull(),
    logDate: text('log_date').notNull(), // YYYY-MM-DD
    slot: text('slot').notNull(), // breakfast | morning_snack | lunch | evening_snack | dinner
    name: text('name').notNull(),
    servingLabel: text('serving_label').notNull(),
    quantity: numeric('quantity', { precision: 5, scale: 2 }).notNull().default('1'),
    calories: integer('calories').notNull(),
    proteinG: numeric('protein_g', { precision: 6, scale: 1 }).notNull().default('0'),
    carbsG: numeric('carbs_g', { precision: 6, scale: 1 }).notNull().default('0'),
    fatG: numeric('fat_g', { precision: 6, scale: 1 }).notNull().default('0'),
    fiberG: numeric('fiber_g', { precision: 6, scale: 1 }).notNull().default('0'),
    source: text('source').notNull().default('catalog'),
    healthScore: integer('health_score'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('ht_meal_logs_profile_date_idx').on(table.profileId, table.logDate)]
);

// 3. Water Intake Logs
export const htWaterLogs = pgTable(
  'ht_water_logs',
  {
    id: serial('id').primaryKey(),
    profileId: integer('profile_id')
      .references(() => htProfiles.id, { onDelete: 'cascade' })
      .notNull(),
    logDate: text('log_date').notNull(),
    amountMl: integer('amount_ml').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('ht_water_logs_profile_date_idx').on(table.profileId, table.logDate)]
);

// 4. Sleep Logs
export const htSleepLogs = pgTable(
  'ht_sleep_logs',
  {
    id: serial('id').primaryKey(),
    profileId: integer('profile_id')
      .references(() => htProfiles.id, { onDelete: 'cascade' })
      .notNull(),
    logDate: text('log_date').notNull(),
    hours: numeric('hours', { precision: 4, scale: 1 }).notNull(),
    quality: text('quality').notNull().default('good'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('ht_sleep_logs_profile_date_idx').on(table.profileId, table.logDate)]
);

// 5. Activity & Workout Burn Logs
export const htActivityLogs = pgTable(
  'ht_activity_logs',
  {
    id: serial('id').primaryKey(),
    profileId: integer('profile_id')
      .references(() => htProfiles.id, { onDelete: 'cascade' })
      .notNull(),
    logDate: text('log_date').notNull(),
    activityType: text('activity_type').notNull(),
    name: text('name').notNull(),
    durationMin: integer('duration_min').notNull(),
    caloriesBurned: integer('calories_burned').notNull(),
    stepsAdded: integer('steps_added').notNull().default(0),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('ht_activity_logs_profile_date_idx').on(table.profileId, table.logDate)]
);

// 6. Body Weight Check-Ins
export const htWeightLogs = pgTable(
  'ht_weight_logs',
  {
    id: serial('id').primaryKey(),
    profileId: integer('profile_id')
      .references(() => htProfiles.id, { onDelete: 'cascade' })
      .notNull(),
    logDate: text('log_date').notNull(),
    weightKg: numeric('weight_kg', { precision: 5, scale: 1 }).notNull(),
    note: text('note').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('ht_weight_logs_profile_idx').on(table.profileId)]
);

// 7. AI Nutrition Coach Messages
export const htCoachMessages = pgTable(
  'ht_coach_messages',
  {
    id: serial('id').primaryKey(),
    profileId: integer('profile_id')
      .references(() => htProfiles.id, { onDelete: 'cascade' })
      .notNull(),
    role: text('role').notNull(), // user | assistant
    content: text('content').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('ht_coach_messages_profile_idx').on(table.profileId)]
);

// 8. User Pro Subscriptions (server-authoritative entitlement for AI Snap & Coach)
export const htSubscriptions = pgTable(
  'ht_subscriptions',
  {
    id: serial('id').primaryKey(),
    profileId: integer('profile_id')
      .references(() => htProfiles.id, { onDelete: 'cascade' })
      .notNull()
      .unique(),
    planId: text('plan_id').notNull().default('free'), // free | pro_monthly | pro_semiannual | pro_yearly | friend_free
    status: text('status').notNull().default('inactive'), // inactive | active
    currentPeriodEnd: timestamp('current_period_end'),
    lastPaymentId: text('last_payment_id'),
    grantedBy: text('granted_by'),
    grantNote: text('grant_note'),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('ht_subscriptions_profile_idx').on(table.profileId)]
);

// 9. Payment Orders (tracks Razorpay orders for replay-safe fulfillment)
export const htPaymentOrders = pgTable(
  'ht_payment_orders',
  {
    id: serial('id').primaryKey(),
    profileId: integer('profile_id')
      .references(() => htProfiles.id, { onDelete: 'cascade' })
      .notNull(),
    planId: text('plan_id').notNull(), // pro_monthly | pro_semiannual | pro_yearly
    amountPaise: integer('amount_paise').notNull(),
    currency: text('currency').notNull().default('INR'),
    provider: text('provider').notNull().default('razorpay'),
    providerOrderId: text('provider_order_id').notNull().unique(),
    providerPaymentId: text('provider_payment_id'),
    status: text('status').notNull().default('created'), // created | paid | failed
    createdAt: timestamp('created_at').defaultNow().notNull(),
    paidAt: timestamp('paid_at'),
  },
  (table) => [index('ht_payment_orders_profile_idx').on(table.profileId)]
);

// 10. Admin-managed Global Meal & Food Catalog (with optional Pro recipe details & built-in overrides)
export const htCatalogFoods = pgTable('ht_catalog_foods', {
  id: serial('id').primaryKey(),
  sourceKey: text('source_key').unique(), // matches FOOD_CATALOG id when overriding/hiding a built-in meal
  isHidden: boolean('is_hidden').notNull().default(false),
  name: text('name').notNull(),
  category: text('category').notNull(),
  servingLabel: text('serving_label').notNull(),
  calories: integer('calories').notNull(),
  proteinG: numeric('protein_g', { precision: 6, scale: 1 }).notNull().default('0'),
  carbsG: numeric('carbs_g', { precision: 6, scale: 1 }).notNull().default('0'),
  fatG: numeric('fat_g', { precision: 6, scale: 1 }).notNull().default('0'),
  fiberG: numeric('fiber_g', { precision: 6, scale: 1 }).notNull().default('0'),
  diet: text('diet').notNull().default('veg'),
  popular: boolean('popular').notNull().default(false),
  prepTimeMin: integer('prep_time_min').notNull().default(15),
  cookTimeMin: integer('cook_time_min').notNull().default(15),
  difficulty: text('difficulty').notNull().default('Easy'),
  ingredientsJson: text('ingredients_json').notNull().default('[]'),
  instructionsJson: text('instructions_json').notNull().default('[]'),
  healthTip: text('health_tip').notNull().default(''),
  createdBy: text('created_by'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 11. Global UI & App Configuration (single row id = 1)
export const htUiSettings = pgTable('ht_ui_settings', {
  id: integer('id').primaryKey().default(1),
  brandName: text('brand_name').notNull().default('VitalPlate'),
  primaryColor: text('primary_color').notNull().default('#009B77'),
  announcementText: text('announcement_text').notNull().default(''),
  announcementEnabled: boolean('announcement_enabled').notNull().default(false),
  heroTagline: text('hero_tagline').notNull().default('Good day'),
  showQuickWater: boolean('show_quick_water').notNull().default(true),
  showQuickSteps: boolean('show_quick_steps').notNull().default(true),
  showCoachCard: boolean('show_coach_card').notNull().default(true),
  defaultTheme: text('default_theme').notNull().default('light'),
  paywallEnabled: boolean('paywall_enabled').notNull().default(true),
  maintenanceMode: boolean('maintenance_mode').notNull().default(false),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});
