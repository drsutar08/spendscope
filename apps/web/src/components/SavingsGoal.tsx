import { useEffect, useState } from 'react';
import { formatINR, type MonthTotal } from '@bsa/core';

const KEY = 'bsa:goal';
const read = () => {
  try {
    return Number(localStorage.getItem(KEY)) || 0;
  } catch {
    return 0;
  }
};

/** A monthly "money kept" target. Kept = money in minus money out for that month. */
export function SavingsGoal({ monthly }: { monthly: MonthTotal[] }) {
  const [goal, setGoal] = useState(read);
  const [draft, setDraft] = useState(() => (read() ? String(read()) : ''));
  const [editing, setEditing] = useState(() => !read());
  useEffect(() => {
    try {
      goal ? localStorage.setItem(KEY, String(goal)) : localStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
  }, [goal]);

  const value = Number(draft.replace(/,/g, ''));
  const save = () => {
    if (value > 0) {
      setGoal(Math.round(value));
      setEditing(false);
    }
  };
  const hit = goal ? monthly.filter((m) => m.net >= goal).length : 0;
  const totalKept = monthly.reduce((a, m) => a + m.net, 0);
  const avgKept = monthly.length ? totalKept / monthly.length : 0;

  return (
    <section className="block goal">
      <div className="goal-head">
        <div>
          <h2>Savings goal</h2>
          <p className="muted small">
            {goal
              ? `Target: keep ${formatINR(goal, { decimals: false })} a month. Hit in ${hit} of ${monthly.length} month${monthly.length > 1 ? 's' : ''}.`
              : 'Set how much you want to keep each month (money in minus money out).'}
          </p>
        </div>
        {goal > 0 && !editing && (
          <button className="btn ghost small" onClick={() => (setDraft(String(goal)), setEditing(true))}>
            Change goal
          </button>
        )}
      </div>

      {editing && (
        <form
          className="budget-add goal-form"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <input inputMode="numeric" placeholder="Monthly goal (₹)" value={draft} onChange={(e) => setDraft(e.target.value.replace(/[^\d,]/g, ''))} aria-label="Monthly savings goal" />
          <button className="btn primary" disabled={!(value > 0)}>
            Save goal
          </button>
          {goal > 0 && (
            <>
              <button type="button" className="btn ghost" onClick={() => setEditing(false)}>
                Cancel
              </button>
              <button type="button" className="btn ghost danger" onClick={() => (setGoal(0), setDraft(''), setEditing(true))}>
                Remove goal
              </button>
            </>
          )}
        </form>
      )}

      {goal > 0 && (
        <>
          <ul className="goal-list">
            {monthly.map((m) => {
              const ratio = m.net / goal;
              const ok = m.net >= goal;
              return (
                <li key={m.month}>
                  <span className="goal-month">{m.label}</span>
                  <div className="budget-track" role="progressbar" aria-valuenow={Math.max(0, Math.min(100, Math.round(ratio * 100)))} aria-valuemin={0} aria-valuemax={100} aria-label={`${m.label} goal progress`}>
                    <div className={`budget-fill ${ok ? 'ok' : m.net < 0 ? 'over' : 'warn'}`} style={{ width: `${Math.max(0, Math.min(100, ratio * 100))}%` }} />
                  </div>
                  <span className={`goal-kept ${m.net < 0 ? 'out' : ok ? 'in' : ''}`}>
                    {m.net < 0 ? '-' : ''}
                    {formatINR(Math.abs(m.net), { decimals: false })}
                  </span>
                  <span className="muted small goal-note">{ok ? 'Goal met' : m.net < 0 ? 'Spent more than came in' : `${formatINR(goal - m.net, { decimals: false })} short`}</span>
                </li>
              );
            })}
          </ul>
          <p className="small muted goal-foot">
            On average you keep {avgKept < 0 ? '-' : ''}
            {formatINR(Math.abs(avgKept), { decimals: false })} a month
            {avgKept < goal ? `, ${formatINR(goal - avgKept, { decimals: false })} below your goal.` : ', at or above your goal.'}
          </p>
        </>
      )}
    </section>
  );
}
