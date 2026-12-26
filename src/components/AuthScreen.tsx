import { useState } from 'react';
import { Eye, EyeOff, Loader2, Moon, Sun } from 'lucide-react';
import {
  getFriendlyAuthError,
  registerWithEmail,
  resetPassword,
  signInWithEmail,
  signInWithGoogle,
} from '../lib/firebase.ts';
import type { ThemeMode } from '../nutrition/types.ts';
import { PWAInstallButton } from './PWAInstallButton.tsx';
import { SafeImage } from './SafeImage.tsx';

type AuthMode = 'login' | 'register' | 'reset';

interface AuthScreenProps {
  theme: ThemeMode;
  onToggleTheme: (theme: ThemeMode) => void;
}

export function AuthScreen({ theme, onToggleTheme }: AuthScreenProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError('');
    setNotice('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Enter a valid email address.');
      return;
    }

    if (mode === 'reset') {
      setSubmitting(true);
      try {
        await resetPassword(trimmedEmail);
        setNotice(`Password reset link sent to ${trimmedEmail}. Check your inbox or spam folder.`);
      } catch (err) {
        setError(getFriendlyAuthError(err));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (mode === 'register') {
      if (name.trim().length < 2) {
        setError('Enter your name so we can personalize your diary.');
        return;
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }

      setSubmitting(true);
      try {
        await registerWithEmail(name.trim(), trimmedEmail, password);
      } catch (err) {
        setError(getFriendlyAuthError(err));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!password) {
      setError('Enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      await signInWithEmail(trimmedEmail, password);
    } catch (err) {
      setError(getFriendlyAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setError('');
    setNotice('');
    setGoogleLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(getFriendlyAuthError(err));
    } finally {
      setGoogleLoading(false);
    }
  };

  const busy = submitting || googleLoading;

  return (
    <div className="min-h-screen bg-[#F6F9F8] text-[#111A17] dark:bg-[#0C1210] dark:text-[#EEF4F1]">
      <header className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
        <span className="font-display text-xl font-bold tracking-tight text-[#008767] dark:text-[#28D4AA]">
          VitalPlate
        </span>
        <div className="flex items-center gap-2">
          <PWAInstallButton compact />
          <button
            type="button"
            onClick={() => onToggleTheme(theme === 'dark' ? 'light' : 'dark')}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#DCE5E0] bg-white px-3.5 text-xs font-medium text-[#2A3A34] transition-colors hover:border-[#009B77] dark:border-[#24342E] dark:bg-[#131C19] dark:text-[#DFEAE5]"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="h-4 w-4 text-[#F5AE46]" />
                Light
              </>
            ) : (
              <>
                <Moon className="h-4 w-4 text-[#4F46E5]" />
                Dark
              </>
            )}
          </button>
        </div>
      </header>

      <main className="mx-auto flex max-w-5xl items-center px-4 pt-4 pb-12 sm:px-6 lg:min-h-[calc(100vh-5rem)] lg:py-8">
        <div className="grid w-full items-stretch overflow-hidden rounded-3xl border border-[#E3EBE7] bg-white shadow-xs dark:border-[#1F2E28] dark:bg-[#131C19] lg:grid-cols-[1.05fr_1fr]">
          {/* Left Hero Column */}
          <div className="relative hidden min-h-[540px] overflow-hidden bg-[#0F241D] lg:block">
            <SafeImage
              src="/src/assets/images/indian_thali_meal_1797960590240.jpg"
              alt="Balanced Indian thali with dal, roti, paneer, rice, and fresh salad"
              className="h-full w-full object-cover"
              fallbackLabel="VitalPlate"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#091511]/92 via-[#091511]/45 to-[#091511]/10" />
            <div className="absolute inset-x-0 bottom-0 p-8 text-white">
              <p className="text-xs font-medium tracking-wide text-[#9FEAD6] uppercase">
                Private Nutrition &amp; Wellness Diary
              </p>
              <h1 className="mt-2 font-display text-3xl font-bold leading-tight tracking-tight">
                Track every meal, macro, and habit with zero guesswork.
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-white/80">
                Sign in to log Indian and global dishes, snap meals with AI calorie estimates, monitor water, sleep, and workouts, and keep everything securely synced to your account.
              </p>
            </div>
          </div>

          {/* Right Auth Form Column */}
          <div className="flex flex-col justify-center p-6 sm:p-8 lg:p-10">
            <div className="mb-6 lg:hidden">
              <h1 className="font-display text-2xl font-bold tracking-tight text-[#111A17] dark:text-[#EEF4F1]">
                {mode === 'login'
                  ? 'Welcome back'
                  : mode === 'register'
                    ? 'Create your account'
                    : 'Reset your password'}
              </h1>
              <p className="mt-1 text-sm text-[#556660] dark:text-[#96ACA3]">
                Your meals, trackers, and goals stay privately synced to your account.
              </p>
            </div>

            <div className="mb-6 hidden lg:block">
              <h2 className="font-display text-2xl font-bold tracking-tight text-[#111A17] dark:text-[#EEF4F1]">
                {mode === 'login'
                  ? 'Sign in to VitalPlate'
                  : mode === 'register'
                    ? 'Create your account'
                    : 'Reset your password'}
              </h2>
              <p className="mt-1 text-sm text-[#556660] dark:text-[#96ACA3]">
                {mode === 'login'
                  ? 'Continue to your personal nutrition diary.'
                  : mode === 'register'
                    ? 'Start fresh with your own private meal and fitness log.'
                    : 'Enter your account email and we will send a reset link.'}
              </p>
            </div>

            {/* Mode Tabs */}
            {mode !== 'reset' && (
              <div
                role="tablist"
                aria-label="Authentication mode"
                className="mb-6 grid grid-cols-2 rounded-xl bg-[#F1F5F3] p-1 dark:bg-[#0F1714]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'login'}
                  onClick={() => switchMode('login')}
                  className={`h-10 rounded-lg text-sm font-semibold transition-colors ${
                    mode === 'login'
                      ? 'bg-white text-[#111A17] shadow-xs dark:bg-[#1A2923] dark:text-[#EEF4F1]'
                      : 'text-[#556660] hover:text-[#111A17] dark:text-[#96ACA3] dark:hover:text-[#EEF4F1]'
                  }`}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'register'}
                  onClick={() => switchMode('register')}
                  className={`h-10 rounded-lg text-sm font-semibold transition-colors ${
                    mode === 'register'
                      ? 'bg-white text-[#111A17] shadow-xs dark:bg-[#1A2923] dark:text-[#EEF4F1]'
                      : 'text-[#556660] hover:text-[#111A17] dark:text-[#96ACA3] dark:hover:text-[#EEF4F1]'
                  }`}
                >
                  Create account
                </button>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {mode === 'register' && (
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#4A5C55] dark:text-[#9CB0A8]">
                    Full name
                  </span>
                  <input
                    type="text"
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Priya Sharma"
                    className="h-11 w-full rounded-xl border border-[#DCE5E0] bg-[#F8FBFA] px-3.5 text-sm text-[#111A17] outline-none focus:border-[#009B77] dark:border-[#24342E] dark:bg-[#0F1714] dark:text-[#EEF4F1]"
                  />
                </label>
              )}

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#4A5C55] dark:text-[#9CB0A8]">
                  Email address
                </span>
                <input
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="h-11 w-full rounded-xl border border-[#DCE5E0] bg-[#F8FBFA] px-3.5 text-sm text-[#111A17] outline-none focus:border-[#009B77] dark:border-[#24342E] dark:bg-[#0F1714] dark:text-[#EEF4F1]"
                />
              </label>

              {mode !== 'reset' && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="auth-password"
                      className="text-xs font-medium text-[#4A5C55] dark:text-[#9CB0A8]"
                    >
                      Password
                    </label>
                    {mode === 'login' && (
                      <button
                        type="button"
                        onClick={() => switchMode('reset')}
                        className="text-xs font-medium text-[#007B5F] hover:underline dark:text-[#34D8AE]"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={mode === 'register' ? 'At least 6 characters' : 'Enter your password'}
                      className="h-11 w-full rounded-xl border border-[#DCE5E0] bg-[#F8FBFA] pr-11 pl-3.5 text-sm text-[#111A17] outline-none focus:border-[#009B77] dark:border-[#24342E] dark:bg-[#0F1714] dark:text-[#EEF4F1]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute top-0 right-0 flex h-11 w-11 items-center justify-center text-[#60736C] hover:text-[#111A17] dark:text-[#96ACA3] dark:hover:text-[#EEF4F1]"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              )}

              {mode === 'register' && (
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#4A5C55] dark:text-[#9CB0A8]">
                    Confirm password
                  </span>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your password"
                    className="h-11 w-full rounded-xl border border-[#DCE5E0] bg-[#F8FBFA] px-3.5 text-sm text-[#111A17] outline-none focus:border-[#009B77] dark:border-[#24342E] dark:bg-[#0F1714] dark:text-[#EEF4F1]"
                  />
                </label>
              )}

              {error && (
                <div
                  role="alert"
                  className="rounded-xl bg-[#FEF2F2] px-4 py-3 text-xs leading-relaxed text-[#B91C1C] dark:bg-[#2F1616] dark:text-[#FCA5A5]"
                >
                  {error}
                </div>
              )}

              {notice && (
                <div
                  role="status"
                  className="rounded-xl bg-[#EDF8F4] px-4 py-3 text-xs leading-relaxed text-[#006951] dark:bg-[#142D26] dark:text-[#88E6CA]"
                >
                  {notice}
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#009B77] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#008264] disabled:cursor-not-allowed disabled:opacity-65"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                {mode === 'login'
                  ? 'Sign in'
                  : mode === 'register'
                    ? 'Create account'
                    : 'Send reset link'}
              </button>
            </form>

            {mode === 'reset' ? (
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="mt-5 text-center text-xs font-medium text-[#007B5F] hover:underline dark:text-[#34D8AE]"
              >
                Back to sign in
              </button>
            ) : (
              <>
                <div className="my-5 flex items-center gap-3 text-xs text-[#6B7E77] dark:text-[#8BA098]">
                  <span className="h-px flex-1 bg-[#E3EBE7] dark:bg-[#1F2E28]" />
                  <span>or</span>
                  <span className="h-px flex-1 bg-[#E3EBE7] dark:bg-[#1F2E28]" />
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleGoogle()}
                  className="flex h-11 w-full items-center justify-center gap-2.5 rounded-xl border border-[#DCE5E0] bg-white px-4 text-sm font-semibold text-[#111A17] transition-colors hover:bg-[#F5F8F7] disabled:cursor-not-allowed disabled:opacity-65 dark:border-[#24342E] dark:bg-[#0F1714] dark:text-[#EEF4F1] dark:hover:bg-[#192621]"
                >
                  {googleLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                      />
                    </svg>
                  )}
                  Continue with Google
                </button>
              </>
            )}

            <p className="mt-6 text-center text-[11px] leading-relaxed text-[#697C75] dark:text-[#869C94]">
              New accounts start with an empty diary—no sample entries or prefilled logs.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
