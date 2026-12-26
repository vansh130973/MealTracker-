import { desc, eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  htCatalogFoods,
  htMealLogs,
  htPaymentOrders,
  htProfiles,
  htSubscriptions,
  htUiSettings,
} from './schema.ts';
import {
  computeAdminMetrics,
  computeGrantExpiryDate,
  isAllowlistedAdminEmail,
  isSafeHexColor,
} from '../admin/rules.ts';
import { isSubscriptionActive } from '../billing/plans.ts';
import { fulfillPaymentOrder } from './billing-queries.ts';
import { parseJsonStringArray } from '../nutrition/recipes.ts';
import { FOOD_CATALOG } from '../nutrition/foods.ts';
import {
  buildAdminCatalogList,
  buildProMealList,
  BUILT_IN_RECIPES,
  buildDefaultRecipeForCustomFood,
  toFoodCatalogItems,
} from '../nutrition/recipes.ts';
import type {
  FoodCatalogItem,
  MealDifficulty,
  MealSlot,
  ProMealItem,
  ThemeMode,
  UiSettings,
} from '../nutrition/types.ts';

export const DEFAULT_UI_SETTINGS: UiSettings = {
  brandName: 'VitalPlate',
  primaryColor: '#009B77',
  announcementText: '',
  announcementEnabled: false,
  heroTagline: 'Good day',
  showQuickWater: true,
  showQuickSteps: true,
  showCoachCard: true,
  defaultTheme: 'light',
  paywallEnabled: true,
  maintenanceMode: false,
};

export async function isUserAdmin(uid: string, email?: string): Promise<boolean> {
  if (isAllowlistedAdminEmail(email, process.env['ADMIN_EMAILS'])) {
    return true;
  }
  const rows = await db
    .select({ role: htProfiles.role, isAdmin: htProfiles.isAdmin, email: htProfiles.email })
    .from(htProfiles)
    .where(eq(htProfiles.uid, uid))
    .limit(1);
  if (rows.length === 0) return false;
  if (rows[0].role === 'admin' || rows[0].isAdmin) return true;
  return isAllowlistedAdminEmail(rows[0].email, process.env['ADMIN_EMAILS']);
}

export async function getUiSettings(): Promise<UiSettings> {
  const rows = await db.select().from(htUiSettings).where(eq(htUiSettings.id, 1)).limit(1);
  const row = rows[0];
  if (!row) return { ...DEFAULT_UI_SETTINGS };
  return {
    brandName: row.brandName || 'VitalPlate',
    primaryColor: isSafeHexColor(row.primaryColor) ? row.primaryColor : '#009B77',
    announcementText: row.announcementText || '',
    announcementEnabled: Boolean(row.announcementEnabled),
    heroTagline: row.heroTagline || 'Good day',
    showQuickWater: row.showQuickWater,
    showQuickSteps: row.showQuickSteps,
    showCoachCard: row.showCoachCard,
    defaultTheme: (row.defaultTheme === 'dark' ? 'dark' : 'light') as ThemeMode,
    paywallEnabled: row.paywallEnabled,
    maintenanceMode: row.maintenanceMode,
  };
}

export async function updateUiSettings(next: UiSettings): Promise<UiSettings> {
  const safeColor = isSafeHexColor(next.primaryColor) ? next.primaryColor.trim() : '#009B77';
  const payload = {
    id: 1,
    brandName: next.brandName.trim() || 'VitalPlate',
    primaryColor: safeColor,
    announcementText: next.announcementText.trim(),
    announcementEnabled: Boolean(next.announcementEnabled),
    heroTagline: next.heroTagline.trim() || 'Good day',
    showQuickWater: Boolean(next.showQuickWater),
    showQuickSteps: Boolean(next.showQuickSteps),
    showCoachCard: Boolean(next.showCoachCard),
    defaultTheme: next.defaultTheme === 'dark' ? 'dark' : 'light',
    paywallEnabled: Boolean(next.paywallEnabled),
    maintenanceMode: Boolean(next.maintenanceMode),
    updatedAt: new Date(),
  };

  await db
    .insert(htUiSettings)
    .values(payload)
    .onConflictDoUpdate({
      target: htUiSettings.id,
      set: {
        brandName: payload.brandName,
        primaryColor: payload.primaryColor,
        announcementText: payload.announcementText,
        announcementEnabled: payload.announcementEnabled,
        heroTagline: payload.heroTagline,
        showQuickWater: payload.showQuickWater,
        showQuickSteps: payload.showQuickSteps,
        showCoachCard: payload.showCoachCard,
        defaultTheme: payload.defaultTheme,
        paywallEnabled: payload.paywallEnabled,
        maintenanceMode: payload.maintenanceMode,
        updatedAt: payload.updatedAt,
      },
    });

  return getUiSettings();
}

function normalizeDifficulty(value: string | null | undefined): MealDifficulty {
  if (value === 'Medium' || value === 'Hard') return value;
  return 'Easy';
}

export interface CatalogFoodInput {
  name: string;
  category: string;
  servingLabel: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  diet: 'veg' | 'vegan' | 'egg' | 'non_veg';
  popular: boolean;
  prepTimeMin?: number;
  cookTimeMin?: number;
  difficulty?: MealDifficulty;
  ingredients?: string[];
  instructions?: string[];
  healthTip?: string;
}

function mapCatalogRow(f: typeof htCatalogFoods.$inferSelect): ProMealItem {
  return {
    id: f.sourceKey || `db-${f.id}`,
    sourceKey: f.sourceKey || null,
    isHidden: Boolean(f.isHidden),
    isEdited: Boolean(f.sourceKey),
    name: f.name,
    category: f.category,
    servingLabel: f.servingLabel,
    calories: f.calories,
    proteinG: Number(f.proteinG),
    carbsG: Number(f.carbsG),
    fatG: Number(f.fatG),
    fiberG: Number(f.fiberG),
    diet: (f.diet === 'vegan' || f.diet === 'egg' || f.diet === 'non_veg' ? f.diet : 'veg') as FoodCatalogItem['diet'],
    popular: f.popular,
    prepTimeMin: f.prepTimeMin ?? 15,
    cookTimeMin: f.cookTimeMin ?? 15,
    difficulty: normalizeDifficulty(f.difficulty),
    ingredients: parseJsonStringArray(f.ingredientsJson),
    instructions: parseJsonStringArray(f.instructionsJson),
    healthTip: f.healthTip || '',
    isCustom: !f.sourceKey,
  };
}

export async function listCustomProMeals(): Promise<ProMealItem[]> {
  const rows = await db
    .select()
    .from(htCatalogFoods)
    .orderBy(desc(htCatalogFoods.createdAt));

  return rows.map(mapCatalogRow);
}

export async function getMergedUserProMeals(): Promise<ProMealItem[]> {
  const dbRows = await listCustomProMeals();
  return buildProMealList(dbRows);
}

export async function getMergedUserCatalogFoods(): Promise<FoodCatalogItem[]> {
  const meals = await getMergedUserProMeals();
  return toFoodCatalogItems(meals);
}

export async function getAdminCatalogMeals(): Promise<ProMealItem[]> {
  const dbRows = await listCustomProMeals();
  return buildAdminCatalogList(dbRows);
}

export async function listCustomCatalogFoods(): Promise<FoodCatalogItem[]> {
  const rows = await listCustomProMeals();
  return toFoodCatalogItems(rows.filter((r) => !r.sourceKey && !r.isHidden));
}

function buildDbValuesFromInput(input: CatalogFoodInput, adminEmail: string) {
  const cleanIngredients = (input.ingredients || []).map((v) => v.trim()).filter(Boolean).slice(0, 40);
  const cleanInstructions = (input.instructions || []).map((v) => v.trim()).filter(Boolean).slice(0, 30);
  return {
    name: input.name.trim(),
    category: input.category.trim(),
    servingLabel: input.servingLabel.trim(),
    calories: Math.round(input.calories),
    proteinG: input.proteinG.toFixed(1),
    carbsG: input.carbsG.toFixed(1),
    fatG: input.fatG.toFixed(1),
    fiberG: input.fiberG.toFixed(1),
    diet: input.diet,
    popular: input.popular,
    prepTimeMin: Math.max(0, Math.min(360, Math.round(input.prepTimeMin ?? 10))),
    cookTimeMin: Math.max(0, Math.min(480, Math.round(input.cookTimeMin ?? 15))),
    difficulty: normalizeDifficulty(input.difficulty),
    ingredientsJson: JSON.stringify(cleanIngredients),
    instructionsJson: JSON.stringify(cleanInstructions),
    healthTip: (input.healthTip || '').trim().slice(0, 300),
    createdBy: adminEmail,
  };
}

export async function createCustomCatalogFood(
  input: CatalogFoodInput,
  adminEmail: string
): Promise<ProMealItem> {
  const values = buildDbValuesFromInput(input, adminEmail);
  const [created] = await db.insert(htCatalogFoods).values(values).returning();
  return mapCatalogRow(created);
}

export async function updateCatalogFood(
  mealId: string,
  input: CatalogFoodInput,
  adminEmail: string
): Promise<ProMealItem | null> {
  const values = buildDbValuesFromInput(input, adminEmail);

  // Case 1: Custom DB meal (id like "db-12")
  if (mealId.startsWith('db-')) {
    const numericId = Number(mealId.slice(3));
    if (!Number.isInteger(numericId) || numericId <= 0) return null;
    const [updated] = await db
      .update(htCatalogFoods)
      .set(values)
      .where(eq(htCatalogFoods.id, numericId))
      .returning();
    return updated ? mapCatalogRow(updated) : null;
  }

  // Case 2: Built-in catalog meal (id like "roti-whole-wheat") -> upsert override
  const builtInExists = FOOD_CATALOG.some((f) => f.id === mealId);
  if (!builtInExists) return null;

  const [upserted] = await db
    .insert(htCatalogFoods)
    .values({
      ...values,
      sourceKey: mealId,
      isHidden: false,
    })
    .onConflictDoUpdate({
      target: htCatalogFoods.sourceKey,
      set: {
        ...values,
        isHidden: false,
      },
    })
    .returning();

  return mapCatalogRow(upserted);
}

export async function deleteOrHideCatalogFood(
  mealId: string,
  adminEmail: string
): Promise<{ status: 'deleted' | 'hidden' } | null> {
  // Custom meal: hard delete from DB
  if (mealId.startsWith('db-')) {
    const numericId = Number(mealId.slice(3));
    if (!Number.isInteger(numericId) || numericId <= 0) return null;
    const deleted = await db
      .delete(htCatalogFoods)
      .where(eq(htCatalogFoods.id, numericId))
      .returning({ id: htCatalogFoods.id });
    return deleted.length > 0 ? { status: 'deleted' } : null;
  }

  // Built-in meal: soft-hide via sourceKey override so it can be restored anytime
  const base = FOOD_CATALOG.find((f) => f.id === mealId);
  if (!base) return null;
  const recipe = BUILT_IN_RECIPES[base.id] ?? buildDefaultRecipeForCustomFood(base);

  const existing = await db
    .select({ id: htCatalogFoods.id })
    .from(htCatalogFoods)
    .where(eq(htCatalogFoods.sourceKey, mealId))
    .limit(1);

  if (existing.length > 0) {
    await db
      .update(htCatalogFoods)
      .set({ isHidden: true })
      .where(eq(htCatalogFoods.sourceKey, mealId));
  } else {
    await db.insert(htCatalogFoods).values({
      sourceKey: base.id,
      isHidden: true,
      name: base.name,
      category: base.category,
      servingLabel: base.servingLabel,
      calories: base.calories,
      proteinG: base.proteinG.toFixed(1),
      carbsG: base.carbsG.toFixed(1),
      fatG: base.fatG.toFixed(1),
      fiberG: base.fiberG.toFixed(1),
      diet: base.diet,
      popular: Boolean(base.popular),
      prepTimeMin: recipe.prepTimeMin,
      cookTimeMin: recipe.cookTimeMin,
      difficulty: recipe.difficulty,
      ingredientsJson: JSON.stringify(recipe.ingredients),
      instructionsJson: JSON.stringify(recipe.instructions),
      healthTip: recipe.healthTip,
      createdBy: adminEmail,
    });
  }

  return { status: 'hidden' };
}

export async function restoreCatalogFood(mealId: string): Promise<boolean> {
  if (mealId.startsWith('db-')) return false;
  const baseExists = FOOD_CATALOG.some((f) => f.id === mealId);
  if (!baseExists) return false;

  const updated = await db
    .update(htCatalogFoods)
    .set({ isHidden: false })
    .where(eq(htCatalogFoods.sourceKey, mealId))
    .returning({ id: htCatalogFoods.id });
  return updated.length > 0;
}

export async function resetBuiltInCatalogFood(mealId: string): Promise<boolean> {
  if (mealId.startsWith('db-')) return false;
  const deleted = await db
    .delete(htCatalogFoods)
    .where(eq(htCatalogFoods.sourceKey, mealId))
    .returning({ id: htCatalogFoods.id });
  return deleted.length > 0;
}

export async function listAdminUsers() {
  const [profiles, subs, mealCounts, spendRows] = await Promise.all([
    db.select().from(htProfiles).orderBy(desc(htProfiles.createdAt)),
    db.select().from(htSubscriptions),
    db
      .select({
        profileId: htMealLogs.profileId,
        count: sql<number>`count(*)::int`,
      })
      .from(htMealLogs)
      .groupBy(htMealLogs.profileId),
    db
      .select({
        profileId: htPaymentOrders.profileId,
        paidPaise: sql<number>`coalesce(sum(case when ${htPaymentOrders.status} = 'paid' then ${htPaymentOrders.amountPaise} else 0 end), 0)::int`,
      })
      .from(htPaymentOrders)
      .groupBy(htPaymentOrders.profileId),
  ]);

  const subMap = new Map(subs.map((s) => [s.profileId, s]));
  const mealMap = new Map(mealCounts.map((m) => [m.profileId, Number(m.count)]));
  const spendMap = new Map(spendRows.map((s) => [s.profileId, Math.round(Number(s.paidPaise) / 100)]));

  return profiles.map((p) => {
    const sub = subMap.get(p.id);
    const isPro = isSubscriptionActive(sub);
    const emailAdmin = isAllowlistedAdminEmail(p.email, process.env['ADMIN_EMAILS']);
    const isAdminFlag = Boolean(p.role === 'admin' || p.isAdmin || emailAdmin);
    return {
      id: p.id,
      uid: p.uid,
      email: p.email,
      name: p.name,
      goal: p.goal,
      dietPreference: p.dietPreference,
      role: isAdminFlag ? ('admin' as const) : ('user' as const),
      isAdmin: isAdminFlag,
      isEnvAdmin: emailAdmin,
      isPro,
      planId: isPro ? sub?.planId || 'pro_monthly' : 'free',
      currentPeriodEnd: sub?.currentPeriodEnd ? sub.currentPeriodEnd.toISOString() : null,
      grantedBy: sub?.grantedBy || null,
      grantNote: sub?.grantNote || null,
      totalMeals: mealMap.get(p.id) ?? 0,
      totalSpentInr: spendMap.get(p.id) ?? 0,
      createdAt: p.createdAt.toISOString(),
    };
  });
}

export async function listAdminTransactions() {
  const rows = await db
    .select({
      id: htPaymentOrders.id,
      profileId: htPaymentOrders.profileId,
      userName: htProfiles.name,
      userEmail: htProfiles.email,
      planId: htPaymentOrders.planId,
      amountPaise: htPaymentOrders.amountPaise,
      currency: htPaymentOrders.currency,
      provider: htPaymentOrders.provider,
      providerOrderId: htPaymentOrders.providerOrderId,
      providerPaymentId: htPaymentOrders.providerPaymentId,
      status: htPaymentOrders.status,
      createdAt: htPaymentOrders.createdAt,
      paidAt: htPaymentOrders.paidAt,
    })
    .from(htPaymentOrders)
    .leftJoin(htProfiles, eq(htPaymentOrders.profileId, htProfiles.id))
    .orderBy(desc(htPaymentOrders.createdAt))
    .limit(200);

  return rows.map((r) => ({
    id: r.id,
    profileId: r.profileId,
    userName: r.userName || 'Unknown',
    userEmail: r.userEmail || '',
    planId: r.planId,
    amountPaise: r.amountPaise,
    amountInr: Math.round(r.amountPaise / 100),
    currency: r.currency,
    provider: r.provider,
    providerOrderId: r.providerOrderId,
    providerPaymentId: r.providerPaymentId,
    status: r.status,
    createdAt: r.createdAt.toISOString(),
    paidAt: r.paidAt ? r.paidAt.toISOString() : null,
  }));
}

export async function getAdminOverview() {
  const [users, transactions, customFoods, uiSettings] = await Promise.all([
    listAdminUsers(),
    listAdminTransactions(),
    listCustomCatalogFoods(),
    getUiSettings(),
  ]);

  const metrics = computeAdminMetrics(users, transactions);
  return {
    metrics: {
      ...metrics,
      customFoodsCount: customFoods.length,
    },
    recentUsers: users.slice(0, 6),
    recentTransactions: transactions.slice(0, 8),
    uiSettings,
  };
}

export async function grantFriendProAccess(input: {
  profileId: number;
  durationDays: number | null;
  note: string;
  adminEmail: string;
}) {
  const profileRows = await db
    .select({ id: htProfiles.id })
    .from(htProfiles)
    .where(eq(htProfiles.id, input.profileId))
    .limit(1);
  if (profileRows.length === 0) return null;

  const expiresAt = computeGrantExpiryDate(input.durationDays);
  const existing = await db
    .select()
    .from(htSubscriptions)
    .where(eq(htSubscriptions.profileId, input.profileId))
    .limit(1);

  const label = input.durationDays === null ? 'Lifetime Friend Pass' : `${input.durationDays}-day Friend Pass`;
  const note = input.note.trim() || label;

  if (existing.length > 0) {
    await db
      .update(htSubscriptions)
      .set({
        planId: 'friend_free',
        status: 'active',
        currentPeriodEnd: expiresAt,
        grantedBy: input.adminEmail,
        grantNote: note,
        updatedAt: new Date(),
      })
      .where(eq(htSubscriptions.profileId, input.profileId));
  } else {
    await db.insert(htSubscriptions).values({
      profileId: input.profileId,
      planId: 'friend_free',
      status: 'active',
      currentPeriodEnd: expiresAt,
      grantedBy: input.adminEmail,
      grantNote: note,
      updatedAt: new Date(),
    });
  }

  return { profileId: input.profileId, expiresAt: expiresAt.toISOString(), note };
}

export async function revokeUserProAccess(profileId: number): Promise<boolean> {
  const existing = await db
    .select({ id: htSubscriptions.id })
    .from(htSubscriptions)
    .where(eq(htSubscriptions.profileId, profileId))
    .limit(1);
  if (existing.length === 0) return true;

  await db
    .update(htSubscriptions)
    .set({
      planId: 'free',
      status: 'inactive',
      currentPeriodEnd: null,
      grantedBy: null,
      grantNote: null,
      updatedAt: new Date(),
    })
    .where(eq(htSubscriptions.profileId, profileId));
  return true;
}

export async function setUserAdminRole(profileId: number, isAdmin: boolean): Promise<boolean> {
  const updated = await db
    .update(htProfiles)
    .set({
      role: isAdmin ? 'admin' : 'user',
      isAdmin,
      updatedAt: new Date(),
    })
    .where(eq(htProfiles.id, profileId))
    .returning({ id: htProfiles.id });
  return updated.length > 0;
}

export async function adminAddMealToUser(input: {
  profileId: number;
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
}) {
  const profileRows = await db
    .select({ id: htProfiles.id })
    .from(htProfiles)
    .where(eq(htProfiles.id, input.profileId))
    .limit(1);
  if (profileRows.length === 0) return null;

  const [created] = await db
    .insert(htMealLogs)
    .values({
      profileId: input.profileId,
      logDate: input.date,
      slot: input.slot,
      name: input.name,
      servingLabel: input.servingLabel,
      quantity: input.quantity.toFixed(2),
      calories: Math.round(input.calories),
      proteinG: input.proteinG.toFixed(1),
      carbsG: input.carbsG.toFixed(1),
      fatG: input.fatG.toFixed(1),
      fiberG: input.fiberG.toFixed(1),
      source: 'custom',
    })
    .returning();

  return created;
}

export async function adminMarkOrderPaid(orderId: number, adminEmail: string) {
  const rows = await db
    .select()
    .from(htPaymentOrders)
    .where(eq(htPaymentOrders.id, orderId))
    .limit(1);
  if (rows.length === 0) return null;

  const order = rows[0];
  return fulfillPaymentOrder({
    providerOrderId: order.providerOrderId,
    providerPaymentId: order.providerPaymentId || `admin_manual_${adminEmail.slice(0, 12)}_${Date.now()}`,
  });
}
