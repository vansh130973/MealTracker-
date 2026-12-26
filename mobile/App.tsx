import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { StatusBar } from 'expo-status-bar';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { BarChart3, Camera, ChefHat, Home, Lock, LogOut, MessageCircle, Plus, Shield, UserRound } from 'lucide-react-native';
import { API_BASE_URL, auth, authFetch, logOut } from './src/firebase';
import {
  buildWeeklyCalorieSeries,
  calculateDailySummary,
  calculateStreakDays,
  scaleFoodMacros,
  toDateKey,
} from './src/rules';
import { getTheme } from './src/theme';
import type {
  AdminFoodItem,
  FoodCatalogItem,
  HealthAppState,
  HealthProfile,
  MealSlot,
  NavTab,
  SleepQuality,
  SnapAnalysisResult,
  ThemeMode,
} from './src/types';
import { AuthScreen } from './src/screens/AuthScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { SnapScreen } from './src/screens/SnapScreen';
import { TrackersScreen } from './src/screens/TrackersScreen';
import { CoachScreen } from './src/screens/CoachScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { AdminScreen } from './src/screens/AdminScreen';
import { ProMealsScreen } from './src/screens/ProMealsScreen';
import { FoodSearchModal } from './src/components/FoodSearchModal';
import { FOOD_CATALOG } from './src/foods';

const THEME_KEY = 'vitalplate_theme';

const TABS: Array<{ key: NavTab; label: string; Icon: typeof Home }> = [
  { key: 'home', label: 'Home', Icon: Home },
  { key: 'snap', label: 'Snap', Icon: Camera },
  { key: 'meals', label: 'Meals', Icon: ChefHat },
  { key: 'trackers', label: 'Track', Icon: BarChart3 },
  { key: 'coach', label: 'Coach', Icon: MessageCircle },
  { key: 'profile', label: 'Profile', Icon: UserRound },
];

const isProLockedTab = (tabKey: NavTab): tabKey is 'snap' | 'meals' | 'coach' =>
  tabKey === 'snap' || tabKey === 'meals' || tabKey === 'coach';

function MainApp() {
  const [themeMode, setThemeMode] = useState<ThemeMode>('light');
  const [state, setState] = useState<HealthAppState | null>(null);
  const [tab, setTab] = useState<NavTab>('home');
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [cloudError, setCloudError] = useState('');
  const [foodModalOpen, setFoodModalOpen] = useState(false);
  const [foodModalSlot, setFoodModalSlot] = useState<MealSlot>('lunch');
  const [upgradePromptTab, setUpgradePromptTab] = useState<'snap' | 'meals' | 'coach' | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [catalogFoods, setCatalogFoods] = useState<FoodCatalogItem[]>(FOOD_CATALOG);
  const [proMeals, setProMeals] = useState<AdminFoodItem[]>([]);
  const [proMealsLoading, setProMealsLoading] = useState(false);
  const [proMealsError, setProMealsError] = useState('');
  const didInitialRedirectRef = useRef(false);

  const theme = useMemo(() => getTheme(themeMode), [themeMode]);
  const today = toDateKey();

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2600);
  }, []);

  useEffect(() => {
    AsyncStorage.getItem(THEME_KEY)
      .then((val) => {
        if (val === 'dark' || val === 'light') setThemeMode(val);
      })
      .catch(() => {});
  }, []);

  const loadCloudState = useCallback(async () => {
    setCloudLoading(true);
    setCloudError('');
    try {
      const res = await authFetch('/api/me');
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(
          body.error || `Could not reach backend server (HTTP ${res.status}). Make sure EXPO_PUBLIC_API_URL points to your published app URL.`
        );
      }
      const data = (await res.json()) as { state: HealthAppState };
      setState(data.state);
      const nextTheme = data.state.profile.theme === 'dark' ? 'dark' : 'light';
      setThemeMode(nextTheme);
      void AsyncStorage.setItem(THEME_KEY, nextTheme);
      if (!didInitialRedirectRef.current) {
        didInitialRedirectRef.current = true;
        if (data.state.role === 'admin' || data.state.isAdmin) {
          setTab('admin');
        } else {
          setTab('home');
        }
      }
    } catch (err) {
      setCloudError(err instanceof Error ? err.message : 'Unable to reach VitalPlate server.');
    } finally {
      setCloudLoading(false);
    }
  }, []);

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
  const canUseAiFeatures = isPro || isAdmin;

  const loadCatalogFoods = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/config/ui`);
      if (!res.ok) return;
      const data = (await res.json()) as { foods?: FoodCatalogItem[] };
      if (Array.isArray(data.foods) && data.foods.length > 0) {
        setCatalogFoods(data.foods);
      }
    } catch {
      // Keep bundled catalog fallback
    }
  }, []);

  const loadProMeals = useCallback(async () => {
    setProMealsLoading(true);
    setProMealsError('');
    try {
      const res = await authFetch('/api/pro/meals');
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'Could not load recipes.');
      }
      const data = (await res.json()) as { meals?: AdminFoodItem[] };
      setProMeals(data.meals || []);
    } catch (err) {
      setProMealsError(err instanceof Error ? err.message : 'Unable to load recipes.');
    } finally {
      setProMealsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCatalogFoods();
  }, [loadCatalogFoods]);

  useEffect(() => {
    if (user && canUseAiFeatures) {
      void loadProMeals();
    } else {
      setProMeals([]);
    }
  }, [user, canUseAiFeatures, loadProMeals]);

  const navigateToTab = useCallback(
    (nextTab: NavTab) => {
      if (isProLockedTab(nextTab) && !canUseAiFeatures) {
        setPendingProPrompt(nextTab);
        return;
      }
      if (nextTab === 'admin' && !isAdmin) {
        return;
      }
      setTab(nextTab);
    },
    [canUseAiFeatures, isAdmin]
  );

  function setPendingProPrompt(t: 'snap' | 'meals' | 'coach') {
    setUpgradePromptTab(t);
  }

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

  const weeklySeries = useMemo(
    () =>
      state
        ? buildWeeklyCalorieSeries(state.meals, state.activities, state.profile.targets.calories, 7)
        : [],
    [state]
  );

  const streakDays = useMemo(() => (state ? calculateStreakDays(state.meals) : 0), [state]);
  const todayActivities = useMemo(
    () => (state ? state.activities.filter((a) => a.date === today) : []),
    [state, today]
  );

  const mutate = async (path: string, init: RequestInit, okMessage?: string) => {
    try {
      const res = await authFetch(path, init);
      if (!res.ok) {
        showToast('Request failed. Please try again.');
        return;
      }
      const data = (await res.json()) as { state: HealthAppState };
      setState(data.state);
      if (okMessage) showToast(okMessage);
    } catch {
      showToast('Network error. Please retry.');
    }
  };

  const handleAddFood = (payload: { slot: MealSlot; item: FoodCatalogItem; quantity: number }) => {
    const scaled = scaleFoodMacros(payload.item, payload.quantity);
    void mutate(
      '/api/me/meals',
      {
        method: 'POST',
        body: JSON.stringify({
          items: [
            {
              date: today,
              slot: payload.slot,
              name: payload.item.name,
              servingLabel: payload.item.servingLabel,
              quantity: payload.quantity,
              ...scaled,
              source: 'catalog',
            },
          ],
        }),
      },
      `Added ${payload.item.name}`
    );
  };

  const handleAddCustom = (payload: {
    slot: MealSlot;
    name: string;
    servingLabel: string;
    calories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    fiberG: number;
  }) => {
    void mutate(
      '/api/me/meals',
      {
        method: 'POST',
        body: JSON.stringify({
          items: [{ date: today, ...payload, quantity: 1, source: 'custom' }],
        }),
      },
      `Saved ${payload.name}`
    );
  };

  const handleSaveSnapMeal = (payload: { slot: MealSlot; analysis: SnapAnalysisResult }) => {
    const items = payload.analysis.items.map((dish) => ({
      date: today,
      slot: payload.slot,
      name: dish.name,
      servingLabel: dish.servingLabel,
      quantity: 1,
      calories: dish.calories,
      proteinG: dish.proteinG,
      carbsG: dish.carbsG,
      fatG: dish.fatG,
      fiberG: dish.fiberG,
      source: 'snap',
      healthScore: payload.analysis.healthScore,
    }));
    void mutate(
      '/api/me/meals',
      { method: 'POST', body: JSON.stringify({ items }) },
      `Logged ${payload.analysis.mealTitle}`
    );
    setTab('home');
  };

  const handleToggleTheme = (next: ThemeMode) => {
    setThemeMode(next);
    void AsyncStorage.setItem(THEME_KEY, next);
    if (!state) return;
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
        theme: next,
      }),
    }).catch(() => {});
  };

  const handleSignOut = async () => {
    await logOut();
    didInitialRedirectRef.current = false;
    setState(null);
    setTab('home');
  };

  if (!authReady || (user && cloudLoading && !state)) {
    return (
      <SafeAreaView style={[styles.center, { backgroundColor: theme.bg }]}>
        <StatusBar style={themeMode === 'dark' ? 'light' : 'dark'} />
        <ActivityIndicator size="large" color={theme.primary} />
        <Text style={[styles.loadingText, { color: theme.muted }]}>
          {authReady ? 'Loading your diary...' : 'Checking your session...'}
        </Text>
      </SafeAreaView>
    );
  }

  if (!user) {
    return (
      <SafeAreaView style={[styles.root, { backgroundColor: theme.bg }]}>
        <StatusBar style={themeMode === 'dark' ? 'light' : 'dark'} />
        <AuthScreen theme={theme} onToggleTheme={handleToggleTheme} />
      </SafeAreaView>
    );
  }

  if (!state || !summary) {
    return (
      <SafeAreaView style={[styles.center, { backgroundColor: theme.bg, padding: 24 }]}>
        <StatusBar style={themeMode === 'dark' ? 'light' : 'dark'} />
        <View style={[styles.errCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Text style={[styles.errTitle, { color: theme.text }]}>Could not load your account</Text>
          <Text style={[styles.errSub, { color: theme.muted }]}>
            {cloudError || 'Check that your backend server is published and reachable.'}
          </Text>
          <View style={styles.errActions}>
            <Pressable
              onPress={() => void loadCloudState()}
              style={[styles.errBtn, { backgroundColor: theme.primary }]}
            >
              <Text style={styles.errBtnText}>Retry</Text>
            </Pressable>
            <Pressable
              onPress={() => void handleSignOut()}
              style={[styles.errBtnOutline, { borderColor: theme.border }]}
            >
              <Text style={[styles.errBtnOutlineText, { color: theme.text }]}>Sign out</Text>
            </Pressable>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.root, { backgroundColor: theme.bg }]}>
      <StatusBar style={themeMode === 'dark' ? 'light' : 'dark'} />

      {/* Top Header */}
      <View style={[styles.header, { backgroundColor: theme.card, borderBottomColor: theme.border }]}>
        <Pressable onPress={() => setTab(isAdmin && tab === 'admin' ? 'admin' : 'home')}>
          <Text style={[styles.brand, { color: theme.primaryText }]}>VitalPlate</Text>
        </Pressable>
        <View style={styles.headerActions}>
          {isAdmin && (
            <Pressable
              onPress={() => navigateToTab(tab === 'admin' ? 'home' : 'admin')}
              accessibilityLabel={tab === 'admin' ? 'Open user view' : 'Back to Admin Console'}
              style={[
                styles.headerIconBtn,
                {
                  backgroundColor: tab === 'admin' ? theme.card : theme.primarySoft,
                  borderColor: tab === 'admin' ? theme.border : theme.primary,
                },
              ]}
            >
              {tab === 'admin' ? (
                <UserRound size={17} color={theme.text} />
              ) : (
                <Shield size={17} color={theme.primaryText} />
              )}
            </Pressable>
          )}
          {isAdmin && (
            <Pressable
              onPress={() => void handleSignOut()}
              accessibilityLabel="Sign out"
              style={[
                styles.headerIconBtn,
                { backgroundColor: theme.card, borderColor: theme.border },
              ]}
            >
              <LogOut size={16} color={theme.text} />
            </Pressable>
          )}
          <Pressable
            onPress={() => {
              setFoodModalSlot('lunch');
              setFoodModalOpen(true);
            }}
            style={[styles.logBtn, { backgroundColor: theme.primary }]}
          >
            <Plus size={16} color="#fff" />
            <Text style={styles.logBtnText}>Log meal</Text>
          </Pressable>
        </View>
      </View>

      {/* Active Screen */}
      <View style={styles.body}>
        {tab === 'home' && (
          <HomeScreen
            profile={state.profile}
            summary={summary}
            streakDays={streakDays}
            hasWeightLog={state.weights.length > 0}
            theme={theme}
            onOpenFoodModal={(slot) => {
              setFoodModalSlot(slot);
              setFoodModalOpen(true);
            }}
            onDeleteMeal={(id) =>
              void mutate(`/api/me/meals/${id}`, { method: 'DELETE' }, 'Meal removed')
            }
            onQuickWater={(amountMl) =>
              void mutate(
                '/api/me/water',
                { method: 'POST', body: JSON.stringify({ date: today, amountMl }) },
                `+${amountMl} ml logged`
              )
            }
            onQuickSteps={(steps) =>
              void mutate(
                '/api/me/activities',
                {
                  method: 'POST',
                  body: JSON.stringify({
                    date: today,
                    activityType: 'steps',
                    name: 'Walking steps',
                    durationMin: Math.max(5, Math.round(steps / 100)),
                    caloriesBurned: Math.round(steps * 0.038),
                    stepsAdded: steps,
                  }),
                },
                `+${steps.toLocaleString()} steps`
              )
            }
            onNavigate={navigateToTab}
          />
        )}

        {tab === 'snap' && canUseAiFeatures && (
          <SnapScreen
            dietPreference={state.profile.dietPreference}
            subscription={{ ...state.subscription, isActive: canUseAiFeatures }}
            theme={theme}
            onSaveSnapMeal={handleSaveSnapMeal}
          />
        )}

        {tab === 'meals' && canUseAiFeatures && (
          <ProMealsScreen
            meals={proMeals}
            loading={proMealsLoading}
            error={proMealsError}
            dietPreference={state.profile.dietPreference}
            theme={theme}
            onRetry={() => void loadProMeals()}
            onLogMeal={(payload) => {
              handleAddFood(payload);
              setTab('home');
            }}
          />
        )}

        {tab === 'trackers' && (
          <TrackersScreen
            profile={state.profile}
            summary={summary}
            weeklySeries={weeklySeries}
            weights={state.weights}
            todayActivities={todayActivities}
            theme={theme}
            onLogWater={(amountMl) =>
              void mutate(
                '/api/me/water',
                { method: 'POST', body: JSON.stringify({ date: today, amountMl }) },
                `+${amountMl} ml logged`
              )
            }
            onLogSleep={(hours: number, quality: SleepQuality) =>
              void mutate(
                '/api/me/sleep',
                { method: 'POST', body: JSON.stringify({ date: today, hours, quality }) },
                `Sleep logged (${hours}h)`
              )
            }
            onLogActivity={(payload) =>
              void mutate(
                '/api/me/activities',
                { method: 'POST', body: JSON.stringify({ date: today, ...payload }) },
                `Logged ${payload.name}`
              )
            }
            onDeleteActivity={(id) =>
              void mutate(`/api/me/activities/${id}`, { method: 'DELETE' }, 'Activity removed')
            }
            onLogWeight={(weightKg, note) =>
              void mutate(
                '/api/me/weight',
                { method: 'POST', body: JSON.stringify({ date: today, weightKg, note }) },
                `Saved ${weightKg.toFixed(1)} kg`
              )
            }
          />
        )}

        {tab === 'coach' && canUseAiFeatures && (
          <CoachScreen
            profile={state.profile}
            summary={summary}
            messages={state.coachMessages}
            subscription={{ ...state.subscription, isActive: canUseAiFeatures }}
            theme={theme}
            onAppendExchange={(userContent, assistantContent) =>
              void mutate('/api/me/coach', {
                method: 'POST',
                body: JSON.stringify({ userContent, assistantContent }),
              })
            }
          />
        )}

        {tab === 'profile' && (
          <ProfileScreen
            profile={state.profile}
            signedInEmail={user.email ?? state.profile.email}
            subscription={state.subscription}
            isAdmin={isAdmin}
            onOpenAdmin={() => navigateToTab('admin')}
            theme={theme}
            onSaveProfile={(next: Omit<HealthProfile, 'email' | 'targets' | 'onboarded'>) =>
              void mutate(
                '/api/me/profile',
                { method: 'PUT', body: JSON.stringify({ ...next, theme: themeMode }) },
                'Targets updated'
              )
            }
            onToggleTheme={handleToggleTheme}
            onSignOut={() => void handleSignOut()}
          />
        )}

        {tab === 'admin' && isAdmin && (
          <AdminScreen theme={theme} onNotify={showToast} />
        )}
      </View>

      {/* Bottom Tab Bar (hidden while viewing the Admin Console) */}
      {(!isAdmin || tab !== 'admin') && (
        <SafeAreaView edges={['bottom']} style={{ backgroundColor: theme.card }}>
          <View style={[styles.tabBar, { backgroundColor: theme.card, borderTopColor: theme.border }]}>
            {TABS.map(({ key, label, Icon }) => {
              const active = tab === key;
              const locked = isProLockedTab(key) && !canUseAiFeatures;
              const color = active ? theme.primaryText : theme.subtle;
              return (
                <Pressable key={key} onPress={() => navigateToTab(key)} style={styles.tabItem}>
                  <View style={styles.tabIconWrap}>
                    <Icon size={21} color={color} strokeWidth={active ? 2.4 : 1.9} />
                    {locked && (
                      <Lock size={10} color={theme.subtle} style={styles.tabLockBadge} />
                    )}
                  </View>
                  <Text style={[styles.tabLabel, { color, fontWeight: active ? '700' : '500' }]}>
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </SafeAreaView>
      )}

      <FoodSearchModal
        visible={foodModalOpen}
        initialSlot={foodModalSlot}
        catalogFoods={catalogFoods}
        proMeals={proMeals}
        theme={theme}
        onClose={() => setFoodModalOpen(false)}
        onAddFood={handleAddFood}
        onAddCustom={handleAddCustom}
      />

      <Modal
        visible={upgradePromptTab !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setUpgradePromptTab(null)}
      >
        <View style={styles.upgradeBackdrop}>
          <View style={[styles.errCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={{ alignItems: 'center', marginBottom: 4 }}>
              <Lock size={26} color={theme.primaryText} />
            </View>
            <Text style={[styles.errTitle, { color: theme.text }]}>
              VitalPlate Pro required
            </Text>
            <Text style={[styles.errSub, { color: theme.muted }]}>
              {upgradePromptTab === 'coach'
                ? 'AI Nutrition Coach is available with VitalPlate Pro.'
                : upgradePromptTab === 'meals'
                  ? 'Full Meals & Recipes (ingredients & how to make it) are available with VitalPlate Pro.'
                  : 'AI Meal Snap is available with VitalPlate Pro.'}{' '}
              Upgrade on VitalPlate web (₹149/month, ₹699/6 months, or ₹1,199/year) to unlock all Pro features on mobile.
            </Text>
            <Pressable
              onPress={() => setUpgradePromptTab(null)}
              style={[styles.errBtn, { backgroundColor: theme.primary, marginTop: 10 }]}
            >
              <Text style={styles.errBtnText}>Got it</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {toast && (
        <View style={[styles.toast, { backgroundColor: theme.text }]}>
          <Text style={[styles.toastText, { color: theme.card }]}>{toast}</Text>
        </View>
      )}
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <MainApp />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadingText: { fontSize: 14, fontWeight: '500' },
  errCard: { width: '100%', borderRadius: 22, borderWidth: 1, padding: 24, gap: 10 },
  errTitle: { fontSize: 19, fontWeight: '800', textAlign: 'center' },
  errSub: { fontSize: 13, lineHeight: 19, textAlign: 'center' },
  errActions: { flexDirection: 'row', justifyContent: 'center', gap: 10, marginTop: 8 },
  errBtn: { height: 42, paddingHorizontal: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  errBtnText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  errBtnOutline: { height: 42, paddingHorizontal: 22, borderRadius: 11, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  errBtnOutlineText: { fontSize: 14, fontWeight: '700' },
  header: {
    height: 54,
    borderBottomWidth: 1,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brand: { fontSize: 20, fontWeight: '800', letterSpacing: -0.4 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 36,
    paddingHorizontal: 13,
    borderRadius: 10,
  },
  logBtnText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  body: { flex: 1 },
  tabBar: {
    height: 60,
    borderTopWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  tabItem: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, height: '100%' },
  tabIconWrap: { position: 'relative' },
  tabLockBadge: { position: 'absolute', top: -3, right: -8 },
  tabLabel: { fontSize: 11 },
  upgradeBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  toast: {
    position: 'absolute',
    bottom: 84,
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    elevation: 4,
  },
  toastText: { fontSize: 12, fontWeight: '600' },
});
