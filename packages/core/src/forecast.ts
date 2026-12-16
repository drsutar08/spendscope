import type { Analysis, Recurring } from './analytics';
import { monthLabel } from './utils';

export interface Forecast {
  /** "Jul 2024" */
  label: string;
  endDate: string;
  income: Recurring[];
  bills: Recurring[];
  /** Everything that is not a recurring payment, at its usual monthly level. */
  other: number;
  /** Expected change in balance over the month. */
  change: number;
  /** Balance at the end of the statement, when the statement has one. */
  start?: number;
  /** Likely balance at the end of next month. */
  end?: number;
}

const nextMonth = (iso: string) => {
  const [y, m] = iso.split('-').map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
};
const daysBetween = (a: string, b: string) =>
  Math.round((new Date(`${b}T00:00:00Z`).getTime() - new Date(`${a}T00:00:00Z`).getTime()) / 86400000);

/**
 * Next month, estimated from what repeats: recurring income in, recurring payments out, and the
 * rest of the spending at its usual monthly level. Needs two or more months to call anything usual.
 */
export function buildForecast(a: Analysis): Forecast | null {
  const s = a.summary;
  if (!s.endDate || s.months < 2) return null;
  // Ignore things that stopped repeating (last seen well before the statement ended).
  const live = a.recurring.filter((r) => daysBetween(r.lastDate, s.endDate!) <= 45);
  const income = live.filter((r) => r.type === 'credit');
  const bills = live.filter((r) => r.type === 'debit');
  const inSum = income.reduce((x, r) => x + r.averageAmount, 0);
  const billSum = bills.reduce((x, r) => x + r.averageAmount, 0);
  const other = Math.max(0, s.avgMonthlySpend - billSum);
  const change = inSum - billSum - other;
  const start = s.closingBalance;
  return {
    label: monthLabel(nextMonth(s.endDate)),
    endDate: s.endDate,
    income,
    bills,
    other,
    change,
    start,
    end: start != null ? start + change : undefined,
  };
}
