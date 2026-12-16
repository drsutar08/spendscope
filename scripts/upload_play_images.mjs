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
import { play, pkg, call, inEdit } from './play-api.mjs';

const commit = process.argv.includes('--commit');

const pngs = (dir) => fs.readdirSync(path.join(play, dir)).filter((f) => f.endsWith('.png')).sort().map((f) => path.join(play, dir, f));
const SETS = [
  { type: 'icon', files: [path.join(play, 'icon-512.png')] },
  { type: 'featureGraphic', files: [path.join(play, 'feature-graphic.png')] },
  { type: 'phoneScreenshots', files: pngs('screenshots') },
  { type: 'sevenInchScreenshots', files: pngs('tablet') },
  { type: 'tenInchScreenshots', files: pngs('tablet') },
];

await inEdit(commit, async (E, editId) => {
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
      await call('POST', `${E.replace('/androidpublisher/v3/', '/upload/androidpublisher/v3/')}/listings/${lang}/${s.type}?uploadType=media`, fs.readFileSync(f), { 'content-type': 'image/png' });
      console.log(`  uploaded ${path.basename(f)}`);
    }
  }
  if (commit) console.log('Once saved, Play sends the listing change for review on its own (with managed publishing on, publish it from Publishing overview).');
});
