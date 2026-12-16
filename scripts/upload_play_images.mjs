// Uploads the store listing in apps/mobile/store/play to Google Play, through the Google Play Developer API
// (androidpublisher v3): the app name and both descriptions from LISTING.md, and the graphics, replacing per type
// whatever images are there now.
//
//   PLAY_KEY=path/to/service-account.json npm run play-images                # check only, changes nothing
//   PLAY_KEY=path/to/service-account.json npm run play-images -- --commit    # upload and save the listing
//
// Optional: PLAY_LANG=en-IN to pick the listing language (default: the app's default listing language).
// Optional: --no-review saves without sending for review. Play only allows it once "managed publishing" is on;
// otherwise every save is sent for review automatically and Play rejects the flag.
// A 403 on the final save means the service account may change the listing but not submit it for review: give it
// release permissions (or Admin) for the app in Play Console, Users and permissions; changes can take hours to apply.
//
// The API can set the icon, feature graphic, phone and 7-inch / 10-inch tablet screenshots. It has no type for
// Chromebook or foldable screenshots: upload chromebook/ and foldable/ in Play Console by hand.
//
// Never commit the key file. *.service-account.json and play-key.json are git-ignored.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const play = path.join(root, 'apps/mobile/store/play');
const app = JSON.parse(fs.readFileSync(path.join(root, 'apps/mobile/app.json'), 'utf8'));
const pkg = app.expo.android.package;
const commit = process.argv.includes('--commit');

const keyFile = process.env.PLAY_KEY;
if (!keyFile) {
  console.error('Set PLAY_KEY to the path of the Google Play service account JSON key.');
  process.exit(1);
}
const key = JSON.parse(fs.readFileSync(keyFile, 'utf8'));

const pngs = (dir) => fs.readdirSync(path.join(play, dir)).filter((f) => f.endsWith('.png')).sort().map((f) => path.join(play, dir, f));
const SETS = [
  { type: 'icon', files: [path.join(play, 'icon-512.png')] },
  { type: 'featureGraphic', files: [path.join(play, 'feature-graphic.png')] },
  { type: 'phoneScreenshots', files: pngs('screenshots') },
  { type: 'sevenInchScreenshots', files: pngs('tablet') },
  { type: 'tenInchScreenshots', files: pngs('tablet') },
];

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

const API = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${pkg}`;
const UPLOAD = `https://androidpublisher.googleapis.com/upload/androidpublisher/v3/applications/${pkg}`;
const auth = { authorization: `Bearer ${await token()}` };
async function call(method, url, body, headers = {}) {
  const r = await fetch(url, { method, headers: { ...auth, ...headers }, body });
  const text = await r.text();
  if (!r.ok) throw new Error(`${method} ${url.replace(/^https:\/\/[^/]+/, '')} -> ${r.status}\n${text}`);
  return text ? JSON.parse(text) : {};
}

const edit = await call('POST', `${API}/edits`, '{}', { 'content-type': 'application/json' });
const E = `${API}/edits/${edit.id}`;
try {
  const details = await call('GET', `${E}/details`);
  const { listings = [] } = await call('GET', `${E}/listings`);
  const lang = process.env.PLAY_LANG || details.defaultLanguage;
  console.log(`App ${pkg}; default language ${details.defaultLanguage}; listings: ${listings.map((l) => l.language).join(', ') || 'none'}`);
  if (!listings.some((l) => l.language === lang)) {
    throw new Error(`There is no ${lang} store listing yet. Save the main store listing (name and descriptions) in Play Console first, or set PLAY_LANG.`);
  }
  // Listing text: the app name and both descriptions, from the first three code blocks of LISTING.md.
  const blocks = [...fs.readFileSync(path.join(play, 'LISTING.md'), 'utf8').matchAll(/```\n([\s\S]*?)\n```/g)].map((m) => m[1]);
  const [title, shortDescription, fullDescription] = blocks;
  if (title.length > 30 || shortDescription.length > 80 || fullDescription.length > 4000) throw new Error('LISTING.md text is over Play\'s limits.');
  const now = listings.find((l) => l.language === lang);
  const same = now.title === title && now.shortDescription === shortDescription && now.fullDescription === fullDescription;
  console.log(`Listing text: "${now.title}" -> "${title}"${same ? ' (no change)' : ''}`);
  if (commit && !same) {
    await call('PATCH', `${E}/listings/${lang}`, JSON.stringify({ title, shortDescription, fullDescription }), { 'content-type': 'application/json' });
    console.log('  updated the name and descriptions');
  }
  for (const s of SETS) {
    const { images = [] } = await call('GET', `${E}/listings/${lang}/${s.type}`);
    console.log(`${s.type}: ${images.length} on Play now -> ${s.files.length} from ${path.relative(play, path.dirname(s.files[0])) || '.'}`);
    if (!commit) continue;
    await call('DELETE', `${E}/listings/${lang}/${s.type}`);
    for (const f of s.files) {
      await call('POST', `${UPLOAD}/edits/${edit.id}/listings/${lang}/${s.type}?uploadType=media`, fs.readFileSync(f), { 'content-type': 'image/png' });
      console.log(`  uploaded ${path.basename(f)}`);
    }
  }
  if (commit) {
    console.log('Saving the edit...');
    await call('POST', `${E}:commit${process.argv.includes('--no-review') ? '?changesNotSentForReview=true' : ''}`);
    console.log(`Saved. Play sends the listing change for review on its own (with managed publishing on, publish it from Publishing overview).`);
  } else {
    await call('DELETE', E);
    console.log('Checked only; nothing was changed. Run again with -- --commit to upload.');
  }
} catch (e) {
  await call('DELETE', E).catch(() => {});
  throw e;
}
