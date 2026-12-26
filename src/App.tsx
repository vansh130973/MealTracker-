import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { BarChart3, Camera, ChefHat, Home, Loader2, Lock, LogOut, MessageCircle, Plus, Shield, UserRound } from 'lucide-react';
import { auth, authFetch, logOut } from './lib/firebase.ts';
import {
  buildWeeklyCalorieSeries,
  calculateDailySummary,
  calculateStreakDays,
  scaleFoodMacros,
  toDateKey,
} from './nutrition/rules.ts';
import type {
  FoodCatalogItem,
  HealthAppState,
  HealthProfile,
  MealSlot,
  NavTab,
  SleepQuality,
  SnapAnalysisResult,
  ThemeMode,
  UiSettings,
} from './nutrition/types.ts';
import { AuthScreen } from './components/AuthScreen.tsx';
import { HomeView } from './components/HomeView.tsx';
import { SnapView } from './components/SnapView.tsx';
import { TrackersView } from './components/TrackersView.tsx';
import { CoachView } from './components/CoachView.tsx';
import { ProfileView } from './components/ProfileView.tsx';
import { FoodSearchModal } from './components/FoodSearchModal.tsx';
import { UpgradeModal } from './components/UpgradeModal.tsx';
import { AdminView } from './components/AdminView.tsx';
import { ProMealsView } from './components/ProMealsView.tsx';
import { FOOD_CATALOG } from './nutrition/foods.ts';

const THEME_STORAGE_KEY = 'vitalplate_theme';

function loadSavedTheme(): ThemeMode {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

const NAV_ITEMS: Array<{ key: NavTab; label: string; mobileLabel: string; icon: typeof Home }> = [
  { key: 'home', label: 'Home', mobileLabel: 'Home', icon: Home },
  { key: 'snap', label: 'Snap', mobileLabel: 'Snap', icon: Camera },
  { key: 'meals', label: 'Meals', mobileLabel: 'Meals', icon: ChefHat },
  { key: 'trackers', label: 'Trackers', mobileLabel: 'Track', icon: BarChart3 },
  { key: 'coach', label: 'Coach', mobileLabel: 'Coach', icon: MessageCircle },
  { key: 'profile', label: 'Profile', mobileLabel: 'Profile', icon: UserRound },
];

const isProLockedTab = (tabKey: NavTab): tabKey is 'snap' | 'meals' | 'coach' =>
  tabKey === 'snap' || tabKey === 'meals' || tabKey === 'coach';

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => loadSavedTheme());
  const [state, setState] = useState<HealthAppState | null>(null);
  const [tab, setTab] = useState<NavTab>('home');
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [cloudError, setCloudError] = useState('');

  const [foodModalOpen, setFoodModalOpen] = useState(false);
  const [foodModalSlot, setFoodModalSlot] = useState<MealSlot>('lunch');
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [pendingProTab, setPendingProTab] = useState<'snap' | 'meals' | 'coach' | null>(null);
  const didInitialRedirectRef = useRef(false);
  const [toast, setToast] = useState<string | null>(null);
  const [catalogFoods, setCatalogFoods] = useState<FoodCatalogItem[]>(FOOD_CATALOG);
  const [uiSettings, setUiSettings] = useState<UiSettings>({
    brandName: 'VitalPlate',
    primaryColor: '#009B77',
    announcementText: '',
    announcementEnabled: false,
    heroTagline: 'Good day',
    showQuickWater: true,
    showQuickSteps: true,
    showCoachCard: true,
    defaultTheme: 'light',
    paywallEnabled: true,
    maintenanceMode: false,
  });

  const today = toDateKey();

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 2800);
  }, []);

  // Sync Tailwind v4 class-based dark mode on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const loadUiConfig = useCallback(async () => {
    try {
      const res = await fetch('/api/config/ui');
      if (!res.ok) return;
      const data = (await res.json()) as {
        uiSettings?: UiSettings;
        foods?: FoodCatalogItem[];
      };
      if (data.uiSettings) {
        setUiSettings(data.uiSettings);
      }
      if (Array.isArray(data.foods) && data.foods.length > 0) {
        setCatalogFoods(data.foods);
      }
    } catch {
      // Fall back to defaults safely
    }
  }, []);

  useEffect(() => {
    void loadUiConfig();
  }, [loadUiConfig]);

  useEffect(() => {
    const safeHex = /^#[0-9a-fA-F]{6}$/.test(uiSettings.primaryColor)
      ? uiSettings.primaryColor
      : '#009B77';
    document.documentElement.style.setProperty('--vp-brand', safeHex);
    if (uiSettings.brandName.trim()) {
      document.title = `${uiSettings.brandName.trim()} — Calorie Counter, Meal Snap & Nutrition Coach`;
    }
  }, [uiSettings.primaryColor, uiSettings.brandName]);

  const loadCloudState = useCallback(async () => {
    setCloudLoading(true);
    setCloudError('');
    try {
      const res = await authFetch('/api/me');
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'Could not load your account data.');
      }
      const data = (await res.json()) as { state: HealthAppState };
      setState(data.state);
      setTheme(data.state.profile.theme === 'dark' ? 'dark' : 'light');
      if (!didInitialRedirectRef.current) {
        didInitialRedirectRef.current = true;
        if (data.state.role === 'admin' || data.state.isAdmin) {
          setTab('admin');
        } else {
          setTab('home');
        }
      }
    } catch (err) {
      setCloudError(err instanceof Error ? err.message : 'Failed to connect to the server.');
    } finally {
      setCloudLoading(false);
    }
  }, []);

  // Listen to Firebase Auth state & load Cloud SQL state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        didInitialRedirectRef.current = false;
        setState(null);
        setCloudError('');
        setCloudLoading(false);
        setTab('home');
        return;
      }
      void loadCloudState();
    });
    return () => unsub();
  }, [loadCloudState]);

  const isAdmin = state?.role === 'admin' || (state?.isAdmin ?? false);
  const isPro = state?.subscription.isActive ?? false;
  const canUseAiFeatures = isPro || isAdmin || !uiSettings.paywallEnabled;

  const navigateToTab = useCallback(
    (nextTab: NavTab) => {
      if (isProLockedTab(nextTab) && !canUseAiFeatures) {
        setPendingProTab(nextTab);
        setUpgradeOpen(true);
        return;
      }
      if (nextTab === 'admin' && !isAdmin) {
        return;
      }
      setPendingProTab(null);
      setTab(nextTab);
    },
    [canUseAiFeatures, isAdmin]
  );

  useEffect(() => {
    if (!state) return;
    if (!canUseAiFeatures && isProLockedTab(tab)) {
      setTab('home');
    }
    if (!isAdmin && tab === 'admin') {
      setTab('home');
    }
  }, [state, canUseAiFeatures, isAdmin, tab]);

  const summary = useMemo(() => {
    if (!state) return null;
    return calculateDailySummary(
      {
        meals: state.meals,
        waterLogs: state.waterLogs,
        sleepLogs: state.sleepLogs,
        activities: state.activities,
        calorieTarget: state.profile.targets.calories,
      },
      today
    );
  }, [state, today]);

  const weeklySeries = useMemo(() => {
    if (!state) return [];
    return buildWeeklyCalorieSeries(
      state.meals,
      state.activities,
      state.profile.targets.calories,
      7
    );
  }, [state]);

  const streakDays = useMemo(() => (state ? calculateStreakDays(state.meals) : 0), [state]);

  const todayActivities = useMemo(
    () => (state ? state.activities.filter((a) => a.date === today) : []),
    [state, today]
  );

  const openFoodModal = (slot: MealSlot) => {
    setFoodModalSlot(slot);
    setFoodModalOpen(true);
  };

  const handleAddFood = async ({
    slot,
    item,
    quantity,
  }: {
    slot: MealSlot;
    item: FoodCatalogItem;
    quantity: number;
  }) => {
    const scaled = scaleFoodMacros(item, quantity);
    const entry = {
      id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      date: today,
      slot,
      name: item.name,
      servingLabel: item.servingLabel,
      quantity,
      ...scaled,
      source: 'catalog' as const,
      createdAt: new Date().toISOString(),
    };

    try {
      const res = await authFetch('/api/me/meals', {
        method: 'POST',
        body: JSON.stringify({ items: [entry] }),
      });
      if (!res.ok) {
        showToast('Could not save meal.');
        return;
      }
      const data = (await res.json()) as { state: HealthAppState };
      setState(data.state);
      showToast(`Added ${item.name} (+${scaled.calories} kcal)`);
    } catch {
      showToast('Could not save meal.');
    }
  };

  const handleAddCustomMeal = async (payload: {
    slot: MealSlot;
    name: string;
    servingLabel: string;
    calories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    fiberG: number;
  }) => {
    const entry = {
      id: `c-${Date.now()}`,
      date: today,
      ...payload,
      quantity: 1,
      source: 'custom' as const,
      createdAt: new Date().toISOString(),
    };

    try {
      const res = await authFetch('/api/me/meals', {
        method: 'POST',
        body: JSON.stringify({ items: [entry] }),
      });
      if (!res.ok) {
        showToast('Could not save custom meal.');
        return;
      }
      const data = (await res.json()) as { state: HealthAppState };
      setState(data.state);
      showToast(`Saved ${payload.name} (+${payload.calories} kcal)`);
    } catch {
      showToast('Could not save custom meal.');
    }
  };

  const handleSaveSnapMeal = async ({
    slot,
    analysis,
  }: {
    slot: MealSlot;
    analysis: SnapAnalysisResult;
  }) => {
    const items = analysis.items.map((dish, idx) => ({
      id: `snap-${Date.now()}-${idx}`,
      date: today,
      slot,
      name: dish.name,
      servingLabel: dish.servingLabel,
      quantity: 1,
      calories: dish.calories,
      proteinG: dish.proteinG,
      carbsG: dish.carbsG,
      fatG: dish.fatG,
      fiberG: dish.fiberG,
      source: 'snap' as const,
      healthScore: analysis.healthScore,
      createdAt: new Date().toISOString(),
    }));

    try {
      const res = await authFetch('/api/me/meals', {
        method: 'POST',
        body: JSON.stringify({ items }),
      });
      if (!res.ok) {
        showToast('Could not save snapped meal.');
        return;
      }
      const data = (await res.json()) as { state: HealthAppState };
      setState(data.state);
      showToast(`Logged ${analysis.mealTitle}`);
      setTab('home');
    } catch {
      showToast('Could not save snapped meal.');
    }
  };

  const handleDeleteMeal = async (mealId: string) => {
    try {
      const res = await authFetch(`/api/me/meals/${mealId}`, { method: 'DELETE' });
      if (!res.ok) {
        showToast('Could not remove meal.');
        return;
      }
      const data = (await res.json()) as { state: HealthAppState };
      setState(data.state);
      showToast('Meal removed');
    } catch {
      showToast('Could not remove meal.');
    }
  };

  const handleLogWater = async (amountMl: number) => {
    try {
      const res = await authFetch('/api/me/water', {
        method: 'POST',
        body: JSON.stringify({ date: today, amountMl }),
      });
      if (!res.ok) {
        showToast('Could not log water.');
        return;
      }
      const data = (await res.json()) as { state: HealthAppState };
      setState(data.state);
      showToast(`+${amountMl} ml water logged`);
    } catch {
      showToast('Could not log water.');
    }
  };

  const handleQuickSteps = async (steps: number) => {
    const caloriesBurned = Math.round(steps * 0.038);
    await handleLogActivity({
      activityType: 'steps',
      name: 'Walking steps',
      durationMin: Math.max(5, Math.round(steps / 100)),
      caloriesBurned,
      stepsAdded: steps,
    });
  };

  const handleLogActivity = async (payload: {
    activityType: string;
    name: string;
    durationMin: number;
    caloriesBurned: number;
    stepsAdded: number;
  }) => {
    try {
      const res = await authFetch('/api/me/activities', {
        method: 'POST',
        body: JSON.stringify({ date: today, ...payload }),
      });
      if (!res.ok) {
        showToast('Could not save activity.');
        return;
      }
      const data = (await res.json()) as { state: HealthAppState };
      setState(data.state);
      showToast(`Logged ${payload.name} (-${payload.caloriesBurned} kcal)`);
    } catch {
      showToast('Could not save activity.');
    }
  };

  const handleDeleteActivity = async (id: string) => {
    try {
      const res = await authFetch(`/api/me/activities/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        showToast('Could not remove activity.');
        return;
      }
      const data = (await res.json()) as { state: HealthAppState };
      setState(data.state);
      showToast('Activity removed');
    } catch {
      showToast('Could not remove activity.');
    }
  };

  const handleLogSleep = async (hours: number, quality: SleepQuality) => {
    try {
      const res = await authFetch('/api/me/sleep', {
        method: 'POST',
        body: JSON.stringify({ date: today, hours, quality }),
      });
      if (!res.ok) {
        showToast('Could not log sleep.');
        return;
      }
      const data = (await res.json()) as { state: HealthAppState };
      setState(data.state);
      showToast(`Sleep logged (${hours}h)`);
    } catch {
      showToast('Could not log sleep.');
    }
  };

  const handleLogWeight = async (weightKg: number, note: string) => {
    try {
      const res = await authFetch('/api/me/weight', {
        method: 'POST',
        body: JSON.stringify({ date: today, weightKg, note }),
      });
      if (!res.ok) {
        showToast('Could not save weight.');
        return;
      }
      const data = (await res.json()) as { state: HealthAppState };
      setState(data.state);
      showToast(`Weight saved (${weightKg.toFixed(1)} kg)`);
    } catch {
      showToast('Could not save weight.');
    }
  };

  const handleAppendCoach = async (userContent: string, assistantContent: string) => {
    try {
      const res = await authFetch('/api/me/coach', {
        method: 'POST',
        body: JSON.stringify({ userContent, assistantContent }),
      });
      if (!res.ok) {
        showToast('Could not save coach reply.');
        return;
      }
      const data = (await res.json()) as { state: HealthAppState };
      setState(data.state);
    } catch {
      showToast('Could not save coach reply.');
    }
  };

  const handleSaveProfile = async (
    next: Omit<HealthProfile, 'email' | 'targets' | 'onboarded'>
  ) => {
    try {
      const res = await authFetch('/api/me/profile', {
        method: 'PUT',
        body: JSON.stringify({ ...next, theme }),
      });
      if (!res.ok) {
        showToast('Could not update profile.');
        return;
      }
      const data = (await res.json()) as { state: HealthAppState };
      setState(data.state);
      showToast(`Daily budget updated to ${data.state.profile.targets.calories} kcal`);
    } catch {
      showToast('Could not update profile.');
    }
  };

  const handleToggleTheme = (nextTheme: ThemeMode) => {
    setTheme(nextTheme);
    if (!state) return;
    setState((prev) => (prev ? { ...prev, profile: { ...prev.profile, theme: nextTheme } } : prev));
    const { name, age, gender, heightCm, weightKg, targetWeightKg, activityLevel, goal, dietPreference } =
      state.profile;
    void authFetch('/api/me/profile', {
      method: 'PUT',
      body: JSON.stringify({
        name,
        age,
        gender,
        heightCm,
        weightKg,
        targetWeightKg,
        activityLevel,
        goal,
        dietPreference,
        theme: nextTheme,
      }),
    }).catch(() => {
      // theme stays applied locally even if offline
    });
  };

  const handleSignOut = async () => {
    await logOut();
    didInitialRedirectRef.current = false;
    setState(null);
    setTab('home');
  };

  // Loading state before Firebase Auth resolves or initial profile fetch finishes
  if (!authReady || (user && cloudLoading && !state)) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F6F9F8] px-4 text-[#111A17] dark:bg-[#0C1210] dark:text-[#EEF4F1]">
        <Loader2 className="h-7 w-7 animate-spin text-[#009B77]" />
        <p className="mt-3 text-sm font-medium text-[#556660] dark:text-[#96ACA3]">
          {authReady ? 'Loading your diary...' : 'Checking your session...'}
        </p>
      </div>
    );
  }

  // Signed-out gate: single login flow (role checked in PostgreSQL after sign-in)
  if (!user) {
    return <AuthScreen theme={theme} onToggleTheme={handleToggleTheme} />;
  }

  // Cloud fetch error state (never fall back to dummy data)
  if (!state || !summary) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F6F9F8] px-4 text-center text-[#111A17] dark:bg-[#0C1210] dark:text-[#EEF4F1]">
        <div className="w-full max-w-md rounded-3xl border border-[#E3EBE7] bg-white p-7 dark:border-[#1F2E28] dark:bg-[#131C19]">
          <h1 className="font-display text-xl font-bold">Could not load your account</h1>
          <p className="mt-2 text-sm text-[#556660] dark:text-[#96ACA3]">
            {cloudError || 'Please check your connection and try again.'}
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => void loadCloudState()}
              className="h-11 rounded-xl bg-[#009B77] px-5 text-sm font-semibold text-white hover:bg-[#008264]"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="h-11 rounded-xl border border-[#DCE5E0] px-5 text-sm font-semibold text-[#3B4C45] hover:bg-[#F3F7F5] dark:border-[#24342E] dark:text-[#B4C6BF] dark:hover:bg-[#1B2823]"
            >
              Sign out
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (uiSettings.maintenanceMode && !isAdmin) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F6F9F8] px-4 text-center text-[#111A17] dark:bg-[#0C1210] dark:text-[#EEF4F1]">
        <div className="w-full max-w-md rounded-3xl border border-[#E3EBE7] bg-white p-8 dark:border-[#1F2E28] dark:bg-[#131C19]">
          <h1 className="font-display text-2xl font-bold">{uiSettings.brandName} is updating</h1>
          <p className="mt-2 text-sm text-[#556660] dark:text-[#96ACA3]">
            We&apos;re making a few quick improvements. Please check back in a few minutes.
          </p>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="mt-6 h-10 rounded-xl border border-[#DCE5E0] px-5 text-sm font-semibold text-[#3B4C45] hover:bg-[#F3F7F5] dark:border-[#24342E] dark:text-[#B4C6BF]"
          >
            Sign out
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F6F9F8] text-[#111A17] dark:bg-[#0C1210] dark:text-[#EEF4F1]">
      {/* Strict 3-zone Top Bar (compact h-14 on mobile, spacious h-16 on desktop) */}
      <header className="sticky top-0 z-30 border-b border-[#E3EBE7] bg-white/90 backdrop-blur-md dark:border-[#1D2B25] dark:bg-[#0E1613]/90">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 md:h-16 md:gap-8">
          <button
            type="button"
            onClick={() => setTab(isAdmin && tab === 'admin' ? 'admin' : 'home')}
            className="font-display text-xl font-bold tracking-tight whitespace-nowrap shrink-0"
            style={{ color: 'var(--vp-brand, #008767)' }}
          >
            {uiSettings.brandName}
          </button>

          <nav className="hidden items-center gap-6 md:flex" aria-label="Primary navigation">
            {(!isAdmin || tab !== 'admin') &&
              NAV_ITEMS.map((item) => {
              const active = tab === item.key;
              const locked = isProLockedTab(item.key) && !canUseAiFeatures;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => navigateToTab(item.key)}
                  aria-label={locked ? `${item.label} (VitalPlate Pro required)` : item.label}
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 border-b-2 py-5 text-sm font-medium transition-colors ${
                    active
                      ? 'border-[var(--vp-brand,#009B77)] text-[#111A17] dark:text-[#EEF4F1]'
                      : 'border-transparent text-[#556660] hover:text-[#111A17] dark:text-[#96ACA3] dark:hover:text-[#EEF4F1]'
                  }`}
                >
                  {item.label}
                  {locked && <Lock className="h-3.5 w-3.5 text-[#8A9C95]" />}
                </button>
              );
            })}
            {isAdmin && tab === 'admin' && (
              <button
                type="button"
                onClick={() => navigateToTab('admin')}
                className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 border-b-2 border-[var(--vp-brand,#009B77)] py-5 text-sm font-semibold text-[#111A17] transition-colors dark:text-[#EEF4F1]"
              >
                <Shield className="h-3.5 w-3.5" />
                Admin
              </button>
            )}
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            {isAdmin && (
              <button
                type="button"
                onClick={() => navigateToTab(tab === 'admin' ? 'home' : 'admin')}
                aria-label={tab === 'admin' ? 'Open user view' : 'Back to Admin Console'}
                title={tab === 'admin' ? 'Open user app (Home, Snap, Meals, Trackers, Coach, Profile)' : 'Back to Admin Console'}
                className={`inline-flex h-10 whitespace-nowrap shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors sm:text-sm ${
                  tab === 'admin'
                    ? 'border-[#DCE5E0] bg-white text-[#3B4C45] hover:bg-[#F3F7F5] dark:border-[#24342E] dark:bg-[#131C19] dark:text-[#B4C6BF] dark:hover:bg-[#1B2823]'
                    : 'border-[#C7D2FE] bg-[#EEF2FF] text-[#4338CA] hover:bg-[#E0E7FF] dark:border-[#3730A3] dark:bg-[#1E1B4B] dark:text-[#A5B4FC]'
                }`}
              >
                {tab === 'admin' ? (
                  <>
                    <UserRound className="h-4 w-4" />
                    <span className="hidden lg:inline">User view</span>
                  </>
                ) : (
                  <>
                    <Shield className="h-4 w-4" />
                    <span className="hidden lg:inline">Admin</span>
                  </>
                )}
              </button>
            )}
            {isAdmin && (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                aria-label="Sign out"
                title="Sign out"
                className="inline-flex h-10 whitespace-nowrap shrink-0 items-center gap-1.5 rounded-xl border border-[#DCE5E0] bg-white px-3 text-xs font-semibold text-[#3B4C45] transition-colors hover:bg-[#F3F7F5] dark:border-[#24342E] dark:bg-[#131C19] dark:text-[#B4C6BF] dark:hover:bg-[#1B2823] sm:text-sm"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">Sign out</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => openFoodModal('lunch')}
              className="inline-flex h-10 whitespace-nowrap shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-white transition-opacity hover:opacity-95 sm:px-4 sm:text-sm"
              style={{ backgroundColor: 'var(--vp-brand, #009B77)' }}
            >
              <Plus className="h-4 w-4" />
              Log meal
            </button>
          </div>
        </div>
      </header>

      {/* Admin-managed live announcement banner */}
      {uiSettings.announcementEnabled && uiSettings.announcementText.trim() && (
        <div
          className="px-4 py-2 text-center text-xs font-medium text-white"
          style={{ backgroundColor: 'var(--vp-brand, #009B77)' }}
        >
          {uiSettings.announcementText}
        </div>
      )}

      {/* Main Content */}
      <main
        className={`mx-auto max-w-6xl px-4 pt-6 sm:px-6 ${
          isAdmin && tab === 'admin' ? 'pb-10' : 'pb-24 md:pb-12'
        }`}
      >
        {tab === 'home' && (
          <HomeView
            profile={state.profile}
            summary={summary}
            streakDays={streakDays}
            hasWeightLog={state.weights.length > 0}
            uiSettings={uiSettings}
            onOpenFoodModal={openFoodModal}
            onDeleteMeal={(id) => void handleDeleteMeal(id)}
            onQuickWater={(ml) => void handleLogWater(ml)}
            onQuickSteps={(steps) => void handleQuickSteps(steps)}
            onNavigate={navigateToTab}
          />
        )}
        {tab === 'snap' && canUseAiFeatures && (
          <SnapView
            dietPreference={state.profile.dietPreference}
            subscription={{ ...state.subscription, isActive: canUseAiFeatures }}
            onOpenUpgrade={() => setUpgradeOpen(true)}
            onSaveSnapMeal={(payload) => void handleSaveSnapMeal(payload)}
          />
        )}
        {tab === 'meals' && canUseAiFeatures && (
          <ProMealsView
            dietPreference={state.profile.dietPreference}
            subscription={{ ...state.subscription, isActive: canUseAiFeatures }}
            onOpenUpgrade={() => setUpgradeOpen(true)}
            onLogMeal={(payload) => handleAddFood(payload)}
          />
        )}
        {tab === 'trackers' && (
          <TrackersView
            profile={{ ...state.profile, theme }}
            summary={summary}
            weeklySeries={weeklySeries}
            weights={state.weights}
            todayActivities={todayActivities}
            onLogWater={(ml) => void handleLogWater(ml)}
            onLogSleep={(hrs, q) => void handleLogSleep(hrs, q)}
            onLogActivity={(payload) => void handleLogActivity(payload)}
            onDeleteActivity={(id) => void handleDeleteActivity(id)}
            onLogWeight={(kg, note) => void handleLogWeight(kg, note)}
          />
        )}
        {tab === 'coach' && canUseAiFeatures && (
          <CoachView
            profile={state.profile}
            summary={summary}
            messages={state.coachMessages}
            subscription={{ ...state.subscription, isActive: canUseAiFeatures }}
            onOpenUpgrade={() => setUpgradeOpen(true)}
            onAppendExchange={(u, a) => void handleAppendCoach(u, a)}
          />
        )}
        {tab === 'profile' && (
          <ProfileView
            profile={{ ...state.profile, theme }}
            signedInEmail={user.email ?? state.profile.email}
            subscription={state.subscription}
            isAdmin={isAdmin}
            onOpenAdmin={() => navigateToTab('admin')}
            onOpenUpgrade={() => setUpgradeOpen(true)}
            onSaveProfile={(next) => void handleSaveProfile(next)}
            onToggleTheme={handleToggleTheme}
            onSignOut={() => void handleSignOut()}
          />
        )}
        {tab === 'admin' && isAdmin && (
          <AdminView
            currentUiSettings={uiSettings}
            onCatalogUpdated={() => void loadUiConfig()}
            onNotify={showToast}
          />
        )}
      </main>

      {/* Mobile Bottom Tab Bar (hidden while viewing the Admin Console) */}
      {(!isAdmin || tab !== 'admin') && (
        <nav
          className="fixed right-0 bottom-0 left-0 z-40 grid h-16 grid-cols-6 items-center border-t border-[#E3EBE7] bg-white/95 pb-safe backdrop-blur-md dark:border-[#1D2B25] dark:bg-[#0E1613]/95 md:hidden"
          aria-label="Mobile navigation"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.key;
            const locked = isProLockedTab(item.key) && !canUseAiFeatures;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => navigateToTab(item.key)}
                aria-label={locked ? `${item.label} (VitalPlate Pro required)` : item.label}
                className={`relative flex min-h-[44px] flex-col items-center justify-center gap-0.5 transition-colors ${
                  active
                    ? 'text-[#008767] dark:text-[#28D4AA]'
                    : 'text-[#62756E] dark:text-[#8CA39A]'
                }`}
              >
                <span className="relative inline-flex">
                  <Icon className="h-5 w-5" strokeWidth={active ? 2.4 : 1.9} />
                  {locked && (
                    <Lock className="absolute -top-1 -right-2 h-2.5 w-2.5 text-[#8A9C95]" />
                  )}
                </span>
                <span className="text-[10px] font-medium leading-tight">{item.mobileLabel}</span>
              </button>
            );
          })}
        </nav>
      )}

      {/* Food Search Modal */}
      <FoodSearchModal
        isOpen={foodModalOpen}
        initialSlot={foodModalSlot}
        catalogFoods={catalogFoods}
        onClose={() => setFoodModalOpen(false)}
        onAddFood={(payload) => void handleAddFood(payload)}
        onAddCustom={(payload) => void handleAddCustomMeal(payload)}
      />

      {/* VitalPlate Pro Upgrade & Razorpay Checkout Modal */}
      <UpgradeModal
        isOpen={upgradeOpen}
        subscription={state.subscription}
        userName={state.profile.name}
        userEmail={user.email ?? state.profile.email}
        onClose={() => {
          setUpgradeOpen(false);
          setPendingProTab(null);
        }}
        onActivated={(nextState) => {
          setState(nextState);
          showToast('VitalPlate Pro activated!');
          if (pendingProTab) {
            setTab(pendingProTab);
            setPendingProTab(null);
          }
        }}
      />

      {/* Bottom-center toast (never overlaps top-right buttons) */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 z-50 max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-xl bg-[#111A17] px-4 py-2.5 text-center text-xs font-medium text-white shadow-lg dark:bg-[#EEF4F1] dark:text-[#111A17] md:bottom-6"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
