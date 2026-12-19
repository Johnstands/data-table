import type { Column, Row } from '@tanstack/react-table';
import type { ColumnType, DataTableColumnMeta } from './columnMeta';
import { displayText, fold, naturalCompare, toNumber, toTime } from './values';

/**
 * Whole-column key arrays, indexed by `row.index`, built once per column per
 * `data` array and reused by every sort and search until the data changes.
 * Sorting 100,000 rows then compares numbers in typed arrays instead of
 * calling back into TanStack for every comparison.
 */
type KeyStore = Map<string, Float64Array | string[]>;
const stores = new WeakMap<readonly Row<any, any>[], KeyStore>();

function storeFor(coreRows: readonly Row<any, any>[]): KeyStore {
  let store = stores.get(coreRows);
  if (!store) {
    store = new Map();
    stores.set(coreRows, store);
  }
  return store;
}

function reader(column: Column<any, any, any>): (row: Row<any, any>) => unknown {
  const accessor = column.accessorFn;
  // The grid's accessor already turns blanks into undefined (see columns.ts).
  return accessor ? (row) => accessor(row.original, row.index) : (row) => row.getValue(column.id);
}

function maxIndex(rows: readonly Row<any, any>[]): number {
  let max = -1;
  for (let i = 0; i < rows.length; i++) if (rows[i].index > max) max = rows[i].index;
  return max + 1;
}

/**
 * A sort key per row: a natural-order rank for text, a number for numbers,
 * dates and booleans. NaN marks a blank, which always sorts last.
 */
export function sortKeys(coreRows: readonly Row<any, any>[], column: Column<any, any, any>, type: ColumnType): Float64Array {
  const store = storeFor(coreRows);
  const cacheKey = `sort:${type}:${column.id}`;
  const hit = store.get(cacheKey);
  if (hit) return hit as Float64Array;
  const read = reader(column);
  const keys = new Float64Array(maxIndex(coreRows)).fill(NaN);
  if (type === 'text') {
    const folded: (string | undefined)[] = new Array(keys.length);
    const ranks = new Map<string, number>();
    for (const row of coreRows) {
      const value = read(row);
      if (value === undefined) continue;
      const key = fold(String(value));
      folded[row.index] = key;
      ranks.set(key, 0);
    }
    const unique = [...ranks.keys()].sort(naturalCompare);
    for (let r = 0; r < unique.length; r++) ranks.set(unique[r], r);
    for (let i = 0; i < folded.length; i++) {
      const key = folded[i];
      if (key !== undefined) keys[i] = ranks.get(key)!;
    }
  } else {
    for (const row of coreRows) {
      const value = read(row);
      if (value === undefined) continue;
      if (type === 'number') keys[row.index] = toNumber(value);
      else if (type === 'date') keys[row.index] = toTime(value);
      else keys[row.index] = value === true || value === 'true' || value === 1 ? 1 : 0;
    }
  }
  store.set(cacheKey, keys);
  return keys;
}

const SEPARATOR = '\u0001';

interface SearchBuild {
  strings: string[];
  rows: readonly Row<any, any>[];
  readers: Array<(row: Row<any, any>) => string>;
  /** Position in `rows` of the next row to build. */
  next: number;
}

const searchBuilds = new WeakMap<readonly Row<any, any>[], Map<string, SearchBuild>>();

function searchBuildFor(coreRows: readonly Row<any, any>[], columns: Column<any, any, any>[]): SearchBuild {
  let builds = searchBuilds.get(coreRows);
  if (!builds) {
    builds = new Map();
    searchBuilds.set(coreRows, builds);
  }
  const cacheKey = columns.map((c) => c.id).join(SEPARATOR);
  let build = builds.get(cacheKey);
  if (!build) {
    const readers = columns.map((column) => {
      const read = reader(column);
      const meta = column.columnDef.meta as DataTableColumnMeta | undefined;
      const type = meta?.type ?? 'text';
      const format = meta?.format;
      if (format || type === 'date') return (row: Row<any, any>) => displayText(read(row), type, format);
      return (row: Row<any, any>) => {
        const v = read(row);
        return v === undefined ? '' : typeof v === 'string' ? v : String(v);
      };
    });
    build = { strings: new Array(maxIndex(coreRows)).fill(''), rows: coreRows, readers, next: 0 };
    builds.set(cacheKey, build);
  }
  return build;
}

/** Builds rows until `stop()` returns true; returns whether every row is built. */
function advance(build: SearchBuild, stop: () => boolean): boolean {
  const { rows, readers, strings } = build;
  const n = readers.length;
  let i = build.next;
  while (i < rows.length) {
    const end = Math.min(rows.length, i + 256);
    for (; i < end; i++) {
      const row = rows[i];
      let text = '';
      for (let c = 0; c < n; c++) text += readers[c](row) + SEPARATOR;
      strings[row.index] = fold(text);
    }
    if (stop()) break;
  }
  build.next = i;
  return i >= rows.length;
}

/**
 * One folded string per row holding every searchable column's display text.
 * Rows the background build has not reached yet are built now.
 */
export function searchStrings(coreRows: readonly Row<any, any>[], columns: Column<any, any, any>[]): string[] {
  const build = searchBuildFor(coreRows, columns);
  advance(build, () => false);
  return build.strings;
}

/**
 * Builds part of the search strings and returns whether they are complete.
 * The grid calls this in idle time after data loads, so the first quick
 * search finds them ready.
 */
export function buildSearchStringsStep(
  coreRows: readonly Row<any, any>[],
  columns: Column<any, any, any>[],
  stop: () => boolean,
): boolean {
  return advance(searchBuildFor(coreRows, columns), stop);
}

/** The columns the quick search looks in. */
export function searchableColumns(table: any): Column<any, any, any>[] {
  return table
    .getAllLeafColumns()
    .filter((c: any) => c.getCanGlobalFilter?.() && (c.columnDef.meta as DataTableColumnMeta | undefined)?.searchable !== false);
}
