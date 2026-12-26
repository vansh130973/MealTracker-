import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeAdminMetrics,
  computeGrantExpiryDate,
  darkenHexColor,
  isAllowlistedAdminEmail,
  isSafeHexColor,
} from './rules.ts';

test('isAllowlistedAdminEmail matches initial owner and ADMIN_EMAILS case-insensitively', () => {
  assert.equal(isAllowlistedAdminEmail('vanshapanchal@gmail.com', ''), true);
  assert.equal(isAllowlistedAdminEmail('VANSHAPANCHAL@GMAIL.COM', undefined), true);
  assert.equal(
    isAllowlistedAdminEmail('friend@example.com', 'ops@example.com, Friend@Example.com'),
    true
  );
  assert.equal(isAllowlistedAdminEmail('stranger@example.com', 'ops@example.com'), false);
  assert.equal(isAllowlistedAdminEmail('', 'ops@example.com'), false);
});

test('isSafeHexColor and darkenHexColor validate strictly and darken cleanly', () => {
  assert.equal(isSafeHexColor('#009B77'), true);
  assert.equal(isSafeHexColor('#fff'), false);
  assert.equal(isSafeHexColor('red; background:url(x)'), false);
  assert.equal(darkenHexColor('#009B77', 0.2), '#007c5f');
  assert.equal(darkenHexColor('invalid', 0.2), '#008264');
});

test('computeGrantExpiryDate handles finite days and lifetime friend pass', () => {
  const now = new Date('2026-12-24T00:00:00Z');
  assert.equal(
    computeGrantExpiryDate(30, now).toISOString(),
    '2027-01-23T00:00:00.000Z'
  );
  assert.equal(
    computeGrantExpiryDate(null, now).toISOString(),
    '2036-12-21T00:00:00.000Z'
  );
});

test('computeAdminMetrics aggregates users, friend grants, and revenue accurately', () => {
  const metrics = computeAdminMetrics(
    [
      { isPro: true, planId: 'pro_yearly', isAdmin: false, totalMeals: 12 },
      { isPro: true, planId: 'friend_free', isAdmin: false, totalMeals: 5 },
      { isPro: false, planId: 'free', isAdmin: true, totalMeals: 3 },
    ],
    [
      { status: 'paid', amountPaise: 119900 },
      { status: 'paid', amountPaise: 14900 },
      { status: 'created', amountPaise: 69900 },
      { status: 'failed', amountPaise: 14900 },
    ]
  );

  assert.equal(metrics.totalUsers, 3);
  assert.equal(metrics.activeProUsers, 2);
  assert.equal(metrics.friendProUsers, 1);
  assert.equal(metrics.paidProUsers, 1);
  assert.equal(metrics.adminUsers, 1);
  assert.equal(metrics.totalMealsLogged, 20);
  assert.equal(metrics.paidOrdersCount, 2);
  assert.equal(metrics.pendingOrders, 1);
  assert.equal(metrics.failedOrders, 1);
  assert.equal(metrics.totalRevenueInr, 1348);
});
