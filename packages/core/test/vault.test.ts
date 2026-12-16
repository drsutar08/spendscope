import { test } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto, randomBytes } from 'node:crypto';
import { gcm } from '@noble/ciphers/aes';
import { fromBase64, isSealed, seal, toBase64, unseal, utf8Decode, utf8Encode, type Aead } from '../src/index';

// The website's cipher: Web Crypto with a non-extractable key.
async function webAead(raw: Uint8Array): Promise<Aead> {
  const key = await webcrypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
  return {
    encrypt: async (iv, plain, aad) => new Uint8Array(await webcrypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: aad }, key, plain)),
    decrypt: async (iv, ct, aad) => new Uint8Array(await webcrypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: aad }, key, ct)),
    randomBytes: (n) => new Uint8Array(randomBytes(n)),
  };
}

// The phone's cipher: @noble/ciphers, as in apps/mobile/src/lib/vault.ts.
function nobleAead(raw: Uint8Array): Aead {
  return {
    encrypt: async (iv, plain, aad) => gcm(raw, iv, aad).encrypt(plain),
    decrypt: async (iv, ct, aad) => gcm(raw, iv, aad).decrypt(ct),
    randomBytes: (n) => new Uint8Array(randomBytes(n)),
  };
}

const SAMPLE = { statements: [{ name: 'March ₹ statement.pdf', transactions: [{ description: 'UPI/कैफ़े/☕ 😀', amount: 1234.5 }] }] };

test('vault: base64 and UTF-8 helpers round-trip every length and script', () => {
  for (let n = 0; n < 40; n++) {
    const b = new Uint8Array(randomBytes(n));
    assert.deepEqual(fromBase64(toBase64(b)), b);
    assert.equal(toBase64(b), Buffer.from(b).toString('base64'));
  }
  const s = 'ASCII, ₹ rupee, हिन्दी, 中文, emoji 😀👍🏽';
  assert.deepEqual(utf8Encode(s), new Uint8Array(Buffer.from(s, 'utf8')));
  assert.equal(utf8Decode(utf8Encode(s)), s);
});

test('vault: Web Crypto and @noble/ciphers read each other, and the stored text hides the data', async () => {
  const raw = new Uint8Array(randomBytes(32));
  const web = await webAead(raw);
  const noble = nobleAead(raw);
  const a = await seal(web, 'bsa:v1', SAMPLE);
  const b = await seal(noble, 'bsa:v1', SAMPLE);
  assert.ok(isSealed(a) && isSealed(b));
  assert.ok(!a.includes('statement') && !a.includes('1234'), 'no plaintext in the stored value');
  assert.notEqual(a, await seal(web, 'bsa:v1', SAMPLE), 'a fresh IV every time');
  assert.deepEqual(await unseal(noble, 'bsa:v1', a), SAMPLE);
  assert.deepEqual(await unseal(web, 'bsa:v1', b), SAMPLE);
});

test('vault: tampering, another key, or another storage name is rejected', async () => {
  const raw = new Uint8Array(randomBytes(32));
  const aead = nobleAead(raw);
  const text = await seal(aead, 'bsa:v1', SAMPLE);

  const e = JSON.parse(text);
  const ct = fromBase64(e.ct);
  ct[3] ^= 1;
  await assert.rejects(unseal(aead, 'bsa:v1', JSON.stringify({ ...e, ct: toBase64(ct) })));
  await assert.rejects(unseal(nobleAead(new Uint8Array(randomBytes(32))), 'bsa:v1', text));
  await assert.rejects(unseal(aead, 'bsa:budgets', text), 'a value only opens under the name it was saved with');
});

test('vault: plain JSON from older versions is recognised as not sealed', () => {
  assert.equal(isSealed(JSON.stringify(SAMPLE)), false);
  assert.equal(isSealed('{"a":1}'), false);
  assert.equal(isSealed('5000'), false);
  assert.equal(isSealed(null), false);
  assert.equal(isSealed('{"sealed":1,"iv":"x"'), false);
});
