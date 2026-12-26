import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ChefHat, Clock, Flame, Plus, Search, Sparkles, X } from 'lucide-react-native';
import { scaleFoodMacros } from '../rules';
import type { ThemePalette } from '../theme';
import {
  FOOD_CATEGORIES,
  MEAL_SLOTS,
  type AdminFoodItem,
  type DietPreference,
  type FoodDietTag,
  type MealSlot,
} from '../types';

interface ProMealsScreenProps {
  meals: AdminFoodItem[];
  loading: boolean;
  error: string;
  dietPreference: DietPreference;
  theme: ThemePalette;
  onRetry: () => void;
  onLogMeal: (payload: { slot: MealSlot; item: AdminFoodItem; quantity: number }) => void;
}

const SERVING_MULTIPLIERS = [0.5, 1, 1.5, 2];

const DIET_LABELS: Record<FoodDietTag, string> = {
  veg: 'Veg',
  vegan: 'Vegan',
  egg: 'Egg',
  non_veg: 'Non-veg',
};

export function ProMealsScreen({
  meals,
  loading,
  error,
  dietPreference,
  theme,
  onRetry,
  onLogMeal,
}: ProMealsScreenProps) {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [dietFilter, setDietFilter] = useState<'all' | FoodDietTag>(() => {
    if (dietPreference === 'vegan') return 'vegan';
    if (dietPreference === 'veg') return 'veg';
    return 'all';
  });

  const [activeMeal, setActiveMeal] = useState<AdminFoodItem | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [slot, setSlot] = useState<MealSlot>('lunch');
  const [checkedIngredients, setCheckedIngredients] = useState<Record<number, boolean>>({});

  const filteredMeals = useMemo(() => {
    const q = search.trim().toLowerCase();
    return meals.filter((m) => {
      if (selectedCategory !== 'All' && m.category !== selectedCategory) return false;
      if (dietFilter !== 'all') {
        if (dietFilter === 'veg' && m.diet !== 'veg' && m.diet !== 'vegan') return false;
        if (dietFilter === 'vegan' && m.diet !== 'vegan') return false;
        if (dietFilter === 'egg' && m.diet !== 'egg' && m.diet !== 'veg' && m.diet !== 'vegan') {
          return false;
        }
        if (dietFilter === 'non_veg' && m.diet !== 'non_veg') return false;
      }
      if (q) {
        const hay = `${m.name} ${m.category} ${m.servingLabel} ${(m.ingredients ?? []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [meals, selectedCategory, dietFilter, search]);

  const openMeal = (meal: AdminFoodItem) => {
    setActiveMeal(meal);
    setQuantity(1);
    setSlot('lunch');
    setCheckedIngredients({});
  };

  const scaled = activeMeal ? scaleFoodMacros(activeMeal, quantity) : null;

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.headerBlock}>
          <Text style={[styles.eyebrow, { color: theme.primaryText }]}>VITALPLATE PRO</Text>
          <Text style={[styles.title, { color: theme.text }]}>Meals &amp; recipes</Text>
          <Text style={[styles.sub, { color: theme.muted }]}>
            Full calories, macros, ingredients, and step-by-step instructions across every category.
          </Text>
        </View>

        <View style={[styles.searchBox, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Search size={16} color={theme.subtle} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search recipes, ingredients..."
            placeholderTextColor={theme.subtle}
            style={[styles.searchInput, { color: theme.text }]}
          />
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {(['All', ...FOOD_CATEGORIES] as const).map((cat) => {
            const active = selectedCategory === cat;
            return (
              <Pressable
                key={cat}
                onPress={() => setSelectedCategory(cat)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? theme.primary : theme.card,
                    borderColor: active ? theme.primary : theme.border,
                  },
                ]}
              >
                <Text style={[styles.chipText, { color: active ? '#fff' : theme.muted }]}>
                  {cat}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {(['all', 'veg', 'vegan', 'egg', 'non_veg'] as const).map((d) => {
            const active = dietFilter === d;
            return (
              <Pressable
                key={d}
                onPress={() => setDietFilter(d)}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: active ? theme.primarySoft : 'transparent',
                    borderColor: active ? theme.primary : theme.border,
                  },
                ]}
              >
                <Text style={[styles.filterText, { color: active ? theme.primaryText : theme.muted }]}>
                  {d === 'all' ? 'All diets' : DIET_LABELS[d]}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {loading && (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={theme.primary} />
            <Text style={[styles.sub, { color: theme.muted }]}>Loading recipes...</Text>
          </View>
        )}

        {!loading && error ? (
          <View style={[styles.card, { backgroundColor: theme.dangerSoft, borderColor: theme.danger }]}>
            <Text style={{ color: theme.danger, fontSize: 13 }}>{error}</Text>
            <Pressable
              onPress={onRetry}
              style={[styles.retryBtn, { backgroundColor: theme.primary }]}
            >
              <Text style={styles.btnTextWhite}>Retry</Text>
            </Pressable>
          </View>
        ) : null}

        {!loading && !error && filteredMeals.length === 0 && (
          <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Text style={{ color: theme.muted, textAlign: 'center', fontSize: 13 }}>
              No meals match your search or filters.
            </Text>
          </View>
        )}

        {!loading &&
          !error &&
          filteredMeals.map((meal) => {
            const totalTime = (meal.prepTimeMin ?? 0) + (meal.cookTimeMin ?? 0);
            return (
              <Pressable
                key={meal.id}
                onPress={() => openMeal(meal)}
                style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}
              >
                <View style={styles.cardTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.mealTitle, { color: theme.text }]}>{meal.name}</Text>
                    <Text style={[styles.mealMeta, { color: theme.muted }]}>
                      {meal.category} · {meal.servingLabel}
                    </Text>
                  </View>
                  <View style={[styles.kcalBadge, { backgroundColor: theme.primarySoft }]}>
                    <Flame size={12} color={theme.primaryText} />
                    <Text style={[styles.kcalText, { color: theme.primaryText }]}>
                      {meal.calories} kcal
                    </Text>
                  </View>
                </View>

                <Text style={[styles.macros, { color: theme.subtle }]}>
                  P {meal.proteinG}g · C {meal.carbsG}g · F {meal.fatG}g · Fib {meal.fiberG}g
                </Text>

                <View style={styles.footerRow}>
                  <View style={styles.metaInline}>
                    <Clock size={12} color={theme.subtle} />
                    <Text style={[styles.metaSmall, { color: theme.subtle }]}>
                      {totalTime > 0 ? `${totalTime} min` : 'Quick'} · {meal.difficulty || 'Easy'} ·{' '}
                      {DIET_LABELS[meal.diet] ?? meal.diet}
                    </Text>
                  </View>
                  <View style={styles.metaInline}>
                    <ChefHat size={13} color={theme.primaryText} />
                    <Text style={{ color: theme.primaryText, fontSize: 12, fontWeight: '700' }}>
                      How to make
                    </Text>
                  </View>
                </View>
              </Pressable>
            );
          })}
      </ScrollView>

      {/* Recipe Detail Modal */}
      <Modal
        visible={activeMeal !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setActiveMeal(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { backgroundColor: theme.card, borderColor: theme.border }]}>
            {activeMeal && scaled && (
              <>
                <View style={styles.cardTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.eyebrow, { color: theme.primaryText }]}>
                      {activeMeal.category.toUpperCase()}
                    </Text>
                    <Text style={[styles.modalTitle, { color: theme.text }]}>{activeMeal.name}</Text>
                    <Text style={[styles.mealMeta, { color: theme.muted }]}>
                      {activeMeal.servingLabel} · Prep {activeMeal.prepTimeMin ?? 0}m · Cook{' '}
                      {activeMeal.cookTimeMin ?? 0}m · {activeMeal.difficulty || 'Easy'}
                    </Text>
                  </View>
                  <Pressable onPress={() => setActiveMeal(null)} style={styles.closeBtn}>
                    <X size={20} color={theme.muted} />
                  </Pressable>
                </View>

                <ScrollView contentContainerStyle={styles.modalScroll} showsVerticalScrollIndicator={false}>
                  {/* Scaled Macros */}
                  <View style={[styles.macroBox, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                    {[
                      { label: 'Calories', val: `${scaled.calories}`, unit: 'kcal' },
                      { label: 'Protein', val: `${scaled.proteinG}`, unit: 'g' },
                      { label: 'Carbs', val: `${scaled.carbsG}`, unit: 'g' },
                      { label: 'Fat', val: `${scaled.fatG}`, unit: 'g' },
                      { label: 'Fiber', val: `${scaled.fiberG}`, unit: 'g' },
                    ].map((m) => (
                      <View key={m.label} style={styles.macroCell}>
                        <Text style={[styles.macroVal, { color: theme.text }]}>
                          {m.val}
                          <Text style={[styles.macroUnit, { color: theme.subtle }]}>{m.unit}</Text>
                        </Text>
                        <Text style={[styles.macroLabel, { color: theme.muted }]}>{m.label}</Text>
                      </View>
                    ))}
                  </View>

                  {/* Serving multiplier */}
                  <View style={styles.chipRowWrap}>
                    <Text style={[styles.sectionLabel, { color: theme.muted }]}>Servings:</Text>
                    {SERVING_MULTIPLIERS.map((q) => (
                      <Pressable
                        key={q}
                        onPress={() => setQuantity(q)}
                        style={[
                          styles.filterChip,
                          {
                            backgroundColor: quantity === q ? theme.primary : theme.surface,
                            borderColor: quantity === q ? theme.primary : theme.border,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.filterText,
                            { color: quantity === q ? '#fff' : theme.muted, fontWeight: '700' },
                          ]}
                        >
                          {q}×
                        </Text>
                      </Pressable>
                    ))}
                  </View>

                  {/* Ingredients */}
                  <View style={styles.section}>
                    <Text style={[styles.sectionTitle, { color: theme.text }]}>Ingredients</Text>
                    {activeMeal.ingredients && activeMeal.ingredients.length > 0 ? (
                      activeMeal.ingredients.map((ing, idx) => {
                        const checked = Boolean(checkedIngredients[idx]);
                        return (
                          <Pressable
                            key={`${idx}-${ing}`}
                            onPress={() =>
                              setCheckedIngredients((prev) => ({ ...prev, [idx]: !prev[idx] }))
                            }
                            style={[
                              styles.ingredientRow,
                              { backgroundColor: theme.surface, borderColor: theme.border },
                            ]}
                          >
                            <View
                              style={[
                                styles.checkDot,
                                {
                                  backgroundColor: checked ? theme.primary : 'transparent',
                                  borderColor: checked ? theme.primary : theme.subtle,
                                },
                              ]}
                            />
                            <Text
                              style={[
                                styles.bodyText,
                                {
                                  color: checked ? theme.subtle : theme.text,
                                  textDecorationLine: checked ? 'line-through' : 'none',
                                },
                              ]}
                            >
                              {ing}
                            </Text>
                          </Pressable>
                        );
                      })
                    ) : (
                      <Text style={[styles.bodyText, { color: theme.muted }]}>
                        No ingredient list added yet.
                      </Text>
                    )}
                  </View>

                  {/* How to make it */}
                  <View style={styles.section}>
                    <Text style={[styles.sectionTitle, { color: theme.text }]}>How to make it</Text>
                    {activeMeal.instructions && activeMeal.instructions.length > 0 ? (
                      activeMeal.instructions.map((step, idx) => (
                        <View key={`${idx}-${step.slice(0, 10)}`} style={styles.stepRow}>
                          <View style={[styles.stepNum, { backgroundColor: theme.primarySoft }]}>
                            <Text style={{ color: theme.primaryText, fontSize: 12, fontWeight: '800' }}>
                              {idx + 1}
                            </Text>
                          </View>
                          <Text style={[styles.bodyText, { flex: 1, color: theme.text }]}>{step}</Text>
                        </View>
                      ))
                    ) : (
                      <Text style={[styles.bodyText, { color: theme.muted }]}>
                        No cooking steps added yet.
                      </Text>
                    )}
                  </View>

                  {activeMeal.healthTip ? (
                    <View
                      style={[
                        styles.tipBox,
                        { backgroundColor: theme.primarySoft, borderColor: theme.primary },
                      ]}
                    >
                      <Sparkles size={15} color={theme.primaryText} />
                      <Text style={{ flex: 1, color: theme.primaryText, fontSize: 12, lineHeight: 18 }}>
                        {activeMeal.healthTip}
                      </Text>
                    </View>
                  ) : null}

                  {/* Slot selector */}
                  <View style={styles.section}>
                    <Text style={[styles.sectionLabel, { color: theme.muted }]}>Log to meal slot</Text>
                    <View style={styles.chipRowWrap}>
                      {MEAL_SLOTS.map((s) => (
                        <Pressable
                          key={s.key}
                          onPress={() => setSlot(s.key)}
                          style={[
                            styles.filterChip,
                            {
                              backgroundColor: slot === s.key ? theme.primary : theme.surface,
                              borderColor: slot === s.key ? theme.primary : theme.border,
                            },
                          ]}
                        >
                          <Text
                            style={{
                              color: slot === s.key ? '#fff' : theme.muted,
                              fontSize: 11,
                              fontWeight: '600',
                            }}
                          >
                            {s.shortLabel}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                  </View>

                  <Pressable
                    onPress={() => {
                      onLogMeal({ slot, item: activeMeal, quantity });
                      setActiveMeal(null);
                    }}
                    style={[styles.primaryBtn, { backgroundColor: theme.primary }]}
                  >
                    <Plus size={16} color="#fff" />
                    <Text style={styles.btnTextWhite}>
                      Log to {MEAL_SLOTS.find((m) => m.key === slot)?.shortLabel} ({scaled.calories} kcal)
                    </Text>
                  </Pressable>
                </ScrollView>
              </>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  container: { padding: 16, gap: 12, paddingBottom: 32 },
  headerBlock: { gap: 4 },
  eyebrow: { fontSize: 11, fontWeight: '700', letterSpacing: 0.6 },
  title: { fontSize: 24, fontWeight: '800', letterSpacing: -0.3 },
  sub: { fontSize: 13, lineHeight: 19 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    height: 44,
  },
  searchInput: { flex: 1, fontSize: 14 },
  chipRow: { gap: 8 },
  chipRowWrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1 },
  chipText: { fontSize: 12, fontWeight: '700' },
  filterChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 9, borderWidth: 1 },
  filterText: { fontSize: 12, fontWeight: '600' },
  center: { paddingVertical: 40, alignItems: 'center', gap: 10 },
  card: { borderRadius: 18, borderWidth: 1, padding: 14, gap: 8 },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  mealTitle: { fontSize: 15, fontWeight: '700' },
  mealMeta: { fontSize: 12, marginTop: 2 },
  kcalBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 9,
  },
  kcalText: { fontSize: 12, fontWeight: '700' },
  macros: { fontSize: 12 },
  footerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 },
  metaInline: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  metaSmall: { fontSize: 11, fontWeight: '500' },
  retryBtn: { height: 38, paddingHorizontal: 18, borderRadius: 10, alignSelf: 'flex-start', justifyContent: 'center' },
  btnTextWhite: { color: '#fff', fontSize: 13, fontWeight: '700' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.48)', justifyContent: 'flex-end' },
  modalSheet: {
    maxHeight: '90%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    padding: 18,
    gap: 12,
  },
  modalTitle: { fontSize: 20, fontWeight: '800', marginTop: 2 },
  closeBtn: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  modalScroll: { gap: 14, paddingBottom: 16 },
  macroBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 8,
  },
  macroCell: { flex: 1, alignItems: 'center', gap: 2 },
  macroVal: { fontSize: 15, fontWeight: '800' },
  macroUnit: { fontSize: 10, fontWeight: '600' },
  macroLabel: { fontSize: 10, fontWeight: '600' },
  section: { gap: 8 },
  sectionTitle: { fontSize: 15, fontWeight: '700' },
  sectionLabel: { fontSize: 12, fontWeight: '600' },
  ingredientRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  checkDot: { width: 14, height: 14, borderRadius: 7, borderWidth: 1.5 },
  stepRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  stepNum: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  bodyText: { fontSize: 13, lineHeight: 19 },
  tipBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 48,
    borderRadius: 12,
  },
});
