import { useRef, useState, type ReactNode } from 'react';
import { categoryColor } from '@bsa/core';

export interface Pending {
  file: File;
  incorrect: boolean;
}

interface Props {
  /** True on the home page (nothing loaded yet): shows the sample, features and privacy sections too. */
  intro: boolean;
  busy: boolean;
  pending: Pending[];
  warnings: string[];
  statements: { name: string; count: number; bank?: string; loan?: boolean }[];
  onFiles: (files: File[], password?: string) => void;
  onCancelPassword: () => void;
  onRemove: (name: string) => void;
}

const TIP = 'Tip: a statement downloaded from net banking works best. Scanned or photographed statements have no text to read, so use the PDF, CSV or Excel download instead.';

const BANKS = ['SBI', 'HDFC', 'ICICI', 'Axis', 'Kotak', 'and most other banks'];

const icon = (d: ReactNode) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {d}
  </svg>
);

const FEATURES: { title: string; text: string; icon: ReactNode }[] = [
  { title: 'Where it went', text: 'Spending by category. Pick one to see its payments, or change a category for good.', icon: icon(<><circle cx="12" cy="12" r="8" /><path d="M12 4v8l6 4" /></>) },
  { title: 'Month by month', text: 'In against out for every month, plus your balance over time.', icon: icon(<path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />) },
  { title: 'What repeats', text: 'Rent, EMIs, SIPs and subscriptions, found and totalled for you.', icon: icon(<><path d="M17 2l4 4-4 4" /><path d="M3 11V9a3 3 0 0 1 3-3h15" /><path d="M7 22l-4-4 4-4" /><path d="M21 13v2a3 3 0 0 1-3 3H3" /></>) },
  { title: 'Budgets and goals', text: 'Monthly limits per category and a target for what you keep.', icon: icon(<><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="4" /></>) },
  { title: 'Unusual payments', text: 'Duplicate charges and large one-offs, flagged.', icon: icon(<><path d="M12 3 2 20h20z" /><path d="M12 10v4M12 17h.01" /></>) },
  { title: 'Export', text: 'Transactions as CSV, or a full summary as Excel or PDF.', icon: icon(<path d="M12 3v12M7 10l5 5 5-5M4 21h16" />) },
];

// From the bundled HDFC sample statement (samples/), so the preview shows real output of the app.
const SAMPLE_SPLIT = [
  ['Rent', 26.6],
  ['EMI & Loans', 18.9],
  ['Food & Dining', 12],
  ['Groceries', 11.1],
  ['Shopping', 10.1],
  ['Other', 21.3],
] as const;

export function Upload({ intro, busy, pending, warnings, statements, onFiles, onCancelPassword, onRemove }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [password, setPassword] = useState('');
  const locked = pending[0];

  const picker = (
    <div
      className={`dropzone${over ? ' over' : ''}`}
      onDragOver={(e) => (e.preventDefault(), setOver(true))}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const files = [...e.dataTransfer.files];
        if (files.length) onFiles(files);
      }}
    >
      {locked ? (
        <form
          className="password"
          onSubmit={(e) => {
            e.preventDefault();
            onFiles([locked.file], password);
            setPassword('');
          }}
        >
          <label htmlFor="pdf-pass">
            <strong>{locked.file.name}</strong> is password protected.
            {locked.incorrect ? ' That password did not open it; try again.' : ' Banks often use your date of birth or customer ID.'}
          </label>
          <div className="row">
            <input id="pdf-pass" type="password" autoFocus autoComplete="off" value={password} onChange={(e) => setPassword(e.target.value)} />
            <button className="btn primary" disabled={!password || busy}>
              Open file
            </button>
            <button type="button" className="btn ghost" onClick={onCancelPassword}>
              Skip
            </button>
          </div>
        </form>
      ) : (
        <>
          <svg className="dropzone-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
            <path d="M14 3v5h5" />
            <path d="M12 17v-6M9.5 13.5 12 11l2.5 2.5" />
          </svg>
          <button id="choose" className="btn primary big" onClick={() => input.current?.click()} disabled={busy}>
            {busy ? 'Reading statement…' : 'Choose statement'}
          </button>
          <p>or drop PDF, CSV or Excel files here · several months at once</p>
        </>
      )}
      <input
        ref={input}
        type="file"
        hidden
        multiple
        accept=".pdf,.csv,.txt,.xls,.xlsx,application/pdf,text/csv"
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = '';
          if (files.length) onFiles(files);
        }}
      />
    </div>
  );

  const notes = warnings.length > 0 && (
    <ul className="notes" role="status">
      {warnings.map((w) => (
        <li key={w}>{w}</li>
      ))}
    </ul>
  );

  const loaded = statements.length > 0 && (
    <section className="card loaded">
      <h2>Statements in this analysis</h2>
      <ul>
        {statements.map((s) => (
          <li key={s.name}>
            <span>
              {s.name}
              {s.bank ? `, ${s.bank}` : ''}
            </span>
            <span className="muted">{s.loan ? 'Loan statement' : `${s.count} transactions`}</span>
            <button className="btn ghost danger small" onClick={() => onRemove(s.name)}>
              Remove
            </button>
          </li>
        ))}
      </ul>
    </section>
  );

  if (!intro)
    return (
      <div className="home">
        <section className="card home-main compact">
          <h1>Add statements</h1>
          <p className="lead">Add more months, or another account. Rows that appear in two statements are kept once.</p>
          {picker}
          <p className="howto">{TIP}</p>
        </section>
        {notes}
        {loaded}
      </div>
    );

  return (
    <div className="home">
      <div className="home-hero">
        <section className="card home-main">
          <span className="pill">Free · no sign-up · nothing uploaded</span>
          <h1>See where your money went.</h1>
          <p className="lead">
            Drop in a bank statement. In seconds you see what came in, what went out, and which payments repeat, all
            worked out on your device.
          </p>
          {picker}
          <p className="howto">{TIP}</p>
          <ul className="banks" aria-label="Works with">
            {BANKS.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        </section>

        <aside className="sample" aria-label="Example results from a sample statement">
          <span className="sample-label">What you will see · sample statement</span>
          <p className="sample-head">
            <span className="in">₹2,61,687</span> in,
            <br />
            <span className="out">₹2,98,342</span> out.
          </p>
          <div className="sample-tile">
            <div className="k">Where it went</div>
            <div className="sample-bar" aria-hidden="true">
              {SAMPLE_SPLIT.map(([c, pct]) => (
                <div key={c} style={{ width: `${pct}%`, background: c === 'Other' ? '#4B5563' : categoryColor(c) }} />
              ))}
            </div>
            <div className="sample-keys">
              <span>Rent 27%</span>
              <span>EMI 19%</span>
              <span>Food 12%</span>
              <span>Groceries 11%</span>
            </div>
          </div>
          <div className="sample-pair">
            <div className="sample-tile">
              <div className="k">Repeats monthly</div>
              <div className="v">₹53,062</div>
              <div className="k">rent, EMI, SIP, bills</div>
            </div>
            <div className="sample-tile">
              <div className="k">Best month</div>
              <div className="v in">May</div>
              <div className="k">kept ₹12,768</div>
            </div>
          </div>
          <p className="sample-note">
            <b>June spending was 32% higher than May.</b>
          </p>
        </aside>
      </div>

      {notes}
      {loaded}

      <section id="features" className="card features">
        <h2>Everything a statement can tell you</h2>
        <ul className="feature-grid">
          {FEATURES.map((f) => (
            <li key={f.title}>
              {f.icon}
              <h3>{f.title}</h3>
              <p>{f.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section id="privacy" className="privacy-grid" aria-label="Privacy">
        <div>
          <h2>Private by design</h2>
          <p>There is no server. Your statement never leaves this device.</p>
        </div>
        <div>
          <h3>No account, no tracking</h3>
          <p>No sign-up, ads, analytics or cookies.</p>
        </div>
        <div>
          <h3>Encrypted when saved</h3>
          <p>Kept on this device with a key only it holds.</p>
        </div>
        <div>
          <h3>Locked PDFs too</h3>
          <p>Enter the password once to open it. It is never saved.</p>
        </div>
      </section>
    </div>
  );
}
