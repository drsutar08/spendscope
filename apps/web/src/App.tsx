import { useEffect, useMemo, useState } from 'react';
import { applyCategoryOverrides, mergeTransactions } from '@bsa/core';
import { Upload, type Pending } from './components/Upload';
import { Dashboard } from './components/Dashboard';
import { readStatement, PasswordRequiredError } from './lib/readFile';
import { clear, load, save, type Saved } from './lib/storage';

export default function App() {
  const [saved, setSaved] = useState<Saved>(() => load());
  const [pending, setPending] = useState<Pending[]>([]);
  const [busy, setBusy] = useState(false);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [adding, setAdding] = useState(false);

  useEffect(() => save(saved), [saved]);

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return localStorage.getItem('bsa:theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });
  const [hide, setHide] = useState(() => {
    try {
      return localStorage.getItem('bsa:hide') === '1';
    } catch {
      return false;
    }
  });
  useEffect(() => {
    document.documentElement.dataset.hide = hide ? 'true' : 'false';
    try {
      localStorage.setItem('bsa:hide', hide ? '1' : '0');
    } catch {
      /* ignore */
    }
  }, [hide]);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem('bsa:theme', theme);
    } catch {
      /* ignore */
    }
  }, [theme]);

  const transactions = useMemo(
    () => applyCategoryOverrides(mergeTransactions(saved.statements.map((s) => s.transactions)), saved.overrides),
    [saved],
  );
  // Loan statements add a Loans card but are not accounts: keep them out of the account list and the opening balance.
  const accounts = saved.statements.filter((s) => !s.loan);
  const loans = saved.statements.flatMap((s) => (s.loan ? [s.loan] : []));
  const opening = accounts.length === 1 ? accounts[0].openingBalance : undefined;

  async function handleFiles(files: File[], password?: string) {
    setBusy(true);
    const notes: string[] = [];
    const locked: Pending[] = [];
    for (const file of files) {
      try {
        const r = await readStatement(file, password);
        r.warnings.forEach((w) => notes.push(`${file.name}: ${w}`));
        if (r.transactions.length || r.loan) {
          setSaved((s) => ({
            ...s,
            statements: [
              ...s.statements.filter((x) => x.name !== file.name),
              { name: file.name, transactions: r.transactions, openingBalance: r.openingBalance, bank: r.bank, loan: r.loan },
            ],
          }));
          setAdding(false);
        }
      } catch (e) {
        if (e instanceof PasswordRequiredError) locked.push({ file, incorrect: e.incorrect });
        else notes.push(`${file.name}: ${(e as Error).message}`);
      }
    }
    setPending(locked);
    setWarnings(notes);
    setBusy(false);
  }

  function setCategory(id: string, merchant: string, category: string, allFromMerchant: boolean) {
    setSaved((s) => ({
      ...s,
      overrides: allFromMerchant
        ? { byId: s.overrides.byId, byMerchant: { ...s.overrides.byMerchant, [merchant]: category } }
        : { byId: { ...s.overrides.byId, [id]: category }, byMerchant: s.overrides.byMerchant },
    }));
  }

  function removeStatement(name: string) {
    setSaved((s) => ({ ...s, statements: s.statements.filter((x) => x.name !== name) }));
  }

  function reset() {
    clear();
    setSaved({ statements: [], overrides: { byId: {}, byMerchant: {} } });
    setWarnings([]);
  }

  const hasData = transactions.length > 0;

  return (
    <>
    <div className="app">
      <header className="topbar">
        <a className="brand" href={import.meta.env.BASE_URL} onClick={(e) => (e.preventDefault(), setAdding(false))}>
          <img src={`${import.meta.env.BASE_URL}favicon.svg`} width="34" height="34" alt="" className="brand-logo" />
          ClearStatement
        </a>
        <span className="privacy" title="Your statement is read on this device and never uploaded.">
          On-device only
        </span>
        <nav className="topbar-actions" aria-label="Main">
          {!hasData && (
            <>
              <a className="nav-link" href="#features">
                Features
              </a>
              <a className="nav-link" href="#privacy">
                Privacy
              </a>
            </>
          )}
          {hasData && (
            <button
              className={`btn ghost theme-toggle${hide ? ' active' : ''}`}
              onClick={() => setHide((h) => !h)}
              aria-pressed={hide}
              aria-label={hide ? 'Show amounts' : 'Hide amounts'}
              title={hide ? 'Show amounts' : 'Hide amounts (for screen sharing)'}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
                <circle cx="12" cy="12" r="3" />
                {hide && <path d="M3 3l18 18" />}
              </svg>
            </button>
          )}
          <button
            className="btn ghost theme-toggle"
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
          >
            {theme === 'dark' ? (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
              </svg>
            )}
          </button>
          {hasData ? (
            <>
              <button className="btn ghost danger" onClick={reset}>
                Clear data
              </button>
              <button className={`btn ${adding ? 'ghost' : 'primary'}`} onClick={() => setAdding((a) => !a)}>
                {adding ? 'Back to analysis' : '+ Add statement'}
              </button>
            </>
          ) : (
            <button className="btn primary" onClick={() => document.getElementById('choose')?.click()} disabled={busy}>
              Analyse a statement
            </button>
          )}
        </nav>
      </header>

      <main>
        {!hasData || adding ? (
          <Upload
            intro={!hasData}
            busy={busy}
            pending={pending}
            warnings={warnings}
            onFiles={handleFiles}
            onCancelPassword={() => setPending([])}
            statements={saved.statements.map((s) => ({ name: s.name, count: s.transactions.length, bank: s.bank, loan: !!s.loan }))}
            onRemove={removeStatement}
          />
        ) : (
          <Dashboard
            openingBalance={opening}
            transactions={transactions}
            statements={accounts.map((s) => ({ name: s.name, bank: s.bank }))}
            loans={loans}
            warnings={warnings}
            onCategory={setCategory}
          />
        )}
      </main>

    </div>
      <footer className="site-footer no-print">
        <span>ClearStatement reads statements on this device. Nothing is uploaded.</span>
        <nav aria-label="About">
          <a href={`${import.meta.env.BASE_URL}privacy.html`}>Privacy policy</a>
          <a href={`${import.meta.env.BASE_URL}terms.html`}>Terms</a>
          <a href="https://github.com/drsutar08/spendscope" rel="noopener">
            Source on GitHub
          </a>
        </nav>
      </footer>
    </>
  );
}
