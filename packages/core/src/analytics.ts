import type { Transaction } from './types';
import { formatINR, monthLabel, round2 } from './utils';

export interface Summary {
  count: number;
  totalCredit: number;
  totalDebit: number;
  net: number;
  openingBalance?: number;
  closingBalance?: number;
  startDate?: string;
  endDate?: string;
  days: number;
  months: number;
  avgMonthlySpend: number;
  avgMonthlyIncome: number;
  savingsRate: number | null;
  largestDebit?: Transaction;
  largestCredit?: Transaction;
}

export interface CategoryTotal {
  category: string;
  total: number;
  count: number;
  share: number;
}

export interface MonthTotal {
  month: string;
  label: string;
  credit: number;
  debit: number;
  net: number;
}

export interface MerchantTotal {
  merchant: string;
  total: number;
  count: number;
  category: string;
}

export interface Recurring {
  merchant: string;
  category: string;
  averageAmount: number;
  occurrences: number;
  months: number;
  lastDate: string;
  type: 'credit' | 'debit';
}

export interface Analysis {
  summary: Summary;
  spendingByCategory: CategoryTotal[];
  incomeByCategory: CategoryTotal[];
  monthly: MonthTotal[];
  topMerchants: MerchantTotal[];
  recurring: Recurring[];
  balanceSeries: { date: string; balance: number }[];
  modes: { mode: string; total: number; count: number }[];
  weekday: { day: string; total: number }[];
  insights: string[];
}

const sum = (xs: number[]) => round2(xs.reduce((a, b) => a + b, 0));

function groupTotals(txns: Transaction[], key: (t: Transaction) => string): CategoryTotal[] {
  const map = new Map<string, { total: number; count: number }>();
  for (const t of txns) {
    const k = key(t);
    const g = map.get(k) ?? { total: 0, count: 0 };
    g.total += t.amount;
    g.count++;
    map.set(k, g);
  }
  const all = sum(txns.map((t) => t.amount)) || 1;
  return [...map.entries()]
    .map(([category, g]) => ({ category, total: round2(g.total), count: g.count, share: g.total / all }))
    .sort((a, b) => b.total - a.total);
}

const dayDiff = (a: string, b: string) =>
  Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);

/**
 * Sort oldest-first, keeping statement order for same-day rows. Newest-first
 * statements are reversed first so same-day rows stay in true time order.
 */
export function sortChronological(input: Transaction[]): Transaction[] {
  const txns = input.length > 1 && input[0].date > input[input.length - 1].date ? [...input].reverse() : input;
  return txns
    .map((t, i) => ({ t, i }))
    .sort((a, b) => (a.t.date < b.t.date ? -1 : a.t.date > b.t.date ? 1 : a.i - b.i))
    .map((x) => x.t);
}

export function analyze(
  input: Transaction[],
  opts: { openingBalance?: number; closingBalance?: number } = {},
): Analysis {
  const txns = sortChronological(input);
  const debits = txns.filter((t) => t.type === 'debit');
  const credits = txns.filter((t) => t.type === 'credit');
  const totalDebit = sum(debits.map((t) => t.amount));
  const totalCredit = sum(credits.map((t) => t.amount));
  const startDate = txns[0]?.date;
  const endDate = txns[txns.length - 1]?.date;
  const days = startDate && endDate ? dayDiff(startDate, endDate) + 1 : 0;

  // Monthly
  const monthMap = new Map<string, { credit: number; debit: number }>();
  for (const t of txns) {
    const m = t.date.slice(0, 7);
    const g = monthMap.get(m) ?? { credit: 0, debit: 0 };
    g[t.type] += t.amount;
    monthMap.set(m, g);
  }
  const monthly: MonthTotal[] = [...monthMap.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([month, g]) => ({
      month,
      label: monthLabel(month, true),
      credit: round2(g.credit),
      debit: round2(g.debit),
      net: round2(g.credit - g.debit),
    }));
  const months = Math.max(1, days / 30.44);

  // Balances
  const withBal = txns.filter((t) => t.balance != null);
  const balanceSeries: { date: string; balance: number }[] = [];
  if (withBal.length >= Math.max(2, txns.length * 0.5)) {
    for (const t of withBal) {
      const last = balanceSeries[balanceSeries.length - 1];
      if (last && last.date === t.date) last.balance = t.balance!;
      else balanceSeries.push({ date: t.date, balance: t.balance! });
    }
  } else {
    let running = opts.openingBalance ?? 0;
    for (const t of txns) {
      running = round2(running + (t.type === 'credit' ? t.amount : -t.amount));
      const last = balanceSeries[balanceSeries.length - 1];
      if (last && last.date === t.date) last.balance = running;
      else balanceSeries.push({ date: t.date, balance: running });
    }
  }
  const firstWithBal = withBal[0];
  const openingBalance =
    opts.openingBalance ??
    (firstWithBal
      ? round2(firstWithBal.balance! + (firstWithBal.type === 'debit' ? firstWithBal.amount : -firstWithBal.amount))
      : undefined);
  const closingBalance = opts.closingBalance ?? withBal[withBal.length - 1]?.balance;

  // Merchants
  const merch = new Map<string, MerchantTotal>();
  for (const t of debits) {
    const m = merch.get(t.merchant) ?? { merchant: t.merchant, total: 0, count: 0, category: t.category };
    m.total = round2(m.total + t.amount);
    m.count++;
    merch.set(t.merchant, m);
  }
  const topMerchants = [...merch.values()].sort((a, b) => b.total - a.total).slice(0, 10);

  const recurring = detectRecurring(txns);

  const modeMap = new Map<string, { total: number; count: number }>();
  for (const t of debits) {
    const g = modeMap.get(t.mode) ?? { total: 0, count: 0 };
    g.total += t.amount;
    g.count++;
    modeMap.set(t.mode, g);
  }
  const modes = [...modeMap.entries()]
    .map(([mode, g]) => ({ mode, total: round2(g.total), count: g.count }))
    .sort((a, b) => b.total - a.total);

  const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const wd = WD.map(() => 0);
  for (const t of debits) wd[new Date(t.date + 'T00:00:00Z').getUTCDay()] += t.amount;
  const weekday = [1, 2, 3, 4, 5, 6, 0].map((i) => ({ day: WD[i], total: round2(wd[i]) }));

  const largest = (xs: Transaction[]) => xs.reduce<Transaction | undefined>((m, t) => (!m || t.amount > m.amount ? t : m), undefined);

  const summary: Summary = {
    count: txns.length,
    totalCredit,
    totalDebit,
    net: round2(totalCredit - totalDebit),
    openingBalance,
    closingBalance,
    startDate,
    endDate,
    days,
    months: monthly.length,
    avgMonthlySpend: round2(totalDebit / months),
    avgMonthlyIncome: round2(totalCredit / months),
    savingsRate: totalCredit > 0 ? (totalCredit - totalDebit) / totalCredit : null,
    largestDebit: largest(debits),
    largestCredit: largest(credits),
  };

  const spendingByCategory = groupTotals(debits, (t) => t.category);
  const incomeByCategory = groupTotals(credits, (t) => t.category);

  const result: Analysis = {
    summary,
    spendingByCategory,
    incomeByCategory,
    monthly,
    topMerchants,
    recurring,
    balanceSeries,
    modes,
    weekday,
    insights: [],
  };
  result.insights = buildInsights(result, txns);
  return result;
}

const VARIABLE_BILLS = new Set(['Bills & Utilities', 'Mobile & Internet', 'Credit Card Payment', 'Salary']);

/**
 * Same merchant + direction, similar amount, at a steady monthly (or weekly)
 * interval. Utility bills are allowed more amount variation than fixed
 * payments like rent, EMIs, SIPs and subscriptions.
 */
export function detectRecurring(txns: Transaction[]): Recurring[] {
  const groups = new Map<string, Transaction[]>();
  for (const t of txns) {
    if (t.merchant === 'Unknown' || t.category === 'Cash Withdrawal') continue;
    const k = `${t.type}|${t.merchant}`;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(t);
  }
  // One merchant can take several different standing amounts (two loans to the same bank), so
  // split each merchant into clusters of similar amounts and judge each cluster on its own.
  const clusters: Transaction[][] = [];
  for (const g of groups.values()) {
    const tol = VARIABLE_BILLS.has(g[0].category) ? 0.4 : 0.1;
    let cur: Transaction[] = [];
    for (const t of [...g].sort((a, b) => a.amount - b.amount)) {
      if (cur.length && t.amount > cur[0].amount * (1 + 2 * tol)) {
        clusters.push(cur);
        cur = [];
      }
      cur.push(t);
    }
    if (cur.length) clusters.push(cur);
  }
  const out: Recurring[] = [];
  for (const list of clusters) {
    if (list.length < 2) continue;
    const tolerance = VARIABLE_BILLS.has(list[0].category) ? 0.4 : 0.1;
    const amounts = list.map((t) => t.amount).sort((a, b) => a - b);
    const median = amounts[Math.floor(amounts.length / 2)];
    const similar = list
      .filter((t) => Math.abs(t.amount - median) <= median * tolerance)
      .sort((a, b) => (a.date < b.date ? -1 : 1));
    if (similar.length < 2) continue;
    const gaps: number[] = [];
    for (let i = 1; i < similar.length; i++) gaps.push(dayDiff(similar[i - 1].date, similar[i].date));
    gaps.sort((a, b) => a - b);
    const medianGap = gaps[Math.floor(gaps.length / 2)];
    const monthly = medianGap >= 25 && medianGap <= 35;
    const weekly = medianGap >= 6 && medianGap <= 8 && similar.length >= 4;
    if (!monthly && !weekly) continue;
    // Most gaps should match the cadence, not just the median.
    const steady = gaps.filter((g) => (monthly ? g >= 20 && g <= 40 : g >= 5 && g <= 9)).length;
    if (steady < Math.ceil(gaps.length * 0.6)) continue;
    const avg = round2(sum(similar.map((t) => t.amount)) / similar.length);
    out.push({
      merchant: list[0].merchant,
      category: list[0].category,
      // Normalise weekly payments to a monthly figure for comparison.
      averageAmount: weekly ? round2((avg * 52) / 12) : avg,
      occurrences: similar.length,
      months: new Set(similar.map((t) => t.date.slice(0, 7))).size,
      lastDate: similar[similar.length - 1].date,
      type: list[0].type,
    });
  }
  return out.sort((a, b) => b.averageAmount - a.averageAmount);
}

function buildInsights(a: Analysis, txns: Transaction[]): string[] {
  const out: string[] = [];
  const s = a.summary;
  if (!s.count) return out;

  if (s.savingsRate != null) {
    out.push(
      s.savingsRate >= 0
        ? `You kept ${Math.round(s.savingsRate * 100)}% of the money that came in (${formatINR(s.net)} net).`
        : `You spent ${formatINR(-s.net)} more than came in over this period.`,
    );
  }
  const top = a.spendingByCategory[0];
  if (top) out.push(`Biggest spending category: ${top.category} at ${formatINR(top.total)} (${Math.round(top.share * 100)}% of spending).`);

  const m = a.monthly;
  if (m.length >= 2) {
    const [prev, last] = m.slice(-2);
    if (prev.debit > 0) {
      const ch = (last.debit - prev.debit) / prev.debit;
      if (Math.abs(ch) >= 0.1) {
        out.push(`Spending in ${last.label} was ${Math.round(Math.abs(ch) * 100)}% ${ch > 0 ? 'higher' : 'lower'} than ${prev.label}.`);
      }
    }
  }
  const debitRecurring = a.recurring.filter((r) => r.type === 'debit');
  if (debitRecurring.length) {
    const monthly = sum(debitRecurring.map((r) => r.averageAmount));
    out.push(`${debitRecurring.length} recurring payment${debitRecurring.length > 1 ? 's' : ''} found, about ${formatINR(monthly)} a month.`);
  }
  const charges = txns.filter((t) => t.category === 'Bank Charges' && t.type === 'debit');
  if (charges.length) out.push(`Bank charges and fees: ${formatINR(sum(charges.map((t) => t.amount)))} across ${charges.length} entries.`);

  const cash = txns.filter((t) => t.category === 'Cash Withdrawal');
  if (cash.length) out.push(`Cash withdrawals: ${formatINR(sum(cash.map((t) => t.amount)))} (${cash.length} times).`);

  const food = a.spendingByCategory.find((c) => c.category === 'Food & Dining');
  if (food && food.count >= 5) out.push(`${food.count} food orders/dining payments totalling ${formatINR(food.total)}.`);

  const upi = a.modes.find((x) => x.mode === 'UPI');
  if (upi && s.totalDebit > 0) out.push(`${Math.round((upi.total / s.totalDebit) * 100)}% of your spending went through UPI.`);

  if (s.closingBalance != null && s.openingBalance != null) {
    const d = round2(s.closingBalance - s.openingBalance);
    out.push(`Balance moved from ${formatINR(s.openingBalance)} to ${formatINR(s.closingBalance)} (${d >= 0 ? '+' : ''}${formatINR(d)}).`);
  }
  return out;
}
