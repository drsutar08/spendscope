// Captures the plain app screens that scripts/make_store_screens.mjs frames into store images.
// It drives the mobile app's web build with the bundled HDFC sample statement, so every figure is real app output.
//
//   cd apps/mobile && npx expo export --platform web --output-dir <dir>
//   npx serve -s <dir> -l 4180
//   npm run store-sources                 # then: npm run store-screens
//
// Optional: STORE_URL (default http://localhost:4180/).
// Output: apps/mobile/store/play/source/{phone,foldable,tablet,chromebook}/*.png
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = path.join(root, 'apps/mobile/store/play/source');
const sample = path.join(root, 'samples/hdfc_style_statement.csv');
const URL = process.env.STORE_URL || 'http://localhost:4180/';

const browser = await chromium.launch();
async function open(w, h, scale, theme = 'light') {
  const page = await (await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: scale })).newPage();
  if (theme === 'dark') await page.addInitScript(() => localStorage.setItem('bsa:theme', JSON.stringify('dark')));
  await page.goto(URL);
  await page.getByText('Choose statement', { exact: true }).waitFor({ timeout: 60000 });
  await page.waitForTimeout(1200);
  return page;
}
async function load(page) {
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByText('Choose statement', { exact: true }).click()]);
  await chooser.setFiles(sample);
  await page.getByText('Worth knowing').waitFor();
  await page.waitForTimeout(1200);
}
// Scroll so a card's heading sits just below the top bar.
async function at(page, text) {
  const { width, height } = page.viewportSize();
  await page.getByText(text, { exact: true }).first().evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await page.mouse.move(width / 2, height / 2);
  await page.mouse.wheel(0, -62);
  await page.waitForTimeout(700);
}
const shot = (page, dir, name) => {
  fs.mkdirSync(path.join(source, dir), { recursive: true });
  return page.screenshot({ path: path.join(source, dir, `${name}.png`) });
};

// The six screens for phone (1080 x 1920), tablet (2560 x 1600) and Chromebook (2560 x 1440).
async function six(dir, w, h, scale) {
  let page = await open(w, h, scale);
  await shot(page, dir, '01-home');
  await load(page);
  await shot(page, dir, '02-overview');
  await at(page, 'Where it went'); await shot(page, dir, '03-where-it-went');
  await at(page, 'Month by month'); await shot(page, dir, '04-month-by-month');
  await page.getByText('Transactions', { exact: true }).last().click();
  await page.waitForTimeout(1200);
  await shot(page, dir, '05-transactions');
  page = await open(w, h, scale, 'dark');
  await load(page);
  await shot(page, dir, '06-dark');
}
await six('phone', 360, 640, 3);
await six('tablet', 1280, 800, 2);
await six('chromebook', 1280, 720, 2);

// Foldables, at Play's foldable shapes: unfolded 1:1, 4:3 and 3:4, and the folded outer screen at 10:16.
let page = await open(720, 720, 2); await load(page); await shot(page, 'foldable', '01-unfolded-1x1-overview');
page = await open(840, 630, 2); await load(page); await at(page, 'Where it went'); await shot(page, 'foldable', '02-unfolded-4x3-where-it-went');
page = await open(360, 576, 3); await shot(page, 'foldable', '03-folded-10x16-home');
page = await open(720, 960, 2); await load(page); await at(page, 'Month by month'); await shot(page, 'foldable', '04-unfolded-3x4-month-by-month');
page = await open(720, 720, 2); await shot(page, 'foldable', '05-unfolded-1x1-home');

await browser.close();
console.log(`Store source screens written to ${path.relative(root, source)}`);
