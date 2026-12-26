import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Check,
  CreditCard,
  Download,
  Eye,
  EyeOff,
  Gift,
  LayoutDashboard,
  Loader2,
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
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import { toDateKey } from '../nutrition/rules.ts';
import {
  FOOD_CATEGORIES,
  MEAL_SLOTS,
  type MealDifficulty,
  type MealSlot,
  type ProMealItem,
  type UiSettings,
} from '../nutrition/types.ts';

type AdminTab = 'overview' | 'users' | 'transactions' | 'foods';

interface AdminUserRow {
  id: number;
  uid: string;
  email: string;
  name: string;
  goal: string;
  dietPreference: string;
  isAdmin: boolean;
  isEnvAdmin: boolean;
  isPro: boolean;
  planId: string;
  currentPeriodEnd: string | null;
  grantedBy: string | null;
  grantNote: string | null;
  totalMeals: number;
  totalSpentInr: number;
  createdAt: string;
}

interface AdminTransactionRow {
  id: number;
  profileId: number;
  userName: string;
  userEmail: string;
  planId: string;
  amountPaise: number;
  amountInr: number;
  currency: string;
  provider: string;
  providerOrderId: string;
  providerPaymentId: string | null;
  status: string;
  createdAt: string;
  paidAt: string | null;
}

interface AdminMetrics {
  totalUsers: number;
  activeProUsers: number;
  friendProUsers: number;
  paidProUsers: number;
  adminUsers: number;
  totalMealsLogged: number;
  totalOrders: number;
  paidOrdersCount: number;
  pendingOrders: number;
  failedOrders: number;
  totalRevenueInr: number;
  customFoodsCount: number;
}

interface AdminViewProps {
  currentUiSettings: UiSettings;
  onCatalogUpdated: () => void;
  onNotify: (msg: string) => void;
}

const GRANT_DURATIONS: Array<{ label: string; days: number | null }> = [
  { label: '30 days', days: 30 },
  { label: '90 days', days: 90 },
  { label: '6 months', days: 180 },
  { label: '1 year', days: 365 },
  { label: 'Lifetime', days: null },
];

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

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function AdminView({
  currentUiSettings,
  onCatalogUpdated,
  onNotify,
}: AdminViewProps) {
  const foodFormRef = useRef<HTMLFormElement>(null);

  const [subTab, setSubTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const [metrics, setMetrics] = useState<AdminMetrics | null>(null);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [transactions, setTransactions] = useState<AdminTransactionRow[]>([]);
  const [foods, setFoods] = useState<ProMealItem[]>([]);
  const [builtInCount, setBuiltInCount] = useState(0);

  // Filters
  const [userSearch, setUserSearch] = useState('');
  const [userFilter, setUserFilter] = useState<'all' | 'pro' | 'friend' | 'free' | 'admin'>('all');
  const [txFilter, setTxFilter] = useState<'all' | 'paid' | 'created' | 'failed'>('all');

  // Friend Pro gift modal
  const [giftTarget, setGiftTarget] = useState<AdminUserRow | null>(null);
  const [giftDays, setGiftDays] = useState<number | null>(null);
  const [giftNote, setGiftNote] = useState('Friend pass');

  // Admin add meal to user modal
  const [mealTarget, setMealTarget] = useState<AdminUserRow | null>(null);
  const [mealDate, setMealDate] = useState(toDateKey());
  const [mealSlot, setMealSlot] = useState<MealSlot>('lunch');
  const [mealName, setMealName] = useState('');
  const [mealServing, setMealServing] = useState('1 bowl');
  const [mealQty, setMealQty] = useState('1');
  const [mealCals, setMealCals] = useState('250');
  const [mealProtein, setMealProtein] = useState('12');
  const [mealCarbs, setMealCarbs] = useState('28');
  const [mealFat, setMealFat] = useState('8');
  const [mealFiber, setMealFiber] = useState('4');

  // Catalog food form & filters (handles both adding new & editing any existing meal)
  const [editingMealId, setEditingMealId] = useState<string | null>(null);
  const [foodSearch, setFoodSearch] = useState('');
  const [foodCategoryFilter, setFoodCategoryFilter] = useState<string>('all');
  const [foodStatusFilter, setFoodStatusFilter] = useState<'all' | 'custom' | 'edited' | 'hidden'>('all');
  const [foodName, setFoodName] = useState('');
  const [foodCategory, setFoodCategory] = useState('Protein Mains');
  const [foodServing, setFoodServing] = useState('1 bowl (180g)');
  const [foodCals, setFoodCals] = useState('240');
  const [foodProtein, setFoodProtein] = useState('18');
  const [foodCarbs, setFoodCarbs] = useState('12');
  const [foodFat, setFoodFat] = useState('11');
  const [foodFiber, setFoodFiber] = useState('3');
  const [foodDiet, setFoodDiet] = useState<'veg' | 'vegan' | 'egg' | 'non_veg'>('veg');
  const [foodPopular, setFoodPopular] = useState(true);
  const [foodPrepMin, setFoodPrepMin] = useState('10');
  const [foodCookMin, setFoodCookMin] = useState('15');
  const [foodDifficulty, setFoodDifficulty] = useState<MealDifficulty>('Easy');
  const [foodIngredientsText, setFoodIngredientsText] = useState('');
  const [foodInstructionsText, setFoodInstructionsText] = useState('');
  const [foodHealthTip, setFoodHealthTip] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [ovRes, usersRes, txRes, foodsRes] = await Promise.all([
        authFetch('/api/admin/overview'),
        authFetch('/api/admin/users'),
        authFetch('/api/admin/transactions'),
        authFetch('/api/admin/foods'),
      ]);

      if (!ovRes.ok) {
        const body = (await ovRes.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'Could not load admin panel.');
      }

      const [ovData, usersData, txData, foodsData] = (await Promise.all([
        ovRes.json(),
        usersRes.json(),
        txRes.json(),
        foodsRes.json(),
      ])) as [
        { metrics: AdminMetrics; uiSettings: UiSettings },
        { users: AdminUserRow[] },
        { transactions: AdminTransactionRow[] },
        { foods: ProMealItem[]; builtInCount: number },
      ];

      setMetrics(ovData.metrics);
      setUsers(usersData.users || []);
      setTransactions(txData.transactions || []);
      setFoods(foodsData.foods || []);
      setBuiltInCount(foodsData.builtInCount || 0);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach admin API.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (q && !u.name.toLowerCase().includes(q) && !u.email.toLowerCase().includes(q)) {
        return false;
      }
      if (userFilter === 'pro') return u.isPro;
      if (userFilter === 'friend') return u.isPro && u.planId === 'friend_free';
      if (userFilter === 'free') return !u.isPro;
      if (userFilter === 'admin') return u.isAdmin;
      return true;
    });
  }, [users, userSearch, userFilter]);

  const filteredTx = useMemo(
    () => (txFilter === 'all' ? transactions : transactions.filter((t) => t.status === txFilter)),
    [transactions, txFilter]
  );

  const filteredFoods = useMemo(() => {
    const q = foodSearch.trim().toLowerCase();
    return foods.filter((item) => {
      if (
        q &&
        !item.name.toLowerCase().includes(q) &&
        !item.category.toLowerCase().includes(q) &&
        !item.servingLabel.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (foodCategoryFilter !== 'all' && item.category !== foodCategoryFilter) {
        return false;
      }
      if (foodStatusFilter === 'custom') return Boolean(item.isCustom);
      if (foodStatusFilter === 'edited') return Boolean(item.isEdited);
      if (foodStatusFilter === 'hidden') return Boolean(item.isHidden);
      return true;
    });
  }, [foods, foodSearch, foodCategoryFilter, foodStatusFilter]);

  const activeMealsCount = useMemo(() => foods.filter((f) => !f.isHidden).length, [foods]);

  const chartData = useMemo(() => {
    if (!metrics) return [];
    return [
      { label: 'Paid', count: metrics.paidOrdersCount },
      { label: 'Pending', count: metrics.pendingOrders },
      { label: 'Failed', count: metrics.failedOrders },
      { label: 'Friend Pro', count: metrics.friendProUsers },
    ];
  }, [metrics]);

  const handleConfirmGift = async () => {
    if (!giftTarget) return;
    setBusyKey(`gift-${giftTarget.id}`);
    try {
      const res = await authFetch(`/api/admin/users/${giftTarget.id}/grant-pro`, {
        method: 'POST',
        body: JSON.stringify({ durationDays: giftDays, note: giftNote }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(body.error || 'Could not gift Pro access.');
      onNotify(`Free Pro granted to ${giftTarget.name}`);
      setGiftTarget(null);
      await loadAll();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to grant access.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleRevokePro = async (userRow: AdminUserRow) => {
    setBusyKey(`revoke-${userRow.id}`);
    try {
      const res = await authFetch(`/api/admin/users/${userRow.id}/revoke-pro`, {
        method: 'POST',
      });
      if (!res.ok) throw new Error('Could not revoke Pro access.');
      onNotify(`Pro revoked for ${userRow.name}`);
      await loadAll();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to revoke Pro.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleAdminRole = async (userRow: AdminUserRow) => {
    setBusyKey(`role-${userRow.id}`);
    try {
      const res = await authFetch(`/api/admin/users/${userRow.id}/role`, {
        method: 'POST',
        body: JSON.stringify({ isAdmin: !userRow.isAdmin }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(body.error || 'Could not update role.');
      onNotify(`${userRow.name} is now ${!userRow.isAdmin ? 'an Admin' : 'a regular user'}`);
      await loadAll();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update role.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleAddMealForUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mealTarget || !mealName.trim()) return;
    setBusyKey(`meal-${mealTarget.id}`);
    try {
      const res = await authFetch(`/api/admin/users/${mealTarget.id}/meals`, {
        method: 'POST',
        body: JSON.stringify({
          date: mealDate,
          slot: mealSlot,
          name: mealName.trim(),
          servingLabel: mealServing.trim() || '1 serving',
          quantity: Math.max(0.25, Number(mealQty) || 1),
          calories: Math.max(0, Number(mealCals) || 0),
          proteinG: Math.max(0, Number(mealProtein) || 0),
          carbsG: Math.max(0, Number(mealCarbs) || 0),
          fatG: Math.max(0, Number(mealFat) || 0),
          fiberG: Math.max(0, Number(mealFiber) || 0),
        }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(body.error || 'Could not log meal.');
      onNotify(`Added ${mealName.trim()} to ${mealTarget.name}'s diary`);
      setMealName('');
      setMealTarget(null);
      await loadAll();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to add meal.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleMarkOrderPaid = async (tx: AdminTransactionRow) => {
    setBusyKey(`tx-${tx.id}`);
    try {
      const res = await authFetch(`/api/admin/transactions/${tx.id}/mark-paid`, {
        method: 'POST',
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(body.error || 'Could not mark order paid.');
      onNotify(`Order ${tx.providerOrderId} marked paid`);
      await loadAll();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update order.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleExportCsv = () => {
    const header = ['Order ID', 'Payment ID', 'User', 'Email', 'Plan', 'Amount (INR)', 'Status', 'Created At'];
    const rows = filteredTx.map((t) =>
      [
        t.providerOrderId,
        t.providerPaymentId || '',
        t.userName,
        t.userEmail,
        t.planId,
        t.amountInr,
        t.status,
        t.createdAt,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
    const csv = [header.map(escapeCsvCell).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vitalplate-transactions-${toDateKey()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const resetFoodForm = () => {
    setEditingMealId(null);
    setFoodName('');
    setFoodCategory('Protein Mains');
    setFoodServing('1 bowl (180g)');
    setFoodCals('240');
    setFoodProtein('18');
    setFoodCarbs('12');
    setFoodFat('11');
    setFoodFiber('3');
    setFoodDiet('veg');
    setFoodPopular(true);
    setFoodPrepMin('10');
    setFoodCookMin('15');
    setFoodDifficulty('Easy');
    setFoodIngredientsText('');
    setFoodInstructionsText('');
    setFoodHealthTip('');
  };

  const handleStartEditFood = (item: ProMealItem) => {
    setEditingMealId(item.id);
    setFoodName(item.name);
    setFoodCategory(item.category);
    setFoodServing(item.servingLabel);
    setFoodCals(String(item.calories));
    setFoodProtein(String(item.proteinG));
    setFoodCarbs(String(item.carbsG));
    setFoodFat(String(item.fatG));
    setFoodFiber(String(item.fiberG));
    setFoodDiet(item.diet);
    setFoodPopular(Boolean(item.popular));
    setFoodPrepMin(String(item.prepTimeMin ?? 10));
    setFoodCookMin(String(item.cookTimeMin ?? 15));
    setFoodDifficulty(item.difficulty || 'Easy');
    setFoodIngredientsText((item.ingredients || []).join('\n'));
    setFoodInstructionsText((item.instructions || []).join('\n'));
    setFoodHealthTip(item.healthTip || '');
    window.setTimeout(() => {
      foodFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 40);
  };

  const handleSaveCatalogFood = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!foodName.trim()) {
      onNotify('Enter a meal name.');
      return;
    }
    const ingredients = foodIngredientsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const instructions = foodInstructionsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    const payload = {
      name: foodName.trim(),
      category: foodCategory,
      servingLabel: foodServing.trim() || '1 serving',
      calories: Math.max(0, Number(foodCals) || 0),
      proteinG: Math.max(0, Number(foodProtein) || 0),
      carbsG: Math.max(0, Number(foodCarbs) || 0),
      fatG: Math.max(0, Number(foodFat) || 0),
      fiberG: Math.max(0, Number(foodFiber) || 0),
      diet: foodDiet,
      popular: foodPopular,
      prepTimeMin: Math.max(0, Math.round(Number(foodPrepMin) || 0)),
      cookTimeMin: Math.max(0, Math.round(Number(foodCookMin) || 0)),
      difficulty: foodDifficulty,
      ingredients,
      instructions,
      healthTip: foodHealthTip.trim(),
    };

    const isEditing = Boolean(editingMealId);
    setBusyKey(isEditing ? `food-save-${editingMealId}` : 'food-add');
    try {
      const res = await authFetch(
        isEditing ? `/api/admin/foods/${encodeURIComponent(editingMealId!)}` : '/api/admin/foods',
        {
          method: isEditing ? 'PUT' : 'POST',
          body: JSON.stringify(payload),
        }
      );
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(body.error || (isEditing ? 'Could not update meal.' : 'Could not add meal.'));
      }
      onNotify(
        isEditing
          ? `Updated "${foodName.trim()}" across Food Search & Pro Meals`
          : `Added "${foodName.trim()}" to Food Search & Pro Meals`
      );
      resetFoodForm();
      onCatalogUpdated();
      await loadAll();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save catalog meal.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteCatalogFood = async (food: ProMealItem) => {
    setBusyKey(`food-del-${food.id}`);
    try {
      const res = await authFetch(`/api/admin/foods/${encodeURIComponent(food.id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Could not update meal.');
      const body = (await res.json().catch(() => ({}))) as { status?: string };
      if (editingMealId === food.id) resetFoodForm();
      onNotify(
        body.status === 'hidden'
          ? `Hidden "${food.name}" from users (click Restore anytime)`
          : `Deleted "${food.name}" from catalog`
      );
      onCatalogUpdated();
      await loadAll();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to remove meal.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleRestoreCatalogFood = async (food: ProMealItem) => {
    setBusyKey(`food-res-${food.id}`);
    try {
      const res = await authFetch(`/api/admin/foods/${encodeURIComponent(food.id)}/restore`, {
        method: 'POST',
      });
      if (!res.ok) throw new Error('Could not restore meal.');
      onNotify(`Restored "${food.name}" to Food Search & Pro Meals`);
      onCatalogUpdated();
      await loadAll();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to restore meal.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleResetCatalogFood = async (food: ProMealItem) => {
    setBusyKey(`food-reset-${food.id}`);
    try {
      const res = await authFetch(`/api/admin/foods/${encodeURIComponent(food.id)}/reset`, {
        method: 'POST',
      });
      if (!res.ok) throw new Error('Could not reset meal.');
      if (editingMealId === food.id) resetFoodForm();
      onNotify(`Reset "${food.name}" back to original defaults`);
      onCatalogUpdated();
      await loadAll();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to reset meal.');
    } finally {
      setBusyKey(null);
    }
  };

  const navItems: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'users', label: 'Users & Friends', icon: Users },
    { id: 'transactions', label: 'Transactions', icon: CreditCard },
    { id: 'foods', label: 'Meals Catalog', icon: Utensils },
  ];

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex items-start justify-between gap-3 sm:items-end">
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-wide text-[#007B5F] uppercase dark:text-[#34D8AE]">
            Admin Console
          </p>
          <h1 className="mt-1 font-display text-xl font-bold tracking-tight text-[#111A17] dark:text-[#EEF4F1] sm:text-3xl">
            Manage users &amp; meals
          </h1>
        </div>
        <button
          type="button"
          onClick={() => void loadAll()}
          disabled={loading}
          aria-label="Refresh admin data"
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl border border-[#DCE5E0] bg-white px-3 text-xs font-semibold text-[#111A17] hover:bg-[#F3F7F5] dark:border-[#24342E] dark:bg-[#131C19] dark:text-[#EEF4F1] dark:hover:bg-[#1B2823] sm:px-4"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span className="hidden sm:inline">Refresh data</span>
        </button>
      </div>

      {/* Sub-navigation tabs: 2x2 grid on mobile (zero clipping), crisp underline tabs on sm+ */}
      <div
        role="tablist"
        aria-label="Admin sections"
        className="grid grid-cols-2 gap-2 sm:flex sm:items-center sm:gap-1 sm:border-b sm:border-[#E3EBE7] sm:dark:border-[#1F2E28]"
      >
        {navItems.map(({ id, label, icon: Icon }) => {
          const active = subTab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSubTab(id)}
              className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors sm:min-h-0 sm:justify-start sm:rounded-none sm:border-0 sm:border-b-2 sm:px-4 sm:py-3 sm:text-sm sm:font-medium sm:whitespace-nowrap ${
                active
                  ? 'border-[var(--vp-brand,#009B77)] bg-[#E7F6F1] text-[#007B5F] dark:bg-[#163029] dark:text-[#34D8AE] sm:bg-transparent sm:text-[#111A17] sm:dark:bg-transparent sm:dark:text-[#EEF4F1]'
                  : 'border-[#E3EBE7] bg-white text-[#5B6E67] hover:text-[#111A17] dark:border-[#1F2E28] dark:bg-[#131C19] dark:text-[#93A9A0] dark:hover:text-[#EEF4F1] sm:border-transparent sm:bg-transparent sm:dark:bg-transparent'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </div>

      {error && (
        <div role="alert" className="rounded-2xl bg-[#FEF2F2] px-4 py-3 text-sm text-[#B91C1C] dark:bg-[#2F1616] dark:text-[#FCA5A5]">
          {error}
        </div>
      )}

      {loading && !metrics ? (
        <div className="flex items-center justify-center py-20 text-sm text-[#556660] dark:text-[#96ACA3]">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-[var(--vp-brand,#009B77)]" />
          Loading admin console...
        </div>
      ) : (
        <>
          {/* ========== OVERVIEW ========== */}
          {subTab === 'overview' && metrics && (
            <div className="space-y-5 sm:space-y-6">
              <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
                {[
                  {
                    label: 'Total users',
                    value: metrics.totalUsers.toLocaleString('en-IN'),
                    sub: `${metrics.totalMealsLogged} meals logged`,
                  },
                  {
                    label: 'Active Pro',
                    value: metrics.activeProUsers.toLocaleString('en-IN'),
                    sub: `${metrics.paidProUsers} paid · ${metrics.friendProUsers} friend`,
                  },
                  {
                    label: 'Total revenue',
                    value: `₹${metrics.totalRevenueInr.toLocaleString('en-IN')}`,
                    sub: `${metrics.paidOrdersCount} paid orders`,
                  },
                  {
                    label: 'Pending / Failed',
                    value: `${metrics.pendingOrders} / ${metrics.failedOrders}`,
                    sub: `${metrics.customFoodsCount} custom meals`,
                  },
                ].map((card) => (
                  <div
                    key={card.label}
                    className="min-w-0 rounded-2xl border border-[#E3EBE7] bg-white p-4 dark:border-[#1F2E28] dark:bg-[#131C19] sm:p-5"
                  >
                    <div className="truncate text-[11px] font-medium text-[#5B6E67] dark:text-[#93A9A0] sm:text-xs">
                      {card.label}
                    </div>
                    <div className="mt-1.5 truncate font-mono text-xl font-bold tabular-nums text-[#111A17] dark:text-[#EEF4F1] sm:mt-2 sm:text-2xl">
                      {card.value}
                    </div>
                    <div className="mt-1 truncate text-[11px] text-[#697C75] dark:text-[#869C94] sm:text-xs">
                      {card.sub}
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid gap-5 lg:grid-cols-2 lg:gap-6">
                <section className="min-w-0 rounded-3xl border border-[#E3EBE7] bg-white p-4 dark:border-[#1F2E28] dark:bg-[#131C19] sm:p-5">
                  <h2 className="font-display text-base font-semibold text-[#111A17] dark:text-[#EEF4F1]">
                    Orders &amp; Pro access breakdown
                  </h2>
                  <div className="mt-4 h-48 sm:h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                        <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} width={28} />
                        <Tooltip />
                        <Bar
                          dataKey="count"
                          fill={currentUiSettings.primaryColor || '#009B77'}
                          radius={[8, 8, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </section>

                <section className="min-w-0 rounded-3xl border border-[#E3EBE7] bg-white p-4 dark:border-[#1F2E28] dark:bg-[#131C19] sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-base font-semibold text-[#111A17] dark:text-[#EEF4F1]">
                      Recent users
                    </h2>
                    <button
                      type="button"
                      onClick={() => setSubTab('users')}
                      className="text-xs font-semibold text-[var(--vp-brand,#009B77)] hover:underline"
                    >
                      Manage all
                    </button>
                  </div>
                  <div className="mt-3 divide-y divide-[#EDF2EF] dark:divide-[#1C2A24]">
                    {users.slice(0, 5).map((u) => (
                      <div key={u.id} className="flex items-center justify-between gap-3 py-3">
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium text-[#111A17] dark:text-[#EEF4F1]">
                            {u.name}
                          </div>
                          <div className="truncate text-xs text-[#5B6E67] dark:text-[#93A9A0]">
                            {u.email}
                          </div>
                        </div>
                        <span className="shrink-0 text-xs font-semibold text-[#007B5F] dark:text-[#34D8AE]">
                          {formatPlanBadge(u.planId, u.isPro)}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            </div>
          )}

          {/* ========== USERS & FRIENDS ========== */}
          {subTab === 'users' && (
            <div className="space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative flex-1 sm:max-w-sm">
                  <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#647770]" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search user name or email..."
                    aria-label="Search users"
                    className="h-10 w-full rounded-xl border border-[#DCE5E0] bg-white pr-4 pl-10 text-sm text-[#111A17] outline-none focus:border-[var(--vp-brand,#009B77)] dark:border-[#24342E] dark:bg-[#131C19] dark:text-[#EEF4F1]"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(['all', 'pro', 'friend', 'free', 'admin'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setUserFilter(f)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                        userFilter === f
                          ? 'bg-[var(--vp-brand,#009B77)] text-white'
                          : 'border border-[#E3EBE7] bg-white text-[#556660] hover:bg-[#F3F7F5] dark:border-[#24342E] dark:bg-[#131C19] dark:text-[#96ACA3]'
                      }`}
                    >
                      {f === 'friend' ? 'Friend free' : f}
                    </button>
                  ))}
                </div>
              </div>

              {/* Mobile card layout (zero horizontal scrolling) */}
              <div className="space-y-3 md:hidden">
                {filteredUsers.map((u) => (
                  <div
                    key={u.id}
                    className="space-y-3 rounded-2xl border border-[#E3EBE7] bg-white p-4 dark:border-[#1F2E28] dark:bg-[#131C19]"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-[#111A17] dark:text-[#EEF4F1]">
                          {u.name}
                          {u.isAdmin && (
                            <span className="ml-1.5 text-[11px] font-semibold text-[#4F46E5] dark:text-[#818CF8]">
                              · Admin
                            </span>
                          )}
                        </div>
                        <div className="truncate text-xs text-[#5B6E67] dark:text-[#93A9A0]">
                          {u.email}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 text-xs font-semibold ${
                          u.isPro
                            ? u.planId === 'friend_free'
                              ? 'text-[#7C3AED] dark:text-[#C4B5FD]'
                              : 'text-[#007B5F] dark:text-[#34D8AE]'
                            : 'text-[#697C75] dark:text-[#869C94]'
                        }`}
                      >
                        {formatPlanBadge(u.planId, u.isPro)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#5B6E67] dark:text-[#93A9A0]">
                      <span>
                        Meals:{' '}
                        <strong className="font-mono tabular-nums text-[#111A17] dark:text-[#EEF4F1]">
                          {u.totalMeals}
                        </strong>
                      </span>
                      <span>
                        Spent:{' '}
                        <strong className="font-mono tabular-nums text-[#111A17] dark:text-[#EEF4F1]">
                          ₹{u.totalSpentInr.toLocaleString('en-IN')}
                        </strong>
                      </span>
                      {u.isPro && u.currentPeriodEnd && (
                        <span>
                          Until{' '}
                          {new Date(u.currentPeriodEnd).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 border-t border-[#EDF2EF] pt-3 dark:border-[#1C2A24]">
                      <button
                        type="button"
                        onClick={() => {
                          setGiftTarget(u);
                          setGiftDays(null);
                          setGiftNote(u.grantNote || 'Friend free access');
                        }}
                        className="inline-flex h-9 items-center gap-1 rounded-lg bg-[#E7F6F1] px-3 text-xs font-semibold text-[#007B5F] hover:bg-[#D4EFE6] dark:bg-[#163029] dark:text-[#34D8AE]"
                      >
                        <Gift className="h-3.5 w-3.5" />
                        Gift Pro
                      </button>
                      {u.isPro && (
                        <button
                          type="button"
                          disabled={busyKey === `revoke-${u.id}`}
                          onClick={() => void handleRevokePro(u)}
                          className="inline-flex h-9 items-center rounded-lg border border-[#F5C2C2] px-3 text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2] dark:border-[#5C2626] dark:text-[#FCA5A5] dark:hover:bg-[#2F1616]"
                        >
                          Revoke
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setMealTarget(u)}
                        className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#DCE5E0] px-3 text-xs font-medium text-[#3D4E47] hover:bg-[#F3F7F5] dark:border-[#24342E] dark:text-[#B4C6BF] dark:hover:bg-[#1B2823]"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Meal
                      </button>
                      {!u.isEnvAdmin && (
                        <button
                          type="button"
                          disabled={busyKey === `role-${u.id}`}
                          onClick={() => void handleToggleAdminRole(u)}
                          className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#DCE5E0] px-3 text-xs font-medium text-[#3D4E47] hover:bg-[#F3F7F5] dark:border-[#24342E] dark:text-[#B4C6BF] dark:hover:bg-[#1B2823]"
                        >
                          <Shield className="h-3.5 w-3.5" />
                          {u.isAdmin ? 'Demote' : 'Make Admin'}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
                {filteredUsers.length === 0 && (
                  <div className="rounded-2xl border border-[#E3EBE7] bg-white px-5 py-10 text-center text-sm text-[#5B6E67] dark:border-[#1F2E28] dark:bg-[#131C19] dark:text-[#93A9A0]">
                    No users match your search.
                  </div>
                )}
              </div>

              {/* Desktop table layout */}
              <div className="hidden overflow-hidden rounded-3xl border border-[#E3EBE7] bg-white dark:border-[#1F2E28] dark:bg-[#131C19] md:block">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] text-left text-sm">
                    <thead className="border-b border-[#E3EBE7] bg-[#F8FBFA] text-xs font-semibold text-[#556660] dark:border-[#1F2E28] dark:bg-[#0F1714] dark:text-[#96ACA3]">
                      <tr>
                        <th className="px-5 py-3">User</th>
                        <th className="px-4 py-3">Access</th>
                        <th className="px-4 py-3">Meals</th>
                        <th className="px-4 py-3">Spent</th>
                        <th className="px-5 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EDF2EF] dark:divide-[#1C2A24]">
                      {filteredUsers.map((u) => (
                        <tr key={u.id}>
                          <td className="px-5 py-3.5">
                            <div className="font-medium text-[#111A17] dark:text-[#EEF4F1]">
                              {u.name}{' '}
                              {u.isAdmin && (
                                <span className="ml-1 text-[11px] font-semibold text-[#4F46E5] dark:text-[#818CF8]">
                                  · Admin
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-[#5B6E67] dark:text-[#93A9A0]">
                              {u.email}
                            </div>
                          </td>
                          <td className="px-4 py-3.5">
                            <div
                              className={`text-xs font-semibold ${
                                u.isPro
                                  ? u.planId === 'friend_free'
                                    ? 'text-[#7C3AED] dark:text-[#C4B5FD]'
                                    : 'text-[#007B5F] dark:text-[#34D8AE]'
                                  : 'text-[#697C75] dark:text-[#869C94]'
                              }`}
                            >
                              {formatPlanBadge(u.planId, u.isPro)}
                            </div>
                            {u.isPro && u.currentPeriodEnd && (
                              <div className="text-[11px] text-[#697C75] dark:text-[#869C94]">
                                Until{' '}
                                {new Date(u.currentPeriodEnd).toLocaleDateString('en-IN', {
                                  day: 'numeric',
                                  month: 'short',
                                  year: 'numeric',
                                })}
                                {u.grantNote ? ` · ${u.grantNote}` : ''}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3.5 font-mono text-xs tabular-nums text-[#111A17] dark:text-[#EEF4F1]">
                            {u.totalMeals}
                          </td>
                          <td className="px-4 py-3.5 font-mono text-xs tabular-nums text-[#111A17] dark:text-[#EEF4F1]">
                            ₹{u.totalSpentInr.toLocaleString('en-IN')}
                          </td>
                          <td className="px-5 py-3.5">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setGiftTarget(u);
                                  setGiftDays(null);
                                  setGiftNote(u.grantNote || 'Friend free access');
                                }}
                                className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#E7F6F1] px-2.5 text-xs font-semibold text-[#007B5F] hover:bg-[#D4EFE6] dark:bg-[#163029] dark:text-[#34D8AE]"
                              >
                                <Gift className="h-3.5 w-3.5" />
                                Gift Pro
                              </button>
                              {u.isPro && (
                                <button
                                  type="button"
                                  disabled={busyKey === `revoke-${u.id}`}
                                  onClick={() => void handleRevokePro(u)}
                                  className="inline-flex h-8 items-center rounded-lg border border-[#F5C2C2] px-2.5 text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2] dark:border-[#5C2626] dark:text-[#FCA5A5] dark:hover:bg-[#2F1616]"
                                >
                                  Revoke
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setMealTarget(u)}
                                className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#DCE5E0] px-2.5 text-xs font-medium text-[#3D4E47] hover:bg-[#F3F7F5] dark:border-[#24342E] dark:text-[#B4C6BF] dark:hover:bg-[#1B2823]"
                              >
                                <Plus className="h-3.5 w-3.5" />
                                Meal
                              </button>
                              {!u.isEnvAdmin && (
                                <button
                                  type="button"
                                  disabled={busyKey === `role-${u.id}`}
                                  onClick={() => void handleToggleAdminRole(u)}
                                  title={u.isAdmin ? 'Remove Admin' : 'Make Admin'}
                                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#DCE5E0] px-2.5 text-xs font-medium text-[#3D4E47] hover:bg-[#F3F7F5] dark:border-[#24342E] dark:text-[#B4C6BF] dark:hover:bg-[#1B2823]"
                                >
                                  <Shield className="h-3.5 w-3.5" />
                                  {u.isAdmin ? 'Demote' : 'Admin'}
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                      {filteredUsers.length === 0 && (
                        <tr>
                          <td
                            colSpan={5}
                            className="px-5 py-10 text-center text-sm text-[#5B6E67] dark:text-[#93A9A0]"
                          >
                            No users match your search.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ========== TRANSACTIONS ========== */}
          {subTab === 'transactions' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(['all', 'paid', 'created', 'failed'] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setTxFilter(status)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                        txFilter === status
                          ? 'bg-[var(--vp-brand,#009B77)] text-white'
                          : 'border border-[#E3EBE7] bg-white text-[#556660] hover:bg-[#F3F7F5] dark:border-[#24342E] dark:bg-[#131C19] dark:text-[#96ACA3]'
                      }`}
                    >
                      {status === 'created' ? 'Pending' : status}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  disabled={filteredTx.length === 0}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#DCE5E0] bg-white px-3.5 text-xs font-semibold text-[#111A17] hover:bg-[#F3F7F5] disabled:opacity-50 dark:border-[#24342E] dark:bg-[#131C19] dark:text-[#EEF4F1]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export CSV
                </button>
              </div>

              {/* Mobile card layout */}
              <div className="space-y-3 md:hidden">
                {filteredTx.map((t) => (
                  <div
                    key={t.id}
                    className="space-y-2.5 rounded-2xl border border-[#E3EBE7] bg-white p-4 dark:border-[#1F2E28] dark:bg-[#131C19]"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="truncate font-mono text-xs font-semibold text-[#111A17] dark:text-[#EEF4F1]">
                          {t.providerOrderId}
                        </div>
                        <div className="truncate text-[11px] text-[#5B6E67] dark:text-[#93A9A0]">
                          {t.userName} · {t.userEmail}
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="font-mono text-sm font-bold tabular-nums text-[#111A17] dark:text-[#EEF4F1]">
                          ₹{t.amountInr.toLocaleString('en-IN')}
                        </div>
                        <div
                          className={`text-[11px] font-semibold capitalize ${
                            t.status === 'paid'
                              ? 'text-[#007B5F] dark:text-[#34D8AE]'
                              : t.status === 'failed'
                                ? 'text-[#B91C1C] dark:text-[#FCA5A5]'
                                : 'text-[#B45309] dark:text-[#FCD34D]'
                          }`}
                        >
                          {t.status === 'created' ? 'Pending' : t.status}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EDF2EF] pt-2.5 text-[11px] text-[#697C75] dark:border-[#1C2A24] dark:text-[#869C94]">
                      <span>
                        {t.planId} ·{' '}
                        {new Date(t.createdAt).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                      {t.status !== 'paid' ? (
                        <button
                          type="button"
                          disabled={busyKey === `tx-${t.id}`}
                          onClick={() => void handleMarkOrderPaid(t)}
                          className="inline-flex h-8 items-center rounded-lg bg-[#E7F6F1] px-3 text-xs font-semibold text-[#007B5F] hover:bg-[#D4EFE6] dark:bg-[#163029] dark:text-[#34D8AE]"
                        >
                          Mark paid
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs text-[#007B5F] dark:text-[#34D8AE]">
                          <Check className="h-3.5 w-3.5" /> Settled
                        </span>
                      )}
                    </div>
                  </div>
                ))}
                {filteredTx.length === 0 && (
                  <div className="rounded-2xl border border-[#E3EBE7] bg-white px-5 py-10 text-center text-sm text-[#5B6E67] dark:border-[#1F2E28] dark:bg-[#131C19] dark:text-[#93A9A0]">
                    No transactions recorded yet.
                  </div>
                )}
              </div>

              {/* Desktop table layout */}
              <div className="hidden overflow-hidden rounded-3xl border border-[#E3EBE7] bg-white dark:border-[#1F2E28] dark:bg-[#131C19] md:block">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] text-left text-sm">
                    <thead className="border-b border-[#E3EBE7] bg-[#F8FBFA] text-xs font-semibold text-[#556660] dark:border-[#1F2E28] dark:bg-[#0F1714] dark:text-[#96ACA3]">
                      <tr>
                        <th className="px-5 py-3">Order / Payment</th>
                        <th className="px-4 py-3">User</th>
                        <th className="px-4 py-3">Plan</th>
                        <th className="px-4 py-3">Amount</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-5 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EDF2EF] dark:divide-[#1C2A24]">
                      {filteredTx.map((t) => (
                        <tr key={t.id}>
                          <td className="px-5 py-3.5">
                            <div className="font-mono text-xs font-medium text-[#111A17] dark:text-[#EEF4F1]">
                              {t.providerOrderId}
                            </div>
                            <div className="font-mono text-[11px] text-[#697C75] dark:text-[#869C94]">
                              {t.providerPaymentId || 'Awaiting payment'}
                            </div>
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="text-xs font-medium text-[#111A17] dark:text-[#EEF4F1]">
                              {t.userName}
                            </div>
                            <div className="text-[11px] text-[#5B6E67] dark:text-[#93A9A0]">
                              {t.userEmail}
                            </div>
                          </td>
                          <td className="px-4 py-3.5 text-xs text-[#3D4E47] dark:text-[#B4C6BF]">
                            {t.planId}
                          </td>
                          <td className="px-4 py-3.5 font-mono text-xs font-semibold tabular-nums text-[#111A17] dark:text-[#EEF4F1]">
                            ₹{t.amountInr.toLocaleString('en-IN')}
                          </td>
                          <td className="px-4 py-3.5">
                            <span
                              className={`text-xs font-semibold capitalize ${
                                t.status === 'paid'
                                  ? 'text-[#007B5F] dark:text-[#34D8AE]'
                                  : t.status === 'failed'
                                    ? 'text-[#B91C1C] dark:text-[#FCA5A5]'
                                    : 'text-[#B45309] dark:text-[#FCD34D]'
                              }`}
                            >
                              {t.status === 'created' ? 'Pending' : t.status}
                            </span>
                            <div className="text-[11px] text-[#697C75] dark:text-[#869C94]">
                              {new Date(t.createdAt).toLocaleDateString('en-IN', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                              })}
                            </div>
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            {t.status !== 'paid' ? (
                              <button
                                type="button"
                                disabled={busyKey === `tx-${t.id}`}
                                onClick={() => void handleMarkOrderPaid(t)}
                                className="inline-flex h-8 items-center rounded-lg bg-[#E7F6F1] px-2.5 text-xs font-semibold text-[#007B5F] hover:bg-[#D4EFE6] dark:bg-[#163029] dark:text-[#34D8AE]"
                              >
                                Mark paid
                              </button>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-xs text-[#697C75]">
                                <Check className="h-3.5 w-3.5" /> Settled
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                      {filteredTx.length === 0 && (
                        <tr>
                          <td
                            colSpan={6}
                            className="px-5 py-10 text-center text-sm text-[#5B6E67] dark:text-[#93A9A0]"
                          >
                            No transactions recorded yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ========== MEALS CATALOG ========== */}
          {subTab === 'foods' && (
            <div className="grid gap-5 lg:grid-cols-[0.9fr_1.1fr] lg:gap-6">
              <form
                ref={foodFormRef}
                onSubmit={(e) => void handleSaveCatalogFood(e)}
                className="order-2 scroll-mt-20 space-y-4 rounded-3xl border border-[#E3EBE7] bg-white p-4 dark:border-[#1F2E28] dark:bg-[#131C19] sm:p-6 lg:order-1"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-semibold text-[#111A17] dark:text-[#EEF4F1]">
                      {editingMealId ? 'Edit catalog meal' : 'Add meal to global catalog'}
                    </h2>
                    <p className="mt-0.5 text-xs text-[#5B6E67] dark:text-[#93A9A0]">
                      {editingMealId
                        ? 'Updates sync live to the Add Food modal and Pro Meals.'
                        : `Synced live with the Add Food modal (${activeMealsCount} active · ${builtInCount} built-in).`}
                    </p>
                  </div>
                  {editingMealId && (
                    <button
                      type="button"
                      onClick={resetFoodForm}
                      className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-[#DCE5E0] px-2.5 text-xs font-medium text-[#4A5C55] hover:bg-[#F3F7F5] dark:border-[#24342E] dark:text-[#9CB0A8]"
                    >
                      <X className="h-3.5 w-3.5" />
                      Cancel
                    </button>
                  )}
                </div>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#4A5C55] dark:text-[#9CB0A8]">
                    Meal name
                  </span>
                  <input
                    type="text"
                    value={foodName}
                    onChange={(e) => setFoodName(e.target.value)}
                    placeholder="e.g., Soya Chunk Curry"
                    className="h-10 w-full rounded-xl border border-[#DCE5E0] bg-[#F8FBFA] px-3 text-sm text-[#111A17] outline-none focus:border-[var(--vp-brand,#009B77)] dark:border-[#24342E] dark:bg-[#0F1714] dark:text-[#EEF4F1]"
                  />
                </label>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[#4A5C55] dark:text-[#9CB0A8]">
                      Category
                    </span>
                    <select
                      value={foodCategory}
                      onChange={(e) => setFoodCategory(e.target.value)}
                      className="h-10 w-full rounded-xl border border-[#DCE5E0] bg-[#F8FBFA] px-3 text-sm text-[#111A17] outline-none focus:border-[var(--vp-brand,#009B77)] dark:border-[#24342E] dark:bg-[#0F1714] dark:text-[#EEF4F1]"
                    >
                      {FOOD_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[#4A5C55] dark:text-[#9CB0A8]">
                      Diet type
                    </span>
                    <select
                      value={foodDiet}
                      onChange={(e) =>
                        setFoodDiet(e.target.value as 'veg' | 'vegan' | 'egg' | 'non_veg')
                      }
                      className="h-10 w-full rounded-xl border border-[#DCE5E0] bg-[#F8FBFA] px-3 text-sm text-[#111A17] outline-none focus:border-[var(--vp-brand,#009B77)] dark:border-[#24342E] dark:bg-[#0F1714] dark:text-[#EEF4F1]"
                    >
                      <option value="veg">Vegetarian</option>
                      <option value="vegan">Vegan</option>
                      <option value="egg">Eggetarian</option>
                      <option value="non_veg">Non-veg</option>
                    </select>
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#4A5C55] dark:text-[#9CB0A8]">
                    Serving label
                  </span>
                  <input
                    type="text"
                    value={foodServing}
                    onChange={(e) => setFoodServing(e.target.value)}
                    placeholder="e.g., 1 katori (180g)"
                    className="h-10 w-full rounded-xl border border-[#DCE5E0] bg-[#F8FBFA] px-3 text-sm text-[#111A17] outline-none focus:border-[var(--vp-brand,#009B77)] dark:border-[#24342E] dark:bg-[#0F1714] dark:text-[#EEF4F1]"
                  />
                </label>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                  {[
                    { label: 'kcal', val: foodCals, set: setFoodCals },
                    { label: 'Protein', val: foodProtein, set: setFoodProtein },
                    { label: 'Carbs', val: foodCarbs, set: setFoodCarbs },
                    { label: 'Fat', val: foodFat, set: setFoodFat },
                    { label: 'Fiber', val: foodFiber, set: setFoodFiber },
                  ].map((field) => (
                    <label key={field.label} className="block space-y-1">
                      <span className="text-[11px] font-medium text-[#4A5C55] dark:text-[#9CB0A8]">
                        {field.label}
                      </span>
                      <input
                        type="number"
                        min="0"
                        step="0.5"
                        value={field.val}
                        onChange={(e) => field.set(e.target.value)}
                        className="h-10 w-full rounded-xl border border-[#DCE5E0] bg-[#F8FBFA] px-2.5 font-mono text-sm tabular-nums text-[#111A17] outline-none focus:border-[var(--vp-brand,#009B77)] dark:border-[#24342E] dark:bg-[#0F1714] dark:text-[#EEF4F1]"
                      />
                    </label>
                  ))}
                </div>

                <div className="grid grid-cols-3 gap-3 border-t border-[#EDF2EF] pt-4 dark:border-[#1C2A24]">
                  <label className="block space-y-1">
                    <span className="text-[11px] font-medium text-[#4A5C55] dark:text-[#9CB0A8]">
                      Prep (min)
                    </span>
                    <input
                      type="number"
                      min="0"
                      value={foodPrepMin}
                      onChange={(e) => setFoodPrepMin(e.target.value)}
                      className="h-10 w-full rounded-xl border border-[#DCE5E0] bg-[#F8FBFA] px-2.5 font-mono text-sm text-[#111A17] dark:border-[#24342E] dark:bg-[#0F1714] dark:text-[#EEF4F1]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-medium text-[#4A5C55] dark:text-[#9CB0A8]">
                      Cook (min)
                    </span>
                    <input
                      type="number"
                      min="0"
                      value={foodCookMin}
                      onChange={(e) => setFoodCookMin(e.target.value)}
                      className="h-10 w-full rounded-xl border border-[#DCE5E0] bg-[#F8FBFA] px-2.5 font-mono text-sm text-[#111A17] dark:border-[#24342E] dark:bg-[#0F1714] dark:text-[#EEF4F1]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-medium text-[#4A5C55] dark:text-[#9CB0A8]">
                      Difficulty
                    </span>
                    <select
                      value={foodDifficulty}
                      onChange={(e) => setFoodDifficulty(e.target.value as MealDifficulty)}
                      className="h-10 w-full rounded-xl border border-[#DCE5E0] bg-[#F8FBFA] px-2.5 text-sm text-[#111A17] dark:border-[#24342E] dark:bg-[#0F1714] dark:text-[#EEF4F1]"
                    >
                      <option value="Easy">Easy</option>
                      <option value="Medium">Medium</option>
                      <option value="Hard">Hard</option>
                    </select>
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#4A5C55] dark:text-[#9CB0A8]">
                    Ingredients (one per line, shown in Pro Meals)
                  </span>
                  <textarea
                    rows={3}
                    value={foodIngredientsText}
                    onChange={(e) => setFoodIngredientsText(e.target.value)}
                    placeholder={'50g soya chunks\n1 onion, finely chopped\n1 tsp oil & spices'}
                    className="w-full rounded-xl border border-[#DCE5E0] bg-[#F8FBFA] px-3 py-2 text-xs text-[#111A17] outline-none focus:border-[var(--vp-brand,#009B77)] dark:border-[#24342E] dark:bg-[#0F1714] dark:text-[#EEF4F1]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#4A5C55] dark:text-[#9CB0A8]">
                    How to make it (one step per line)
                  </span>
                  <textarea
                    rows={3}
                    value={foodInstructionsText}
                    onChange={(e) => setFoodInstructionsText(e.target.value)}
                    placeholder={'Boil soya chunks for 5 min and squeeze dry.\nSauté onion, tomato, and masala.\nSimmer 10 minutes and serve hot.'}
                    className="w-full rounded-xl border border-[#DCE5E0] bg-[#F8FBFA] px-3 py-2 text-xs text-[#111A17] outline-none focus:border-[var(--vp-brand,#009B77)] dark:border-[#24342E] dark:bg-[#0F1714] dark:text-[#EEF4F1]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#4A5C55] dark:text-[#9CB0A8]">
                    Coach tip (optional)
                  </span>
                  <input
                    type="text"
                    value={foodHealthTip}
                    onChange={(e) => setFoodHealthTip(e.target.value)}
                    placeholder="e.g., High-protein vegan dinner idea under 250 kcal."
                    className="h-10 w-full rounded-xl border border-[#DCE5E0] bg-[#F8FBFA] px-3 text-xs text-[#111A17] outline-none focus:border-[var(--vp-brand,#009B77)] dark:border-[#24342E] dark:bg-[#0F1714] dark:text-[#EEF4F1]"
                  />
                </label>

                <label className="flex items-center gap-2 text-xs font-medium text-[#3D4E47] dark:text-[#B4C6BF]">
                  <input
                    type="checkbox"
                    checked={foodPopular}
                    onChange={(e) => setFoodPopular(e.target.checked)}
                    className="h-4 w-4 rounded accent-[var(--vp-brand,#009B77)]"
                  />
                  Mark as popular dish
                </label>

                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={busyKey === 'food-add' || busyKey === `food-save-${editingMealId}`}
                    className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--vp-brand,#009B77)] px-5 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-60"
                  >
                    {editingMealId ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                    {editingMealId ? 'Save meal changes' : 'Add to catalog & Pro Meals'}
                  </button>
                  {editingMealId && (
                    <button
                      type="button"
                      onClick={resetFoodForm}
                      className="h-11 rounded-xl border border-[#DCE5E0] px-4 text-xs font-semibold text-[#3D4E47] hover:bg-[#F3F7F5] dark:border-[#24342E] dark:text-[#B4C6BF]"
                    >
                      New meal
                    </button>
                  )}
                </div>
              </form>

              <section className="order-1 flex min-h-0 flex-col rounded-3xl border border-[#E3EBE7] bg-white p-4 dark:border-[#1F2E28] dark:bg-[#131C19] sm:p-6 lg:order-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-lg font-semibold text-[#111A17] dark:text-[#EEF4F1]">
                      All food list meals ({filteredFoods.length})
                    </h2>
                    <p className="text-xs text-[#5B6E67] dark:text-[#93A9A0]">
                      Click Edit on any dish shown in the Log Meal / Add Food popup.
                    </p>
                  </div>
                </div>

                <div className="mt-4 space-y-2.5">
                  <div className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#647770]" />
                    <input
                      type="text"
                      value={foodSearch}
                      onChange={(e) => setFoodSearch(e.target.value)}
                      placeholder="Search roti, dal, paneer, idli..."
                      aria-label="Search catalog meals"
                      className="h-10 w-full rounded-xl border border-[#DCE5E0] bg-[#F8FBFA] pr-3 pl-9 text-sm text-[#111A17] outline-none focus:border-[var(--vp-brand,#009B77)] dark:border-[#24342E] dark:bg-[#0F1714] dark:text-[#EEF4F1]"
                    />
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <select
                      value={foodCategoryFilter}
                      onChange={(e) => setFoodCategoryFilter(e.target.value)}
                      aria-label="Filter by category"
                      className="h-9 rounded-xl border border-[#DCE5E0] bg-[#F8FBFA] px-3 text-xs text-[#111A17] outline-none focus:border-[var(--vp-brand,#009B77)] dark:border-[#24342E] dark:bg-[#0F1714] dark:text-[#EEF4F1]"
                    >
                      <option value="all">All categories</option>
                      {FOOD_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <select
                      value={foodStatusFilter}
                      onChange={(e) =>
                        setFoodStatusFilter(e.target.value as 'all' | 'custom' | 'edited' | 'hidden')
                      }
                      aria-label="Filter by meal status"
                      className="h-9 rounded-xl border border-[#DCE5E0] bg-[#F8FBFA] px-3 text-xs text-[#111A17] outline-none focus:border-[var(--vp-brand,#009B77)] dark:border-[#24342E] dark:bg-[#0F1714] dark:text-[#EEF4F1]"
                    >
                      <option value="all">All statuses</option>
                      <option value="custom">Admin-added</option>
                      <option value="edited">Edited built-ins</option>
                      <option value="hidden">Hidden from users</option>
                    </select>
                  </div>
                </div>

                <div className="mt-4 max-h-[620px] divide-y divide-[#EDF2EF] overflow-y-auto pr-1 dark:divide-[#1C2A24]">
                  {filteredFoods.map((item) => {
                    const isSelected = editingMealId === item.id;
                    return (
                      <div
                        key={item.id}
                        className={`flex flex-col gap-2.5 rounded-xl px-2 py-3 transition-colors sm:flex-row sm:items-start sm:justify-between sm:gap-3 ${
                          isSelected
                            ? 'bg-[#EBF7F3] dark:bg-[#162C25]'
                            : item.isHidden
                              ? 'opacity-60'
                              : ''
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="truncate text-sm font-medium text-[#111A17] dark:text-[#EEF4F1]">
                              {item.name}
                            </span>
                            {item.isCustom && (
                              <span className="rounded bg-[#E7F6F1] px-1.5 py-0.5 text-[10px] font-semibold text-[#007B5F] dark:bg-[#163029] dark:text-[#34D8AE]">
                                Custom
                              </span>
                            )}
                            {item.isEdited && !item.isHidden && (
                              <span className="rounded bg-[#EEF2FF] px-1.5 py-0.5 text-[10px] font-semibold text-[#4338CA] dark:bg-[#1E1B4B] dark:text-[#A5B4FC]">
                                Edited
                              </span>
                            )}
                            {item.isHidden && (
                              <span className="rounded bg-[#FEF2F2] px-1.5 py-0.5 text-[10px] font-semibold text-[#B91C1C] dark:bg-[#2F1616] dark:text-[#FCA5A5]">
                                Hidden
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 text-xs text-[#5B6E67] dark:text-[#93A9A0]">
                            {item.servingLabel} · {item.category} ·{' '}
                            <span className="font-mono tabular-nums text-[#111A17] dark:text-[#EEF4F1]">
                              {item.calories} kcal
                            </span>{' '}
                            · P {item.proteinG}g · C {item.carbsG}g · F {item.fatG}g
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5 self-end sm:self-auto sm:gap-1">
                          <button
                            type="button"
                            aria-label={`Edit ${item.name}`}
                            title="Edit meal"
                            onClick={() => handleStartEditFood(item)}
                            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#DCE5E0] text-[#4A5C55] hover:bg-[#E7F6F1] hover:text-[#007B5F] dark:border-[#24342E] dark:text-[#9CB0A8] dark:hover:bg-[#163029] dark:hover:text-[#34D8AE] sm:h-8 sm:w-8 sm:border-0"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>

                          {!item.isCustom && item.isEdited && !item.isHidden && (
                            <button
                              type="button"
                              aria-label={`Reset ${item.name}`}
                              title="Reset to default values"
                              disabled={busyKey === `food-reset-${item.id}`}
                              onClick={() => void handleResetCatalogFood(item)}
                              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#5B6E67] hover:bg-[#EEF2FF] hover:text-[#4338CA] dark:text-[#93A9A0] dark:hover:bg-[#1E1B4B] dark:hover:text-[#A5B4FC]"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                            </button>
                          )}

                          {item.isHidden ? (
                            <button
                              type="button"
                              aria-label={`Restore ${item.name}`}
                              title="Show meal to users again"
                              disabled={busyKey === `food-res-${item.id}`}
                              onClick={() => void handleRestoreCatalogFood(item)}
                              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#007B5F] hover:bg-[#E7F6F1] dark:text-[#34D8AE] dark:hover:bg-[#163029]"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              aria-label={item.isCustom ? `Delete ${item.name}` : `Hide ${item.name}`}
                              title={item.isCustom ? 'Delete custom meal' : 'Hide from users'}
                              disabled={busyKey === `food-del-${item.id}`}
                              onClick={() => void handleDeleteCatalogFood(item)}
                              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#7C8F88] hover:bg-[#FEF2F2] hover:text-[#B91C1C] dark:hover:bg-[#2F1616] dark:hover:text-[#FCA5A5]"
                            >
                              {item.isCustom ? (
                                <Trash2 className="h-3.5 w-3.5" />
                              ) : (
                                <EyeOff className="h-3.5 w-3.5" />
                              )}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  {filteredFoods.length === 0 && (
                    <p className="py-10 text-center text-sm text-[#5B6E67] dark:text-[#93A9A0]">
                      No meals match your search or filters.
                    </p>
                  )}
                </div>
              </section>
            </div>
          )}

        </>
      )}

      {/* Gift Friend Free Pro Modal */}
      {giftTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
        >
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-[#DCE5E0] bg-white p-5 pb-safe shadow-2xl dark:border-[#24342E] dark:bg-[#131C19] sm:rounded-3xl sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[#111A17] dark:text-[#EEF4F1]">
                  Gift free Pro access
                </h2>
                <p className="mt-0.5 text-xs text-[#5B6E67] dark:text-[#93A9A0]">
                  Unlock AI Meal Snap &amp; Coach free for {giftTarget.name} ({giftTarget.email}).
                </p>
              </div>
              <button
                type="button"
                aria-label="Close gift modal"
                onClick={() => setGiftTarget(null)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#5B6E67] hover:bg-[#F3F7F5] dark:hover:bg-[#1B2823]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {GRANT_DURATIONS.map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => setGiftDays(opt.days)}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                    giftDays === opt.days
                      ? 'border-[var(--vp-brand,#009B77)] bg-[#E7F6F1] text-[#007B5F] dark:bg-[#163029] dark:text-[#34D8AE]'
                      : 'border-[#DCE5E0] text-[#4A5C55] dark:border-[#24342E] dark:text-[#9CB0A8]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <label className="mt-4 block space-y-1.5">
              <span className="text-xs font-medium text-[#4A5C55] dark:text-[#9CB0A8]">
                Note (e.g., Friend, Family, Beta tester)
              </span>
              <input
                type="text"
                value={giftNote}
                onChange={(e) => setGiftNote(e.target.value)}
                className="h-10 w-full rounded-xl border border-[#DCE5E0] bg-[#F8FBFA] px-3 text-sm text-[#111A17] outline-none focus:border-[var(--vp-brand,#009B77)] dark:border-[#24342E] dark:bg-[#0F1714] dark:text-[#EEF4F1]"
              />
            </label>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setGiftTarget(null)}
                className="h-10 rounded-xl border border-[#DCE5E0] px-4 text-xs font-semibold text-[#3D4E47] dark:border-[#24342E] dark:text-[#B4C6BF]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyKey === `gift-${giftTarget.id}`}
                onClick={() => void handleConfirmGift()}
                className="h-10 rounded-xl bg-[var(--vp-brand,#009B77)] px-5 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-60"
              >
                Grant free Pro
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Add Meal to User Modal */}
      {mealTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
        >
          <form
            onSubmit={(e) => void handleAddMealForUser(e)}
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-[#DCE5E0] bg-white p-5 pb-safe shadow-2xl dark:border-[#24342E] dark:bg-[#131C19] sm:rounded-3xl sm:p-6"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[#111A17] dark:text-[#EEF4F1]">
                  Add meal for {mealTarget.name}
                </h2>
                <p className="mt-0.5 text-xs text-[#5B6E67] dark:text-[#93A9A0]">
                  Logs directly into {mealTarget.email}&apos;s food diary.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close meal modal"
                onClick={() => setMealTarget(null)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#5B6E67] hover:bg-[#F3F7F5] dark:hover:bg-[#1B2823]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#4A5C55] dark:text-[#9CB0A8]">Date</span>
                <input
                  type="date"
                  value={mealDate}
                  onChange={(e) => setMealDate(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[#DCE5E0] bg-[#F8FBFA] px-3 text-sm text-[#111A17] dark:border-[#24342E] dark:bg-[#0F1714] dark:text-[#EEF4F1]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#4A5C55] dark:text-[#9CB0A8]">Slot</span>
                <select
                  value={mealSlot}
                  onChange={(e) => setMealSlot(e.target.value as MealSlot)}
                  className="h-10 w-full rounded-xl border border-[#DCE5E0] bg-[#F8FBFA] px-3 text-sm text-[#111A17] dark:border-[#24342E] dark:bg-[#0F1714] dark:text-[#EEF4F1]"
                >
                  {MEAL_SLOTS.map((s) => (
                    <option key={s.key} value={s.key}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1 sm:col-span-2">
                <span className="text-xs font-medium text-[#4A5C55] dark:text-[#9CB0A8]">
                  Dish name
                </span>
                <input
                  type="text"
                  required
                  value={mealName}
                  onChange={(e) => setMealName(e.target.value)}
                  placeholder="e.g., Paneer Bhurji + 2 Roti"
                  className="h-10 w-full rounded-xl border border-[#DCE5E0] bg-[#F8FBFA] px-3 text-sm text-[#111A17] dark:border-[#24342E] dark:bg-[#0F1714] dark:text-[#EEF4F1]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#4A5C55] dark:text-[#9CB0A8]">
                  Serving
                </span>
                <input
                  type="text"
                  value={mealServing}
                  onChange={(e) => setMealServing(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[#DCE5E0] bg-[#F8FBFA] px-3 text-sm text-[#111A17] dark:border-[#24342E] dark:bg-[#0F1714] dark:text-[#EEF4F1]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#4A5C55] dark:text-[#9CB0A8]">
                  Quantity
                </span>
                <input
                  type="number"
                  min="0.25"
                  step="0.25"
                  value={mealQty}
                  onChange={(e) => setMealQty(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[#DCE5E0] bg-[#F8FBFA] px-3 font-mono text-sm text-[#111A17] dark:border-[#24342E] dark:bg-[#0F1714] dark:text-[#EEF4F1]"
                />
              </label>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
              {[
                { label: 'kcal', val: mealCals, set: setMealCals },
                { label: 'Protein', val: mealProtein, set: setMealProtein },
                { label: 'Carbs', val: mealCarbs, set: setMealCarbs },
                { label: 'Fat', val: mealFat, set: setMealFat },
                { label: 'Fiber', val: mealFiber, set: setMealFiber },
              ].map((field) => (
                <label key={field.label} className="block space-y-1">
                  <span className="text-[11px] font-medium text-[#4A5C55] dark:text-[#9CB0A8]">
                    {field.label}
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={field.val}
                    onChange={(e) => field.set(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#DCE5E0] bg-[#F8FBFA] px-2.5 font-mono text-sm text-[#111A17] dark:border-[#24342E] dark:bg-[#0F1714] dark:text-[#EEF4F1]"
                  />
                </label>
              ))}
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setMealTarget(null)}
                className="h-10 rounded-xl border border-[#DCE5E0] px-4 text-xs font-semibold text-[#3D4E47] dark:border-[#24342E] dark:text-[#B4C6BF]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyKey === `meal-${mealTarget.id}`}
                className="h-10 rounded-xl bg-[var(--vp-brand,#009B77)] px-5 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-60"
              >
                Save meal
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
