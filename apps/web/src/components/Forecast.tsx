import { buildForecast, formatDate, formatINR, type Analysis } from '@bsa/core';

/** Next month, estimated from what repeats. Uses the whole statement, not the chosen period. */
export function Forecast({ analysis }: { analysis: Analysis }) {
  const f = buildForecast(analysis);
  if (!f) return null;
  const { start, end, change, other, income, bills, label } = f;

  const Row = ({ name, note, amt, sign }: { name: string; note?: string; amt: number; sign: '+' | '-' }) => (
    <li>
      <span className="name">
        {name}
        {note && <span className="muted small">{note}</span>}
      </span>
      <span className={`amt ${sign === '+' ? 'in' : ''}`}>
        {sign}
        {formatINR(amt, { decimals: false })}
      </span>
    </li>
  );

  return (
    <section className="block forecast">
      <h2>Looking ahead to {label}</h2>
      <p className="muted small">An estimate from what repeats each month. It cannot know about one-off payments.</p>

      <div className="forecast-hero">
        <div>
          <span className="muted small">{start != null ? `Balance on ${formatDate(f.endDate)}` : 'Expected change'}</span>
          <strong>{start != null ? formatINR(start, { decimals: false }) : `${change < 0 ? '-' : '+'}${formatINR(Math.abs(change), { decimals: false })}`}</strong>
        </div>
        {end != null && (
          <>
            <span className="forecast-arrow" aria-hidden="true">→</span>
            <div>
              <span className="muted small">Likely at end of {label}</span>
              <strong className={end < 0 ? 'out' : change >= 0 ? 'in' : ''}>{formatINR(end, { decimals: false })}</strong>
            </div>
          </>
        )}
      </div>
      {end != null && end < 0 && <p className="forecast-warn">Money out is expected to be more than money in. You may run short before the month ends.</p>}

      <ul className="recurring forecast-list">
        {income.map((r) => (
          <Row key={`i${r.merchant}`} name={r.merchant} note="expected income" amt={r.averageAmount} sign="+" />
        ))}
        {bills.map((r) => (
          <Row key={`b${r.merchant}`} name={r.merchant} note={r.category} amt={r.averageAmount} sign="-" />
        ))}
        {other > 0 && <Row name="Everything else" note="your usual other spending" amt={other} sign="-" />}
      </ul>
    </section>
  );
}
