import { formatDate, formatINR, type LoanSummary } from '@bsa/core';

/** What each loan statement says. The EMIs themselves are counted once, from the bank account. */
export function Loans({ loans }: { loans: LoanSummary[] }) {
  if (!loans.length) return null;
  const owed = loans.reduce((a, l) => a + (l.outstanding ?? 0), 0);
  const emis = loans.reduce((a, l) => a + (l.emi ?? 0), 0);

  return (
    <section className="block loans">
      <h2>Loans</h2>
      <p className="muted">
        From your loan statements. Their EMIs are counted once, from your bank account.
      </p>
      <div className="loan-total">
        <div>
          <span className="muted small">Principal still owed</span>
          <strong>{formatINR(owed, { decimals: false })}</strong>
        </div>
        <div>
          <span className="muted small">EMIs each month</span>
          <strong>{formatINR(emis, { decimals: false })}</strong>
        </div>
      </div>

      <ul className="loan-list">
        {loans.map((l) => {
          const repaid = l.financed && l.outstanding != null ? Math.max(0, Math.min(1, 1 - l.outstanding / l.financed)) : null;
          return (
            <li key={`${l.product}${l.accountSuffix}`}>
              <div className="loan-head">
                <div>
                  <b>{l.product}</b>
                  <span className="muted small">
                    {l.lender ?? 'Lender'}
                    {l.accountSuffix ? `, account ending ${l.accountSuffix}` : ''}
                  </span>
                </div>
                {l.outstanding != null && (
                  <div className="loan-owed">
                    {formatINR(l.outstanding, { decimals: false })}
                    <span className="muted small">still owed</span>
                  </div>
                )}
              </div>

              {repaid != null && (
                <>
                  <div className="budget-track" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(repaid * 100)} aria-label={`${l.product} repaid`}>
                    <div className="budget-fill ok" style={{ width: `${repaid * 100}%` }} />
                  </div>
                  <p className="muted small">
                    {Math.round(repaid * 100)}% of {formatINR(l.financed!, { decimals: false })} repaid
                  </p>
                </>
              )}

              <dl className="loan-facts">
                {l.emi != null && (
                  <div>
                    <dt>EMI</dt>
                    <dd>{formatINR(l.emi, { decimals: false })}</dd>
                  </div>
                )}
                {l.rate != null && (
                  <div>
                    <dt>Interest rate</dt>
                    <dd>{l.rate}%</dd>
                  </div>
                )}
                {l.endDate && (
                  <div>
                    <dt>Last EMI</dt>
                    <dd>{formatDate(l.endDate).slice(3)}</dd>
                  </div>
                )}
                {l.principalPaid != null && l.interestPaid != null && (
                  <div>
                    <dt>Paid in this statement</dt>
                    <dd>
                      {formatINR(l.principalPaid, { decimals: false })} principal, {formatINR(l.interestPaid, { decimals: false })} interest
                    </dd>
                  </div>
                )}
              </dl>
              {!!l.overdue && <p className="loan-due">{formatINR(l.overdue, { decimals: false })} was due and not yet paid when this statement was issued.</p>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
