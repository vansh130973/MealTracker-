import {
  Camera,
  ChevronRight,
  Droplets,
  Flame,
  Footprints,
  Moon,
  Plus,
  Scale,
  Trash2,
} from 'lucide-react';
import {
  MEAL_SLOTS,
  type DailySummary,
  type HealthProfile,
  type MealSlot,
  type NavTab,
  type UiSettings,
} from '../nutrition/types.ts';
import { SafeImage } from './SafeImage.tsx';

interface HomeViewProps {
  profile: HealthProfile;
  summary: DailySummary;
  streakDays: number;
  hasWeightLog: boolean;
  uiSettings?: UiSettings;
  onOpenFoodModal: (slot: MealSlot) => void;
  onDeleteMeal: (mealId: string) => void;
  onQuickWater: (amountMl: number) => void;
  onQuickSteps: (steps: number) => void;
  onNavigate: (tab: NavTab) => void;
}

const SLOT_IMAGES: Partial<Record<MealSlot, { src: string; alt: string }>> = {
  breakfast: {
    src: '/src/assets/images/protein_breakfast_bowl_1797960591246.jpg',
    alt: 'High-protein oats and berry yogurt breakfast bowl',
  },
  lunch: {
    src: '/src/assets/images/indian_thali_meal_1797960590240.jpg',
    alt: 'Balanced Indian lunch thali with dal, roti, paneer, and salad',
  },
  evening_snack: {
    src: '/src/assets/images/evening_snack_makhana_1797960592291.jpg',
    alt: 'Light roasted makhana and masala chai evening snack',
  },
  dinner: {
    src: '/src/assets/images/paneer_dinner_plate_1797960592559.jpg',
    alt: 'Palak paneer, multigrain roti, and sprouts salad dinner plate',
  },
};

export function HomeView({
  profile,
  summary,
  streakDays,
  hasWeightLog,
  uiSettings,
  onOpenFoodModal,
  onDeleteMeal,
  onQuickWater,
  onQuickSteps,
  onNavigate,
}: HomeViewProps) {
  const showQuickWater = uiSettings?.showQuickWater ?? true;
  const showQuickSteps = uiSettings?.showQuickSteps ?? true;
  const showCoachCard = uiSettings?.showCoachCard ?? true;
  const greetingPrefix = uiSettings?.heroTagline || 'Good day';
  const { targets } = profile;
  const eatenPct = Math.min(1, summary.eatenCalories / Math.max(1, targets.calories));
  const ringRadius = 66;
  const circumference = 2 * Math.PI * ringRadius;
  const dashOffset = circumference * (1 - eatenPct);

  const isOverBudget = summary.remainingCalories < 0;
  const waterGlasses = Math.round((summary.waterMl / 250) * 10) / 10;
  const targetGlasses = Math.max(1, Math.round(targets.waterMl / 250));
  const todayLabel = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
  });

  const macros = [
    {
      label: 'Protein',
      value: summary.proteinG,
      target: targets.proteinG,
      unit: 'g',
      color: 'bg-[#009B77]',
    },
    {
      label: 'Carbs',
      value: summary.carbsG,
      target: targets.carbsG,
      unit: 'g',
      color: 'bg-[#4F46E5]',
    },
    {
      label: 'Fat',
      value: summary.fatG,
      target: targets.fatG,
      unit: 'g',
      color: 'bg-[#D97706]',
    },
    {
      label: 'Fiber',
      value: summary.fiberG,
      target: targets.fiberG,
      unit: 'g',
      color: 'bg-[#0D9488]',
    },
  ];

  const firstName = profile.name.split(' ')[0] || 'there';

  return (
    <div className="space-y-6">
      {/* Greeting row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-[#52655E] dark:text-[#96ACA3]">
            {todayLabel} · {streakDays}-day logging streak
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#111A17] dark:text-[#EEF4F1] sm:text-3xl">
            {greetingPrefix}, {firstName}
          </h1>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('snap')}
          className="inline-flex h-11 items-center justify-center gap-2 self-start rounded-xl border border-[#DCE5E0] bg-white px-4 text-sm font-semibold text-[#111A17] transition-colors hover:border-[#009B77] hover:text-[#007B5F] dark:border-[#24342E] dark:bg-[#131C19] dark:text-[#EEF4F1] dark:hover:border-[#23D1A7] dark:hover:text-[#23D1A7] sm:self-auto"
        >
          <Camera className="h-4 w-4" />
          Snap a meal
        </button>
      </div>

      {/* Hero: Calorie Budget Ring + Macros */}
      <section className="rounded-3xl border border-[#E3EBE7] bg-white p-5 shadow-xs dark:border-[#1F2E28] dark:bg-[#131C19] sm:p-7">
        <div className="grid items-center gap-7 lg:grid-cols-[260px_1fr]">
          <div className="flex flex-col items-center">
            <div className="relative flex h-44 w-44 items-center justify-center">
              <svg className="h-full w-full -rotate-90" viewBox="0 0 160 160" aria-hidden="true">
                <circle
                  cx="80"
                  cy="80"
                  r={ringRadius}
                  fill="none"
                  strokeWidth="12"
                  className="stroke-[#EAF1EE] dark:stroke-[#1D2D27]"
                />
                <circle
                  cx="80"
                  cy="80"
                  r={ringRadius}
                  fill="none"
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  className={`transition-all duration-300 ${
                    isOverBudget ? 'stroke-[#D97706]' : 'stroke-[#009B77]'
                  }`}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="font-mono text-3xl font-bold tabular-nums tracking-tight text-[#111A17] dark:text-[#EEF4F1]">
                  {Math.abs(summary.remainingCalories).toLocaleString('en-IN')}
                </span>
                <span className="mt-0.5 text-xs font-medium text-[#556660] dark:text-[#96ACA3]">
                  {isOverBudget ? 'kcal over goal' : 'kcal left'}
                </span>
              </div>
            </div>

            <div className="mt-4 grid w-full grid-cols-3 divide-x divide-[#E8EFEC] text-center dark:divide-[#1F2E28]">
              <div>
                <div className="font-mono text-sm font-semibold tabular-nums text-[#111A17] dark:text-[#EEF4F1]">
                  {summary.eatenCalories.toLocaleString('en-IN')}
                </div>
                <div className="text-[11px] text-[#5B6E67] dark:text-[#93A9A0]">Eaten</div>
              </div>
              <div>
                <div className="font-mono text-sm font-semibold tabular-nums text-[#111A17] dark:text-[#EEF4F1]">
                  {targets.calories.toLocaleString('en-IN')}
                </div>
                <div className="text-[11px] text-[#5B6E67] dark:text-[#93A9A0]">Budget</div>
              </div>
              <div>
                <div className="font-mono text-sm font-semibold tabular-nums text-[#007B5F] dark:text-[#23D1A7]">
                  {summary.burnedCalories.toLocaleString('en-IN')}
                </div>
                <div className="text-[11px] text-[#5B6E67] dark:text-[#93A9A0]">Burned</div>
              </div>
            </div>
          </div>

          <div className="min-w-0 space-y-5">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-2">
              <h2 className="font-display text-lg font-semibold text-[#111A17] dark:text-[#EEF4F1]">
                Daily macros
              </h2>
              <span className="text-xs text-[#556660] dark:text-[#96ACA3]">
                Goal: {profile.goal === 'lose' ? 'Steady fat loss' : profile.goal === 'gain' ? 'Lean muscle gain' : 'Maintain weight'} ·{' '}
                {profile.dietPreference === 'non_veg' ? 'Non-veg' : profile.dietPreference === 'eggetarian' ? 'Eggetarian' : profile.dietPreference === 'vegan' ? 'Vegan' : 'Vegetarian'}
              </span>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {macros.map((m) => {
                const pct = Math.min(100, Math.round((m.value / Math.max(1, m.target)) * 100));
                return (
                  <div key={m.label} className="space-y-2">
                    <div className="flex items-baseline justify-between">
                      <span className="text-sm font-medium text-[#21302A] dark:text-[#DFEAE5]">
                        {m.label}
                      </span>
                      <span className="font-mono text-xs tabular-nums text-[#556660] dark:text-[#96ACA3]">
                        <strong className="font-semibold text-[#111A17] dark:text-[#EEF4F1]">
                          {m.value}
                        </strong>{' '}
                        / {m.target}
                        {m.unit}
                      </span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-[#ECF2EF] dark:bg-[#1C2A24]">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${m.color}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Coach Prompt Strip */}
            {showCoachCard && (
              <button
                type="button"
                onClick={() => onNavigate('coach')}
                className="flex w-full items-center gap-3.5 rounded-2xl bg-[#F2F8F6] px-4 py-3 text-left transition-colors hover:bg-[#E7F4EF] dark:bg-[#172621] dark:hover:bg-[#1D3029]"
              >
                <SafeImage
                  src="/src/assets/images/nutrition_coach_avatar_1797960595335.jpg"
                  alt="Nutrition coach"
                  className="h-11 w-11 shrink-0 rounded-full object-cover"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-[#111A17] dark:text-[#EEF4F1]">
                    Ask your nutrition coach
                  </div>
                  <div className="truncate text-xs text-[#4E615A] dark:text-[#9BB0A8]">
                    Need a {Math.max(250, Math.min(600, Math.max(0, summary.remainingCalories)))} kcal dinner idea rich in protein?
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-[#008767] dark:text-[#23D1A7]" />
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Quick Daily Trackers Row */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {showQuickWater && (
          <div className="flex flex-col justify-between rounded-2xl border border-[#E3EBE7] bg-white p-4 dark:border-[#1F2E28] dark:bg-[#131C19]">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-xs font-medium text-[#52655E] dark:text-[#96ACA3]">
                <Droplets className="h-4 w-4 text-[#0284C7]" />
                Water
              </span>
              <button
                type="button"
                onClick={() => onQuickWater(250)}
                className="rounded-lg bg-[#E9F5FC] px-2.5 py-1 text-xs font-semibold text-[#0369A1] transition-colors hover:bg-[#D5ECFA] dark:bg-[#132836] dark:text-[#5AC1F2]"
              >
                +250 ml
              </button>
            </div>
            <div className="mt-3">
              <div className="font-mono text-2xl font-bold tabular-nums text-[#111A17] dark:text-[#EEF4F1]">
                {waterGlasses}{' '}
                <span className="font-sans text-xs font-normal text-[#5B6E67] dark:text-[#93A9A0]">
                  / {targetGlasses} glasses
                </span>
              </div>
              <div className="mt-1 text-xs text-[#5B6E67] dark:text-[#93A9A0]">
                {summary.waterMl.toLocaleString('en-IN')} ml logged today
              </div>
            </div>
          </div>
        )}

        {showQuickSteps && (
          <div className="flex flex-col justify-between rounded-2xl border border-[#E3EBE7] bg-white p-4 dark:border-[#1F2E28] dark:bg-[#131C19]">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-xs font-medium text-[#52655E] dark:text-[#96ACA3]">
                <Footprints className="h-4 w-4 text-[#009B77]" />
                Steps
              </span>
              <button
                type="button"
                onClick={() => onQuickSteps(1000)}
                className="rounded-lg bg-[#E7F6F1] px-2.5 py-1 text-xs font-semibold text-[#007B5F] transition-colors hover:bg-[#D4EFE6] dark:bg-[#163029] dark:text-[#34D8AE]"
              >
                +1,000
              </button>
            </div>
            <div className="mt-3">
              <div className="font-mono text-2xl font-bold tabular-nums text-[#111A17] dark:text-[#EEF4F1]">
                {summary.steps.toLocaleString('en-IN')}
              </div>
              <div className="mt-1 text-xs text-[#5B6E67] dark:text-[#93A9A0]">
                Goal {targets.stepsTarget.toLocaleString('en-IN')} steps
              </div>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={() => onNavigate('trackers')}
          className="flex flex-col justify-between rounded-2xl border border-[#E3EBE7] bg-white p-4 text-left transition-colors hover:border-[#C7D7D0] dark:border-[#1F2E28] dark:bg-[#131C19] dark:hover:border-[#2E423A]"
        >
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-xs font-medium text-[#52655E] dark:text-[#96ACA3]">
              <Moon className="h-4 w-4 text-[#7C3AED]" />
              Sleep
            </span>
            <ChevronRight className="h-4 w-4 text-[#7D8F88]" />
          </div>
          <div className="mt-3">
            <div className="font-mono text-2xl font-bold tabular-nums text-[#111A17] dark:text-[#EEF4F1]">
              {summary.sleepHours > 0 ? `${summary.sleepHours}h` : '—'}
            </div>
            <div className="mt-1 text-xs text-[#5B6E67] dark:text-[#93A9A0]">
              {summary.sleepQuality
                ? `${summary.sleepQuality.charAt(0).toUpperCase() + summary.sleepQuality.slice(1)} rest logged`
                : 'Tap to log sleep'}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('trackers')}
          className="flex flex-col justify-between rounded-2xl border border-[#E3EBE7] bg-white p-4 text-left transition-colors hover:border-[#C7D7D0] dark:border-[#1F2E28] dark:bg-[#131C19] dark:hover:border-[#2E423A]"
        >
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-xs font-medium text-[#52655E] dark:text-[#96ACA3]">
              <Scale className="h-4 w-4 text-[#D97706]" />
              Weight
            </span>
            <ChevronRight className="h-4 w-4 text-[#7D8F88]" />
          </div>
          <div className="mt-3">
            <div className="font-mono text-2xl font-bold tabular-nums text-[#111A17] dark:text-[#EEF4F1]">
              {hasWeightLog ? (
                <>
                  {profile.weightKg.toFixed(1)}{' '}
                  <span className="font-sans text-xs font-normal text-[#5B6E67] dark:text-[#93A9A0]">
                    kg
                  </span>
                </>
              ) : (
                '—'
              )}
            </div>
            <div className="mt-1 text-xs text-[#5B6E67] dark:text-[#93A9A0]">
              {hasWeightLog ? `Target ${profile.targetWeightKg.toFixed(1)} kg` : 'Tap to log weight'}
            </div>
          </div>
        </button>
      </section>

      {/* Today's Meal Diary */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-lg font-semibold text-[#111A17] dark:text-[#EEF4F1]">
            Today's meals
          </h2>
          <span className="text-xs text-[#5B6E67] dark:text-[#93A9A0]">
            Estimates only · tap + to add food
          </span>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          {MEAL_SLOTS.map((slotMeta) => {
            const slotData = summary.bySlot[slotMeta.key];
            const thumb = SLOT_IMAGES[slotMeta.key];
            return (
              <div
                key={slotMeta.key}
                className="flex flex-col rounded-2xl border border-[#E3EBE7] bg-white p-4 dark:border-[#1F2E28] dark:bg-[#131C19]"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    {thumb ? (
                      <SafeImage
                        src={thumb.src}
                        alt={thumb.alt}
                        className="h-12 w-12 shrink-0 rounded-xl object-cover"
                        fallbackLabel={slotMeta.shortLabel}
                      />
                    ) : (
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#ECF5F2] text-[#007B5F] dark:bg-[#162C25] dark:text-[#34D8AE]">
                        <Flame className="h-5 w-5" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <h3 className="truncate font-display text-base font-semibold text-[#111A17] dark:text-[#EEF4F1]">
                        {slotMeta.label}
                      </h3>
                      <p className="font-mono text-xs tabular-nums text-[#556660] dark:text-[#96ACA3]">
                        {slotData.calories} kcal · {slotMeta.suggestedRange}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenFoodModal(slotMeta.key)}
                    aria-label={`Add food to ${slotMeta.label}`}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E8F6F1] text-[#007B5F] transition-colors hover:bg-[#009B77] hover:text-white dark:bg-[#163029] dark:text-[#34D8AE] dark:hover:bg-[#009B77] dark:hover:text-white"
                  >
                    <Plus className="h-5 w-5" />
                  </button>
                </div>

                {slotData.items.length > 0 ? (
                  <ul className="mt-3 divide-y divide-[#EFF4F1] border-t border-[#EFF4F1] pt-1 dark:divide-[#1C2A24] dark:border-[#1C2A24]">
                    {slotData.items.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between gap-3 py-2.5"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium text-[#1D2B26] dark:text-[#E4EFEA]">
                            {item.name}
                          </div>
                          <div className="text-xs text-[#5B6E67] dark:text-[#93A9A0]">
                            {item.quantity !== 1 ? `${item.quantity} × ` : ''}
                            {item.servingLabel} · P {item.proteinG}g · C {item.carbsG}g
                            {item.healthScore ? ` · Score ${item.healthScore}/10` : ''}
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="font-mono text-xs font-semibold tabular-nums text-[#111A17] dark:text-[#EEF4F1]">
                            {item.calories}
                          </span>
                          <button
                            type="button"
                            onClick={() => onDeleteMeal(item.id)}
                            aria-label={`Remove ${item.name}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#7C8F88] transition-colors hover:bg-[#FEECEC] hover:text-[#B91C1C] dark:hover:bg-[#2F1717] dark:hover:text-[#FCA5A5]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="mt-3 border-t border-[#EFF4F1] pt-3 text-xs text-[#697C75] dark:border-[#1C2A24] dark:text-[#869C94]">
                    Nothing logged yet. Tap + to search Indian &amp; global dishes.
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
