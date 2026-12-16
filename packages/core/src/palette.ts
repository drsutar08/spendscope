/** Category colours shared by web and mobile. Mid-tones that read on light and dark. */
const COLORS: Record<string, string> = {
  Salary: '#1E7A55',
  Interest: '#3E9C74',
  'Refunds & Cashback': '#5FB08E',
  'Food & Dining': '#D2693C',
  Groceries: '#8FA43A',
  Shopping: '#C04F86',
  Transport: '#3A7FC1',
  Fuel: '#7A5BC7',
  Travel: '#2A9DA8',
  'Bills & Utilities': '#C9A227',
  'Mobile & Internet': '#5A8F3C',
  'Subscriptions & Entertainment': '#B5476B',
  Health: '#D9534F',
  Education: '#4E6CD0',
  Rent: '#8C5A3C',
  'EMI & Loans': '#6B4E9B',
  'Credit Card Payment': '#94618E',
  Insurance: '#3F8A8C',
  Investments: '#2B4BA8',
  Taxes: '#7D6B52',
  'Cash Withdrawal': '#6F7A8A',
  'Bank Charges': '#A0413A',
  Transfers: '#8792A6',
  Other: '#A4ABB8',
};

export function categoryColor(category: string): string {
  if (COLORS[category]) return COLORS[category];
  let h = 0;
  for (let i = 0; i < category.length; i++) h = (h * 31 + category.charCodeAt(i)) % 360;
  return `hsl(${h}, 45%, 50%)`;
}
