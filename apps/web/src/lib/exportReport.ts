import { reportSheets, type Analysis, type Transaction } from '@bsa/core';

/** One workbook: Summary, Categories, Months, Merchants, Recurring, Transactions. SheetJS loads on first export. */
export async function exportExcel(a: Analysis, txns: Transaction[], period: string) {
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();
  for (const sheet of reportSheets(a, txns, period)) {
    const ws = XLSX.utils.aoa_to_sheet(sheet.rows);
    ws['!cols'] = sheet.widths.map((wch) => ({ wch }));
    XLSX.utils.book_append_sheet(wb, ws, sheet.name);
  }
  const start = a.summary.startDate;
  XLSX.writeFile(wb, `clearstatement-summary${start ? `-${start}` : ''}.xlsx`);
}
