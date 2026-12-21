import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { DataTableColumnMeta } from '../engine/columnMeta';
import { rawValueOf } from '../engine/columns';
import { sameValue } from '../engine/values';
import { applyEdits, createEditOverlay, freezeOrder, type EditOverlay } from '../engine/editOverlay';
import { useControllableState } from '../state/useControllableState';
import {
  clearEdit,
  changesText,
  countUnsaved,
  getEdit,
  isUnsaved,
  listEdits,
  NO_EDITS,
  pruneEdits,
  setEdit,
  type CellEdit,
  type CellEditsState,
} from './editState';
import type { CellChange, ColumnEditConfig, EditMode, SaveEditsResult } from './types';

/** The cell whose editor is open, and the value it opened with. */
export interface OpenEditor {
  rowId: string;
  colId: string;
  /** The value the editor starts from: the cell's value, or the typed character that started the edit. */
  initial: unknown;
  /** True when a typed character started the edit, replacing the old value. */
  typed: boolean;
}

/** Where focus goes after a commit: down (Enter), right (Tab), or stay. */
export type CommitMove = 'down' | 'up' | 'right' | 'left' | 'stay';

interface Options<TData> {
  table: any;
  /** From `useEditOverlay`: present only when editing is on. */
  overlay: EditOverlay | undefined;
  editMode: EditMode | undefined;
  getRowId: ((row: TData, index: number) => string) | undefined;
  data: TData[];
  /** Server mode: rows missing from `data` are on another page, so their edits are kept. */
  keepMissingRows?: boolean;
  cellEdits: CellEditsState | undefined;
  initialCellEdits: CellEditsState | undefined;
  onCellEditsChange: ((edits: CellEditsState) => void) | undefined;
  onCellEdit: ((change: CellChange<TData>) => void | Promise<void>) | undefined;
  onSaveEdits: ((changes: CellChange<TData>[]) => SaveEditsResult | Promise<SaveEditsResult>) | undefined;
  announce: (message: string) => void;
  nameOf: (colId: string) => string;
}

export function editConfigOf(column: any): ColumnEditConfig | undefined {
  return (column?.columnDef?.meta as DataTableColumnMeta | undefined)?.edit;
}

function messageOf(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === 'string' && error) return error;
  return 'Could not save this change';
}

const copyKey = (rowId: string, colId: string) => `${rowId}\u0000${colId}`;

const isEmpty = (value: unknown) => value === undefined || value === null || value === '';

/** Equal for editing: blank, null and undefined all count as the same empty value. */
function sameEditValue(a: unknown, b: unknown): boolean {
  return sameValue(a, b) || (isEmpty(a) && isEmpty(b));
}

/** Whether the column's edit settings allow editing this row. */
export function isCellEditable(config: ColumnEditConfig | undefined, original: unknown): boolean {
  return !!config && (!config.canEdit || config.canEdit(original as never) !== false);
}

/**
 * Records a save's outcome, unless the cell was edited again while it ran:
 * the newer edit wins.
 */
function settleSave(prev: CellEditsState, rowId: string, columnId: string, sentValue: unknown, outcome: CellEdit): CellEditsState {
  const edit = getEdit(prev, rowId, columnId);
  if (!edit || edit.status !== 'saving' || !sameEditValue(edit.value, sentValue)) return prev;
  return setEdit(prev, rowId, columnId, outcome);
}

/**
 * The object through which edited values reach the engine, made before the
 * columns are prepared. Only editing grids get one, so other grids pay nothing.
 */
export function useEditOverlay<TData>(
  editMode: EditMode | undefined,
  getRowId: ((row: TData, index: number) => string) | undefined,
): EditOverlay | undefined {
  const ref = useRef<EditOverlay | null>(null);
  if (!editMode) return undefined;
  const rowIdOf = (getRowId ?? ((_: TData, index: number) => String(index))) as (row: any, index: number) => string;
  if (!ref.current) ref.current = createEditOverlay(rowIdOf);
  ref.current.rowIdOf = rowIdOf;
  return ref.current;
}

/**
 * Cell editing: the edits state, the overlay that feeds edited values to the
 * engine, the open editor, and saving in both modes. Inactive (and free) when
 * `editMode` is unset.
 */
export function useEditing<TData>(o: Options<TData>) {
  const { table, editMode } = o;
  const on = editMode === 'immediate' || editMode === 'save-button';
  const [edits, setEdits] = useControllableState(o.cellEdits, o.initialCellEdits ?? NO_EDITS, o.onCellEditsChange);
  const editsRef = useRef(edits);
  editsRef.current = edits;
  const optionsRef = useRef(o);
  optionsRef.current = o;

  const overlay = o.overlay;

  const [open, setOpen] = useState<OpenEditor | null>(null);
  /**
   * Each edit's row record and previous value, copied when the edit is made,
   * so a save can still send it after its row has left the loaded page
   * (server mode). Kept out of the public edits state.
   */
  const copies = useRef(new Map<string, { row: TData; previousValue: unknown }>());
  const [saving, setSaving] = useState(false);
  // Set synchronously, so a second Save in the same tick sends nothing.
  const savingRef = useRef(false);

  // Keep the overlay pointed at the current edits before the row models run.
  // Idempotent: the same edits object does nothing.
  if (overlay) applyEdits(table, overlay, edits);

  useEffect(() => {
    if (on && !o.getRowId) {
      console.warn('[@jxyeverfight/data-table] `editMode` needs `getRowId`, so edits follow records, not positions.');
    }
  }, [on, o.getRowId]);

  // New data: drop edits for rows that are gone, and saved edits now in the data.
  useEffect(() => {
    if (!on) return;
    const current = editsRef.current;
    if (current === NO_EDITS || !Object.keys(current).length) return;
    const byId = table.getCoreRowModel().rowsById;
    const keep = optionsRef.current.keepMissingRows;
    const next = pruneEdits(current, (id) => keep || !!byId[id]);
    if (next !== current) setEdits(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [o.data]);

  // Copies outlive nothing: an edit that is gone takes its copy with it.
  useEffect(() => {
    for (const key of copies.current.keys()) {
      const [rowId, colId] = key.split('\u0000');
      if (!getEdit(edits, rowId!, colId!)) copies.current.delete(key);
    }
  }, [edits]);

  const rowOf = useCallback((rowId: string) => table.getCoreRowModel().rowsById[rowId], [table]);

  /** Whether the cell can be edited now: the column opts in, the row allows it, and it isn't saving. */
  const canEdit = useCallback(
    (rowId: string, colId: string): boolean => {
      if (!on) return false;
      const row = rowOf(rowId);
      if (!row || !isCellEditable(editConfigOf(table.getColumn(colId)), row.original)) return false;
      return getEdit(editsRef.current, rowId, colId)?.status !== 'saving';
    },
    [on, table, rowOf],
  );

  const startEdit = useCallback(
    (rowId: string, colId: string, typed?: string): boolean => {
      if (!canEdit(rowId, colId)) return false;
      const value = rowOf(rowId)?.getValue(colId);
      setOpen({ rowId, colId, initial: typed ?? value, typed: typed !== undefined });
      return true;
    },
    [canEdit, rowOf],
  );

  const cancelEdit = useCallback(() => setOpen(null), []);

  /**
   * A just-saved edit whose value the data already holds (the app reloaded
   * before its save call returned) is finished: no later reload will prune it.
   */
  const dropIfInData = useCallback(
    (state: CellEditsState, rowId: string, colId: string, value: unknown): CellEditsState => {
      if (getEdit(state, rowId, colId)?.status !== 'saved') return state;
      const row = rowOf(rowId);
      if (!row || !sameEditValue(rawValueOf(table.getColumn(colId), row.original, row.index), value)) return state;
      return clearEdit(state, rowId, colId);
    },
    [table, rowOf],
  );

  const changeOf = useCallback(
    (rowId: string, colId: string, value: unknown): CellChange<TData> | null => {
      const row = rowOf(rowId);
      if (!row) {
        // Off the loaded page: use the copy made with the edit, if there is one.
        const copy = copies.current.get(copyKey(rowId, colId));
        return copy ? { rowId, columnId: colId, row: copy.row, value, previousValue: copy.previousValue } : null;
      }
      const previousValue = rawValueOf(table.getColumn(colId), row.original, row.index);
      return { rowId, columnId: colId, row: row.original, value, previousValue };
    },
    [table, rowOf],
  );

  const saveOne = useCallback(
    async (change: CellChange<TData>) => {
      const { onCellEdit, announce, nameOf } = optionsRef.current;
      const { rowId, columnId, value } = change;
      try {
        await onCellEdit?.(change);
        setEdits((prev) => dropIfInData(settleSave(prev, rowId, columnId, value, { value, status: 'saved' }), rowId, columnId, value));
        announce(`${nameOf(columnId)} saved`);
      } catch (error) {
        const message = messageOf(error);
        setEdits((prev) => settleSave(prev, rowId, columnId, value, { value, status: 'failed', error: message }));
        announce(`${nameOf(columnId)} not saved: ${message}`);
      }
    },
    [setEdits, dropIfInData],
  );

  /**
   * Validates and records an edit. Returns the validation message when the
   * value is rejected (the editor stays open), or null when it was accepted.
   */
  const commitEdit = useCallback(
    (rowId: string, colId: string, value: unknown): string | null => {
      const config = editConfigOf(table.getColumn(colId));
      const row = rowOf(rowId);
      if (!config || !row) {
        setOpen(null);
        return null;
      }
      const message = config.validate?.(value as never, row.original);
      if (typeof message === 'string' && message) return message;
      setOpen(null);
      const existing = getEdit(editsRef.current, rowId, colId);
      const current = row.getValue(colId);
      // An unchanged value records nothing, except to retry a failed save.
      if (sameEditValue(current, value) && existing?.status !== 'failed') return null;
      const change = changeOf(rowId, colId, value);
      if (!change) return null;
      copies.current.set(copyKey(rowId, colId), { row: change.row, previousValue: change.previousValue });
      // Only a held edit can be undone by typing the old value back: a saved
      // one has already reached the app, so reverting it is a new change.
      const backToSaved = existing?.status === 'held' && sameEditValue(change.previousValue, value);
      if (backToSaved && editMode === 'save-button') {
        setEdits((prev) => clearEdit(prev, rowId, colId));
        return null;
      }
      freezeOrder(table, overlay!);
      if (editMode === 'save-button') {
        setEdits((prev) => setEdit(prev, rowId, colId, { value, status: 'held' }));
      } else {
        setEdits((prev) => setEdit(prev, rowId, colId, { value, status: 'saving' }));
        void saveOne(change);
      }
      return null;
    },
    [table, rowOf, changeOf, editMode, overlay, setEdits, saveOne],
  );

  const unsavedCount = useMemo(() => (on ? countUnsaved(edits) : 0), [on, edits]);

  const saveEdits = useCallback(async () => {
    const { onSaveEdits, announce } = optionsRef.current;
    const pending = listEdits(editsRef.current).filter(({ edit }) => isUnsaved(edit));
    if (!pending.length || savingRef.current) return;
    // An edit whose row was never loaded (restored state for another page)
    // has no record to send, so it stays held until that page loads.
    const changes = pending.map(({ rowId, columnId, edit }) => changeOf(rowId, columnId, edit.value)).filter(Boolean) as CellChange<TData>[];
    if (!changes.length) return;
    const key = (rowId: string, columnId: string) => `${rowId}\u0000${columnId}`;
    const markSaving = () =>
      setEdits((prev) => {
        let next = prev;
        for (const { rowId, columnId, value } of changes) {
          if (getEdit(next, rowId, columnId)) next = setEdit(next, rowId, columnId, { value, status: 'saving' });
        }
        return next;
      });
    const settle = (errorOf: (k: string) => string | undefined) =>
      setEdits((prev) => {
        let next = prev;
        for (const { rowId, columnId, value } of changes) {
          const error = errorOf(key(rowId, columnId));
          next = settleSave(next, rowId, columnId, value, error ? { value, status: 'failed', error } : { value, status: 'saved' });
          if (!error) next = dropIfInData(next, rowId, columnId, value);
        }
        return next;
      });
    savingRef.current = true;
    setSaving(true);
    markSaving();
    try {
      const result = await onSaveEdits?.(changes);
      const failed = new Map((result && result.failed ? result.failed : []).map((f) => [key(f.rowId, f.columnId), f.error || 'Could not save this change']));
      settle((k) => failed.get(k));
      const saved = changes.length - failed.size;
      announce(
        failed.size
          ? `${saved.toLocaleString()} saved, ${failed.size.toLocaleString()} not saved`
          : `${changesText(saved)} saved`,
      );
    } catch (error) {
      const message = messageOf(error);
      settle(() => message);
      announce(`Changes not saved: ${message}`);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }, [changeOf, setEdits, dropIfInData]);

  const discardEdits = useCallback(() => {
    setOpen(null);
    setEdits((prev) => {
      let next = prev;
      for (const { rowId, columnId, edit } of listEdits(prev)) {
        if (isUnsaved(edit)) next = clearEdit(next, rowId, columnId);
      }
      return next;
    });
    optionsRef.current.announce('Changes discarded');
  }, [setEdits]);

  return {
    on,
    edits,
    open,
    saving,
    unsavedCount,
    canEdit,
    startEdit,
    cancelEdit,
    commitEdit,
    saveEdits,
    discardEdits,
  };
}
