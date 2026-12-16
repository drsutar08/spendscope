import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  analyze,
  categorize,
  extractMerchant,
  formatINR,
  mergeTransactions,
  parseAmount,
  parseCSV,
  parseCsvText,
  parseDate,
  parsePdfItems,
  parseSheets,
  parseTable,
  toCSV,
} from '../src/index';
import { pdfItemsFromFile } from './pdfItems';

const SAMPLES = join(__dirname, '..', '..', '..', 'samples');
// Expected totals printed by scripts/make_samples.py
const FULL = { rows: 160, debit: 298341.7, credit: 261687, closing: 11596.05, opening: 48250.75 };
const LOCKED = { rows: 60, debit: 113224, credit: 86864 };

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.01, `${a} != ${b}`);

test('parseDate handles Indian formats', () => {
  assert.equal(parseDate('05/04/2024'), '2024-04-05');
  assert.equal(parseDate('05-04-24'), '2024-04-05');
  assert.equal(parseDate('5.4.2024'), '2024-04-05');
  assert.equal(parseDate('05 Apr 2024'), '2024-04-05');
  assert.equal(parseDate('5-APR-24'), '2024-04-05');
  assert.equal(parseDate('05Apr2024'), '2024-04-05');
  assert.equal(parseDate('2024-04-05 10:22:01'), '2024-04-05');
  assert.equal(parseDate('Apr 5, 2024'), '2024-04-05');
  assert.equal(parseDate(45387), '2024-04-05'); // Excel serial
  assert.equal(parseDate('31/02/2024'), null);
  assert.equal(parseDate('Opening balance'), null);
});

test('parseAmount handles grouping, signs and Cr/Dr', () => {
  assert.deepEqual(parseAmount('1,23,456.78'), { value: 123456.78, hint: undefined });
  assert.deepEqual(parseAmount('(500.00)'), { value: -500, hint: undefined });
  assert.deepEqual(parseAmount('250.00 Cr'), { value: 250, hint: 'cr' });
  assert.deepEqual(parseAmount('250.00Dr'), { value: 250, hint: 'dr' });
  assert.deepEqual(parseAmount('₹ 99'), { value: 99, hint: undefined });
  assert.deepEqual(parseAmount('-12.5'), { value: -12.5, hint: undefined });
  assert.equal(parseAmount('-'), null);
  assert.equal(parseAmount('UPI/123'), null);
});

test('CSV parser handles quotes and delimiters', () => {
  assert.deepEqual(parseCSV('a,"b,c","d ""q"""\r\n1,2,3\n'), [['a', 'b,c', 'd "q"'], ['1', '2', '3']]);
  assert.deepEqual(parseCSV('a;b;c\n1;2;3'), [['a', 'b', 'c'], ['1', '2', '3']]);
});

test('categorize and merchant extraction', () => {
  assert.equal(categorize('UPI/DR/1234/SWIGGY/YESB/swiggy@ybl/Food', 'debit'), 'Food & Dining');
  assert.equal(categorize('NEFT CR-ACME PVT LTD-SALARY APR', 'credit'), 'Salary');
  assert.equal(categorize('ATM WDL ATM CASH 1234 BBSR', 'debit'), 'Cash Withdrawal');
  assert.equal(categorize('BBPS/CESU ELECTRICITY BILL/123', 'debit'), 'Bills & Utilities');
  assert.equal(categorize('NACH-DR-ZERODHA BROKING SIP', 'debit'), 'Investments');
  assert.equal(categorize('SCHOOL FEES PAYMENT', 'debit'), 'Education');
  assert.equal(extractMerchant('UPI/DR/412345678901/SWIGGY/YESB/swiggy@ybl/Payment'), 'Swiggy');
  assert.equal(extractMerchant('UPI/DR/1234/RAMESH SHARMA/SBIN/ramesh@oksbi/Rent'), 'Ramesh Sharma');
  assert.equal(extractMerchant('POS 4598XXXXXXXX1234 AMAZON PAY INDIA PVT'), 'Amazon');
});

test('formatINR uses Indian grouping', () => {
  assert.equal(formatINR(1234567.5), '₹12,34,567.50');
  assert.equal(formatINR(-999), '-₹999.00');
});

test('HDFC-style CSV: withdrawal/deposit columns', () => {
  const r = parseCsvText(readFileSync(join(SAMPLES, 'hdfc_style_statement.csv'), 'utf8'), 'hdfc.csv');
  assert.equal(r.transactions.length, FULL.rows);
  const a = analyze(r.transactions);
  near(a.summary.totalDebit, FULL.debit);
  near(a.summary.totalCredit, FULL.credit);
  near(a.summary.closingBalance!, FULL.closing);
  near(a.summary.openingBalance!, FULL.opening);
  assert.equal(a.monthly.length, 3);
  assert.ok(a.spendingByCategory.find((c) => c.category === 'Rent'));
  assert.ok(a.recurring.some((x) => x.merchant === 'Netflix'), 'netflix recurring');
  assert.ok(a.insights.length >= 4);
});

test('ICICI-style Excel: Excel serial dates, zero-filled columns', () => {
  const sheets = JSON.parse(readFileSync(join(__dirname, 'fixtures', 'icici_sheets.json'), 'utf8'));
  const r = parseSheets(sheets, 'icici.xlsx');
  assert.equal(r.transactions.length, FULL.rows);
  const a = analyze(r.transactions);
  near(a.summary.totalDebit, FULL.debit);
  near(a.summary.totalCredit, FULL.credit);
  assert.equal(a.summary.startDate, '2024-04-01');
  assert.equal(a.summary.endDate, '2024-06-30');
});

test('signed single Amount column, no balance', () => {
  const r = parseTable([
    ['Date', 'Description', 'Amount'],
    ['01/05/2024', 'Salary credit', '50000'],
    ['02/05/2024', 'Swiggy', '-450.50'],
    ['03/05/2024', 'Uber', '-210'],
  ]);
  assert.deepEqual(r.transactions.map((t) => t.type), ['credit', 'debit', 'debit']);
});

test('Amount + Dr/Cr type column', () => {
  const r = parseTable([
    ['Txn Date', 'Particulars', 'Amount', 'Dr/Cr', 'Balance'],
    ['01-05-2024', 'Salary', '50,000.00', 'CR', '60,000.00'],
    ['02-05-2024', 'Zomato', '500.00', 'DR', '59,500.00'],
  ]);
  assert.deepEqual(r.transactions.map((t) => t.type), ['credit', 'debit']);
});

test('SBI-style PDF: wrapped narration, value date, multi-page', async () => {
  const items = await pdfItemsFromFile(join(SAMPLES, 'sbi_style_statement.pdf'));
  const r = parsePdfItems(items, 'sbi.pdf');
  assert.equal(r.bank, 'State Bank of India');
  assert.equal(r.transactions.length, FULL.rows);
  near(r.openingBalance!, FULL.opening);
  const a = analyze(r.transactions, { openingBalance: r.openingBalance });
  near(a.summary.totalDebit, FULL.debit);
  near(a.summary.totalCredit, FULL.credit);
  near(a.summary.closingBalance!, FULL.closing);
  const rent = r.transactions.find((t) => /House Rent/i.test(t.description));
  assert.ok(rent, 'wrapped description joined');
  assert.equal(rent!.merchant, 'Ramesh Sharma');
  assert.ok(!r.transactions.some((t) => /Opening|Closing/i.test(t.description)));
});

test('Password-protected PDF, Amount + Dr/Cr, newest-first', async () => {
  await assert.rejects(pdfItemsFromFile(join(SAMPLES, 'axis_style_locked_statement.pdf')));
  const items = await pdfItemsFromFile(join(SAMPLES, 'axis_style_locked_statement.pdf'), 'test1234');
  const r = parsePdfItems(items, 'axis.pdf');
  assert.equal(r.transactions.length, LOCKED.rows);
  const a = analyze(r.transactions);
  near(a.summary.totalDebit, LOCKED.debit);
  near(a.summary.totalCredit, LOCKED.credit);
  near(a.summary.closingBalance!, FULL.closing);
});

test('merge drops overlapping duplicates; CSV export round-trips', () => {
  const csv = readFileSync(join(SAMPLES, 'hdfc_style_statement.csv'), 'utf8');
  const a = parseCsvText(csv).transactions;
  const merged = mergeTransactions([a, a.slice(100)]);
  assert.equal(merged.length, a.length);
  const back = parseCsvText(toCSV(merged)).transactions;
  assert.equal(back.length, a.length);
  near(analyze(back).summary.totalDebit, FULL.debit);
});

test('CSV export neutralises spreadsheet formulas in text but keeps numbers, and re-imports cleanly', () => {
  const t = (id: string, description: string, amount: number, balance: number) =>
    ({ id, date: '2026-01-0' + id, description, merchant: description, amount, type: 'debit', category: 'Other', mode: 'UPI', balance }) as const;
  const csv = toCSV([t('1', '=HYPERLINK("http://x","pay")', 10, -500), t('2', '@SUM(A1)', 20, -520), t('3', 'UPI-ZOMATO', 30, -550)]);
  const lines = csv.split('\n');
  assert.ok(lines[1].startsWith(`2026-01-01,"'=HYPERLINK(""http://x"",""pay"")"`), lines[1]);
  assert.ok(lines[1].endsWith(',10,,-500'), 'numbers, including negative balances, are not prefixed');
  assert.ok(lines[2].startsWith("2026-01-02,'@SUM(A1),"));
  assert.ok(lines[3].startsWith('2026-01-03,UPI-ZOMATO,'));
  const back = parseCsvText(csv).transactions;
  assert.equal(back.length, 3);
  assert.ok(back.some((x) => x.description.startsWith('=HYPERLINK')), 'the guard apostrophe is dropped on re-import');
});

test('findUnusual flags duplicates, large one-offs and stays quiet on tiny data', async () => {
  const { findUnusual } = await import('../src/index');
  const mk = (id: string, date: string, merchant: string, amount: number) =>
    ({ id, date, description: merchant, merchant, amount, type: 'debit', category: 'Shopping', mode: 'UPI' }) as const;
  const base = Array.from({ length: 12 }, (_, i) => mk(`b${i}`, `2024-04-${String(i + 1).padStart(2, '0')}`, `Shop${i % 3}`, 500));
  assert.deepEqual(findUnusual(base.slice(0, 5) as never), []);
  const flags = findUnusual([
    ...base,
    mk('big', '2024-04-20', 'Jewellers', 80000),
    mk('d1', '2024-04-22', 'Cafe', 300),
    mk('d2', '2024-04-22', 'Cafe', 300),
  ] as never);
  assert.ok(flags.some((f) => f.txn.id === 'big' && f.kind === 'large'));
  assert.ok(flags.some((f) => f.txn.id === 'd2' && f.kind === 'duplicate'));
});

test('previousPeriod: month chips compare with the prior month, ranges with the prior same-length range', async () => {
  const { previousPeriod, monthPeriod, inPeriod, categoryDeltas } = await import('../src/index');
  assert.equal(previousPeriod({ from: '', to: '' }, '2024-04-01', '2024-06-30'), null);
  const may = previousPeriod(monthPeriod('2024-05'), '2024-04-01', '2024-06-30')!;
  assert.deepEqual(may.period, { from: '2024-04-01', to: '2024-04-30' });
  const jan = previousPeriod(monthPeriod('2024-01'), '2023-01-01', '2024-06-30')!;
  assert.deepEqual(jan.period, { from: '2023-12-01', to: '2023-12-31' });
  const range = previousPeriod({ from: '2024-05-11', to: '2024-05-20' }, '2024-04-01', '2024-06-30')!;
  assert.deepEqual(range.period, { from: '2024-05-01', to: '2024-05-10' });
  assert.ok(inPeriod('2024-05-20', { from: '2024-05-11', to: '2024-05-20' }) && !inPeriod('2024-05-21', { from: '', to: '2024-05-20' }));

  const t = (id: string, date: string, category: string, amount: number) => ({ id, date, description: '', merchant: category, amount, type: 'debit', category, mode: 'UPI' }) as never;
  const d = categoryDeltas([t('a', '2024-04-02', 'Food', 100), t('b', '2024-05-02', 'Food', 150)], [{ category: 'Food', total: 150, count: 1, share: 1 }, { category: 'Fuel', total: 50, count: 1, share: 0 }], monthPeriod('2024-04'))!;
  assert.equal(d.Food.pct, 50);
  assert.equal(d.Fuel.pct, null);
  assert.equal(categoryDeltas([], [], monthPeriod('2024-04')), undefined);
});

test('buildForecast projects next month from recurring items on the full sample', async () => {
  const { buildForecast, analyze, parseCsvText } = await import('../src/index');
  const { readFileSync } = await import('node:fs');
  const r = parseCsvText(readFileSync(join(SAMPLES, 'hdfc_style_statement.csv'), 'utf8'));
  const f = buildForecast(analyze(r.transactions))!;
  assert.equal(f.label, 'Jul 2024');
  assert.ok(f.income.length >= 1 && f.bills.length >= 1);
  assert.ok(Math.abs(f.end! - (f.start! + f.change)) < 0.01);
  assert.equal(buildForecast(analyze(r.transactions.filter((x) => x.date < '2024-05-01'))), null);
});

test('categorize handles loans, cheques, wallets, GST and card swipes, and still leaves unknowns as Other', () => {
  const cases: [string, 'debit' | 'credit', string][] = [
    ['ACH D- BAJAJ FINANCE LTD-123456', 'debit', 'EMI & Loans'],
    ['AUTO LOAN EMI 12 OF 36', 'debit', 'EMI & Loans'],
    ['CHQ PAID-000123-SOME PERSON', 'debit', 'Transfers'],
    ['NEFT DR-HDFC0001234-RAHUL KUMAR-TRANSFER', 'debit', 'Transfers'],
    ['PAYTM WALLET LOAD', 'debit', 'Transfers'],
    ['CGST @9% ON CHARGES', 'debit', 'Bank Charges'],
    ['CASH DEPOSIT CDM 0123', 'credit', 'Transfers'],
    ['DIVIDEND CR HDFC MF', 'credit', 'Investments'],
    ['POS 512345XXXXXX1234 SOME LOCAL SHOP', 'debit', 'Shopping'],
    ['XYZ ZQW 998877', 'debit', 'Other'],
  ];
  for (const [text, type, want] of cases) assert.equal(categorize(text, type), want, text);
});

test('groupUncategorised groups Other rows by merchant, biggest first', async () => {
  const { groupUncategorised, categorisedShare } = await import('../src/index');
  const t = (id: string, merchant: string, amount: number, category = 'Other') =>
    ({ id, date: '2024-04-01', description: `${merchant} narration`, merchant, amount, type: 'debit', category, mode: 'OTHER' }) as never;
  const rows = [t('a', 'Acme', 100), t('b', 'Acme', 50), t('c', 'Zed', 400), t('d', 'Known', 1000, 'Rent')];
  const g = groupUncategorised(rows);
  assert.deepEqual(g.map((x) => [x.merchant, x.count, x.total]), [['Zed', 1, 400], ['Acme', 2, 150]]);
  assert.equal(g[1].firstId, 'a');
  const s = categorisedShare(rows);
  assert.equal(s.otherCount, 3);
  assert.ok(Math.abs(s.byCount - 0.25) < 1e-9 && Math.abs(s.byAmount - 1000 / 1550) < 1e-9);
});

test('UCO Bank narrations: ATM cash, loan EMIs, govt pay, subsidy and tax refund get the right label', () => {
  const t = (desc: string, type: 'debit' | 'credit') => ({ merchant: extractMerchant(desc), category: categorize(desc, type) });
  assert.deepEqual(t('ACH/UCBA0000000001663623/HD FC BANK LIMITED', 'debit'), { merchant: 'HDFC Bank', category: 'EMI & Loans' });
  assert.deepEqual(t('CWDR/000517023782/05-01-2020 17:00:53/NPC', 'debit'), { merchant: 'ATM / Cash', category: 'Cash Withdrawal' });
  assert.deepEqual(t('TO CASH', 'debit'), { merchant: 'ATM / Cash', category: 'Cash Withdrawal' });
  assert.deepEqual(t('NEFT/ ODISHA STATE TREASURY WITHDRAWAL AC', 'credit'), { merchant: 'Odisha State Treasury', category: 'Salary' });
  assert.deepEqual(t('APBS: IOC Ref No3000045905', 'credit'), { merchant: 'Govt Subsidy (APBS)', category: 'Refunds & Cashback' });
  assert.deepEqual(t('NACH: CAWPS9850E-AY2019-20', 'credit'), { merchant: 'Income Tax Refund', category: 'Refunds & Cashback' });
  assert.equal(t('05990100005663:Int.Pd:01-10-2019 to 31-12-2019', 'credit').category, 'Interest');
  assert.equal(t('SMS CHARGES JAN19-JUN19', 'debit').category, 'Bank Charges');
});

test('A loan statement yields a Loans summary and no transactions, so EMIs are not counted twice', () => {
  const lines = [
    'Name: BIJAY KUMAR SUTAR',
    'Statement Period: 01/04/2019 to 31/03/2020 Loan Account No: 59354240',
    'Name of Financier: HDFC BANK LTD UCIC: 121505351',
    'Branch: BHADRAK Amount Financed: 406,261.00',
    'Product: AUTO LOAN Amount Disbursed: 376,291.00',
    'Model: NA EMI Amount(Rs.): 6,692.00',
    'Chassis No: MALA251ALJM622844 Total Tenure: 84',
    'Balance Prin O/s at start of Statement Period (Rs.): 381,935.89',
    'Principal paid during statement period (Rs.): 33,369.66',
    'Interest paid during statement period (Rs.): 26,858.34',
    'Bal Prin O/S at the end of statement period (Rs): 348,566.23',
    'Rate Of interest applied from APR-2019 To MAR-2020 : 9.75 %',
    'Installment End Date: 05/08/2025',
    'Total Payments Overdue (Rs): 6,692.00',
    'Date Particulars Value date Cheque S. No. Debit / Credit Balance',
    '05/04/2019 Due for Instalment Amount 8 6,692.00 DR 6,692.00 DR',
    '06/04/2019 Payment Received 05/04/2019 E59354240/1-8 6,692.00 CR 0.00 DR',
  ];
  const items = lines.map((str, i) => ({ str, x: 20, y: 800 - i * 14, w: str.length * 5, page: 1 }));
  const r = parsePdfItems(items, 'AutoLoan.pdf');
  assert.equal(r.transactions.length, 0);
  assert.equal(r.bank, 'HDFC Bank');
  assert.deepEqual(
    { ...r.loan, statementStart: undefined, statementEnd: undefined },
    {
      product: 'Auto Loan', lender: 'HDFC Bank', accountSuffix: '4240', emi: 6692, financed: 406261, tenureMonths: 84, rate: 9.75,
      endDate: '2025-08-05', statementStart: undefined, statementEnd: undefined, outstanding: 348566.23, principalPaid: 33369.66,
      interestPaid: 26858.34, overdue: 6692,
    },
  );
});

test('two standing amounts to one merchant are both found as recurring', () => {
  const mk = (i: number, amount: number, m: number) =>
    ({ id: `${amount}-${m}`, date: `2024-0${m}-0${i}`, description: 'ACH HDFC', merchant: 'HDFC Bank', amount, type: 'debit', category: 'EMI & Loans', mode: 'NACH' }) as never;
  const rows = [1, 2, 3, 4].flatMap((m) => [mk(7, 20650, m), mk(5, 6692, m)]);
  const found = analyze(rows).recurring.map((r) => r.averageAmount).sort((a, b) => a - b);
  assert.deepEqual(found, [6692, 20650]);
});
