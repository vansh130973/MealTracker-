import { useEffect, useRef, useState } from 'react';
import { Loader2, Lock, Send } from 'lucide-react';
import type {
  CoachMessage,
  DailySummary,
  HealthProfile,
  SubscriptionStatus,
} from '../nutrition/types.ts';
import { authFetch } from '../lib/firebase.ts';
import { SafeImage } from './SafeImage.tsx';

interface CoachViewProps {
  profile: HealthProfile;
  summary: DailySummary;
  messages: CoachMessage[];
  subscription: SubscriptionStatus;
  onOpenUpgrade: () => void;
  onAppendExchange: (userContent: string, assistantContent: string) => void;
}

const QUICK_PROMPTS = [
  'Suggest a high-protein dinner that fits my calories left today',
  'Review my macros so far today and give one tip',
  'Give me a light Indian evening snack under 180 kcal',
  'How can I hit my daily protein goal on a vegetarian diet?',
];

export function CoachView({
  profile,
  summary,
  messages,
  subscription,
  onOpenUpgrade,
  onAppendExchange,
}: CoachViewProps) {
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, sending]);

  const contextSummary = [
    `Name: ${profile.name}`,
    `Goal: ${profile.goal}, Diet: ${profile.dietPreference}`,
    `Weight: ${profile.weightKg} kg (target ${profile.targetWeightKg} kg)`,
    `Daily calorie budget: ${profile.targets.calories} kcal`,
    `Eaten today: ${summary.eatenCalories} kcal, Burned: ${summary.burnedCalories} kcal, Remaining: ${summary.remainingCalories} kcal`,
    `Macros eaten: Protein ${summary.proteinG}/${profile.targets.proteinG}g, Carbs ${summary.carbsG}/${profile.targets.carbsG}g, Fat ${summary.fatG}/${profile.targets.fatG}g, Fiber ${summary.fiberG}/${profile.targets.fiberG}g`,
    `Water: ${summary.waterMl}/${profile.targets.waterMl} ml, Steps: ${summary.steps}/${profile.targets.stepsTarget}, Sleep: ${summary.sleepHours}h`,
  ].join('\n');

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setSending(true);
    setError('');
    setInput('');

    try {
      const res = await authFetch('/api/ai/coach', {
        method: 'POST',
        body: JSON.stringify({
          message: trimmed,
          history: messages.slice(-8).map((m) => ({ role: m.role, content: m.content })),
          contextSummary,
        }),
      });
      const data = (await res.json()) as { reply?: string; error?: string };
      if (res.status === 402) {
        onOpenUpgrade();
        setError(data.error || 'VitalPlate Pro is required to chat with the AI Coach.');
        setInput(trimmed);
        return;
      }
      if (!res.ok || !data.reply) {
        setError(data.error || 'Could not reach your coach right now.');
        setInput(trimmed);
        return;
      }
      onAppendExchange(trimmed, data.reply);
    } catch {
      setError('Network error while contacting your coach. Please try again.');
      setInput(trimmed);
    } finally {
      setSending(false);
    }
  };

  if (!subscription.isActive) {
    return (
      <div className="mx-auto max-w-2xl space-y-5 py-6">
        <div className="rounded-3xl border border-[#E3EBE7] bg-white p-7 text-center dark:border-[#1F2E28] dark:bg-[#131C19] sm:p-9">
          <SafeImage
            src="/src/assets/images/nutrition_coach_avatar_1797960595335.jpg"
            alt="AI Nutrition Coach"
            className="mx-auto h-16 w-16 rounded-full object-cover"
          />
          <div className="mx-auto mt-3 flex h-8 w-8 items-center justify-center rounded-full bg-[#E7F6F1] text-[#007B5F] dark:bg-[#163029] dark:text-[#34D8AE]">
            <Lock className="h-4 w-4" />
          </div>
          <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-[#111A17] dark:text-[#EEF4F1]">
            AI Nutrition Coach is a Pro feature
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#556660] dark:text-[#96ACA3]">
            Get tailored meal swaps, protein targets, and daily feedback based on your live calorie log. Upgrade to VitalPlate Pro starting at ₹149/month.
          </p>
          <button
            type="button"
            onClick={onOpenUpgrade}
            className="mt-6 inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[#009B77] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#008264]"
          >
            Upgrade to VitalPlate Pro
          </button>
          <p className="mt-3 text-xs text-[#697C75] dark:text-[#869C94]">
            Your calorie diary, macros, water, sleep, and workout trackers stay free.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 rounded-3xl border border-[#E3EBE7] bg-white p-5 dark:border-[#1F2E28] dark:bg-[#131C19] sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5">
          <SafeImage
            src="/src/assets/images/nutrition_coach_avatar_1797960595335.jpg"
            alt="AI Nutrition Coach"
            className="h-14 w-14 shrink-0 rounded-full object-cover"
          />
          <div>
            <h1 className="font-display text-xl font-bold text-[#111A17] dark:text-[#EEF4F1]">
              Nutrition Coach
            </h1>
            <p className="text-xs text-[#556660] dark:text-[#96ACA3]">
              Tailored to your live calorie &amp; macro log · General wellness guidance only
            </p>
          </div>
        </div>
        <div className="flex items-center gap-4 border-t border-[#EDF2EF] pt-3 font-mono text-xs tabular-nums sm:border-t-0 sm:pt-0 dark:border-[#1F2E28]">
          <div>
            <div className="text-[#5B6E67] dark:text-[#93A9A0]">Left today</div>
            <div className="text-sm font-semibold text-[#111A17] dark:text-[#EEF4F1]">
              {summary.remainingCalories} kcal
            </div>
          </div>
          <div>
            <div className="text-[#5B6E67] dark:text-[#93A9A0]">Protein</div>
            <div className="text-sm font-semibold text-[#007B5F] dark:text-[#34D8AE]">
              {summary.proteinG} / {profile.targets.proteinG}g
            </div>
          </div>
        </div>
      </div>

      {/* Quick Prompts */}
      <div className="flex gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible">
        {QUICK_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={sending}
            onClick={() => void sendMessage(prompt)}
            className="whitespace-nowrap shrink-0 rounded-xl border border-[#DCE5E0] bg-white px-3.5 py-2 text-xs font-medium text-[#2A3A34] transition-colors hover:border-[#009B77] hover:text-[#007B5F] disabled:opacity-60 dark:border-[#24342E] dark:bg-[#131C19] dark:text-[#CFE0D9] dark:hover:border-[#23D1A7]"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Conversation */}
      <div className="flex h-[52vh] min-h-[360px] flex-col overflow-hidden rounded-3xl border border-[#E3EBE7] bg-white dark:border-[#1F2E28] dark:bg-[#131C19]">
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {messages.length === 0 && !sending && (
            <div className="flex h-full flex-col items-center justify-center text-center px-4">
              <SafeImage
                src="/src/assets/images/nutrition_coach_avatar_1797960595335.jpg"
                alt="AI Nutrition Coach"
                className="h-14 w-14 rounded-full object-cover"
              />
              <h2 className="mt-3 font-display text-base font-semibold text-[#111A17] dark:text-[#EEF4F1]">
                No messages yet
              </h2>
              <p className="mt-1 max-w-sm text-xs leading-relaxed text-[#5B6E67] dark:text-[#93A9A0]">
                Ask a question below or pick a quick prompt above to get nutrition guidance tailored to your actual daily log.
              </p>
            </div>
          )}
          {messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={msg.id}
                className={`flex items-end gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                {!isUser && (
                  <SafeImage
                    src="/src/assets/images/nutrition_coach_avatar_1797960595335.jpg"
                    alt="Coach"
                    className="h-7 w-7 shrink-0 rounded-full object-cover"
                  />
                )}
                <div
                  className={`max-w-[82%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    isUser
                      ? 'bg-[#009B77] text-white'
                      : 'bg-[#F2F7F5] text-[#15211D] dark:bg-[#1A2923] dark:text-[#E4EFEA]'
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            );
          })}
          {sending && (
            <div className="flex items-center gap-2.5 text-sm text-[#556660] dark:text-[#96ACA3]">
              <Loader2 className="h-4 w-4 animate-spin text-[#009B77]" />
              Thinking through your daily log...
            </div>
          )}
          <div ref={endRef} />
        </div>

        {error && (
          <div
            role="alert"
            className="mx-4 mb-2 rounded-xl bg-[#FEF2F2] px-4 py-2.5 text-xs text-[#B91C1C] dark:bg-[#2F1616] dark:text-[#FCA5A5]"
          >
            {error}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage(input);
          }}
          className="flex items-center gap-2 border-t border-[#E3EBE7] p-3.5 dark:border-[#1F2E28]"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about meal swaps, protein ideas, or today's calories..."
            aria-label="Message your nutrition coach"
            className="h-11 flex-1 rounded-xl border border-[#DCE5E0] bg-[#F8FBFA] px-4 text-sm text-[#111A17] outline-none focus:border-[#009B77] dark:border-[#24342E] dark:bg-[#0F1714] dark:text-[#EEF4F1]"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            aria-label="Send message"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#009B77] text-white transition-colors hover:bg-[#008264] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>

      <p className="text-xs text-[#697C75] dark:text-[#869C94]">
        Not medical advice. For diabetes, thyroid, pregnancy, or clinical diet plans, consult a qualified doctor or registered dietitian.
      </p>
    </div>
  );
}
