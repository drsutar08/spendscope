import type { LoanSummary, Transaction } from '@bsa/core';
import { readValue, removeValue, writeValue } from './vault';

const KEY = 'bsa:v1';

export interface Saved {
  statements: { name: string; transactions: Transaction[]; openingBalance?: number; bank?: string; loan?: LoanSummary }[];
  overrides: { byId: Record<string, string>; byMerchant: Record<string, string> };
}

export const emptySaved = (): Saved => ({ statements: [], overrides: { byId: {}, byMerchant: {} } });

/** Saved only in this browser, encrypted (see vault.ts). Nothing is sent anywhere. */
export function load(): Saved {
  const s = readValue<Saved>(KEY);
  return s ? { ...emptySaved(), ...s } : emptySaved();
}

export function save(s: Saved): void {
  writeValue(KEY, s);
}

export function clear(): void {
  removeValue(KEY);
}

const BUDGET_KEY = 'bsa:budgets';

/** Monthly spending limits per category, kept only in this browser, encrypted. */
export type Budgets = Record<string, number>;

export function loadBudgets(): Budgets {
  const b = readValue<Budgets>(BUDGET_KEY);
  return b && typeof b === 'object' ? b : {};
}

export function saveBudgets(b: Budgets): void {
  if (Object.keys(b).length) writeValue(BUDGET_KEY, b);
  else removeValue(BUDGET_KEY);
}

const GOAL_KEY = 'bsa:goal';

/** Monthly "money kept" target, kept only in this browser, encrypted. 0 means none. */
export function loadGoal(): number {
  return Number(readValue(GOAL_KEY)) || 0;
}

export function saveGoal(goal: number): void {
  if (goal) writeValue(GOAL_KEY, goal);
  else removeValue(GOAL_KEY);
}
