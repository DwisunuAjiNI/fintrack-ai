import { queryOne, queryAll, getUserSetting, ensureDefaultBanksForUser } from './db.js';

export function getPeriodBounds(period = 'month', anchorDateStr = null) {
  const anchor = anchorDateStr ? new Date(`${anchorDateStr}T12:00:00`) : new Date();
  const y = anchor.getFullYear();
  const m = anchor.getMonth();
  const d = anchor.getDate();

  let start, end, prevStart, prevEnd, label;
  if (period === 'day') {
    start = new Date(y, m, d, 0, 0, 0, 0);
    end = new Date(y, m, d, 23, 59, 59, 999);
    prevStart = new Date(y, m, d - 1, 0, 0, 0, 0);
    prevEnd = new Date(y, m, d - 1, 23, 59, 59, 999);
    label = start.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  } else if (period === 'week') {
    const dow = (anchor.getDay() + 6) % 7;
    start = new Date(y, m, d - dow, 0, 0, 0, 0);
    end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6, 23, 59, 59, 999);
    prevStart = new Date(start.getFullYear(), start.getMonth(), start.getDate() - 7, 0, 0, 0, 0);
    prevEnd = new Date(start.getFullYear(), start.getMonth(), start.getDate() - 1, 23, 59, 59, 999);
    label = `${start.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })} – ${end.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}`;
  } else if (period === 'year') {
    start = new Date(y, 0, 1, 0, 0, 0, 0);
    end = new Date(y, 11, 31, 23, 59, 59, 999);
    prevStart = new Date(y - 1, 0, 1, 0, 0, 0, 0);
    prevEnd = new Date(y - 1, 11, 31, 23, 59, 59, 999);
    label = `Tahun ${y}`;
  } else {
    start = new Date(y, m, 1, 0, 0, 0, 0);
    end = new Date(y, m + 1, 0, 23, 59, 59, 999);
    prevStart = new Date(y, m - 1, 1, 0, 0, 0, 0);
    prevEnd = new Date(y, m, 0, 23, 59, 59, 999);
    label = start.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
  }

  return { period, label, startIso: start.toISOString(), endIso: end.toISOString(), prevStartIso: prevStart.toISOString(), prevEndIso: prevEnd.toISOString(), startDate: start, endDate: end };
}

export async function getDashboardData(userId, { period = 'month', date = null, accountId = 'all' } = {}) {
  await ensureDefaultBanksForUser(userId);
  const bounds = getPeriodBounds(period, date);
  const accFilter = accountId && accountId !== 'all' ? ' AND t.account_id = ?' : '';
  const baseParams =
    accountId && accountId !== 'all'
      ? [userId, bounds.startIso, bounds.endIso, accountId]
      : [userId, bounds.startIso, bounds.endIso];
  const prevParams =
    accountId && accountId !== 'all'
      ? [userId, bounds.prevStartIso, bounds.prevEndIso, accountId]
      : [userId, bounds.prevStartIso, bounds.prevEndIso];

  const catJoinParams =
    accountId && accountId !== 'all'
      ? [bounds.startIso, bounds.endIso, accountId, userId]
      : [bounds.startIso, bounds.endIso, userId];

  const [
    curSummary,
    prevSummary,
    rawAccounts,
    rawCategories,
    rawIncomeCats,
    allocRows,
    recentTransactions,
    topMerchants,
    lastSync,
    series,
    targetNeedsStr,
    targetWantsStr,
    targetSavingsStr,
    monthlyLimitStr,
  ] = await Promise.all([
    queryOne(
      `SELECT
        COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) AS income,
        COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS expense,
        COALESCE(SUM(CASE WHEN type = 'expense' AND allocation_group = 'savings' THEN amount ELSE 0 END), 0) AS invested,
        COUNT(*) AS tx_count
       FROM transactions t
       WHERE t.user_id = ? AND t.occurred_at >= ? AND t.occurred_at <= ?${accFilter}`,
      baseParams
    ),
    queryOne(
      `SELECT
        COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) AS income,
        COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS expense
       FROM transactions t
       WHERE t.user_id = ? AND t.occurred_at >= ? AND t.occurred_at <= ?${accFilter}`,
      prevParams
    ),
    queryAll(
      `SELECT
        a.*,
        COALESCE((SELECT SUM(CASE WHEN type='income' THEN amount WHEN type='expense' THEN -amount ELSE 0 END)
                  FROM transactions WHERE user_id = a.user_id AND account_id = a.id), 0) AS lifetime_net,
        COALESCE((SELECT SUM(amount) FROM transactions
                  WHERE user_id = a.user_id AND account_id = a.id AND type='income' AND occurred_at >= ? AND occurred_at <= ?), 0) AS period_income,
        COALESCE((SELECT SUM(amount) FROM transactions
                  WHERE user_id = a.user_id AND account_id = a.id AND type='expense' AND occurred_at >= ? AND occurred_at <= ?), 0) AS period_expense,
        (SELECT COUNT(*) FROM transactions
         WHERE user_id = a.user_id AND account_id = a.id AND occurred_at >= ? AND occurred_at <= ?) AS period_count
       FROM accounts a
       WHERE a.user_id = ?`,
      [bounds.startIso, bounds.endIso, bounds.startIso, bounds.endIso, bounds.startIso, bounds.endIso, userId]
    ),
    queryAll(
      `SELECT
        c.id, c.name, c.type, c.allocation_group, c.icon, c.color, c.monthly_budget, c.sort_order,
        COALESCE(SUM(t.amount), 0) AS total,
        COUNT(t.id) AS count
       FROM categories c
       LEFT JOIN transactions t
         ON t.user_id = c.user_id AND t.category_id = c.id
         AND t.occurred_at >= ? AND t.occurred_at <= ?
         ${accountId && accountId !== 'all' ? 'AND t.account_id = ?' : ''}
       WHERE c.user_id = ? AND c.type = 'expense'
       GROUP BY c.user_id, c.id, c.name, c.type, c.allocation_group, c.icon, c.color, c.monthly_budget, c.sort_order
       ORDER BY total DESC, c.sort_order ASC`,
      catJoinParams
    ),
    queryAll(
      `SELECT
        c.id, c.name, c.icon, c.color,
        COALESCE(SUM(t.amount), 0) AS total,
        COUNT(t.id) AS count
       FROM categories c
       JOIN transactions t ON t.user_id = c.user_id AND t.category_id = c.id
       WHERE t.user_id = ? AND c.type = 'income' AND t.occurred_at >= ? AND t.occurred_at <= ?${accFilter}
       GROUP BY c.user_id, c.id, c.name, c.icon, c.color
       ORDER BY total DESC`,
      baseParams
    ),
    queryAll(
      `SELECT allocation_group, COALESCE(SUM(amount), 0) AS total
       FROM transactions t
       WHERE t.user_id = ? AND t.type = 'expense' AND t.occurred_at >= ? AND t.occurred_at <= ?${accFilter}
       GROUP BY allocation_group`,
      baseParams
    ),
    queryAll(
      `SELECT t.*, c.name AS category_name, c.icon AS category_icon, c.color AS category_color,
              a.name AS account_name, a.color AS account_color
       FROM transactions t
       JOIN categories c ON c.user_id = t.user_id AND c.id = t.category_id
       JOIN accounts a ON a.user_id = t.user_id AND a.id = t.account_id
       WHERE t.user_id = ? AND t.occurred_at >= ? AND t.occurred_at <= ?${accFilter}
       ORDER BY t.occurred_at DESC
       LIMIT 15`,
      baseParams
    ),
    queryAll(
      `SELECT merchant, COUNT(*) AS count, SUM(amount) AS total, MAX(bank_source) AS bank_source
       FROM transactions t
       WHERE t.user_id = ? AND t.type = 'expense' AND t.occurred_at >= ? AND t.occurred_at <= ?${accFilter}
       GROUP BY merchant
       ORDER BY total DESC
       LIMIT 6`,
      baseParams
    ),
    queryOne('SELECT * FROM sync_logs WHERE user_id = ? ORDER BY id DESC LIMIT 1', [userId]),
    buildTimeSeries(userId, bounds, accountId),
    getUserSetting(userId, 'alloc_needs_pct', '50'),
    getUserSetting(userId, 'alloc_wants_pct', '30'),
    getUserSetting(userId, 'alloc_savings_pct', '20'),
    getUserSetting(userId, 'monthly_spending_limit', '0'),
  ]);

  const income = Number(curSummary?.income || 0);
  const expense = Number(curSummary?.expense || 0);
  const netCashflow = income - expense;
  const prevIncome = Number(prevSummary?.income || 0);
  const prevExpense = Number(prevSummary?.expense || 0);

  const accounts = rawAccounts.map((a) => ({
    ...a,
    initial_balance: Number(a.initial_balance || 0),
    current_balance: Number(a.initial_balance || 0) + Number(a.lifetime_net || 0),
    period_income: Number(a.period_income || 0),
    period_expense: Number(a.period_expense || 0),
    period_count: Number(a.period_count || 0),
  }));

  const totalBalance = accounts.reduce((acc, a) => acc + a.current_balance, 0);

  const factor = period === 'day' ? 1 / 30 : period === 'week' ? 7 / 30 : period === 'year' ? 12 : 1;
  const categoryBreakdown = rawCategories.map((c) => {
    const periodBudget = Math.round(Number(c.monthly_budget || 0) * factor);
    const total = Number(c.total || 0);
    return {
      ...c,
      monthly_budget: Number(c.monthly_budget || 0),
      total,
      count: Number(c.count || 0),
      period_budget: periodBudget,
      budget_pct: periodBudget > 0 ? Math.round((total / periodBudget) * 100) : 0,
      share_pct: expense > 0 ? Math.round((total / expense) * 1000) / 10 : 0,
    };
  });

  const incomeBreakdown = rawIncomeCats.map((r) => ({
    ...r,
    total: Number(r.total || 0),
    count: Number(r.count || 0),
    share_pct: income > 0 ? Math.round((Number(r.total) / income) * 1000) / 10 : 0,
  }));

  const allocMap = { needs: 0, wants: 0, savings: 0 };
  for (const r of allocRows) {
    if (allocMap[r.allocation_group] !== undefined) allocMap[r.allocation_group] = Number(r.total || 0);
  }

  const monthlyLimit = Math.max(0, Number(monthlyLimitStr || 0));
  const periodLimit = Math.round(monthlyLimit * factor);
  const useLimitBasis = periodLimit > 0;

  const targetNeedsPct = Number(targetNeedsStr) || 50;
  const targetWantsPct = Number(targetWantsStr) || 30;
  const targetSavingsPct = Number(targetSavingsStr) || 20;

  const unspentCash = useLimitBasis ? Math.max(0, periodLimit - expense) : Math.max(0, income - expense);
  const totalSavingsAndCash = allocMap.savings + unspentCash;
  const allocBasisAmount = useLimitBasis ? periodLimit : income > 0 ? income : expense;
  const allocDenominator = allocBasisAmount > 0 ? allocBasisAmount : 1;

  const allocation = {
    monthly_limit: monthlyLimit,
    period_limit: periodLimit,
    basis_amount: allocBasisAmount,
    basis_type: useLimitBasis ? 'limit' : income > 0 ? 'income' : 'expense',
    groups: [
      {
        id: 'needs',
        name: 'Kebutuhan Pokok',
        subtitle: 'Makan, Belanja Harian, Transport, Tagihan, Kost',
        amount: allocMap.needs,
        target_amount: Math.round((allocBasisAmount * targetNeedsPct) / 100),
        pct: Math.round((allocMap.needs / allocDenominator) * 1000) / 10,
        target_pct: targetNeedsPct,
        color: '#007AFF',
      },
      {
        id: 'wants',
        name: 'Gaya Hidup & Keinginan',
        subtitle: 'Kopi, Belanja, Hiburan, E-Wallet, Travel',
        amount: allocMap.wants,
        target_amount: Math.round((allocBasisAmount * targetWantsPct) / 100),
        pct: Math.round((allocMap.wants / allocDenominator) * 1000) / 10,
        target_pct: targetWantsPct,
        color: '#AF52DE',
      },
      {
        id: 'savings',
        name: 'Tabungan & Investasi',
        subtitle: useLimitBasis
          ? 'Investasi + Sisa Batas Dana'
          : income > 0
          ? 'Investasi + Sisa Dana Tersimpan'
          : 'Investasi, Pendidikan, Donasi',
        amount: useLimitBasis || income > 0 ? totalSavingsAndCash : allocMap.savings,
        target_amount: Math.round((allocBasisAmount * targetSavingsPct) / 100),
        explicit_invested: allocMap.savings,
        unspent_cash: unspentCash,
        pct: Math.round((((useLimitBasis || income > 0) ? totalSavingsAndCash : allocMap.savings) / allocDenominator) * 1000) / 10,
        target_pct: targetSavingsPct,
        color: '#34C759',
      },
    ],
  };

  return {
    period: { type: bounds.period, label: bounds.label, start: bounds.startIso, end: bounds.endIso },
    summary: {
      total_balance: totalBalance,
      monthly_limit: monthlyLimit,
      period_limit: periodLimit,
      income,
      expense,
      net_cashflow: netCashflow,
      savings_rate: income > 0 ? Math.round((totalSavingsAndCash / income) * 1000) / 10 : 0,
      tx_count: Number(curSummary?.tx_count || 0),
      expense_delta_pct: prevExpense > 0 ? Math.round(((expense - prevExpense) / prevExpense) * 100) : null,
      income_delta_pct: prevIncome > 0 ? Math.round(((income - prevIncome) / prevIncome) * 100) : null,
      avg_daily_expense: computeAvgDaily(expense, bounds),
    },
    accounts,
    allocation,
    category_breakdown: categoryBreakdown,
    income_breakdown: incomeBreakdown,
    series,
    top_merchants: topMerchants.map((m) => ({ ...m, count: Number(m.count || 0), total: Number(m.total || 0) })),
    recent_transactions: recentTransactions.map((t) => ({ ...t, amount: Number(t.amount || 0) })),
    last_sync: lastSync,
  };
}

function computeAvgDaily(expense, bounds) {
  const now = new Date();
  const effectiveEnd = bounds.endDate > now ? now : bounds.endDate;
  const days = Math.max(1, Math.ceil((effectiveEnd - bounds.startDate) / (24 * 60 * 60 * 1000)));
  return Math.round(expense / days);
}

async function buildTimeSeries(userId, bounds, accountId) {
  const accFilter = accountId && accountId !== 'all' ? ' AND account_id = ?' : '';
  const params =
    accountId && accountId !== 'all'
      ? [userId, bounds.startIso, bounds.endIso, accountId]
      : [userId, bounds.startIso, bounds.endIso];

  const rows = await queryAll(
    `SELECT occurred_at, type, amount FROM transactions
     WHERE user_id = ? AND occurred_at >= ? AND occurred_at <= ?${accFilter}
     ORDER BY occurred_at ASC`,
    params
  );

  const buckets = new Map();
  if (bounds.period === 'day') {
    for (let h = 0; h < 24; h += 4) buckets.set(String(h).padStart(2, '0'), { label: `${String(h).padStart(2, '0')}:00`, income: 0, expense: 0 });
    for (const r of rows) {
      const b = buckets.get(String(Math.floor(new Date(r.occurred_at).getHours() / 4) * 4).padStart(2, '0'));
      if (b) {
        if (r.type === 'income') b.income += Number(r.amount);
        if (r.type === 'expense') b.expense += Number(r.amount);
      }
    }
  } else if (bounds.period === 'week') {
    const dayNames = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
    for (let i = 0; i < 7; i++) {
      const dt = new Date(bounds.startDate);
      dt.setDate(dt.getDate() + i);
      buckets.set(dt.toISOString().slice(0, 10), { label: `${dayNames[i]} ${dt.getDate()}`, income: 0, expense: 0 });
    }
    for (const r of rows) {
      const dt = new Date(r.occurred_at);
      const localKey = new Date(dt.getTime() - dt.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
      const b = buckets.get(localKey);
      if (b) {
        if (r.type === 'income') b.income += Number(r.amount);
        if (r.type === 'expense') b.expense += Number(r.amount);
      }
    }
  } else if (bounds.period === 'year') {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    for (let i = 0; i < 12; i++) buckets.set(String(i), { label: months[i], income: 0, expense: 0 });
    for (const r of rows) {
      const b = buckets.get(String(new Date(r.occurred_at).getMonth()));
      if (b) {
        if (r.type === 'income') b.income += Number(r.amount);
        if (r.type === 'expense') b.expense += Number(r.amount);
      }
    }
  } else {
    const daysInMonth = bounds.endDate.getDate();
    for (let d = 1; d <= daysInMonth; d++) buckets.set(String(d), { label: `${d}`, income: 0, expense: 0 });
    for (const r of rows) {
      const b = buckets.get(String(new Date(r.occurred_at).getDate()));
      if (b) {
        if (r.type === 'income') b.income += Number(r.amount);
        if (r.type === 'expense') b.expense += Number(r.amount);
      }
    }
  }

  return Array.from(buckets.values());
}
