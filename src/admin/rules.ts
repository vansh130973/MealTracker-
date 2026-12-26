export const INITIAL_OWNER_ADMIN_EMAIL = 'vanshapanchal@gmail.com';

export function parseAdminEmailList(rawEnv: string | undefined): Set<string> {
  const result = new Set<string>([INITIAL_OWNER_ADMIN_EMAIL]);
  if (!rawEnv) return result;
  for (const part of rawEnv.split(',')) {
    const cleaned = part.trim().toLowerCase();
    if (cleaned && cleaned.includes('@')) {
      result.add(cleaned);
    }
  }
  return result;
}

export function isAllowlistedAdminEmail(email: string | undefined, rawEnv: string | undefined): boolean {
  if (!email) return false;
  return parseAdminEmailList(rawEnv).has(email.trim().toLowerCase());
}

export function isSafeHexColor(value: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(value.trim());
}

export function darkenHexColor(hex: string, ratio: number = 0.16): string {
  if (!isSafeHexColor(hex)) return '#008264';
  const clean = hex.trim().slice(1);
  const r = Math.max(0, Math.round(parseInt(clean.slice(0, 2), 16) * (1 - ratio)));
  const g = Math.max(0, Math.round(parseInt(clean.slice(2, 4), 16) * (1 - ratio)));
  const b = Math.max(0, Math.round(parseInt(clean.slice(4, 6), 16) * (1 - ratio)));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

export function computeGrantExpiryDate(durationDays: number | null, now: Date = new Date()): Date {
  // Lifetime friend pass uses 10 years so existing timestamp comparisons stay simple and safe
  const effectiveDays = durationDays === null ? 3650 : durationDays;
  return new Date(now.getTime() + effectiveDays * 24 * 60 * 60 * 1000);
}

export function computeAdminMetrics(
  users: Array<{ isPro: boolean; planId: string; isAdmin: boolean; totalMeals: number }>,
  orders: Array<{ status: string; amountPaise: number }>
) {
  const totalUsers = users.length;
  const activeProUsers = users.filter((u) => u.isPro).length;
  const friendProUsers = users.filter((u) => u.isPro && u.planId === 'friend_free').length;
  const paidProUsers = users.filter((u) => u.isPro && u.planId !== 'friend_free').length;
  const adminUsers = users.filter((u) => u.isAdmin).length;
  const totalMealsLogged = users.reduce((sum, u) => sum + u.totalMeals, 0);

  const paidOrders = orders.filter((o) => o.status === 'paid');
  const pendingOrders = orders.filter((o) => o.status === 'created').length;
  const failedOrders = orders.filter((o) => o.status === 'failed').length;
  const totalRevenueInr = Math.round(
    paidOrders.reduce((sum, o) => sum + Math.max(0, o.amountPaise), 0) / 100
  );

  return {
    totalUsers,
    activeProUsers,
    friendProUsers,
    paidProUsers,
    adminUsers,
    totalMealsLogged,
    totalOrders: orders.length,
    paidOrdersCount: paidOrders.length,
    pendingOrders,
    failedOrders,
    totalRevenueInr,
  };
}
