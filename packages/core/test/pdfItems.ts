// Node helper: extract positioned text items from a PDF with pdf.js,
// the same shape the web and mobile apps produce in the browser/WebView.
import { readFileSync } from 'node:fs';
import type { PdfTextItem } from '../src/types';

export async function pdfItemsFromFile(path: string, password?: string): Promise<PdfTextItem[]> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const data = new Uint8Array(readFileSync(path));
  const task = pdfjs.getDocument({ data, password, isEvalSupported: false, useSystemFonts: false });
  const doc = await task.promise;
  const items: PdfTextItem[] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    for (const it of content.items as any[]) {
      if (!('str' in it)) continue;
      items.push({ str: it.str, x: it.transform[4], y: it.transform[5], w: it.width, page: p });
    }
  }
  await task.destroy();
  return items;
}
