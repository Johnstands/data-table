import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { DataTableColumnMeta } from '../engine/columnMeta';
import { applyEdits, createEditOverlay, freezeOrder, type EditOverlay } from '../engine/editOverlay';
import { useControllableState } from '../state/useControllableState';
import {
  clearEdit,
  countUnsaved,
  getEdit,
  listEdits,
  NO_EDITS,
  pruneEdits,
  setEdit,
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

function sameValue(a: unknown, b: unknown): boolean {
  if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime();
  return Object.is(a, b) || ((a === undefined || a === null || a === '') && (b === undefined || b === null || b === ''));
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
  const [saving, setSaving] = useState(false);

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
    const next = pruneEdits(current, (id) => !!byId[id]);
    if (next !== current) setEdits(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [o.data]);

  const rowOf = useCallback((rowId: string) => table.getCoreRowModel().rowsById[rowId], [table]);

  /** Whether the cell can be edited now: the column opts in, the row allows it, and it isn't saving. */
  const canEdit = useCallback(
    (rowId: string, colId: string): boolean => {
      if (!on) return false;
      const config = editConfigOf(table.getColumn(colId));
      if (!config) return false;
      const row = rowOf(rowId);
      if (!row) return false;
      if (config.canEdit && config.canEdit(row.original) === false) return false;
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

  const changeOf = useCallback(
    (rowId: string, colId: string, value: unknown): CellChange<TData> | null => {
      const row = rowOf(rowId);
      if (!row) return null;
      // The value in the data, before any edit (the accessor reads edits too).
      const read = (table.getColumn(colId)?.columnDef as any)?.jdtReadRaw;
      const previousValue = read ? read(row.original, row.index) : undefined;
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
        setEdits((prev) => {
          const edit = getEdit(prev, rowId, columnId);
          // A newer edit to the same cell wins.
          if (!edit || edit.status !== 'saving' || !sameValue(edit.value, value)) return prev;
          return setEdit(prev, rowId, columnId, { value, status: 'saved' });
        });
        announce(`${nameOf(columnId)} saved`);
      } catch (error) {
        const message = messageOf(error);
        setEdits((prev) => {
          const edit = getEdit(prev, rowId, columnId);
          if (!edit || edit.status !== 'saving' || !sameValue(edit.value, value)) return prev;
          return setEdit(prev, rowId, columnId, { value, status: 'failed', error: message });
        });
        announce(`${nameOf(columnId)} not saved: ${message}`);
      }
    },
    [setEdits],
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
      if (sameValue(current, value) && existing?.status !== 'failed') return null;
      const change = changeOf(rowId, colId, value);
      if (!change) return null;
      if (existing && existing.status !== 'failed' && sameValue(change.previousValue, value)) {
        // Edited back to the saved value: nothing left to save in Save-button mode.
        if (editMode === 'save-button') {
          setEdits((prev) => clearEdit(prev, rowId, colId));
          return null;
        }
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
    const pending = listEdits(editsRef.current).filter(({ edit }) => edit.status === 'held' || edit.status === 'failed');
    if (!pending.length || saving) return;
    const changes = pending.map(({ rowId, columnId, edit }) => changeOf(rowId, columnId, edit.value)).filter(Boolean) as CellChange<TData>[];
    const key = (rowId: string, columnId: string) => `${rowId}\u0000${columnId}`;
    const sent = new Map(changes.map((c) => [key(c.rowId, c.columnId), c.value]));
    const mark = (status: 'saving' | 'saved' | 'failed', failed?: Map<string, string>) =>
      setEdits((prev) => {
        let next = prev;
        for (const [k, value] of sent) {
          const [rowId, columnId] = k.split('\u0000');
          const edit = getEdit(next, rowId, columnId);
          // Skip cells edited again while the save ran.
          if (!edit || (status !== 'saving' && (edit.status !== 'saving' || !sameValue(edit.value, value)))) continue;
          const error = failed?.get(k);
          next = setEdit(next, rowId, columnId, error ? { value, status: 'failed', error } : { value, status });
        }
        return next;
      });
    setSaving(true);
    mark('saving');
    try {
      const result = await onSaveEdits?.(changes);
      const failed = new Map((result && result.failed ? result.failed : []).map((f) => [key(f.rowId, f.columnId), f.error || 'Could not save this change']));
      mark('saved', failed);
      const saved = changes.length - failed.size;
      announce(
        failed.size
          ? `${saved.toLocaleString()} saved, ${failed.size.toLocaleString()} not saved`
          : `${saved.toLocaleString()} ${saved === 1 ? 'change' : 'changes'} saved`,
      );
    } catch (error) {
      const message = messageOf(error);
      mark('failed', new Map([...sent.keys()].map((k) => [k, message])));
      announce(`Changes not saved: ${message}`);
    } finally {
      setSaving(false);
    }
  }, [saving, changeOf, setEdits]);

  const discardEdits = useCallback(() => {
    setOpen(null);
    setEdits((prev) => {
      let next = prev;
      for (const { rowId, columnId, edit } of listEdits(prev)) {
        if (edit.status === 'held' || edit.status === 'failed') next = clearEdit(next, rowId, columnId);
      }
      return next;
    });
    optionsRef.current.announce('Changes discarded');
  }, [setEdits]);

  return {
    on,
    editMode,
    overlay,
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

export type EditingApi = ReturnType<typeof useEditing>;
