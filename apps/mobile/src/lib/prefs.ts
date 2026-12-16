import AsyncStorage from '@react-native-async-storage/async-storage';
import { readSealed, removeSealed, writeSealed } from './vault';

// Budgets and the savings goal say something about your finances, so they are encrypted like statements.
// Display settings (theme, hidden amounts) are not sensitive and stay plain.
const SENSITIVE = new Set(['budgets', 'goal']);

/** Small settings kept only on this phone, one key each so screens never overwrite each other. */
export async function getPref<T>(key: string, fallback: T): Promise<T> {
  try {
    if (SENSITIVE.has(key)) return (await readSealed<T>(`bsa:${key}`)) ?? fallback;
    const raw = await AsyncStorage.getItem(`bsa:${key}`);
    return raw == null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

export async function setPref(key: string, value: unknown): Promise<void> {
  try {
    const empty = value == null || value === 0 || value === '';
    if (SENSITIVE.has(key)) await (empty ? removeSealed(`bsa:${key}`) : writeSealed(`bsa:${key}`, value));
    else if (empty) await AsyncStorage.removeItem(`bsa:${key}`);
    else await AsyncStorage.setItem(`bsa:${key}`, JSON.stringify(value));
  } catch {
    /* keep working in memory */
  }
}
