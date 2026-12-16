import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { getRandomBytes } from 'expo-crypto';
import { gcm } from '@noble/ciphers/aes';
import { fromBase64, isSealed, seal, toBase64, unseal, type Aead } from '@bsa/core';

/**
 * Encrypted saved data on the phone. A random 256-bit key is created on first use and kept in Android Keystore /
 * iOS Keychain (expo-secure-store, this device only, so it is never in a backup). Values are sealed with AES-256-GCM
 * (@noble/ciphers: Hermes has no Web Crypto) and the sealed text goes in AsyncStorage as before.
 *
 * If the key is gone (for example the app's storage came back from a backup on a new phone), sealed values cannot be
 * opened: they are removed and the app starts empty, as after "Clear all data". Statements can simply be added again.
 */

// Named after the app's first name, Spendscope. Do not rename: a new name would lose every saved analysis.
const KEY_NAME = 'spendscope.storage-key.v1';

let aead: Promise<Aead | null> | undefined;

async function loadKey(): Promise<Uint8Array> {
  if (Platform.OS === 'web') {
    // Expo's browser preview only (not a release target): there is no secure store, so the key sits beside the data.
    let b64 = await AsyncStorage.getItem('bsa:preview-key');
    if (!b64) await AsyncStorage.setItem('bsa:preview-key', (b64 = toBase64(getRandomBytes(32))));
    return fromBase64(b64);
  }
  let b64: string | null = null;
  try {
    b64 = await SecureStore.getItemAsync(KEY_NAME);
  } catch {
    // Unreadable, e.g. restored from another phone whose Keystore had the wrapping key: start again with a new key.
    await SecureStore.deleteItemAsync(KEY_NAME).catch(() => {});
  }
  if (!b64) {
    b64 = toBase64(getRandomBytes(32));
    await SecureStore.setItemAsync(KEY_NAME, b64, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
  }
  return fromBase64(b64);
}

/** The cipher, or null if the secure store is unusable (then nothing is saved: never written in the clear). */
function cipher(): Promise<Aead | null> {
  aead ??= loadKey().then(
    (key): Aead => ({
      encrypt: async (iv, plain, aad) => gcm(key, iv, aad).encrypt(plain),
      decrypt: async (iv, ct, aad) => gcm(key, iv, aad).decrypt(ct),
      randomBytes: (n) => getRandomBytes(n),
    }),
    () => null,
  );
  return aead;
}

// Writes to one name run in order, so a slow encrypt can never let an older value overwrite a newer one.
const queues = new Map<string, Promise<void>>();
function enqueue(name: string, job: () => Promise<void>): Promise<void> {
  const next = (queues.get(name) ?? Promise.resolve()).then(job).catch(() => {});
  queues.set(name, next);
  return next;
}

/** Reads a saved value. Plain JSON saved by an older version is returned and re-saved sealed. */
export async function readSealed<T>(name: string): Promise<T | null> {
  await queues.get(name);
  const raw = await AsyncStorage.getItem(name);
  if (raw == null) return null;
  const c = await cipher();
  if (!isSealed(raw)) {
    const value = JSON.parse(raw) as T;
    if (c) await writeSealed(name, value);
    else await AsyncStorage.removeItem(name); // no key store: do not keep financial data in the clear
    return value;
  }
  if (!c) return null;
  try {
    return await unseal<T>(c, name, raw);
  } catch {
    await AsyncStorage.removeItem(name); // sealed under a key this phone no longer has
    return null;
  }
}

export function writeSealed(name: string, value: unknown): Promise<void> {
  return enqueue(name, async () => {
    const c = await cipher();
    if (c) await AsyncStorage.setItem(name, await seal(c, name, value));
  });
}

export function removeSealed(name: string): Promise<void> {
  return enqueue(name, () => AsyncStorage.removeItem(name));
}
