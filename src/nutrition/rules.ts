import type {
  ActivityEntry,
  ActivityLevel,
  DailySummary,
  DietPreference,
  FoodCatalogItem,
  Gender,
  GoalType,
  HealthAppState,
  HealthProfile,
  MacroTargets,
  MealLogEntry,
  MealSlot,
  SleepEntry,
  WaterEntry,
} from './types.ts';

const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
};

const GOAL_ADJUSTMENTS: Record<GoalType, number> = {
  lose: -400,
  maintain: 0,
  gain: 300,
};

const STEP_TARGETS: Record<GoalType, number> = {
  lose: 9000,
  maintain: 8000,
  gain: 7500,
};

export function toDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getLastNDays(days: number, anchor: Date = new Date()): string[] {
  const list: string[] = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() - i);
    list.push(toDateKey(d));
  }
  return list;
}

export function formatShortDay(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('en-IN', { weekday: 'short' });
}

export function roundOne(value: number): number {
  return Math.round(value * 10) / 10;
}

export function calculateBmrAndTargets(input: {
  age: number;
  gender: Gender;
  heightCm: number;
  weightKg: number;
  activityLevel: ActivityLevel;
  goal: GoalType;
}): { bmr: number; tdee: number; targets: MacroTargets } {
  const age = Math.max(14, Math.min(95, Math.round(input.age || 28)));
  const heightCm = Math.max(120, Math.min(230, Math.round(input.heightCm || 170)));
  const weightKg = Math.max(35, Math.min(250, Number(input.weightKg || 70)));

  // Mifflin-St Jeor equation
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  const genderOffset = input.gender === 'male' ? 5 : input.gender === 'female' ? -161 : -78;
  const bmr = Math.round(base + genderOffset);
  const tdee = Math.round(bmr * ACTIVITY_MULTIPLIERS[input.activityLevel]);

  const rawTarget = tdee + GOAL_ADJUSTMENTS[input.goal];
  const minFloor = input.gender === 'male' ? 1500 : input.gender === 'female' ? 1200 : 1350;
  const calories = Math.round(Math.max(minFloor, rawTarget) / 10) * 10;

  // Higher protein ratio when cutting or building lean mass
  const proteinRatio = input.goal === 'lose' ? 0.28 : input.goal === 'gain' ? 0.26 : 0.24;
  const fatRatio = 0.26;
  const proteinG = Math.round((calories * proteinRatio) / 4);
  const fatG = Math.round((calories * fatRatio) / 9);
  const remainingCarbsKcal = Math.max(0, calories - proteinG * 4 - fatG * 9);
  const carbsG = Math.round(remainingCarbsKcal / 4);
  const fiberG = Math.round(Math.max(24, (calories / 1000) * 14));
  const waterMl = Math.round((weightKg * 35) / 100) * 100;

  return {
    bmr,
    tdee,
    targets: {
      calories,
      proteinG,
      carbsG,
      fatG,
      fiberG,
      waterMl: Math.max(2000, Math.min(4500, waterMl)),
      stepsTarget: STEP_TARGETS[input.goal],
    },
  };
}

export function scaleFoodMacros(item: FoodCatalogItem, quantity: number) {
  const safeQty = Math.max(0.25, Math.min(20, Number(quantity) || 1));
  return {
    calories: Math.round(item.calories * safeQty),
    proteinG: roundOne(item.proteinG * safeQty),
    carbsG: roundOne(item.carbsG * safeQty),
    fatG: roundOne(item.fatG * safeQty),
    fiberG: roundOne(item.fiberG * safeQty),
  };
}

export function filterFoods(
  foods: FoodCatalogItem[],
  query: string,
  dietFilter: 'all' | 'veg' | 'vegan' | 'non_veg'
): FoodCatalogItem[] {
  const normalizedQuery = query.trim().toLowerCase();
  return foods.filter((item) => {
    if (dietFilter === 'veg' && item.diet !== 'veg' && item.diet !== 'vegan') {
      return false;
    }
    if (dietFilter === 'vegan' && item.diet !== 'vegan') {
      return false;
    }
    if (dietFilter === 'non_veg' && item.diet !== 'non_veg' && item.diet !== 'egg') {
      return false;
    }
    if (!normalizedQuery) return true;
    return (
      item.name.toLowerCase().includes(normalizedQuery) ||
      item.category.toLowerCase().includes(normalizedQuery) ||
      item.servingLabel.toLowerCase().includes(normalizedQuery)
    );
  });
}

export function estimateActivityCalories(met: number, weightKg: number, durationMin: number): number {
  const safeWeight = Math.max(35, Math.min(250, weightKg || 70));
  const safeMinutes = Math.max(1, Math.min(480, durationMin || 0));
  return Math.round((met * 3.5 * safeWeight) / 200 * safeMinutes);
}

export function calculateHealthScoreFromMacros(totals: {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
}): { score: number; label: string } {
  const cals = Math.max(1, totals.calories);
  const proteinPct = ((totals.proteinG * 4) / cals) * 100;
  const fatPct = ((totals.fatG * 9) / cals) * 100;
  const fiberPer500 = (totals.fiberG / cals) * 500;

  let score = 6.0;
  if (proteinPct >= 22) score += 1.8;
  else if (proteinPct >= 15) score += 1.1;
  else if (proteinPct < 10) score -= 0.8;

  if (fiberPer500 >= 6) score += 1.5;
  else if (fiberPer500 >= 3.5) score += 0.9;
  else if (fiberPer500 < 1.5) score -= 0.6;

  if (fatPct <= 32 && fatPct >= 15) score += 0.7;
  else if (fatPct > 45) score -= 1.2;

  if (cals > 850) score -= 0.7;

  const clamped = Math.max(1, Math.min(10, Math.round(score)));
  const label =
    clamped >= 8
      ? 'Balanced & nutrient-dense'
      : clamped >= 6
        ? 'Solid everyday meal'
        : clamped >= 4
          ? 'Enjoy in moderation'
          : 'Calorie-heavy choice';
  return { score: clamped, label };
}

export function calculateDailySummary(
  state: {
    meals: MealLogEntry[];
    waterLogs: WaterEntry[];
    sleepLogs: SleepEntry[];
    activities: ActivityEntry[];
    calorieTarget: number;
  },
  dateKey: string
): DailySummary {
  const bySlot: Record<MealSlot, { calories: number; items: MealLogEntry[] }> = {
    breakfast: { calories: 0, items: [] },
    morning_snack: { calories: 0, items: [] },
    lunch: { calories: 0, items: [] },
    evening_snack: { calories: 0, items: [] },
    dinner: { calories: 0, items: [] },
  };

  let eatenCalories = 0;
  let proteinG = 0;
  let carbsG = 0;
  let fatG = 0;
  let fiberG = 0;

  for (const meal of state.meals) {
    if (meal.date !== dateKey) continue;
    eatenCalories += meal.calories;
    proteinG += meal.proteinG;
    carbsG += meal.carbsG;
    fatG += meal.fatG;
    fiberG += meal.fiberG;
    bySlot[meal.slot].calories += meal.calories;
    bySlot[meal.slot].items.push(meal);
  }

  let waterMl = 0;
  for (const w of state.waterLogs) {
    if (w.date === dateKey) waterMl += w.amountMl;
  }

  let burnedCalories = 0;
  let steps = 0;
  for (const a of state.activities) {
    if (a.date === dateKey) {
      burnedCalories += a.caloriesBurned;
      steps += a.stepsAdded;
    }
  }

  const sleepForDay = state.sleepLogs
    .filter((s) => s.date === dateKey)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];

  const calorieTarget = Math.max(1200, state.calorieTarget || 1900);
  const netCalories = eatenCalories - burnedCalories;
  const remainingCalories = calorieTarget - eatenCalories + burnedCalories;

  return {
    date: dateKey,
    eatenCalories: Math.round(eatenCalories),
    burnedCalories: Math.round(burnedCalories),
    remainingCalories: Math.round(remainingCalories),
    netCalories: Math.round(netCalories),
    calorieTarget,
    proteinG: roundOne(proteinG),
    carbsG: roundOne(carbsG),
    fatG: roundOne(fatG),
    fiberG: roundOne(fiberG),
    waterMl: Math.round(waterMl),
    steps: Math.round(steps),
    sleepHours: sleepForDay ? roundOne(sleepForDay.hours) : 0,
    sleepQuality: sleepForDay ? sleepForDay.quality : null,
    bySlot,
  };
}

export function buildWeeklyCalorieSeries(
  meals: MealLogEntry[],
  activities: ActivityEntry[],
  calorieTarget: number,
  days = 7,
  anchor: Date = new Date()
): Array<{ date: string; dayLabel: string; eaten: number; burned: number; target: number }> {
  return getLastNDays(days, anchor).map((dateKey) => {
    const eaten = meals
      .filter((m) => m.date === dateKey)
      .reduce((acc, m) => acc + m.calories, 0);
    const burned = activities
      .filter((a) => a.date === dateKey)
      .reduce((acc, a) => acc + a.caloriesBurned, 0);
    return {
      date: dateKey,
      dayLabel: formatShortDay(dateKey),
      eaten: Math.round(eaten),
      burned: Math.round(burned),
      target: calorieTarget,
    };
  });
}

export function calculateStreakDays(meals: MealLogEntry[], anchor: Date = new Date()): number {
  const activeDates = new Set(meals.map((m) => m.date));
  let streak = 0;
  for (let i = 0; i < 30; i += 1) {
    const d = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() - i);
    const key = toDateKey(d);
    if (activeDates.has(key)) {
      streak += 1;
    } else if (i === 0) {
      // Allow streak to stay alive if today has no log yet
      continue;
    } else {
      break;
    }
  }
  return streak;
}

export function createEmptyState(profile: HealthProfile): HealthAppState {
  return {
    profile,
    meals: [],
    waterLogs: [],
    sleepLogs: [],
    activities: [],
    weights: [],
    coachMessages: [],
    subscription: {
      planId: 'free',
      status: 'inactive',
      isActive: false,
      currentPeriodEnd: null,
      paymentsConfigured: false,
    },
    role: 'user',
    isAdmin: false,
  };
}

