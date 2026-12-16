import * as FileSystem from 'expo-file-system/legacy';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as XLSX from 'xlsx';
import { formatDate, formatINR, reportSheets, type Analysis, type Transaction } from '@bsa/core';

async function share(path: string, mimeType: string, UTI: string, title: string) {
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device.');
  await Sharing.shareAsync(path, { mimeType, UTI, dialogTitle: title });
}

/** Writes the same workbook the website produces, then opens the share sheet. */
export async function shareExcel(a: Analysis, txns: Transaction[], period: string) {
  const wb = XLSX.utils.book_new();
  for (const sheet of reportSheets(a, txns, period)) {
    const ws = XLSX.utils.aoa_to_sheet(sheet.rows);
    ws['!cols'] = sheet.widths.map((wch) => ({ wch }));
    XLSX.utils.book_append_sheet(wb, ws, sheet.name);
  }
  const base64 = XLSX.write(wb, { type: 'base64', bookType: 'xlsx' });
  const path = `${FileSystem.cacheDirectory}clearstatement-summary.xlsx`;
  await FileSystem.writeAsStringAsync(path, base64, { encoding: FileSystem.EncodingType.Base64 });
  await share(path, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'org.openxmlformats.spreadsheetml.sheet', 'Share Excel report');
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const inr = (n: number) => formatINR(n, { decimals: false });

function reportHtml(a: Analysis, period: string): string {
  const s = a.summary;
  const rows = (items: string[][]) => items.map((r) => `<tr>${r.map((c, i) => `<td class="${i ? 'n' : ''}">${esc(c)}</td>`).join('')}</tr>`).join('');
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    body{font-family:-apple-system,Segoe UI,Roboto,sans-serif;color:#111827;padding:24px}
    h1{font-size:22px;margin:0 0 4px}h2{font-size:15px;margin:22px 0 6px}
    p{color:#5b6275;margin:0 0 12px;font-size:12px}
    .in{color:#0b6b58}.out{color:#b4460a}
    .fig{display:flex;gap:24px;margin:10px 0}.fig div{border-top:2px solid #111827;padding-top:4px;font-size:11px;color:#5b6275}
    .fig b{display:block;font-size:16px;color:#111827}
    table{width:100%;border-collapse:collapse;font-size:12px}td,th{padding:5px 6px;border-bottom:1px solid #d9ded8;text-align:left}
    th{color:#5b6275;font-weight:600}.n{text-align:right}
  </style></head><body>
    <h1>ClearStatement summary</h1>
    <p>${esc(period)}${s.startDate ? `, ${formatDate(s.startDate)} to ${formatDate(s.endDate!)}` : ''}, ${s.count} transactions</p>
    <h1><span class="in">${inr(s.totalCredit)}</span> came in and <span class="out">${inr(s.totalDebit)}</span> went out.</h1>
    <div class="fig">
      <div>Net<b>${formatINR(s.net)}</b></div>
      <div>Average spend a month<b>${inr(s.avgMonthlySpend)}</b></div>
      ${s.closingBalance != null ? `<div>Closing balance<b>${formatINR(s.closingBalance)}</b></div>` : ''}
    </div>
    <h2>Where it went</h2>
    <table><tr><th>Category</th><th class="n">Spent</th><th class="n">Share</th></tr>${rows(a.spendingByCategory.map((c) => [c.category, inr(c.total), `${Math.round(c.share * 100)}%`]))}</table>
    <h2>Month by month</h2>
    <table><tr><th>Month</th><th class="n">In</th><th class="n">Out</th><th class="n">Net</th></tr>${rows(a.monthly.map((m) => [m.label, inr(m.credit), inr(m.debit), formatINR(m.net, { decimals: false })]))}</table>
    <h2>Paid most to</h2>
    <table><tr><th>Merchant</th><th class="n">Total</th><th class="n">Payments</th></tr>${rows(a.topMerchants.slice(0, 10).map((m) => [m.merchant, inr(m.total), String(m.count)]))}</table>
    <h2>Repeats every month</h2>
    <table><tr><th>Merchant</th><th>Category</th><th class="n">Average</th></tr>${rows(a.recurring.map((r) => [r.merchant, r.category, `${r.type === 'credit' ? '+' : ''}${inr(r.averageAmount)}`]))}</table>
    <h2>Worth knowing</h2>
    <ul style="font-size:12px;line-height:1.6">${a.insights.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>
  </body></html>`;
}

/** Builds a clean PDF summary with expo-print, then opens the share sheet. */
export async function sharePdf(a: Analysis, period: string) {
  const { uri } = await Print.printToFileAsync({ html: reportHtml(a, period) });
  await share(uri, 'application/pdf', 'com.adobe.pdf', 'Share PDF summary');
}
