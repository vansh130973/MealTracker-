import { useEffect, useMemo, useState } from 'react';
import { Cloud, CreditCard, LogOut, Moon, Shield, Sun } from 'lucide-react';
import { calculateBmrAndTargets } from '../nutrition/rules.ts';
import type {
  ActivityLevel,
  DietPreference,
  Gender,
  GoalType,
  HealthProfile,
  SubscriptionStatus,
  ThemeMode,
} from '../nutrition/types.ts';
import { PWAInstallButton } from './PWAInstallButton.tsx';

interface ProfileViewProps {
  profile: HealthProfile;
  signedInEmail: string | null;
  subscription: SubscriptionStatus;
  isAdmin?: boolean;
  onOpenAdmin?: () => void;
  onOpenUpgrade: () => void;
  onSaveProfile: (next: Omit<HealthProfile, 'email' | 'targets' | 'onboarded'>) => void;
  onToggleTheme: (theme: ThemeMode) => void;
  onSignOut: () => void;
}

export function ProfileView({
  profile,
  signedInEmail,
  subscription,
  isAdmin,
  onOpenAdmin,
  onOpenUpgrade,
  onSaveProfile,
  onToggleTheme,
  onSignOut,
}: ProfileViewProps) {
  const [name, setName] = useState(profile.name);
  const [age, setAge] = useState(String(profile.age));
  const [gender, setGender] = useState<Gender>(profile.gender);
  const [heightCm, setHeightCm] = useState(String(profile.heightCm));
  const [weightKg, setWeightKg] = useState(String(profile.weightKg));
  const [targetWeightKg, setTargetWeightKg] = useState(String(profile.targetWeightKg));
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(profile.activityLevel);
  const [goal, setGoal] = useState<GoalType>(profile.goal);
  const [dietPreference, setDietPreference] = useState<DietPreference>(profile.dietPreference);

  useEffect(() => {
    setName(profile.name);
    setAge(String(profile.age));
    setGender(profile.gender);
    setHeightCm(String(profile.heightCm));
    setWeightKg(String(profile.weightKg));
    setTargetWeightKg(String(profile.targetWeightKg));
    setActivityLevel(profile.activityLevel);
    setGoal(profile.goal);
    setDietPreference(profile.dietPreference);
  }, [profile]);

  const preview = useMemo(
    () =>
      calculateBmrAndTargets({
        age: Number(age) || 27,
        gender,
        heightCm: Number(heightCm) || 175,
        weightKg: Number(weightKg) || 74,
        activityLevel,
        goal,
      }),
    [age, gender, heightCm, weightKg, activityLevel, goal]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveProfile({
      name: name.trim() || 'Member',
      age: Math.max(14, Math.min(95, Math.round(Number(age) || 27))),
      gender,
      heightCm: Math.max(120, Math.min(230, Math.round(Number(heightCm) || 175))),
      weightKg: Math.max(35, Math.min(250, Math.round((Number(weightKg) || 74) * 10) / 10)),
      targetWeightKg: Math.max(
        35,
        Math.min(250, Math.round((Number(targetWeightKg) || 69) * 10) / 10)
      ),
      activityLevel,
      goal,
      dietPreference,
      theme: profile.theme,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-[#52655E] dark:text-[#96ACA3]">
            Personalized targets · Cloud sync &amp; theme
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#111A17] dark:text-[#EEF4F1] sm:text-3xl">
            Profile &amp; goals
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <PWAInstallButton compact />
          <button
            type="button"
            onClick={() => onToggleTheme(profile.theme === 'dark' ? 'light' : 'dark')}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#DCE5E0] bg-white px-4 text-sm font-medium text-[#111A17] hover:border-[#009B77] dark:border-[#24342E] dark:bg-[#131C19] dark:text-[#EEF4F1]"
          >
            {profile.theme === 'dark' ? (
              <>
                <Sun className="h-4 w-4 text-[#F5AE46]" />
                Light mode
              </>
            ) : (
              <>
                <Moon className="h-4 w-4 text-[#4F46E5]" />
                Dark mode
              </>
            )}
          </button>
        </div>
      </div>

      {/* Account & Sync Banner */}
      <section className="flex flex-col gap-4 rounded-3xl border border-[#E3EBE7] bg-white p-5 dark:border-[#1F2E28] dark:bg-[#131C19] sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <Cloud className="mt-0.5 h-5 w-5 shrink-0 text-[#009B77]" />
          <div>
            <h2 className="text-sm font-semibold text-[#111A17] dark:text-[#EEF4F1]">
              {signedInEmail ? `Signed in as ${signedInEmail}` : 'Cloud account connected'}
            </h2>
            <p className="mt-0.5 text-xs text-[#5B6E67] dark:text-[#93A9A0]">
              Meals, water, sleep, workouts, and coach chats are stored privately in PostgreSQL.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="inline-flex h-10 shrink-0 items-center justify-center gap-2 self-start rounded-xl border border-[#DCE5E0] px-4 text-xs font-semibold text-[#3B4C45] hover:bg-[#F3F7F5] dark:border-[#24342E] dark:text-[#B4C6BF] dark:hover:bg-[#1B2823] sm:self-auto"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign out
        </button>
      </section>

      {/* Subscription & Billing Card */}
      <section className="flex flex-col gap-4 rounded-3xl border border-[#E3EBE7] bg-white p-5 dark:border-[#1F2E28] dark:bg-[#131C19] sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <CreditCard className="mt-0.5 h-5 w-5 shrink-0 text-[#009B77]" />
          <div>
            <h2 className="text-sm font-semibold text-[#111A17] dark:text-[#EEF4F1]">
              {subscription.isActive
                ? `VitalPlate Pro (${
                    subscription.planId === 'friend_free'
                      ? 'Friend Free'
                      : subscription.planId === 'pro_yearly'
                        ? 'Annual'
                        : subscription.planId === 'pro_semiannual'
                          ? '6 Months'
                          : 'Monthly'
                  })`
                : 'Free plan'}
            </h2>
            <p className="mt-0.5 text-xs text-[#5B6E67] dark:text-[#93A9A0]">
              {subscription.isActive && subscription.currentPeriodEnd
                ? `AI Meal Snap and Nutrition Coach unlocked through ${new Date(subscription.currentPeriodEnd).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}${subscription.grantNote ? ` · ${subscription.grantNote}` : ''}.`
                : 'Upgrade to unlock AI Meal Snap photo analysis and personalized Nutrition Coach chat.'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenUpgrade}
          className="inline-flex h-10 shrink-0 items-center justify-center self-start rounded-xl bg-[#009B77] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#008264] sm:self-auto"
        >
          {subscription.isActive ? 'Extend plan' : 'Upgrade to Pro'}
        </button>
      </section>

      {isAdmin && onOpenAdmin && (
        <section className="flex flex-col gap-4 rounded-3xl border border-[#DCE5E0] bg-[#F2F8F6] p-5 dark:border-[#24342E] dark:bg-[#142620] sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <Shield className="mt-0.5 h-5 w-5 shrink-0 text-[var(--vp-brand,#009B77)]" />
            <div>
              <h2 className="text-sm font-semibold text-[#111A17] dark:text-[#EEF4F1]">
                Admin Console
              </h2>
              <p className="mt-0.5 text-xs text-[#5B6E67] dark:text-[#93A9A0]">
                Grant free friend access, track transactions &amp; users, add catalog meals, and customize the UI.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenAdmin}
            className="inline-flex h-10 shrink-0 items-center justify-center self-start rounded-xl bg-[#111A17] px-4 text-xs font-semibold text-white hover:opacity-90 dark:bg-[#EEF4F1] dark:text-[#111A17] sm:self-auto"
          >
            Open Admin Panel
          </button>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-3xl border border-[#E3EBE7] bg-white p-5 dark:border-[#1F2E28] dark:bg-[#131C19] sm:p-6"
        >
          <h2 className="font-display text-lg font-semibold text-[#111A17] dark:text-[#EEF4F1]">
            Body metrics &amp; plan
          </h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5 sm:col-span-2">
              <span className="text-xs font-medium text-[#4A5C55] dark:text-[#9CB0A8]">Name</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-11 w-full rounded-xl border border-[#DCE5E0] bg-[#F8FBFA] px-3.5 text-sm text-[#111A17] outline-none focus:border-[#009B77] dark:border-[#24342E] dark:bg-[#0F1714] dark:text-[#EEF4F1]"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#4A5C55] dark:text-[#9CB0A8]">Age</span>
              <input
                type="number"
                min="14"
                max="95"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="h-11 w-full rounded-xl border border-[#DCE5E0] bg-[#F8FBFA] px-3.5 font-mono text-sm tabular-nums text-[#111A17] outline-none focus:border-[#009B77] dark:border-[#24342E] dark:bg-[#0F1714] dark:text-[#EEF4F1]"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#4A5C55] dark:text-[#9CB0A8]">Gender</span>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as Gender)}
                className="h-11 w-full rounded-xl border border-[#DCE5E0] bg-[#F8FBFA] px-3.5 text-sm text-[#111A17] outline-none focus:border-[#009B77] dark:border-[#24342E] dark:bg-[#0F1714] dark:text-[#EEF4F1]"
              >
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other / Prefer not to say</option>
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#4A5C55] dark:text-[#9CB0A8]">Height (cm)</span>
              <input
                type="number"
                min="120"
                max="230"
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
                className="h-11 w-full rounded-xl border border-[#DCE5E0] bg-[#F8FBFA] px-3.5 font-mono text-sm tabular-nums text-[#111A17] outline-none focus:border-[#009B77] dark:border-[#24342E] dark:bg-[#0F1714] dark:text-[#EEF4F1]"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#4A5C55] dark:text-[#9CB0A8]">Current weight (kg)</span>
              <input
                type="number"
                min="35"
                max="250"
                step="0.1"
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                className="h-11 w-full rounded-xl border border-[#DCE5E0] bg-[#F8FBFA] px-3.5 font-mono text-sm tabular-nums text-[#111A17] outline-none focus:border-[#009B77] dark:border-[#24342E] dark:bg-[#0F1714] dark:text-[#EEF4F1]"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#4A5C55] dark:text-[#9CB0A8]">Target weight (kg)</span>
              <input
                type="number"
                min="35"
                max="250"
                step="0.1"
                value={targetWeightKg}
                onChange={(e) => setTargetWeightKg(e.target.value)}
                className="h-11 w-full rounded-xl border border-[#DCE5E0] bg-[#F8FBFA] px-3.5 font-mono text-sm tabular-nums text-[#111A17] outline-none focus:border-[#009B77] dark:border-[#24342E] dark:bg-[#0F1714] dark:text-[#EEF4F1]"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#4A5C55] dark:text-[#9CB0A8]">Activity level</span>
              <select
                value={activityLevel}
                onChange={(e) => setActivityLevel(e.target.value as ActivityLevel)}
                className="h-11 w-full rounded-xl border border-[#DCE5E0] bg-[#F8FBFA] px-3.5 text-sm text-[#111A17] outline-none focus:border-[#009B77] dark:border-[#24342E] dark:bg-[#0F1714] dark:text-[#EEF4F1]"
              >
                <option value="sedentary">Sedentary (desk job)</option>
                <option value="light">Lightly active (1–3 walks/wk)</option>
                <option value="moderate">Moderately active (3–5 workouts/wk)</option>
                <option value="active">Very active (daily training)</option>
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#4A5C55] dark:text-[#9CB0A8]">Goal</span>
              <select
                value={goal}
                onChange={(e) => setGoal(e.target.value as GoalType)}
                className="h-11 w-full rounded-xl border border-[#DCE5E0] bg-[#F8FBFA] px-3.5 text-sm text-[#111A17] outline-none focus:border-[#009B77] dark:border-[#24342E] dark:bg-[#0F1714] dark:text-[#EEF4F1]"
              >
                <option value="lose">Steady fat loss</option>
                <option value="maintain">Maintain weight</option>
                <option value="gain">Lean muscle gain</option>
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#4A5C55] dark:text-[#9CB0A8]">Diet preference</span>
              <select
                value={dietPreference}
                onChange={(e) => setDietPreference(e.target.value as DietPreference)}
                className="h-11 w-full rounded-xl border border-[#DCE5E0] bg-[#F8FBFA] px-3.5 text-sm text-[#111A17] outline-none focus:border-[#009B77] dark:border-[#24342E] dark:bg-[#0F1714] dark:text-[#EEF4F1]"
              >
                <option value="veg">Vegetarian</option>
                <option value="eggetarian">Eggetarian</option>
                <option value="non_veg">Non-Vegetarian</option>
                <option value="vegan">Vegan</option>
              </select>
            </label>
          </div>

          <button
            type="submit"
            className="h-11 w-full rounded-xl bg-[#009B77] text-sm font-semibold text-white transition-colors hover:bg-[#008264] sm:w-auto sm:px-6"
          >
            Save &amp; recalculate targets
          </button>
        </form>

        {/* Live Target Preview */}
        <section className="space-y-4 rounded-3xl border border-[#E3EBE7] bg-white p-5 dark:border-[#1F2E28] dark:bg-[#131C19] sm:p-6">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#111A17] dark:text-[#EEF4F1]">
              Calculated daily plan
            </h2>
            <p className="text-xs text-[#5B6E67] dark:text-[#93A9A0]">
              Based on Mifflin-St Jeor estimate · BMR {preview.bmr} kcal · TDEE {preview.tdee} kcal
            </p>
          </div>

          <div className="rounded-2xl bg-[#F0F8F5] p-5 text-center dark:bg-[#162C25]">
            <div className="text-xs font-medium text-[#007B5F] dark:text-[#34D8AE]">
              Daily calorie budget
            </div>
            <div className="mt-1 font-mono text-4xl font-bold tabular-nums text-[#111A17] dark:text-[#EEF4F1]">
              {preview.targets.calories.toLocaleString('en-IN')}
            </div>
            <div className="mt-0.5 text-xs text-[#4F615A] dark:text-[#A4B8B0]">kcal per day</div>
          </div>

          <dl className="divide-y divide-[#EDF2EF] text-sm dark:divide-[#1D2B25]">
            {[
              { label: 'Protein', value: `${preview.targets.proteinG} g` },
              { label: 'Carbs', value: `${preview.targets.carbsG} g` },
              { label: 'Healthy fats', value: `${preview.targets.fatG} g` },
              { label: 'Dietary fiber', value: `${preview.targets.fiberG} g` },
              { label: 'Water goal', value: `${preview.targets.waterMl.toLocaleString('en-IN')} ml` },
              { label: 'Daily steps goal', value: preview.targets.stepsTarget.toLocaleString('en-IN') },
            ].map((row) => (
              <div key={row.label} className="flex items-center justify-between py-2.5">
                <dt className="text-[#4F615A] dark:text-[#9CB0A8]">{row.label}</dt>
                <dd className="font-mono font-semibold tabular-nums text-[#111A17] dark:text-[#EEF4F1]">
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </div>
  );
}
