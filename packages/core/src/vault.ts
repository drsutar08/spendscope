/**
 * Sealed storage values, shared by both apps. A value is serialised to JSON, encrypted with AES-256-GCM under a
 * per-device key, and stored as text: {"sealed":1,"iv":"<base64>","ct":"<base64>"}. The storage key name is the
 * additional authenticated data, so a sealed value only opens under the name it was saved with.
 *
 * The cipher is injected (Web Crypto in the browser, @noble/ciphers on the phone), so this file has no platform code.
 */

/** AES-256-GCM with a 12-byte IV. `encrypt` returns ciphertext followed by the 16-byte tag, as Web Crypto does. */
export interface Aead {
  encrypt(iv: Uint8Array, plain: Uint8Array, aad: Uint8Array): Promise<Uint8Array>;
  /** Must reject if the tag does not verify. */
  decrypt(iv: Uint8Array, sealed: Uint8Array, aad: Uint8Array): Promise<Uint8Array>;
  randomBytes(n: number): Uint8Array;
}

interface Envelope {
  sealed: 1;
  iv: string;
  ct: string;
}

/** True when stored text is a sealed value (as opposed to plain JSON saved by an older version). */
export function isSealed(text: string | null | undefined): boolean {
  if (!text || !text.startsWith('{"sealed":1')) return false;
  try {
    const e = JSON.parse(text) as Envelope;
    return e.sealed === 1 && typeof e.iv === 'string' && typeof e.ct === 'string';
  } catch {
    return false;
  }
}

export async function seal(aead: Aead, name: string, value: unknown): Promise<string> {
  const iv = aead.randomBytes(12);
  const ct = await aead.encrypt(iv, utf8Encode(JSON.stringify(value)), utf8Encode(name));
  const e: Envelope = { sealed: 1, iv: toBase64(iv), ct: toBase64(ct) };
  return JSON.stringify(e);
}

/** Opens a sealed value. Throws if it was tampered with, saved under another name, or sealed with another key. */
export async function unseal<T>(aead: Aead, name: string, text: string): Promise<T> {
  const e = JSON.parse(text) as Envelope;
  if (e.sealed !== 1) throw new Error('Not a sealed value');
  const plain = await aead.decrypt(fromBase64(e.iv), fromBase64(e.ct), utf8Encode(name));
  return JSON.parse(utf8Decode(plain)) as T;
}

// ---- small encoders that work the same in browsers, Node and Hermes (which lacks TextDecoder) ----

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const B64_INDEX = new Map([...B64].map((c, i) => [c, i]));

export function toBase64(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63];
    out += i + 1 < bytes.length ? B64[(n >> 6) & 63] : '=';
    out += i + 2 < bytes.length ? B64[n & 63] : '=';
  }
  return out;
}

export function fromBase64(text: string): Uint8Array {
  const clean = text.replace(/=+$/, '');
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let o = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const v = [0, 1, 2, 3].map((k) => B64_INDEX.get(clean[i + k]) ?? 0);
    const n = (v[0] << 18) | (v[1] << 12) | (v[2] << 6) | v[3];
    if (o < out.length) out[o++] = (n >> 16) & 255;
    if (o < out.length) out[o++] = (n >> 8) & 255;
    if (o < out.length) out[o++] = n & 255;
  }
  return out;
}

export function utf8Encode(s: string): Uint8Array {
  const out: number[] = [];
  for (let i = 0; i < s.length; i++) {
    let c = s.charCodeAt(i);
    if (c >= 0xd800 && c < 0xdc00 && i + 1 < s.length) {
      const d = s.charCodeAt(i + 1);
      if (d >= 0xdc00 && d < 0xe000) {
        c = 0x10000 + ((c - 0xd800) << 10) + (d - 0xdc00);
        i++;
      }
    }
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  return Uint8Array.from(out);
}

export function utf8Decode(b: Uint8Array): string {
  let s = '';
  for (let i = 0; i < b.length; ) {
    const c = b[i++];
    let cp: number;
    if (c < 0x80) cp = c;
    else if (c < 0xe0) cp = ((c & 31) << 6) | (b[i++] & 63);
    else if (c < 0xf0) cp = ((c & 15) << 12) | ((b[i++] & 63) << 6) | (b[i++] & 63);
    else cp = ((c & 7) << 18) | ((b[i++] & 63) << 12) | ((b[i++] & 63) << 6) | (b[i++] & 63);
    s += String.fromCodePoint(cp);
  }
  return s;
}
