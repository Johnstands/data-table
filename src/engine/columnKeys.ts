import type { Column, Row } from '@tanstack/react-table';
import type { ColumnType, DataTableColumnMeta } from './columnMeta';
import { displayText, fold, naturalCompare, toBoolean, toNumber, toTime } from './values';

/**
 * Whole-column key arrays, indexed by `row.index`, built once per column per
 * `data` array and reused by every sort and search until the data changes.
 * Sorting 100,000 rows then compares numbers in typed arrays instead of
 * calling back into TanStack for every comparison.
 */
type KeyStore = Map<string, SortRanks | string[]>;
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

const PAD = 20;
const DIGITS = /[0-9]+/g;
const ZEROS = '0'.repeat(PAD);

/**
 * Set each string's natural-order rank in `ranks` and return how many ranks
 * there are. Zero-padding every digit run to the same width makes a plain
 * string comparison agree with naturalCompare, so the native sort can run
 * without a JavaScript comparator. Strings naturalCompare calls equal ("a01"
 * and "a1") share a rank. A digit run longer than the padding falls back to
 * naturalCompare.
 */
function rankNaturally(unique: string[], ranks: Map<string, number>): number {
  let tooLong = false;
  const padded = unique.map((text) =>
    text.replace(DIGITS, (run) => {
      let start = 0;
      while (start < run.length - 1 && run.charCodeAt(start) === 48) start++;
      const digits = run.length - start;
      if (digits > PAD) tooLong = true;
      return ZEROS.slice(digits) + run.slice(start);
    }),
  );
  if (tooLong) {
    unique.sort(naturalCompare);
    let rank = -1;
    for (let r = 0; r < unique.length; r++) {
      if (r === 0 || naturalCompare(unique[r - 1], unique[r]) !== 0) rank++;
      ranks.set(unique[r], rank);
    }
    return rank + 1;
  }
  const byPadded = new Map<string, number>();
  for (const key of padded) byPadded.set(key, 0);
  const order = [...byPadded.keys()].sort();
  for (let r = 0; r < order.length; r++) byPadded.set(order[r], r);
  for (let i = 0; i < unique.length; i++) ranks.set(unique[i], byPadded.get(padded[i])!);
  return order.length;
}

/** A column's sort keys: each row's rank among the column's distinct values. */
export interface SortRanks {
  /** Indexed by `row.index`; NaN marks a blank. Equal values share a rank. */
  ranks: Float64Array;
  /** The number of distinct non-blank values, so ranks run from 0 to distinct - 1. */
  distinct: number;
}

/**
 * Rank every row's value: natural order for text, numeric order for numbers,
 * dates and booleans. Whole-number ranks let the sorted row model pack a
 * row's ranks and position into one number and use the native numeric sort.
 */
export function sortKeys(coreRows: readonly Row<any, any>[], column: Column<any, any, any>, type: ColumnType): SortRanks {
  const store = storeFor(coreRows);
  const cacheKey = `sort:${type}:${column.id}`;
  const hit = store.get(cacheKey);
  if (hit) return hit as SortRanks;
  const read = reader(column);
  const ranks = new Float64Array(maxIndex(coreRows)).fill(NaN);
  let distinct: number;
  if (type === 'text') {
    const folded: (string | undefined)[] = new Array(ranks.length);
    const byKey = new Map<string, number>();
    for (const row of coreRows) {
      const value = read(row);
      if (value === undefined) continue;
      const key = fold(String(value));
      folded[row.index] = key;
      byKey.set(key, 0);
    }
    distinct = rankNaturally([...byKey.keys()], byKey);
    for (let i = 0; i < folded.length; i++) {
      const key = folded[i];
      if (key !== undefined) ranks[i] = byKey.get(key)!;
    }
  } else {
    const values = new Float64Array(ranks.length).fill(NaN);
    let filled = 0;
    for (const row of coreRows) {
      const value = read(row);
      if (value === undefined) continue;
      const key = type === 'number' ? toNumber(value) : type === 'date' ? toTime(value) : toBoolean(value) ? 1 : 0;
      values[row.index] = key;
      if (key === key) filled++;
    }
    const sorted = new Float64Array(filled);
    let k = 0;
    for (let i = 0; i < values.length; i++) if (values[i] === values[i]) sorted[k++] = values[i];
    sorted.sort();
    distinct = 0;
    for (let i = 0; i < sorted.length; i++) if (i === 0 || sorted[i] !== sorted[distinct - 1]) sorted[distinct++] = sorted[i];
    for (let i = 0; i < values.length; i++) {
      const v = values[i];
      if (v !== v) continue;
      let lo = 0;
      let hi = distinct - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (sorted[mid] < v) lo = mid + 1;
        else hi = mid;
      }
      ranks[i] = lo;
    }
  }
  const result: SortRanks = { ranks, distinct };
  store.set(cacheKey, result);
  return result;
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

/**
 * The columns the quick search looks in: searchable ones that are visible,
 * plus hidden ones whose meta asks to stay searchable.
 */
export function searchableColumns(table: any): Column<any, any, any>[] {
  return table.getAllLeafColumns().filter((c: any) => {
    const meta = c.columnDef.meta as DataTableColumnMeta | undefined;
    if (!c.getCanGlobalFilter?.() || meta?.searchable === false) return false;
    return meta?.searchWhenHidden || c.getIsVisible?.() !== false;
  });
}
