import { useRef, useState } from 'react';

export interface Pending {
  file: File;
  incorrect: boolean;
}

interface Props {
  busy: boolean;
  pending: Pending[];
  warnings: string[];
  statements: { name: string; count: number; bank?: string; loan?: boolean }[];
  onFiles: (files: File[], password?: string) => void;
  onCancelPassword: () => void;
  onRemove: (name: string) => void;
}

export function Upload({ busy, pending, warnings, statements, onFiles, onCancelPassword, onRemove }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [password, setPassword] = useState('');
  const locked = pending[0];

  return (
    <section className="upload">
      <div className="upload-copy">
        <h1>See where your money went.</h1>
        <p>
          Drop in a bank statement and get a month-by-month picture of what came in, what went out, and which payments
          repeat. Works with PDF, CSV and Excel statements from SBI, HDFC, ICICI, Axis, Kotak and most other banks.
        </p>
      </div>

      <div
        className={`passbook ${over ? 'over' : ''}`}
        onDragOver={(e) => (e.preventDefault(), setOver(true))}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          const files = [...e.dataTransfer.files];
          if (files.length) onFiles(files);
        }}
      >
        <div className="passbook-rows" aria-hidden="true">
          <span>01 Apr</span><span>Salary</span><span className="cr">+85,000.00</span>
          <span>03 Apr</span><span>House rent</span><span className="dr">−22,000.00</span>
          <span>04 Apr</span><span>Swiggy</span><span className="dr">−408.00</span>
        </div>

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
              <input
                id="pdf-pass"
                type="password"
                autoFocus
                autoComplete="off"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button className="btn primary" disabled={!password || busy}>
                Open file
              </button>
              <button type="button" className="btn ghost" onClick={onCancelPassword}>
                Skip
              </button>
            </div>
          </form>
        ) : (
          <div className="drop">
            <button className="btn primary big" onClick={() => input.current?.click()} disabled={busy}>
              {busy ? 'Reading statement…' : 'Choose statement'}
            </button>
            <p>or drop PDF, CSV or Excel files here. You can add several months at once.</p>
          </div>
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

      {warnings.length > 0 && (
        <ul className="notes" role="status">
          {warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      )}

      {statements.length > 0 && (
        <div className="loaded">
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
        </div>
      )}

      <p className="howto">
        Tip: a statement downloaded from net banking works best. Scanned or photographed statements have no text to
        read, so use the PDF, CSV or Excel download instead.
      </p>
    </section>
  );
}
