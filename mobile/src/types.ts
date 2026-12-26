export type NavTab = 'home' | 'snap' | 'meals' | 'trackers' | 'coach' | 'profile' | 'admin';

export type MealSlot =
  | 'breakfast'
  | 'morning_snack'
  | 'lunch'
  | 'evening_snack'
  | 'dinner';

export type Gender = 'female' | 'male' | 'other';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active';
export type GoalType = 'lose' | 'maintain' | 'gain';
export type DietPreference = 'veg' | 'eggetarian' | 'non_veg' | 'vegan';
export type FoodDietTag = 'veg' | 'egg' | 'non_veg' | 'vegan';
export type SleepQuality = 'poor' | 'fair' | 'good' | 'great';
export type ThemeMode = 'light' | 'dark';
export type UserRole = 'user' | 'admin';
export type MealDifficulty = 'Easy' | 'Medium' | 'Hard';

export interface MacroTargets {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  waterMl: number;
  stepsTarget: number;
}

export interface HealthProfile {
  name: string;
  email: string;
  age: number;
  gender: Gender;
  heightCm: number;
  weightKg: number;
  targetWeightKg: number;
  activityLevel: ActivityLevel;
  goal: GoalType;
  dietPreference: DietPreference;
  theme: ThemeMode;
  targets: MacroTargets;
  onboarded: boolean;
}

export interface FoodCatalogItem {
  id: string;
  name: string;
  category: string;
  servingLabel: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  diet: FoodDietTag;
  popular?: boolean;
}

export interface AdminFoodItem extends FoodCatalogItem {
  prepTimeMin: number;
  cookTimeMin: number;
  difficulty: MealDifficulty;
  ingredients: string[];
  instructions: string[];
  healthTip: string;
  isCustom?: boolean;
  isHidden?: boolean;
  isOverridden?: boolean;
}

export interface AdminUserRow {
  id: number;
  uid: string;
  email: string;
  name: string;
  goal: string;
  dietPreference: string;
  isAdmin: boolean;
  isEnvAdmin: boolean;
  isPro: boolean;
  planId: string;
  currentPeriodEnd: string | null;
  grantedBy: string | null;
  grantNote: string | null;
  totalMeals: number;
  totalSpentInr: number;
  createdAt: string;
}

export interface AdminTransactionRow {
  id: number;
  profileId: number;
  userName: string;
  userEmail: string;
  planId: string;
  amountPaise: number;
  amountInr: number;
  currency: string;
  provider: string;
  providerOrderId: string;
  providerPaymentId: string | null;
  status: string;
  createdAt: string;
  paidAt: string | null;
}

export interface AdminMetrics {
  totalUsers: number;
  activeProUsers: number;
  friendProUsers: number;
  paidProUsers: number;
  adminUsers: number;
  totalMealsLogged: number;
  totalOrders: number;
  paidOrdersCount: number;
  pendingOrders: number;
  failedOrders: number;
  totalRevenueInr: number;
  customFoodsCount: number;
}

export const FOOD_CATEGORIES = [
  'Breads & Grains',
  'Dals & Curries',
  'Protein Mains',
  'Breakfast',
  'Snacks',
  'Sides & Salads',
  'Fruits & Nuts',
  'Dairy & Drinks',
] as const;

export interface MealLogEntry {
  id: string;
  date: string; // YYYY-MM-DD
  slot: MealSlot;
  name: string;
  servingLabel: string;
  quantity: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  source: 'catalog' | 'snap' | 'custom';
  healthScore?: number;
  createdAt: string;
}

export interface WaterEntry {
  id: string;
  date: string; // YYYY-MM-DD
  amountMl: number;
  createdAt: string;
}

export interface SleepEntry {
  id: string;
  date: string; // YYYY-MM-DD
  hours: number;
  quality: SleepQuality;
  createdAt: string;
}

export interface ActivityEntry {
  id: string;
  date: string; // YYYY-MM-DD
  activityType: string;
  name: string;
  durationMin: number;
  caloriesBurned: number;
  stepsAdded: number;
  createdAt: string;
}

export interface WeightEntry {
  id: string;
  date: string; // YYYY-MM-DD
  weightKg: number;
  note: string;
  createdAt: string;
}

export interface CoachMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

export interface SnapDetectedDish {
  name: string;
  servingLabel: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
}

export interface SnapAnalysisResult {
  mealTitle: string;
  healthScore: number;
  healthLabel: string;
  summary: string;
  tip: string;
  items: SnapDetectedDish[];
  totals: {
    calories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    fiberG: number;
  };
}

export interface DailySummary {
  date: string;
  eatenCalories: number;
  burnedCalories: number;
  remainingCalories: number;
  netCalories: number;
  calorieTarget: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  waterMl: number;
  steps: number;
  sleepHours: number;
  sleepQuality: SleepQuality | null;
  bySlot: Record<MealSlot, { calories: number; items: MealLogEntry[] }>;
}

export interface SubscriptionStatus {
  planId: 'free' | 'pro_monthly' | 'pro_semiannual' | 'pro_yearly' | 'friend_free';
  status: 'inactive' | 'active';
  isActive: boolean;
  currentPeriodEnd: string | null;
  paymentsConfigured: boolean;
  grantedBy?: string | null;
  grantNote?: string | null;
}

export interface HealthAppState {
  profile: HealthProfile;
  meals: MealLogEntry[];
  waterLogs: WaterEntry[];
  sleepLogs: SleepEntry[];
  activities: ActivityEntry[];
  weights: WeightEntry[];
  coachMessages: CoachMessage[];
  subscription: SubscriptionStatus;
  role?: UserRole;
  isAdmin?: boolean;
}

export const MEAL_SLOTS: Array<{
  key: MealSlot;
  label: string;
  shortLabel: string;
  suggestedRange: string;
}> = [
  { key: 'breakfast', label: 'Breakfast', shortLabel: 'Breakfast', suggestedRange: '8:00 AM' },
  {
    key: 'morning_snack',
    label: 'Morning Snack',
    shortLabel: 'AM Snack',
    suggestedRange: '11:00 AM',
  },
  { key: 'lunch', label: 'Lunch', shortLabel: 'Lunch', suggestedRange: '1:30 PM' },
  {
    key: 'evening_snack',
    label: 'Evening Snack',
    shortLabel: 'PM Snack',
    suggestedRange: '5:00 PM',
  },
  { key: 'dinner', label: 'Dinner', shortLabel: 'Dinner', suggestedRange: '8:00 PM' },
];

export const ACTIVITY_PRESETS: Array<{
  id: string;
  name: string;
  met: number;
  stepsPerMin: number;
}> = [
  { id: 'walk', name: 'Brisk Walk', met: 3.8, stepsPerMin: 105 },
  { id: 'run', name: 'Jogging / Run', met: 8.3, stepsPerMin: 155 },
  { id: 'yoga', name: 'Yoga Flow', met: 3.0, stepsPerMin: 0 },
  { id: 'gym', name: 'Strength Training', met: 5.5, stepsPerMin: 15 },
  { id: 'cycle', name: 'Cycling', met: 6.8, stepsPerMin: 0 },
  { id: 'hiit', name: 'Home HIIT', met: 8.0, stepsPerMin: 40 },
  { id: 'swim', name: 'Swimming', met: 7.0, stepsPerMin: 0 },
  { id: 'badminton', name: 'Badminton', met: 5.5, stepsPerMin: 70 },
];
