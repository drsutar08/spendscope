// Turns the raw app screenshots into Play Store images: a headline, the screen in a phone frame, and a few
// floating badges, in ClearStatement's colours.
//
//   npm run store-screens
//
// Input:  apps/mobile/store/play/source/phone/*.png     (1080 x 1920 app screens, from the sample statement)
//         apps/mobile/store/play/source/foldable/*.png  (foldable screens, at Play's foldable sizes)
//         apps/mobile/store/play/source/tablet/*.png    (2560 x 1600 tablet screens, captured at 1280 x 800)
//         apps/mobile/store/play/source/chromebook/*.png (2560 x 1440 Chromebook screens, captured at 1280 x 720)
// Output, ready to upload:
//         apps/mobile/store/play/screenshots/*.png      (1080 x 1920 phone screenshots)
//         apps/mobile/store/play/foldable/*.png         (foldable screenshots, same sizes as their sources)
//         apps/mobile/store/play/tablet/*.png           (2560 x 1440, 16:9, for the 7-inch and 10-inch tablet slots)
//         apps/mobile/store/play/chromebook/*.png       (2560 x 1440, 16:9, Chromebook screenshots)
//         apps/mobile/store/play/feature-graphic.png    (1024 x 500)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const play = path.join(root, 'apps/mobile/store/play');
const source = path.join(play, 'source');
const src = path.join(source, 'phone');
const out = path.join(play, 'screenshots');
fs.mkdirSync(out, { recursive: true });

const b64 = (file) => fs.readFileSync(file).toString('base64');
const font = (pkg, file) => b64(path.join(root, 'node_modules', pkg, 'files', file));
const grotesk600 = font('@fontsource/space-grotesk', 'space-grotesk-latin-600-normal.woff2');
const grotesk700 = font('@fontsource/space-grotesk', 'space-grotesk-latin-700-normal.woff2');
const inter = font('@fontsource-variable/inter', 'inter-latin-wght-normal.woff2');

// Badges: plain SVG, drawn in the app's palette.
const badge = {
  lens: `<svg viewBox="0 0 120 120"><circle cx="52" cy="52" r="32" fill="none" stroke="#fff" stroke-width="11"/><path d="M76 76l22 22" stroke="#fff" stroke-width="13" stroke-linecap="round"/><rect x="36" y="54" width="9" height="16" rx="4" fill="#5EE0B5"/><rect x="48" y="44" width="9" height="26" rx="4" fill="#A5B4FC"/><rect x="60" y="34" width="9" height="36" rx="4" fill="#FFB07A"/></svg>`,
  rupee: `<svg viewBox="0 0 120 120"><text x="60" y="84" text-anchor="middle" font-family="Inter" font-weight="700" font-size="72" fill="#fff">₹</text></svg>`,
  donut: `<svg viewBox="0 0 120 120"><g transform="rotate(-90 60 60)" fill="none" stroke-width="20"><circle cx="60" cy="60" r="34" stroke="#3730A3" stroke-dasharray="57 214"/><circle cx="60" cy="60" r="34" stroke="#6366F1" stroke-dasharray="40 214" stroke-dashoffset="-59"/><circle cx="60" cy="60" r="34" stroke="#E8590C" stroke-dasharray="26 214" stroke-dashoffset="-101"/><circle cx="60" cy="60" r="34" stroke="#FB9A5B" stroke-dasharray="24 214" stroke-dashoffset="-129"/><circle cx="60" cy="60" r="34" stroke="#0E9F7E" stroke-dasharray="60 214" stroke-dashoffset="-155"/></g></svg>`,
  bars: `<svg viewBox="0 0 120 120"><rect x="24" y="52" width="16" height="44" rx="6" fill="#0E7C66"/><rect x="44" y="30" width="16" height="66" rx="6" fill="#E8590C"/><rect x="66" y="44" width="16" height="52" rx="6" fill="#0E7C66"/><rect x="86" y="58" width="16" height="38" rx="6" fill="#E8590C"/></svg>`,
  repeat: `<svg viewBox="0 0 120 120" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"><path d="M80 22l14 14-14 14"/><path d="M26 58v-6a16 16 0 0 1 16-16h52"/><path d="M40 98L26 84l14-14"/><path d="M94 62v6a16 16 0 0 1-16 16H26"/></svg>`,
  search: `<svg viewBox="0 0 120 120" fill="none" stroke="#fff" stroke-width="11" stroke-linecap="round"><circle cx="52" cy="52" r="28"/><path d="M74 74l24 24"/></svg>`,
  csv: `<svg viewBox="0 0 120 120"><path d="M34 16h36l22 22v62a6 6 0 0 1-6 6H34a6 6 0 0 1-6-6V22a6 6 0 0 1 6-6z" fill="#fff"/><path d="M70 16v22h22" fill="#E0E3FF"/><text x="60" y="84" text-anchor="middle" font-family="Inter" font-weight="700" font-size="22" fill="#3730A3">CSV</text></svg>`,
  lock: `<svg viewBox="0 0 120 120"><path d="M60 14l38 14v28c0 26-17 42-38 50-21-8-38-24-38-50V28z" fill="#fff"/><rect x="44" y="54" width="32" height="26" rx="5" fill="#3730A3"/><path d="M50 54v-8a10 10 0 0 1 20 0v8" fill="none" stroke="#3730A3" stroke-width="6"/></svg>`,
  moon: `<svg viewBox="0 0 120 120"><path d="M84 74A34 34 0 1 1 46 30a28 28 0 0 0 38 44z" fill="#fff"/></svg>`,
  pdf: `<svg viewBox="0 0 120 120"><path d="M34 16h36l22 22v62a6 6 0 0 1-6 6H34a6 6 0 0 1-6-6V22a6 6 0 0 1 6-6z" fill="#fff"/><path d="M70 16v22h22" fill="#E0E3FF"/><text x="60" y="84" text-anchor="middle" font-family="Inter" font-weight="700" font-size="22" fill="#E8590C">PDF</text></svg>`,
};

// One entry per store image: headline (second line in the accent colour), subline, screenshot, two badges.
const SCREENS = [
  { file: '01-home.png', a: 'See where your', b: 'money went', sub: 'Pick a PDF, CSV or Excel statement.<br>Nothing is uploaded.', left: ['pdf', 'indigo'], right: ['lens', 'indigo'] },
  { file: '02-overview.png', a: 'Money in and out', b: 'at a glance', sub: 'Net, spend a month and balance,<br>straight from your statement.', left: ['rupee', 'amber'], right: ['bars', 'light'] },
  { file: '03-where-it-went.png', a: 'Know where', b: 'it went', sub: 'Spending by category.<br>Tap one to see its payments.', left: ['donut', 'light'], right: ['rupee', 'indigo'] },
  { file: '04-month-by-month.png', a: 'Month by month,', b: 'what repeats', sub: 'What you kept each month,<br>and every rent, EMI and bill.', left: ['repeat', 'indigo'], right: ['bars', 'light'] },
  { file: '05-transactions.png', a: 'Every payment,', b: 'searchable', sub: 'Search, filter, fix a category,<br>and export to CSV.', left: ['search', 'indigo'], right: ['csv', 'amber'] },
  { file: '06-dark.png', a: 'Private', b: 'by design', sub: 'Read on your phone, encrypted when<br>saved. Dark theme too.', left: ['lock', 'indigo'], right: ['moon', 'dark'] },
];

const statusIcons = `<span class="icons"><svg viewBox="0 0 22 20" width="22"><rect x="0" y="14" width="4" height="6" rx="1" fill="currentColor"/><rect x="6" y="10" width="4" height="10" rx="1" fill="currentColor"/><rect x="12" y="5" width="4" height="15" rx="1" fill="currentColor"/><rect x="18" y="0" width="4" height="20" rx="1" fill="currentColor"/></svg><svg viewBox="0 0 26 20" width="26"><path d="M13 19l4.5-5a6.4 6.4 0 0 0-9 0z" fill="currentColor"/><path d="M3.5 9.5a13.5 13.5 0 0 1 19 0M7 12.6a8.5 8.5 0 0 1 12 0" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg><svg viewBox="0 0 36 20" width="36"><rect x="1" y="2" width="30" height="16" rx="4" fill="none" stroke="currentColor" stroke-width="2"/><rect x="4" y="5" width="20" height="10" rx="2" fill="currentColor"/><rect x="32.5" y="7" width="2.5" height="6" rx="1" fill="currentColor"/></svg></span>`;

const fontFaces = `@font-face{font-family:'Space Grotesk';font-weight:600;src:url(data:font/woff2;base64,${grotesk600}) format('woff2')}
@font-face{font-family:'Space Grotesk';font-weight:700;src:url(data:font/woff2;base64,${grotesk700}) format('woff2')}
@font-face{font-family:'Inter';font-weight:100 900;src:url(data:font/woff2;base64,${inter}) format('woff2')}`;

const tile = { indigo: 'linear-gradient(145deg,#4F46E5,#3730A3)', light: '#FFFFFF', amber: 'linear-gradient(145deg,#FFC070,#F08A24)', dark: 'linear-gradient(145deg,#273052,#111827)' };

const page = (s) => `<!doctype html><html><head><meta charset="utf-8"><style>
${fontFaces}
*{box-sizing:border-box;margin:0}
body{width:1080px;height:1920px;overflow:hidden;position:relative;font-family:Inter,sans-serif;
 background:radial-gradient(900px 600px at 0% 0%,#E4E2FF 0%,transparent 70%),radial-gradient(800px 700px at 100% 55%,#E9E6FF 0%,transparent 70%),linear-gradient(180deg,#F5F4FF,#ECEBFB)}
.blob{position:absolute;border-radius:50%;filter:blur(2px)}
.b1{width:520px;height:520px;left:-260px;top:-200px;background:#DCD8FF}
.b2{width:420px;height:420px;right:-190px;top:600px;background:#E2DEFF}
.b3{width:380px;height:380px;right:-140px;bottom:-120px;background:#DCD8FF}
h1{position:absolute;top:96px;left:0;right:0;text-align:center;font-family:'Space Grotesk';font-weight:700;font-size:104px;line-height:1.02;letter-spacing:-3px;color:#111827}
h1 span{display:block;background:linear-gradient(90deg,#4338CA,#7C3AED);-webkit-background-clip:text;background-clip:text;color:transparent;padding-bottom:6px}
.swoosh{position:absolute;top:322px;left:50%;transform:translateX(-50%);width:300px;height:22px}
p{position:absolute;top:372px;left:0;right:0;text-align:center;font-size:38px;line-height:1.35;font-weight:500;color:#4B5263}
.podium{position:absolute;left:150px;right:150px;bottom:70px;height:130px;border-radius:50%;background:linear-gradient(180deg,#E3E0FF,#CFCBF6);box-shadow:0 30px 60px -20px rgba(55,48,163,.35)}
.phone{position:absolute;left:50%;top:530px;transform:translateX(-50%);width:688px;padding:16px;border-radius:84px;
 background:linear-gradient(145deg,#2A2F45,#0B0F19);box-shadow:0 0 0 3px #4B4F66 inset,0 50px 90px -30px rgba(17,24,39,.55),0 20px 40px -20px rgba(55,48,163,.4)}
.screen{border-radius:68px;overflow:hidden;background:#F3F4F8;position:relative}
.status{height:46px;display:flex;align-items:center;justify-content:space-between;padding:0 44px;font-size:22px;font-weight:600;color:#111827;background:#F3F4F8}
.dark .status{background:#0B0F19;color:#E7EAF3}
.cam{position:absolute;top:12px;left:50%;transform:translateX(-50%);width:24px;height:24px;border-radius:50%;background:#0B0F19}
.icons{display:flex;gap:8px;align-items:center}
.icons svg{display:block;height:20px}
.screen img{display:block;width:656px;height:1166px}
.badge{position:absolute;width:190px;height:190px;border-radius:52px;display:flex;align-items:center;justify-content:center;box-shadow:0 30px 50px -20px rgba(55,48,163,.45),0 0 0 10px rgba(255,255,255,.45)}
.badge svg{width:120px;height:120px}
.left{left:28px;top:780px;transform:rotate(-8deg)}
.right{right:28px;top:1230px;transform:rotate(7deg)}
</style></head><body class="${s.file.includes('dark') ? 'dark' : ''}">
<div class="blob b1"></div><div class="blob b2"></div><div class="blob b3"></div>
<h1>${s.a}<span>${s.b}</span></h1>
<svg class="swoosh" viewBox="0 0 300 22"><path d="M8 16 Q150 0 292 12" fill="none" stroke="#6D5AE6" stroke-width="7" stroke-linecap="round"/></svg>
<p>${s.sub}</p>
<div class="podium"></div>
<div class="phone"><div class="screen">
 <div class="status"><span>9:41</span>${statusIcons}</div>
 <div class="cam"></div>
 <img src="data:image/png;base64,${b64(path.join(src, s.file))}">
</div></div>
<div class="badge left" style="background:${tile[s.left[1]]}">${badge[s.left[0]].replaceAll('#fff', s.left[1] === 'light' ? '#3730A3' : '#fff')}</div>
<div class="badge right" style="background:${tile[s.right[1]]}">${badge[s.right[0]].replaceAll('#fff', s.right[1] === 'light' ? '#3730A3' : '#fff')}</div>
</body></html>`;

// Feature graphic (1024 x 500): the promise on the left, the overview screen in a phone on the right.
// Play may crop the edges and lay its own play button over the middle, so the words keep clear of both.
const paint = (s, colour) => badge[s].replaceAll('#fff', colour);
const feature = `<!doctype html><html><head><meta charset="utf-8"><style>
${fontFaces}
*{box-sizing:border-box;margin:0}
body{width:1024px;height:500px;overflow:hidden;position:relative;font-family:Inter,sans-serif;
 background:radial-gradient(600px 420px at 0% 0%,#E4E2FF 0%,transparent 70%),radial-gradient(520px 460px at 100% 100%,#E2DEFF 0%,transparent 70%),linear-gradient(120deg,#F5F4FF,#ECEBFB)}
.blob{position:absolute;border-radius:50%}
.b1{width:340px;height:340px;left:-170px;bottom:-190px;background:#DCD8FF}
.b2{width:420px;height:420px;right:-60px;top:-150px;background:#E2DEFF}
.brand{position:absolute;left:64px;top:62px;display:flex;align-items:center;gap:12px;font-family:'Space Grotesk';font-weight:700;font-size:30px;color:#111827;letter-spacing:-.5px}
.brand img{width:48px;height:48px;border-radius:13px;box-shadow:0 8px 18px -8px rgba(55,48,163,.5)}
h1{position:absolute;left:64px;top:132px;font-family:'Space Grotesk';font-weight:700;font-size:66px;line-height:1.02;letter-spacing:-2px;color:#111827}
h1 span{display:block;background:linear-gradient(90deg,#4338CA,#7C3AED);-webkit-background-clip:text;background-clip:text;color:transparent;padding-bottom:4px}
.swoosh{position:absolute;left:70px;top:276px;width:230px;height:18px}
p{position:absolute;left:64px;top:312px;font-size:23px;line-height:1.4;font-weight:500;color:#4B5263}
.chips{position:absolute;left:64px;top:396px;display:flex;gap:10px}
.chips b{font-weight:600;font-size:17px;color:#3730A3;background:#fff;border-radius:999px;padding:8px 16px;box-shadow:0 6px 14px -8px rgba(55,48,163,.35)}
.phone{position:absolute;left:660px;top:44px;width:296px;padding:9px;border-radius:44px;transform:rotate(4deg);
 background:linear-gradient(145deg,#2A2F45,#0B0F19);box-shadow:0 0 0 2px #4B4F66 inset,0 40px 70px -25px rgba(17,24,39,.6),0 16px 30px -14px rgba(55,48,163,.45)}
.screen{border-radius:36px;overflow:hidden;background:#F3F4F8;position:relative;height:540px}
.status{height:26px;display:flex;align-items:center;justify-content:space-between;padding:0 24px;font-size:12px;font-weight:600;color:#111827}
.icons{display:flex;gap:5px;align-items:center}
.icons svg{display:block;height:11px;width:auto}
.cam{position:absolute;top:7px;left:50%;transform:translateX(-50%);width:13px;height:13px;border-radius:50%;background:#0B0F19}
.screen img{display:block;width:278px}
.badge{position:absolute;width:116px;height:116px;border-radius:32px;display:flex;align-items:center;justify-content:center;box-shadow:0 22px 36px -16px rgba(55,48,163,.5),0 0 0 7px rgba(255,255,255,.5)}
.badge svg{width:74px;height:74px}
.bl{left:572px;top:236px;transform:rotate(-9deg);background:${tile.indigo}}
.br{left:872px;top:334px;transform:rotate(8deg);background:${tile.light}}
</style></head><body>
<div class="blob b1"></div><div class="blob b2"></div>
<div class="brand"><img src="data:image/png;base64,${b64(path.join(root, 'apps/mobile/assets/icon.png'))}">ClearStatement</div>
<h1>See where your<span>money went</span></h1>
<svg class="swoosh" viewBox="0 0 230 18"><path d="M6 13 Q115 0 224 10" fill="none" stroke="#6D5AE6" stroke-width="6" stroke-linecap="round"/></svg>
<p>Read your bank statement on your phone.<br>Nothing is uploaded.</p>
<div class="chips"><b>PDF</b><b>CSV</b><b>Excel</b></div>
<div class="phone"><div class="screen">
 <div class="status"><span>9:41</span>${statusIcons}</div>
 <div class="cam"></div>
 <img src="data:image/png;base64,${b64(path.join(src, '02-overview.png'))}">
</div></div>
<div class="badge bl">${paint('pdf', '#fff')}</div>
<div class="badge br">${paint('bars', '#3730A3')}</div>
</body></html>`;

const browser = await chromium.launch();
const tab = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
for (const s of SCREENS) {
  await tab.setContent(page(s));
  await tab.evaluate(() => document.fonts.ready);
  await tab.screenshot({ path: path.join(out, s.file) });
}
const wide = await browser.newPage({ viewport: { width: 1024, height: 500 } });
await wide.setContent(feature);
await wide.evaluate(() => document.fonts.ready);
await wide.screenshot({ path: path.join(play, 'feature-graphic.png') });
// Foldable screenshots: the same treatment, at each raw image's own size so Play's aspect ratios still hold.
// Unfolded screens get a foldable frame with a faint hinge; the folded outer screen gets the phone frame.
const foldSrc = path.join(source, 'foldable');
const foldOut = path.join(play, 'foldable');
fs.mkdirSync(foldOut, { recursive: true });
const FOLDS = [
  { file: '01-unfolded-1x1-overview.png', a: 'Money in and out', b: 'at a glance', sub: 'Net, spend a month and balance, side by side.', left: ['rupee', 'amber'], right: ['bars', 'light'] },
  { file: '02-unfolded-4x3-where-it-went.png', a: 'Know where', b: 'it went', sub: 'Spending by category.<br>Tap one to see its payments.', left: ['donut', 'light'], right: ['rupee', 'indigo'] },
  { file: '03-folded-10x16-home.png', a: 'See where your', b: 'money went', sub: 'Pick a PDF, CSV or Excel statement.<br>Nothing is uploaded.', left: ['pdf', 'indigo'], right: ['lens', 'indigo'], folded: true },
  { file: '04-unfolded-3x4-month-by-month.png', a: 'Month by month,', b: 'what repeats', sub: 'What you kept each month,<br>and every rent, EMI and bill.', left: ['repeat', 'indigo'], right: ['bars', 'light'] },
  { file: '05-unfolded-1x1-home.png', a: 'Room to see', b: 'everything', sub: 'Your statement, read on the big screen. Nothing is uploaded.', left: ['pdf', 'indigo'], right: ['lock', 'indigo'] },
];
const pngSize = (file) => { const b = fs.readFileSync(file); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

const foldPage = (s) => {
  const img = path.join(s.dir || foldSrc, s.file);
  const [W, H] = s.size || pngSize(img);
  const side = W / H > 1.2; // landscape: words on the left, device on the right
  const big = s.tablet || s.laptop; // a 16:9 store image for a tablet or a Chromebook
  const f = side ? H * (big ? 0.074 : 0.085) : Math.min(W * 0.096, H * 0.072); // headline size; the rest follows it
  const subSize = f * 0.365;
  const subLines = (s.sub.match(/<br>/g) || []).length + 1;
  // Text block
  const tx = side ? W * 0.065 : 0;
  const tw = side ? W * (big ? 0.38 : 0.4) : W;
  const textH = 2.65 * f + subLines * subSize * 1.35;
  const ty = side ? (H - textH) / 2 : f * 0.92;
  // Device box
  const [sw, sh] = pngSize(img).map(Number);
  const box = side
    ? (s.laptop ? { x: W * 0.465, y: H * 0.1, w: W * 0.49, h: H * 0.8 } : s.tablet ? { x: W * 0.45, y: H * 0.08, w: W * 0.53, h: H * 0.84 } : { x: W * 0.47, y: H * 0.08, w: W * 0.5, h: H * 0.84 })
    : { x: W * (s.folded ? 0.18 : 0.1), y: ty + textH + f * 0.55, w: W * (s.folded ? 0.64 : 0.8), h: 0 };
  if (!side) box.h = H - box.y - H * 0.06;
  const padK = s.folded ? 16 / 656 : s.laptop ? 9 / 656 : 12 / 656;
  // Screen width, so that frame + status bar + screenshot fit the box.
  let dw = box.w / (1 + 2 * padK);
  const statusK = s.laptop ? 0 : s.tablet ? 1 / 1400 : 1 / 656; // a Chromebook window has no phone status bar // status bar size per px of screen width
  const baseK = s.laptop ? 0.045 : 0; // the laptop's base, below the screen
  const fitH = (w) => w * sh / sw + 2 * padK * w + 46 * w * statusK + baseK * w;
  // Unfolded, upright: the device is wide and runs off the bottom edge, like a tablet held up to the camera.
  const bleed = !side && !s.folded;
  if (bleed) dw = (W * 0.84) / (1 + 2 * padK);
  else if (fitH(dw) > box.h) dw = box.h / (sh / sw + 2 * padK + 46 * statusK + baseK);
  const pad = padK * dw, k = dw / 656, ks = dw * statusK, statusH = 46 * ks;
  const devW = dw + 2 * pad, devH = fitH(dw), baseH = baseK * dw;
  const devX = bleed ? (W - devW) / 2 : box.x + (box.w - devW) / 2, devY = side ? box.y + (box.h - devH) / 2 : box.y;
  const bs = 190 * f / 104; // badge size
  const align = side ? 'left' : 'center';
  return { W, H, html: `<!doctype html><html><head><meta charset="utf-8"><style>
${fontFaces}
*{box-sizing:border-box;margin:0}
body{width:${W}px;height:${H}px;overflow:hidden;position:relative;font-family:Inter,sans-serif;
 background:radial-gradient(${W * 0.8}px ${H * 0.4}px at 0% 0%,#E4E2FF 0%,transparent 70%),radial-gradient(${W * 0.75}px ${H * 0.45}px at 100% 60%,#E9E6FF 0%,transparent 70%),linear-gradient(180deg,#F5F4FF,#ECEBFB)}
.blob{position:absolute;border-radius:50%}
.b1{width:${W * 0.48}px;height:${W * 0.48}px;left:${-W * 0.24}px;top:${-W * 0.18}px;background:#DCD8FF}
.b2{width:${W * 0.36}px;height:${W * 0.36}px;right:${-W * 0.16}px;bottom:${-W * 0.1}px;background:#DCD8FF}
.text{position:absolute;left:${tx}px;top:${ty}px;width:${tw}px;text-align:${align}}
h1{font-family:'Space Grotesk';font-weight:700;font-size:${f}px;line-height:1.02;letter-spacing:${-f * 0.029}px;color:#111827}
h1 span{display:block;background:linear-gradient(90deg,#4338CA,#7C3AED);-webkit-background-clip:text;background-clip:text;color:transparent;padding-bottom:${f * 0.06}px}
.swoosh{display:block;width:${f * 2.9}px;height:${f * 0.21}px;margin:${f * 0.02}px ${side ? '0' : 'auto'} 0 ${side ? `${f * 0.05}px` : 'auto'}}
p{margin-top:${f * 0.26}px;font-size:${subSize}px;line-height:1.35;font-weight:500;color:#4B5263}
.podium{position:absolute;left:${devX + devW * 0.04}px;width:${devW * 0.92}px;top:${devY + devH - devW * 0.08}px;height:${devW * 0.19}px;border-radius:50%;background:linear-gradient(180deg,#E3E0FF,#CFCBF6);box-shadow:0 30px 60px -20px rgba(55,48,163,.35)}
.dev{position:absolute;left:${devX}px;top:${devY}px;width:${devW}px;padding:${pad}px;border-radius:${s.laptop ? `${20 * k}px ${20 * k}px ${4 * k}px ${4 * k}px` : `${(s.folded ? 84 : 44) * k}px`};
 background:linear-gradient(145deg,#2A2F45,#0B0F19);box-shadow:0 0 0 ${3 * k}px #4B4F66 inset,0 50px 90px -30px rgba(17,24,39,.55),0 20px 40px -20px rgba(55,48,163,.4)}
.screen{border-radius:${s.laptop ? `${8 * k}px ${8 * k}px 0 0` : `${(s.folded ? 68 : 32) * k}px`};overflow:hidden;background:${s.dark ? '#0B0F19' : '#F3F4F8'};position:relative}
.status{height:${statusH}px;display:flex;align-items:center;justify-content:space-between;padding:0 ${44 * ks}px;font-size:${22 * ks}px;font-weight:600;color:${s.dark ? '#E7EAF3' : '#111827'}}
.icons{display:flex;gap:${8 * ks}px;align-items:center}
.icons svg{display:block;height:${20 * ks}px;width:auto}
.cam{position:absolute;top:${12 * ks}px;${s.folded || s.tablet ? 'left:50%;transform:translateX(-50%)' : `right:${30 * k}px`};width:${24 * ks}px;height:${24 * ks}px;border-radius:50%;background:#0B0F19}
.screen img{display:block;width:${dw}px}
.lapcam{position:absolute;top:${pad / 2 - pad * 0.18}px;left:50%;transform:translateX(-50%);width:${pad * 0.36}px;height:${pad * 0.36}px;border-radius:50%;background:#3A3F55}
.base{position:absolute;left:${devX - devW * 0.06}px;width:${devW * 1.12}px;top:${devY + devH - baseH}px;height:${baseH}px;border-radius:${baseH * 0.12}px ${baseH * 0.12}px ${baseH}px ${baseH}px / ${baseH * 0.12}px ${baseH * 0.12}px ${baseH * 0.9}px ${baseH * 0.9}px;
 background:linear-gradient(180deg,#EEF0F5 0%,#D3D6E0 40%,#A3A8BA 100%);box-shadow:0 40px 70px -25px rgba(17,24,39,.5),0 16px 30px -14px rgba(55,48,163,.4)}
.notch{position:absolute;left:50%;top:0;transform:translateX(-50%);width:${devW * 0.14}px;height:${baseH * 0.32}px;border-radius:0 0 ${baseH * 0.3}px ${baseH * 0.3}px;background:#B3B8C8}
.hinge{position:absolute;top:0;bottom:0;left:50%;width:${28 * k}px;transform:translateX(-50%);background:linear-gradient(90deg,transparent,rgba(17,24,39,.07) 50%,transparent);pointer-events:none}
.badge{position:absolute;width:${bs}px;height:${bs}px;border-radius:${bs * 0.27}px;display:flex;align-items:center;justify-content:center;box-shadow:0 30px 50px -20px rgba(55,48,163,.45),0 0 0 ${bs * 0.053}px rgba(255,255,255,.45)}
.badge svg{width:${bs * 0.63}px;height:${bs * 0.63}px}
.left{left:${Math.max(W * 0.02, devX - bs * 0.62)}px;top:${side ? devY + devH - bs * 0.62 : devY + Math.min(devH, H - devY) * 0.16}px;transform:rotate(-8deg)}
.right{left:${Math.min(W - bs - W * 0.02, devX + devW - bs * 0.38)}px;top:${big ? devY + devH * 0.42 : side ? devY - bs * 0.3 : devY + Math.min(devH, H - devY) * 0.6}px;transform:rotate(7deg)}
</style></head><body>
<div class="blob b1"></div><div class="blob b2"></div>
<div class="text"><h1>${s.a}<span>${s.b}</span></h1>
<svg class="swoosh" viewBox="0 0 300 22"><path d="M8 16 Q150 0 292 12" fill="none" stroke="#6D5AE6" stroke-width="7" stroke-linecap="round"/></svg>
<p>${s.sub}</p></div>
${bleed ? '' : '<div class="podium"></div>'}
<div class="dev"${s.laptop ? ` style="height:${devH - baseH}px"` : ''}>${s.laptop ? '<div class="lapcam"></div>' : ''}<div class="screen">
 ${s.laptop ? '' : `<div class="status"><span>9:41</span>${statusIcons}</div>
 <div class="cam"></div>`}
 <img src="data:image/png;base64,${b64(img)}">
 ${s.folded || big ? '' : '<div class="hinge"></div>'}
</div></div>
${s.laptop ? '<div class="base"><div class="notch"></div></div>' : ''}
<div class="badge left" style="background:${tile[s.left[1]]}">${badge[s.left[0]].replaceAll('#fff', s.left[1] === 'light' ? '#3730A3' : '#fff')}</div>
<div class="badge right" style="background:${tile[s.right[1]]}">${badge[s.right[0]].replaceAll('#fff', s.right[1] === 'light' ? '#3730A3' : '#fff')}</div>
</body></html>` };
};
// Tablet screenshots: 2560 x 1440 (16:9), which suits both the 7-inch and the 10-inch tablet slots
// (each side 1080 to 7680 px). The screens are captured at 1280 x 800 and shown in a tablet frame.
const tabletOut = path.join(play, 'tablet');
fs.mkdirSync(tabletOut, { recursive: true });
const onDevice = (x) => (x.file.includes('dark') ? { ...x, sub: 'Read on your device, encrypted when<br>saved. Dark theme too.', dark: true } : x);
const TABLETS = SCREENS.map((x) => ({ ...onDevice(x), dir: path.join(source, 'tablet'), out: tabletOut, size: [2560, 1440], tablet: true }));
// Chromebook screenshots: 2560 x 1440 (16:9, each side 1080 to 7680 px), screens captured at 1280 x 720 in a laptop frame.
const bookOut = path.join(play, 'chromebook');
fs.mkdirSync(bookOut, { recursive: true });
const BOOKS = SCREENS.map((x) => ({ ...onDevice(x), dir: path.join(source, 'chromebook'), out: bookOut, size: [2560, 1440], laptop: true }));
for (const s of [...FOLDS, ...TABLETS, ...BOOKS]) {
  const { W, H, html } = foldPage(s);
  const t = await browser.newPage({ viewport: { width: W, height: H } });
  await t.setContent(html);
  await t.evaluate(() => document.fonts.ready);
  await t.screenshot({ path: path.join(s.out || foldOut, s.file) });
  await t.close();
}
await browser.close();
console.log(`${SCREENS.length} phone store images written to ${path.relative(root, out)}, and feature-graphic.png`);
console.log(`${FOLDS.length} foldable store images written to ${path.relative(root, foldOut)}`);
console.log(`${TABLETS.length} tablet store images written to ${path.relative(root, tabletOut)}`);
console.log(`${BOOKS.length} Chromebook store images written to ${path.relative(root, bookOut)}`);
