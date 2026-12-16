import { useMemo, useState } from 'react';
import { CATEGORIES, categoryColor, formatDate, formatINR, monthLabel, sortChronological, toCSV, type Transaction } from '@bsa/core';

interface Props {
  transactions: Transaction[];
  category: string;
  setCategory: (c: string) => void;
  merchant: string;
  setMerchant: (m: string) => void;
  onCategory: (id: string, merchant: string, category: string, allFromMerchant: boolean) => void;
}

type Sort = 'newest' | 'oldest' | 'largest';
const PAGE = 100;

export function Transactions({ transactions, category, setCategory, merchant, setMerchant, onCategory }: Props) {
  const [query, setQuery] = useState('');
  const [type, setType] = useState<'all' | 'debit' | 'credit'>('all');
  const [month, setMonth] = useState('');
  const [sort, setSort] = useState<Sort>('newest');
  const [limit, setLimit] = useState(PAGE);
  const [applyAll, setApplyAll] = useState(true);

  const months = useMemo(() => [...new Set(transactions.map((t) => t.date.slice(0, 7)))].sort(), [transactions]);
  const categories = useMemo(() => [...new Set([...CATEGORIES, ...transactions.map((t) => t.category)])], [transactions]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    let r = transactions.filter(
      (t) =>
        (type === 'all' || t.type === type) &&
        (!category || t.category === category) &&
        (!merchant || t.merchant === merchant) &&
        (!month || t.date.startsWith(month)) &&
        (!q || t.description.toLowerCase().includes(q) || t.merchant.toLowerCase().includes(q) || String(t.amount).includes(q)),
    );
    r = sortChronological(r);
    if (sort === 'newest') r.reverse();
    if (sort === 'largest') r.sort((a, b) => b.amount - a.amount);
    return r;
  }, [transactions, query, type, category, merchant, month, sort]);

  const totalIn = rows.filter((t) => t.type === 'credit').reduce((a, t) => a + t.amount, 0);
  const totalOut = rows.filter((t) => t.type === 'debit').reduce((a, t) => a + t.amount, 0);

  function download() {
    const blob = new Blob([toCSV(rows)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'transactions.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <section className="block txns" id="transactions">
      <div className="txns-head">
        <h2>Transactions</h2>
        <button className="btn ghost" onClick={download}>
          Download CSV
        </button>
      </div>

      {merchant && (
        <p className="active-filter">
          Showing only <b>{merchant}</b>
          <button className="chip on" onClick={() => setMerchant('')} aria-label={`Clear ${merchant} filter`}>
            Clear ×
          </button>
        </p>
      )}

      <div className="filters">
        <input
          type="search"
          placeholder="Search narration, merchant or amount"
          value={query}
          onChange={(e) => (setQuery(e.target.value), setLimit(PAGE))}
          aria-label="Search transactions"
        />
        <div className="seg" role="group" aria-label="Direction">
          {(['all', 'debit', 'credit'] as const).map((k) => (
            <button key={k} className={type === k ? 'on' : ''} aria-pressed={type === k} onClick={() => setType(k)}>
              {k === 'all' ? 'All' : k === 'debit' ? 'Money out' : 'Money in'}
            </button>
          ))}
        </div>
        <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category">
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Month">
          <option value="">All months</option>
          {months.map((m) => (
            <option key={m} value={m}>
              {monthLabel(m)}
            </option>
          ))}
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort">
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="largest">Largest first</option>
        </select>
      </div>

      <div className="txns-meta">
        <span>
          {rows.length} shown, <span className="in">{formatINR(totalIn)}</span> in,{' '}
          <span className="out">{formatINR(totalOut)}</span> out
        </span>
        <label className="check">
          <input type="checkbox" checked={applyAll} onChange={(e) => setApplyAll(e.target.checked)} />
          Changing a category applies to every payment with that merchant
        </label>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">Details</th>
              <th scope="col">Category</th>
              <th scope="col" className="num">Amount</th>
              <th scope="col" className="num hide-sm">Balance</th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, limit).map((t) => (
              <tr key={t.id}>
                <td className="date">{formatDate(t.date)}</td>
                <td className="details">
                  <span className="merchant">{t.merchant}</span>
                  <span className="narr" title={t.description}>
                    {t.mode !== 'OTHER' ? `${t.mode}, ` : ''}
                    {t.description}
                  </span>
                </td>
                <td>
                  <span className="cat" style={{ ['--c' as string]: categoryColor(t.category) }}>
                    <i style={{ background: categoryColor(t.category) }} />
                    <select
                      value={t.category}
                      aria-label={`Category for ${t.merchant}`}
                      onChange={(e) => onCategory(t.id, t.merchant, e.target.value, applyAll)}
                    >
                      {categories.map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </span>
                </td>
                <td className={`num amt ${t.type === 'credit' ? 'in' : 'out'}`}>
                  {t.type === 'credit' ? '+' : '−'}
                  {formatINR(t.amount).replace('₹', '')}
                </td>
                <td className="num hide-sm muted">{t.balance != null ? formatINR(t.balance).replace('₹', '') : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <p className="empty">No transactions match these filters. Clear the search or pick another month.</p>}
      </div>
      {rows.length > limit && (
        <button className="btn ghost more" onClick={() => setLimit((l) => l + PAGE)}>
          Show {Math.min(PAGE, rows.length - limit)} more
        </button>
      )}
    </section>
  );
}
