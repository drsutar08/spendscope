import type { LoanSummary } from './types';
import { parseDate } from './utils';

const num = (m: RegExpMatchArray | null): number | undefined => (m ? Number(m[1].replace(/,/g, '')) : undefined);
const date = (m: RegExpMatchArray | null): string | undefined => (m ? (parseDate(m[1]) ?? undefined) : undefined);

const title = (s: string) =>
  s
    .toLowerCase()
    .replace(/\b[a-z]/g, (c) => c.toUpperCase())
    .replace(/\bHdfc\b/g, 'HDFC')
    .replace(/\bLtd\b/g, '')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Loan statements (an EMI schedule with "Due for Instalment" / "Payment Received" lines and a
 * summary block) are not account statements. Returns the summary, or null for anything else.
 * `lines` are the visual lines of the PDF, top to bottom.
 */
export function parseLoanStatement(lines: string[]): LoanSummary | null {
  const text = lines.join(' ').replace(/\s+/g, ' ');
  const looksLikeLoan = /loan account no/i.test(text) && /(due for instal+ment|emi amount|amount financed)/i.test(text);
  if (!looksLikeLoan) return null;

  const product = text.match(/Product:\s*([A-Za-z][A-Za-z &]*?)(?=\s+(?:Amount|EMI|Total|Rate|Loan|Model|Branch)\b|$)/);
  const financier = text.match(/Name of Financier:?\s*([A-Za-z][A-Za-z &.]*?)(?=\s+(?:UCIC|Loan|Statement)\b|$)/i);
  const account = text.match(/Loan Account No:?\s*([A-Za-z0-9]+)/i);
  const period = text.match(/Statement Period:\s*(\d{2}\/\d{2}\/\d{4})\s*to\s*(\d{2}\/\d{2}\/\d{4})/i);

  const loan: LoanSummary = {
    product: product ? title(product[1]) : 'Loan',
    lender: financier ? title(financier[1]) : undefined,
    accountSuffix: account ? account[1].slice(-4) : undefined,
    emi: num(text.match(/EMI Amount\s*\(Rs\.?\)\s*:?\s*([\d,]+\.\d{2})/i)),
    financed: num(text.match(/Amount Financed:?\s*([\d,]+\.\d{2})/i)),
    tenureMonths: num(text.match(/Total Tenure:?\s*(\d+)/i)),
    rate: num(text.match(/Rate Of interest applied from[^:]*:\s*(\d{1,2}(?:\.\d+)?)/i)),
    endDate: date(text.match(/Installment End Date:?\s*(\d{2}\/\d{2}\/\d{4})/i)),
    statementStart: period ? (parseDate(period[1]) ?? undefined) : undefined,
    statementEnd: period ? (parseDate(period[2]) ?? undefined) : undefined,
    outstanding: num(text.match(/Bal(?:ance)? Prin(?:cipal)? O\/S at the end of statement period\s*\(Rs\.?\)\s*:?\s*([\d,]+\.\d{2})/i)),
    principalPaid: num(text.match(/Principal paid during statement period\s*\(Rs\.?\)\s*:?\s*([\d,]+\.\d{2})/i)),
    interestPaid: num(text.match(/Interest paid during statement period\s*\(Rs\.?\)\s*:?\s*([\d,]+\.\d{2})/i)),
    overdue: num(text.match(/Total Payments Overdue\s*\(Rs\.?\)\s*:?\s*([\d,]+\.\d{2})/i)),
  };
  return loan;
}
