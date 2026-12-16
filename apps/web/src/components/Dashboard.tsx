import { useMemo, useState } from 'react';
import { accountLabel, analyze, categoryColor, categoryDeltas, EMPTY_PERIOD, findUnusual, inPeriod, previousPeriod, type Period, formatDate, formatINR, type LoanSummary, type Transaction } from '@bsa/core';
import { PeriodBar } from './PeriodBar';
import { BalanceLine, MonthlyBars, RankBars, SpendStrip } from './Charts';
import { exportExcel } from '../lib/exportReport';
import { Budgets } from './Budgets';
import { Forecast } from './Forecast';
import { Loans } from './Loans';
import { NeedsCategory } from './NeedsCategory';
import { SavingsGoal } from './SavingsGoal';
import { Transactions } from './Transactions';
import { Unusual } from './Unusual';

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
      <section className="lede hero">
        <div className="export-actions no-print">
          <button className="btn ghost" onClick={() => exportExcel(a, transactions, filtered ? 'All time' : `${period.from || 'start'} to ${period.to || 'end'}`).catch((e: Error) => alert(`The Excel report could not be made: ${e.message}`))}>
            Excel report
          </button>
          <button className="btn ghost" onClick={() => window.print()} title="Opens the print dialog; choose Save as PDF">
            Save as PDF
          </button>
        </div>
        <p className="source">
          {banks || 'Your statement'}, {formatDate(s.startDate!)} to {formatDate(s.endDate!)}, {s.count} transactions
        </p>
        <h1>
          <span className="in">{formatINR(s.totalCredit, { decimals: false })}</span> came in and{' '}
          <span className="out">{formatINR(s.totalDebit, { decimals: false })}</span> went out.
        </h1>
        <dl className="figures">
          <div>
            <dt>Net</dt>
            <dd className={s.net >= 0 ? 'in' : 'out'}>{formatINR(s.net)}</dd>
          </div>
          <div>
            <dt>Average spend a month</dt>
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
              <dt>Closing balance</dt>
              <dd>{formatINR(s.closingBalance)}</dd>
            </div>
          )}
        </dl>
      </section>

      {warnings.length > 0 && (
        <ul className="notes" role="status">
          {warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      )}

      <NeedsCategory transactions={transactions} onCategory={onCategory} />

      <section className="block">
        <h2>Where it went</h2>
        <p className="muted">
          Select a category to see its transactions below.
          {delta && prev ? ` Arrows compare with ${prev.label}.` : ''}
        </p>
        <SpendStrip data={a.spendingByCategory} delta={delta} compareLabel={prev?.label} active={category} onPick={(c) => setCategory((x) => (x === c ? '' : c))} />
      </section>

      <div className="two">
        <Budgets spending={a.spendingByCategory} months={a.monthly.length} />
        <SavingsGoal monthly={a.monthly} />
      </div>

      <div className="two">
        <section className="block">
          <h2>Month by month</h2>
          <MonthlyBars data={a.monthly} />
        </section>
        <section className="block">
          <h2>{running ? 'Running total' : 'Balance'}</h2>
          <BalanceLine data={a.balanceSeries} running={running} />
        </section>
      </div>

      <div className="three">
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
        <section className="block">
          <h2>Repeats every month</h2>
          {a.recurring.length ? (
            <ul className="recurring">
              {a.recurring.map((r) => (
                <li key={r.type + r.merchant}>
                  <i style={{ background: categoryColor(r.category) }} />
                  <span className="name">
                    {r.merchant}
                    <span className="muted small">
                      {r.category}, {r.occurrences} times, last {formatDate(r.lastDate)}
                    </span>
                  </span>
                  <span className={`amt ${r.type === 'credit' ? 'in' : ''}`}>
                    {r.type === 'credit' ? '+' : ''}
                    {formatINR(r.averageAmount, { decimals: false })}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">No repeating payments yet. Add two or more months of statements to find subscriptions, EMIs and rent.</p>
          )}
        </section>
        <section className="block">
          <h2>Worth knowing</h2>
          <ul className="insights">
            {a.insights.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </section>
      </div>

      <Forecast analysis={full} />

      <Loans loans={loans} />

      <Unusual flags={flags} onPick={pickMerchant} />

      <Transactions transactions={transactions} category={category} setCategory={setCategory} merchant={merchant} setMerchant={setMerchant} onCategory={onCategory} />
    </div>
  );
}
