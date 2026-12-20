import type { CellEdit, CellEditsState } from '../editing/editState';
import { NO_EDITS } from '../editing/editState';
import { refreshCellKeys } from './columnKeys';
import { clearRowKeys } from './keys';

/**
 * Rows held in place while edits are made: the order on screen at the
 * first edit, kept until the sort, filters or search change.
 */
export interface FrozenOrder {
  ids: string[];
  set: Set<string>;
  sorting: unknown;
  columnFilters: unknown;
  globalFilter: unknown;
}

/**
 * How edited values reach the engine. The grid's prepared accessors read
 * `edits` through this object, so sorting, filtering, search and cells all see
 * the value on screen. `version` changes whenever an edited value does, so
 * the row models re-run.
 */
export interface EditOverlay {
  edits: CellEditsState;
  version: number;
  rowIdOf: (original: any, index: number) => string;
  frozen: FrozenOrder | null;
  /**
   * The edits by row record, so reading a value never has to work out a row
   * id. Null when there are no edits. Rebuilt whenever the edits or the rows
   * change (`indexEdits`).
   */
  byOriginal: WeakMap<object, Record<string, CellEdit>> | null;
}

export const NO_EDIT: unique symbol = Symbol('no edit');

export function createEditOverlay(rowIdOf: (original: any, index: number) => string): EditOverlay {
  return { edits: NO_EDITS, version: 0, rowIdOf, frozen: null, byOriginal: null };
}

export function overlayValue(overlay: EditOverlay, original: any, index: number, columnId: string): unknown {
  const map = overlay.byOriginal;
  if (!map) return NO_EDIT;
  const edit =
    typeof original === 'object' && original !== null
      ? map.get(original)?.[columnId]
      : overlay.edits[overlay.rowIdOf(original, index)]?.[columnId];
  return edit ? edit.value : NO_EDIT;
}

/** Points each edited row's record at its edits; call when the edits or the rows change. */
export function indexEdits(overlay: EditOverlay, rowsById: Record<string, { original: any }>): void {
  let map: WeakMap<object, Record<string, CellEdit>> | null = null;
  for (const rowId in overlay.edits) {
    const original = rowsById[rowId]?.original;
    if (typeof original !== 'object' || original === null) continue;
    (map ??= new WeakMap()).set(original, overlay.edits[rowId]);
  }
  // Rows whose records aren't objects are looked up by id instead.
  overlay.byOriginal = map ?? (Object.keys(overlay.edits).length ? new WeakMap() : null);
}

function changedCells(prev: CellEditsState, next: CellEditsState): Array<[string, string]> {
  const out: Array<[string, string]> = [];
  for (const rowId in prev) {
    for (const columnId in prev[rowId]) {
      if (next[rowId]?.[columnId]?.value !== prev[rowId][columnId].value || !next[rowId]?.[columnId]) out.push([rowId, columnId]);
    }
  }
  for (const rowId in next) {
    for (const columnId in next[rowId]) if (!prev[rowId]?.[columnId]) out.push([rowId, columnId]);
  }
  return out;
}

/**
 * Points the overlay at new edits and clears every cached value and key of
 * the cells whose value changed, so the next row model reads them again.
 */
export function applyEdits(table: any, overlay: EditOverlay, next: CellEditsState): void {
  if (next === overlay.edits) return;
  const changed = changedCells(overlay.edits, next);
  overlay.edits = next;
  const core = table.getCoreRowModel();
  indexEdits(overlay, core.rowsById);
  if (!changed.length) return;
  overlay.version++;
  for (const [rowId, columnId] of changed) {
    const row = core.rowsById[rowId];
    if (!row) continue;
    delete row._valuesCache[columnId];
    delete row._uniqueValuesCache[columnId];
    clearRowKeys(row, columnId);
    refreshCellKeys(core.rows, row, columnId);
  }
}

function sortFilterSearch(table: any): [unknown, unknown, unknown] {
  return [table.atoms.sorting?.get(), table.atoms.columnFilters?.get(), table.atoms.globalFilter?.get()];
}

/** The frozen order, if it still applies; a changed sort, filter or search releases it. */
export function activeFrozen(table: any, overlay: EditOverlay | undefined): FrozenOrder | null {
  const frozen = overlay?.frozen;
  if (!frozen) return null;
  const [sorting, columnFilters, globalFilter] = sortFilterSearch(table);
  if (sorting === frozen.sorting && columnFilters === frozen.columnFilters && globalFilter === frozen.globalFilter) return frozen;
  overlay!.frozen = null;
  return null;
}

/**
 * Holds the rows on screen in place before an edit is applied. Only needed
 * while a sort, filter or search is active; otherwise rows already stay in
 * data order.
 */
export function freezeOrder(table: any, overlay: EditOverlay): void {
  if (activeFrozen(table, overlay)) return;
  const [sorting, columnFilters, globalFilter] = sortFilterSearch(table);
  const active =
    (sorting as unknown[] | undefined)?.length || (columnFilters as unknown[] | undefined)?.length || globalFilter;
  if (!active) return;
  const ids: string[] = table.getSortedRowModel().rows.map((r: any) => r.id);
  overlay.frozen = { ids, set: new Set(ids), sorting, columnFilters, globalFilter };
}
