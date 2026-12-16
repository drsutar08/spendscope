import { useState } from 'react';
import { CATEGORIES, categorisedShare, formatINR, groupUncategorised, type Transaction } from '@bsa/core';

interface Props {
  transactions: Transaction[];
  onCategory: (id: string, merchant: string, category: string, allFromMerchant: boolean) => void;
}

const CHOICES = CATEGORIES.filter((c) => c !== 'Other');
const FIRST = 6;

/**
 * The merchants that fell into "Other", biggest first. One choice per merchant fixes every payment
 * to them, and the choice is remembered for statements added later.
 */
export function NeedsCategory({ transactions, onCategory }: Props) {
  const [all, setAll] = useState(false);
  const groups = groupUncategorised(transactions);
  if (!groups.length) return null;
  const share = categorisedShare(transactions);
  const shown = all ? groups : groups.slice(0, FIRST);
  const mostlyOther = share.byAmount < 0.4;
  const pct = Math.round(share.byCount * 100);

  return (
    <section className="block needs no-print">
      <h2>
        Sort out {groups.length} merchant{groups.length > 1 ? 's' : ''}
      </h2>
      <p className="muted">
        {pct}% of your transactions have a category. Pick one for each merchant below. It applies to every payment to them, and it is remembered for statements you add later.
      </p>
      <div className="needs-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Transactions with a category">
        <div style={{ width: `${pct}%` }} />
      </div>

      {mostlyOther && (
        <p className="needs-warn" role="status">
          Most of this statement could not be categorised. That usually means the narrations are short or in an unusual layout. Open the sample narrations below to check they were read correctly.
        </p>
      )}

      <ul className="needs-list">
        {shown.map((g) => (
          <li key={g.merchant}>
            <div className="needs-who">
              <b>{g.merchant}</b>
              <span className="muted small">
                {g.count} payment{g.count > 1 ? 's' : ''}, {formatINR(g.total, { decimals: false })}
              </span>
              <span className="narr" title={g.sample}>
                {g.sample}
              </span>
            </div>
            <select value="" aria-label={`Category for ${g.merchant}`} onChange={(e) => e.target.value && onCategory(g.firstId, g.merchant, e.target.value, true)}>
              <option value="">Choose category</option>
              {CHOICES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </li>
        ))}
      </ul>

      {groups.length > FIRST && (
        <button className="btn ghost more" onClick={() => setAll((a) => !a)}>
          {all ? 'Show fewer' : `Show all ${groups.length}`}
        </button>
      )}
    </section>
  );
}
