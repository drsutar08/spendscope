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

const headline = (page: Page) => page.locator('.hero h1');

test.beforeEach(async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'See where your money went.' })).toBeVisible();
});

test('page loads with the self-hosted font, icons and manifest', async ({ page }) => {
  const check = await watch(page);
  await page.reload();
  await expect(page).toHaveTitle(/ClearStatement/);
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
  expect((await download).suggestedFilename()).toMatch(/^clearstatement-summary.*\.xlsx$/);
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
  await expect(page).toHaveTitle('Privacy policy — ClearStatement');
  await expect(page.getByRole('heading', { name: 'Privacy policy', level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'What stays on your device' })).toBeVisible();
  expect(await page.evaluate(() => document.fonts.check('16px "Inter Variable"'))).toBe(true);
  await page.getByRole('link', { name: 'ClearStatement', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'See where your money went.' })).toBeVisible();
  await check();
});

/** Reads the vault's IndexedDB in the page: every stored value, and whether the key can be exported. */
const readVault = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<{ values: Record<string, string>; keyExtractable: boolean | null }>((resolve, reject) => {
        const r = indexedDB.open('spendscope');
        r.onerror = () => reject(r.error);
        r.onsuccess = () => {
          const store = r.result.transaction('kv').objectStore('kv');
          const values: Record<string, string> = {};
          let keyExtractable: boolean | null = null;
          const c = store.openCursor();
          c.onsuccess = () => {
            const cur = c.result;
            if (!cur) return resolve({ values, keyExtractable });
            if (cur.value instanceof CryptoKey) keyExtractable = cur.value.extractable;
            else values[String(cur.key)] = cur.value;
            cur.continue();
          };
        };
      }),
  );

test('saved data is encrypted at rest with a key that cannot be exported', async ({ page }) => {
  const check = await watch(page);
  await upload(page, 'hdfc_style_statement.csv');
  await expect(headline(page)).toContainText(FULL.in);
  await expect.poll(async () => Object.keys((await readVault(page)).values)).toContain('bsa:v1');

  const { values, keyExtractable } = await readVault(page);
  expect(keyExtractable).toBe(false);
  expect(values['bsa:v1'].startsWith('{"sealed":1,')).toBe(true);
  for (const secret of ['ACME TECHNOLOGIES', 'hdfc_style_statement', '85000']) expect(values['bsa:v1']).not.toContain(secret);
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => !['bsa:theme', 'bsa:hide'].includes(k)))).toEqual([]);
  await check();
});

test('plain data saved by an older version is moved into the encrypted store', async ({ browser }) => {
  // A fresh browser profile that only ever ran the old version: plain JSON in localStorage, no vault yet.
  const context = await browser.newContext();
  const page = await context.newPage();
  const check = await watch(page);
  const txn = (id: string, type: 'credit' | 'debit', amount: number, description: string) => ({
    id, date: '2024-04-0' + id, description, merchant: description, amount, type, category: type === 'credit' ? 'Salary' : 'Shopping', mode: 'UPI', source: 'old.csv',
  });
  const legacy = { statements: [{ name: 'old.csv', transactions: [txn('1', 'credit', 1000, 'LEGACY EMPLOYER'), txn('2', 'debit', 400, 'LEGACY SHOP')] }], overrides: { byId: {}, byMerchant: {} } };
  await page.addInitScript((v) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('bsa:v1', JSON.stringify(v));
    localStorage.setItem('bsa:goal', '5000');
  }, legacy);

  await page.goto('./');
  await expect(headline(page)).toContainText('₹1,000');
  await expect(headline(page)).toContainText('₹400');
  expect(await page.evaluate(() => [localStorage.getItem('bsa:v1'), localStorage.getItem('bsa:goal')])).toEqual([null, null]);
  const { values } = await readVault(page);
  expect(values['bsa:v1'].startsWith('{"sealed":1,')).toBe(true);
  expect(values['bsa:v1']).not.toContain('LEGACY');
  expect(values['bsa:goal'].startsWith('{"sealed":1,')).toBe(true);

  await page.reload(); // and it opens again from the encrypted copy alone
  await expect(headline(page)).toContainText('₹1,000');
  await check();
  await context.close();
});

test('terms of service: linked from the footer and from the privacy policy, loads under the CSP', async ({ page }) => {
  const check = await watch(page);
  await page.getByRole('link', { name: 'Terms', exact: true }).click();
  await expect(page).toHaveURL(/\/spendscope\/terms\.html$/);
  await expect(page).toHaveTitle('Terms of service — ClearStatement');
  await expect(page.getByRole('heading', { name: 'No warranty' })).toBeVisible();
  await page.goto('./privacy.html');
  await page.getByRole('link', { name: 'terms of service' }).click();
  await expect(page).toHaveURL(/\/spendscope\/terms\.html$/);
  await check();
});
