import type { RowSelectionState } from '@tanstack/react-table';
import { createContext, useContext, useEffect, useRef } from 'react';
import type { DataTableColumnMeta } from '../engine/columnMeta';
import { pulse, useMotion } from '../motion/motion';
import type { SelectionMode } from '../types';

/** Id of the built-in checkbox column. Apps can't use it for their own columns. */
export const SELECT_COLUMN_ID = '__select';
export const SELECT_COLUMN_WIDTH = 44;

export interface SelectionApi {
  mode: SelectionMode;
  selection: RowSelectionState;
  /** Toggle one row; with `range`, extend from the last toggled row to it. */
  toggle: (rowId: string, range: boolean) => void;
  /** 'all' when every filtered row is selected, 'some' when any row is, else 'none'. */
  allState: 'all' | 'some' | 'none';
  toggleAll: () => void;
}

export const SelectionContext = createContext<SelectionApi | null>(null);

const SELECT_META: DataTableColumnMeta = {
  width: SELECT_COLUMN_WIDTH,
  minWidth: SELECT_COLUMN_WIDTH,
  maxWidth: SELECT_COLUMN_WIDTH,
  filter: false,
  searchable: false,
  resizable: false,
  reorderable: false,
  align: 'center',
};

/** The checkbox column the grid adds, pinned to the start, when selection is on. */
export function selectionColumn(): any {
  return {
    id: SELECT_COLUMN_ID,
    header: () => <SelectAllCheckbox />,
    cell: (ctx: { row: { id: string } }) => <SelectRowCheckbox rowId={ctx.row.id} />,
    enableSorting: false,
    enableColumnFilter: false,
    enableGlobalFilter: false,
    enableHiding: false,
    enablePinning: false,
    meta: SELECT_META,
  };
}

function SelectRowCheckbox({ rowId }: { rowId: string }) {
  const api = useContext(SelectionContext);
  const motion = useMotion();
  if (!api) return null;
  const checked = !!api.selection[rowId];
  return (
    <input
      type={api.mode === 'single' ? 'radio' : 'checkbox'}
      className="jdt-select"
      tabIndex={-1}
      checked={checked}
      aria-label="Select row"
      onChange={() => {}}
      onClick={(e) => {
        e.stopPropagation();
        pulse(motion, e.currentTarget);
        api.toggle(rowId, e.shiftKey);
      }}
    />
  );
}

function SelectAllCheckbox() {
  const api = useContext(SelectionContext);
  const motion = useMotion();
  const ref = useRef<HTMLInputElement>(null);
  // `indeterminate` has no attribute, so set it after every render: the input
  // may be a new element even when the state hasn't changed.
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = api?.allState === 'some';
  });
  if (!api || api.mode === 'single') return <span className="jdt-visually-hidden">Select</span>;
  return (
    <input
      ref={ref}
      type="checkbox"
      className="jdt-select"
      tabIndex={-1}
      checked={api.allState === 'all'}
      aria-label="Select all rows"
      onChange={() => {}}
      onClick={(e) => {
        e.stopPropagation();
        pulse(motion, e.currentTarget);
        api.toggleAll();
      }}
    />
  );
}

/** Selection with every id in `ids` set to `value`, keeping the rest. */
export function setRows(selection: RowSelectionState, ids: readonly string[], value: boolean): RowSelectionState {
  const next: RowSelectionState = { ...selection };
  if (value) for (const id of ids) next[id] = true;
  else for (const id of ids) delete next[id];
  return next;
}

/** Whether all, some or none of `ids` (the filtered rows) are selected. */
export function allStateOf(selection: RowSelectionState, ids: readonly string[]): 'all' | 'some' | 'none' {
  const keys = Object.keys(selection);
  if (!keys.length) return 'none';
  if (!ids.length) return 'some';
  for (const id of ids) if (!selection[id]) return 'some';
  // Every filtered row is selected; rows the filters hide make it 'some'.
  return keys.length === ids.length ? 'all' : 'some';
}

/** Whether every id in `ids` is selected. */
export function allSelected(selection: RowSelectionState, ids: readonly string[]): boolean {
  if (!ids.length) return false;
  for (const id of ids) if (!selection[id]) return false;
  return true;
}

/** The ids from `anchor` to `target` inclusive, in `order`; just `target` if the anchor isn't there. */
export function rangeOf(order: readonly string[], anchor: string | null, target: string): string[] {
  const to = order.indexOf(target);
  const from = anchor === null ? -1 : order.indexOf(anchor);
  if (from < 0 || to < 0) return [target];
  return order.slice(Math.min(from, to), Math.max(from, to) + 1);
}

/** Drop ids that are no longer in the data. Returns the same object when nothing changed. */
export function pruneSelection(selection: RowSelectionState, present: ReadonlySet<string>): RowSelectionState {
  let changed = false;
  const next: RowSelectionState = {};
  for (const id of Object.keys(selection)) {
    if (present.has(id)) next[id] = selection[id];
    else changed = true;
  }
  return changed ? next : selection;
}
