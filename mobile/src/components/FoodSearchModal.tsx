import React, { useMemo, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ChefHat, Minus, Plus, Search, Sparkles, X } from 'lucide-react-native';
import { FOOD_CATALOG } from '../foods';
import { filterFoods, scaleFoodMacros } from '../rules';
import type { ThemePalette } from '../theme';
import { MEAL_SLOTS, type AdminFoodItem, type FoodCatalogItem, type MealSlot } from '../types';

interface FoodSearchModalProps {
  visible: boolean;
  initialSlot: MealSlot;
  catalogFoods?: FoodCatalogItem[];
  proMeals?: AdminFoodItem[];
  theme: ThemePalette;
  onClose: () => void;
  onAddFood: (payload: { slot: MealSlot; item: FoodCatalogItem; quantity: number }) => void;
  onAddCustom: (payload: {
    slot: MealSlot;
    name: string;
    servingLabel: string;
    calories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    fiberG: number;
  }) => void;
}

const DIET_FILTERS: Array<{ key: 'all' | 'veg' | 'vegan' | 'non_veg'; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'veg', label: 'Veg' },
  { key: 'vegan', label: 'Vegan' },
  { key: 'non_veg', label: 'Eggs / Non-veg' },
];

export function FoodSearchModal({
  visible,
  initialSlot,
  catalogFoods,
  proMeals,
  theme,
  onClose,
  onAddFood,
  onAddCustom,
}: FoodSearchModalProps) {
  const catalog = catalogFoods && catalogFoods.length > 0 ? catalogFoods : FOOD_CATALOG;
  const [slot, setSlot] = useState<MealSlot>(initialSlot);
  const [mode, setMode] = useState<'search' | 'custom'>('search');
  const [query, setQuery] = useState('');
  const [diet, setDiet] = useState<'all' | 'veg' | 'vegan' | 'non_veg'>('all');
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [recipeItem, setRecipeItem] = useState<AdminFoodItem | null>(null);

  const [customName, setCustomName] = useState('');
  const [customServing, setCustomServing] = useState('1 bowl');
  const [customCalories, setCustomCalories] = useState('');
  const [customProtein, setCustomProtein] = useState('');
  const [customCarbs, setCustomCarbs] = useState('');
  const [customFat, setCustomFat] = useState('');
  const [customFiber, setCustomFiber] = useState('');
  const [customError, setCustomError] = useState('');

  React.useEffect(() => {
    if (visible) {
      setSlot(initialSlot);
      setCustomError('');
      setRecipeItem(null);
    }
  }, [visible, initialSlot]);

  const recipeMap = useMemo(() => {
    const map = new Map<string, AdminFoodItem>();
    for (const m of proMeals ?? []) {
      map.set(m.id, m);
    }
    return map;
  }, [proMeals]);

  const results = useMemo(() => filterFoods(catalog, query, diet), [catalog, query, diet]);

  const getQty = (id: string) => quantities[id] ?? 1;
  const adjustQty = (id: string, delta: number) => {
    setQuantities((prev) => {
      const next = Math.max(0.5, Math.min(10, Math.round(((prev[id] ?? 1) + delta) * 2) / 2));
      return { ...prev, [id]: next };
    });
  };

  const handleSaveCustom = () => {
    const trimmed = customName.trim();
    const kcal = Math.round(Number(customCalories));
    if (!trimmed || !Number.isFinite(kcal) || kcal <= 0) {
      setCustomError('Enter a dish name and calories greater than 0.');
      return;
    }
    onAddCustom({
      slot,
      name: trimmed,
      servingLabel: customServing.trim() || '1 serving',
      calories: kcal,
      proteinG: Math.max(0, Number(customProtein) || 0),
      carbsG: Math.max(0, Number(customCarbs) || 0),
      fatG: Math.max(0, Number(customFat) || 0),
      fiberG: Math.max(0, Number(customFiber) || 0),
    });
    setCustomName('');
    setCustomCalories('');
    setCustomProtein('');
    setCustomCarbs('');
    setCustomFat('');
    setCustomFiber('');
    setCustomError('');
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[styles.container, { backgroundColor: theme.bg }]}
      >
        <View style={[styles.header, { backgroundColor: theme.card, borderBottomColor: theme.border }]}>
          <Text style={[styles.title, { color: theme.text }]}>Log food</Text>
          <Pressable onPress={onClose} style={styles.closeBtn} accessibilityLabel="Close">
            <X size={20} color={theme.text} />
          </Pressable>
        </View>

        <View style={[styles.controls, { backgroundColor: theme.card, borderBottomColor: theme.border }]}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            {MEAL_SLOTS.map((m) => {
              const active = slot === m.key;
              return (
                <Pressable
                  key={m.key}
                  onPress={() => setSlot(m.key)}
                  style={[
                    styles.chip,
                    { backgroundColor: active ? theme.primary : theme.surface, borderColor: active ? theme.primary : theme.border },
                  ]}
                >
                  <Text style={[styles.chipText, { color: active ? '#fff' : theme.muted }]}>
                    {m.shortLabel}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={[styles.segment, { backgroundColor: theme.surface }]}>
            {(['search', 'custom'] as const).map((tab) => {
              const active = mode === tab;
              return (
                <Pressable
                  key={tab}
                  onPress={() => setMode(tab)}
                  style={[styles.segmentBtn, active && { backgroundColor: theme.card }]}
                >
                  <Text style={[styles.segmentText, { color: active ? theme.text : theme.muted }]}>
                    {tab === 'search' ? 'Search foods' : 'Custom entry'}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {mode === 'search' && (
            <>
              <View style={[styles.searchBox, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                <Search size={16} color={theme.muted} />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Search roti, dal, paneer, idli, eggs..."
                  placeholderTextColor={theme.subtle}
                  style={[styles.searchInput, { color: theme.text }]}
                />
              </View>

              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                {DIET_FILTERS.map((f) => {
                  const active = diet === f.key;
                  return (
                    <Pressable
                      key={f.key}
                      onPress={() => setDiet(f.key)}
                      style={[
                        styles.filterChip,
                        { backgroundColor: active ? theme.primarySoft : 'transparent', borderColor: active ? theme.primary : theme.border },
                      ]}
                    >
                      <Text style={[styles.filterText, { color: active ? theme.primaryText : theme.muted }]}>
                        {f.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </>
          )}
        </View>

        {mode === 'search' ? (
          <FlatList
            data={results}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => {
              const qty = getQty(item.id);
              const scaled = scaleFoodMacros(item, qty);
              const recipe = recipeMap.get(item.id);
              const hasRecipe =
                Boolean(recipe) &&
                ((recipe?.ingredients?.length ?? 0) > 0 || (recipe?.instructions?.length ?? 0) > 0);
              return (
                <View style={[styles.foodCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
                  <View style={styles.foodInfo}>
                    <Text style={[styles.foodName, { color: theme.text }]} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <Text style={[styles.foodMeta, { color: theme.muted }]}>
                      {qty} × {item.servingLabel}
                    </Text>
                    <Text style={[styles.foodMacros, { color: theme.primaryText }]}>
                      {scaled.calories} kcal · P {scaled.proteinG}g · C {scaled.carbsG}g · F {scaled.fatG}g
                    </Text>
                    {hasRecipe && recipe && (
                      <Pressable
                        onPress={() => setRecipeItem(recipe)}
                        style={styles.recipeLink}
                      >
                        <ChefHat size={12} color={theme.primaryText} />
                        <Text style={{ color: theme.primaryText, fontSize: 11, fontWeight: '700' }}>
                          How to make ({(recipe.prepTimeMin ?? 0) + (recipe.cookTimeMin ?? 0)}m)
                        </Text>
                      </Pressable>
                    )}
                  </View>
                  <View style={styles.foodActions}>
                    <View style={[styles.stepper, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                      <Pressable onPress={() => adjustQty(item.id, -0.5)} style={styles.stepBtn}>
                        <Minus size={14} color={theme.text} />
                      </Pressable>
                      <Text style={[styles.qtyText, { color: theme.text }]}>{qty}</Text>
                      <Pressable onPress={() => adjustQty(item.id, 0.5)} style={styles.stepBtn}>
                        <Plus size={14} color={theme.text} />
                      </Pressable>
                    </View>
                    <Pressable
                      onPress={() => {
                        onAddFood({ slot, item, quantity: qty });
                        onClose();
                      }}
                      style={[styles.addBtn, { backgroundColor: theme.primary }]}
                    >
                      <Text style={styles.addBtnText}>Add</Text>
                    </Pressable>
                  </View>
                </View>
              );
            }}
          />
        ) : (
          <ScrollView contentContainerStyle={styles.customBody} keyboardShouldPersistTaps="handled">
            <View style={[styles.customCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Text style={[styles.label, { color: theme.muted }]}>Dish name</Text>
              <TextInput
                value={customName}
                onChangeText={setCustomName}
                placeholder="e.g., Homemade Poha"
                placeholderTextColor={theme.subtle}
                style={[styles.input, { backgroundColor: theme.surface, borderColor: theme.border, color: theme.text }]}
              />

              <Text style={[styles.label, { color: theme.muted }]}>Serving size</Text>
              <TextInput
                value={customServing}
                onChangeText={setCustomServing}
                placeholder="e.g., 1 bowl (200g)"
                placeholderTextColor={theme.subtle}
                style={[styles.input, { backgroundColor: theme.surface, borderColor: theme.border, color: theme.text }]}
              />

              <View style={styles.gridRow}>
                <View style={styles.gridCol}>
                  <Text style={[styles.label, { color: theme.muted }]}>Calories *</Text>
                  <TextInput
                    keyboardType="numeric"
                    value={customCalories}
                    onChangeText={setCustomCalories}
                    placeholder="250"
                    placeholderTextColor={theme.subtle}
                    style={[styles.input, { backgroundColor: theme.surface, borderColor: theme.border, color: theme.text }]}
                  />
                </View>
                <View style={styles.gridCol}>
                  <Text style={[styles.label, { color: theme.muted }]}>Protein (g)</Text>
                  <TextInput
                    keyboardType="decimal-pad"
                    value={customProtein}
                    onChangeText={setCustomProtein}
                    placeholder="10"
                    placeholderTextColor={theme.subtle}
                    style={[styles.input, { backgroundColor: theme.surface, borderColor: theme.border, color: theme.text }]}
                  />
                </View>
              </View>

              <View style={styles.gridRow}>
                <View style={styles.gridCol}>
                  <Text style={[styles.label, { color: theme.muted }]}>Carbs (g)</Text>
                  <TextInput
                    keyboardType="decimal-pad"
                    value={customCarbs}
                    onChangeText={setCustomCarbs}
                    placeholder="30"
                    placeholderTextColor={theme.subtle}
                    style={[styles.input, { backgroundColor: theme.surface, borderColor: theme.border, color: theme.text }]}
                  />
                </View>
                <View style={styles.gridCol}>
                  <Text style={[styles.label, { color: theme.muted }]}>Fat (g)</Text>
                  <TextInput
                    keyboardType="decimal-pad"
                    value={customFat}
                    onChangeText={setCustomFat}
                    placeholder="8"
                    placeholderTextColor={theme.subtle}
                    style={[styles.input, { backgroundColor: theme.surface, borderColor: theme.border, color: theme.text }]}
                  />
                </View>
                <View style={styles.gridCol}>
                  <Text style={[styles.label, { color: theme.muted }]}>Fiber (g)</Text>
                  <TextInput
                    keyboardType="decimal-pad"
                    value={customFiber}
                    onChangeText={setCustomFiber}
                    placeholder="4"
                    placeholderTextColor={theme.subtle}
                    style={[styles.input, { backgroundColor: theme.surface, borderColor: theme.border, color: theme.text }]}
                  />
                </View>
              </View>

              {customError ? (
                <Text style={[styles.errorText, { backgroundColor: theme.dangerSoft, color: theme.danger }]}>
                  {customError}
                </Text>
              ) : null}

              <Pressable onPress={handleSaveCustom} style={[styles.saveBtn, { backgroundColor: theme.primary }]}>
                <Text style={styles.saveBtnText}>Add custom meal</Text>
              </Pressable>
            </View>
          </ScrollView>
        )}
      </KeyboardAvoidingView>

      {/* Inline Recipe ("How to make it") Sheet */}
      <Modal
        visible={recipeItem !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setRecipeItem(null)}
      >
        <View style={styles.recipeBackdrop}>
          <View style={[styles.recipeSheet, { backgroundColor: theme.card, borderColor: theme.border }]}>
            {recipeItem && (
              <>
                <View style={styles.recipeHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.recipeEyebrow, { color: theme.primaryText }]}>
                      {recipeItem.category.toUpperCase()}
                    </Text>
                    <Text style={[styles.title, { color: theme.text }]}>{recipeItem.name}</Text>
                    <Text style={[styles.foodMeta, { color: theme.muted }]}>
                      {recipeItem.servingLabel} · {recipeItem.calories} kcal · Prep{' '}
                      {recipeItem.prepTimeMin ?? 0}m · Cook {recipeItem.cookTimeMin ?? 0}m
                    </Text>
                  </View>
                  <Pressable onPress={() => setRecipeItem(null)} style={styles.closeBtn}>
                    <X size={20} color={theme.muted} />
                  </Pressable>
                </View>

                <ScrollView contentContainerStyle={{ gap: 12, paddingBottom: 12 }}>
                  {(recipeItem.ingredients?.length ?? 0) > 0 && (
                    <View style={{ gap: 6 }}>
                      <Text style={[styles.recipeSection, { color: theme.text }]}>Ingredients</Text>
                      {recipeItem.ingredients.map((ing, i) => (
                        <Text key={`${i}-${ing}`} style={[styles.recipeBody, { color: theme.text }]}>
                          • {ing}
                        </Text>
                      ))}
                    </View>
                  )}

                  {(recipeItem.instructions?.length ?? 0) > 0 && (
                    <View style={{ gap: 8 }}>
                      <Text style={[styles.recipeSection, { color: theme.text }]}>How to make it</Text>
                      {recipeItem.instructions.map((step, i) => (
                        <View key={`${i}-${step.slice(0, 10)}`} style={styles.stepRow}>
                          <View style={[styles.stepNum, { backgroundColor: theme.primarySoft }]}>
                            <Text style={{ color: theme.primaryText, fontSize: 11, fontWeight: '800' }}>
                              {i + 1}
                            </Text>
                          </View>
                          <Text style={[styles.recipeBody, { flex: 1, color: theme.text }]}>{step}</Text>
                        </View>
                      ))}
                    </View>
                  )}

                  {recipeItem.healthTip ? (
                    <View style={[styles.tipBox, { backgroundColor: theme.primarySoft }]}>
                      <Sparkles size={14} color={theme.primaryText} />
                      <Text style={{ flex: 1, color: theme.primaryText, fontSize: 12, lineHeight: 17 }}>
                        {recipeItem.healthTip}
                      </Text>
                    </View>
                  ) : null}

                  <Pressable
                    onPress={() => {
                      const qty = getQty(recipeItem.id);
                      onAddFood({ slot, item: recipeItem, quantity: qty });
                      setRecipeItem(null);
                      onClose();
                    }}
                    style={[styles.saveBtn, { backgroundColor: theme.primary }]}
                  >
                    <Text style={styles.saveBtnText}>
                      Add to {MEAL_SLOTS.find((m) => m.key === slot)?.shortLabel}
                    </Text>
                  </Pressable>
                </ScrollView>
              </>
            )}
          </View>
        </View>
      </Modal>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  title: { fontSize: 18, fontWeight: '700' },
  closeBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  controls: { padding: 14, gap: 10, borderBottomWidth: 1 },
  chipRow: { gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10, borderWidth: 1 },
  chipText: { fontSize: 12, fontWeight: '600' },
  segment: { flexDirection: 'row', borderRadius: 10, padding: 3 },
  segmentBtn: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 8 },
  segmentText: { fontSize: 13, fontWeight: '600' },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
  },
  searchInput: { flex: 1, fontSize: 14 },
  filterChip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, borderWidth: 1 },
  filterText: { fontSize: 12, fontWeight: '500' },
  listContent: { padding: 14, gap: 10 },
  foodCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  foodInfo: { flex: 1, gap: 2 },
  foodName: { fontSize: 14, fontWeight: '600' },
  foodMeta: { fontSize: 12 },
  foodMacros: { fontSize: 11, fontWeight: '600', marginTop: 2 },
  foodActions: { alignItems: 'flex-end', gap: 6 },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 8,
    height: 30,
  },
  stepBtn: { width: 26, height: 28, alignItems: 'center', justifyContent: 'center' },
  qtyText: { fontSize: 12, fontWeight: '700', minWidth: 24, textAlign: 'center' },
  addBtn: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 8 },
  addBtnText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  customBody: { padding: 14 },
  customCard: { padding: 16, borderRadius: 18, borderWidth: 1, gap: 10 },
  label: { fontSize: 12, fontWeight: '600', marginTop: 4 },
  input: {
    height: 44,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  gridRow: { flexDirection: 'row', gap: 8 },
  gridCol: { flex: 1, gap: 4 },
  errorText: { fontSize: 12, padding: 10, borderRadius: 10, overflow: 'hidden' },
  saveBtn: { height: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  saveBtnText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  recipeLink: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  recipeBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.48)', justifyContent: 'flex-end' },
  recipeSheet: { maxHeight: '86%', borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: 1, padding: 18, gap: 12 },
  recipeHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  recipeEyebrow: { fontSize: 11, fontWeight: '700', letterSpacing: 0.6 },
  recipeSection: { fontSize: 14, fontWeight: '700' },
  recipeBody: { fontSize: 13, lineHeight: 19 },
  stepRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  stepNum: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  tipBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, borderRadius: 12, padding: 11 },
});
