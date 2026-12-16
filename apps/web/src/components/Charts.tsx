import { useState } from 'react';
import { categoryColor, formatDate, formatINR, formatINRCompact, type CategoryTotal, type Delta, type MonthTotal } from '@bsa/core';

function niceMax(v: number) {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}

const LEGEND_ROWS = 7;

/** Spending by category: a donut and a legend. Both pick a category. */
export function SpendDonut({
  data, onPick, active, delta, compareLabel,
}: { data: CategoryTotal[]; onPick?: (c: string) => void; active?: string; delta?: Record<string, Delta>; compareLabel?: string }) {
  const [all, setAll] = useState(false);
  const total = data.reduce((a, b) => a + b.total, 0);
  const R = 80, C = 2 * Math.PI * R;
  let at = 0;
  // Keep the picked category visible even when the legend is cut short.
  const shown = all ? data : data.filter((c, i) => i < LEGEND_ROWS || c.category === active);
  return (
    <div className="donut-wrap">
      <div className="donut">
        <svg viewBox="0 0 200 200" role="img" aria-label="Spending split by category">
          <circle cx="100" cy="100" r={R} fill="none" stroke="var(--track)" strokeWidth="28" />
          {data.map((c) => {
            const len = total ? (c.total / total) * C : 0;
            const gap = data.length > 1 && len > 3 ? 1.5 : 0;
            const seg = (
              <circle
                key={c.category}
                className={`donut-seg${active === c.category ? ' on' : active ? ' dim' : ''}`}
                cx="100" cy="100" r={R} strokeWidth="28" stroke={categoryColor(c.category)}
                strokeDasharray={`${Math.max(len - gap, 0.01)} ${C}`} strokeDashoffset={-at}
                transform="rotate(-90 100 100)"
                onClick={() => onPick?.(c.category)}
              >
                <title>{`${c.category}: ${formatINR(c.total)} (${Math.round(c.share * 100)}%)`}</title>
              </circle>
            );
            at += len;
            return seg;
          })}
        </svg>
        <div className="donut-centre">
          <span>Spent</span>
          <strong>{formatINRCompact(total, 2)}</strong>
        </div>
      </div>
      <ol className="strip-legend">
        {shown.map((c) => (
          <li key={c.category}>
            <button className={active === c.category ? 'on' : ''} onClick={() => onPick?.(c.category)} aria-pressed={active === c.category}>
              <i style={{ background: categoryColor(c.category) }} />
              <span className="name">
                {c.category}
                <span className="pct">{total ? Math.round((c.total / total) * 100) : 0}%</span>
              </span>
              <DeltaBadge d={delta?.[c.category]} label={compareLabel} show={!!delta} />
              <span className="amt">{formatINR(c.total, { decimals: false })}</span>
            </button>
          </li>
        ))}
        {data.length > LEGEND_ROWS && (
          <li>
            <button className="btn ghost small legend-more" onClick={() => setAll((x) => !x)} aria-expanded={all}>
              {all ? 'Show fewer' : `Show all ${data.length} categories`}
            </button>
          </li>
        )}
      </ol>
    </div>
  );
}

export function MonthlyBars({ data }: { data: MonthTotal[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 640, H = 240, L = 48, B = 26, T = 12;
  const max = niceMax(Math.max(...data.map((d) => Math.max(d.credit, d.debit)), 1));
  const slot = (W - L) / Math.max(data.length, 1);
  const bw = Math.min(30, slot / 3);
  const y = (v: number) => T + (H - T - B) * (1 - v / max);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * max);
  const h = hover != null ? data[hover] : null;

  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Money in and out by month">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={L} x2={W} y1={y(t)} y2={y(t)} className="grid" />
            <text x={L - 8} y={y(t) + 4} className="axis" textAnchor="end">
              {formatINRCompact(t)}
            </text>
          </g>
        ))}
        {data.map((d, i) => {
          const cx = L + slot * i + slot / 2;
          return (
            <g key={d.month} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <rect x={cx - slot / 2} y={T} width={slot} height={H - T - B} fill="transparent" />
              <rect x={cx - bw - 2} y={y(d.credit)} width={bw} height={y(0) - y(d.credit)} className="bar-in" rx={Math.min(7, bw / 3)} />
              <rect x={cx + 2} y={y(d.debit)} width={bw} height={y(0) - y(d.debit)} className="bar-out" rx={Math.min(7, bw / 3)} />
              <text x={cx} y={H - 8} className="axis" textAnchor="middle">
                {d.label}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption className="legend">
        {h ? (
          <>
            <strong>{h.label}</strong>
            <span className="in">In {formatINR(h.credit)}</span>
            <span className="out">Out {formatINR(h.debit)}</span>
            <span>Net {formatINR(h.net)}</span>
          </>
        ) : (
          <>
            <span className="muted">Hover a month for its totals</span>
          </>
        )}
      </figcaption>
      {data.length <= 12 && (
        <ul className="month-nets" aria-label="Kept or overspent each month">
          {data.map((d) => (
            <li key={d.month}>
              <b>{d.label}</b>
              <span className={d.net >= 0 ? 'in' : 'out'}>
                {d.net >= 0 ? '+' : '−'}
                {formatINR(Math.abs(d.net), { decimals: false })}
              </span>
            </li>
          ))}
        </ul>
      )}
    </figure>
  );
}

export function BalanceLine({ data, running }: { data: { date: string; balance: number }[]; running: boolean }) {
  const [hover, setHover] = useState<number | null>(null);
  if (data.length < 2) return <p className="muted">Not enough dated balances to draw a trend.</p>;
  const W = 640, H = 220, L = 52, B = 24, T = 12;
  const vals = data.map((d) => d.balance);
  const lo = Math.min(0, ...vals), hi = niceMax(Math.max(...vals));
  const t0 = Date.parse(data[0].date), t1 = Date.parse(data[data.length - 1].date) || t0 + 1;
  const x = (d: string) => L + ((Date.parse(d) - t0) / Math.max(t1 - t0, 1)) * (W - L - 8);
  const y = (v: number) => T + (H - T - B) * (1 - (v - lo) / (hi - lo || 1));
  const path = data.map((d, i) => `${i ? 'L' : 'M'}${x(d.date).toFixed(1)},${y(d.balance).toFixed(1)}`).join('');
  const area = `${path}L${x(data[data.length - 1].date)},${y(lo)}L${x(data[0].date)},${y(lo)}Z`;
  const h = hover != null ? data[hover] : null;

  return (
    <figure className="chart">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={running ? 'Running net over time' : 'Account balance over time'}
        onMouseMove={(e) => {
          const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
          const px = ((e.clientX - r.left) / r.width) * W;
          let best = 0;
          data.forEach((d, i) => Math.abs(x(d.date) - px) < Math.abs(x(data[best].date) - px) && (best = i));
          setHover(best);
        }}
        onMouseLeave={() => setHover(null)}
      >
        {[0, 0.5, 1].map((f) => {
          const v = lo + (hi - lo) * f;
          return (
            <g key={f}>
              <line x1={L} x2={W} y1={y(v)} y2={y(v)} className="grid" />
              <text x={L - 8} y={y(v) + 4} className="axis" textAnchor="end">
                {formatINRCompact(v)}
              </text>
            </g>
          );
        })}
        <path d={area} className="area" />
        <path d={path} className="line" />
        {h && <circle cx={x(h.date)} cy={y(h.balance)} r="4.5" className="dot" />}
        <text x={L} y={H - 6} className="axis">
          {formatDate(data[0].date)}
        </text>
        <text x={W - 8} y={H - 6} className="axis" textAnchor="end">
          {formatDate(data[data.length - 1].date)}
        </text>
      </svg>
      <figcaption className="legend">
        {h ? (
          <>
            <strong>{formatDate(h.date)}</strong>
            <span>{formatINR(h.balance)}</span>
          </>
        ) : (
          <span className="muted">{running ? 'Running total of money in minus money out' : 'End-of-day balance'}</span>
        )}
      </figcaption>
    </figure>
  );
}

export function RankBars({
  rows, onPick, active,
}: { rows: { label: string; value: number; sub?: string; color?: string }[]; onPick?: (label: string) => void; active?: string }) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <ul className="rank">
      {rows.map((r) => (
        <li key={r.label} className={active === r.label ? 'on' : active ? 'dim' : ''}>
          <button
            className="rank-btn"
            disabled={!onPick}
            onClick={() => onPick?.(r.label)}
            aria-pressed={active === r.label}
            title={onPick ? `Show ${r.label} transactions` : undefined}
          >
            <div className="rank-head">
              <span className="name">{r.label}</span>
              <span className="amt">{formatINR(r.value, { decimals: false })}</span>
            </div>
            <div className="rank-track">
              <div className="rank-fill" style={{ width: `${(r.value / max) * 100}%`, background: r.color }} />
            </div>
            {r.sub && <span className="muted small">{r.sub}</span>}
          </button>
        </li>
      ))}
    </ul>
  );
}

function DeltaBadge({ d, label, show }: { d?: Delta; label?: string; show: boolean }) {
  if (!show) return null;
  if (!d || d.pct === null) return <span className="delta new" title={`Nothing spent in ${label}`}>new</span>;
  const up = d.pct > 0;
  const flat = Math.abs(d.pct) < 0.5;
  return (
    <span
      className={`delta ${flat ? 'flat' : up ? 'up' : 'down'}`}
      title={`${formatINR(d.prev, { decimals: false })} in ${label}`}
    >
      {flat ? '–' : up ? '▲' : '▼'} {flat ? '0' : Math.abs(Math.round(d.pct))}%
    </span>
  );
}
