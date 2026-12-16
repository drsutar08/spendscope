/** Category colours shared by web and mobile. Tuned to the Clarity look (indigo, orange, teal); mid-tones that read on light and dark. */
const COLORS: Record<string, string> = {
  Salary: '#0B6B58',
  Interest: '#2E9A7E',
  'Refunds & Cashback': '#7CCFB4',
  'Food & Dining': '#E8590C',
  Groceries: '#FB9A5B',
  Shopping: '#0E9F7E',
  Transport: '#2F80C9',
  Fuel: '#7C5CD6',
  Travel: '#1E9BB0',
  'Bills & Utilities': '#D4A017',
  'Mobile & Internet': '#5C9E3F',
  'Subscriptions & Entertainment': '#C2410C',
  Health: '#DC4C64',
  Education: '#4F6BDB',
  Rent: '#3730A3',
  'EMI & Loans': '#6366F1',
  'Credit Card Payment': '#9D5BB8',
  Insurance: '#3F8A8C',
  Investments: '#A5B4FC',
  Taxes: '#8B7355',
  'Cash Withdrawal': '#5FC4A8',
  'Bank Charges': '#B4460A',
  Transfers: '#8792A6',
  Other: '#B6BCCB',
};

export function categoryColor(category: string): string {
  if (COLORS[category]) return COLORS[category];
  let h = 0;
  for (let i = 0; i < category.length; i++) h = (h * 31 + category.charCodeAt(i)) % 360;
  return `hsl(${h}, 45%, 50%)`;
}
