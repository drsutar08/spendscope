import type { Cell } from './types';

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
};

const pad = (n: number) => String(n).padStart(2, '0');

function toIso(y: number, m: number, d: number): string | null {
  if (y < 100) y += y >= 70 ? 1900 : 2000;
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCMonth() !== m - 1) return null; // e.g. 31/02
  if (y < 1990 || y > 2100) return null;
  return `${y}-${pad(m)}-${pad(d)}`;
}

/** Excel serial day number -> ISO date. */
export function excelSerialToIso(serial: number): string | null {
  if (!isFinite(serial) || serial < 20000 || serial > 80000) return null;
  const ms = Math.round((serial - 25569) * 86400 * 1000);
  const d = new Date(ms);
  return toIso(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

/**
 * Regex source for the date shapes found on Indian bank statements.
 * Day-first numeric dates, day-month-name dates and ISO dates.
 */
export const DATE_SOURCE =
  '(?:\\d{4}-\\d{2}-\\d{2}|\\d{1,2}[/\\-.]\\d{1,2}[/\\-.]\\d{2,4}|\\d{1,2}[\\s\\-/]?(?:jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*[\\s\\-/,]*\\d{2,4})';

/**
 * Parse a date cell. Numeric dates are read day-first (dd/mm/yyyy), which is
 * the convention for Indian banks. Returns ISO yyyy-mm-dd or null.
 */
export function parseDate(value: Cell): string | null {
  if (value == null || value === '') return null;
  if (value instanceof Date) {
    return isNaN(value.getTime())
      ? null
      : toIso(value.getFullYear(), value.getMonth() + 1, value.getDate());
  }
  if (typeof value === 'number') return excelSerialToIso(value);
  const s = String(value).trim().toLowerCase();
  if (!s) return null;

  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return toIso(+m[1], +m[2], +m[3]);

  m = s.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})\b/);
  if (m) return toIso(+m[3], +m[2], +m[1]);

  m = s.match(/^(\d{1,2})[\s\-/]?([a-z]{3,9})[\s\-/,]*(\d{2,4})\b/);
  if (m) {
    const mon = MONTHS[m[2].slice(0, 4)] ?? MONTHS[m[2].slice(0, 3)];
    if (mon) return toIso(+m[3], mon, +m[1]);
  }

  // "Apr 01, 2024"
  m = s.match(/^([a-z]{3,9})\s+(\d{1,2}),?\s+(\d{4})\b/);
  if (m) {
    const mon = MONTHS[m[1].slice(0, 3)];
    if (mon) return toIso(+m[3], mon, +m[2]);
  }
  return null;
}

/**
 * Parse an amount cell such as "1,23,456.78", "(500.00)", "250.00 Cr",
 * "₹ 99", "-12.5". Returns { value, hint } where value is signed by any
 * explicit minus/parentheses and hint carries a trailing Cr/Dr marker.
 */
export function parseAmount(value: Cell): { value: number; hint?: 'cr' | 'dr' } | null {
  if (value == null || value === '') return null;
  if (typeof value === 'number') return isFinite(value) ? { value } : null;
  let s = String(value).trim().toLowerCase();
  if (!s || s === '-' || s === '--' || s === 'nil') return null;

  let hint: 'cr' | 'dr' | undefined;
  // Trailing marker, e.g. "250.00 Cr", "250.00Dr", "250.00 (DR)".
  const hm = s.match(/([\d\s)])\(?(cr|dr)\.?\)?$/);
  if (hm) {
    hint = hm[2] as 'cr' | 'dr';
    s = s.slice(0, hm.index! + 1).trim();
  }
  let negative = false;
  if (/^\(.*\)$/.test(s)) {
    negative = true;
    s = s.slice(1, -1);
  }
  s = s.replace(/₹|rs\.?|inr|\s/g, '');
  if (s.startsWith('-')) {
    negative = !negative;
    s = s.slice(1);
  } else if (s.startsWith('+')) {
    s = s.slice(1);
  }
  if (!/^\d[\d,]*(\.\d+)?$|^\.\d+$/.test(s)) return null;
  const n = parseFloat(s.replace(/,/g, ''));
  if (!isFinite(n)) return null;
  return { value: negative ? -n : n, hint };
}

export const round2 = (n: number) => Math.round(n * 100) / 100;

export function cleanText(s: Cell): string {
  // A leading apostrophe before = + - @ is the guard toCSV adds against spreadsheet formulas: drop it on re-import.
  return s == null ? '' : String(s).replace(/\s+/g, ' ').trim().replace(/^'(?=[=+\-@])/, '');
}

/** Small, fast, non-cryptographic string hash (FNV-1a) for stable ids. */
export function hash(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

const inr = (() => {
  try {
    return new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2, minimumFractionDigits: 2 });
  } catch {
    return null;
  }
})();

/** ₹1,23,456.78 — falls back to a manual Indian grouping when Intl is limited (older Hermes). */
export function formatINR(n: number, opts: { decimals?: boolean } = {}): string {
  const sign = n < 0 ? '-' : '';
  const abs = Math.abs(n);
  if (inr && opts.decimals !== false) return `${sign}₹${inr.format(abs)}`;
  const fixed = opts.decimals === false ? Math.round(abs).toString() : abs.toFixed(2);
  const [int, dec] = fixed.split('.');
  const last3 = int.slice(-3);
  const rest = int.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${sign}₹${rest ? rest + ',' : ''}${last3}${dec ? '.' + dec : ''}`;
}

/** Compact form for chart axes: ₹1.2L, ₹3.4Cr, ₹12K. */
/** "₹2.6L", "₹45K". `digits` sets the decimals kept (trailing zeros are dropped). */
export function formatINRCompact(n: number, digits = 1): string {
  const sign = n < 0 ? '-' : '';
  const a = Math.abs(n);
  const f = (v: number) => (digits > 0 ? v.toFixed(digits).replace(/\.?0+$/, '') : v.toFixed(0));
  if (a >= 1e7) return `${sign}₹${f(a / 1e7)}Cr`;
  if (a >= 1e5) return `${sign}₹${f(a / 1e5)}L`;
  if (a >= 1e3) return `${sign}₹${f(a / 1e3)}K`;
  return `${sign}₹${Math.round(a)}`;
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2024-04" -> "Apr 2024" */
export function monthLabel(ym: string, short = false): string {
  const [y, m] = ym.split('-');
  return short ? `${MONTH_NAMES[+m - 1]} '${y.slice(2)}` : `${MONTH_NAMES[+m - 1]} ${y}`;
}

/** "2024-04-05" -> "05 Apr 2024" */
export function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${d} ${MONTH_NAMES[+m - 1]} ${y}`;
}
