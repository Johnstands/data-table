import { buildSearchStringsStep, searchableColumns } from './columnKeys';

/** Wall-clock budget per slice, so a slice never delays a frame noticeably. */
const SLICE_MS = 8;

type Idle = (cb: (deadline: { timeRemaining(): number }) => void) => number;

const requestIdle: Idle =
  typeof requestIdleCallback === 'function'
    ? (cb) => requestIdleCallback(cb, { timeout: 500 })
    : (cb) => setTimeout(() => cb({ timeRemaining: () => SLICE_MS }), 16) as unknown as number;
const cancelIdle = (id: number) =>
  typeof cancelIdleCallback === 'function' ? cancelIdleCallback(id) : clearTimeout(id);

/**
 * Builds the quick-search text for the table's current data in small idle
 * slices. Returns a cancel function. Calls `onDone` once every row is built.
 */
export function startBackgroundSearchBuild(table: any, onDone?: () => void): () => void {
  const rows = table.getCoreRowModel().rows;
  const columns = searchableColumns(table);
  if (!rows.length || !columns.length) {
    onDone?.();
    return () => {};
  }
  let id = 0;
  let cancelled = false;
  const slice = (deadline: { timeRemaining(): number }) => {
    if (cancelled) return;
    const start = performance.now();
    const budget = Math.min(SLICE_MS, Math.max(1, deadline.timeRemaining()));
    const done = buildSearchStringsStep(rows, columns, () => performance.now() - start >= budget);
    if (done) onDone?.();
    else id = requestIdle(slice);
  };
  id = requestIdle(slice);
  return () => {
    cancelled = true;
    cancelIdle(id);
  };
}
