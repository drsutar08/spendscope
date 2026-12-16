import type { Transaction } from './types';

export interface Uncategorised {
  merchant: string;
  count: number;
  /** Sum of every payment and receipt for this merchant. */
  total: number;
  /** One real narration, so the user can recognise it. */
  sample: string;
  /** A transaction id to attach the user's choice to. */
  firstId: string;
}

/** Merchants whose payments all fell into "Other", biggest first, so a few choices fix most of it. */
export function groupUncategorised(txns: Transaction[]): Uncategorised[] {
  const by = new Map<string, Uncategorised>();
  for (const t of txns) {
    if (t.category !== 'Other') continue;
    const g = by.get(t.merchant) ?? { merchant: t.merchant, count: 0, total: 0, sample: t.description, firstId: t.id };
    g.count += 1;
    g.total += t.amount;
    by.set(t.merchant, g);
  }
  return [...by.values()].sort((a, b) => b.total - a.total);
}

/** How much of the statement already has a real category, by number of rows and by rupees. */
export function categorisedShare(txns: Transaction[]): { byCount: number; byAmount: number; otherCount: number } {
  const total = txns.length;
  const money = txns.reduce((a, t) => a + t.amount, 0);
  const other = txns.filter((t) => t.category === 'Other');
  const otherMoney = other.reduce((a, t) => a + t.amount, 0);
  return {
    byCount: total ? 1 - other.length / total : 1,
    byAmount: money ? 1 - otherMoney / money : 1,
    otherCount: other.length,
  };
}
