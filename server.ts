import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import Razorpay from 'razorpay';
import { createServer as createViteServer } from 'vite';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  addActivityForUid,
  addMealsForUid,
  addSleepForUid,
  addWaterForUid,
  addWeightForUid,
  appendCoachMessagesForUid,
  deleteActivityForUid,
  deleteMealForUid,
  getHealthStateForUid,
  updateHealthProfileForUid,
} from './src/db/health-queries.ts';
import { analyzeMealWithAI, chatWithCoachAI } from './src/lib/gemini.ts';
import {
  CLIENT_BILLING_PLANS,
  getBillingPlan,
  verifyHmacSha256Hex,
  verifyRazorpayPaymentSignature,
} from './src/billing/plans.ts';
import {
  arePaymentsConfigured,
  createPaymentOrderRecord,
  fulfillPaymentOrder,
  isUidSubscribedToPro,
} from './src/db/billing-queries.ts';
import {
  adminAddMealToUser,
  adminMarkOrderPaid,
  createCustomCatalogFood,
  deleteOrHideCatalogFood,
  getAdminCatalogMeals,
  getAdminOverview,
  getMergedUserCatalogFoods,
  getMergedUserProMeals,
  getUiSettings,
  grantFriendProAccess,
  isUserAdmin,
  listAdminTransactions,
  listAdminUsers,
  resetBuiltInCatalogFood,
  restoreCatalogFood,
  revokeUserProAccess,
  setUserAdminRole,
  updateCatalogFood,
  updateUiSettings,
} from './src/db/admin-queries.ts';
import { FOOD_CATALOG } from './src/nutrition/foods.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// Razorpay webhook MUST receive raw body bytes for HMAC-SHA256 signature verification
app.post(
  '/api/billing/webhook',
  express.raw({ type: 'application/json', limit: '1mb' }),
  async (req, res) => {
    const webhookSecret = process.env['RAZORPAY_WEBHOOK_SECRET']?.trim() || '';
    const signature = String(req.header('x-razorpay-signature') || '');
    if (!webhookSecret) {
      res.status(503).json({ error: 'Webhook secret is not configured.' });
      return;
    }
    const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from('');
    if (!verifyHmacSha256Hex(rawBody, webhookSecret, signature)) {
      res.status(401).json({ error: 'Invalid webhook signature.' });
      return;
    }
    try {
      const event = JSON.parse(rawBody.toString('utf8')) as {
        event?: string;
        payload?: {
          payment?: { entity?: { id?: string; order_id?: string; status?: string } };
          order?: { entity?: { id?: string; status?: string } };
        };
      };
      if (event.event === 'payment.captured' || event.event === 'order.paid') {
        const paymentEntity = event.payload?.payment?.entity;
        const orderEntity = event.payload?.order?.entity;
        const orderId = paymentEntity?.order_id || orderEntity?.id;
        const paymentId = paymentEntity?.id || `order_paid_${orderId}`;
        if (orderId) {
          await fulfillPaymentOrder({ providerOrderId: orderId, providerPaymentId: paymentId });
        }
      }
      res.json({ received: true });
    } catch (error) {
      console.error('POST /api/billing/webhook error:', error);
      res.status(400).json({ error: 'Malformed webhook payload.' });
    }
  }
);

app.use(express.json({ limit: '6mb' }));

async function requireProSubscription(
  req: AuthRequest,
  res: express.Response,
  next: express.NextFunction
) {
  try {
    const [isPro, admin, settings] = await Promise.all([
      isUidSubscribedToPro(req.user!.uid),
      isUserAdmin(req.user!.uid, req.user!.email),
      getUiSettings(),
    ]);
    if (!settings.paywallEnabled || admin || isPro) {
      next();
      return;
    }
    res.status(402).json({
      error: 'VitalPlate Pro is required to use AI Meal Snap and Nutrition Coach.',
      code: 'SUBSCRIPTION_REQUIRED',
    });
    return;
  } catch (error) {
    console.error('Subscription check error:', error);
    res.status(500).json({ error: 'Could not verify subscription status.' });
  }
}

async function requireAdmin(
  req: AuthRequest,
  res: express.Response,
  next: express.NextFunction
) {
  try {
    const admin = await isUserAdmin(req.user!.uid, req.user!.email);
    if (!admin) {
      res.status(403).json({ error: 'Forbidden: Admin access required.' });
      return;
    }
    next();
  } catch (error) {
    console.error('Admin role verification error:', error);
    res.status(500).json({ error: 'Could not verify admin access.' });
  }
}

// Health check (does not touch DB on startup)
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'vitalplate' });
});

// Public non-sensitive UI configuration & merged food catalog
app.get('/api/config/ui', async (_req, res) => {
  try {
    const [uiSettings, foods] = await Promise.all([
      getUiSettings(),
      getMergedUserCatalogFoods(),
    ]);
    res.json({
      uiSettings,
      foods,
    });
  } catch (error) {
    console.error('GET /api/config/ui error:', error);
    res.status(500).json({ error: 'Failed to load app configuration.' });
  }
});

// Pro-only Meal Recipes & Full Nutrition Details (all 8 categories + admin-added/edited meals)
app.get('/api/pro/meals', requireAuth, requireProSubscription, async (_req, res) => {
  try {
    const meals = await getMergedUserProMeals();
    res.json({ meals });
  } catch (error) {
    console.error('GET /api/pro/meals error:', error);
    res.status(500).json({ error: 'Failed to load Pro meals and recipes.' });
  }
});

// AI Snap Meal Recognition (Photo + Natural Language)
const snapRequestSchema = z
  .object({
    text: z.string().trim().max(400).optional(),
    imageBase64: z.string().max(6_500_000).optional(),
    mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']).optional(),
    dietPreference: z.enum(['veg', 'eggetarian', 'non_veg', 'vegan']).optional(),
  })
  .refine((data) => Boolean(data.text?.trim() || (data.imageBase64 && data.mimeType)), {
    message: 'Provide either a meal photo or a short meal description.',
  });

app.post('/api/ai/snap', requireAuth, requireProSubscription, async (req: AuthRequest, res) => {
  const parsed = snapRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid meal snap request.',
    });
    return;
  }
  try {
    const result = await analyzeMealWithAI(parsed.data);
    res.json({ analysis: result });
  } catch (error) {
    const status = (error as { status?: number })?.status || 502;
    const message =
      error instanceof Error ? error.message : 'Unable to analyze meal right now.';
    console.error('POST /api/ai/snap error:', message);
    res.status(status).json({ error: message });
  }
});

// AI Nutrition Coach Chat
const coachRequestSchema = z.object({
  message: z.string().trim().min(1).max(600),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(1200),
      })
    )
    .max(20)
    .default([]),
  contextSummary: z.string().max(1200).default(''),
});

app.post('/api/ai/coach', requireAuth, requireProSubscription, async (req: AuthRequest, res) => {
  const parsed = coachRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please type a short question for your coach.' });
    return;
  }
  try {
    const reply = await chatWithCoachAI({
      history: parsed.data.history,
      userMessage: parsed.data.message,
      contextSummary: parsed.data.contextSummary,
    });
    res.json({ reply });
  } catch (error) {
    const status = (error as { status?: number })?.status || 502;
    const message =
      error instanceof Error ? error.message : 'Unable to reach your coach right now.';
    console.error('POST /api/ai/coach error:', message);
    res.status(status).json({ error: message });
  }
});

// Authenticated user state (Cloud SQL PostgreSQL)
app.get('/api/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const state = await getHealthStateForUid(
      req.user!.uid,
      req.user!.email ?? '',
      req.user!.name as string | undefined
    );
    res.json({ state });
  } catch (error) {
    console.error('GET /api/me error:', error);
    res.status(500).json({ error: 'Failed to load your nutrition diary.' });
  }
});

const profileSchema = z.object({
  name: z.string().trim().min(1).max(60),
  age: z.number().int().min(14).max(95),
  gender: z.enum(['female', 'male', 'other']),
  heightCm: z.number().int().min(120).max(230),
  weightKg: z.number().min(35).max(250),
  targetWeightKg: z.number().min(35).max(250),
  activityLevel: z.enum(['sedentary', 'light', 'moderate', 'active']),
  goal: z.enum(['lose', 'maintain', 'gain']),
  dietPreference: z.enum(['veg', 'eggetarian', 'non_veg', 'vegan']),
  theme: z.enum(['light', 'dark']),
});

app.put('/api/me/profile', requireAuth, async (req: AuthRequest, res) => {
  const parsed = profileSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please check your profile and goal details.' });
    return;
  }
  try {
    const state = await updateHealthProfileForUid(
      req.user!.uid,
      req.user!.email ?? '',
      parsed.data
    );
    res.json({ state });
  } catch (error) {
    console.error('PUT /api/me/profile error:', error);
    res.status(500).json({ error: 'Failed to update profile.' });
  }
});

const mealItemSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  slot: z.enum(['breakfast', 'morning_snack', 'lunch', 'evening_snack', 'dinner']),
  name: z.string().trim().min(1).max(100),
  servingLabel: z.string().trim().min(1).max(80),
  quantity: z.number().min(0.25).max(20),
  calories: z.number().min(0).max(5000),
  proteinG: z.number().min(0).max(300),
  carbsG: z.number().min(0).max(600),
  fatG: z.number().min(0).max(300),
  fiberG: z.number().min(0).max(150),
  source: z.enum(['catalog', 'snap', 'custom']),
  healthScore: z.number().int().min(1).max(10).optional(),
});

app.post('/api/me/meals', requireAuth, async (req: AuthRequest, res) => {
  const parsed = z.object({ items: z.array(mealItemSchema).min(1).max(15) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid meal entries provided.' });
    return;
  }
  try {
    const state = await addMealsForUid(req.user!.uid, req.user!.email ?? '', parsed.data.items);
    res.json({ state });
  } catch (error) {
    console.error('POST /api/me/meals error:', error);
    res.status(500).json({ error: 'Failed to save meals.' });
  }
});

app.delete('/api/me/meals/:id', requireAuth, async (req: AuthRequest, res) => {
  const id = Number(req.params['id']);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid meal ID.' });
    return;
  }
  try {
    const state = await deleteMealForUid(req.user!.uid, req.user!.email ?? '', id);
    res.json({ state });
  } catch (error) {
    console.error('DELETE /api/me/meals/:id error:', error);
    res.status(500).json({ error: 'Failed to delete meal.' });
  }
});

app.post('/api/me/water', requireAuth, async (req: AuthRequest, res) => {
  const parsed = z
    .object({
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      amountMl: z.number().int().min(50).max(2000),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Water amount must be between 50 ml and 2,000 ml.' });
    return;
  }
  try {
    const state = await addWaterForUid(
      req.user!.uid,
      req.user!.email ?? '',
      parsed.data.date,
      parsed.data.amountMl
    );
    res.json({ state });
  } catch (error) {
    console.error('POST /api/me/water error:', error);
    res.status(500).json({ error: 'Failed to log water intake.' });
  }
});

app.post('/api/me/sleep', requireAuth, async (req: AuthRequest, res) => {
  const parsed = z
    .object({
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      hours: z.number().min(0.5).max(16),
      quality: z.enum(['poor', 'fair', 'good', 'great']),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter sleep hours between 0.5 and 16.' });
    return;
  }
  try {
    const state = await addSleepForUid(
      req.user!.uid,
      req.user!.email ?? '',
      parsed.data.date,
      parsed.data.hours,
      parsed.data.quality
    );
    res.json({ state });
  } catch (error) {
    console.error('POST /api/me/sleep error:', error);
    res.status(500).json({ error: 'Failed to log sleep.' });
  }
});

app.post('/api/me/activities', requireAuth, async (req: AuthRequest, res) => {
  const parsed = z
    .object({
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      activityType: z.string().trim().min(1).max(40),
      name: z.string().trim().min(1).max(80),
      durationMin: z.number().int().min(1).max(480),
      caloriesBurned: z.number().int().min(1).max(3000),
      stepsAdded: z.number().int().min(0).max(50000),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid workout or activity values.' });
    return;
  }
  try {
    const state = await addActivityForUid(req.user!.uid, req.user!.email ?? '', parsed.data);
    res.json({ state });
  } catch (error) {
    console.error('POST /api/me/activities error:', error);
    res.status(500).json({ error: 'Failed to log activity.' });
  }
});

app.delete('/api/me/activities/:id', requireAuth, async (req: AuthRequest, res) => {
  const id = Number(req.params['id']);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid activity ID.' });
    return;
  }
  try {
    const state = await deleteActivityForUid(req.user!.uid, req.user!.email ?? '', id);
    res.json({ state });
  } catch (error) {
    console.error('DELETE /api/me/activities/:id error:', error);
    res.status(500).json({ error: 'Failed to delete activity.' });
  }
});

app.post('/api/me/weight', requireAuth, async (req: AuthRequest, res) => {
  const parsed = z
    .object({
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      weightKg: z.number().min(35).max(250),
      note: z.string().trim().max(120).default(''),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Weight must be between 35 kg and 250 kg.' });
    return;
  }
  try {
    const state = await addWeightForUid(
      req.user!.uid,
      req.user!.email ?? '',
      parsed.data.date,
      parsed.data.weightKg,
      parsed.data.note
    );
    res.json({ state });
  } catch (error) {
    console.error('POST /api/me/weight error:', error);
    res.status(500).json({ error: 'Failed to log weight.' });
  }
});

app.post('/api/me/coach', requireAuth, async (req: AuthRequest, res) => {
  const parsed = z
    .object({
      userContent: z.string().trim().min(1).max(600),
      assistantContent: z.string().trim().min(1).max(4000),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid coach message payload.' });
    return;
  }
  try {
    const state = await appendCoachMessagesForUid(
      req.user!.uid,
      req.user!.email ?? '',
      parsed.data.userContent,
      parsed.data.assistantContent
    );
    res.json({ state });
  } catch (error) {
    console.error('POST /api/me/coach error:', error);
    res.status(500).json({ error: 'Failed to save coach conversation.' });
  }
});

// Billing & Subscriptions (Razorpay)
app.get('/api/billing/plans', (_req, res) => {
  res.json({
    plans: CLIENT_BILLING_PLANS,
    paymentsConfigured: arePaymentsConfigured(),
  });
});

app.post('/api/billing/create-order', requireAuth, async (req: AuthRequest, res) => {
  const parsed = z
    .object({ planId: z.enum(['pro_monthly', 'pro_semiannual', 'pro_yearly']) })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Select a valid subscription plan.' });
    return;
  }

  const keyId = process.env['RAZORPAY_KEY_ID']?.trim() || '';
  const keySecret = process.env['RAZORPAY_KEY_SECRET']?.trim() || '';
  if (!keyId || !keySecret) {
    res.status(503).json({
      error: 'Payments are not configured yet. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Settings → Secrets.',
      code: 'PAYMENTS_NOT_CONFIGURED',
    });
    return;
  }

  const plan = getBillingPlan(parsed.data.planId);
  if (!plan) {
    res.status(400).json({ error: 'Selected plan not found.' });
    return;
  }
  if (plan.amountPaise < 100) {
    res.status(400).json({ error: 'Order amount must be at least 100 paise (₹1).' });
    return;
  }

  try {
    // Ensure user profile row exists before linking the payment order
    await getHealthStateForUid(
      req.user!.uid,
      req.user!.email ?? '',
      req.user!.name as string | undefined
    );

    const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
    const receipt = `vp_${Date.now()}_${req.user!.uid.slice(0, 8)}`;
    const orderData = await razorpay.orders.create({
      amount: plan.amountPaise,
      currency: 'INR',
      receipt,
      notes: {
        uid: req.user!.uid,
        planId: plan.id,
      },
    });

    if (!orderData?.id) {
      res.status(500).json({ error: 'Razorpay returned an invalid order response.' });
      return;
    }

    await createPaymentOrderRecord({
      uid: req.user!.uid,
      planId: plan.id,
      amountPaise: plan.amountPaise,
      currency: orderData.currency || 'INR',
      providerOrderId: orderData.id,
    });

    res.json({
      orderId: orderData.id,
      amountPaise: plan.amountPaise,
      currency: orderData.currency || 'INR',
      keyId,
      plan: {
        id: plan.id,
        name: plan.name,
        priceInr: plan.priceInr,
        billingLabel: plan.billingLabel,
      },
    });
  } catch (error) {
    const rpStatus = (error as { statusCode?: number })?.statusCode;
    console.error('POST /api/billing/create-order error:', rpStatus || '', error);
    if (rpStatus === 401) {
      res.status(401).json({ error: 'Invalid Razorpay API credentials.' });
      return;
    }
    res.status(500).json({ error: 'Could not create payment order with Razorpay.' });
  }
});

const verifyPaymentSchema = z.object({
  razorpay_order_id: z.string().trim().min(1).max(120),
  razorpay_payment_id: z.string().trim().min(1).max(120),
  razorpay_signature: z.string().trim().regex(/^[0-9a-f]{64}$/i),
});

app.post('/api/billing/verify', requireAuth, async (req: AuthRequest, res) => {
  const parsed = verifyPaymentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid payment verification payload.' });
    return;
  }

  const keySecret = process.env['RAZORPAY_KEY_SECRET']?.trim() || '';
  if (!keySecret) {
    res.status(503).json({ error: 'Payments are not configured on the server.' });
    return;
  }

  const valid = verifyRazorpayPaymentSignature({
    orderId: parsed.data.razorpay_order_id,
    paymentId: parsed.data.razorpay_payment_id,
    signature: parsed.data.razorpay_signature,
    keySecret,
  });

  if (!valid) {
    res.status(400).json({ error: 'Payment signature verification failed.' });
    return;
  }

  try {
    const result = await fulfillPaymentOrder({
      providerOrderId: parsed.data.razorpay_order_id,
      providerPaymentId: parsed.data.razorpay_payment_id,
      ownerUid: req.user!.uid,
    });

    if (!result.fulfilled) {
      res.status(404).json({ error: 'Order not found for your account.' });
      return;
    }

    const state = await getHealthStateForUid(req.user!.uid, req.user!.email ?? '');
    res.json({ state, verified: true, alreadyPaid: result.alreadyPaid });
  } catch (error) {
    console.error('POST /api/billing/verify error:', error);
    res.status(500).json({ error: 'Could not activate subscription.' });
  }
});

// ==================== ADMIN PANEL API (requires authenticated user with role = 'admin') ====================
app.get('/api/admin/overview', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const overview = await getAdminOverview();
    res.json(overview);
  } catch (error) {
    console.error('GET /api/admin/overview error:', error);
    res.status(500).json({ error: 'Failed to load admin overview.' });
  }
});

app.get('/api/admin/users', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const users = await listAdminUsers();
    res.json({ users });
  } catch (error) {
    console.error('GET /api/admin/users error:', error);
    res.status(500).json({ error: 'Failed to load users.' });
  }
});

app.post('/api/admin/users/:id/grant-pro', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  const profileId = Number(req.params['id']);
  if (!Number.isInteger(profileId) || profileId <= 0) {
    res.status(400).json({ error: 'Invalid user ID.' });
    return;
  }
  const parsed = z
    .object({
      durationDays: z.number().int().min(1).max(3650).nullable(),
      note: z.string().trim().max(120).default(''),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Select a valid duration for free Pro access.' });
    return;
  }
  try {
    const result = await grantFriendProAccess({
      profileId,
      durationDays: parsed.data.durationDays,
      note: parsed.data.note,
      adminEmail: req.user!.email || req.user!.uid,
    });
    if (!result) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    res.json({ granted: true, ...result });
  } catch (error) {
    console.error('POST /api/admin/users/:id/grant-pro error:', error);
    res.status(500).json({ error: 'Failed to grant Pro access.' });
  }
});

app.post('/api/admin/users/:id/revoke-pro', requireAuth, requireAdmin, async (req, res) => {
  const profileId = Number(req.params['id']);
  if (!Number.isInteger(profileId) || profileId <= 0) {
    res.status(400).json({ error: 'Invalid user ID.' });
    return;
  }
  try {
    await revokeUserProAccess(profileId);
    res.json({ revoked: true });
  } catch (error) {
    console.error('POST /api/admin/users/:id/revoke-pro error:', error);
    res.status(500).json({ error: 'Failed to revoke Pro access.' });
  }
});

app.post('/api/admin/users/:id/role', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  const profileId = Number(req.params['id']);
  if (!Number.isInteger(profileId) || profileId <= 0) {
    res.status(400).json({ error: 'Invalid user ID.' });
    return;
  }
  const parsed = z.object({ isAdmin: z.boolean() }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid role payload.' });
    return;
  }
  try {
    const users = await listAdminUsers();
    const target = users.find((u) => u.id === profileId);
    if (!target) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    if (!parsed.data.isAdmin && target.uid === req.user!.uid) {
      res.status(400).json({ error: 'You cannot remove admin access from your own account.' });
      return;
    }
    if (!parsed.data.isAdmin && target.isEnvAdmin) {
      res.status(400).json({ error: 'This admin email is protected by server configuration.' });
      return;
    }
    await setUserAdminRole(profileId, parsed.data.isAdmin);
    res.json({ updated: true, isAdmin: parsed.data.isAdmin });
  } catch (error) {
    console.error('POST /api/admin/users/:id/role error:', error);
    res.status(500).json({ error: 'Failed to update admin role.' });
  }
});

app.post('/api/admin/users/:id/meals', requireAuth, requireAdmin, async (req, res) => {
  const profileId = Number(req.params['id']);
  if (!Number.isInteger(profileId) || profileId <= 0) {
    res.status(400).json({ error: 'Invalid user ID.' });
    return;
  }
  const parsed = z
    .object({
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      slot: z.enum(['breakfast', 'morning_snack', 'lunch', 'evening_snack', 'dinner']),
      name: z.string().trim().min(1).max(100),
      servingLabel: z.string().trim().min(1).max(80),
      quantity: z.number().min(0.25).max(20).default(1),
      calories: z.number().min(0).max(5000),
      proteinG: z.number().min(0).max(300).default(0),
      carbsG: z.number().min(0).max(600).default(0),
      fatG: z.number().min(0).max(300).default(0),
      fiberG: z.number().min(0).max(150).default(0),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid meal values.' });
    return;
  }
  try {
    const meal = await adminAddMealToUser({ profileId, ...parsed.data });
    if (!meal) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    res.json({ meal });
  } catch (error) {
    console.error('POST /api/admin/users/:id/meals error:', error);
    res.status(500).json({ error: 'Failed to add meal for user.' });
  }
});

app.get('/api/admin/transactions', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const transactions = await listAdminTransactions();
    res.json({ transactions });
  } catch (error) {
    console.error('GET /api/admin/transactions error:', error);
    res.status(500).json({ error: 'Failed to load transactions.' });
  }
});

app.post('/api/admin/transactions/:id/mark-paid', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  const orderId = Number(req.params['id']);
  if (!Number.isInteger(orderId) || orderId <= 0) {
    res.status(400).json({ error: 'Invalid order ID.' });
    return;
  }
  try {
    const result = await adminMarkOrderPaid(orderId, req.user!.email || req.user!.uid);
    if (!result || !result.fulfilled) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    res.json({ markedPaid: true, alreadyPaid: result.alreadyPaid });
  } catch (error) {
    console.error('POST /api/admin/transactions/:id/mark-paid error:', error);
    res.status(500).json({ error: 'Failed to mark order as paid.' });
  }
});

app.get('/api/admin/foods', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const foods = await getAdminCatalogMeals();
    res.json({ foods, builtInCount: FOOD_CATALOG.length });
  } catch (error) {
    console.error('GET /api/admin/foods error:', error);
    res.status(500).json({ error: 'Failed to load catalog meals.' });
  }
});

const catalogFoodSchema = z.object({
  name: z.string().trim().min(2).max(100),
  category: z.string().trim().min(2).max(50),
  servingLabel: z.string().trim().min(1).max(80),
  calories: z.number().min(0).max(5000),
  proteinG: z.number().min(0).max(300).default(0),
  carbsG: z.number().min(0).max(600).default(0),
  fatG: z.number().min(0).max(300).default(0),
  fiberG: z.number().min(0).max(150).default(0),
  diet: z.enum(['veg', 'vegan', 'egg', 'non_veg']).default('veg'),
  popular: z.boolean().default(false),
  prepTimeMin: z.number().int().min(0).max(360).default(10),
  cookTimeMin: z.number().int().min(0).max(480).default(15),
  difficulty: z.enum(['Easy', 'Medium', 'Hard']).default('Easy'),
  ingredients: z.array(z.string().trim().min(1).max(160)).max(40).default([]),
  instructions: z.array(z.string().trim().min(1).max(400)).max(30).default([]),
  healthTip: z.string().trim().max(300).default(''),
});

const mealIdSchema = z.string().trim().regex(/^[a-zA-Z0-9_-]{1,80}$/);

app.post('/api/admin/foods', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  const parsed = catalogFoodSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter valid meal name, serving, and nutrition values.' });
    return;
  }
  try {
    const food = await createCustomCatalogFood(parsed.data, req.user!.email || req.user!.uid);
    res.status(201).json({ food });
  } catch (error) {
    console.error('POST /api/admin/foods error:', error);
    res.status(500).json({ error: 'Failed to create catalog meal.' });
  }
});

app.put('/api/admin/foods/:id', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  const idParsed = mealIdSchema.safeParse(req.params['id']);
  if (!idParsed.success) {
    res.status(400).json({ error: 'Invalid catalog meal ID.' });
    return;
  }
  const parsed = catalogFoodSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter valid meal name, serving, and nutrition values.' });
    return;
  }
  try {
    const food = await updateCatalogFood(
      idParsed.data,
      parsed.data,
      req.user!.email || req.user!.uid
    );
    if (!food) {
      res.status(404).json({ error: 'Catalog meal not found.' });
      return;
    }
    res.json({ food });
  } catch (error) {
    console.error('PUT /api/admin/foods/:id error:', error);
    res.status(500).json({ error: 'Failed to update catalog meal.' });
  }
});

app.delete('/api/admin/foods/:id', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  const idParsed = mealIdSchema.safeParse(req.params['id']);
  if (!idParsed.success) {
    res.status(400).json({ error: 'Invalid catalog meal ID.' });
    return;
  }
  try {
    const result = await deleteOrHideCatalogFood(
      idParsed.data,
      req.user!.email || req.user!.uid
    );
    if (!result) {
      res.status(404).json({ error: 'Catalog meal not found.' });
      return;
    }
    res.json(result);
  } catch (error) {
    console.error('DELETE /api/admin/foods/:id error:', error);
    res.status(500).json({ error: 'Failed to delete or hide catalog meal.' });
  }
});

app.post('/api/admin/foods/:id/restore', requireAuth, requireAdmin, async (req, res) => {
  const idParsed = mealIdSchema.safeParse(req.params['id']);
  if (!idParsed.success) {
    res.status(400).json({ error: 'Invalid catalog meal ID.' });
    return;
  }
  try {
    const restored = await restoreCatalogFood(idParsed.data);
    if (!restored) {
      res.status(404).json({ error: 'Hidden meal not found.' });
      return;
    }
    res.json({ restored: true });
  } catch (error) {
    console.error('POST /api/admin/foods/:id/restore error:', error);
    res.status(500).json({ error: 'Failed to restore catalog meal.' });
  }
});

app.post('/api/admin/foods/:id/reset', requireAuth, requireAdmin, async (req, res) => {
  const idParsed = mealIdSchema.safeParse(req.params['id']);
  if (!idParsed.success) {
    res.status(400).json({ error: 'Invalid catalog meal ID.' });
    return;
  }
  try {
    await resetBuiltInCatalogFood(idParsed.data);
    res.json({ reset: true });
  } catch (error) {
    console.error('POST /api/admin/foods/:id/reset error:', error);
    res.status(500).json({ error: 'Failed to reset catalog meal.' });
  }
});

const uiSettingsSchema = z.object({
  brandName: z.string().trim().min(1).max(32),
  primaryColor: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/),
  announcementText: z.string().trim().max(180).default(''),
  announcementEnabled: z.boolean(),
  heroTagline: z.string().trim().min(1).max(50),
  showQuickWater: z.boolean(),
  showQuickSteps: z.boolean(),
  showCoachCard: z.boolean(),
  defaultTheme: z.enum(['light', 'dark']),
  paywallEnabled: z.boolean(),
  maintenanceMode: z.boolean(),
});

app.get('/api/admin/ui-settings', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const uiSettings = await getUiSettings();
    res.json({ uiSettings });
  } catch (error) {
    console.error('GET /api/admin/ui-settings error:', error);
    res.status(500).json({ error: 'Failed to load UI settings.' });
  }
});

app.put('/api/admin/ui-settings', requireAuth, requireAdmin, async (req, res) => {
  const parsed = uiSettingsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please check brand name, hex color (#RRGGBB), and UI settings.' });
    return;
  }
  try {
    const uiSettings = await updateUiSettings(parsed.data);
    res.json({ uiSettings });
  } catch (error) {
    console.error('PUT /api/admin/ui-settings error:', error);
    res.status(500).json({ error: 'Failed to save UI settings.' });
  }
});

async function startServer() {
  const port = Number(process.env['PORT'] || 3000);

  if (process.env['NODE_ENV'] !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`VitalPlate server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start VitalPlate server:', err);
  process.exit(1);
});
