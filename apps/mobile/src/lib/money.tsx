import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { formatINR, formatINRCompact } from '@bsa/core';

const MASK = '••••';

interface Money {
  hide: boolean;
  /** Format a rupee amount, or a mask when amounts are hidden. */
  inr: (n: number, opts?: { decimals?: boolean }) => string;
  compact: (n: number) => string;
  /** Mask any text that contains an amount (e.g. an insight sentence). */
  mask: (s: string) => string;
}

const make = (hide: boolean): Money => ({
  hide,
  inr: (n, opts) => (hide ? MASK : formatINR(n, opts)),
  compact: (n) => (hide ? '' : formatINRCompact(n)),
  mask: (s) => (hide ? s.replace(/-?₹\s?[\d,]+(\.\d+)?/g, MASK) : s),
});

const Ctx = createContext<Money>(make(false));

export function MoneyProvider({ hide, children }: { hide: boolean; children: ReactNode }) {
  const value = useMemo(() => make(hide), [hide]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useMoney = () => useContext(Ctx);
