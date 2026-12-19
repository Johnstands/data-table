import type { ColumnType } from './columnMeta';

/** Null, undefined, an empty string or only whitespace. */
export function isBlank(value: unknown): boolean {
  return value == null || (typeof value === 'string' && value.trim() === '');
}

const COMBINING_MARKS = /[̀-ͯ]/g;

/** Lowercased and accent-free, so "Gráce" matches "grace". */
export function fold(text: string): string {
  return text.normalize('NFD').replace(COMBINING_MARKS, '').toLowerCase();
}

/** A number from a number or numeric string; NaN when it is not one. */
export function toNumber(value: unknown): number {
  if (typeof value === 'number') return value;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed === '' ? NaN : Number(trimmed);
  }
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (value instanceof Date) return value.getTime();
  return NaN;
}

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** A local Date from a Date, a timestamp, an ISO string or a plain `YYYY-MM-DD` day. */
export function toDate(value: unknown): Date | undefined {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? undefined : value;
  if (typeof value === 'number') return new Date(value);
  if (typeof value === 'string') {
    const trimmed = value.trim();
    const dayOnly = DATE_ONLY.exec(trimmed);
    // A plain day is a local calendar day, not UTC midnight.
    const date = dayOnly
      ? new Date(Number(dayOnly[1]), Number(dayOnly[2]) - 1, Number(dayOnly[3]))
      : new Date(trimmed);
    return Number.isNaN(date.getTime()) ? undefined : date;
  }
  return undefined;
}

/** A sortable integer for a date's local calendar day, e.g. 20261219. */
export function dayNumber(date: Date): number {
  return date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
}

/** `YYYY-MM-DD` for a date's local calendar day. */
export function dayString(date: Date): string {
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${m}-${d}`;
}

/** The text a value shows and is searched by, for its column type. */
export function displayText(value: unknown, type: ColumnType, format?: (value: unknown) => string): string {
  if (value === undefined) return '';
  if (format) return format(value);
  if (type === 'date') {
    const date = toDate(value);
    return date ? dayString(date) : String(value);
  }
  return String(value);
}

function isDigit(code: number): boolean {
  return code >= 48 && code <= 57;
}

/**
 * Natural order on already-folded strings: digit runs compare as numbers, so
 * "item 2" sorts before "item 10". Plain char-code comparison everywhere else
 * keeps it fast at 100,000 rows.
 */
export function naturalCompare(a: string, b: string): number {
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    const ca = a.charCodeAt(i);
    const cb = b.charCodeAt(j);
    if (isDigit(ca) && isDigit(cb)) {
      let si = i;
      let sj = j;
      while (si < a.length && a.charCodeAt(si) === 48) si++;
      while (sj < b.length && b.charCodeAt(sj) === 48) sj++;
      let ei = si;
      let ej = sj;
      while (ei < a.length && isDigit(a.charCodeAt(ei))) ei++;
      while (ej < b.length && isDigit(b.charCodeAt(ej))) ej++;
      const lengthDiff = ei - si - (ej - sj);
      if (lengthDiff !== 0) return lengthDiff;
      for (let k = 0; k < ei - si; k++) {
        const diff = a.charCodeAt(si + k) - b.charCodeAt(sj + k);
        if (diff !== 0) return diff;
      }
      i = ei;
      j = ej;
      continue;
    }
    if (ca !== cb) return ca - cb;
    i++;
    j++;
  }
  return a.length - i - (b.length - j);
}
