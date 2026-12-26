import crypto from 'node:crypto';

export type PlanId = 'pro_monthly' | 'pro_semiannual' | 'pro_yearly';

export interface BillingPlan {
  id: PlanId;
  name: string;
  priceInr: number;
  amountPaise: number;
  durationDays: number;
  billingLabel: string;
  savingsNote?: string;
}

export const BILLING_PLANS: readonly BillingPlan[] = [
  {
    id: 'pro_monthly',
    name: 'VitalPlate Pro Monthly',
    priceInr: 149,
    amountPaise: 14900,
    durationDays: 30,
    billingLabel: '₹149 / month',
  },
  {
    id: 'pro_semiannual',
    name: 'VitalPlate Pro 6 Months',
    priceInr: 699,
    amountPaise: 69900,
    durationDays: 180,
    billingLabel: '₹699 / 6 months',
    savingsNote: 'Save 22% vs monthly',
  },
  {
    id: 'pro_yearly',
    name: 'VitalPlate Pro Yearly',
    priceInr: 1199,
    amountPaise: 119900,
    durationDays: 365,
    billingLabel: '₹1,199 / year',
    savingsNote: 'Save 33% vs monthly',
  },
] as const;

export const CLIENT_BILLING_PLANS = BILLING_PLANS.map((plan) => ({
  id: plan.id,
  name: plan.name,
  priceInr: plan.priceInr,
  durationDays: plan.durationDays,
  billingLabel: plan.billingLabel,
  savingsNote: plan.savingsNote,
}));

export function getBillingPlan(planId: string): BillingPlan | null {
  return BILLING_PLANS.find((plan) => plan.id === planId) ?? null;
}

export function isSubscriptionActive(
  record: { status: string; currentPeriodEnd: Date | string | null } | null | undefined,
  now: Date = new Date()
): boolean {
  if (!record || record.status !== 'active' || !record.currentPeriodEnd) {
    return false;
  }
  const expiresAt =
    record.currentPeriodEnd instanceof Date
      ? record.currentPeriodEnd
      : new Date(record.currentPeriodEnd);
  return Number.isFinite(expiresAt.getTime()) && expiresAt.getTime() > now.getTime();
}

export function calculateNextPeriodEnd(
  existingEnd: Date | string | null | undefined,
  durationDays: number,
  now: Date = new Date()
): Date {
  let baseMs = now.getTime();
  if (existingEnd) {
    const parsed = existingEnd instanceof Date ? existingEnd : new Date(existingEnd);
    if (Number.isFinite(parsed.getTime()) && parsed.getTime() > baseMs) {
      baseMs = parsed.getTime();
    }
  }
  return new Date(baseMs + durationDays * 24 * 60 * 60 * 1000);
}

export function verifyHmacSha256Hex(payload: string | Buffer, secret: string, expectedHex: string): boolean {
  if (!secret || !expectedHex || !/^[0-9a-f]{64}$/i.test(expectedHex)) {
    return false;
  }
  const actualHex = crypto.createHmac('sha256', secret).update(payload).digest('hex');
  const actualBuf = Buffer.from(actualHex, 'hex');
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (actualBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

export function verifyRazorpayPaymentSignature(input: {
  orderId: string;
  paymentId: string;
  signature: string;
  keySecret: string;
}): boolean {
  if (!input.orderId || !input.paymentId || !input.signature || !input.keySecret) {
    return false;
  }
  return verifyHmacSha256Hex(`${input.orderId}|${input.paymentId}`, input.keySecret, input.signature);
}
