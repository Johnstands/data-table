import { constructRow, makeObjectMap, skipFirstRun, tableMemo, type Row, type RowModel } from '@tanstack/react-table';
import { carryColumnKeys } from './columnKeys';
import { gridPrivate } from './tableOptions';
import { indexEdits } from './editOverlay';
import { sameValue } from './values';

type AnyTable = any;

/**
 * The grid's core row model. Grids without editing build every row from
 * scratch on each new `data` array, exactly as TanStack does. Editing grids
 * (`reuseRows`) keep the row objects of records that did not change, so the
 * reload after a save costs time for the changed rows only.
 */
export function createDataTableCoreRowModel() {
  return (table: AnyTable) => {
    let previous: RowModel<any, any> | undefined;
    let previousAccessors: unknown[] = [];
    return tableMemo({
      feature: 'coreRowModelsFeature',
      table,
      fnName: 'table.getCoreRowModel',
      memoDeps: () => [table.options.data],
      fn: () => {
        const data: readonly unknown[] = table.options.data;
        // Rows keep values computed by the accessors they were built with, so
        // new accessors (columns redefined) rule out reusing them.
        const accessors = accessorsOf(table);
        const sameAccessors = accessors.length === previousAccessors.length && accessors.every((a, i) => a === previousAccessors[i]);
        previousAccessors = accessors;
        const reuse = gridPrivate(table).reuseRows && previous && sameAccessors && !table.options.getSubRows;
        const next = reuse ? reuseRows(table, previous!, data) : buildRows(table, data);
        if (!reuse) {
          const overlay = gridPrivate(table).overlay;
          if (overlay?.byOriginal) indexEdits(overlay, next.rowsById);
        }
        previous = next;
        return next;
      },
      onAfterUpdate: skipFirstRun(() => {
        table.autoResetExpanded?.();
        table.autoResetPageIndex?.();
        table.autoResetSorting?.();
        table.autoResetCellSelection?.();
      }),
    });
  };
}

/** TanStack's own core row model: every row built fresh, with sub-rows. */
function buildRows(table: AnyTable, data: readonly unknown[]): RowModel<any, any> {
  const model: RowModel<any, any> = { rows: [], flatRows: [], rowsById: makeObjectMap() };
  const access = (originals: readonly unknown[], depth: number, parent?: Row<any, any>): Row<any, any>[] => {
    const rows: Row<any, any>[] = [];
    for (let i = 0; i < originals.length; i++) {
      const original = originals[i];
      const row = constructRow(table, table.getRowId(original, i, parent), original as any, i, depth, undefined, parent?.id) as Row<any, any>;
      model.flatRows.push(row);
      model.rowsById[row.id] = row;
      rows.push(row);
      if (table.options.getSubRows) {
        row.originalSubRows = table.options.getSubRows(original, i);
        if (row.originalSubRows?.length) row.subRows = access(row.originalSubRows, depth + 1, row);
      }
    }
    return rows;
  };
  model.rows = access(data, 0);
  return model;
}

/** Above this share of changed rows, carrying keys forward costs more than rebuilding them. */
const CARRY_LIMIT = 0.5;

function accessorsOf(table: AnyTable): Array<(original: any, index: number) => unknown> {
  const accessors: Array<(original: any, index: number) => unknown> = [];
  for (const column of table.getAllLeafColumns()) if (column.accessorFn) accessors.push(column.accessorFn);
  return accessors;
}

function reuseRows(table: AnyTable, previous: RowModel<any, any>, data: readonly unknown[]): RowModel<any, any> {
  const accessors = accessorsOf(table);
  const n = data.length;
  const before = previous.rows;
  const rows = new Array<Row<any, any>>(n);
  // For each new position, the row's position in the previous rows, or -1 when built fresh.
  const from = new Int32Array(n);
  const taken = new Set<string>();
  // Same records in the same places: the previous id lookup can be kept, which
  // saves building a 100,000-key object on every save.
  let samePlaces = n === before.length;
  let rebuilt = 0;
  for (let i = 0; i < n; i++) {
    const original = data[i];
    const here = before[i];
    if (here && here.original === original && here.index === i) {
      rows[i] = here;
      from[i] = i;
      continue;
    }
    const id = table.getRowId(original, i);
    const old = previous.rowsById[id];
    let row: Row<any, any> | undefined;
    if (old && !taken.has(id) && rows[old.index] !== old) {
      if (old.original === original) row = old;
      else if (accessors.every((read) => sameValue(read(old.original, old.index), read(original, i)))) {
        // A refetched record with the same values: its cached keys still hold.
        old.original = original;
        row = old;
      }
    }
    if (row) {
      from[i] = row.index;
      row.index = i;
    } else {
      row = constructRow(table, id, original as any, i, 0) as Row<any, any>;
      from[i] = -1;
      rebuilt++;
    }
    taken.add(id);
    rows[i] = row;
    if (samePlaces && here?.id !== id) samePlaces = false;
  }
  let rowsById: Record<string, Row<any, any>>;
  if (samePlaces) {
    rowsById = previous.rowsById;
    for (let i = 0; i < n; i++) if (from[i] !== i) rowsById[rows[i].id] = rows[i];
  } else {
    rowsById = makeObjectMap<Row<any, any>>();
    for (let i = 0; i < n; i++) rowsById[rows[i].id] = rows[i];
  }
  const model: RowModel<any, any> = { rows, flatRows: rows, rowsById };
  // New records for edited rows: point the edits at them before any key is read.
  const overlay = gridPrivate(table).overlay;
  if (overlay?.byOriginal) indexEdits(overlay, rowsById);
  if (rebuilt <= n * CARRY_LIMIT) carryColumnKeys(before, rows, from);
  return model;
}
