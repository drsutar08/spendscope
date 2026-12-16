import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const SAMPLES = join(__dirname, '..', 'samples');
// The same synthetic statements and totals as packages/core/test/core.test.ts, as the headline shows them.
const FULL = { in: '₹2,61,687', out: '₹2,98,342' };
const LOCKED = { in: '₹86,864', out: '₹1,13,224' };

/** Collects CSP violations, uncaught errors and console errors for the whole test. */
async function watch(page: Page) {
  const problems: string[] = [];
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (e) => {
      (window as any).__csp = [...((window as any).__csp ?? []), `${e.violatedDirective} blocked ${e.blockedURI}`];
    });
  });
  page.on('pageerror', (e) => problems.push(`page error: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') problems.push(`console error: ${m.text()}`);
  });
  page.on('requestfailed', (r) => problems.push(`request failed: ${r.url()}`));
  page.on('request', (r) => {
    if (!r.url().startsWith('http://localhost:4173/') && !r.url().startsWith('blob:') && !r.url().startsWith('data:'))
      problems.push(`third-party request: ${r.url()}`);
  });
  return async () => {
    const csp: string[] = await page.evaluate(() => (window as any).__csp ?? []);
    expect([...problems, ...csp.map((c) => `CSP: ${c}`)], 'no errors, CSP violations or third-party requests').toEqual([]);
  };
}

async function upload(page: Page, file: string) {
  await page.locator('input[type=file]').setInputFiles(join(SAMPLES, file));
}

const headline = (page: Page) => page.locator('h1', { hasText: 'came in' });

test.beforeEach(async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'See where your money went.' })).toBeVisible();
});

test('page loads with the self-hosted font, icons and manifest', async ({ page }) => {
  const check = await watch(page);
  await page.reload();
  await expect(page).toHaveTitle(/Spendscope/);
  await expect(page.locator('.brand-logo')).toHaveJSProperty('complete', true);
  expect(await page.locator('.brand-logo').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  expect(await page.evaluate(() => document.fonts.check('16px "Inter Variable"'))).toBe(true);
  const manifest = await page.request.get('manifest.webmanifest');
  expect(manifest.ok()).toBe(true);
  for (const icon of (await manifest.json()).icons) expect((await page.request.get(icon.src)).ok(), icon.src).toBe(true);
  await check();
});

test('CSV statement: totals, then the CSV export', async ({ page }) => {
  const check = await watch(page);
  await upload(page, 'hdfc_style_statement.csv');
  await expect(headline(page)).toContainText(FULL.in);
  await expect(headline(page)).toContainText(FULL.out);

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download CSV' }).click();
  const csv = readFileSync(await (await download).path(), 'utf8');
  expect(csv.split('\n')[0]).toBe('Date,Description,Merchant,Category,Mode,Debit,Credit,Balance');
  expect(csv.split('\n').length).toBeGreaterThan(100);
  await check();
});

test('Excel statement: SheetJS loads on demand and the Excel report downloads', async ({ page }) => {
  const check = await watch(page);
  await upload(page, 'icici_style_statement.xlsx');
  await expect(headline(page)).toContainText(FULL.in);
  await expect(headline(page)).toContainText(FULL.out);

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Excel report' }).click();
  expect((await download).suggestedFilename()).toMatch(/^spendscope-summary.*\.xlsx$/);
  await check();
});

test('PDF statement: pdf.js and its worker run under the CSP', async ({ page }) => {
  const check = await watch(page);
  await upload(page, 'sbi_style_statement.pdf');
  await expect(headline(page)).toContainText(FULL.in, { timeout: 30_000 });
  await expect(headline(page)).toContainText(FULL.out);
  await check();
});

test('locked PDF: wrong password is rejected, the right one opens it', async ({ page }) => {
  const check = await watch(page);
  await upload(page, 'axis_style_locked_statement.pdf');
  const pass = page.locator('#pdf-pass');
  await expect(pass).toBeVisible();

  await pass.fill('wrong');
  await page.getByRole('button', { name: 'Open file' }).click();
  await expect(page.locator('label[for=pdf-pass]')).toContainText('did not open');

  await pass.fill('test1234');
  await page.getByRole('button', { name: 'Open file' }).click();
  await expect(headline(page)).toContainText(LOCKED.in, { timeout: 30_000 });
  await expect(headline(page)).toContainText(LOCKED.out);
  await check();
});

test('pdf.js character maps and standard fonts are served', async ({ page }) => {
  for (const path of ['pdfjs/cmaps/UniJIS-UCS2-H.bcmap', 'pdfjs/standard_fonts/LiberationSans-Regular.ttf']) {
    const res = await page.request.get(path);
    expect(res.ok(), path).toBe(true);
    expect((await res.body()).length, path).toBeGreaterThan(100);
  }
});

test('saved data survives a reload', async ({ page }) => {
  await upload(page, 'hdfc_style_statement.csv');
  await expect(headline(page)).toContainText(FULL.in);
  await page.reload();
  await expect(headline(page)).toContainText(FULL.in);
});

test('privacy policy: linked from the footer, loads under the CSP, links back to the app', async ({ page }) => {
  const check = await watch(page);
  await page.getByRole('link', { name: 'Privacy policy' }).click();
  await expect(page).toHaveURL(/\/spendscope\/privacy\.html$/);
  await expect(page).toHaveTitle('Privacy policy — Spendscope');
  await expect(page.getByRole('heading', { name: 'Privacy policy', level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'What stays on your device' })).toBeVisible();
  expect(await page.evaluate(() => document.fonts.check('16px "Inter Variable"'))).toBe(true);
  await page.getByRole('link', { name: 'Spendscope', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'See where your money went.' })).toBeVisible();
  await check();
});
