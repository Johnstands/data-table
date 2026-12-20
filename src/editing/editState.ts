/**
 * Unsaved and in-flight cell edits, keyed by row id then column id. Plain
 * JSON-shaped data, so an app can hold it as controlled state.
 */
export type CellEditStatus = 'held' | 'saving' | 'failed' | 'saved';

export interface CellEdit {
  value: unknown;
  /**
   * `held`: waiting for Save (Save-button mode). `saving`: the app's save is
   * running. `failed`: the save was rejected; `error` says why. `saved`: the
   * save succeeded and the value stays shown until the app's new `data`
   * arrives.
   */
  status: CellEditStatus;
  error?: string;
}

export type CellEditsState = Record<string, Record<string, CellEdit>>;

export const NO_EDITS: CellEditsState = Object.freeze({}) as CellEditsState;

export function getEdit(state: CellEditsState, rowId: string, columnId: string): CellEdit | undefined {
  return state[rowId]?.[columnId];
}

export function setEdit(state: CellEditsState, rowId: string, columnId: string, edit: CellEdit): CellEditsState {
  return { ...state, [rowId]: { ...state[rowId], [columnId]: edit } };
}

export function clearEdit(state: CellEditsState, rowId: string, columnId: string): CellEditsState {
  const row = state[rowId];
  if (!row || !(columnId in row)) return state;
  const { [columnId]: _gone, ...rest } = row;
  const next = { ...state };
  if (Object.keys(rest).length) next[rowId] = rest;
  else delete next[rowId];
  return next;
}

/** Every edit as a flat list, in no particular order. */
export function listEdits(state: CellEditsState): Array<{ rowId: string; columnId: string; edit: CellEdit }> {
  const out: Array<{ rowId: string; columnId: string; edit: CellEdit }> = [];
  for (const rowId in state) for (const columnId in state[rowId]) out.push({ rowId, columnId, edit: state[rowId][columnId] });
  return out;
}

/** Waiting for Save, or failed: what the toolbar counts as unsaved and Discard drops. */
export function isUnsaved(edit: CellEdit): boolean {
  return edit.status === 'held' || edit.status === 'failed';
}

export function countUnsaved(state: CellEditsState): number {
  let n = 0;
  for (const rowId in state) for (const columnId in state[rowId]) if (isUnsaved(state[rowId][columnId])) n++;
  return n;
}

/** "1 change", "3 changes", or with a word: "3 unsaved changes". */
export function changesText(n: number, word?: string): string {
  return `${n.toLocaleString()} ${word ? `${word} ` : ''}${n === 1 ? 'change' : 'changes'}`;
}

/**
 * After the app passes new `data`: drops edits for rows that are gone, and
 * `saved` edits for rows still present, whose new value is now in the data.
 * Returns the same object when nothing changed.
 */
export function pruneEdits(state: CellEditsState, hasRow: (rowId: string) => boolean): CellEditsState {
  let next: CellEditsState | undefined;
  for (const rowId in state) {
    if (!hasRow(rowId)) {
      next ??= { ...state };
      delete next[rowId];
      continue;
    }
    for (const columnId in state[rowId]) {
      if (state[rowId][columnId].status !== 'saved') continue;
      next = clearEdit(next ?? state, rowId, columnId);
    }
  }
  return next ?? state;
}
