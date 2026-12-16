import { formatDate, formatINR, type Flag } from '@bsa/core';

const LABEL = { large: 'Large', duplicate: 'Possible duplicate', new: 'New merchant' } as const;

export function Unusual({ flags, onPick }: { flags: Flag[]; onPick: (merchant: string) => void }) {
  if (!flags.length) return null;
  const shown = flags.slice(0, 8);
  return (
    <section className="block unusual">
      <h2>Worth a second look</h2>
      <p className="muted small">
        {flags.length} payment{flags.length > 1 ? 's' : ''} stand out from your usual pattern. These are hints, not alarms.
      </p>
      <ul className="flag-list">
        {shown.map((f) => (
          <li key={f.txn.id}>
            <span className={`flag-badge ${f.kind}`}>{LABEL[f.kind]}</span>
            <div className="flag-body">
              <span className="flag-reason">{f.reason}</span>
              <span className="muted small">
                {formatDate(f.txn.date)}, {f.txn.category}
              </span>
            </div>
            <span className="flag-amt">{formatINR(f.txn.amount, { decimals: false })}</span>
            <button className="btn ghost small" onClick={() => onPick(f.txn.merchant)}>
              View
            </button>
          </li>
        ))}
      </ul>
      {flags.length > shown.length && <p className="muted small">and {flags.length - shown.length} more.</p>}
    </section>
  );
}
