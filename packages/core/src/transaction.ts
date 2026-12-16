import { categorize, detectMode, extractMerchant } from './categorize';
import type { Transaction, TxnType } from './types';
import { cleanText, hash, round2 } from './utils';

export function makeTransaction(input: {
  date: string;
  description: string;
  amount: number;
  type: TxnType;
  balance?: number;
  source?: string;
  index?: number;
}): Transaction {
  const description = cleanText(input.description) || '(no narration)';
  const amount = round2(Math.abs(input.amount));
  const category = categorize(description, input.type);
  const merchant = category === 'Cash Withdrawal' ? 'ATM / Cash' : extractMerchant(description);
  const balance = input.balance == null ? undefined : round2(input.balance);
  return {
    id: hash(`${input.date}|${description}|${amount}|${input.type}|${balance ?? ''}|${input.index ?? ''}`),
    date: input.date,
    description,
    merchant,
    amount,
    type: input.type,
    balance,
    category,
    mode: detectMode(description),
    source: input.source,
  };
}

/** Keyword guess for direction when a statement gives no other signal. */
export function guessTypeFromText(description: string): TxnType {
  const d = description.toLowerCase();
  if (/\b(cr|credit|credited|deposit|dep|salary|refund|reversal|interest|int\.?pd|cashback|by\s|received|from\s)\b/.test(d)) {
    return 'credit';
  }
  return 'debit';
}

/**
 * Fill in direction for rows where only an unsigned amount and a running
 * balance are known, using the change in balance between consecutive rows.
 * Handles oldest-first and newest-first statements. Mutates the rows.
 */
export function resolveDirectionsFromBalance(
  rows: { amount: number; balance?: number; type?: TxnType; description: string }[],
  openingBalance?: number,
  opts: { override?: boolean } = {},
): void {
  // Statements can be newest-first; detect by checking which order makes the
  // balance arithmetic work for more rows.
  const fits = (order: typeof rows) => {
    let ok = 0;
    for (let i = 1; i < order.length; i++) {
      const p = order[i - 1].balance, c = order[i].balance;
      if (p == null || c == null) continue;
      if (Math.abs(Math.abs(c - p) - order[i].amount) < 0.011) ok++;
    }
    return ok;
  };
  const forward = fits(rows);
  const reversed = [...rows].reverse();
  const backward = fits(reversed);
  const isReversed = backward > forward;
  const seq = isReversed ? reversed : rows;

  // `seq` is chronological either way, so the opening balance precedes seq[0].
  let prev: number | undefined = openingBalance;
  for (let i = 0; i < seq.length; i++) {
    const r = seq[i];
    if (r.balance != null && prev != null && Math.abs(Math.abs(r.balance - prev) - r.amount) < 0.011 && r.amount > 0) {
      if (opts.override || !r.type) r.type = r.balance >= prev ? 'credit' : 'debit';
    }
    if (!r.type) r.type = guessTypeFromText(r.description);
    if (r.balance != null) prev = r.balance;
    else if (prev != null) prev = prev + (r.type === 'credit' ? r.amount : -r.amount);
  }
}
