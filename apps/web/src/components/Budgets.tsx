import { useEffect, useState } from 'react';
import { CATEGORIES, categoryColor, formatINR, type CategoryTotal } from '@bsa/core';
import { loadBudgets, saveBudgets, type Budgets as BudgetMap } from '../lib/storage';

interface Props {
  spending: CategoryTotal[];
  /** Number of calendar months the current period spans (limits scale with it). */
  months: number;
}

export function Budgets({ spending, months }: Props) {
  const [budgets, setBudgets] = useState<BudgetMap>(() => loadBudgets());
  const [cat, setCat] = useState('');
  const [amount, setAmount] = useState('');
  useEffect(() => saveBudgets(budgets), [budgets]);

  const spent = new Map(spending.map((c) => [c.category, c.total]));
  const rows = Object.entries(budgets).map(([category, limit]) => {
    const cap = limit * Math.max(months, 1);
    const used = spent.get(category) ?? 0;
    return { category, limit, cap, used, ratio: cap ? used / cap : 0 };
  });
  rows.sort((a, b) => b.ratio - a.ratio);

  const options = [...new Set([...CATEGORIES, ...spending.map((c) => c.category)])].filter(
    (c) => !(c in budgets) && !/^(income|salary|transfer)/i.test(c),
  );
  const value = Number(amount.replace(/,/g, ''));
  const canAdd = !!cat && value > 0;

  function add() {
    if (!canAdd) return;
    setBudgets((b) => ({ ...b, [cat]: Math.round(value) }));
    setCat('');
    setAmount('');
  }
  const remove = (c: string) =>
    setBudgets((b) => {
      const { [c]: _gone, ...rest } = b;
      return rest;
    });

  const over = rows.filter((r) => r.ratio > 1).length;

  return (
    <section className="block budgets">
      <h2>Budgets</h2>
      <p className="muted small">
        Monthly limits{months > 1 ? `, scaled to the ${months} months shown` : ''}.{' '}
        {rows.length ? (over ? <b className="out">{over} over budget.</b> : 'All within budget.') : 'Set one to track it.'}
      </p>

      {rows.length > 0 && (
        <ul className="budget-list">
          {rows.map((r) => {
            const state = r.ratio > 1 ? 'over' : r.ratio >= 0.8 ? 'warn' : 'ok';
            return (
              <li key={r.category}>
                <div className="budget-head">
                  <span className="name">
                    <i style={{ background: categoryColor(r.category) }} />
                    {r.category}
                  </span>
                  <span className={`budget-nums ${state}`}>
                    {formatINR(r.used, { decimals: false })} <span className="muted">of {formatINR(r.cap, { decimals: false })}</span>
                  </span>
                  <button className="icon-btn" onClick={() => remove(r.category)} aria-label={`Remove ${r.category} budget`} title="Remove">
                    ×
                  </button>
                </div>
                <div
                  className="budget-track"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.min(100, Math.round(r.ratio * 100))}
                  aria-label={`${r.category} budget used`}
                >
                  <div className={`budget-fill ${state}`} style={{ width: `${Math.min(100, r.ratio * 100)}%` }} />
                </div>
                <p className="small muted">
                  {r.ratio > 1
                    ? `${formatINR(r.used - r.cap, { decimals: false })} over (${Math.round(r.ratio * 100)}%)`
                    : `${formatINR(r.cap - r.used, { decimals: false })} left (${Math.round(r.ratio * 100)}% used)`}
                </p>
              </li>
            );
          })}
        </ul>
      )}

      <form
        className="budget-add"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Category">
          <option value="">Choose category</option>
          {options.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <input
          inputMode="numeric"
          placeholder="Monthly limit (₹)"
          value={amount}
          onChange={(e) => setAmount(e.target.value.replace(/[^\d,]/g, ''))}
          aria-label="Monthly limit"
        />
        <button className="btn primary" disabled={!canAdd}>
          Add budget
        </button>
      </form>
    </section>
  );
}
