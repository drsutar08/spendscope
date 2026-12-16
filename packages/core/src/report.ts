import type { Analysis } from './analytics';
import type { Transaction } from './types';
import { formatDate } from './utils';

export type ReportCell = string | number | undefined;

export interface ReportSheet {
  name: string;
  rows: ReportCell[][];
  /** Column widths in characters. */
  widths: number[];
}

/** The sheets of the Excel report as plain data, so web and mobile can write the file their own way. */
export function reportSheets(a: Analysis, txns: Transaction[], period: string): ReportSheet[] {
  const s = a.summary;
  return [
    {
      name: 'Summary',
      widths: [26, 40],
      rows: [
        ['ClearStatement summary'],
        ['Period', period],
        ['From', s.startDate ? formatDate(s.startDate) : ''],
        ['To', s.endDate ? formatDate(s.endDate) : ''],
        ['Transactions', s.count],
        [],
        ['Money in', s.totalCredit],
        ['Money out', s.totalDebit],
        ['Net', s.net],
        ['Average spend a month', s.avgMonthlySpend],
        ['Average income a month', s.avgMonthlyIncome],
        ['Kept of income', s.savingsRate == null ? '' : `${Math.round(s.savingsRate * 100)}%`],
        ['Opening balance', s.openingBalance],
        ['Closing balance', s.closingBalance],
        [],
        ['Insights'],
        ...a.insights.map((t) => [t]),
      ],
    },
    {
      name: 'Categories',
      widths: [28, 14, 10, 14],
      rows: [['Category', 'Spent', 'Share', 'Transactions'], ...a.spendingByCategory.map((c) => [c.category, c.total, `${Math.round(c.share * 100)}%`, c.count])],
    },
    {
      name: 'Months',
      widths: [14, 14, 14, 14],
      rows: [['Month', 'Money in', 'Money out', 'Net'], ...a.monthly.map((m) => [m.label, m.credit, m.debit, m.net])],
    },
    {
      name: 'Merchants',
      widths: [30, 26, 14, 10],
      rows: [['Merchant', 'Category', 'Total', 'Payments'], ...a.topMerchants.map((m) => [m.merchant, m.category, m.total, m.count])],
    },
    {
      name: 'Recurring',
      widths: [28, 26, 10, 16, 8, 14],
      rows: [
        ['Merchant', 'Category', 'Type', 'Average amount', 'Times', 'Last seen'],
        ...a.recurring.map((r) => [r.merchant, r.category, r.type === 'credit' ? 'Income' : 'Payment', r.averageAmount, r.occurrences, formatDate(r.lastDate)]),
      ],
    },
    {
      name: 'Transactions',
      widths: [12, 56, 24, 24, 10, 12, 12, 14],
      rows: [
        ['Date', 'Description', 'Merchant', 'Category', 'Mode', 'Debit', 'Credit', 'Balance'],
        ...[...txns]
          .sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0))
          .map((t) => [t.date, t.description, t.merchant, t.category, t.mode, t.type === 'debit' ? t.amount : undefined, t.type === 'credit' ? t.amount : undefined, t.balance]),
      ],
    },
  ];
}
