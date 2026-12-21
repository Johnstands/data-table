import type { ColumnType } from './columnMeta';

/** Null, undefined, an empty string or only whitespace. */
export function isBlank(value: unknown): boolean {
  if (value == null) return true;
  if (typeof value !== 'string') return false;
  if (value.length === 0) return true;
  // A string starting with a visible ASCII character can't be all whitespace,
  // so most values skip the trimmed copy. Anything else, including non-ASCII
  // spaces such as U+00A0, takes the full trim.
  const first = value.charCodeAt(0);
  if (first > 32 && first < 127) return false;
  return value.trim() === '';
}

/** The same value: `Object.is`, or two Dates at the same time. */
export function sameValue(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  return a instanceof Date && b instanceof Date && a.getTime() === b.getTime();
}

const COMBINING_MARKS = /[̀-ͯ]/g;

/** Lowercased and accent-free, so "Gráce" matches "grace". */
const NON_ASCII = /[^\x00-\x7f]/;

export function fold(text: string): string {
  // Most admin data is ASCII; skip the costly Unicode normalization for it.
  if (!NON_ASCII.test(text)) return text.toLowerCase();
  return text.normalize('NFD').replace(COMBINING_MARKS, '').toLowerCase();
}

/** A number from a number or numeric string; NaN when it is not one. */
/** Whether a value means true: `true`, `'true'` or `1`. */
export function toBoolean(value: unknown): boolean {
  return value === true || value === 'true' || value === 1;
}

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
const DAY_MS = 86_400_000;

/**
 * A timestamp from a Date, a number, an ISO string or a plain `YYYY-MM-DD`
 * day (read as local midnight, not UTC); NaN when it is not a date.
 */
export function toTime(value: unknown): number {
  if (typeof value === 'number') return value;
  if (value instanceof Date) return value.getTime();
  if (typeof value !== 'string') return NaN;
  if (value.length === 10) {
    const day = DATE_ONLY.exec(value);
    if (day) return new Date(Number(day[1]), Number(day[2]) - 1, Number(day[3])).getTime();
  }
  const fast = parseIsoWithZone(value);
  return Number.isNaN(fast) ? Date.parse(value) : fast;
}

/** Days since 1970-01-01 for a civil date (Hinnant's days-from-civil). */
function daysFromCivil(y: number, m: number, d: number): number {
  y -= m <= 2 ? 1 : 0;
  const era = Math.floor(y / 400);
  const yoe = y - era * 400;
  const doy = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1;
  return era * 146_097 + yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy - 719_468;
}

function digits(s: string, at: number, count: number): number {
  let n = 0;
  for (let i = at; i < at + count; i++) {
    const c = s.charCodeAt(i) - 48;
    if (c < 0 || c > 9) return NaN;
    n = n * 10 + c;
  }
  return n;
}

/**
 * Parses `YYYY-MM-DDTHH:MM[:SS[.fff]]` followed by `Z` or `±HH[:MM]`, the
 * shape databases such as Supabase return, without building a Date. Returns
 * NaN for anything else, including timestamps with no zone (which mean local
 * time), so the caller falls back to Date.parse.
 */
function parseIsoWithZone(s: string): number {
  if (s.length < 17 || s.charCodeAt(4) !== 45 || s.charCodeAt(7) !== 45) return NaN;
  const sep = s.charCodeAt(10);
  if (sep !== 84 && sep !== 116 && sep !== 32) return NaN; // T, t or space
  const y = digits(s, 0, 4);
  const mo = digits(s, 5, 2);
  const d = digits(s, 8, 2);
  const h = digits(s, 11, 2);
  const mi = digits(s, 14, 2);
  if (s.charCodeAt(13) !== 58 || Number.isNaN(y + mo + d + h + mi) || mo < 1 || mo > 12 || d < 1 || d > 31) return NaN;
  let i = 16;
  let sec = 0;
  let ms = 0;
  if (s.charCodeAt(i) === 58) {
    sec = digits(s, i + 1, 2);
    if (Number.isNaN(sec)) return NaN;
    i += 3;
    if (s.charCodeAt(i) === 46) {
      i++;
      let scale = 100;
      while (i < s.length) {
        const c = s.charCodeAt(i) - 48;
        if (c < 0 || c > 9) break;
        ms += c * scale;
        scale /= 10;
        i++;
      }
      ms = Math.floor(ms);
    }
  }
  let offsetMin: number;
  const z = s.charCodeAt(i);
  if ((z === 90 || z === 122) && i === s.length - 1) offsetMin = 0;
  else if (z === 43 || z === 45) {
    const oh = digits(s, i + 1, 2);
    let om = 0;
    const rest = s.length - (i + 3);
    if (rest === 3 && s.charCodeAt(i + 3) === 58) om = digits(s, i + 4, 2);
    else if (rest === 2) om = digits(s, i + 3, 2);
    else if (rest !== 0) return NaN;
    if (Number.isNaN(oh + om)) return NaN;
    offsetMin = (oh * 60 + om) * (z === 43 ? 1 : -1);
  } else return NaN;
  const utc = daysFromCivil(y, mo, d) * DAY_MS + ((h * 60 + mi - offsetMin) * 60 + sec) * 1000 + ms;
  return utc;
}

// Local-time offset per UTC day, so turning 100,000 timestamps into local
// calendar days needs no Date object per cell. `null` marks a day on which the
// offset changes (a daylight-saving switch); those use an exact Date instead.
const offsetByUtcDay = new Map<number, number | null>();

function localDaysSinceEpoch(ms: number): number {
  const utcDay = Math.floor(ms / DAY_MS);
  let offset = offsetByUtcDay.get(utcDay);
  if (offset === undefined) {
    const start = new Date(utcDay * DAY_MS).getTimezoneOffset();
    const end = new Date(utcDay * DAY_MS + DAY_MS - 1).getTimezoneOffset();
    offset = start === end ? start : null;
    offsetByUtcDay.set(utcDay, offset);
  }
  const minutes = offset ?? new Date(ms).getTimezoneOffset();
  return Math.floor((ms - minutes * 60_000) / DAY_MS);
}

/** Year, month (1-12) and day from days since 1970-01-01 (Hinnant's civil-from-days). */
function civil(days: number): [number, number, number] {
  const z = days + 719_468;
  const era = Math.floor(z / 146_097);
  const doe = z - era * 146_097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36_524) - Math.floor(doe / 146_096)) / 365);
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const d = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const m = mp < 10 ? mp + 3 : mp - 9;
  return [yoe + era * 400 + (m <= 2 ? 1 : 0), m, d];
}

/** A sortable integer for a value's local calendar day, e.g. 20261219; NaN when not a date. */
export function dayNumberOf(value: unknown): number {
  const ms = toTime(value);
  if (Number.isNaN(ms)) return NaN;
  const [y, m, d] = civil(localDaysSinceEpoch(ms));
  return y * 10_000 + m * 100 + d;
}

/** Days since 1970-01-01 of a value's local calendar day; NaN when not a date. */
export function localDayOf(value: unknown): number {
  const ms = toTime(value);
  return Number.isNaN(ms) ? NaN : localDaysSinceEpoch(ms);
}

/** `YYYY-MM-DD` for a day count from `localDayOf`. */
export function dayString(days: number): string {
  const [y, m, d] = civil(days);
  return y + (m < 10 ? '-0' : '-') + m + (d < 10 ? '-0' : '-') + d;
}

/** `YYYY-MM-DD` for a value's local calendar day; undefined when not a date. */
export function dayStringOf(value: unknown): string | undefined {
  const days = localDayOf(value);
  return Number.isNaN(days) ? undefined : dayString(days);
}

/** The text a value shows and is searched by, for its column type. */
export function displayText(value: unknown, type: ColumnType, format?: (value: unknown) => string): string {
  if (value === undefined) return '';
  if (format) return format(value);
  if (type === 'date') return dayStringOf(value) ?? String(value);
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

/** The row id TanStack uses when the app gives no `getRowId`: the row's position. */
export const positionRowId = (_row: unknown, index: number): string => String(index);
