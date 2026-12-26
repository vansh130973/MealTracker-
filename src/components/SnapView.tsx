import { useRef, useState } from 'react';
import { Camera, CheckCircle2, Loader2, Lock, UploadCloud, X } from 'lucide-react';
import {
  MEAL_SLOTS,
  type DietPreference,
  type MealSlot,
  type SnapAnalysisResult,
  type SubscriptionStatus,
} from '../nutrition/types.ts';
import { authFetch } from '../lib/firebase.ts';
import { SafeImage } from './SafeImage.tsx';

interface SnapViewProps {
  dietPreference: DietPreference;
  subscription: SubscriptionStatus;
  onOpenUpgrade: () => void;
  onSaveSnapMeal: (payload: {
    slot: MealSlot;
    analysis: SnapAnalysisResult;
  }) => void;
}

const SAMPLE_PROMPTS = [
  {
    title: 'Healthy Indian Lunch',
    text: '2 whole wheat phulka, 1 katori yellow dal tadka, grilled paneer tikka, small bowl brown rice, kachumber salad, and plain curd',
    image: '/src/assets/images/indian_thali_meal_1797960590240.jpg',
  },
  {
    title: 'Protein Breakfast',
    text: '1 bowl Greek yogurt and oats topped with blueberries, half banana, chia seeds, and roasted almonds',
    image: '/src/assets/images/protein_breakfast_bowl_1797960591246.jpg',
  },
  {
    title: 'Light Evening Chai',
    text: '1 bowl lightly roasted spiced makhana with roasted chana and 1 cup low-sugar ginger masala chai',
    image: '/src/assets/images/evening_snack_makhana_1797960592291.jpg',
  },
  {
    title: 'Balanced Dinner',
    text: '1 katori palak paneer bhurji, 1 multigrain roti, and 1 bowl sprouted moong salad with pomegranate',
    image: '/src/assets/images/paneer_dinner_plate_1797960592559.jpg',
  },
];

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
type AllowedMime = (typeof ALLOWED_TYPES)[number];

export function SnapView({
  dietPreference,
  subscription,
  onOpenUpgrade,
  onSaveSnapMeal,
}: SnapViewProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [description, setDescription] = useState('');
  const [slot, setSlot] = useState<MealSlot>('lunch');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<AllowedMime | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [analysis, setAnalysis] = useState<SnapAnalysisResult | null>(null);

  const handleFile = (file: File) => {
    setError('');
    if (!ALLOWED_TYPES.includes(file.type as AllowedMime)) {
      setError('Upload a JPG, PNG, or WebP photo.');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setError('Choose a photo smaller than 4 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const comma = result.indexOf(',');
      if (comma === -1) return;
      setPreviewUrl(result);
      setImageBase64(result.slice(comma + 1));
      setMimeType(file.type as AllowedMime);
      setAnalysis(null);
    };
    reader.readAsDataURL(file);
  };

  const clearPhoto = () => {
    setPreviewUrl(null);
    setImageBase64(null);
    setMimeType(null);
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim() && !imageBase64) {
      setError('Upload a meal photo or describe what you ate.');
      return;
    }
    setLoading(true);
    setError('');
    setAnalysis(null);

    try {
      const res = await authFetch('/api/ai/snap', {
        method: 'POST',
        body: JSON.stringify({
          text: description.trim() || undefined,
          imageBase64: imageBase64 || undefined,
          mimeType: mimeType || undefined,
          dietPreference,
        }),
      });
      const data = (await res.json()) as { analysis?: SnapAnalysisResult; error?: string };
      if (res.status === 402) {
        onOpenUpgrade();
        setError(data.error || 'VitalPlate Pro is required to use AI Meal Snap.');
        return;
      }
      if (!res.ok || !data.analysis) {
        setError(data.error || 'Could not analyze this meal. Please try again.');
        return;
      }
      setAnalysis(data.analysis);
    } catch {
      setError('Network error while analyzing meal. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (!subscription.isActive) {
    return (
      <div className="mx-auto max-w-2xl space-y-5 py-6">
        <div className="rounded-3xl border border-[#E3EBE7] bg-white p-7 text-center dark:border-[#1F2E28] dark:bg-[#131C19] sm:p-9">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E7F6F1] text-[#007B5F] dark:bg-[#163029] dark:text-[#34D8AE]">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold tracking-tight text-[#111A17] dark:text-[#EEF4F1]">
            AI Meal Snap is a Pro feature
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#556660] dark:text-[#96ACA3]">
            Upload a meal photo or describe any dish to instantly estimate calories, protein, carbs, fat, and fiber. Upgrade to VitalPlate Pro starting at ₹149/month.
          </p>
          <button
            type="button"
            onClick={onOpenUpgrade}
            className="mt-6 inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[#009B77] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#008264]"
          >
            Upgrade to VitalPlate Pro
          </button>
          <p className="mt-3 text-xs text-[#697C75] dark:text-[#869C94]">
            Manual meal search and logging in your daily diary remain completely free.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-[#52655E] dark:text-[#96ACA3]">
          AI Meal Snap · Photo &amp; natural-language calorie estimator
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#111A17] dark:text-[#EEF4F1] sm:text-3xl">
          Snap or describe your meal
        </h1>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
        <form
          onSubmit={handleAnalyze}
          className="space-y-5 rounded-3xl border border-[#E3EBE7] bg-white p-5 dark:border-[#1F2E28] dark:bg-[#131C19] sm:p-6"
        >
          {/* Image drop zone */}
          <div>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFile(file);
              }}
              className="hidden"
            />
            {previewUrl ? (
              <div className="relative overflow-hidden rounded-2xl border border-[#DCE5E0] dark:border-[#24342E]">
                <img
                  src={previewUrl}
                  alt="Meal preview"
                  className="max-h-64 w-full object-cover"
                />
                <button
                  type="button"
                  onClick={clearPhoto}
                  aria-label="Remove meal photo"
                  className="absolute top-3 right-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const file = e.dataTransfer.files?.[0];
                  if (file) handleFile(file);
                }}
                className="flex min-h-[168px] w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#CBD9D3] bg-[#F8FBFA] px-5 py-8 text-center transition-colors hover:border-[#009B77] hover:bg-[#F0F9F6] dark:border-[#283B33] dark:bg-[#0F1714] dark:hover:border-[#23D1A7]"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E6F6F1] text-[#008767] dark:bg-[#163029] dark:text-[#34D8AE]">
                  <Camera className="h-6 w-6" />
                </div>
                <span className="mt-3 text-sm font-semibold text-[#111A17] dark:text-[#EEF4F1]">
                  Upload or drop a meal photo
                </span>
                <span className="mt-1 text-xs text-[#5B6E67] dark:text-[#93A9A0]">
                  JPG, PNG, or WebP up to 4 MB
                </span>
              </button>
            )}
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[#4A5C55] dark:text-[#9CB0A8]">
              Or describe the meal (portion details improve accuracy)
            </span>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g., 2 whole wheat phulka, 1 katori dal tadka, paneer bhurji, and cucumber salad"
              className="w-full rounded-xl border border-[#DCE5E0] bg-[#F8FBFA] p-3.5 text-sm text-[#111A17] outline-none focus:border-[#009B77] dark:border-[#24342E] dark:bg-[#0F1714] dark:text-[#EEF4F1]"
            />
          </label>

          <div className="space-y-2">
            <span className="text-xs font-medium text-[#4A5C55] dark:text-[#9CB0A8]">
              Save to meal slot
            </span>
            <div className="flex flex-wrap gap-1.5">
              {MEAL_SLOTS.map((m) => (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => setSlot(m.key)}
                  className={`whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    slot === m.key
                      ? 'bg-[#009B77] text-white'
                      : 'bg-[#F1F5F3] text-[#4C5E57] hover:bg-[#E4ECE8] dark:bg-[#192621] dark:text-[#A4B7B0]'
                  }`}
                >
                  {m.shortLabel}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl bg-[#FEF2F2] px-4 py-3 text-sm text-[#B91C1C] dark:bg-[#2F1616] dark:text-[#FCA5A5]"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#009B77] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#008264] disabled:cursor-not-allowed disabled:opacity-65"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Analyzing meal...
              </>
            ) : (
              <>
                <UploadCloud className="h-4 w-4" />
                Analyze calories &amp; macros
              </>
            )}
          </button>

          <p className="text-xs text-[#697C75] dark:text-[#869C94]">
            Nutrition breakdowns are AI estimates based on visual or text cues. Adjust portions as needed.
          </p>
        </form>

        {/* Results or Quick Examples */}
        <div className="space-y-4">
          {analysis ? (
            <div className="space-y-5 rounded-3xl border border-[#CBE0D8] bg-white p-5 shadow-xs dark:border-[#223B32] dark:bg-[#131C19] sm:p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="text-xs font-medium text-[#007B5F] dark:text-[#34D8AE]">
                    Meal estimate · Score {analysis.healthScore}/10
                  </div>
                  <h2 className="mt-1 font-display text-xl font-bold text-[#111A17] dark:text-[#EEF4F1]">
                    {analysis.mealTitle}
                  </h2>
                  <p className="mt-1 text-sm text-[#4F615A] dark:text-[#A0B4AC]">
                    {analysis.summary}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <div className="font-mono text-2xl font-bold tabular-nums text-[#111A17] dark:text-[#EEF4F1]">
                    {analysis.totals.calories}
                  </div>
                  <div className="text-xs text-[#5B6E67] dark:text-[#93A9A0]">kcal</div>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2 rounded-2xl bg-[#F4F8F6] p-3 text-center dark:bg-[#0F1714]">
                <div>
                  <div className="font-mono text-sm font-semibold tabular-nums text-[#007B5F] dark:text-[#34D8AE]">
                    {analysis.totals.proteinG}g
                  </div>
                  <div className="text-[11px] text-[#5B6E67] dark:text-[#93A9A0]">Protein</div>
                </div>
                <div>
                  <div className="font-mono text-sm font-semibold tabular-nums text-[#4F46E5] dark:text-[#8E88F7]">
                    {analysis.totals.carbsG}g
                  </div>
                  <div className="text-[11px] text-[#5B6E67] dark:text-[#93A9A0]">Carbs</div>
                </div>
                <div>
                  <div className="font-mono text-sm font-semibold tabular-nums text-[#D97706] dark:text-[#F5AE46]">
                    {analysis.totals.fatG}g
                  </div>
                  <div className="text-[11px] text-[#5B6E67] dark:text-[#93A9A0]">Fat</div>
                </div>
                <div>
                  <div className="font-mono text-sm font-semibold tabular-nums text-[#0D9488] dark:text-[#4AD7C8]">
                    {analysis.totals.fiberG}g
                  </div>
                  <div className="text-[11px] text-[#5B6E67] dark:text-[#93A9A0]">Fiber</div>
                </div>
              </div>

              <ul className="divide-y divide-[#EDF2EF] dark:divide-[#1D2B25]">
                {analysis.items.map((item, idx) => (
                  <li
                    key={`${item.name}-${idx}`}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-[#111A17] dark:text-[#EEF4F1]">
                        {item.name}
                      </div>
                      <div className="text-xs text-[#5B6E67] dark:text-[#93A9A0]">
                        {item.servingLabel} · P {item.proteinG}g · C {item.carbsG}g · F {item.fatG}g
                      </div>
                    </div>
                    <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-[#111A17] dark:text-[#EEF4F1]">
                      {item.calories} kcal
                    </span>
                  </li>
                ))}
              </ul>

              {analysis.tip && (
                <div className="rounded-xl bg-[#F0F8F5] px-4 py-3 text-sm text-[#1F4037] dark:bg-[#162C25] dark:text-[#CBEAE0]">
                  <strong className="font-semibold">Tip: </strong>
                  {analysis.tip}
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  onSaveSnapMeal({ slot, analysis });
                  setAnalysis(null);
                  setDescription('');
                  clearPhoto();
                }}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#111A17] text-sm font-semibold text-white transition-colors hover:bg-[#1E2E29] dark:bg-[#009B77] dark:hover:bg-[#008264]"
              >
                <CheckCircle2 className="h-4 w-4" />
                Add all items to {MEAL_SLOTS.find((m) => m.key === slot)?.label}
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <h2 className="font-display text-lg font-semibold text-[#111A17] dark:text-[#EEF4F1]">
                Try a sample meal description
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {SAMPLE_PROMPTS.map((sample) => (
                  <button
                    key={sample.title}
                    type="button"
                    onClick={() => {
                      setDescription(sample.text);
                      setError('');
                    }}
                    className="group overflow-hidden rounded-2xl border border-[#E3EBE7] bg-white text-left transition-colors hover:border-[#009B77] dark:border-[#1F2E28] dark:bg-[#131C19] dark:hover:border-[#23D1A7]"
                  >
                    <SafeImage
                      src={sample.image}
                      alt={sample.title}
                      className="h-28 w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      fallbackLabel={sample.title}
                    />
                    <div className="p-3">
                      <div className="text-sm font-semibold text-[#111A17] dark:text-[#EEF4F1]">
                        {sample.title}
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-xs text-[#5B6E67] dark:text-[#93A9A0]">
                        {sample.text}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
