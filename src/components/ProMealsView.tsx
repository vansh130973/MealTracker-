import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChefHat,
  Clock,
  Flame,
  Loader2,
  Plus,
  Search,
  Sparkles,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import { scaleFoodMacros } from '../nutrition/rules.ts';
import {
  FOOD_CATEGORIES,
  MEAL_SLOTS,
  type DietPreference,
  type FoodDietTag,
  type MealSlot,
  type ProMealItem,
  type SubscriptionStatus,
} from '../nutrition/types.ts';

interface ProMealsViewProps {
  dietPreference: DietPreference;
  subscription: SubscriptionStatus;
  onOpenUpgrade: () => void;
  onLogMeal: (payload: { slot: MealSlot; item: ProMealItem; quantity: number }) => Promise<void> | void;
}

const DIET_META: Record<FoodDietTag, { label: string; dot: string }> = {
  veg: { label: 'Veg', dot: 'bg-[#009B77]' },
  vegan: { label: 'Vegan', dot: 'bg-[#0D9488]' },
  egg: { label: 'Egg', dot: 'bg-[#D97706]' },
  non_veg: { label: 'Non-veg', dot: 'bg-[#E11D48]' },
};

const SERVING_MULTIPLIERS = [0.5, 1, 1.5, 2];

export function ProMealsView({
  dietPreference,
  subscription,
  onOpenUpgrade,
  onLogMeal,
}: ProMealsViewProps) {
  const [meals, setMeals] = useState<ProMealItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [dietFilter, setDietFilter] = useState<'all' | FoodDietTag>(() => {
    if (dietPreference === 'vegan') return 'vegan';
    if (dietPreference === 'veg') return 'veg';
    return 'all';
  });

  const [activeMeal, setActiveMeal] = useState<ProMealItem | null>(null);
  const [checkedIngredients, setCheckedIngredients] = useState<Record<number, boolean>>({});
  const [quantity, setQuantity] = useState(1);
  const [slot, setSlot] = useState<MealSlot>('lunch');
  const [logging, setLogging] = useState(false);

  const loadMeals = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await authFetch('/api/pro/meals');
      if (res.status === 402) {
        onOpenUpgrade();
        return;
      }
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'Could not load Pro meals.');
      }
      const data = (await res.json()) as { meals: ProMealItem[] };
      setMeals(data.meals || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load recipes right now.');
    } finally {
      setLoading(false);
    }
  }, [onOpenUpgrade]);

  useEffect(() => {
    if (!subscription.isActive) return;
    void loadMeals();
  }, [subscription.isActive, loadMeals]);

  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const m of meals) {
      map.set(m.category, (map.get(m.category) ?? 0) + 1);
    }
    return map;
  }, [meals]);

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
        const haystack = `${m.name} ${m.category} ${m.servingLabel} ${m.ingredients.join(' ')}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [meals, selectedCategory, dietFilter, search]);

  const openMealDetail = (meal: ProMealItem) => {
    setActiveMeal(meal);
    setCheckedIngredients({});
    setQuantity(1);
    if (meal.category === 'Breakfast') setSlot('breakfast');
    else if (meal.category === 'Snacks' || meal.category === 'Fruits & Nuts') setSlot('evening_snack');
    else setSlot('lunch');
  };

  const handleConfirmLog = async () => {
    if (!activeMeal) return;
    setLogging(true);
    try {
      await onLogMeal({ slot, item: activeMeal, quantity });
      setActiveMeal(null);
    } finally {
      setLogging(false);
    }
  };

  const scaled = activeMeal ? scaleFoodMacros(activeMeal, quantity) : null;
  const macroEnergy = scaled
    ? {
        protein: Math.round(scaled.proteinG * 4),
        carbs: Math.round(scaled.carbsG * 4),
        fat: Math.round(scaled.fatG * 9),
      }
    : { protein: 0, carbs: 0, fat: 0 };
  const totalMacroEnergy = Math.max(1, macroEnergy.protein + macroEnergy.carbs + macroEnergy.fat);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-[var(--vp-brand,#009B77)] uppercase">
            <Sparkles className="h-3.5 w-3.5" />
            Pro Kitchen &amp; Recipes
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#111A17] dark:text-[#EEF4F1] sm:text-3xl">
            Meals &amp; step-by-step recipes
          </h1>
          <p className="mt-1 text-sm text-[#556660] dark:text-[#96ACA3]">
            Full calories, macros, ingredients, and cooking steps across all 8 food categories.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#647770]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search dish or ingredient..."
            aria-label="Search Pro meals"
            className="h-11 w-full rounded-xl border border-[#DCE5E0] bg-white pr-4 pl-10 text-sm text-[#111A17] outline-none focus:border-[var(--vp-brand,#009B77)] dark:border-[#24342E] dark:bg-[#131C19] dark:text-[#EEF4F1]"
          />
        </div>
      </div>

      {/* Category Filter Bar (all 8 exact categories) */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedCategory('All')}
            className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
              selectedCategory === 'All'
                ? 'bg-[var(--vp-brand,#009B77)] text-white'
                : 'border border-[#DCE5E0] bg-white text-[#4A5C55] hover:bg-[#F3F7F5] dark:border-[#24342E] dark:bg-[#131C19] dark:text-[#9CB0A8]'
            }`}
          >
            All categories ({meals.length})
          </button>
          {FOOD_CATEGORIES.map((category) => {
            const active = selectedCategory === category;
            const count = categoryCounts.get(category) ?? 0;
            return (
              <button
                key={category}
                type="button"
                onClick={() => setSelectedCategory(category)}
                className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[var(--vp-brand,#009B77)] text-white'
                    : 'border border-[#DCE5E0] bg-white text-[#4A5C55] hover:bg-[#F3F7F5] dark:border-[#24342E] dark:bg-[#131C19] dark:text-[#9CB0A8]'
                }`}
              >
                {category} {count > 0 ? `(${count})` : ''}
              </button>
            );
          })}
        </div>

        {/* Diet filter row */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-medium text-[#5B6E67] dark:text-[#93A9A0]">
            Diet:
          </span>
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'veg', label: 'Vegetarian' },
              { id: 'vegan', label: 'Vegan' },
              { id: 'egg', label: 'Eggetarian' },
              { id: 'non_veg', label: 'Non-veg' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setDietFilter(item.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                dietFilter === item.id
                  ? 'bg-[#111A17] text-white dark:bg-[#EEF4F1] dark:text-[#111A17]'
                  : 'bg-[#EEF3F1] text-[#4A5C55] hover:bg-[#E2EBE7] dark:bg-[#17231E] dark:text-[#9CB0A8]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Loading / Error */}
      {error && (
        <div
          role="alert"
          className="rounded-2xl bg-[#FEF2F2] px-4 py-3 text-sm text-[#B91C1C] dark:bg-[#2F1616] dark:text-[#FCA5A5]"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-20 text-sm text-[#556660] dark:text-[#96ACA3]">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-[var(--vp-brand,#009B77)]" />
          Loading Pro meals &amp; recipes...
        </div>
      ) : filteredMeals.length === 0 ? (
        <div className="rounded-3xl border border-[#E3EBE7] bg-white px-6 py-16 text-center dark:border-[#1F2E28] dark:bg-[#131C19]">
          <UtensilsCrossed className="mx-auto h-8 w-8 text-[#7C8F88]" />
          <h2 className="mt-3 font-display text-lg font-semibold text-[#111A17] dark:text-[#EEF4F1]">
            No meals match those filters
          </h2>
          <p className="mt-1 text-xs text-[#5B6E67] dark:text-[#93A9A0]">
            Try choosing another category or clearing your search term.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredMeals.map((meal) => {
            const totalMin = meal.prepTimeMin + meal.cookTimeMin;
            const diet = DIET_META[meal.diet];
            return (
              <button
                key={meal.id}
                type="button"
                onClick={() => openMealDetail(meal)}
                className="group flex flex-col justify-between rounded-3xl border border-[#E3EBE7] bg-white p-5 text-left transition-all hover:border-[var(--vp-brand,#009B77)] hover:shadow-sm dark:border-[#1F2E28] dark:bg-[#131C19]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold tracking-wide text-[#5B6E67] uppercase dark:text-[#93A9A0]">
                      {meal.category}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#4A5C55] dark:text-[#9CB0A8]">
                      <span className={`h-2 w-2 rounded-full ${diet.dot}`} />
                      {diet.label}
                    </span>
                  </div>

                  <h2 className="mt-2 font-display text-lg font-semibold text-[#111A17] group-hover:text-[var(--vp-brand,#009B77)] dark:text-[#EEF4F1]">
                    {meal.name}
                  </h2>
                  <p className="mt-0.5 text-xs text-[#5B6E67] dark:text-[#93A9A0]">
                    {meal.servingLabel}
                    {meal.isCustom ? ' · Added by Admin' : ''}
                  </p>
                </div>

                <div className="mt-4 space-y-3 border-t border-[#EEF3F1] pt-3.5 dark:border-[#1C2A24]">
                  <div className="flex items-baseline justify-between">
                    <span className="inline-flex items-center gap-1 font-mono text-xl font-bold tabular-nums text-[#111A17] dark:text-[#EEF4F1]">
                      <Flame className="h-4 w-4 text-[#D97706]" />
                      {meal.calories}
                      <span className="font-sans text-xs font-normal text-[#5B6E67] dark:text-[#93A9A0]">
                        kcal
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-[#5B6E67] dark:text-[#93A9A0]">
                      <Clock className="h-3.5 w-3.5" />
                      {totalMin} min · {meal.difficulty}
                    </span>
                  </div>

                  <div className="grid grid-cols-4 gap-1.5 text-center font-mono text-[11px] tabular-nums">
                    <div className="rounded-lg bg-[#EDF8F4] px-1.5 py-1.5 text-[#006951] dark:bg-[#142D26] dark:text-[#6EE7B7]">
                      <div className="font-semibold">{meal.proteinG}g</div>
                      <div className="font-sans text-[10px] opacity-80">Prot</div>
                    </div>
                    <div className="rounded-lg bg-[#EEF2FF] px-1.5 py-1.5 text-[#3730A3] dark:bg-[#1D203A] dark:text-[#A5B4FC]">
                      <div className="font-semibold">{meal.carbsG}g</div>
                      <div className="font-sans text-[10px] opacity-80">Carbs</div>
                    </div>
                    <div className="rounded-lg bg-[#FFFBEB] px-1.5 py-1.5 text-[#B45309] dark:bg-[#2F2414] dark:text-[#FCD34D]">
                      <div className="font-semibold">{meal.fatG}g</div>
                      <div className="font-sans text-[10px] opacity-80">Fat</div>
                    </div>
                    <div className="rounded-lg bg-[#F0FDFA] px-1.5 py-1.5 text-[#0F766E] dark:bg-[#132927] dark:text-[#5EEAD4]">
                      <div className="font-semibold">{meal.fiberG}g</div>
                      <div className="font-sans text-[10px] opacity-80">Fiber</div>
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Full Recipe & Nutrition Detail Modal */}
      {activeMeal && scaled && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeMeal.name}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 backdrop-blur-xs sm:p-6"
        >
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[#DCE5E0] bg-white shadow-2xl dark:border-[#24342E] dark:bg-[#131C19]">
            {/* Modal header */}
            <div className="flex items-start justify-between gap-4 border-b border-[#E8EFEC] p-5 dark:border-[#1F2E28] sm:p-6">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#5B6E67] dark:text-[#93A9A0]">
                  <span className="font-semibold text-[var(--vp-brand,#009B77)] uppercase">
                    {activeMeal.category}
                  </span>
                  <span>·</span>
                  <span>{DIET_META[activeMeal.diet].label}</span>
                  <span>·</span>
                  <span>{activeMeal.difficulty}</span>
                  <span>·</span>
                  <span>
                    Prep {activeMeal.prepTimeMin}m · Cook {activeMeal.cookTimeMin}m
                  </span>
                </div>
                <h2 className="mt-1 font-display text-xl font-bold text-[#111A17] dark:text-[#EEF4F1] sm:text-2xl">
                  {activeMeal.name}
                </h2>
                <p className="mt-0.5 text-xs text-[#5B6E67] dark:text-[#93A9A0]">
                  Base serving: {activeMeal.servingLabel}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close recipe details"
                onClick={() => setActiveMeal(null)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#5B6E67] hover:bg-[#F3F7F5] dark:hover:bg-[#1B2823]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 space-y-6 overflow-y-auto p-5 sm:p-6">
              {/* Live Nutrition & Serving Scale */}
              <div className="rounded-2xl bg-[#F6F9F8] p-4 dark:bg-[#0F1714]">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-medium text-[#5B6E67] dark:text-[#93A9A0]">
                      Energy ({quantity}× serving)
                    </div>
                    <div className="font-mono text-3xl font-bold tabular-nums text-[#111A17] dark:text-[#EEF4F1]">
                      {scaled.calories}{' '}
                      <span className="font-sans text-sm font-medium text-[#5B6E67] dark:text-[#93A9A0]">
                        kcal
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {SERVING_MULTIPLIERS.map((mult) => (
                      <button
                        key={mult}
                        type="button"
                        onClick={() => setQuantity(mult)}
                        className={`h-9 rounded-lg px-3 font-mono text-xs font-semibold transition-colors ${
                          quantity === mult
                            ? 'bg-[var(--vp-brand,#009B77)] text-white'
                            : 'border border-[#DCE5E0] bg-white text-[#4A5C55] dark:border-[#24342E] dark:bg-[#131C19] dark:text-[#9CB0A8]'
                        }`}
                      >
                        {mult}×
                      </button>
                    ))}
                  </div>
                </div>

                {/* Macro energy ratio bar */}
                <div className="mt-4 flex h-2.5 overflow-hidden rounded-full bg-[#E3EBE7] dark:bg-[#1D2B25]">
                  <div
                    className="bg-[#009B77]"
                    style={{ width: `${(macroEnergy.protein / totalMacroEnergy) * 100}%` }}
                  />
                  <div
                    className="bg-[#4F46E5]"
                    style={{ width: `${(macroEnergy.carbs / totalMacroEnergy) * 100}%` }}
                  />
                  <div
                    className="bg-[#D97706]"
                    style={{ width: `${(macroEnergy.fat / totalMacroEnergy) * 100}%` }}
                  />
                </div>

                <div className="mt-3 grid grid-cols-4 gap-2 text-center font-mono text-xs tabular-nums">
                  <div>
                    <div className="font-bold text-[#007B5F] dark:text-[#34D8AE]">
                      {scaled.proteinG}g
                    </div>
                    <div className="font-sans text-[11px] text-[#5B6E67] dark:text-[#93A9A0]">
                      Protein
                    </div>
                  </div>
                  <div>
                    <div className="font-bold text-[#4338CA] dark:text-[#A5B4FC]">
                      {scaled.carbsG}g
                    </div>
                    <div className="font-sans text-[11px] text-[#5B6E67] dark:text-[#93A9A0]">
                      Carbs
                    </div>
                  </div>
                  <div>
                    <div className="font-bold text-[#B45309] dark:text-[#FCD34D]">
                      {scaled.fatG}g
                    </div>
                    <div className="font-sans text-[11px] text-[#5B6E67] dark:text-[#93A9A0]">
                      Fat
                    </div>
                  </div>
                  <div>
                    <div className="font-bold text-[#0F766E] dark:text-[#5EEAD4]">
                      {scaled.fiberG}g
                    </div>
                    <div className="font-sans text-[11px] text-[#5B6E67] dark:text-[#93A9A0]">
                      Fiber
                    </div>
                  </div>
                </div>
              </div>

              {/* Ingredients checklist */}
              <section>
                <h3 className="font-display text-base font-semibold text-[#111A17] dark:text-[#EEF4F1]">
                  Ingredients
                </h3>
                <ul className="mt-2.5 space-y-2">
                  {activeMeal.ingredients.map((ing, idx) => {
                    const checked = Boolean(checkedIngredients[idx]);
                    return (
                      <li key={idx}>
                        <label className="flex cursor-pointer items-start gap-2.5 text-sm text-[#24342E] dark:text-[#DFEAE5]">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setCheckedIngredients((prev) => ({ ...prev, [idx]: !prev[idx] }))
                            }
                            className="mt-0.5 h-4 w-4 rounded accent-[var(--vp-brand,#009B77)]"
                          />
                          <span className={checked ? 'line-through opacity-55' : ''}>{ing}</span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </section>

              {/* Step-by-step instructions */}
              <section>
                <h3 className="flex items-center gap-2 font-display text-base font-semibold text-[#111A17] dark:text-[#EEF4F1]">
                  <ChefHat className="h-4 w-4 text-[var(--vp-brand,#009B77)]" />
                  How to make it
                </h3>
                <ol className="mt-3 space-y-3">
                  {activeMeal.instructions.map((step, idx) => (
                    <li key={idx} className="flex items-start gap-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#E7F6F1] font-mono text-xs font-bold text-[#007B5F] dark:bg-[#163029] dark:text-[#34D8AE]">
                        {idx + 1}
                      </span>
                      <p className="pt-0.5 text-sm leading-relaxed text-[#24342E] dark:text-[#DFEAE5]">
                        {step}
                      </p>
                    </li>
                  ))}
                </ol>
              </section>

              {/* Nutritionist tip */}
              {activeMeal.healthTip && (
                <div className="rounded-2xl bg-[#EDF8F4] p-4 text-xs leading-relaxed text-[#006951] dark:bg-[#142D26] dark:text-[#88E6CA]">
                  <strong className="font-semibold">Coach tip:</strong> {activeMeal.healthTip}
                </div>
              )}
            </div>

            {/* Footer: Log directly into diary */}
            <div className="flex flex-col gap-3 border-t border-[#E8EFEC] bg-[#F8FBFA] p-4 dark:border-[#1F2E28] dark:bg-[#0F1714] sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <div className="flex items-center gap-2">
                <label
                  htmlFor="pro-meal-slot"
                  className="text-xs font-medium text-[#556660] dark:text-[#96ACA3]"
                >
                  Log to:
                </label>
                <select
                  id="pro-meal-slot"
                  value={slot}
                  onChange={(e) => setSlot(e.target.value as MealSlot)}
                  className="h-10 rounded-xl border border-[#DCE5E0] bg-white px-3 text-xs font-medium text-[#111A17] dark:border-[#24342E] dark:bg-[#131C19] dark:text-[#EEF4F1]"
                >
                  {MEAL_SLOTS.map((s) => (
                    <option key={s.key} value={s.key}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                disabled={logging}
                onClick={() => void handleConfirmLog()}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[var(--vp-brand,#009B77)] px-5 text-sm font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-60"
              >
                {logging ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                Log meal (+{scaled.calories} kcal)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
