import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWeeklyCalorieSeries,
  calculateBmrAndTargets,
  calculateDailySummary,
  calculateHealthScoreFromMacros,
  calculateStreakDays,
  estimateActivityCalories,
  filterFoods,
  scaleFoodMacros,
} from './rules.ts';
import { FOOD_CATALOG } from './foods.ts';
import type { ActivityEntry, MealLogEntry, SleepEntry, WaterEntry } from './types.ts';

function buildFixture() {
  const meals: MealLogEntry[] = [
    {
      id: 't1',
      date: '2026-12-22',
      slot: 'breakfast',
      name: 'Oats Bowl',
      servingLabel: '1 bowl',
      quantity: 1,
      calories: 320,
      proteinG: 18,
      carbsG: 42,
      fatG: 8,
      fiberG: 6,
      source: 'catalog',
      createdAt: '2026-12-22T08:00:00.000Z',
    },
    {
      id: 't2',
      date: '2026-12-22',
      slot: 'lunch',
      name: 'Dal & Roti',
      servingLabel: '1 plate',
      quantity: 1,
      calories: 440,
      proteinG: 20,
      carbsG: 64,
      fatG: 10,
      fiberG: 9,
      source: 'catalog',
      createdAt: '2026-12-22T13:00:00.000Z',
    },
    {
      id: 't3',
      date: '2026-12-21',
      slot: 'lunch',
      name: 'Paneer Bhurji',
      servingLabel: '1 bowl',
      quantity: 1,
      calories: 285,
      proteinG: 18,
      carbsG: 6,
      fatG: 20,
      fiberG: 1,
      source: 'catalog',
      createdAt: '2026-12-21T13:00:00.000Z',
    },
    {
      id: 't4',
      date: '2026-12-20',
      slot: 'dinner',
      name: 'Idli Sambar',
      servingLabel: '2 idlis',
      quantity: 1,
      calories: 218,
      proteinG: 7,
      carbsG: 41,
      fatG: 2,
      fiberG: 4,
      source: 'catalog',
      createdAt: '2026-12-20T20:00:00.000Z',
    },
  ];
  const waterLogs: WaterEntry[] = [
    { id: 'w1', date: '2026-12-22', amountMl: 500, createdAt: '2026-12-22T09:00:00.000Z' },
    { id: 'w2', date: '2026-12-22', amountMl: 250, createdAt: '2026-12-22T12:00:00.000Z' },
  ];
  const sleepLogs: SleepEntry[] = [
    { id: 's1', date: '2026-12-22', hours: 7.5, quality: 'good', createdAt: '2026-12-22T07:00:00.000Z' },
  ];
  const activities: ActivityEntry[] = [
    {
      id: 'a1',
      date: '2026-12-22',
      activityType: 'walk',
      name: 'Brisk Walk',
      durationMin: 30,
      caloriesBurned: 150,
      stepsAdded: 3150,
      createdAt: '2026-12-22T07:30:00.000Z',
    },
  ];
  return { meals, waterLogs, sleepLogs, activities };
}

test('calculateBmrAndTargets computes Mifflin-St Jeor targets with safe floors', () => {
  const maleLose = calculateBmrAndTargets({
    age: 28,
    gender: 'male',
    heightCm: 175,
    weightKg: 75,
    activityLevel: 'light',
    goal: 'lose',
  });
  assert.ok(maleLose.bmr > 1650 && maleLose.bmr < 1800);
  assert.ok(maleLose.targets.calories >= 1500);
  assert.ok(maleLose.targets.proteinG >= 100);
  assert.ok(maleLose.targets.waterMl >= 2000);

  const femaleLow = calculateBmrAndTargets({
    age: 60,
    gender: 'female',
    heightCm: 150,
    weightKg: 45,
    activityLevel: 'sedentary',
    goal: 'lose',
  });
  assert.equal(femaleLow.targets.calories, 1200);
});

test('scaleFoodMacros multiplies serving macros accurately', () => {
  const roti = FOOD_CATALOG.find((f) => f.id === 'roti-whole-wheat');
  assert.ok(roti);
  const scaled = scaleFoodMacros(roti, 2);
  assert.equal(scaled.calories, 208);
  assert.equal(scaled.proteinG, 6.8);
  assert.equal(scaled.fiberG, 5.8);
});

test('filterFoods filters by search text and dietary preference', () => {
  const vegPaneer = filterFoods(FOOD_CATALOG, 'paneer', 'veg');
  assert.ok(vegPaneer.length >= 2);
  assert.ok(vegPaneer.every((f) => f.diet === 'veg' || f.diet === 'vegan'));

  const veganChicken = filterFoods(FOOD_CATALOG, 'chicken', 'vegan');
  assert.equal(veganChicken.length, 0);

  const nonVegChicken = filterFoods(FOOD_CATALOG, 'chicken', 'non_veg');
  assert.ok(nonVegChicken.length >= 2);
});

test('calculateDailySummary aggregates eaten, burned, remaining, water, steps, and sleep', () => {
  const fixture = buildFixture();
  const target = 1950;
  const summary = calculateDailySummary(
    {
      ...fixture,
      calorieTarget: target,
    },
    '2026-12-22'
  );
  assert.equal(summary.eatenCalories, 760);
  assert.equal(summary.burnedCalories, 150);
  assert.equal(summary.waterMl, 750);
  assert.equal(summary.steps, 3150);
  assert.equal(summary.sleepHours, 7.5);
  assert.equal(summary.bySlot.breakfast.calories, 320);
  assert.equal(summary.bySlot.lunch.calories, 440);
  assert.equal(summary.remainingCalories, target - 760 + 150);
});

test('estimateActivityCalories scales with weight and duration', () => {
  const cals = estimateActivityCalories(5.5, 70, 30);
  assert.ok(cals > 180 && cals < 220);
});

test('calculateHealthScoreFromMacros rewards protein and fiber density', () => {
  const balanced = calculateHealthScoreFromMacros({
    calories: 450,
    proteinG: 32,
    carbsG: 42,
    fatG: 14,
    fiberG: 9,
  });
  assert.ok(balanced.score >= 8);

  const heavy = calculateHealthScoreFromMacros({
    calories: 980,
    proteinG: 12,
    carbsG: 85,
    fatG: 62,
    fiberG: 1,
  });
  assert.ok(heavy.score <= 5);
});

test('buildWeeklyCalorieSeries and calculateStreakDays work accurately', () => {
  const anchor = new Date(2026, 11, 22);
  const fixture = buildFixture();
  const series = buildWeeklyCalorieSeries(fixture.meals, fixture.activities, 1950, 7, anchor);
  assert.equal(series.length, 7);
  assert.equal(series[6].date, '2026-12-22');
  assert.equal(series[6].eaten, 760);
  assert.equal(calculateStreakDays(fixture.meals, anchor), 3);
});
