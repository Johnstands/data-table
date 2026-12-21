import { SELECT_COLUMN_ID } from '../selection/selection';

export type ExpandedState = Record<string, true>;

/** Id of the built-in chevron column. Apps can't use it for their own columns. */
export const EXPAND_COLUMN_ID = '__expand';

/** The most rows Expand all opens, so the scroll area stays within what browsers can draw. */
export const EXPAND_ALL_LIMIT = 10_000;

/** Whether `id` is open. Ignores inherited keys, so ids like "constructor" work. */
export function isExpanded(expanded: ExpandedState, id: string): boolean {
  return Object.hasOwn(expanded, id);
}

/** Drop ids that are no longer in the data. Returns the same object when nothing changed. */
export function pruneExpanded(expanded: ExpandedState, present: { has(id: string): boolean }): ExpandedState {
  let changed = false;
  const next: ExpandedState = {};
  for (const id of Object.keys(expanded)) {
    if (present.has(id)) next[id] = true;
    else changed = true;
  }
  return changed ? next : expanded;
}

/**
 * The open state Expand all produces: the rows `canExpand` allows, in data
 * order, up to `limit`. Returns the state and how many rows it opened.
 */
export function expandAllOf<T>(
  rows: readonly { id: string; original: T }[],
  canExpand: ((row: T) => boolean) | undefined,
  limit = EXPAND_ALL_LIMIT,
): { expanded: ExpandedState; count: number } {
  const expanded: ExpandedState = {};
  let count = 0;
  for (const row of rows) {
    if (count >= limit) break;
    if (canExpand && !canExpand(row.original)) continue;
    expanded[row.id] = true;
    count++;
  }
  return { expanded, count };
}

/** Whether `id` is one of the grid's own columns (the chevron or the selection checkbox). */
export function isBuiltInColumn(id: string): boolean {
  return id === EXPAND_COLUMN_ID || id === SELECT_COLUMN_ID;
}
