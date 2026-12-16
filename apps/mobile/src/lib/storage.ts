import type { LoanSummary, Transaction } from '@bsa/core';
import { readSealed, removeSealed, writeSealed } from './vault';

const KEY = 'bsa:v1';

export interface Saved {
  statements: { name: string; transactions: Transaction[]; openingBalance?: number; bank?: string; loan?: LoanSummary }[];
  overrides: { byId: Record<string, string>; byMerchant: Record<string, string> };
}

export const emptySaved = (): Saved => ({ statements: [], overrides: { byId: {}, byMerchant: {} } });

/** Stored only on this phone, encrypted with a key held in Keystore / Keychain (see vault.ts). */
export async function load(): Promise<Saved> {
  try {
    const saved = await readSealed<Saved>(KEY);
    return saved ? { ...emptySaved(), ...saved } : emptySaved();
  } catch {
    return emptySaved();
  }
}

export async function save(s: Saved): Promise<void> {
  try {
    await writeSealed(KEY, s);
  } catch {
    /* keep working in memory */
  }
}

export async function clear(): Promise<void> {
  try {
    await removeSealed(KEY);
  } catch {
    /* ignore */
  }
}
