// Uploads an Android App Bundle (.aab) to Google Play and puts it on a testing track, through the Google Play
// Developer API. The service account key stays on this computer (unlike eas submit, which runs on Expo's servers).
//
//   PLAY_KEY=path/to/key.json npm run play-bundle -- path/to/app.aab              # check only, changes nothing
//   PLAY_KEY=path/to/key.json npm run play-bundle -- path/to/app.aab --commit     # upload and save
//
// Options: --track=internal (default) | alpha | beta | production
//          --status=draft (default) | completed. An app that has never been published only accepts draft
//          releases: roll a draft out in Play Console, Testing > Internal testing > Edit release > Start rollout.
//          --name="..." names the release (default: the versionCode).
//          PLAY_NOTES="..." sets the release notes ("What's new") in the app's default language.
import fs from 'node:fs';
import path from 'node:path';
import { call, inEdit, pkg } from './play-api.mjs';

const arg = (name, fallback) => (process.argv.find((a) => a.startsWith(`--${name}=`)) || '').split('=').slice(1).join('=') || fallback;
const commit = process.argv.includes('--commit');
const track = arg('track', 'internal');
const status = arg('status', 'draft');
const aab = process.argv.slice(2).find((a) => !a.startsWith('--'));
if (!aab || !aab.endsWith('.aab') || !fs.existsSync(aab)) {
  console.error('Give the path to an .aab file.');
  process.exit(1);
}

await inEdit(commit, async (E) => {
  const details = await call('GET', `${E}/details`);
  const { releases = [] } = await call('GET', `${E}/tracks/${track}`).catch(() => ({}));
  console.log(`App ${pkg}; ${track} track now: ${releases.map((r) => `${r.name || '?'} [${(r.versionCodes || []).join(',')}] ${r.status}`).join('; ') || 'empty'}`);
  console.log(`Bundle: ${path.basename(aab)} (${(fs.statSync(aab).size / 1e6).toFixed(1)} MB) -> ${track}, ${status}`);
  if (!commit) return;
  console.log('Uploading the bundle...');
  const bundle = await call('POST', `${E.replace('/androidpublisher/v3/', '/upload/androidpublisher/v3/')}/bundles?uploadType=media`,
    fs.readFileSync(aab), { 'content-type': 'application/octet-stream' });
  console.log(`  uploaded versionCode ${bundle.versionCode}`);
  const notes = process.env.PLAY_NOTES;
  await call('PUT', `${E}/tracks/${track}`, JSON.stringify({
    track,
    releases: [{
      name: arg('name', `${bundle.versionCode}`), versionCodes: [String(bundle.versionCode)], status,
      ...(notes ? { releaseNotes: [{ language: details.defaultLanguage, text: notes }] } : {}),
    }],
  }), { 'content-type': 'application/json' });
  console.log(`  ${track} track: versionCode ${bundle.versionCode}, ${status}`);
});
