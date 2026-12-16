import { useMemo, useState } from 'react';
import { accountLabel, analyze, categoryColor, categoryDeltas, EMPTY_PERIOD, findUnusual, inPeriod, previousPeriod, type Period, formatDate, formatINR, type LoanSummary, type Transaction } from '@bsa/core';
import { PeriodBar } from './PeriodBar';
import { BalanceLine, MonthlyBars, RankBars, SpendDonut } from './Charts';
import { exportExcel } from '../lib/exportReport';
import { Budgets } from './Budgets';
import { Forecast } from './Forecast';
import { Loans } from './Loans';
import { NeedsCategory } from './NeedsCategory';
import { SavingsGoal } from './SavingsGoal';
import { Transactions } from './Transactions';
import { Unusual } from './Unusual';

/** Insights shown before "Show more", so the card sits level with the hero beside it. */
const INSIGHTS_SHOWN = 4;

interface Props {
  openingBalance?: number;
  transactions: Transaction[];
  statements: { name: string; bank?: string }[];
  loans: LoanSummary[];
  warnings: string[];
  onCategory: (id: string, merchant: string, category: string, allFromMerchant: boolean) => void;
}

export function Dashboard({ openingBalance: openingAll, transactions: everything, statements, loans, warnings, onCategory }: Props) {
  const [accountPick, setAccount] = useState('');
  // Ignore a stale pick (e.g. that statement was removed).
  const account = statements.some((x) => x.name === accountPick) ? accountPick : '';
  const all = useMemo(() => (account ? everything.filter((t) => t.source === account) : everything), [everything, account]);
  // The opening balance belongs to the whole set of statements, not to one account.
  const openingBalance = account ? undefined : openingAll;
  const [period, setPeriod] = useState<Period>(EMPTY_PERIOD);
  const [category, setCategory] = useState<string>('');
  const [merchant, setMerchant] = useState<string>('');
  const [allInsights, setAllInsights] = useState(false);
  const pickMerchant = (m: string) => {
    setMerchant((x) => (x === m ? '' : m));
    setTimeout(() => document.getElementById('transactions')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  };
  const months = useMemo(() => [...new Set(all.map((t) => t.date.slice(0, 7)))].sort(), [all]);
  const dates = useMemo(() => all.map((t) => t.date).sort(), [all]);
  const filtered = !period.from && !period.to;
  const transactions = useMemo(() => (filtered ? all : all.filter((t) => inPeriod(t.date, period))), [all, period, filtered]);
  // The opening balance belongs to the start of the whole statement, so only use it for the full range.
  const a = useMemo(() => analyze(transactions, { openingBalance: filtered ? openingBalance : undefined }), [transactions, filtered, openingBalance]);
  const s = a.summary;
  const full = useMemo(() => (filtered ? a : analyze(all, { openingBalance })), [filtered, a, all, openingBalance]);
  // Judge each payment against the whole history, then show only the ones in the chosen period.
  const flags = useMemo(() => findUnusual(all).filter((f) => inPeriod(f.txn.date, period)), [all, period]);
  const prev = useMemo(() => previousPeriod(period, dates[0], dates[dates.length - 1]), [period, dates]);
  const delta = useMemo(() => (prev ? categoryDeltas(all, a.spendingByCategory, prev.period) : undefined), [prev, all, a]);
  const running = !transactions.some((t) => t.balance != null);
  const banks = [...new Set(statements.map((x) => x.bank).filter(Boolean))].join(' and ');

  const accountBar =
    statements.length > 1 ? (
      <section className="period no-print" aria-label="Account">
        <span className="period-label">Account</span>
        <div className="chips" role="group">
          <button className={`chip${!account ? ' on' : ''}`} onClick={() => setAccount('')}>
            All accounts
          </button>
          {statements.map((x) => (
            <button
              key={x.name}
              className={`chip${account === x.name ? ' on' : ''}`}
              aria-pressed={account === x.name}
              title={x.name}
              onClick={() => (setCategory(''), setMerchant(''), setAccount(account === x.name ? '' : x.name))}
            >
              {accountLabel(x.name, x.bank)}
            </button>
          ))}
        </div>
      </section>
    ) : null;

  const periodBar = (
    <PeriodBar months={months} min={dates[0]} max={dates[dates.length - 1]} value={period} onChange={(p) => (setCategory(''), setMerchant(''), setPeriod(p))} />
  );

  if (!transactions.length)
    return (
      <div className="dash">
        {accountBar}
        {periodBar}
        <section className="block">
          <h2>No transactions here</h2>
          <p className="muted">Pick another month, widen the date range, or choose another account. Rows that appear in two statements are kept once.</p>
        </section>
      </div>
    );

  return (
    <div className="dash">
      {accountBar}
      {periodBar}
      <div className="hero-row">
        <section className="hero">
          <div className="hero-top">
            <p className="source">
              {banks || 'Your statement'} · {formatDate(s.startDate!)} to {formatDate(s.endDate!)} · {s.count} transactions
            </p>
            <div className="export-actions no-print">
              <button className="btn ghost" onClick={() => exportExcel(a, transactions, filtered ? 'All time' : `${period.from || 'start'} to ${period.to || 'end'}`).catch((e: Error) => alert(`The Excel report could not be made: ${e.message}`))}>
                Excel report
              </button>
              <button className="btn ghost" onClick={() => window.print()} title="Opens the print dialog; choose Save as PDF">
                Save as PDF
              </button>
            </div>
          </div>
          <h1>
            <span className="in">{formatINR(s.totalCredit, { decimals: false })}</span> in,
            <br />
            <span className="out">{formatINR(s.totalDebit, { decimals: false })}</span> out.
          </h1>
          <dl className="figures">
            <div>
              <dt>Net</dt>
              <dd className={s.net >= 0 ? 'in' : 'out'}>{formatINR(s.net, { decimals: false })}</dd>
            </div>
            <div>
              <dt>Spent / month</dt>
              <dd>{formatINR(s.avgMonthlySpend, { decimals: false })}</dd>
            </div>
            {s.savingsRate != null && s.savingsRate >= 0 && (
              <div>
                <dt>Kept of income</dt>
                <dd>{Math.round(s.savingsRate * 100)}%</dd>
              </div>
            )}
            {s.closingBalance != null && (
              <div>
                <dt>Balance now</dt>
                <dd>{formatINR(s.closingBalance, { decimals: false })}</dd>
              </div>
            )}
          </dl>
        </section>
        <section className="card insight-card">
          <h2>Worth knowing</h2>
          <ul className="insights">
            {(allInsights ? a.insights : a.insights.slice(0, INSIGHTS_SHOWN)).map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
          {a.insights.length > INSIGHTS_SHOWN && (
            <button className="btn ghost small no-print" onClick={() => setAllInsights((x) => !x)} aria-expanded={allInsights}>
              {allInsights ? 'Show fewer' : `Show ${a.insights.length - INSIGHTS_SHOWN} more`}
            </button>
          )}
        </section>
      </div>

      {warnings.length > 0 && (
        <ul className="notes" role="status">
          {warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      )}

      <NeedsCategory transactions={transactions} onCategory={onCategory} />

      <div className="two">
        <section className="block">
          <h2>Where it went</h2>
          <p className="muted">
            Select a category to see its transactions below.
            {delta && prev ? ` Arrows compare with ${prev.label}.` : ''}
          </p>
          <SpendDonut data={a.spendingByCategory} delta={delta} compareLabel={prev?.label} active={category} onPick={(c) => setCategory((x) => (x === c ? '' : c))} />
        </section>
        <section className="block">
          <div className="block-head">
            <h2>Month by month</h2>
            <span className="key" aria-hidden="true">
              <span style={{ ['--c' as string]: 'var(--bar-in)' }}>In</span>
              <span style={{ ['--c' as string]: 'var(--bar-out)' }}>Out</span>
            </span>
          </div>
          <MonthlyBars data={a.monthly} />
        </section>
      </div>

      <section className="block">
        <h2>Every month, without fail</h2>
        {a.recurring.length ? (
          <ul className="tiles">
            {a.recurring.map((r) => (
              <li key={r.type + r.merchant} className="tile">
                <span className="who">
                  <i style={{ background: categoryColor(r.category) }} />
                  <span>{r.merchant}</span>
                </span>
                <span className={`amt${r.type === 'credit' ? ' in' : ''}`}>
                  {r.type === 'credit' ? '+' : ''}
                  {formatINR(r.averageAmount, { decimals: false })}
                </span>
                <span className="small">
                  {r.category}, {r.occurrences} times, last {formatDate(r.lastDate)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">No repeating payments yet. Add two or more months of statements to find subscriptions, EMIs and rent.</p>
        )}
      </section>

      <div className="two">
        <Budgets spending={a.spendingByCategory} months={a.monthly.length} />
        <SavingsGoal monthly={a.monthly} />
      </div>

      <div className="two">
        <section className="block">
          <h2>{running ? 'Running total' : 'Balance'}</h2>
          <BalanceLine data={a.balanceSeries} running={running} />
        </section>
        <section className="block">
          <h2>Paid most to</h2>
          <RankBars
            onPick={pickMerchant}
            active={merchant}
            rows={a.topMerchants.slice(0, 8).map((m) => ({
              label: m.merchant,
              value: m.total,
              sub: `${m.count} payment${m.count > 1 ? 's' : ''}, ${m.category}`,
              color: categoryColor(m.category),
            }))}
          />
        </section>
      </div>

      <Forecast analysis={full} />

      <Loans loans={loans} />

      <Unusual flags={flags} onPick={pickMerchant} />

      <Transactions transactions={transactions} category={category} setCategory={setCategory} merchant={merchant} setMerchant={setMerchant} onCategory={onCategory} />
    </div>
  );
}
