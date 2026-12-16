export type TxnType = 'credit' | 'debit';

export interface Transaction {
  /** Stable id derived from the row contents. */
  id: string;
  /** ISO date, yyyy-mm-dd. */
  date: string;
  /** Narration as printed on the statement (whitespace collapsed). */
  description: string;
  /** Short counterparty / merchant name derived from the narration. */
  merchant: string;
  /** Always positive. Use `type` for direction. */
  amount: number;
  type: TxnType;
  /** Running balance after this transaction, when the statement has one. */
  balance?: number;
  category: string;
  /** Payment rail detected from the narration (UPI, NEFT, ATM, CARD...). */
  mode: string;
  /** File the row came from. */
  source?: string;
}

/** What a loan statement tells us. It is a schedule, not an account, so it adds no transactions. */
export interface LoanSummary {
  /** "Auto Loan", "Personal Loan"... */
  product: string;
  lender?: string;
  /** Last four characters of the loan account number. */
  accountSuffix?: string;
  emi?: number;
  financed?: number;
  tenureMonths?: number;
  /** Annual interest rate, in percent. */
  rate?: number;
  /** Date of the last instalment, ISO. */
  endDate?: string;
  statementStart?: string;
  statementEnd?: string;
  /** Principal still owed at the end of the statement period. */
  outstanding?: number;
  principalPaid?: number;
  interestPaid?: number;
  /** Instalments due and not yet paid. */
  overdue?: number;
}

export interface ParseResult {
  transactions: Transaction[];
  openingBalance?: number;
  closingBalance?: number;
  /** Human-readable notes about anything the parser had to guess. */
  warnings: string[];
  /** Bank name if it could be recognised from the text. */
  bank?: string;
  /** Set when the file is a loan statement; `transactions` is then empty. */
  loan?: LoanSummary;
}

/** A positioned piece of text, as produced by pdf.js `getTextContent()`. */
export interface PdfTextItem {
  str: string;
  /** Left edge in PDF units. */
  x: number;
  /** Baseline in PDF units (origin bottom-left, so larger = higher on page). */
  y: number;
  /** Width in PDF units. */
  w: number;
  page: number;
}

export type Cell = string | number | boolean | Date | null | undefined;
