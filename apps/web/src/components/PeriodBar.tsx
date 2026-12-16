import { isMonthPeriod, monthLabel, monthPeriod, EMPTY_PERIOD, type Period } from '@bsa/core';

interface Props {
  months: string[];
  min: string;
  max: string;
  value: Period;
  onChange: (p: Period) => void;
}

/** Month chips plus a custom range. An empty bound means "no limit". */
export function PeriodBar({ months, min, max, value, onChange }: Props) {
  const isAll = !value.from && !value.to;
  return (
    <section className="period no-print" aria-label="Period">
      <span className="period-label">Period</span>
      <div className="chips" role="group">
        <button className={`chip${isAll ? ' on' : ''}`} onClick={() => onChange(EMPTY_PERIOD)}>
          All time
        </button>
        {months.map((m) => {
          const on = isMonthPeriod(value, m);
          return (
            <button key={m} className={`chip${on ? ' on' : ''}`} aria-pressed={on} onClick={() => onChange(on ? EMPTY_PERIOD : monthPeriod(m))}>
              {monthLabel(m, true)}
            </button>
          );
        })}
      </div>
      <div className="range">
        <label>
          <span className="muted small">From</span>
          <input type="date" min={min} max={value.to || max} value={value.from} onChange={(e) => onChange({ ...value, from: e.target.value })} />
        </label>
        <label>
          <span className="muted small">To</span>
          <input type="date" min={value.from || min} max={max} value={value.to} onChange={(e) => onChange({ ...value, to: e.target.value })} />
        </label>
      </div>
    </section>
  );
}
