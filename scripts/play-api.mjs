// Shared by the Play upload scripts: signs in with a service account key (PLAY_KEY) and calls the
// Google Play Developer API (androidpublisher v3) for the app's package. The key never leaves this computer.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const play = path.join(root, 'apps/mobile/store/play');
export const pkg = JSON.parse(fs.readFileSync(path.join(root, 'apps/mobile/app.json'), 'utf8')).expo.android.package;

const keyFile = process.env.PLAY_KEY;
if (!keyFile) {
  console.error('Set PLAY_KEY to the path of the Google Play service account JSON key.');
  process.exit(1);
}
const key = JSON.parse(fs.readFileSync(keyFile, 'utf8'));

// OAuth: a signed JWT, swapped for an access token (service account flow).
async function token() {
  const b64u = (o) => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const body = `${b64u({ alg: 'RS256', typ: 'JWT' })}.${b64u({
    iss: key.client_email, scope: 'https://www.googleapis.com/auth/androidpublisher',
    aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600,
  })}`;
  const jwt = `${body}.${crypto.sign('RSA-SHA256', Buffer.from(body), key.private_key).toString('base64url')}`;
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(`Sign-in failed: ${JSON.stringify(j)}`);
  return j.access_token;
}

export const API = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${pkg}`;
export const UPLOAD = `https://androidpublisher.googleapis.com/upload/androidpublisher/v3/applications/${pkg}`;
const auth = { authorization: `Bearer ${await token()}` };
export async function call(method, url, body, headers = {}) {
  const r = await fetch(url, { method, headers: { ...auth, ...headers }, body });
  const text = await r.text();
  if (!r.ok) throw new Error(`${method} ${url.replace(/^https:\/\/[^/]+/, '')} -> ${r.status}\n${text}`);
  return text ? JSON.parse(text) : {};
}

// Runs fn(editUrl, editId) inside a Play edit. The edit is saved only if save is true; otherwise, or on any
// error, it is thrown away, so a check run or a failure never changes the listing.
export async function inEdit(save, fn) {
  const edit = await call('POST', `${API}/edits`, '{}', { 'content-type': 'application/json' });
  const E = `${API}/edits/${edit.id}`;
  try {
    await fn(E, edit.id);
    if (save) {
      console.log('Saving the edit...');
      await call('POST', `${E}:commit${process.argv.includes('--no-review') ? '?changesNotSentForReview=true' : ''}`);
      console.log('Saved.');
    } else {
      await call('DELETE', E);
      console.log('Checked only; nothing was changed. Run again with -- --commit to apply.');
    }
  } catch (e) {
    await call('DELETE', E).catch(() => {});
    throw e;
  }
}
