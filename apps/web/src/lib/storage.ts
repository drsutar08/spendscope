import type { LoanSummary, Transaction } from '@bsa/core';

const KEY = 'bsa:v1';

export interface Saved {
  statements: { name: string; transactions: Transaction[]; openingBalance?: number; bank?: string; loan?: LoanSummary }[];
  overrides: { byId: Record<string, string>; byMerchant: Record<string, string> };
}

export const emptySaved = (): Saved => ({ statements: [], overrides: { byId: {}, byMerchant: {} } });

/** Saved only in this browser (localStorage). Nothing is sent anywhere. */
export function load(): Saved {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...emptySaved(), ...JSON.parse(raw) } : emptySaved();
  } catch {
    return emptySaved();
  }
}

export function save(s: Saved): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* storage full or blocked: the app still works for this session */
  }
}

export function clear(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

const BUDGET_KEY = 'bsa:budgets';

/** Monthly spending limits per category, kept only in this browser. */
export type Budgets = Record<string, number>;

export function loadBudgets(): Budgets {
  try {
    const raw = localStorage.getItem(BUDGET_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveBudgets(b: Budgets): void {
  try {
    localStorage.setItem(BUDGET_KEY, JSON.stringify(b));
  } catch {
    /* ignore */
  }
}
