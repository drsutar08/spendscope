import type { Transaction } from './types';

export type FlagKind = 'large' | 'duplicate' | 'new';

export interface Flag {
  txn: Transaction;
  kind: FlagKind;
  /** Plain-language reason, ready to show. */
  reason: string;
}

const median = (xs: number[]) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

const dayNumber = (iso: string) => Math.floor(new Date(`${iso}T00:00:00Z`).getTime() / 86400000);
const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;

/**
 * Spot payments worth a second look. Looks only at money going out:
 *  - large:     a big payment to a merchant seen at most twice (not rent, an EMI or a regular bill)
 *  - duplicate: the same amount to the same merchant within a day
 *  - new:       a first-ever merchant in the latest stretch of the statement, once there is enough history
 * Each transaction is flagged once, strongest reason first (duplicate, then large, then new).
 */
export function findUnusual(txns: Transaction[]): Flag[] {
  const debits = txns.filter((t) => t.type === 'debit').sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  if (debits.length < 8) return [];

  const flags = new Map<string, Flag>();
  const put = (f: Flag) => {
    if (!flags.has(f.txn.id)) flags.set(f.txn.id, f);
  };

  const byMerchant = new Map<string, Transaction[]>();
  for (const t of debits) byMerchant.set(t.merchant, [...(byMerchant.get(t.merchant) ?? []), t]);

  // Duplicates: same merchant, same amount, a day or less apart.
  for (const list of byMerchant.values()) {
    for (let i = 1; i < list.length; i++) {
      const a = list[i - 1];
      const b = list[i];
      if (a.amount === b.amount && dayNumber(b.date) - dayNumber(a.date) <= 1) {
        put({ txn: b, kind: 'duplicate', reason: `Same ${inr(b.amount)} paid to ${b.merchant} ${a.date === b.date ? 'twice on the same day' : 'on consecutive days'}.` });
      }
    }
  }

  // Large one-offs.
  const typical = median(debits.map((t) => t.amount));
  const sorted = debits.map((t) => t.amount).sort((a, b) => a - b);
  const p90 = sorted[Math.floor(sorted.length * 0.9)] ?? 0;
  const floor = Math.max(typical * 4, p90);
  for (const t of debits) {
    if (t.amount >= floor && (byMerchant.get(t.merchant)?.length ?? 0) <= 2) {
      put({ txn: t, kind: 'large', reason: `${inr(t.amount)} to ${t.merchant} is about ${Math.round(t.amount / Math.max(typical, 1))}x your usual payment.` });
    }
  }

  // New merchants in the latest 21 days, but only if there are 45+ days of history to compare with.
  const first = dayNumber(debits[0].date);
  const last = dayNumber(debits[debits.length - 1].date);
  if (last - first >= 45) {
    for (const [merchant, list] of byMerchant) {
      const t = list[0];
      if (last - dayNumber(t.date) <= 21 && t.amount >= typical && !/cash|atm/i.test(merchant)) {
        put({ txn: t, kind: 'new', reason: `First payment to ${merchant}, ${inr(t.amount)}.` });
      }
    }
  }

  return [...flags.values()].sort((a, b) => b.txn.amount - a.txn.amount);
}
