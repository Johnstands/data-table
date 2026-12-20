import { gridPrivate } from './tableOptions';
import type { Column, Row } from '@tanstack/react-table';
import type { ColumnType, DataTableColumnMeta } from './columnMeta';
import { displayText, fold, naturalCompare, toBoolean, toNumber, toTime } from './values';

/**
 * Whole-column key arrays, indexed by `row.index`, built once per column per
 * `data` array and reused by every sort and search until the data changes.
 * Sorting 100,000 rows then compares numbers in typed arrays instead of
 * calling back into TanStack for every comparison.
 */
type KeyStore = Map<string, SortRanks>;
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
  /** Each row's sort key (folded text, or a number), indexed like `ranks`, kept so a reload can carry it. */
  keys: (string | undefined)[] | Float64Array;
  /** The rank of every key, for ranking a reloaded row without re-ranking the column. */
  rankOf: Map<string | number, number>;
  /** One key per rank, in rank order, for placing a key the column has not held before. */
  ordered: (string | number)[];
  column: Column<any, any, any>;
  type: ColumnType;
}

function keyOf(value: unknown, type: ColumnType): string | number | undefined {
  if (value === undefined) return undefined;
  if (type === 'text') return fold(String(value));
  return type === 'number' ? toNumber(value) : type === 'date' ? toTime(value) : toBoolean(value) ? 1 : 0;
}

/** Ranks from each row's key: natural order for text, numeric order otherwise. */
function rankKeys(keys: (string | undefined)[] | Float64Array, type: ColumnType): Pick<SortRanks, 'ranks' | 'distinct' | 'rankOf' | 'ordered'> {
  const ranks = new Float64Array(keys.length).fill(NaN);
  const rankOf = new Map<string | number, number>();
  let distinct: number;
  if (type === 'text') {
    const folded = keys as (string | undefined)[];
    const byKey = rankOf as Map<string, number>;
    for (let i = 0; i < folded.length; i++) if (folded[i] !== undefined) byKey.set(folded[i]!, 0);
    distinct = rankNaturally([...byKey.keys()], byKey);
    for (let i = 0; i < folded.length; i++) {
      const key = folded[i];
      if (key !== undefined) ranks[i] = byKey.get(key)!;
    }
    const ordered: string[] = new Array(distinct);
    for (const [key, rank] of byKey) ordered[rank] ??= key;
    return { ranks, distinct, rankOf, ordered };
  }
  const values = keys as Float64Array;
  let filled = 0;
  for (let i = 0; i < values.length; i++) if (values[i] === values[i]) filled++;
  const sorted = new Float64Array(filled);
  let k = 0;
  for (let i = 0; i < values.length; i++) if (values[i] === values[i]) sorted[k++] = values[i];
  sorted.sort();
  distinct = 0;
  for (let i = 0; i < sorted.length; i++) if (i === 0 || sorted[i] !== sorted[distinct - 1]) sorted[distinct++] = sorted[i];
  for (let r = 0; r < distinct; r++) rankOf.set(sorted[r], r);
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (v === v) ranks[i] = rankOf.get(v)!;
  }
  return { ranks, distinct, rankOf, ordered: Array.from(sorted.subarray(0, distinct)) };
}

/**
 * Gives `key` a rank in an existing ranking: the rank of an equal key, or a
 * new rank between its neighbours, with every rank above moved up by one so
 * ranks stay whole numbers (the packed sort needs that). Updates the ranking
 * in place.
 */
function insertRank(entry: Pick<SortRanks, 'ranks' | 'distinct' | 'rankOf' | 'ordered' | 'type'>, key: string | number): number {
  const compare =
    entry.type === 'text'
      ? (a: string | number, b: string | number) => naturalCompare(a as string, b as string)
      : (a: string | number, b: string | number) => (a as number) - (b as number);
  const { ordered } = entry;
  let lo = 0;
  let hi = ordered.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (compare(ordered[mid], key) < 0) lo = mid + 1;
    else hi = mid;
  }
  if (lo < ordered.length && compare(ordered[lo], key) === 0) {
    entry.rankOf.set(key, lo);
    return lo;
  }
  const ranks = entry.ranks;
  for (let i = 0; i < ranks.length; i++) if (ranks[i] >= lo) ranks[i]++;
  for (const [k, r] of entry.rankOf) if (r >= lo) entry.rankOf.set(k, r + 1);
  ordered.splice(lo, 0, key);
  entry.rankOf.set(key, lo);
  entry.distinct++;
  return lo;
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
  if (hit) return hit;
  const read = reader(column);
  const size = maxIndex(coreRows);
  const keys: (string | undefined)[] | Float64Array = type === 'text' ? new Array(size) : new Float64Array(size).fill(NaN);
  for (const row of coreRows) {
    const key = keyOf(read(row), type);
    if (key !== undefined) keys[row.index] = key as never;
  }
  const ranked = rankKeys(keys, type);
  // Only editing grids update ranks in place after a reload or an edit, so
  // only they keep the keys and lookups that needs; other grids keep ranks only.
  const result: SortRanks = gridPrivate(column.table).reuseRows
    ? { ...ranked, keys, column, type }
    : { ranks: ranked.ranks, distinct: ranked.distinct, rankOf: new Map(), ordered: [], keys: NO_KEYS, column, type };
  store.set(cacheKey, result);
  return result;
}

const NO_KEYS = new Float64Array(0);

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

function buildRow(build: SearchBuild, row: Row<any, any>): void {
  const { readers } = build;
  let text = '';
  for (let c = 0; c < readers.length; c++) text += readers[c](row) + SEPARATOR;
  build.strings[row.index] = fold(text);
}

/** Builds rows until `stop()` returns true; returns whether every row is built. */
function advance(build: SearchBuild, stop: () => boolean): boolean {
  const { rows } = build;
  let i = build.next;
  while (i < rows.length) {
    const end = Math.min(rows.length, i + 256);
    for (; i < end; i++) buildRow(build, rows[i]);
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

/**
 * Each new value shifts every rank above it (a few milliseconds at 100,000
 * rows), so a reload bringing more new values than this into a column drops
 * that column's ranks, to be rebuilt in one pass on the next sort.
 */
const MAX_RANK_INSERTS = 16;

/**
 * After a reload that kept most rows (see coreRowModel.ts), moves every key
 * built for the previous rows to the new rows' positions and computes keys
 * only for rows built fresh. `from[i]` is new row i's position in the
 * previous rows, or -1. A reloaded value the column has not held before
 * re-ranks that column from its kept keys, without reading any other row.
 */

export function carryColumnKeys(previous: readonly Row<any, any>[], rows: readonly Row<any, any>[], from: Int32Array): void {
  const oldStore = stores.get(previous);
  if (oldStore) {
    const store = storeFor(rows);
    for (const [cacheKey, old] of oldStore) {
      const { type, column } = old;
      const read = reader(column);
      const keys: (string | undefined)[] | Float64Array = type === 'text' ? new Array(rows.length) : new Float64Array(rows.length).fill(NaN);
      const ranks = new Float64Array(rows.length).fill(NaN);
      const unknown: number[] = [];
      for (let i = 0; i < rows.length; i++) {
        const at = from[i];
        if (at >= 0) {
          keys[i] = old.keys[at] as never;
          ranks[i] = old.ranks[at];
          continue;
        }
        const key = keyOf(read(rows[i]), type);
        if (key === undefined || key !== key) continue;
        keys[i] = key as never;
        const rank = old.rankOf.get(key);
        if (rank === undefined) unknown.push(i);
        else ranks[i] = rank;
      }
      if (unknown.length > MAX_RANK_INSERTS) continue;
      // The previous rows' ranking moves to the new rows and is updated in place.
      const entry: SortRanks = { ranks, distinct: old.distinct, rankOf: old.rankOf, ordered: old.ordered, keys, column, type };
      for (const i of unknown) ranks[i] = insertRank(entry, keys[i] as string | number);
      store.set(cacheKey, entry);
    }
    stores.delete(previous);
  }
  const oldBuilds = searchBuilds.get(previous);
  if (oldBuilds) {
    const builds = new Map<string, SearchBuild>();
    for (const [cacheKey, old] of oldBuilds) {
      // Only a finished build is worth carrying; an unfinished one starts over.
      if (old.next < old.rows.length) continue;
      const build: SearchBuild = { strings: new Array(rows.length), rows, readers: old.readers, next: rows.length };
      for (let i = 0; i < rows.length; i++) {
        if (from[i] >= 0) build.strings[i] = old.strings[from[i]];
        else buildRow(build, rows[i]);
      }
      builds.set(cacheKey, build);
    }
    searchBuilds.set(rows, builds);
  }
}

/**
 * Recomputes one cell's sort key and its row's search text after an edit
 * changed the cell's value, without touching any other row.
 */
export function refreshCellKeys(coreRows: readonly Row<any, any>[], row: Row<any, any>, columnId: string): void {
  const store = stores.get(coreRows);
  if (store) {
    for (const entry of store.values()) {
      if (entry.column.id !== columnId) continue;
      const key = keyOf(reader(entry.column)(row), entry.type);
      if (key === undefined || key !== key) {
        entry.keys[row.index] = (entry.type === 'text' ? undefined : NaN) as never;
        entry.ranks[row.index] = NaN;
        continue;
      }
      entry.keys[row.index] = key as never;
      entry.ranks[row.index] = entry.rankOf.get(key) ?? insertRank(entry, key);
    }
  }
  const builds = searchBuilds.get(coreRows);
  if (builds) for (const build of builds.values()) if (row.index < build.next) buildRow(build, row);
}
