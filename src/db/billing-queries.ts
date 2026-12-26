import { and, eq } from 'drizzle-orm';
import { db } from './index.ts';
import { htPaymentOrders, htProfiles, htSubscriptions } from './schema.ts';
import {
  calculateNextPeriodEnd,
  getBillingPlan,
  isSubscriptionActive,
  type PlanId,
} from '../billing/plans.ts';
import type { SubscriptionStatus } from '../nutrition/types.ts';

export function arePaymentsConfigured(): boolean {
  return Boolean(process.env['RAZORPAY_KEY_ID']?.trim() && process.env['RAZORPAY_KEY_SECRET']?.trim());
}

export async function getSubscriptionStatusForProfileId(
  profileId: number
): Promise<SubscriptionStatus> {
  const rows = await db
    .select()
    .from(htSubscriptions)
    .where(eq(htSubscriptions.profileId, profileId))
    .limit(1);

  const row = rows[0];
  const active = isSubscriptionActive(row);

  return {
    planId: (active &&
    (row?.planId === 'pro_monthly' ||
      row?.planId === 'pro_semiannual' ||
      row?.planId === 'pro_yearly' ||
      row?.planId === 'friend_free')
      ? row.planId
      : 'free') as SubscriptionStatus['planId'],
    status: active ? 'active' : 'inactive',
    isActive: active,
    currentPeriodEnd: row?.currentPeriodEnd ? row.currentPeriodEnd.toISOString() : null,
    paymentsConfigured: arePaymentsConfigured(),
    grantedBy: active ? row?.grantedBy || null : null,
    grantNote: active ? row?.grantNote || null : null,
  };
}

export async function isUidSubscribedToPro(uid: string): Promise<boolean> {
  const profileRows = await db
    .select({ id: htProfiles.id })
    .from(htProfiles)
    .where(eq(htProfiles.uid, uid))
    .limit(1);
  if (profileRows.length === 0) return false;
  const sub = await getSubscriptionStatusForProfileId(profileRows[0].id);
  return sub.isActive;
}

export async function createPaymentOrderRecord(input: {
  uid: string;
  planId: PlanId;
  amountPaise: number;
  currency: string;
  providerOrderId: string;
}) {
  const profileRows = await db
    .select({ id: htProfiles.id })
    .from(htProfiles)
    .where(eq(htProfiles.uid, input.uid))
    .limit(1);
  if (profileRows.length === 0) {
    throw new Error('Profile not found for authenticated user.');
  }

  const [order] = await db
    .insert(htPaymentOrders)
    .values({
      profileId: profileRows[0].id,
      planId: input.planId,
      amountPaise: input.amountPaise,
      currency: input.currency,
      provider: 'razorpay',
      providerOrderId: input.providerOrderId,
      status: 'created',
    })
    .returning();

  return order;
}

export async function fulfillPaymentOrder(input: {
  providerOrderId: string;
  providerPaymentId: string;
  ownerUid?: string;
}): Promise<{ fulfilled: boolean; alreadyPaid: boolean; profileId: number | null }> {
  return db.transaction(async (tx) => {
    let ownerProfileId: number | null = null;
    if (input.ownerUid) {
      const profileRows = await tx
        .select({ id: htProfiles.id })
        .from(htProfiles)
        .where(eq(htProfiles.uid, input.ownerUid))
        .limit(1);
      if (profileRows.length === 0) {
        return { fulfilled: false, alreadyPaid: false, profileId: null };
      }
      ownerProfileId = profileRows[0].id;
    }

    const orderRows = await tx
      .select()
      .from(htPaymentOrders)
      .where(
        ownerProfileId !== null
          ? and(
              eq(htPaymentOrders.providerOrderId, input.providerOrderId),
              eq(htPaymentOrders.profileId, ownerProfileId)
            )
          : eq(htPaymentOrders.providerOrderId, input.providerOrderId)
      )
      .limit(1);

    const order = orderRows[0];
    if (!order) {
      return { fulfilled: false, alreadyPaid: false, profileId: null };
    }

    // Replay-safe idempotency: never double-extend if already fulfilled
    if (order.status === 'paid') {
      return { fulfilled: true, alreadyPaid: true, profileId: order.profileId };
    }

    const plan = getBillingPlan(order.planId);
    if (!plan) {
      return { fulfilled: false, alreadyPaid: false, profileId: order.profileId };
    }

    const updatedOrders = await tx
      .update(htPaymentOrders)
      .set({
        status: 'paid',
        providerPaymentId: input.providerPaymentId,
        paidAt: new Date(),
      })
      .where(and(eq(htPaymentOrders.id, order.id), eq(htPaymentOrders.status, 'created')))
      .returning();

    if (updatedOrders.length === 0) {
      return { fulfilled: true, alreadyPaid: true, profileId: order.profileId };
    }

    const subRows = await tx
      .select()
      .from(htSubscriptions)
      .where(eq(htSubscriptions.profileId, order.profileId))
      .limit(1);

    const existingSub = subRows[0];
    const nextEnd = calculateNextPeriodEnd(existingSub?.currentPeriodEnd, plan.durationDays);

    if (existingSub) {
      await tx
        .update(htSubscriptions)
        .set({
          planId: plan.id,
          status: 'active',
          currentPeriodEnd: nextEnd,
          lastPaymentId: input.providerPaymentId,
          updatedAt: new Date(),
        })
        .where(eq(htSubscriptions.profileId, order.profileId));
    } else {
      await tx.insert(htSubscriptions).values({
        profileId: order.profileId,
        planId: plan.id,
        status: 'active',
        currentPeriodEnd: nextEnd,
        lastPaymentId: input.providerPaymentId,
        updatedAt: new Date(),
      });
    }

    return { fulfilled: true, alreadyPaid: false, profileId: order.profileId };
  });
}
