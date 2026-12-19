import type { Row } from '@tanstack/react-table';
import type { ColumnType } from './columnMeta';
import { dayNumber, dayString, displayText, fold, toDate, toNumber } from './values';

/**
 * Comparison keys are computed once per cell and kept on the row object, so a
 * sort or filter over 100,000 rows never re-lowercases or re-parses a value.
 * Keys for a column are built lazily on its first sort, filter or search. Rows
 * are rebuilt whenever the `data` array changes, which drops the old keys.
 */
const CACHE = Symbol('jxyeverfight-data-table-keys');
const MISSING = Symbol('missing');

type KeyCache = Record<string, Record<string, unknown>>;
type CachedRow = { [CACHE]?: KeyCache };

function cached<T>(row: Row<any, any>, columnId: string, kind: string, compute: (value: unknown) => T): T {
  const host = row as unknown as CachedRow;
  const byKind = (host[CACHE] ??= Object.create(null) as KeyCache);
  const byColumn = (byKind[kind] ??= Object.create(null) as Record<string, unknown>);
  const hit = byColumn[columnId] ?? MISSING;
  if (hit !== MISSING) return hit as T;
  const key = compute(row.getValue(columnId));
  byColumn[columnId] = key;
  return key;
}

/** Folded text for natural text sorting and text filters. */
export function textKey(row: Row<any, any>, columnId: string): string {
  return cached(row, columnId, 'text', (v) => (v === undefined ? '' : fold(String(v))));
}

/** A number for number sorting and filters; NaN when the value is not numeric. */
export function numberKey(row: Row<any, any>, columnId: string): number {
  return cached(row, columnId, 'number', toNumber);
}

/** A timestamp for date sorting; NaN when the value is not a date. */
export function timeKey(row: Row<any, any>, columnId: string): number {
  return cached(row, columnId, 'time', (v) => toDate(v)?.getTime() ?? NaN);
}

/** The local calendar day (e.g. 20261219) for date filters; NaN when not a date. */
export function dayKey(row: Row<any, any>, columnId: string): number {
  return cached(row, columnId, 'day', (v) => {
    const date = toDate(v);
    return date ? dayNumber(date) : NaN;
  });
}

/** 1 for true, 0 for false. */
export function booleanKey(row: Row<any, any>, columnId: string): number {
  return cached(row, columnId, 'boolean', (v) => (v === true || v === 'true' || v === 1 ? 1 : 0));
}

/** Folded display text matched by the quick search, formatted for the column's type. */
export function searchKey(row: Row<any, any>, columnId: string): string {
  return cached(row, columnId, 'search', (v) => {
    // Only read on a cache miss, so the column lookup stays out of the hot loop.
    const meta = row.table.getColumn(columnId)?.columnDef.meta as
      | { type?: ColumnType; format?: (value: unknown) => string }
      | undefined;
    return fold(displayText(v, meta?.type ?? 'text', meta?.format));
  });
}

/**
 * The value a checklist ticks: dates by local day, booleans as booleans,
 * numbers as numbers, text as the trimmed string. `null` stands for blanks.
 */
export function setValueOf(value: unknown, type: ColumnType): string | number | boolean | null {
  if (value === undefined || value === null) return null;
  switch (type) {
    case 'date': {
      const date = toDate(value);
      return date ? dayString(date) : String(value);
    }
    case 'boolean':
      return value === true || value === 'true' || value === 1;
    case 'number': {
      const n = toNumber(value);
      return Number.isNaN(n) ? String(value) : n;
    }
    default:
      return String(value).trim();
  }
}

export function setKey(row: Row<any, any>, columnId: string, type: ColumnType): string | number | boolean | null {
  return cached(row, columnId, `set:${type}`, (v) => setValueOf(v, type));
}
