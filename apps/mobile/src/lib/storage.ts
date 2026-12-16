import AsyncStorage from '@react-native-async-storage/async-storage';
import type { LoanSummary, Transaction } from '@bsa/core';

const KEY = 'bsa:v1';

export interface Saved {
  statements: { name: string; transactions: Transaction[]; openingBalance?: number; bank?: string; loan?: LoanSummary }[];
  overrides: { byId: Record<string, string>; byMerchant: Record<string, string> };
}

export const emptySaved = (): Saved => ({ statements: [], overrides: { byId: {}, byMerchant: {} } });

/** Stored only in this app's private storage on the phone. */
export async function load(): Promise<Saved> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? { ...emptySaved(), ...JSON.parse(raw) } : emptySaved();
  } catch {
    return emptySaved();
  }
}

export async function save(s: Saved): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* keep working in memory */
  }
}

export async function clear(): Promise<void> {
  try {
    await AsyncStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
