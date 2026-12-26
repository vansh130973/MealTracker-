import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import {
  BILLING_PLANS,
  calculateNextPeriodEnd,
  getBillingPlan,
  isSubscriptionActive,
  verifyHmacSha256Hex,
  verifyRazorpayPaymentSignature,
} from './plans.ts';

test('getBillingPlan returns authoritative server plan prices', () => {
  const monthly = getBillingPlan('pro_monthly');
  const semiannual = getBillingPlan('pro_semiannual');
  const yearly = getBillingPlan('pro_yearly');
  assert.ok(monthly);
  assert.ok(semiannual);
  assert.ok(yearly);
  assert.equal(monthly.amountPaise, 14900);
  assert.equal(monthly.durationDays, 30);
  assert.equal(semiannual.amountPaise, 69900);
  assert.equal(semiannual.durationDays, 180);
  assert.equal(yearly.amountPaise, 119900);
  assert.equal(yearly.durationDays, 365);
  assert.equal(getBillingPlan('free_hack'), null);
  assert.equal(BILLING_PLANS.length, 3);
});

test('isSubscriptionActive enforces status and expiration timestamp', () => {
  const now = new Date('2026-12-23T12:00:00Z');
  assert.equal(isSubscriptionActive(null, now), false);
  assert.equal(
    isSubscriptionActive({ status: 'inactive', currentPeriodEnd: '2027-01-23T12:00:00Z' }, now),
    false
  );
  assert.equal(
    isSubscriptionActive({ status: 'active', currentPeriodEnd: '2026-12-23T11:59:59Z' }, now),
    false
  );
  assert.equal(
    isSubscriptionActive({ status: 'active', currentPeriodEnd: '2027-01-22T12:00:00Z' }, now),
    true
  );
});

test('calculateNextPeriodEnd extends active subscriptions without losing days', () => {
  const now = new Date('2026-12-23T00:00:00Z');
  const freshEnd = calculateNextPeriodEnd(null, 30, now);
  assert.equal(freshEnd.toISOString(), '2027-01-22T00:00:00.000Z');

  const extendedEnd = calculateNextPeriodEnd(freshEnd, 30, now);
  assert.equal(extendedEnd.toISOString(), '2027-02-21T00:00:00.000Z');

  const expiredEnd = new Date('2026-11-01T00:00:00Z');
  const renewedEnd = calculateNextPeriodEnd(expiredEnd, 30, now);
  assert.equal(renewedEnd.toISOString(), '2027-01-22T00:00:00.000Z');
});

test('verifyRazorpayPaymentSignature validates HMAC-SHA256 safely', () => {
  const secret = 'test_webhook_secret_123';
  const orderId = 'order_ABC123';
  const paymentId = 'pay_XYZ789';
  const validSig = crypto
    .createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

  assert.equal(
    verifyRazorpayPaymentSignature({
      orderId,
      paymentId,
      signature: validSig,
      keySecret: secret,
    }),
    true
  );
  assert.equal(
    verifyRazorpayPaymentSignature({
      orderId,
      paymentId: 'pay_TAMPERED',
      signature: validSig,
      keySecret: secret,
    }),
    false
  );
  assert.equal(
    verifyRazorpayPaymentSignature({
      orderId,
      paymentId,
      signature: 'not-a-valid-hex',
      keySecret: secret,
    }),
    false
  );
  assert.equal(verifyHmacSha256Hex('{"event":"payment.captured"}', secret, '0'.repeat(64)), false);
});
