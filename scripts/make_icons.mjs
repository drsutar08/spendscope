// Generates every app icon (web + mobile) from one SVG definition, so they always match.
//
//   npm run icons
//
// The mark is a lens (the "scope") over three bars (where the money went), on the app's ink-to-indigo gradient (the Clarity palette).
// Rendering uses resvg, a standalone SVG renderer, so no browser is needed.
//
// Outputs:
//   apps/mobile/assets/  icon.png, adaptive-icon.png, adaptive-background.png, adaptive-monochrome.png, splash-icon.png, favicon.png
//   apps/web/public/     favicon.svg, favicon.ico, apple-touch-icon.png, icon-192.png, icon-512.png, maskable-512.png
//   apps/mobile/store/play/  icon-512.png (Play listing icon), feature-graphic.png (1024 x 500)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const mobile = path.join(root, 'apps/mobile/assets');
const web = path.join(root, 'apps/web/public');
const play = path.join(root, 'apps/mobile/store/play');
fs.mkdirSync(play, { recursive: true });
fs.mkdirSync(mobile, { recursive: true });
fs.mkdirSync(web, { recursive: true });

// ---- palette (same as the apps) ----
const NAVY = '#111827';
const BLUE = '#3730A3';
const PAPER = '#F3F4F8';
const IN = '#5EE0B5'; // hero "money in" green
const MID = '#A5B4FC'; // light accent blue
const OUT = '#FFB07A'; // hero "money out" orange

/**
 * The lens mark, drawn in a 1024 space centred on (0,0); it spans about 660 x 660.
 * `mini` thickens the ring and bars so it still reads at 16px.
 * `mono` draws everything in one colour for Android's themed (monochrome) icon.
 */
function lens({ mini = false, shadow = true, mono = false } = {}) {
  const cx = -42, cy = -42; // lens centre, nudged up-left so lens + handle sit centred
  const r = mini ? 236 : 244; // ring centre-line radius
  const ring = mini ? 84 : 64;
  const ink = (c) => (mono ? '#fff' : c);

  // Handle: from the ring's lower-right edge outwards at 45 degrees.
  const d = Math.SQRT1_2;
  const h0 = r + ring / 2 - 10, h1 = r + (mini ? 210 : 200);
  const handle = `<line x1="${cx + h0 * d}" y1="${cy + h0 * d}" x2="${cx + h1 * d}" y2="${cy + h1 * d}" stroke="${ink(PAPER)}" stroke-width="${mini ? 112 : 96}" stroke-linecap="round"/>`;

  // Three rising bars inside the lens, bottom-aligned.
  const bw = mini ? 84 : 70, gap = mini ? 24 : 26, base = cy + 120;
  const heights = mini ? [120, 200, 280] : [130, 210, 290];
  const colours = [IN, MID, OUT];
  const x0 = cx - (3 * bw + 2 * gap) / 2;
  const bars = heights
    .map((h, i) => `<rect x="${x0 + i * (bw + gap)}" y="${base - h}" width="${bw}" height="${h}" rx="${bw / 2.6}" fill="${ink(colours[i])}"/>`)
    .join('');

  const glass = mono ? '' : `<circle cx="${cx}" cy="${cy}" r="${r - ring / 2}" fill="#FFFFFF" fill-opacity="0.10"/>`;
  const ringSvg = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${ink(PAPER)}" stroke-width="${ring}"/>`;

  const filter = shadow && !mono
    ? '<defs><filter id="sh" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="22" stdDeviation="22" flood-color="#0A1020" flood-opacity="0.45"/></filter></defs>'
    : '';
  return `${filter}<g ${filter ? 'filter="url(#sh)"' : ''}>${glass}${handle}${ringSvg}</g>${bars}`;
}

const gradient = (id = 'bg') =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${NAVY}"/><stop offset="1" stop-color="${BLUE}"/></linearGradient>
   <radialGradient id="${id}g" cx="0.22" cy="0.12" r="0.7"><stop offset="0" stop-color="#A5B4FC" stop-opacity="0.35"/><stop offset="1" stop-color="#A5B4FC" stop-opacity="0"/></radialGradient>`;

const svgDoc = (inner, bg = true) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
    <defs>${gradient()}</defs>
    ${bg ? '<rect width="1024" height="1024" fill="url(#bg)"/><rect width="1024" height="1024" fill="url(#bgg)"/>' : ''}
    <g transform="translate(512 512)">${inner}</g>
  </svg>`;

/** A scaled mark centred in the canvas. */
const scaled = (s, opts) => `<g transform="scale(${s})">${lens(opts)}</g>`;

// ---- what to render ----
const png = {
  // Mobile
  [`${mobile}/icon.png`]: { size: 1024, svg: svgDoc(scaled(0.92)) },
  [`${mobile}/adaptive-icon.png`]: { size: 1024, svg: svgDoc(scaled(0.66), false) }, // inside Android's circular safe zone
  [`${mobile}/adaptive-background.png`]: { size: 1024, svg: svgDoc('') },
  [`${mobile}/adaptive-monochrome.png`]: { size: 1024, svg: svgDoc(scaled(0.66, { mono: true }), false) },
  [`${mobile}/splash-icon.png`]: { size: 1024, svg: svgDoc(scaled(0.6), false) },
  [`${mobile}/favicon.png`]: { size: 48, svg: svgDoc(scaled(1.0, { mini: true, shadow: false })) },
  // Web
  [`${web}/apple-touch-icon.png`]: { size: 180, svg: svgDoc(scaled(0.92)) },
  [`${web}/icon-192.png`]: { size: 192, svg: svgDoc(scaled(0.92)) },
  [`${web}/icon-512.png`]: { size: 512, svg: svgDoc(scaled(0.92)) },
  [`${web}/maskable-512.png`]: { size: 512, svg: svgDoc(scaled(0.72)) }, // keep inside the 80% safe area
  [`${web}/favicon-48.png`]: { size: 48, svg: svgDoc(scaled(1.0, { mini: true, shadow: false })) },
  // Google Play listing icon: full square, Play rounds the corners itself
  [`${play}/icon-512.png`]: { size: 512, svg: svgDoc(scaled(0.92)) },
};

// favicon.svg: a rounded-square version that scales to any size (also the website's header logo)
const rounded = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <defs>${gradient()}<clipPath id="r"><rect width="1024" height="1024" rx="230"/></clipPath></defs>
  <g clip-path="url(#r)"><rect width="1024" height="1024" fill="url(#bg)"/><rect width="1024" height="1024" fill="url(#bgg)"/>
  <g transform="translate(512 512) scale(1.0)">${lens({ mini: true, shadow: false })}</g></g></svg>`;
fs.writeFileSync(`${web}/favicon.svg`, rounded);

// ---- render ----
for (const [file, { size, svg }] of Object.entries(png)) {
  const out = new Resvg(svg, { fitTo: { mode: 'width', value: size }, background: 'rgba(0,0,0,0)' }).render().asPng();
  fs.writeFileSync(file, out);
}

// favicon.ico: a PNG wrapped in the ICO container (all current browsers accept it)
const p48 = fs.readFileSync(`${web}/favicon-48.png`);
const head = Buffer.alloc(22);
head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(1, 4);
head.writeUInt8(48, 6); head.writeUInt8(48, 7); head.writeUInt8(0, 8); head.writeUInt8(0, 9);
head.writeUInt16LE(1, 10); head.writeUInt16LE(32, 12); head.writeUInt32LE(p48.length, 14); head.writeUInt32LE(22, 18);
fs.writeFileSync(`${web}/favicon.ico`, Buffer.concat([head, p48]));
fs.unlinkSync(`${web}/favicon-48.png`);

// Google Play feature graphic (1024 x 500): the mark, the name and the promise, in Space Grotesk.
const fontDir = path.join(root, 'node_modules/@expo-google-fonts/space-grotesk');
const feature = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="500" viewBox="0 0 1024 500">
  <defs>${gradient()}</defs>
  <rect width="1024" height="500" fill="url(#bg)"/><rect width="1024" height="500" fill="url(#bgg)"/>
  <g transform="translate(230 250) scale(0.5)">${lens()}</g>
  <text x="430" y="218" font-family="Space Grotesk" font-weight="700" font-size="76" fill="#FFFFFF" letter-spacing="-1.5">Spendscope</text>
  <text x="432" y="282" font-family="Space Grotesk" font-weight="500" font-size="34" fill="#E0E3FF">See where your money went.</text>
  <text x="432" y="330" font-family="Space Grotesk" font-weight="500" font-size="22" fill="${IN}">Read on your phone · nothing uploaded</text>
</svg>`;
const featurePng = new Resvg(feature, {
  fitTo: { mode: 'width', value: 1024 },
  font: {
    loadSystemFonts: false,
    defaultFontFamily: 'Space Grotesk',
    fontFiles: ['500Medium/SpaceGrotesk_500Medium.ttf', '700Bold/SpaceGrotesk_700Bold.ttf'].map((f) => path.join(fontDir, f)),
  },
}).render().asPng();
fs.writeFileSync(`${play}/feature-graphic.png`, featurePng);

console.log('icons written');
