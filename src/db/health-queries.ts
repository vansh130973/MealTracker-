import { and, asc, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  htActivityLogs,
  htCoachMessages,
  htMealLogs,
  htProfiles,
  htSleepLogs,
  htWaterLogs,
  htWeightLogs,
} from './schema.ts';
import { calculateBmrAndTargets } from '../nutrition/rules.ts';
import { getSubscriptionStatusForProfileId } from './billing-queries.ts';
import { isAllowlistedAdminEmail } from '../admin/rules.ts';
import type {
  ActivityLevel,
  DietPreference,
  Gender,
  GoalType,
  HealthAppState,
  MealSlot,
  SleepQuality,
  ThemeMode,
} from '../nutrition/types.ts';

async function ensureProfile(uid: string, email: string, name?: string) {
  const existing = await db.select().from(htProfiles).where(eq(htProfiles.uid, uid)).limit(1);
  if (existing.length > 0) return existing[0];

  const defaultInput = {
    age: 27,
    gender: 'male' as Gender,
    heightCm: 175,
    weightKg: 74,
    activityLevel: 'light' as ActivityLevel,
    goal: 'lose' as GoalType,
  };
  const { targets } = calculateBmrAndTargets(defaultInput);
  const displayName = (name && name.trim()) || email.split('@')[0] || 'Member';

  const isInitialAdmin = isAllowlistedAdminEmail(email, process.env['ADMIN_EMAILS']);
  const [created] = await db
    .insert(htProfiles)
    .values({
      uid,
      email: email || `${uid}@vitalplate.app`,
      name: displayName.slice(0, 60),
      age: defaultInput.age,
      gender: defaultInput.gender,
      heightCm: defaultInput.heightCm,
      weightKg: defaultInput.weightKg.toFixed(1),
      targetWeightKg: '69.0',
      activityLevel: defaultInput.activityLevel,
      goal: defaultInput.goal,
      dietPreference: 'veg',
      theme: 'light',
      calorieTarget: targets.calories,
      proteinTargetG: targets.proteinG,
      carbsTargetG: targets.carbsG,
      fatTargetG: targets.fatG,
      fiberTargetG: targets.fiberG,
      waterTargetMl: targets.waterMl,
      stepsTarget: targets.stepsTarget,
      onboarded: false,
      role: isInitialAdmin ? 'admin' : 'user',
      isAdmin: isInitialAdmin,
    })
    .returning();

  return created;
}

export async function getHealthStateForUid(
  uid: string,
  email: string,
  name?: string
): Promise<HealthAppState> {
  const row = await ensureProfile(uid, email, name);

  const [meals, waterLogs, sleepLogs, activities, weights, coachMessages, subscription] =
    await Promise.all([
    db
      .select()
      .from(htMealLogs)
      .where(eq(htMealLogs.profileId, row.id))
      .orderBy(desc(htMealLogs.logDate), desc(htMealLogs.createdAt))
      .limit(200),
    db
      .select()
      .from(htWaterLogs)
      .where(eq(htWaterLogs.profileId, row.id))
      .orderBy(desc(htWaterLogs.logDate), desc(htWaterLogs.createdAt))
      .limit(120),
    db
      .select()
      .from(htSleepLogs)
      .where(eq(htSleepLogs.profileId, row.id))
      .orderBy(desc(htSleepLogs.logDate), desc(htSleepLogs.createdAt))
      .limit(60),
    db
      .select()
      .from(htActivityLogs)
      .where(eq(htActivityLogs.profileId, row.id))
      .orderBy(desc(htActivityLogs.logDate), desc(htActivityLogs.createdAt))
      .limit(120),
    db
      .select()
      .from(htWeightLogs)
      .where(eq(htWeightLogs.profileId, row.id))
      .orderBy(asc(htWeightLogs.logDate), asc(htWeightLogs.createdAt))
      .limit(90),
    db
      .select()
      .from(htCoachMessages)
      .where(eq(htCoachMessages.profileId, row.id))
      .orderBy(asc(htCoachMessages.createdAt))
      .limit(80),
    getSubscriptionStatusForProfileId(row.id),
  ]);

  return {
    profile: {
      name: row.name,
      email: row.email,
      age: row.age,
      gender: row.gender as Gender,
      heightCm: row.heightCm,
      weightKg: Number(row.weightKg),
      targetWeightKg: Number(row.targetWeightKg),
      activityLevel: row.activityLevel as ActivityLevel,
      goal: row.goal as GoalType,
      dietPreference: row.dietPreference as DietPreference,
      theme: row.theme as ThemeMode,
      onboarded: row.onboarded,
      targets: {
        calories: row.calorieTarget,
        proteinG: row.proteinTargetG,
        carbsG: row.carbsTargetG,
        fatG: row.fatTargetG,
        fiberG: row.fiberTargetG,
        waterMl: row.waterTargetMl,
        stepsTarget: row.stepsTarget,
      },
    },
    meals: meals.map((m) => ({
      id: String(m.id),
      date: m.logDate,
      slot: m.slot as MealSlot,
      name: m.name,
      servingLabel: m.servingLabel,
      quantity: Number(m.quantity),
      calories: m.calories,
      proteinG: Number(m.proteinG),
      carbsG: Number(m.carbsG),
      fatG: Number(m.fatG),
      fiberG: Number(m.fiberG),
      source: m.source as 'catalog' | 'snap' | 'custom',
      healthScore: m.healthScore ?? undefined,
      createdAt: m.createdAt.toISOString(),
    })),
    waterLogs: waterLogs.map((w) => ({
      id: String(w.id),
      date: w.logDate,
      amountMl: w.amountMl,
      createdAt: w.createdAt.toISOString(),
    })),
    sleepLogs: sleepLogs.map((s) => ({
      id: String(s.id),
      date: s.logDate,
      hours: Number(s.hours),
      quality: s.quality as SleepQuality,
      createdAt: s.createdAt.toISOString(),
    })),
    activities: activities.map((a) => ({
      id: String(a.id),
      date: a.logDate,
      activityType: a.activityType,
      name: a.name,
      durationMin: a.durationMin,
      caloriesBurned: a.caloriesBurned,
      stepsAdded: a.stepsAdded,
      createdAt: a.createdAt.toISOString(),
    })),
    weights: weights.map((wt) => ({
      id: String(wt.id),
      date: wt.logDate,
      weightKg: Number(wt.weightKg),
      note: wt.note,
      createdAt: wt.createdAt.toISOString(),
    })),
    coachMessages: coachMessages.map((msg) => ({
      id: String(msg.id),
      role: msg.role as 'user' | 'assistant',
      content: msg.content,
      createdAt: msg.createdAt.toISOString(),
    })),
    subscription,
    role:
      row.role === 'admin' ||
      row.isAdmin ||
      isAllowlistedAdminEmail(row.email, process.env['ADMIN_EMAILS'])
        ? 'admin'
        : 'user',
    isAdmin: Boolean(
      row.role === 'admin' ||
        row.isAdmin ||
        isAllowlistedAdminEmail(row.email, process.env['ADMIN_EMAILS'])
    ),
  };
}

export async function updateHealthProfileForUid(
  uid: string,
  email: string,
  input: {
    name: string;
    age: number;
    gender: Gender;
    heightCm: number;
    weightKg: number;
    targetWeightKg: number;
    activityLevel: ActivityLevel;
    goal: GoalType;
    dietPreference: DietPreference;
    theme: ThemeMode;
  }
) {
  const existing = await ensureProfile(uid, email, input.name);
  const { targets } = calculateBmrAndTargets({
    age: input.age,
    gender: input.gender,
    heightCm: input.heightCm,
    weightKg: input.weightKg,
    activityLevel: input.activityLevel,
    goal: input.goal,
  });

  await db
    .update(htProfiles)
    .set({
      name: input.name,
      age: input.age,
      gender: input.gender,
      heightCm: input.heightCm,
      weightKg: input.weightKg.toFixed(1),
      targetWeightKg: input.targetWeightKg.toFixed(1),
      activityLevel: input.activityLevel,
      goal: input.goal,
      dietPreference: input.dietPreference,
      theme: input.theme,
      calorieTarget: targets.calories,
      proteinTargetG: targets.proteinG,
      carbsTargetG: targets.carbsG,
      fatTargetG: targets.fatG,
      fiberTargetG: targets.fiberG,
      waterTargetMl: targets.waterMl,
      stepsTarget: targets.stepsTarget,
      updatedAt: new Date(),
    })
    .where(eq(htProfiles.id, existing.id));

  return getHealthStateForUid(uid, email, input.name);
}

export async function addMealsForUid(
  uid: string,
  email: string,
  items: Array<{
    date: string;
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
  }>
) {
  const profile = await ensureProfile(uid, email);
  if (items.length > 0) {
    await db.insert(htMealLogs).values(
      items.map((item) => ({
        profileId: profile.id,
        logDate: item.date,
        slot: item.slot,
        name: item.name,
        servingLabel: item.servingLabel,
        quantity: item.quantity.toFixed(2),
        calories: Math.round(item.calories),
        proteinG: item.proteinG.toFixed(1),
        carbsG: item.carbsG.toFixed(1),
        fatG: item.fatG.toFixed(1),
        fiberG: item.fiberG.toFixed(1),
        source: item.source,
        healthScore: item.healthScore ?? null,
      }))
    );
  }
  return getHealthStateForUid(uid, email);
}

export async function deleteMealForUid(uid: string, email: string, mealId: number) {
  const profile = await ensureProfile(uid, email);
  await db
    .delete(htMealLogs)
    .where(and(eq(htMealLogs.id, mealId), eq(htMealLogs.profileId, profile.id)));
  return getHealthStateForUid(uid, email);
}

export async function addWaterForUid(uid: string, email: string, date: string, amountMl: number) {
  const profile = await ensureProfile(uid, email);
  await db.insert(htWaterLogs).values({
    profileId: profile.id,
    logDate: date,
    amountMl: Math.round(amountMl),
  });
  return getHealthStateForUid(uid, email);
}

export async function addSleepForUid(
  uid: string,
  email: string,
  date: string,
  hours: number,
  quality: SleepQuality
) {
  const profile = await ensureProfile(uid, email);
  await db.insert(htSleepLogs).values({
    profileId: profile.id,
    logDate: date,
    hours: hours.toFixed(1),
    quality,
  });
  return getHealthStateForUid(uid, email);
}

export async function addActivityForUid(
  uid: string,
  email: string,
  input: {
    date: string;
    activityType: string;
    name: string;
    durationMin: number;
    caloriesBurned: number;
    stepsAdded: number;
  }
) {
  const profile = await ensureProfile(uid, email);
  await db.insert(htActivityLogs).values({
    profileId: profile.id,
    logDate: input.date,
    activityType: input.activityType,
    name: input.name,
    durationMin: input.durationMin,
    caloriesBurned: input.caloriesBurned,
    stepsAdded: input.stepsAdded,
  });
  return getHealthStateForUid(uid, email);
}

export async function deleteActivityForUid(uid: string, email: string, activityId: number) {
  const profile = await ensureProfile(uid, email);
  await db
    .delete(htActivityLogs)
    .where(and(eq(htActivityLogs.id, activityId), eq(htActivityLogs.profileId, profile.id)));
  return getHealthStateForUid(uid, email);
}

export async function addWeightForUid(
  uid: string,
  email: string,
  date: string,
  weightKg: number,
  note: string
) {
  const profile = await ensureProfile(uid, email);
  await db.insert(htWeightLogs).values({
    profileId: profile.id,
    logDate: date,
    weightKg: weightKg.toFixed(1),
    note,
  });
  await db
    .update(htProfiles)
    .set({ weightKg: weightKg.toFixed(1), updatedAt: new Date() })
    .where(eq(htProfiles.id, profile.id));
  return getHealthStateForUid(uid, email);
}

export async function appendCoachMessagesForUid(
  uid: string,
  email: string,
  userContent: string,
  assistantContent: string
) {
  const profile = await ensureProfile(uid, email);
  await db.insert(htCoachMessages).values([
    { profileId: profile.id, role: 'user', content: userContent },
    { profileId: profile.id, role: 'assistant', content: assistantContent },
  ]);
  return getHealthStateForUid(uid, email);
}
