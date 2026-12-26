import { useEffect, useMemo, useState } from 'react';
import { Minus, Plus, Search, X } from 'lucide-react';
import { FOOD_CATALOG } from '../nutrition/foods.ts';
import { filterFoods, scaleFoodMacros } from '../nutrition/rules.ts';
import { MEAL_SLOTS, type FoodCatalogItem, type MealSlot } from '../nutrition/types.ts';

interface FoodSearchModalProps {
  isOpen: boolean;
  initialSlot: MealSlot;
  catalogFoods?: FoodCatalogItem[];
  onClose: () => void;
  onAddFood: (payload: {
    slot: MealSlot;
    item: FoodCatalogItem;
    quantity: number;
  }) => void;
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

const DIET_TABS: Array<{ id: 'all' | 'veg' | 'vegan' | 'non_veg'; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'veg', label: 'Veg' },
  { id: 'vegan', label: 'Vegan' },
  { id: 'non_veg', label: 'Non-Veg / Egg' },
];

export function FoodSearchModal({
  isOpen,
  initialSlot,
  catalogFoods,
  onClose,
  onAddFood,
  onAddCustom,
}: FoodSearchModalProps) {
  const catalog = catalogFoods && catalogFoods.length > 0 ? catalogFoods : FOOD_CATALOG;
  const [slot, setSlot] = useState<MealSlot>(initialSlot);
  const [mode, setMode] = useState<'search' | 'custom'>('search');
  const [query, setQuery] = useState('');
  const [dietFilter, setDietFilter] = useState<'all' | 'veg' | 'vegan' | 'non_veg'>('all');
  const [selectedId, setSelectedId] = useState<string>(catalog[0]?.id ?? '');
  const [quantity, setQuantity] = useState<number>(1);

  const [customName, setCustomName] = useState('');
  const [customServing, setCustomServing] = useState('1 bowl');
  const [customCals, setCustomCals] = useState('250');
  const [customProtein, setCustomProtein] = useState('12');
  const [customCarbs, setCustomCarbs] = useState('28');
  const [customFat, setCustomFat] = useState('8');
  const [customFiber, setCustomFiber] = useState('4');
  const [customError, setCustomError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setSlot(initialSlot);
      setCustomError('');
    }
  }, [isOpen, initialSlot]);

  const filtered = useMemo(
    () => filterFoods(catalog, query, dietFilter),
    [catalog, query, dietFilter]
  );

  const selectedFood = useMemo(
    () => catalog.find((f) => f.id === selectedId) ?? filtered[0] ?? null,
    [catalog, selectedId, filtered]
  );

  const scaled = useMemo(
    () => (selectedFood ? scaleFoodMacros(selectedFood, quantity) : null),
    [selectedFood, quantity]
  );

  if (!isOpen) return null;

  const slotLabel = MEAL_SLOTS.find((s) => s.key === slot)?.label ?? 'Meal';

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const calories = Number(customCals);
    if (!customName.trim()) {
      setCustomError('Enter a food name.');
      return;
    }
    if (!Number.isFinite(calories) || calories < 0 || calories > 5000) {
      setCustomError('Enter valid calories between 0 and 5,000.');
      return;
    }
    onAddCustom({
      slot,
      name: customName.trim(),
      servingLabel: customServing.trim() || '1 serving',
      calories: Math.round(calories),
      proteinG: Math.max(0, Number(customProtein) || 0),
      carbsG: Math.max(0, Number(customCarbs) || 0),
      fatG: Math.max(0, Number(customFat) || 0),
      fiberG: Math.max(0, Number(customFiber) || 0),
    });
    setCustomName('');
    setCustomError('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 backdrop-blur-xs md:items-center md:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="food-modal-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-xl dark:bg-[#131C19] md:rounded-2xl">
        <div className="flex items-center justify-between border-b border-[#E3EBE7] px-5 py-4 dark:border-[#1F2E28]">
          <div>
            <h2
              id="food-modal-title"
              className="font-display text-lg font-semibold text-[#111A17] dark:text-[#EEF4F1]"
            >
              Add food to {slotLabel}
            </h2>
            <p className="text-xs text-[#556660] dark:text-[#98ADA5]">
              Estimated nutrition values per standard Indian &amp; global serving
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close food logger"
            className="flex h-10 w-10 items-center justify-center rounded-full text-[#556660] transition-colors hover:bg-[#F0F5F3] hover:text-[#111A17] dark:text-[#98ADA5] dark:hover:bg-[#1B2823] dark:hover:text-[#EEF4F1]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E3EBE7] px-5 py-3 dark:border-[#1F2E28]">
          <div className="flex items-center gap-1 overflow-x-auto">
            {MEAL_SLOTS.map((m) => (
              <button
                key={m.key}
                type="button"
                onClick={() => setSlot(m.key)}
                className={`whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  slot === m.key
                    ? 'bg-[#009B77] text-white'
                    : 'text-[#4C5E57] hover:bg-[#F0F5F3] dark:text-[#9CB0A8] dark:hover:bg-[#1B2823]'
                }`}
              >
                {m.shortLabel}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-[#F1F5F3] p-1 dark:bg-[#0F1714]">
            <button
              type="button"
              onClick={() => setMode('search')}
              className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                mode === 'search'
                  ? 'bg-white text-[#111A17] shadow-xs dark:bg-[#1E2C27] dark:text-[#EEF4F1]'
                  : 'text-[#556660] dark:text-[#98ADA5]'
              }`}
            >
              Database
            </button>
            <button
              type="button"
              onClick={() => setMode('custom')}
              className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                mode === 'custom'
                  ? 'bg-white text-[#111A17] shadow-xs dark:bg-[#1E2C27] dark:text-[#EEF4F1]'
                  : 'text-[#556660] dark:text-[#98ADA5]'
              }`}
            >
              Custom
            </button>
          </div>
        </div>

        {mode === 'search' ? (
          <div className="flex min-h-0 flex-1 flex-col">
            <div className="space-y-3 px-5 pt-4 pb-3">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#647770]" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search roti, dal, paneer, idli, poha, eggs, chicken..."
                  aria-label="Search foods"
                  className="h-11 w-full rounded-xl border border-[#DCE5E0] bg-[#F8FBFA] pr-4 pl-10 text-sm text-[#111A17] outline-none transition-colors focus:border-[#009B77] dark:border-[#24342E] dark:bg-[#0F1714] dark:text-[#EEF4F1]"
                />
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto">
                {DIET_TABS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setDietFilter(tab.id)}
                    className={`whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                      dietFilter === tab.id
                        ? 'bg-[#E6F6F1] text-[#007B5F] dark:bg-[#16312A] dark:text-[#34D8AE]'
                        : 'text-[#556660] hover:bg-[#F1F5F3] dark:text-[#98ADA5] dark:hover:bg-[#1B2823]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-3">
              {filtered.length === 0 ? (
                <div className="py-10 text-center text-sm text-[#556660] dark:text-[#98ADA5]">
                  No foods matched "{query}". Try switching filters or add a custom entry.
                </div>
              ) : (
                <div className="divide-y divide-[#EDF2EF] dark:divide-[#1C2A24]">
                  {filtered.map((item) => {
                    const active = selectedFood?.id === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setSelectedId(item.id);
                          setQuantity(1);
                        }}
                        className={`flex min-h-[58px] w-full items-center justify-between gap-4 rounded-xl px-3 py-2.5 text-left transition-colors ${
                          active
                            ? 'bg-[#EBF7F3] dark:bg-[#162C25]'
                            : 'hover:bg-[#F6F9F8] dark:hover:bg-[#18231F]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium text-[#111A17] dark:text-[#EEF4F1]">
                            {item.name}
                          </div>
                          <div className="mt-0.5 text-xs text-[#5B6E67] dark:text-[#93A9A0]">
                            {item.servingLabel} · {item.category} · P {item.proteinG}g · C{' '}
                            {item.carbsG}g · F {item.fatG}g
                          </div>
                        </div>
                        <div className="shrink-0 text-right font-mono text-sm font-semibold tabular-nums text-[#111A17] dark:text-[#EEF4F1]">
                          {item.calories}{' '}
                          <span className="font-sans text-xs font-normal text-[#5B6E67] dark:text-[#93A9A0]">
                            kcal
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {selectedFood && scaled && (
              <div className="border-t border-[#E3EBE7] bg-[#F8FBFA] px-5 py-4 pb-safe dark:border-[#1F2E28] dark:bg-[#0F1714]">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="text-sm font-semibold text-[#111A17] dark:text-[#EEF4F1]">
                      {selectedFood.name}
                    </div>
                    <div className="mt-0.5 font-mono text-xs tabular-nums text-[#4E615A] dark:text-[#97ADA4]">
                      {scaled.calories} kcal · P {scaled.proteinG}g · C {scaled.carbsG}g · F{' '}
                      {scaled.fatG}g · Fib {scaled.fiberG}g
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center rounded-xl border border-[#DCE5E0] bg-white dark:border-[#24342E] dark:bg-[#131C19]">
                      <button
                        type="button"
                        aria-label="Decrease servings"
                        onClick={() => setQuantity((q) => Math.max(0.5, Math.round((q - 0.5) * 10) / 10))}
                        className="flex h-10 w-10 items-center justify-center text-[#3D4E47] hover:text-[#009B77] dark:text-[#B4C6BF]"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <span className="w-10 text-center font-mono text-sm font-semibold tabular-nums text-[#111A17] dark:text-[#EEF4F1]">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        aria-label="Increase servings"
                        onClick={() => setQuantity((q) => Math.min(8, Math.round((q + 0.5) * 10) / 10))}
                        className="flex h-10 w-10 items-center justify-center text-[#3D4E47] hover:text-[#009B77] dark:text-[#B4C6BF]"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onAddFood({ slot, item: selectedFood, quantity });
                        onClose();
                      }}
                      className="h-11 whitespace-nowrap shrink-0 rounded-xl bg-[#009B77] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#008264]"
                    >
                      Add to {MEAL_SLOTS.find((m) => m.key === slot)?.shortLabel}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleCustomSubmit} className="space-y-4 overflow-y-auto px-5 py-5">
            {customError && (
              <div className="rounded-xl bg-[#FEF2F2] px-4 py-2.5 text-sm text-[#B91C1C] dark:bg-[#2F1616] dark:text-[#FCA5A5]">
                {customError}
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#4A5C55] dark:text-[#9CB0A8]">
                  Food name
                </span>
                <input
                  type="text"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="e.g., Homemade Khichdi"
                  className="h-11 w-full rounded-xl border border-[#DCE5E0] bg-[#F8FBFA] px-3.5 text-sm text-[#111A17] outline-none focus:border-[#009B77] dark:border-[#24342E] dark:bg-[#0F1714] dark:text-[#EEF4F1]"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#4A5C55] dark:text-[#9CB0A8]">
                  Serving size
                </span>
                <input
                  type="text"
                  value={customServing}
                  onChange={(e) => setCustomServing(e.target.value)}
                  placeholder="e.g., 1 katori"
                  className="h-11 w-full rounded-xl border border-[#DCE5E0] bg-[#F8FBFA] px-3.5 text-sm text-[#111A17] outline-none focus:border-[#009B77] dark:border-[#24342E] dark:bg-[#0F1714] dark:text-[#EEF4F1]"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {[
                { label: 'Calories', val: customCals, set: setCustomCals },
                { label: 'Protein (g)', val: customProtein, set: setCustomProtein },
                { label: 'Carbs (g)', val: customCarbs, set: setCustomCarbs },
                { label: 'Fat (g)', val: customFat, set: setCustomFat },
                { label: 'Fiber (g)', val: customFiber, set: setCustomFiber },
              ].map((field) => (
                <label key={field.label} className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#4A5C55] dark:text-[#9CB0A8]">
                    {field.label}
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={field.val}
                    onChange={(e) => field.set(e.target.value)}
                    className="h-11 w-full rounded-xl border border-[#DCE5E0] bg-[#F8FBFA] px-3 font-mono text-sm tabular-nums text-[#111A17] outline-none focus:border-[#009B77] dark:border-[#24342E] dark:bg-[#0F1714] dark:text-[#EEF4F1]"
                  />
                </label>
              ))}
            </div>

            <div className="flex justify-end gap-3 pt-2 pb-safe">
              <button
                type="button"
                onClick={onClose}
                className="h-11 rounded-xl border border-[#DCE5E0] px-5 text-sm font-medium text-[#3D4E47] hover:bg-[#F3F7F5] dark:border-[#24342E] dark:text-[#B4C6BF] dark:hover:bg-[#1B2823]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-11 rounded-xl bg-[#009B77] px-5 text-sm font-semibold text-white hover:bg-[#008264]"
              >
                Save to {slotLabel}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
