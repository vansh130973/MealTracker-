import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, Droplets, Moon, Plus, Scale, Trash2 } from 'lucide-react';
import {
  estimateActivityCalories,
} from '../nutrition/rules.ts';
import {
  ACTIVITY_PRESETS,
  type ActivityEntry,
  type DailySummary,
  type HealthProfile,
  type SleepQuality,
  type WeightEntry,
} from '../nutrition/types.ts';

interface TrackersViewProps {
  profile: HealthProfile;
  summary: DailySummary;
  weeklySeries: Array<{ date: string; dayLabel: string; eaten: number; burned: number; target: number }>;
  weights: WeightEntry[];
  todayActivities: ActivityEntry[];
  onLogWater: (amountMl: number) => void;
  onLogSleep: (hours: number, quality: SleepQuality) => void;
  onLogActivity: (payload: {
    activityType: string;
    name: string;
    durationMin: number;
    caloriesBurned: number;
    stepsAdded: number;
  }) => void;
  onDeleteActivity: (id: string) => void;
  onLogWeight: (weightKg: number, note: string) => void;
}

export function TrackersView({
  profile,
  summary,
  weeklySeries,
  weights,
  todayActivities,
  onLogWater,
  onLogSleep,
  onLogActivity,
  onDeleteActivity,
  onLogWeight,
}: TrackersViewProps) {
  const [waterCustom, setWaterCustom] = useState('300');
  const [sleepHours, setSleepHours] = useState(summary.sleepHours > 0 ? String(summary.sleepHours) : '7.5');
  const [sleepQuality, setSleepQuality] = useState<SleepQuality>(summary.sleepQuality ?? 'good');

  const [activityId, setActivityId] = useState(ACTIVITY_PRESETS[0].id);
  const [durationMin, setDurationMin] = useState('30');

  const [weightVal, setWeightVal] = useState(profile.weightKg.toFixed(1));
  const [weightNote, setWeightNote] = useState('');

  useEffect(() => {
    setWeightVal(profile.weightKg.toFixed(1));
  }, [profile.weightKg]);

  const selectedPreset = ACTIVITY_PRESETS.find((p) => p.id === activityId) ?? ACTIVITY_PRESETS[0];
  const parsedDuration = Math.max(1, Math.min(480, Math.round(Number(durationMin) || 30)));
  const estBurn = estimateActivityCalories(selectedPreset.met, profile.weightKg, parsedDuration);
  const estSteps = selectedPreset.stepsPerMin * parsedDuration;

  const waterPct = Math.min(100, Math.round((summary.waterMl / Math.max(1, profile.targets.waterMl)) * 100));
  const totalGlasses = Math.max(1, Math.round(profile.targets.waterMl / 250));
  const filledGlasses = Math.min(totalGlasses, Math.floor(summary.waterMl / 250));

  const weightSeries = weights.slice(-10).map((w) => ({
    label: w.date.slice(5),
    weightKg: w.weightKg,
  }));
  const hasWeeklyCalories = weeklySeries.some((d) => d.eaten > 0);

  const isDark = profile.theme === 'dark';
  const gridColor = isDark ? '#20302A' : '#E7EFEA';
  const tickColor = isDark ? '#98ADA5' : '#586B64';
  const tooltipBg = isDark ? '#15211D' : '#FFFFFF';
  const tooltipBorder = isDark ? '#263831' : '#DCE5E0';

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-[#52655E] dark:text-[#96ACA3]">
          7-day trends · Water, sleep, workouts &amp; body weight
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#111A17] dark:text-[#EEF4F1] sm:text-3xl">
          Trackers &amp; insights
        </h1>
      </div>

      {/* Charts Row */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-3xl border border-[#E3EBE7] bg-white p-5 dark:border-[#1F2E28] dark:bg-[#131C19] sm:p-6">
          <div className="mb-4 flex items-baseline justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#111A17] dark:text-[#EEF4F1]">
                Weekly calories
              </h2>
              <p className="text-xs text-[#5B6E67] dark:text-[#93A9A0]">
                Daily intake vs {profile.targets.calories.toLocaleString('en-IN')} kcal target
              </p>
            </div>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklySeries} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="dayLabel" tick={{ fill: tickColor, fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    borderColor: tooltipBorder,
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                  formatter={(value) => [`${Number(value ?? 0)} kcal`, 'Eaten']}
                />
                <ReferenceLine
                  y={profile.targets.calories}
                  stroke="#D97706"
                  strokeDasharray="4 4"
                />
                <Bar dataKey="eaten" fill="#009B77" radius={[8, 8, 0, 0]} maxBarSize={34} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          {!hasWeeklyCalories && (
            <p className="mt-2 text-center text-xs text-[#697C75] dark:text-[#869C94]">
              Log meals to populate your 7-day calorie chart.
            </p>
          )}
        </section>

        <section className="rounded-3xl border border-[#E3EBE7] bg-white p-5 dark:border-[#1F2E28] dark:bg-[#131C19] sm:p-6">
          <div className="mb-4 flex items-baseline justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#111A17] dark:text-[#EEF4F1]">
                Weight trend
              </h2>
              <p className="text-xs text-[#5B6E67] dark:text-[#93A9A0]">
                {weights.length > 0
                  ? `Current ${profile.weightKg.toFixed(1)} kg · Target ${profile.targetWeightKg.toFixed(1)} kg`
                  : `Target ${profile.targetWeightKg.toFixed(1)} kg`}
              </p>
            </div>
          </div>
          {weights.length > 0 ? (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={weightSeries} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis
                    domain={['dataMin - 1', 'dataMax + 1']}
                    tick={{ fill: tickColor, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: tooltipBg,
                      borderColor: tooltipBorder,
                      borderRadius: '12px',
                      fontSize: '12px',
                    }}
                    formatter={(value) => [`${Number(value ?? 0).toFixed(1)} kg`, 'Weight']}
                  />
                  <Line
                    type="monotone"
                    dataKey="weightKg"
                    stroke="#0284C7"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: '#0284C7' }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-60 flex-col items-center justify-center rounded-2xl border border-dashed border-[#D3E0DA] bg-[#F8FBFA] px-4 text-center dark:border-[#24342E] dark:bg-[#0F1714]">
              <Scale className="h-7 w-7 text-[#93A9A0]" />
              <p className="mt-2 text-sm font-medium text-[#111A17] dark:text-[#EEF4F1]">
                No weigh-ins logged yet
              </p>
              <p className="mt-1 text-xs text-[#5B6E67] dark:text-[#93A9A0]">
                Log your first weigh-in below to see your trend.
              </p>
            </div>
          )}
        </section>
      </div>

      {/* Interactive Loggers */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Water Intake */}
        <section className="space-y-4 rounded-3xl border border-[#E3EBE7] bg-white p-5 dark:border-[#1F2E28] dark:bg-[#131C19] sm:p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Droplets className="h-5 w-5 text-[#0284C7]" />
              <h2 className="font-display text-lg font-semibold text-[#111A17] dark:text-[#EEF4F1]">
                Water tracker
              </h2>
            </div>
            <span className="font-mono text-sm font-semibold tabular-nums text-[#0369A1] dark:text-[#5AC1F2]">
              {summary.waterMl.toLocaleString('en-IN')} / {profile.targets.waterMl.toLocaleString('en-IN')} ml ({waterPct}%)
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {Array.from({ length: totalGlasses }).map((_, idx) => (
              <div
                key={idx}
                aria-hidden="true"
                className={`h-8 w-6 rounded-b-lg rounded-t-xs border transition-colors ${
                  idx < filledGlasses
                    ? 'border-[#0284C7] bg-[#0284C7]/85'
                    : 'border-[#CFE0E8] bg-[#F1F7FA] dark:border-[#223642] dark:bg-[#11212B]'
                }`}
              />
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[250, 500].map((ml) => (
              <button
                key={ml}
                type="button"
                onClick={() => onLogWater(ml)}
                className="h-10 rounded-xl bg-[#E9F5FC] px-4 text-xs font-semibold text-[#0369A1] hover:bg-[#D4ECFA] dark:bg-[#142A38] dark:text-[#5AC1F2]"
              >
                +{ml} ml
              </button>
            ))}
            <div className="flex flex-1 items-center gap-2 min-w-[160px]">
              <input
                type="number"
                min="50"
                max="2000"
                step="50"
                value={waterCustom}
                onChange={(e) => setWaterCustom(e.target.value)}
                aria-label="Custom water amount in ml"
                className="h-10 w-24 rounded-xl border border-[#DCE5E0] bg-[#F8FBFA] px-3 font-mono text-sm tabular-nums text-[#111A17] outline-none focus:border-[#0284C7] dark:border-[#24342E] dark:bg-[#0F1714] dark:text-[#EEF4F1]"
              />
              <button
                type="button"
                onClick={() => {
                  const ml = Math.max(50, Math.min(2000, Math.round(Number(waterCustom) || 250)));
                  onLogWater(ml);
                }}
                className="h-10 rounded-xl bg-[#0284C7] px-4 text-xs font-semibold text-white hover:bg-[#0369A1]"
              >
                Add ml
              </button>
            </div>
          </div>
        </section>

        {/* Sleep + Weight Check-in */}
        <section className="space-y-5 rounded-3xl border border-[#E3EBE7] bg-white p-5 dark:border-[#1F2E28] dark:bg-[#131C19] sm:p-6">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <Moon className="h-5 w-5 text-[#7C3AED]" />
              <h2 className="font-display text-lg font-semibold text-[#111A17] dark:text-[#EEF4F1]">
                Log sleep
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="number"
                min="1"
                max="15"
                step="0.1"
                value={sleepHours}
                onChange={(e) => setSleepHours(e.target.value)}
                aria-label="Hours slept"
                className="h-10 w-24 rounded-xl border border-[#DCE5E0] bg-[#F8FBFA] px-3 font-mono text-sm tabular-nums text-[#111A17] outline-none focus:border-[#7C3AED] dark:border-[#24342E] dark:bg-[#0F1714] dark:text-[#EEF4F1]"
              />
              <select
                value={sleepQuality}
                onChange={(e) => setSleepQuality(e.target.value as SleepQuality)}
                aria-label="Sleep quality"
                className="h-10 rounded-xl border border-[#DCE5E0] bg-[#F8FBFA] px-3 text-sm text-[#111A17] outline-none focus:border-[#7C3AED] dark:border-[#24342E] dark:bg-[#0F1714] dark:text-[#EEF4F1]"
              >
                <option value="poor">Poor</option>
                <option value="fair">Fair</option>
                <option value="good">Good</option>
                <option value="great">Great</option>
              </select>
              <button
                type="button"
                onClick={() => {
                  const hrs = Math.max(0.5, Math.min(16, Number(sleepHours) || 7));
                  onLogSleep(Math.round(hrs * 10) / 10, sleepQuality);
                }}
                className="h-10 rounded-xl bg-[#7C3AED] px-4 text-xs font-semibold text-white hover:bg-[#6D28D9]"
              >
                Save sleep
              </button>
            </div>
          </div>

          <div className="space-y-3 border-t border-[#EAF1EE] pt-4 dark:border-[#1E2C27]">
            <div className="flex items-center gap-2.5">
              <Scale className="h-5 w-5 text-[#D97706]" />
              <h2 className="font-display text-lg font-semibold text-[#111A17] dark:text-[#EEF4F1]">
                Weigh-in
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="number"
                min="35"
                max="250"
                step="0.1"
                value={weightVal}
                onChange={(e) => setWeightVal(e.target.value)}
                aria-label="Weight in kg"
                className="h-10 w-24 rounded-xl border border-[#DCE5E0] bg-[#F8FBFA] px-3 font-mono text-sm tabular-nums text-[#111A17] outline-none focus:border-[#D97706] dark:border-[#24342E] dark:bg-[#0F1714] dark:text-[#EEF4F1]"
              />
              <input
                type="text"
                value={weightNote}
                onChange={(e) => setWeightNote(e.target.value)}
                placeholder="Note (optional)"
                aria-label="Weight note"
                className="h-10 flex-1 min-w-[140px] rounded-xl border border-[#DCE5E0] bg-[#F8FBFA] px-3 text-sm text-[#111A17] outline-none focus:border-[#D97706] dark:border-[#24342E] dark:bg-[#0F1714] dark:text-[#EEF4F1]"
              />
              <button
                type="button"
                onClick={() => {
                  const kg = Math.max(35, Math.min(250, Number(weightVal) || profile.weightKg));
                  onLogWeight(Math.round(kg * 10) / 10, weightNote.trim());
                  setWeightNote('');
                }}
                className="h-10 rounded-xl bg-[#D97706] px-4 text-xs font-semibold text-white hover:bg-[#B45309]"
              >
                Save kg
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Activity & Workout Burn Logger */}
      <section className="space-y-4 rounded-3xl border border-[#E3EBE7] bg-white p-5 dark:border-[#1F2E28] dark:bg-[#131C19] sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Activity className="h-5 w-5 text-[#009B77]" />
            <h2 className="font-display text-lg font-semibold text-[#111A17] dark:text-[#EEF4F1]">
              Log workout or walk
            </h2>
          </div>
          <span className="font-mono text-xs tabular-nums text-[#5B6E67] dark:text-[#93A9A0]">
            Est. {estBurn} kcal burn{estSteps > 0 ? ` · ${estSteps.toLocaleString('en-IN')} steps` : ''}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={activityId}
            onChange={(e) => setActivityId(e.target.value)}
            aria-label="Workout type"
            className="h-11 rounded-xl border border-[#DCE5E0] bg-[#F8FBFA] px-3.5 text-sm text-[#111A17] outline-none focus:border-[#009B77] dark:border-[#24342E] dark:bg-[#0F1714] dark:text-[#EEF4F1]"
          >
            {ACTIVITY_PRESETS.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.name}
              </option>
            ))}
          </select>

          <label className="flex items-center gap-2 text-sm text-[#4C5E57] dark:text-[#9CB0A8]">
            <input
              type="number"
              min="5"
              max="240"
              value={durationMin}
              onChange={(e) => setDurationMin(e.target.value)}
              aria-label="Duration in minutes"
              className="h-11 w-24 rounded-xl border border-[#DCE5E0] bg-[#F8FBFA] px-3 font-mono text-sm tabular-nums text-[#111A17] outline-none focus:border-[#009B77] dark:border-[#24342E] dark:bg-[#0F1714] dark:text-[#EEF4F1]"
            />
            min
          </label>

          <button
            type="button"
            onClick={() =>
              onLogActivity({
                activityType: selectedPreset.id,
                name: selectedPreset.name,
                durationMin: parsedDuration,
                caloriesBurned: estBurn,
                stepsAdded: estSteps,
              })
            }
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#009B77] px-5 text-sm font-semibold text-white hover:bg-[#008264]"
          >
            <Plus className="h-4 w-4" />
            Log activity
          </button>
        </div>

        {todayActivities.length > 0 && (
          <ul className="divide-y divide-[#EDF2EF] border-t border-[#EDF2EF] pt-1 dark:divide-[#1D2B25] dark:border-[#1D2B25]">
            {todayActivities.map((act) => (
              <li key={act.id} className="flex items-center justify-between gap-3 py-2.5">
                <div>
                  <div className="text-sm font-medium text-[#111A17] dark:text-[#EEF4F1]">
                    {act.name}
                  </div>
                  <div className="text-xs text-[#5B6E67] dark:text-[#93A9A0]">
                    {act.durationMin} min
                    {act.stepsAdded > 0 ? ` · ${act.stepsAdded.toLocaleString('en-IN')} steps` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-semibold tabular-nums text-[#007B5F] dark:text-[#34D8AE]">
                    -{act.caloriesBurned} kcal
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeleteActivity(act.id)}
                    aria-label={`Remove ${act.name}`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-[#7C8F88] hover:bg-[#FEECEC] hover:text-[#B91C1C] dark:hover:bg-[#2F1717] dark:hover:text-[#FCA5A5]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
