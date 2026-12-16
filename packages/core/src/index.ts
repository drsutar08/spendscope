export * from './types';
export * from './utils';
export * from './vault';
export * from './csv';
export * from './categorize';
export * from './transaction';
export * from './tabular';
export * from './pdf';
export * from './analytics';
export * from './unusual';
export * from './period';
export * from './forecast';
export * from './report';
export * from './labels';
export * from './loan';
export * from './uncategorised';
export * from './palette';

import { parseCSV } from './csv';
import { parseTable } from './tabular';
import type { Cell, ParseResult, Transaction } from './types';

export type FileKind = 'pdf' | 'csv' | 'excel' | 'unknown';

export function detectFileKind(name: string, mime?: string): FileKind {
  const n = name.toLowerCase();
  if (n.endsWith('.pdf') || mime === 'application/pdf') return 'pdf';
  if (/\.(csv|txt|tsv)$/.test(n) || mime === 'text/csv') return 'csv';
  if (/\.(xlsx|xls|xlsm|ods)$/.test(n) || /spreadsheet|excel/.test(mime ?? '')) return 'excel';
  return 'unknown';
}

export function parseCsvText(text: string, source?: string): ParseResult {
  return parseTable(parseCSV(text), source);
}

/**
 * Parse every sheet of a workbook (as 2-D arrays, e.g. from SheetJS
 * `sheet_to_json(ws, { header: 1, raw: true })`) and keep the best one.
 */
export function parseSheets(sheets: Cell[][][], source?: string): ParseResult {
  let best: ParseResult = { transactions: [], warnings: ['No sheets found in this workbook.'] };
  for (const rows of sheets) {
    const r = parseTable(rows, source);
    if (r.transactions.length > best.transactions.length) best = r;
  }
  return best;
}

/** Merge transactions from several statements, dropping exact duplicates (overlapping periods). */
export function mergeTransactions(lists: Transaction[][]): Transaction[] {
  const seen = new Set<string>();
  const out: Transaction[] = [];
  for (const list of lists) {
    for (const t of list) {
      const key = `${t.date}|${t.amount}|${t.type}|${t.balance ?? ''}|${t.description.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(t);
    }
  }
  return out;
}

/** Apply the user's manual category choices: by transaction id first, then by merchant. */
export function applyCategoryOverrides(
  txns: Transaction[],
  overrides: { byId?: Record<string, string>; byMerchant?: Record<string, string> },
): Transaction[] {
  return txns.map((t) => {
    const c = overrides.byId?.[t.id] ?? overrides.byMerchant?.[t.merchant];
    return c && c !== t.category ? { ...t, category: c } : t;
  });
}

const FORMULA_START = /^[=+\-@\t\r]/;

/** Export transactions as CSV text (for download / share). */
export function toCSV(txns: Transaction[]): string {
  const esc = (v: unknown) => {
    let s = v == null ? '' : String(v);
    // Narrations are partly written by others (a UPI sender picks the remark). A text cell starting with
    // = + - @ or a tab/CR would run as a formula in Excel or Sheets, so it is prefixed with an apostrophe.
    // Numbers are left alone so a negative balance stays a number.
    if (typeof v === 'string' && FORMULA_START.test(s)) s = `'${s}`;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const header = ['Date', 'Description', 'Merchant', 'Category', 'Mode', 'Debit', 'Credit', 'Balance'];
  const lines = txns.map((t) =>
    [t.date, t.description, t.merchant, t.category, t.mode, t.type === 'debit' ? t.amount : '', t.type === 'credit' ? t.amount : '', t.balance ?? '']
      .map(esc)
      .join(','),
  );
  return [header.join(','), ...lines].join('\n');
}
