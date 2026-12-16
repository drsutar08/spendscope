import { makeTransaction, resolveDirectionsFromBalance } from './transaction';
import type { Cell, ParseResult, TxnType } from './types';
import { cleanText, parseAmount, parseDate } from './utils';

type Role = 'date' | 'valueDate' | 'description' | 'debit' | 'credit' | 'amount' | 'type' | 'balance' | 'ref';

const norm = (c: Cell) => cleanText(c).toLowerCase().replace(/[^a-z/ ]/g, ' ').replace(/\s+/g, ' ').trim();

/** Classify one header cell. Order matters: specific before generic. */
function roleOf(header: string): Role | null {
  const h = header;
  if (!h) return null;
  if (/^(dr ?\/ ?cr|cr ?\/ ?dr|type|txn type|transaction type|debit ?\/ ?credit|d ?\/ ?c|c ?\/ ?d)$/.test(h)) return 'type';
  if (/value ?d(ate|t)/.test(h)) return 'valueDate';
  if (/(^| )(txn|tran|transaction|posting|post|book|booking)? ?d(ate|t)( |$)|^date$/.test(h)) return 'date';
  if (/balance|bal\b|^bal$/.test(h)) return 'balance';
  if (/withdraw|debit|^dr\b|dr amount|paid out|money out|^out$/.test(h)) return 'debit';
  if (/deposit|credit|^cr\b|cr amount|paid in|money in|^in$/.test(h)) return 'credit';
  if (/narration|description|particular|details|remark|desc|transaction details|naration|^transaction$/.test(h)) return 'description';
  if (/amount|amt/.test(h)) return 'amount';
  if (/chq|cheque|ref|reference|utr|instrument/.test(h)) return 'ref';
  return null;
}

interface Mapping {
  headerRow: number;
  cols: Partial<Record<Role, number>>;
}

function findHeader(rows: Cell[][]): Mapping | null {
  let best: Mapping | null = null;
  let bestScore = 0;
  const limit = Math.min(rows.length, 60);
  for (let r = 0; r < limit; r++) {
    const cols: Partial<Record<Role, number>> = {};
    rows[r].forEach((cell, i) => {
      const role = roleOf(norm(cell));
      if (role && cols[role] == null) cols[role] = i;
    });
    const hasDate = cols.date != null || cols.valueDate != null;
    const hasMoney = cols.debit != null || cols.credit != null || cols.amount != null;
    if (!hasDate || !hasMoney) continue;
    const score = Object.keys(cols).length + (cols.description != null ? 2 : 0) + (cols.balance != null ? 1 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = { headerRow: r, cols };
    }
  }
  if (best && best.cols.date == null) {
    best.cols.date = best.cols.valueDate;
  }
  return best;
}

/** Guess columns from content when there is no recognisable header row. */
function inferMapping(rows: Cell[][]): Mapping | null {
  const sample = rows.slice(0, 50);
  const width = Math.max(...sample.map((r) => r.length));
  const dateScore = new Array(width).fill(0);
  const numScore = new Array(width).fill(0);
  const textLen = new Array(width).fill(0);
  for (const row of sample) {
    for (let i = 0; i < width; i++) {
      const c = row[i];
      if (parseDate(c)) dateScore[i]++;
      else if (parseAmount(c)) numScore[i]++;
      else textLen[i] += cleanText(c).length;
    }
  }
  const dateCol = dateScore.indexOf(Math.max(...dateScore));
  if (dateScore[dateCol] < 2) return null;
  const descCol = textLen.indexOf(Math.max(...textLen));
  const numCols = numScore.map((s, i) => [s, i]).filter(([s]) => s >= 2).map(([, i]) => i);
  if (!numCols.length) return null;
  const cols: Mapping['cols'] = { date: dateCol, description: descCol };
  if (numCols.length >= 3) {
    cols.debit = numCols[numCols.length - 3];
    cols.credit = numCols[numCols.length - 2];
    cols.balance = numCols[numCols.length - 1];
  } else if (numCols.length === 2) {
    cols.amount = numCols[0];
    cols.balance = numCols[1];
  } else {
    cols.amount = numCols[0];
  }
  return { headerRow: -1, cols };
}

const SKIP_ROW = /opening balance|closing balance|brought forward|carried forward|b\/f|c\/f|^total|grand total|statement summary/i;

/**
 * Turn a 2-D table (from CSV or a spreadsheet sheet) into transactions.
 * Works with separate Withdrawal/Deposit columns, a single signed Amount
 * column, or Amount + Dr/Cr type columns.
 */
export function parseTable(rows: Cell[][], source?: string): ParseResult {
  const warnings: string[] = [];
  const mapping = findHeader(rows) ?? inferMapping(rows);
  if (!mapping) {
    return { transactions: [], warnings: ['Could not find a Date column and an Amount/Debit/Credit column in this file.'] };
  }
  const { cols, headerRow } = mapping;
  if (headerRow < 0) warnings.push('No header row found; columns were guessed from their contents.');

  const pending: { date: string; description: string; amount: number; type?: TxnType; balance?: number }[] = [];
  let openingBalance: number | undefined;
  let sawNegative = false;

  for (let r = headerRow + 1; r < rows.length; r++) {
    const row = rows[r];
    const get = (role: Role) => (cols[role] != null ? row[cols[role]!] : undefined);
    const rowText = row.map(cleanText).join(' ');
    const date = parseDate(get('date')) ?? parseDate(get('valueDate'));
    const description = cleanText(get('description'));

    if (!date) {
      if (/opening balance|brought forward|b\/f/i.test(rowText)) {
        const bal = parseAmount(get('balance')) ?? row.map(parseAmount).filter(Boolean).pop();
        if (bal) openingBalance = bal.value;
        continue;
      }
      // Wrapped narration continues on the next line in some exports.
      const hasMoney = ['debit', 'credit', 'amount'].some((k) => parseAmount(get(k as Role)));
      if (description && !hasMoney && pending.length && !SKIP_ROW.test(rowText)) {
        pending[pending.length - 1].description += ' ' + description;
      }
      continue;
    }
    if (SKIP_ROW.test(description)) {
      if (/opening/i.test(description)) {
        const bal = parseAmount(get('balance'));
        if (bal) openingBalance = bal.value;
      }
      continue;
    }

    const debit = parseAmount(get('debit'));
    const credit = parseAmount(get('credit'));
    const amount = parseAmount(get('amount'));
    const balanceCell = parseAmount(get('balance'));
    let balance = balanceCell?.value;
    if (balanceCell?.hint === 'dr' && balance != null) balance = -Math.abs(balance);

    let value: number | undefined;
    let type: TxnType | undefined;
    if (debit && Math.abs(debit.value) > 0) {
      value = Math.abs(debit.value);
      type = debit.value < 0 ? 'credit' : 'debit';
    } else if (credit && Math.abs(credit.value) > 0) {
      value = Math.abs(credit.value);
      type = credit.value < 0 ? 'debit' : 'credit';
    } else if (amount && amount.value !== 0) {
      value = Math.abs(amount.value);
      const t = norm(get('type'));
      if (/^(cr|c|credit|deposit)/.test(t)) type = 'credit';
      else if (/^(dr|d|debit|withdraw)/.test(t)) type = 'debit';
      else if (amount.hint) type = amount.hint === 'cr' ? 'credit' : 'debit';
      else if (amount.value < 0) {
        type = 'debit';
        sawNegative = true;
      } else if (/^\s*\+/.test(String(get('amount')))) type = 'credit';
      else type = undefined; // unsigned: resolved below
    }
    if (value == null) continue;
    pending.push({ date, description, amount: value, type, balance });
  }

  // A signed Amount column: negatives are debits, so unsigned values are credits.
  if (sawNegative) pending.forEach((p) => (p.type ??= 'credit'));
  const unresolved = pending.filter((p) => !p.type).length;
  if (unresolved) {
    const allUnsigned = unresolved === pending.length;
    resolveDirectionsFromBalance(pending, openingBalance);
    if (allUnsigned && pending.every((p) => p.balance == null)) {
      warnings.push('Amounts have no Debit/Credit marker and no balance column; directions were guessed from the narration.');
    }
  }

  const transactions = pending.map((p, i) =>
    makeTransaction({ ...p, type: p.type!, source, index: i }),
  );
  if (!transactions.length) warnings.push('No transactions found in this file.');
  const withBal = transactions.filter((t) => t.balance != null);
  return {
    transactions,
    openingBalance,
    closingBalance: withBal.length ? closingFrom(withBal) : undefined,
    warnings,
  };
}

/** Balance after the chronologically last transaction. */
export function closingFrom(txns: { date: string; balance?: number }[]): number | undefined {
  if (!txns.length) return undefined;
  const first = txns[0].date, last = txns[txns.length - 1].date;
  const t = first <= last ? txns[txns.length - 1] : txns[0];
  return t.balance;
}
