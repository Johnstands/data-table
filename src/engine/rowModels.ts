import { makeObjectMap, tableMemo, type Row, type RowModel } from '@tanstack/react-table';
import type { ColumnType } from './columnMeta';
import { searchableColumns, searchStrings, sortKeys } from './columnKeys';
import { globalSearch } from './filterFns';
import { dataTableSortFns } from './sortFns';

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
      memoDeps: () => [table.atoms.sorting?.get(), table.getPreSortedRowModel()],
      fn: () => sortRowModel(table),
    });
}

type SortKey =
  | { kind: 'keys'; keys: Float64Array; dir: number; undef: unknown }
  | { kind: 'fn'; id: string; fn: (a: Row<any, any>, b: Row<any, any>, id: string) => number; dir: number; undef: unknown };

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
      const all = sortKeys(coreRows, column, type);
      const keys = new Float64Array(n);
      for (let i = 0; i < n; i++) keys[i] = all[rows[i].index];
      plan.push({ kind: 'keys', keys, dir, undef: column.columnDef.sortUndefined });
    } else {
      plan.push({ kind: 'fn', id: column.id, fn, dir, undef: column.columnDef.sortUndefined });
    }
  }
  if (!plan.length) return pre;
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
      memoDeps: () => [table.getPreFilteredRowModel(), table.atoms.columnFilters?.get(), table.atoms.globalFilter?.get()],
      fn: () => filterRowModel(table),
    });
}

function filterRowModel(table: AnyTable): RowModel<any, any> {
  const pre: RowModel<any, any> = table.getPreFilteredRowModel();
  const columnFilters: { id: string; value: unknown }[] | undefined = table.atoms.columnFilters?.get();
  const globalFilter: unknown = table.atoms.globalFilter?.get();
  const query = globalFilter == null ? '' : (globalSearch.resolveFilterValue!(globalFilter) as string);
  const rows = pre.flatRows;
  if (!pre.rows.length || (!columnFilters?.length && !query)) {
    for (const row of rows) {
      row.columnFilters = makeObjectMap();
      row.columnFiltersMeta = makeObjectMap();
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
    if (pass) {
      kept.push(row);
      byId[row.id] = row;
    }
  }
  return { rows: kept, flatRows: kept, rowsById: byId };
}
