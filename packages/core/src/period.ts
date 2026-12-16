import type { CategoryTotal } from './analytics';
import type { Transaction } from './types';
import { monthLabel } from './utils';

/** An inclusive date range (ISO dates). An empty bound means "no limit". */
export interface Period {
  from: string;
  to: string;
}

export const EMPTY_PERIOD: Period = { from: '', to: '' };

export const inPeriod = (date: string, p: Period): boolean => (!p.from || date >= p.from) && (!p.to || date <= p.to);

/** "2024-04" -> "2024-04-30" */
export function lastDay(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return `${month}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}`;
}

/** The period covering exactly one calendar month ("2024-04"). */
export const monthPeriod = (month: string): Period => ({ from: `${month}-01`, to: lastDay(month) });

export const isMonthPeriod = (p: Period, month: string): boolean => p.from === `${month}-01` && p.to === lastDay(month);

const iso = (d: Date) => d.toISOString().slice(0, 10);
const utc = (s: string) => new Date(`${s}T00:00:00Z`);
const addDays = (s: string, n: number) => iso(new Date(utc(s).getTime() + n * 86400000));

/**
 * The period to compare against: the previous calendar month for a month, otherwise the
 * same number of days directly before. Returns null for "All time" (nothing earlier to compare).
 */
export function previousPeriod(p: Period, min: string, max: string): { period: Period; label: string } | null {
  if (!p.from && !p.to) return null;
  const from = p.from || min;
  const to = p.to || max;
  if (from.endsWith('-01') && to === lastDay(from.slice(0, 7))) {
    const [y, m] = from.split('-').map(Number);
    const prev = m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
    return { period: monthPeriod(prev), label: monthLabel(prev, true) };
  }
  const days = Math.round((utc(to).getTime() - utc(from).getTime()) / 86400000) + 1;
  return { period: { from: addDays(from, -days), to: addDays(from, -1) }, label: 'the previous period' };
}

export interface Delta {
  /** Change vs the previous period, or null when nothing was spent then. */
  pct: number | null;
  prev: number;
}

/**
 * Per-category change against a previous period. Returns undefined when that period holds no
 * spending at all (so there is nothing meaningful to compare with).
 */
export function categoryDeltas(all: Transaction[], spending: CategoryTotal[], prev: Period): Record<string, Delta> | undefined {
  const before = new Map<string, number>();
  let any = false;
  for (const t of all) {
    if (t.type !== 'debit' || !inPeriod(t.date, prev)) continue;
    before.set(t.category, (before.get(t.category) ?? 0) + t.amount);
    any = true;
  }
  if (!any) return undefined;
  const out: Record<string, Delta> = {};
  for (const c of spending) {
    const b = before.get(c.category) ?? 0;
    out[c.category] = { prev: b, pct: b > 0 ? ((c.total - b) / b) * 100 : null };
  }
  return out;
}
