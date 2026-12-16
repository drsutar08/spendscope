import { makeTransaction, resolveDirectionsFromBalance } from './transaction';
import type { ParseResult, PdfTextItem, TxnType } from './types';
import { DATE_SOURCE, parseAmount, parseDate } from './utils';
import { closingFrom } from './tabular';
import { parseLoanStatement } from './loan';

interface Token {
  text: string;
  x0: number;
  x1: number;
}

export interface PdfLine {
  page: number;
  y: number;
  tokens: Token[];
  text: string;
}

/** Group positioned pdf.js text items into visual lines of tokens. */
export function itemsToLines(items: PdfTextItem[], tolerance = 3): PdfLine[] {
  const byPage = new Map<number, PdfTextItem[]>();
  for (const it of items) {
    if (!it.str || !it.str.trim()) continue;
    if (!byPage.has(it.page)) byPage.set(it.page, []);
    byPage.get(it.page)!.push(it);
  }
  const lines: PdfLine[] = [];
  for (const page of [...byPage.keys()].sort((a, b) => a - b)) {
    const its = byPage.get(page)!.sort((a, b) => b.y - a.y || a.x - b.x);
    const groups: { y: number; items: PdfTextItem[] }[] = [];
    for (const it of its) {
      const g = groups.find((g) => Math.abs(g.y - it.y) <= tolerance);
      if (g) g.items.push(it);
      else groups.push({ y: it.y, items: [it] });
    }
    groups.sort((a, b) => b.y - a.y);
    for (const g of groups) {
      const tokens: Token[] = [];
      for (const it of g.items.sort((a, b) => a.x - b.x)) {
        const s = it.str;
        const len = s.length || 1;
        const re = /\S+/g;
        let m: RegExpExecArray | null;
        while ((m = re.exec(s))) {
          tokens.push({
            text: m[0],
            x0: it.x + (it.w * m.index) / len,
            x1: it.x + (it.w * (m.index + m[0].length)) / len,
          });
        }
      }
      tokens.sort((a, b) => a.x0 - b.x0);
      lines.push({ page, y: g.y, tokens, text: tokens.map((t) => t.text).join(' ') });
    }
  }
  return lines;
}

const LEADING_DATE = new RegExp(`^(${DATE_SOURCE})\\b[\\s,]*`, 'i');
const AMOUNT_TOKEN = /^(-|\()?(?:\d{1,3}(?:,\d{2,3})+|\d+)\.\d{2}\)?(cr|dr)?\.?$/i;
const HINT_TOKEN = /^\(?(cr|dr)\)?\.?$/i;
const STOP_LINE = /closing balance|statement summary|end of statement|total\s+(debit|credit|withdrawal|deposit)|grand total|^total\b|page \d+ of \d+|this is a (computer|system) generated|abbreviations used/i;
const OPENING_LINE = /opening balance|balance b\/f|brought forward|balance forward|b\/f\b/i;

type ColRole = 'debit' | 'credit' | 'balance' | 'amount';

function headerColumns(line: PdfLine): Partial<Record<ColRole, number>> | null {
  const t = line.text.toLowerCase();
  if (!/date/.test(t) || !/(balance|amount)/.test(t)) return null;
  if (!/(withdraw|debit|deposit|credit|amount|\bdr\b|\bcr\b)/.test(t)) return null;
  const cols: Partial<Record<ColRole, number>> = {};
  for (const tok of line.tokens) {
    const w = tok.text.toLowerCase();
    const c = (tok.x0 + tok.x1) / 2;
    if (/^(withdrawals?|debits?|dr\.?|debit\(dr\))/.test(w) && cols.debit == null) cols.debit = c;
    else if (/^(deposits?|credits?|cr\.?|credit\(cr\))/.test(w) && cols.credit == null) cols.credit = c;
    else if (/^balance/.test(w) && cols.balance == null) cols.balance = c;
    else if (/^amount/.test(w) && cols.amount == null && cols.debit == null && cols.credit == null) cols.amount = c;
  }
  // "Withdrawal Amount / Deposit Amount": the Amount words are not a column of their own.
  if (cols.debit != null || cols.credit != null) delete cols.amount;
  return Object.keys(cols).length >= 2 ? cols : null;
}

interface RawRow {
  date: string;
  desc: string[];
  amounts: { value: number; hint?: 'cr' | 'dr'; xc: number }[];
  page: number;
  y: number;
  cols: Partial<Record<ColRole, number>> | null;
}

function splitLine(line: PdfLine) {
  const m = line.text.match(LEADING_DATE);
  let consumedChars = 0;
  let date: string | null = null;
  if (m) {
    date = parseDate(m[1]);
    consumedChars = m[0].length;
    // A second leading date (value date) right after the first.
    const rest = line.text.slice(consumedChars);
    const m2 = rest.match(LEADING_DATE);
    if (m2 && parseDate(m2[1])) consumedChars += m2[0].length;
  }
  let pos = 0;
  const after: Token[] = [];
  for (const tok of line.tokens) {
    const start = line.text.indexOf(tok.text, pos);
    pos = start + tok.text.length;
    if (date && start < consumedChars) continue;
    after.push(tok);
  }
  const amounts: RawRow['amounts'] = [];
  const desc: string[] = [];
  for (let i = 0; i < after.length; i++) {
    const tok = after[i];
    if (AMOUNT_TOKEN.test(tok.text)) {
      const a = parseAmount(tok.text);
      if (a) {
        let hint = a.hint;
        const next = after[i + 1];
        if (!hint && next && HINT_TOKEN.test(next.text)) {
          hint = next.text.replace(/[^a-z]/gi, '').toLowerCase() as 'cr' | 'dr';
          i++;
        }
        amounts.push({ value: a.value, hint, xc: (tok.x0 + tok.x1) / 2 });
        continue;
      }
    }
    // Amount tokens belong to the right-hand columns; anything after the first
    // amount that is not an amount is usually a Cr/Dr marker or noise.
    if (amounts.length && HINT_TOKEN.test(tok.text)) continue;
    desc.push(tok.text);
  }
  return { date, amounts, desc };
}

/**
 * Reconstruct transactions from the text layer of a bank-statement PDF.
 * Works without a bank-specific template: rows are lines that start with a
 * date, amounts are numbers with two decimals, columns are matched against
 * the header row positions when one is found, and anything still ambiguous
 * is resolved from the running balance.
 */
export function parsePdfItems(items: PdfTextItem[], source?: string): ParseResult {
  const warnings: string[] = [];
  if (!items.some((i) => i.str.trim())) {
    return {
      transactions: [],
      warnings: ['This PDF has no text layer (it looks scanned). Download the statement from net banking as a text PDF, CSV or Excel instead.'],
    };
  }
  const lines = itemsToLines(items);
  const fullText = lines.map((l) => l.text).join('\n');
  const bank = detectBank(fullText);

  // A loan statement is an EMI schedule, not an account. Its payments are already in the bank
  // statement, so keep only its summary and add no transactions (nothing is counted twice).
  const loan = parseLoanStatement(lines.map((l) => l.text));
  if (loan) {
    return {
      transactions: [],
      bank: bank ?? loan.lender,
      loan,
      warnings: ['This is a loan statement. It adds a Loans card; its EMIs are counted from your bank statement, so nothing is counted twice.'],
    };
  }

  let cols: RawRow['cols'] = null;
  let openingBalance: number | undefined;
  const rows: RawRow[] = [];
  let current: RawRow | null = null;
  let lineGap = 14;

  for (const line of lines) {
    const hc = headerColumns(line);
    if (hc) {
      cols = hc;
      current = null;
      continue;
    }
    if (STOP_LINE.test(line.text)) {
      current = null;
      continue;
    }
    const { date, amounts, desc } = splitLine(line);

    if (OPENING_LINE.test(line.text)) {
      const bal = amounts[amounts.length - 1];
      if (bal && openingBalance == null) openingBalance = bal.hint === 'dr' ? -Math.abs(bal.value) : bal.value;
      current = null;
      continue;
    }

    if (date && (amounts.length || cols)) {
      if (current && current.page === line.page) lineGap = Math.min(30, Math.max(8, current.y - line.y));
      current = { date, desc, amounts, page: line.page, y: line.y, cols };
      rows.push(current);
      continue;
    }

    if (current && !date && current.page === line.page && current.y - line.y < lineGap * 3.2) {
      if (amounts.length && !current.amounts.length) {
        current.amounts = amounts;
        current.desc.push(...desc);
      } else if (!amounts.length && desc.length && line.text.length < 160) {
        current.desc.push(...desc);
      } else {
        current = null;
        continue;
      }
      current.y = line.y;
      continue;
    }
    if (date) current = null;
  }

  const pending: { date: string; description: string; amount: number; type?: TxnType; balance?: number }[] = [];
  for (const r of rows) {
    if (!r.amounts.length) continue;
    let amount: number | undefined;
    let type: TxnType | undefined;
    let balance: number | undefined;
    const setBalance = (a: RawRow['amounts'][number]) => {
      balance = a.hint === 'dr' ? -Math.abs(a.value) : a.value;
    };

    if (r.cols) {
      const entries = Object.entries(r.cols) as [ColRole, number][];
      for (const a of r.amounts) {
        let role = entries[0][0];
        let best = Infinity;
        for (const [k, x] of entries) {
          const d = Math.abs(a.xc - x);
          if (d < best) {
            best = d;
            role = k;
          }
        }
        if (role === 'balance') setBalance(a);
        else if (a.value !== 0 && amount == null) {
          amount = Math.abs(a.value);
          if (role === 'debit') type = 'debit';
          else if (role === 'credit') type = 'credit';
          else if (a.hint) type = a.hint === 'cr' ? 'credit' : 'debit';
          else if (a.value < 0) type = 'debit';
        }
      }
    }
    if (amount == null) {
      // No usable header: positional heuristics.
      const as = r.amounts;
      if (as.length >= 3) {
        setBalance(as[as.length - 1]);
        const [w, d] = as.slice(-3, -1);
        if (w.value !== 0 && d.value === 0) {
          amount = Math.abs(w.value);
          type = 'debit';
        } else if (w.value === 0 && d.value !== 0) {
          amount = Math.abs(d.value);
          type = 'credit';
        } else {
          amount = Math.abs(d.value);
        }
      } else if (as.length === 2) {
        setBalance(as[1]);
        amount = Math.abs(as[0].value);
        if (as[0].hint) type = as[0].hint === 'cr' ? 'credit' : 'debit';
        else if (as[0].value < 0) type = 'debit';
      } else {
        amount = Math.abs(as[0].value);
        if (as[0].hint) type = as[0].hint === 'cr' ? 'credit' : 'debit';
        else if (as[0].value < 0) type = 'debit';
      }
    }
    if (!amount) continue;
    pending.push({ date: r.date, description: r.desc.join(' '), amount, type, balance });
  }

  // Cross-check: when balances exist, balance arithmetic beats column guesses.
  const hasBalances = pending.some((p) => p.balance != null);
  if (!hasBalances && pending.some((p) => !p.type)) {
    warnings.push('Some debit/credit directions were guessed from the narration because the PDF has no running balance.');
  }
  resolveDirectionsFromBalance(pending, openingBalance, { override: true });

  const transactions = pending.map((p, i) => makeTransaction({ ...p, type: p.type!, source, index: i }));
  if (!transactions.length) {
    warnings.push('No transaction rows were recognised in this PDF. If it is a credit-card or loan statement, or an unusual layout, try the CSV/Excel download from net banking.');
  }
  return {
    transactions,
    openingBalance,
    closingBalance: closingFrom(transactions),
    warnings,
    bank,
  };
}

const BANKS: [string, RegExp][] = [
  ['State Bank of India', /state bank of india|\bsbi\b/i],
  ['HDFC Bank', /hdfc bank/i],
  ['ICICI Bank', /icici bank/i],
  ['Axis Bank', /axis bank/i],
  ['Kotak Mahindra Bank', /kotak/i],
  ['Punjab National Bank', /punjab national bank|\bpnb\b/i],
  ['Bank of Baroda', /bank of baroda/i],
  ['Canara Bank', /canara bank/i],
  ['Union Bank of India', /union bank of india/i],
  ['IDFC FIRST Bank', /idfc first/i],
  ['Yes Bank', /yes bank/i],
  ['IndusInd Bank', /indusind/i],
  ['Bank of India', /bank of india/i],
  ['Indian Bank', /indian bank/i],
  ['Federal Bank', /federal bank/i],
  ['AU Small Finance Bank', /au small finance/i],
  ['UCO Bank', /uco bank|\bucba0/i],
  ['Indian Overseas Bank', /indian overseas bank|\bioba0/i],
  ['Central Bank of India', /central bank of india|\bcbin0/i],
  ['Bank of Maharashtra', /bank of maharashtra|\bmahb0/i],
  ['IDBI Bank', /idbi bank|\bibkl0/i],
  ['Karnataka Bank', /karnataka bank/i],
  ['South Indian Bank', /south indian bank/i],
  ['RBL Bank', /rbl bank/i],
];

export function detectBank(text: string): string | undefined {
  // Whichever bank is named first wins: a UCO statement lists HDFC EMIs further down, and the reverse.
  const head = text.slice(0, 4000);
  let best: { name: string; at: number } | undefined;
  for (const [name, re] of BANKS) {
    const at = head.search(re);
    if (at >= 0 && (!best || at < best.at)) best = { name, at };
  }
  return best?.name;
}
