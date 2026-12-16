import { detectFileKind, parseCsvText, parsePdfItems, parseSheets, type Cell, type ParseResult, type PdfTextItem } from '@bsa/core';

// pdf.js and SheetJS are large, so they load only when a PDF or Excel file is first opened.
let pdfjsReady: Promise<typeof import('pdfjs-dist')> | undefined;
function loadPdfjs() {
  pdfjsReady ??= Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')]).then(([pdfjs, worker]) => {
    pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
    return pdfjs;
  });
  return pdfjsReady.catch((e) => {
    pdfjsReady = undefined; // let the next attempt retry, e.g. after a dropped connection
    throw e;
  });
}

// Absolute URLs: the pdf.js worker fetches these itself, and a relative URL would resolve against the worker's script.
const pdfjsDataUrl = (dir: string) => new URL(`${import.meta.env.BASE_URL}pdfjs/${dir}/`, document.baseURI).href;

/** Thrown when a PDF is locked. `incorrect` is true after a wrong password. */
export class PasswordRequiredError extends Error {
  constructor(public incorrect: boolean) {
    super(incorrect ? 'That password did not open the file.' : 'This PDF is password protected.');
  }
}

async function pdfItems(data: ArrayBuffer, password?: string): Promise<PdfTextItem[]> {
  const pdfjs = await loadPdfjs();
  const task = pdfjs.getDocument({
    data: new Uint8Array(data),
    password,
    isEvalSupported: false,
    // Served by the pdfjsData plugin in vite.config.ts; fetched only when a PDF needs them.
    cMapUrl: pdfjsDataUrl('cmaps'),
    cMapPacked: true,
    standardFontDataUrl: pdfjsDataUrl('standard_fonts'),
  });
  let doc;
  try {
    doc = await task.promise;
  } catch (e: any) {
    if (e?.name === 'PasswordException') throw new PasswordRequiredError(e.code === 2);
    throw new Error('This PDF could not be opened. It may be damaged.');
  }
  const items: PdfTextItem[] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    for (const it of content.items as any[]) {
      if (typeof it.str !== 'string') continue;
      items.push({ str: it.str, x: it.transform[4], y: it.transform[5], w: it.width, page: p });
    }
    page.cleanup();
  }
  await task.destroy();
  return items;
}

/** Read and parse a statement file entirely in the browser. */
export async function readStatement(file: File, password?: string): Promise<ParseResult> {
  const kind = detectFileKind(file.name, file.type);
  if (kind === 'pdf') return parsePdfItems(await pdfItems(await file.arrayBuffer(), password), file.name);
  if (kind === 'csv') return parseCsvText(await file.text(), file.name);
  if (kind === 'excel') {
    const XLSX = await import('xlsx');
    const wb = XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: false });
    const sheets = wb.SheetNames.map(
      (n) => XLSX.utils.sheet_to_json<Cell[]>(wb.Sheets[n], { header: 1, raw: true, defval: null }) as Cell[][],
    );
    return parseSheets(sheets, file.name);
  }
  throw new Error(`${file.name} is not a PDF, CSV or Excel file.`);
}
