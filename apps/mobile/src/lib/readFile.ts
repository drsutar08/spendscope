import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as XLSX from 'xlsx';
import { detectFileKind, parseCsvText, parsePdfItems, parseSheets, type Cell, type ParseResult } from '@bsa/core';
import type { PdfExtractorHandle } from './PdfExtractor';

export interface PickedFile {
  uri: string;
  name: string;
  mimeType?: string;
}

/** Read a picked file. In the browser preview there is no file system, so fetch the picked blob instead. */
async function readFile(uri: string, as: 'text' | 'base64'): Promise<string> {
  if (Platform.OS === 'web') {
    const res = await fetch(uri);
    if (as === 'text') return res.text();
    const bytes = new Uint8Array(await res.arrayBuffer());
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  }
  return FileSystem.readAsStringAsync(uri, { encoding: as === 'text' ? FileSystem.EncodingType.UTF8 : FileSystem.EncodingType.Base64 });
}

/** Read and parse a picked statement file on the device. */
export async function readStatement(
  file: PickedFile,
  pdf: PdfExtractorHandle | null,
  password?: string,
): Promise<ParseResult> {
  const kind = detectFileKind(file.name, file.mimeType);
  if (kind === 'pdf') {
    if (!pdf) throw new Error('PDF statements can be read in the phone app. In the browser preview, use a CSV or Excel file.');
    const b64 = await readFile(file.uri, 'base64');
    return parsePdfItems(await pdf.extract(b64, password), file.name);
  }
  if (kind === 'csv') {
    const text = await readFile(file.uri, 'text');
    return parseCsvText(text, file.name);
  }
  if (kind === 'excel') {
    const b64 = await readFile(file.uri, 'base64');
    const wb = XLSX.read(b64, { type: 'base64', cellDates: false });
    const sheets = wb.SheetNames.map(
      (n) => XLSX.utils.sheet_to_json<Cell[]>(wb.Sheets[n], { header: 1, raw: true, defval: null }) as Cell[][],
    );
    return parseSheets(sheets, file.name);
  }
  throw new Error(`${file.name} is not a PDF, CSV or Excel file.`);
}
