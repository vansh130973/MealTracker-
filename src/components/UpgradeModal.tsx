import { useState } from 'react';
import { Check, Loader2, Lock, ShieldCheck, X } from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type { HealthAppState, SubscriptionStatus } from '../nutrition/types.ts';

interface RazorpayHandlerResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayInstance {
  open: () => void;
  on: (event: string, handler: (res: { error?: { description?: string } }) => void) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

interface UpgradeModalProps {
  isOpen: boolean;
  subscription: SubscriptionStatus;
  userName: string;
  userEmail: string;
  onClose: () => void;
  onActivated: (nextState: HealthAppState) => void;
}

const PLANS = [
  {
    id: 'pro_monthly' as const,
    title: 'Monthly',
    price: '₹149',
    period: '/ month',
    note: 'Flexible 30-day access',
  },
  {
    id: 'pro_semiannual' as const,
    title: '6 Months',
    price: '₹699',
    period: '/ 6 mo',
    note: 'Save 22% · ~₹117/mo',
    badge: 'Popular',
  },
  {
    id: 'pro_yearly' as const,
    title: 'Annual',
    price: '₹1,199',
    period: '/ year',
    note: 'Save 33% · ~₹100/mo',
    badge: 'Best value',
  },
];

function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);

  return new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.Razorpay)), { once: true });
      existing.addEventListener('error', () => resolve(false), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });
}

export function UpgradeModal({
  isOpen,
  subscription,
  userName,
  userEmail,
  onClose,
  onActivated,
}: UpgradeModalProps) {
  const [selectedPlan, setSelectedPlan] = useState<'pro_monthly' | 'pro_semiannual' | 'pro_yearly'>('pro_yearly');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleCheckout = async () => {
    setError('');
    setLoading(true);

    try {
      const orderRes = await authFetch('/api/billing/create-order', {
        method: 'POST',
        body: JSON.stringify({ planId: selectedPlan }),
      });
      const orderData = (await orderRes.json().catch(() => ({}))) as {
        orderId?: string;
        amountPaise?: number;
        currency?: string;
        keyId?: string;
        plan?: { name: string; billingLabel: string };
        error?: string;
      };

      if (!orderRes.ok || !orderData.orderId || !orderData.keyId) {
        setError(orderData.error || 'Could not start checkout right now.');
        setLoading(false);
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        setError('Could not load Razorpay Checkout. Check your internet connection and retry.');
        setLoading(false);
        return;
      }

      const rzp = new window.Razorpay({
        key: orderData.keyId,
        amount: orderData.amountPaise,
        currency: orderData.currency || 'INR',
        name: 'VitalPlate',
        description: orderData.plan?.name || 'VitalPlate Pro',
        order_id: orderData.orderId,
        prefill: {
          name: userName,
          email: userEmail,
        },
        theme: {
          color: '#009B77',
        },
        modal: {
          ondismiss: () => {
            setLoading(false);
            setError('Payment cancelled. No charge was made.');
          },
        },
        handler: (response: RazorpayHandlerResponse) => {
          void (async () => {
            try {
              const verifyRes = await authFetch('/api/billing/verify', {
                method: 'POST',
                body: JSON.stringify({
                  razorpay_order_id: response.razorpay_order_id,
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_signature: response.razorpay_signature,
                }),
              });
              const verifyData = (await verifyRes.json().catch(() => ({}))) as {
                state?: HealthAppState;
                error?: string;
              };
              if (!verifyRes.ok || !verifyData.state) {
                setError(
                  verifyData.error ||
                    'Payment received, but verification failed. Contact support with your payment ID.'
                );
                return;
              }
              onActivated(verifyData.state);
              onClose();
            } catch {
              setError('Network error while confirming payment. Please refresh in a moment.');
            } finally {
              setLoading(false);
            }
          })();
        },
      });

      rzp.on('payment.failed', (failure) => {
        setError(failure.error?.description || 'Payment failed or was cancelled.');
        setLoading(false);
      });

      rzp.open();
    } catch {
      setError('Network error while initializing payment. Please try again.');
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="upgrade-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
    >
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-[#DCE5E0] bg-white p-6 shadow-2xl dark:border-[#24342E] dark:bg-[#131C19] sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold tracking-wide text-[#007B5F] uppercase dark:text-[#34D8AE]">
              VitalPlate Pro
            </p>
            <h2
              id="upgrade-modal-title"
              className="mt-1 font-display text-2xl font-bold tracking-tight text-[#111A17] dark:text-[#EEF4F1]"
            >
              Unlock AI Snap, Meals &amp; Coach
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close upgrade dialog"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#556660] hover:bg-[#F1F5F3] dark:text-[#96ACA3] dark:hover:bg-[#1C2A24]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-2 text-sm leading-relaxed text-[#556660] dark:text-[#96ACA3]">
          Core calorie diary, Indian food database, water, sleep, steps, and weight trackers stay free. Upgrade to unlock AI meal photo analysis, full step-by-step recipes across all 8 categories, and personalized coaching.
        </p>

        <ul className="mt-5 space-y-2.5 text-sm text-[#1F2E29] dark:text-[#DFEAE5]">
          {[
            'Snap meal photos or type dishes for instant macro & calorie estimates',
            'Full Pro Meals & Recipes library across all 8 food categories with cooking steps',
            'Chat with your AI Nutrition Coach tailored to your live daily log',
            'Meal swap ideas, protein guidance, and saved conversation history',
            'Works seamlessly across web and your VitalPlate mobile app',
          ].map((item) => (
            <li key={item} className="flex items-start gap-2.5">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#009B77]" />
              <span>{item}</span>
            </li>
          ))}
        </ul>

        {/* Plan Selector */}
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          {PLANS.map((plan) => {
            const active = selectedPlan === plan.id;
            return (
              <button
                key={plan.id}
                type="button"
                onClick={() => {
                  setSelectedPlan(plan.id);
                  setError('');
                }}
                className={`flex flex-col rounded-2xl border p-4 text-left transition-colors ${
                  active
                    ? 'border-[#009B77] bg-[#F0F9F6] dark:border-[#28D4AA] dark:bg-[#142D26]'
                    : 'border-[#DCE5E0] bg-white hover:border-[#B6CBC2] dark:border-[#24342E] dark:bg-[#0F1714]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[#111A17] dark:text-[#EEF4F1]">
                    {plan.title}
                  </span>
                  {plan.badge && (
                    <span className="text-[11px] font-semibold text-[#007B5F] dark:text-[#34D8AE]">
                      {plan.badge}
                    </span>
                  )}
                </div>
                <div className="mt-2 flex items-baseline gap-1">
                  <span className="font-mono text-2xl font-bold tabular-nums text-[#111A17] dark:text-[#EEF4F1]">
                    {plan.price}
                  </span>
                  <span className="text-xs text-[#5B6E67] dark:text-[#93A9A0]">{plan.period}</span>
                </div>
                <span className="mt-1 text-xs text-[#5B6E67] dark:text-[#93A9A0]">{plan.note}</span>
              </button>
            );
          })}
        </div>

        {!subscription.paymentsConfigured && (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-[#FEF9EC] px-4 py-3 text-xs leading-relaxed text-[#92400E] dark:bg-[#2B2212] dark:text-[#FCD34D]">
            <Lock className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Live payments require <code className="font-mono">RAZORPAY_KEY_ID</code> and{' '}
              <code className="font-mono">RAZORPAY_KEY_SECRET</code> configured in Settings → Secrets.
            </span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-xl bg-[#FEF2F2] px-4 py-3 text-xs leading-relaxed text-[#B91C1C] dark:bg-[#2F1616] dark:text-[#FCA5A5]"
          >
            {error}
          </div>
        )}

        <button
          type="button"
          disabled={loading}
          onClick={() => void handleCheckout()}
          className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#009B77] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#008264] disabled:cursor-not-allowed disabled:opacity-65"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Opening secure checkout...
            </>
          ) : (
            `Pay ${PLANS.find((p) => p.id === selectedPlan)?.price ?? '₹1,199'} with Razorpay`
          )}
        </button>

        <div className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-[#697C75] dark:text-[#869C94]">
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>UPI, cards, wallets &amp; netbanking · Verified securely on the server</span>
        </div>
      </div>
    </div>
  );
}
