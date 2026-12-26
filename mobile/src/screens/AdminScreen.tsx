import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  Check,
  CreditCard,
  Eye,
  EyeOff,
  Gift,
  LayoutDashboard,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Shield,
  Trash2,
  Users,
  Utensils,
  X,
} from 'lucide-react-native';
import { authFetch } from '../firebase';
import { toDateKey } from '../rules';
import type { ThemePalette } from '../theme';
import {
  FOOD_CATEGORIES,
  MEAL_SLOTS,
  type AdminFoodItem,
  type AdminMetrics,
  type AdminTransactionRow,
  type AdminUserRow,
  type FoodDietTag,
  type MealDifficulty,
  type MealSlot,
} from '../types';

type AdminTab = 'overview' | 'users' | 'transactions' | 'foods';

interface AdminScreenProps {
  theme: ThemePalette;
  onNotify: (msg: string) => void;
}

const GRANT_DURATIONS: Array<{ label: string; days: number | null }> = [
  { label: '30 days', days: 30 },
  { label: '90 days', days: 90 },
  { label: '6 months', days: 180 },
  { label: '1 year', days: 365 },
  { label: 'Lifetime', days: null },
];

const EMPTY_FOOD_FORM = {
  name: '',
  category: FOOD_CATEGORIES[2] as string,
  servingLabel: '1 bowl (200g)',
  calories: '250',
  proteinG: '15',
  carbsG: '25',
  fatG: '8',
  fiberG: '4',
  diet: 'veg' as FoodDietTag,
  prepTimeMin: '10',
  cookTimeMin: '15',
  difficulty: 'Easy' as MealDifficulty,
  healthTip: '',
  ingredientsText: '',
  instructionsText: '',
};

function formatPlanBadge(planId: string, isPro: boolean): string {
  if (!isPro) return 'Free';
  switch (planId) {
    case 'friend_free':
      return 'Friend Free';
    case 'pro_yearly':
      return 'Annual Pro';
    case 'pro_semiannual':
      return '6-Mo Pro';
    default:
      return 'Monthly Pro';
  }
}

export function AdminScreen({ theme, onNotify }: AdminScreenProps) {
  const [subTab, setSubTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const [metrics, setMetrics] = useState<AdminMetrics | null>(null);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [transactions, setTransactions] = useState<AdminTransactionRow[]>([]);
  const [foods, setFoods] = useState<AdminFoodItem[]>([]);

  const [userSearch, setUserSearch] = useState('');
  const [foodSearch, setFoodSearch] = useState('');

  // Gift Pro modal
  const [giftUser, setGiftUser] = useState<AdminUserRow | null>(null);
  const [giftDays, setGiftDays] = useState<number | null>(30);
  const [giftNote, setGiftNote] = useState('Friend access');

  // Add Meal to User modal
  const [mealUser, setMealUser] = useState<AdminUserRow | null>(null);
  const [userMealSlot, setUserMealSlot] = useState<MealSlot>('lunch');
  const [userMealName, setUserMealName] = useState('');
  const [userMealServing, setUserMealServing] = useState('1 serving');
  const [userMealCalories, setUserMealCalories] = useState('350');
  const [userMealProtein, setUserMealProtein] = useState('20');
  const [userMealCarbs, setUserMealCarbs] = useState('40');
  const [userMealFat, setUserMealFat] = useState('12');

  // Food Catalog create/edit modal
  const [foodModalOpen, setFoodModalOpen] = useState(false);
  const [editingFoodId, setEditingFoodId] = useState<string | null>(null);
  const [foodForm, setFoodForm] = useState(EMPTY_FOOD_FORM);

  const loadAll = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      const [overviewRes, usersRes, txRes, foodsRes] = await Promise.all([
        authFetch('/api/admin/overview'),
        authFetch('/api/admin/users'),
        authFetch('/api/admin/transactions'),
        authFetch('/api/admin/foods'),
      ]);
      if (!overviewRes.ok || !usersRes.ok || !txRes.ok || !foodsRes.ok) {
        const errBody = (await overviewRes.json().catch(() => ({}))) as { error?: string };
        throw new Error(errBody.error || 'Could not load admin console data.');
      }
      const [overviewData, usersData, txData, foodsData] = (await Promise.all([
        overviewRes.json(),
        usersRes.json(),
        txRes.json(),
        foodsRes.json(),
      ])) as [
        { metrics: AdminMetrics },
        { users: AdminUserRow[] },
        { transactions: AdminTransactionRow[] },
        { foods: AdminFoodItem[] },
      ];
      setMetrics(overviewData.metrics);
      setUsers(usersData.users || []);
      setTransactions(txData.transactions || []);
      setFoods(foodsData.foods || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load admin data.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) => u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)
    );
  }, [users, userSearch]);

  const filteredFoods = useMemo(() => {
    const q = foodSearch.trim().toLowerCase();
    if (!q) return foods;
    return foods.filter(
      (f) => f.name.toLowerCase().includes(q) || f.category.toLowerCase().includes(q)
    );
  }, [foods, foodSearch]);

  const handleGrantPro = async () => {
    if (!giftUser) return;
    setBusyId(`gift-${giftUser.id}`);
    try {
      const res = await authFetch(`/api/admin/users/${giftUser.id}/grant-pro`, {
        method: 'POST',
        body: JSON.stringify({ durationDays: giftDays, note: giftNote.trim() }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(body.error || 'Could not gift Pro.');
      onNotify(`Gifted Friend Pro to ${giftUser.name}`);
      setGiftUser(null);
      await loadAll(true);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to grant Pro.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRevokePro = async (user: AdminUserRow) => {
    setBusyId(`revoke-${user.id}`);
    try {
      const res = await authFetch(`/api/admin/users/${user.id}/revoke-pro`, {
        method: 'POST',
      });
      if (!res.ok) throw new Error('Could not revoke Pro.');
      onNotify(`Revoked Pro for ${user.name}`);
      await loadAll(true);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to revoke Pro.');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleRole = async (user: AdminUserRow) => {
    setBusyId(`role-${user.id}`);
    try {
      const res = await authFetch(`/api/admin/users/${user.id}/role`, {
        method: 'POST',
        body: JSON.stringify({ isAdmin: !user.isAdmin }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(body.error || 'Could not update role.');
      onNotify(user.isAdmin ? `Removed admin from ${user.name}` : `Made ${user.name} an admin`);
      await loadAll(true);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Role update failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleAddMealToUser = async () => {
    if (!mealUser) return;
    if (!userMealName.trim()) {
      onNotify('Enter a meal name.');
      return;
    }
    setBusyId(`meal-${mealUser.id}`);
    try {
      const res = await authFetch(`/api/admin/users/${mealUser.id}/meals`, {
        method: 'POST',
        body: JSON.stringify({
          date: toDateKey(),
          slot: userMealSlot,
          name: userMealName.trim(),
          servingLabel: userMealServing.trim() || '1 serving',
          quantity: 1,
          calories: Number(userMealCalories) || 0,
          proteinG: Number(userMealProtein) || 0,
          carbsG: Number(userMealCarbs) || 0,
          fatG: Number(userMealFat) || 0,
          fiberG: 0,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(body.error || 'Could not add meal.');
      onNotify(`Added meal for ${mealUser.name}`);
      setMealUser(null);
      setUserMealName('');
      await loadAll(true);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to add meal.');
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkPaid = async (tx: AdminTransactionRow) => {
    setBusyId(`tx-${tx.id}`);
    try {
      const res = await authFetch(`/api/admin/transactions/${tx.id}/mark-paid`, {
        method: 'POST',
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(body.error || 'Could not mark order paid.');
      onNotify(`Marked order #${tx.id} as paid`);
      await loadAll(true);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update transaction.');
    } finally {
      setBusyId(null);
    }
  };

  const openCreateFood = () => {
    setEditingFoodId(null);
    setFoodForm(EMPTY_FOOD_FORM);
    setFoodModalOpen(true);
  };

  const openEditFood = (item: AdminFoodItem) => {
    setEditingFoodId(item.id);
    setFoodForm({
      name: item.name,
      category: item.category,
      servingLabel: item.servingLabel,
      calories: String(item.calories),
      proteinG: String(item.proteinG),
      carbsG: String(item.carbsG),
      fatG: String(item.fatG),
      fiberG: String(item.fiberG),
      diet: item.diet,
      prepTimeMin: String(item.prepTimeMin ?? 10),
      cookTimeMin: String(item.cookTimeMin ?? 15),
      difficulty: item.difficulty ?? 'Easy',
      healthTip: item.healthTip ?? '',
      ingredientsText: (item.ingredients ?? []).join('\n'),
      instructionsText: (item.instructions ?? []).join('\n'),
    });
    setFoodModalOpen(true);
  };

  const handleSaveFood = async () => {
    if (foodForm.name.trim().length < 2) {
      onNotify('Enter a meal name (at least 2 characters).');
      return;
    }
    const payload = {
      name: foodForm.name.trim(),
      category: foodForm.category,
      servingLabel: foodForm.servingLabel.trim() || '1 serving',
      calories: Number(foodForm.calories) || 0,
      proteinG: Number(foodForm.proteinG) || 0,
      carbsG: Number(foodForm.carbsG) || 0,
      fatG: Number(foodForm.fatG) || 0,
      fiberG: Number(foodForm.fiberG) || 0,
      diet: foodForm.diet,
      popular: false,
      prepTimeMin: Math.max(0, Math.round(Number(foodForm.prepTimeMin) || 0)),
      cookTimeMin: Math.max(0, Math.round(Number(foodForm.cookTimeMin) || 0)),
      difficulty: foodForm.difficulty,
      healthTip: foodForm.healthTip.trim(),
      ingredients: foodForm.ingredientsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      instructions: foodForm.instructionsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
    };

    setBusyId('save-food');
    try {
      const url = editingFoodId
        ? `/api/admin/foods/${encodeURIComponent(editingFoodId)}`
        : '/api/admin/foods';
      const res = await authFetch(url, {
        method: editingFoodId ? 'PUT' : 'POST',
        body: JSON.stringify(payload),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(body.error || 'Could not save meal.');
      onNotify(editingFoodId ? `Updated ${payload.name}` : `Added ${payload.name}`);
      setFoodModalOpen(false);
      await loadAll(true);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save meal.');
    } finally {
      setBusyId(null);
    }
  };

  const handleFoodAction = async (
    id: string,
    action: 'delete' | 'restore' | 'reset',
    label: string
  ) => {
    setBusyId(`${action}-${id}`);
    try {
      const res =
        action === 'delete'
          ? await authFetch(`/api/admin/foods/${encodeURIComponent(id)}`, { method: 'DELETE' })
          : await authFetch(`/api/admin/foods/${encodeURIComponent(id)}/${action}`, {
              method: 'POST',
            });
      if (!res.ok) throw new Error(`Could not ${action} meal.`);
      onNotify(`${label}`);
      await loadAll(true);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusyId(null);
    }
  };

  const tabs: Array<{ id: AdminTab; label: string; Icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: 'Overview', Icon: LayoutDashboard },
    { id: 'users', label: 'Users & Friends', Icon: Users },
    { id: 'transactions', label: 'Transactions', Icon: CreditCard },
    { id: 'foods', label: 'Meals Catalog', Icon: Utensils },
  ];

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      {/* Header */}
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.eyebrow, { color: theme.primaryText }]}>ADMIN CONSOLE</Text>
          <Text style={[styles.title, { color: theme.text }]}>Manage users &amp; meals</Text>
        </View>
        <Pressable
          onPress={() => void loadAll(true)}
          disabled={refreshing}
          accessibilityLabel="Refresh data"
          style={[styles.iconBtn, { backgroundColor: theme.card, borderColor: theme.border }]}
        >
          {refreshing ? (
            <ActivityIndicator size="small" color={theme.primary} />
          ) : (
            <RefreshCw size={16} color={theme.text} />
          )}
        </Pressable>
      </View>

      {/* 2×2 Mobile Tab Grid */}
      <View style={styles.tabGrid}>
        {tabs.map(({ id, label, Icon }) => {
          const active = subTab === id;
          return (
            <Pressable
              key={id}
              onPress={() => setSubTab(id)}
              style={[
                styles.tabBtn,
                {
                  backgroundColor: active ? theme.primarySoft : theme.card,
                  borderColor: active ? theme.primary : theme.border,
                },
              ]}
            >
              <Icon size={15} color={active ? theme.primaryText : theme.muted} />
              <Text
                style={[styles.tabText, { color: active ? theme.primaryText : theme.muted }]}
                numberOfLines={1}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {error ? (
        <View style={[styles.card, { backgroundColor: theme.dangerSoft, borderColor: theme.danger }]}>
          <Text style={{ color: theme.danger, fontSize: 13 }}>{error}</Text>
        </View>
      ) : null}

      {loading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={theme.primary} />
          <Text style={{ color: theme.muted, fontSize: 13 }}>Loading admin data...</Text>
        </View>
      ) : null}

      {/* OVERVIEW */}
      {!loading && subTab === 'overview' && metrics && (
        <View style={{ gap: 12 }}>
          <View style={styles.kpiGrid}>
            <View style={[styles.kpiCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Text style={[styles.kpiLabel, { color: theme.muted }]}>Total users</Text>
              <Text style={[styles.kpiVal, { color: theme.text }]}>{metrics.totalUsers}</Text>
              <Text style={[styles.kpiSub, { color: theme.subtle }]}>
                {metrics.totalMealsLogged} meals logged
              </Text>
            </View>
            <View style={[styles.kpiCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Text style={[styles.kpiLabel, { color: theme.muted }]}>Active Pro</Text>
              <Text style={[styles.kpiVal, { color: theme.text }]}>{metrics.activeProUsers}</Text>
              <Text style={[styles.kpiSub, { color: theme.subtle }]}>
                {metrics.paidProUsers} paid · {metrics.friendProUsers} friend
              </Text>
            </View>
            <View style={[styles.kpiCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Text style={[styles.kpiLabel, { color: theme.muted }]}>Total revenue</Text>
              <Text style={[styles.kpiVal, { color: theme.text }]}>
                ₹{metrics.totalRevenueInr.toLocaleString('en-IN')}
              </Text>
              <Text style={[styles.kpiSub, { color: theme.subtle }]}>
                {metrics.paidOrdersCount} paid orders
              </Text>
            </View>
            <View style={[styles.kpiCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Text style={[styles.kpiLabel, { color: theme.muted }]}>Pending / Failed</Text>
              <Text style={[styles.kpiVal, { color: theme.text }]}>
                {metrics.pendingOrders} / {metrics.failedOrders}
              </Text>
              <Text style={[styles.kpiSub, { color: theme.subtle }]}>
                {metrics.customFoodsCount} custom meals
              </Text>
            </View>
          </View>

          <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.cardTitle, { color: theme.text }]}>Recent users</Text>
              <Pressable onPress={() => setSubTab('users')}>
                <Text style={{ color: theme.primaryText, fontSize: 12, fontWeight: '700' }}>
                  Manage all
                </Text>
              </Pressable>
            </View>
            {users.slice(0, 5).map((u) => (
              <View
                key={u.id}
                style={[styles.recentRow, { borderTopColor: theme.border }]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.rowTitle, { color: theme.text }]} numberOfLines={1}>
                    {u.name} {u.isAdmin ? '• Admin' : ''}
                  </Text>
                  <Text style={[styles.rowSub, { color: theme.muted }]} numberOfLines={1}>
                    {u.email}
                  </Text>
                </View>
                <Text style={{ color: u.isPro ? theme.primaryText : theme.muted, fontSize: 12, fontWeight: '700' }}>
                  {formatPlanBadge(u.planId, u.isPro)}
                </Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* USERS & FRIENDS */}
      {!loading && subTab === 'users' && (
        <View style={{ gap: 10 }}>
          <View style={[styles.searchBox, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Search size={16} color={theme.subtle} />
            <TextInput
              value={userSearch}
              onChangeText={setUserSearch}
              placeholder="Search name or email..."
              placeholderTextColor={theme.subtle}
              style={[styles.searchInput, { color: theme.text }]}
            />
          </View>
          {filteredUsers.map((u) => (
            <View
              key={u.id}
              style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}
            >
              <View style={styles.sectionHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.rowTitle, { color: theme.text }]}>{u.name}</Text>
                  <Text style={[styles.rowSub, { color: theme.muted }]}>{u.email}</Text>
                </View>
                <Text
                  style={{
                    color: u.isPro ? theme.primaryText : theme.muted,
                    fontSize: 12,
                    fontWeight: '700',
                  }}
                >
                  {formatPlanBadge(u.planId, u.isPro)}
                </Text>
              </View>
              <Text style={[styles.kpiSub, { color: theme.subtle }]}>
                {u.totalMeals} meals · ₹{u.totalSpentInr.toLocaleString('en-IN')} spent
                {u.isAdmin ? ' · Admin' : ''}
              </Text>
              <View style={styles.actionRow}>
                <Pressable
                  onPress={() => {
                    setGiftUser(u);
                    setGiftDays(30);
                    setGiftNote('Friend access');
                  }}
                  style={[styles.smallBtn, { backgroundColor: theme.primary }]}
                >
                  <Gift size={13} color="#fff" />
                  <Text style={styles.smallBtnTextWhite}>Gift Pro</Text>
                </Pressable>
                {u.isPro && (
                  <Pressable
                    disabled={busyId === `revoke-${u.id}`}
                    onPress={() => void handleRevokePro(u)}
                    style={[styles.smallBtn, { borderColor: theme.border, borderWidth: 1 }]}
                  >
                    <Text style={[styles.smallBtnText, { color: theme.danger }]}>Revoke</Text>
                  </Pressable>
                )}
                <Pressable
                  onPress={() => {
                    setMealUser(u);
                    setUserMealName('');
                  }}
                  style={[styles.smallBtn, { borderColor: theme.border, borderWidth: 1 }]}
                >
                  <Plus size={13} color={theme.text} />
                  <Text style={[styles.smallBtnText, { color: theme.text }]}>Meal</Text>
                </Pressable>
                {!u.isEnvAdmin && (
                  <Pressable
                    disabled={busyId === `role-${u.id}`}
                    onPress={() => void handleToggleRole(u)}
                    style={[styles.smallBtn, { borderColor: theme.border, borderWidth: 1 }]}
                  >
                    <Shield size={13} color={theme.text} />
                    <Text style={[styles.smallBtnText, { color: theme.text }]}>
                      {u.isAdmin ? 'Demote' : 'Admin'}
                    </Text>
                  </Pressable>
                )}
              </View>
            </View>
          ))}
        </View>
      )}

      {/* TRANSACTIONS */}
      {!loading && subTab === 'transactions' && (
        <View style={{ gap: 10 }}>
          {transactions.length === 0 ? (
            <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Text style={{ color: theme.muted, textAlign: 'center', fontSize: 13 }}>
                No transactions yet.
              </Text>
            </View>
          ) : (
            transactions.map((tx) => (
              <View
                key={tx.id}
                style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}
              >
                <View style={styles.sectionHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.rowTitle, { color: theme.text }]}>
                      {tx.userName || 'Member'}
                    </Text>
                    <Text style={[styles.rowSub, { color: theme.muted }]}>{tx.userEmail}</Text>
                  </View>
                  <Text style={[styles.rowTitle, { color: theme.text }]}>
                    ₹{tx.amountInr.toLocaleString('en-IN')}
                  </Text>
                </View>
                <Text style={[styles.kpiSub, { color: theme.subtle }]}>
                  {tx.planId} · {tx.providerOrderId} · {tx.status.toUpperCase()}
                </Text>
                {tx.status !== 'paid' && (
                  <Pressable
                    disabled={busyId === `tx-${tx.id}`}
                    onPress={() => void handleMarkPaid(tx)}
                    style={[styles.smallBtn, { backgroundColor: theme.primary, alignSelf: 'flex-start' }]}
                  >
                    <Check size={13} color="#fff" />
                    <Text style={styles.smallBtnTextWhite}>Mark paid</Text>
                  </Pressable>
                )}
              </View>
            ))
          )}
        </View>
      )}

      {/* MEALS CATALOG */}
      {!loading && subTab === 'foods' && (
        <View style={{ gap: 10 }}>
          <View style={styles.sectionHeader}>
            <View
              style={[
                styles.searchBox,
                { flex: 1, backgroundColor: theme.card, borderColor: theme.border },
              ]}
            >
              <Search size={16} color={theme.subtle} />
              <TextInput
                value={foodSearch}
                onChangeText={setFoodSearch}
                placeholder="Search meals..."
                placeholderTextColor={theme.subtle}
                style={[styles.searchInput, { color: theme.text }]}
              />
            </View>
            <Pressable
              onPress={openCreateFood}
              style={[styles.addBtn, { backgroundColor: theme.primary }]}
            >
              <Plus size={15} color="#fff" />
              <Text style={styles.smallBtnTextWhite}>Add</Text>
            </Pressable>
          </View>

          {filteredFoods.map((item) => (
            <View
              key={item.id}
              style={[
                styles.card,
                {
                  backgroundColor: theme.card,
                  borderColor: theme.border,
                  opacity: item.isHidden ? 0.65 : 1,
                },
              ]}
            >
              <View style={styles.sectionHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.rowTitle, { color: theme.text }]}>{item.name}</Text>
                  <Text style={[styles.rowSub, { color: theme.muted }]}>
                    {item.category} · {item.servingLabel}
                  </Text>
                </View>
                <Text style={{ color: theme.primaryText, fontSize: 13, fontWeight: '700' }}>
                  {item.calories} kcal
                </Text>
              </View>
              <Text style={[styles.kpiSub, { color: theme.subtle }]}>
                P {item.proteinG}g · C {item.carbsG}g · F {item.fatG}g
                {item.isHidden ? ' · Hidden' : item.isCustom ? ' · Custom' : item.isOverridden ? ' · Edited' : ''}
              </Text>
              <View style={styles.actionRow}>
                <Pressable
                  onPress={() => openEditFood(item)}
                  style={[styles.smallBtn, { borderColor: theme.border, borderWidth: 1 }]}
                >
                  <Pencil size={13} color={theme.text} />
                  <Text style={[styles.smallBtnText, { color: theme.text }]}>Edit</Text>
                </Pressable>
                {item.isHidden ? (
                  <Pressable
                    onPress={() => void handleFoodAction(item.id, 'restore', `Restored ${item.name}`)}
                    style={[styles.smallBtn, { borderColor: theme.border, borderWidth: 1 }]}
                  >
                    <Eye size={13} color={theme.primaryText} />
                    <Text style={[styles.smallBtnText, { color: theme.primaryText }]}>Restore</Text>
                  </Pressable>
                ) : (
                  <Pressable
                    onPress={() =>
                      void handleFoodAction(
                        item.id,
                        'delete',
                        item.isCustom ? `Deleted ${item.name}` : `Hidden ${item.name}`
                      )
                    }
                    style={[styles.smallBtn, { borderColor: theme.border, borderWidth: 1 }]}
                  >
                    {item.isCustom ? (
                      <Trash2 size={13} color={theme.danger} />
                    ) : (
                      <EyeOff size={13} color={theme.danger} />
                    )}
                    <Text style={[styles.smallBtnText, { color: theme.danger }]}>
                      {item.isCustom ? 'Delete' : 'Hide'}
                    </Text>
                  </Pressable>
                )}
                {item.isOverridden && !item.isCustom && (
                  <Pressable
                    onPress={() => void handleFoodAction(item.id, 'reset', `Reset ${item.name}`)}
                    style={[styles.smallBtn, { borderColor: theme.border, borderWidth: 1 }]}
                  >
                    <RotateCcw size={13} color={theme.muted} />
                    <Text style={[styles.smallBtnText, { color: theme.muted }]}>Reset</Text>
                  </Pressable>
                )}
              </View>
            </View>
          ))}
        </View>
      )}

      {/* Gift Pro Modal */}
      <Modal
        visible={giftUser !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setGiftUser(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.cardTitle, { color: theme.text }]}>
                Gift Pro to {giftUser?.name}
              </Text>
              <Pressable onPress={() => setGiftUser(null)}>
                <X size={20} color={theme.muted} />
              </Pressable>
            </View>
            <View style={styles.chipRow}>
              {GRANT_DURATIONS.map((opt) => (
                <Pressable
                  key={opt.label}
                  onPress={() => setGiftDays(opt.days)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: giftDays === opt.days ? theme.primary : theme.surface,
                      borderColor: giftDays === opt.days ? theme.primary : theme.border,
                    },
                  ]}
                >
                  <Text style={{ color: giftDays === opt.days ? '#fff' : theme.muted, fontSize: 12, fontWeight: '600' }}>
                    {opt.label}
                  </Text>
                </Pressable>
              ))}
            </View>
            <TextInput
              value={giftNote}
              onChangeText={setGiftNote}
              placeholder="Note (e.g. Friend access)"
              placeholderTextColor={theme.subtle}
              style={[styles.input, { backgroundColor: theme.surface, borderColor: theme.border, color: theme.text }]}
            />
            <Pressable
              onPress={() => void handleGrantPro()}
              style={[styles.primaryBtn, { backgroundColor: theme.primary }]}
            >
              <Text style={styles.smallBtnTextWhite}>Grant Friend Pro</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Add Meal to User Modal */}
      <Modal
        visible={mealUser !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setMealUser(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.cardTitle, { color: theme.text }]}>
                Add meal for {mealUser?.name}
              </Text>
              <Pressable onPress={() => setMealUser(null)}>
                <X size={20} color={theme.muted} />
              </Pressable>
            </View>
            <View style={styles.chipRow}>
              {MEAL_SLOTS.map((s) => (
                <Pressable
                  key={s.key}
                  onPress={() => setUserMealSlot(s.key)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: userMealSlot === s.key ? theme.primary : theme.surface,
                      borderColor: userMealSlot === s.key ? theme.primary : theme.border,
                    },
                  ]}
                >
                  <Text style={{ color: userMealSlot === s.key ? '#fff' : theme.muted, fontSize: 11, fontWeight: '600' }}>
                    {s.shortLabel}
                  </Text>
                </Pressable>
              ))}
            </View>
            <TextInput
              value={userMealName}
              onChangeText={setUserMealName}
              placeholder="Meal name"
              placeholderTextColor={theme.subtle}
              style={[styles.input, { backgroundColor: theme.surface, borderColor: theme.border, color: theme.text }]}
            />
            <View style={styles.gridRow}>
              <TextInput
                value={userMealServing}
                onChangeText={setUserMealServing}
                placeholder="Serving"
                placeholderTextColor={theme.subtle}
                style={[styles.input, { flex: 1, backgroundColor: theme.surface, borderColor: theme.border, color: theme.text }]}
              />
              <TextInput
                value={userMealCalories}
                onChangeText={setUserMealCalories}
                keyboardType="numeric"
                placeholder="kcal"
                placeholderTextColor={theme.subtle}
                style={[styles.input, { flex: 1, backgroundColor: theme.surface, borderColor: theme.border, color: theme.text }]}
              />
            </View>
            <View style={styles.gridRow}>
              <TextInput
                value={userMealProtein}
                onChangeText={setUserMealProtein}
                keyboardType="numeric"
                placeholder="Protein g"
                placeholderTextColor={theme.subtle}
                style={[styles.input, { flex: 1, backgroundColor: theme.surface, borderColor: theme.border, color: theme.text }]}
              />
              <TextInput
                value={userMealCarbs}
                onChangeText={setUserMealCarbs}
                keyboardType="numeric"
                placeholder="Carbs g"
                placeholderTextColor={theme.subtle}
                style={[styles.input, { flex: 1, backgroundColor: theme.surface, borderColor: theme.border, color: theme.text }]}
              />
              <TextInput
                value={userMealFat}
                onChangeText={setUserMealFat}
                keyboardType="numeric"
                placeholder="Fat g"
                placeholderTextColor={theme.subtle}
                style={[styles.input, { flex: 1, backgroundColor: theme.surface, borderColor: theme.border, color: theme.text }]}
              />
            </View>
            <Pressable
              onPress={() => void handleAddMealToUser()}
              style={[styles.primaryBtn, { backgroundColor: theme.primary }]}
            >
              <Text style={styles.smallBtnTextWhite}>Save meal</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Create / Edit Catalog Meal Modal */}
      <Modal
        visible={foodModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setFoodModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { maxHeight: '88%', backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.cardTitle, { color: theme.text }]}>
                {editingFoodId ? 'Edit meal' : 'Add catalog meal'}
              </Text>
              <Pressable onPress={() => setFoodModalOpen(false)}>
                <X size={20} color={theme.muted} />
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={{ gap: 10 }} keyboardShouldPersistTaps="handled">
              <TextInput
                value={foodForm.name}
                onChangeText={(v) => setFoodForm((f) => ({ ...f, name: v }))}
                placeholder="Meal name"
                placeholderTextColor={theme.subtle}
                style={[styles.input, { backgroundColor: theme.surface, borderColor: theme.border, color: theme.text }]}
              />
              <View style={styles.chipRow}>
                {FOOD_CATEGORIES.map((cat) => (
                  <Pressable
                    key={cat}
                    onPress={() => setFoodForm((f) => ({ ...f, category: cat }))}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: foodForm.category === cat ? theme.primary : theme.surface,
                        borderColor: foodForm.category === cat ? theme.primary : theme.border,
                      },
                    ]}
                  >
                    <Text style={{ color: foodForm.category === cat ? '#fff' : theme.muted, fontSize: 11, fontWeight: '600' }}>
                      {cat}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <View style={styles.gridRow}>
                <TextInput
                  value={foodForm.servingLabel}
                  onChangeText={(v) => setFoodForm((f) => ({ ...f, servingLabel: v }))}
                  placeholder="Serving label"
                  placeholderTextColor={theme.subtle}
                  style={[styles.input, { flex: 1, backgroundColor: theme.surface, borderColor: theme.border, color: theme.text }]}
                />
                <TextInput
                  value={foodForm.calories}
                  onChangeText={(v) => setFoodForm((f) => ({ ...f, calories: v }))}
                  keyboardType="numeric"
                  placeholder="kcal"
                  placeholderTextColor={theme.subtle}
                  style={[styles.input, { flex: 0.7, backgroundColor: theme.surface, borderColor: theme.border, color: theme.text }]}
                />
              </View>
              <View style={styles.gridRow}>
                <TextInput
                  value={foodForm.proteinG}
                  onChangeText={(v) => setFoodForm((f) => ({ ...f, proteinG: v }))}
                  keyboardType="numeric"
                  placeholder="P (g)"
                  placeholderTextColor={theme.subtle}
                  style={[styles.input, { flex: 1, backgroundColor: theme.surface, borderColor: theme.border, color: theme.text }]}
                />
                <TextInput
                  value={foodForm.carbsG}
                  onChangeText={(v) => setFoodForm((f) => ({ ...f, carbsG: v }))}
                  keyboardType="numeric"
                  placeholder="C (g)"
                  placeholderTextColor={theme.subtle}
                  style={[styles.input, { flex: 1, backgroundColor: theme.surface, borderColor: theme.border, color: theme.text }]}
                />
                <TextInput
                  value={foodForm.fatG}
                  onChangeText={(v) => setFoodForm((f) => ({ ...f, fatG: v }))}
                  keyboardType="numeric"
                  placeholder="F (g)"
                  placeholderTextColor={theme.subtle}
                  style={[styles.input, { flex: 1, backgroundColor: theme.surface, borderColor: theme.border, color: theme.text }]}
                />
                <TextInput
                  value={foodForm.fiberG}
                  onChangeText={(v) => setFoodForm((f) => ({ ...f, fiberG: v }))}
                  keyboardType="numeric"
                  placeholder="Fib"
                  placeholderTextColor={theme.subtle}
                  style={[styles.input, { flex: 1, backgroundColor: theme.surface, borderColor: theme.border, color: theme.text }]}
                />
              </View>
              <View style={styles.chipRow}>
                {(['veg', 'vegan', 'egg', 'non_veg'] as FoodDietTag[]).map((d) => (
                  <Pressable
                    key={d}
                    onPress={() => setFoodForm((f) => ({ ...f, diet: d }))}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: foodForm.diet === d ? theme.primary : theme.surface,
                        borderColor: foodForm.diet === d ? theme.primary : theme.border,
                      },
                    ]}
                  >
                    <Text style={{ color: foodForm.diet === d ? '#fff' : theme.muted, fontSize: 11, fontWeight: '600' }}>
                      {d.replace('_', '-')}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <TextInput
                value={foodForm.healthTip}
                onChangeText={(v) => setFoodForm((f) => ({ ...f, healthTip: v }))}
                placeholder="Health tip (optional)"
                placeholderTextColor={theme.subtle}
                style={[styles.input, { backgroundColor: theme.surface, borderColor: theme.border, color: theme.text }]}
              />
              <TextInput
                value={foodForm.ingredientsText}
                onChangeText={(v) => setFoodForm((f) => ({ ...f, ingredientsText: v }))}
                placeholder="Ingredients (one per line)"
                placeholderTextColor={theme.subtle}
                multiline
                style={[styles.textarea, { backgroundColor: theme.surface, borderColor: theme.border, color: theme.text }]}
              />
              <TextInput
                value={foodForm.instructionsText}
                onChangeText={(v) => setFoodForm((f) => ({ ...f, instructionsText: v }))}
                placeholder="Steps / how to make (one per line)"
                placeholderTextColor={theme.subtle}
                multiline
                style={[styles.textarea, { backgroundColor: theme.surface, borderColor: theme.border, color: theme.text }]}
              />
              <Pressable
                disabled={busyId === 'save-food'}
                onPress={() => void handleSaveFood()}
                style={[styles.primaryBtn, { backgroundColor: theme.primary }]}
              >
                <Text style={styles.smallBtnTextWhite}>
                  {busyId === 'save-food' ? 'Saving...' : editingFoodId ? 'Save changes' : 'Add meal'}
                </Text>
              </Pressable>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12, paddingBottom: 32 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  eyebrow: { fontSize: 11, fontWeight: '700', letterSpacing: 0.6 },
  title: { fontSize: 22, fontWeight: '800', letterSpacing: -0.3 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  tabGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tabBtn: {
    width: '48.5%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 8,
  },
  tabText: { fontSize: 12, fontWeight: '700' },
  loadingWrap: { paddingVertical: 40, alignItems: 'center', gap: 10 },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  kpiCard: { width: '48.5%', borderRadius: 18, borderWidth: 1, padding: 14, gap: 4 },
  kpiLabel: { fontSize: 11, fontWeight: '600' },
  kpiVal: { fontSize: 22, fontWeight: '800' },
  kpiSub: { fontSize: 11 },
  card: { borderRadius: 18, borderWidth: 1, padding: 14, gap: 8 },
  cardTitle: { fontSize: 15, fontWeight: '700' },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  recentRow: { flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 1, paddingTop: 10, marginTop: 2 },
  rowTitle: { fontSize: 14, fontWeight: '700' },
  rowSub: { fontSize: 12 },
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, height: 42 },
  searchInput: { flex: 1, fontSize: 13 },
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 2 },
  smallBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 34, paddingHorizontal: 11, borderRadius: 10, justifyContent: 'center' },
  smallBtnText: { fontSize: 12, fontWeight: '600' },
  smallBtnTextWhite: { color: '#fff', fontSize: 12, fontWeight: '700' },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 42, paddingHorizontal: 14, borderRadius: 12, justifyContent: 'center' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  modalSheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: 1, padding: 20, gap: 12 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { paddingHorizontal: 10, paddingVertical: 7, borderRadius: 10, borderWidth: 1 },
  input: { height: 42, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, fontSize: 13 },
  textarea: { minHeight: 74, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 13, textAlignVertical: 'top' },
  gridRow: { flexDirection: 'row', gap: 8 },
  primaryBtn: { height: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
