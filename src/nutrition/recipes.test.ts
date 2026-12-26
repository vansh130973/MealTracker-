import test from 'node:test';
import assert from 'node:assert/strict';
import { FOOD_CATEGORIES } from './types.ts';
import { FOOD_CATALOG } from './foods.ts';
import {
  buildAdminCatalogList,
  buildProMealList,
  parseJsonStringArray,
  toFoodCatalogItems,
} from './recipes.ts';

test('buildProMealList provides complete recipes across all 8 categories', () => {
  const meals = buildProMealList([]);
  assert.equal(meals.length, FOOD_CATALOG.length);

  for (const category of FOOD_CATEGORIES) {
    const inCategory = meals.filter((m) => m.category === category);
    assert.ok(inCategory.length > 0, `Category "${category}" must have at least one meal`);
    for (const meal of inCategory) {
      assert.ok(meal.ingredients.length > 0, `${meal.name} must list ingredients`);
      assert.ok(meal.instructions.length > 0, `${meal.name} must list preparation steps`);
      assert.ok(meal.healthTip.length > 0, `${meal.name} must include a tip`);
      assert.ok(meal.calories >= 0);
    }
  }
});

test('buildProMealList merges admin-added custom meals cleanly with defaults', () => {
  const meals = buildProMealList([
    {
      id: 'db-99',
      name: 'Soya Chunk Curry',
      category: 'Protein Mains',
      servingLabel: '1 bowl (180g)',
      calories: 245,
      proteinG: 26,
      carbsG: 14,
      fatG: 7,
      fiberG: 5,
      diet: 'vegan',
      prepTimeMin: 10,
      cookTimeMin: 15,
      difficulty: 'Easy',
      ingredients: ['50g soya chunks', '1 tomato'],
      instructions: ['Boil soya', 'Simmer with tomato masala'],
      healthTip: 'Budget-friendly vegan protein boost.',
    },
  ]);

  assert.equal(meals[0]?.id, 'db-99');
  assert.equal(meals[0]?.isCustom, true);
  assert.deepEqual(meals[0]?.instructions, ['Boil soya', 'Simmer with tomato masala']);
});

test('admin overrides edit and hide built-in meals cleanly across Food Search and Pro Meals', () => {
  const dbRows = [
    {
      id: 'roti-whole-wheat',
      sourceKey: 'roti-whole-wheat',
      isHidden: false,
      name: 'Ghee Phulka (Updated)',
      category: 'Breads & Grains',
      servingLabel: '1 roti (35g)',
      calories: 130,
      proteinG: 3.5,
      carbsG: 18.5,
      fatG: 4.5,
      fiberG: 2.9,
      diet: 'veg' as const,
      popular: true,
      prepTimeMin: 10,
      cookTimeMin: 8,
      difficulty: 'Easy' as const,
      ingredients: ['30g atta', '1/2 tsp ghee'],
      instructions: ['Roll and cook', 'Brush ghee'],
      healthTip: 'Updated by admin.',
    },
    {
      id: 'multigrain-roti',
      sourceKey: 'multigrain-roti',
      isHidden: true,
      name: 'Multigrain Roti',
      category: 'Breads & Grains',
      servingLabel: '1 medium roti (40g)',
      calories: 112,
      proteinG: 4.1,
      carbsG: 19,
      fatG: 2,
      fiberG: 3.6,
      diet: 'vegan' as const,
      prepTimeMin: 12,
      cookTimeMin: 10,
      difficulty: 'Easy' as const,
      ingredients: ['Flours'],
      instructions: ['Cook on tawa'],
      healthTip: 'Hidden test.',
    },
  ];

  const adminList = buildAdminCatalogList(dbRows);
  const editedAdminItem = adminList.find((m) => m.id === 'roti-whole-wheat');
  const hiddenAdminItem = adminList.find((m) => m.id === 'multigrain-roti');
  assert.equal(editedAdminItem?.name, 'Ghee Phulka (Updated)');
  assert.equal(editedAdminItem?.calories, 130);
  assert.equal(editedAdminItem?.isEdited, true);
  assert.equal(editedAdminItem?.isHidden, false);
  assert.equal(hiddenAdminItem?.isHidden, true);

  const userProMeals = buildProMealList(dbRows);
  assert.equal(userProMeals.length, FOOD_CATALOG.length - 1);
  assert.equal(userProMeals.some((m) => m.id === 'multigrain-roti'), false);
  assert.equal(
    userProMeals.find((m) => m.id === 'roti-whole-wheat')?.name,
    'Ghee Phulka (Updated)'
  );

  const userCatalog = toFoodCatalogItems(userProMeals);
  assert.equal(userCatalog.length, FOOD_CATALOG.length - 1);
  assert.equal(userCatalog.find((f) => f.id === 'roti-whole-wheat')?.calories, 130);
});

test('parseJsonStringArray handles valid and malformed JSON safely', () => {
  assert.deepEqual(parseJsonStringArray('["A"," B ",""]'), ['A', 'B']);
  assert.deepEqual(parseJsonStringArray('not-json'), []);
  assert.deepEqual(parseJsonStringArray(null), []);
});
