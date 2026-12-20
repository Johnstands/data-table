import { makeObjectMap, tableMemo, type Row, type RowModel } from '@tanstack/react-table';
import type { ColumnType } from './columnMeta';
import { searchableColumns, searchStrings, sortKeys } from './columnKeys';
import { globalSearch } from './filterFns';
import { dataTableSortFns } from './sortFns';
import { activeFrozen } from './editOverlay';
import { gridPrivate } from './tableOptions';

const GRID_SORT_TYPES = new Map<unknown, ColumnType>([
  [dataTableSortFns.jdtText, 'text'],
  [dataTableSortFns.jdtNumber, 'number'],
  [dataTableSortFns.jdtDate, 'date'],
  [dataTableSortFns.jdtBoolean, 'boolean'],
]);

type AnyTable = any;

/**
 * The grid's sorted row model. It sorts by whole-column key arrays (see
 * columnKeys.ts). A column with an app-supplied sort function falls back to
 * calling that function, with TanStack's `sortUndefined` handling.
 */
export function createDataTableSortedRowModel() {
  return (table: AnyTable) =>
    tableMemo({
      feature: 'rowSortingFeature',
      table,
      fnName: 'table.getSortedRowModel',
      memoDeps: () => {
        const overlay = gridPrivate(table).overlay;
        // While rows are frozen their order no longer depends on values, so
        // an edit's status changes don't redo the order.
        const frozen = activeFrozen(table, overlay);
        return [table.atoms.sorting?.get(), table.getPreSortedRowModel(), frozen ?? overlay?.version];
      },
      fn: () => {
        const frozen = activeFrozen(table, gridPrivate(table).overlay);
        return frozen ? frozenRowModel(table, frozen) : sortRowModel(table);
      },
    });
}

type SortKey =
  | { kind: 'keys'; keys: Float64Array; distinct: number; dir: number; undef: unknown }
  | { kind: 'fn'; id: string; fn: (a: Row<any, any>, b: Row<any, any>, id: string) => number; dir: number; undef: unknown };

/**
 * While rows are frozen (R64), the order on screen at the first edit, with
 * rows that arrived since and pass the filters at the end.
 */
function frozenRowModel(table: AnyTable, frozen: { ids: string[]; set: Set<string> }): RowModel<any, any> {
  const pre: RowModel<any, any> = table.getPreSortedRowModel();
  const rows: Row<any, any>[] = [];
  for (const id of frozen.ids) {
    const row = pre.rowsById[id];
    if (row) rows.push(row);
  }
  // Every row found came from `pre`, so equal counts mean nothing new arrived.
  if (rows.length < pre.rows.length) for (const row of pre.rows) if (!frozen.set.has(row.id)) rows.push(row);
  return { rows, flatRows: rows, rowsById: pre.rowsById };
}

function sortRowModel(table: AnyTable): RowModel<any, any> {
  const pre: RowModel<any, any> = table.getPreSortedRowModel();
  const sorting: { id: string; desc: boolean }[] | undefined = table.atoms.sorting?.get();
  if (!pre.rows.length || !sorting?.length) return pre;
  const coreRows: Row<any, any>[] = table.getCoreRowModel().rows;
  const rows = pre.rows;
  const n = rows.length;
  const plan: SortKey[] = [];
  for (const entry of sorting) {
    const column = table.getColumn(entry.id);
    if (!column || !column.getCanSort()) continue;
    const dir = (entry.desc ? -1 : 1) * (column.columnDef.invertSorting ? -1 : 1);
    const fn = column.getSortFn();
    const type = GRID_SORT_TYPES.get(fn);
    if (type) {
      const { ranks, distinct } = sortKeys(coreRows, column, type);
      const keys = new Float64Array(n);
      for (let i = 0; i < n; i++) keys[i] = ranks[rows[i].index];
      plan.push({ kind: 'keys', keys, distinct, dir, undef: column.columnDef.sortUndefined });
    } else {
      plan.push({ kind: 'fn', id: column.id, fn, dir, undef: column.columnDef.sortUndefined });
    }
  }
  if (!plan.length) return pre;
  const packed = packedOrder(plan, n);
  if (packed) {
    const sorted = new Array<Row<any, any>>(n);
    for (let i = 0; i < n; i++) sorted[i] = rows[packed[i]];
    return { rows: sorted, flatRows: sorted, rowsById: pre.rowsById };
  }
  const order = new Array<number>(n);
  for (let i = 0; i < n; i++) order[i] = i;
  order.sort((a, b) => {
    for (let j = 0; j < plan.length; j++) {
      const step = plan[j];
      if (step.kind === 'keys') {
        const ka = step.keys[a];
        const kb = step.keys[b];
        const aBlank = ka !== ka;
        const bBlank = kb !== kb;
        if (aBlank || bBlank) {
          if (aBlank && bBlank) continue;
          if (typeof step.undef === 'number') return (aBlank ? step.undef : -step.undef) * step.dir;
          if (step.undef === 'first') return aBlank ? -1 : 1;
          return aBlank ? 1 : -1;
        }
        if (ka !== kb) return ka < kb ? -step.dir : step.dir;
        continue;
      }
      const ra = rows[a];
      const rb = rows[b];
      if (step.undef) {
        const au = ra.getValue(step.id) === undefined;
        const bu = rb.getValue(step.id) === undefined;
        if (au && bu) continue;
        if (au || bu) {
          if (step.undef === 'first') return au ? -1 : 1;
          if (step.undef === 'last') return au ? 1 : -1;
          const s = au ? (step.undef as number) : -(step.undef as number);
          return s * step.dir;
        }
      }
      const s = step.fn(ra, rb, step.id);
      if (s !== 0) return s * step.dir;
    }
    return rows[a].index - rows[b].index;
  });
  const sorted = order.map((i) => rows[i]);
  return { rows: sorted, flatRows: sorted, rowsById: pre.rowsById };
}

/**
 * Sort by packing each row's ranks and its position into one number, so the
 * engine's native numeric sort does the work instead of a JavaScript
 * comparator. Gives the same order as the comparator: by each key in turn,
 * blanks placed as `sortUndefined` says, ties kept in data order. Returns
 * undefined when a step is an app sort function or the packed number would
 * not be exact.
 */
function packedOrder(plan: SortKey[], n: number): Int32Array | undefined {
  let span = n;
  const widths: number[] = [];
  for (const step of plan) {
    if (step.kind !== 'keys') return undefined;
    // Slots: 0 for blanks first, 1..distinct for values, distinct + 1 for blanks last.
    const width = step.distinct + 2;
    widths.push(width);
    span *= width;
    if (span > Number.MAX_SAFE_INTEGER) return undefined;
  }
  const packed = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let value = 0;
    for (let j = 0; j < plan.length; j++) {
      const step = plan[j] as Extract<SortKey, { kind: 'keys' }>;
      value = value * widths[j] + slot(step, step.keys[i]);
    }
    packed[i] = value * n + i;
  }
  packed.sort();
  const order = new Int32Array(n);
  for (let i = 0; i < n; i++) order[i] = packed[i] % n;
  return order;
}

function slot(step: Extract<SortKey, { kind: 'keys' }>, rank: number): number {
  const last = step.distinct + 1;
  if (rank === rank) return step.dir > 0 ? rank + 1 : step.distinct - rank;
  if (typeof step.undef === 'number' && step.undef !== 0) {
    // Blanks count as the lowest (-1) or highest (1) value, so they follow the direction.
    return (step.undef < 0) === step.dir > 0 ? 0 : last;
  }
  return step.undef === 'first' ? 0 : last;
}

/**
 * The grid's filtered row model. Column filters run as in TanStack; the quick
 * search checks one cached string per row instead of calling a filter per
 * column. Row `columnFilters` flags are kept so faceting still works.
 */
export function createDataTableFilteredRowModel() {
  return (table: AnyTable) =>
    tableMemo({
      feature: 'columnFilteringFeature',
      table,
      fnName: 'table.getFilteredRowModel',
      memoDeps: () => [
        table.getPreFilteredRowModel(),
        table.atoms.columnFilters?.get(),
        table.atoms.globalFilter?.get(),
        // Hiding a column changes which columns the search looks in.
        table.atoms.columnVisibility?.get(),
        // Edits change which rows match, except while rows are frozen: then
        // the shown rows stay until the sort, filters or search change, and a
        // sort releases them, so they must pass the filters again.
        activeFrozen(table, gridPrivate(table).overlay) ?? gridPrivate(table).overlay?.version,
      ],
      fn: () => filterRowModel(table),
    });
}

const NO_FLAGS = Object.freeze(makeObjectMap<any>());

function filterRowModel(table: AnyTable): RowModel<any, any> {
  const pre: RowModel<any, any> = table.getPreFilteredRowModel();
  const columnFilters: { id: string; value: unknown }[] | undefined = table.atoms.columnFilters?.get();
  const globalFilter: unknown = table.atoms.globalFilter?.get();
  const query = globalFilter == null ? '' : (globalSearch.resolveFilterValue!(globalFilter) as string);
  const rows = pre.flatRows;
  const frozen = activeFrozen(table, gridPrivate(table).overlay);
  if (!pre.rows.length || (!columnFilters?.length && !query)) {
    // With nothing filtered every row passes; one shared empty map per field
    // avoids allocating two objects per row on every data load.
    for (const row of rows) {
      row.columnFilters = NO_FLAGS;
      row.columnFiltersMeta = NO_FLAGS;
    }
    return pre;
  }
  const resolved: { id: string; fn: any; value: unknown }[] = [];
  for (const filter of columnFilters ?? []) {
    const column = table.getColumn(filter.id);
    if (!column) continue;
    const fn = column.getFilterFn();
    if (!fn) continue;
    resolved.push({ id: filter.id, fn, value: fn.resolveFilterValue?.(filter.value) ?? filter.value });
  }
  let haystack: string[] | undefined;
  if (query) {
    const searchable = searchableColumns(table);
    haystack = searchable.length ? searchStrings(table.getCoreRowModel().rows, searchable) : undefined;
  }
  const kept: Row<any, any>[] = [];
  const byId = makeObjectMap<Row<any, any>>();
  for (const row of rows) {
    const flags = makeObjectMap<boolean>();
    row.columnFilters = flags;
    row.columnFiltersMeta = makeObjectMap();
    let pass = true;
    for (const f of resolved) {
      const ok = f.fn(row, f.id, f.value);
      flags[f.id] = ok;
      if (!ok) pass = false;
    }
    if (query) {
      const found = haystack ? haystack[row.index].includes(query) : false;
      flags.__global__ = found;
      if (!found) pass = false;
    }
    // A frozen row stays on screen until the sort, filters or search change (R64).
    if (pass || frozen?.set.has(row.id)) {
      kept.push(row);
      byId[row.id] = row;
    }
  }
  return { rows: kept, flatRows: kept, rowsById: byId };
}
