import AsyncStorage from '@react-native-async-storage/async-storage';

/** Small settings kept only on this phone, one key each so screens never overwrite each other. */
export async function getPref<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(`bsa:${key}`);
    return raw == null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

export async function setPref(key: string, value: unknown): Promise<void> {
  try {
    if (value == null || value === 0 || value === '') await AsyncStorage.removeItem(`bsa:${key}`);
    else await AsyncStorage.setItem(`bsa:${key}`, JSON.stringify(value));
  } catch {
    /* keep working in memory */
  }
}
