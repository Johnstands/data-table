import { constructTable, tableFeatures } from '@tanstack/table-core';
import { storeReactivityBindings } from '@tanstack/table-core/store-reactivity-bindings';
import { dataTableFeatures } from '../src/engine/features';
import { detectColumnTypes, prepareColumns } from '../src/engine/columns';
import { startBackgroundSearchBuild } from '../src/engine/backgroundSearch';
import { distinctValues } from '../src/engine/distinct';
import { GRID_TABLE_OPTIONS } from '../src/engine/tableOptions';
import { FILTER_STATE_VERSION } from '../src/engine/filterState';
import { BENCH_COLUMNS, generateRows, type BenchRow } from './generate';

const features = tableFeatures({ ...dataTableFeatures, coreReactivityFeature: storeReactivityBindings() });

function makeTable(data: BenchRow[], grid?: Record<string, unknown>) {
  const types = detectColumnTypes(BENCH_COLUMNS as any, data);
  const table = constructTable({
    ...GRID_TABLE_OPTIONS,
    features,
    columns: prepareColumns(BENCH_COLUMNS as any, types),
    data,
    getRowId: (r: BenchRow) => r.id,
    // As in the grid without `paginated`: every row, no pages.
    manualPagination: true,
    ...(grid ? { _jdtGrid: grid } : {}),
  } as any) as any;
  table.getRowModel(); // the unsorted, unfiltered first render
  return table;
}

function median(values: number[]): number {
  const sorted = [...values].sort((x, y) => x - y);
  return sorted[Math.floor(sorted.length / 2)];
}

function time(fn: () => void): number {
  const t0 = performance.now();
  fn();
  return Math.round(performance.now() - t0);
}

const contains = (value: string) => ({
  v: FILTER_STATE_VERSION,
  kind: 'conditions',
  join: 'and',
  conditions: [{ op: 'contains', value }],
});

/** Each timing is one user action, from state change to the finished row model. */
export async function runEngineBench(): Promise<{ results: Record<string, number>; info: Record<string, number> }> {
  const data = generateRows();
  const results: Record<string, number> = {};
  const info: Record<string, number> = {};
  const fresh = () => makeTable(data);

  let t = fresh();
  results['first sort, text (cold)'] = time(() => {
    t.setSorting([{ id: 'name', desc: false }]);
    t.getRowModel();
  });
  results['reverse sort, text (warm)'] = time(() => {
    t.setSorting([{ id: 'name', desc: true }]);
    t.getRowModel();
  });
  t = fresh();
  results['first sort, number (cold)'] = time(() => {
    t.setSorting([{ id: 'amount', desc: false }]);
    t.getRowModel();
  });
  t = fresh();
  results['first sort, date (cold)'] = time(() => {
    t.setSorting([{ id: 'joined', desc: false }]);
    t.getRowModel();
  });
  results['multi-sort, church then age'] = time(() => {
    t.setSorting([
      { id: 'church', desc: false },
      { id: 'age', desc: false },
    ]);
    t.getRowModel();
  });
  t = fresh();
  results['text filter (cold)'] = time(() => {
    t.setColumnFilters([{ id: 'name', value: contains('grace') }]);
    t.getRowModel();
  });
  results['checklist values, 2,000 churches'] = time(() => {
    distinctValues(t.getCoreRowModel().rows, 'church', 'text');
  });
  // The grid builds the search text in idle time after data loads. Measure the
  // first search the way a user meets it: after that background build.
  t = fresh();
  const buildStart = performance.now();
  await new Promise<void>((done) => startBackgroundSearchBuild(t, done));
  info['background search build finishes after (wall clock)'] = Math.round(performance.now() - buildStart);
  results['first quick search'] = time(() => {
    t.setGlobalFilter('reyes');
    t.getRowModel();
  });
  // Before the background build has run: a search typed the instant data
  // arrives builds everything itself. Reported, not gated.
  const cold = fresh();
  info['quick search before the background build'] = time(() => {
    cold.setGlobalFilter('reyes');
    cold.getRowModel();
  });
  results['filter plus search plus sort'] = time(() => {
    t.setColumnFilters([{ id: 'gender', value: { v: FILTER_STATE_VERSION, kind: 'set', mode: 'include', values: ['Female'] } }]);
    t.setGlobalFilter('cruz');
    t.setSorting([{ id: 'age', desc: false }]);
    t.getRowModel();
  });
  // Replacing the data frees the old rows, so this one action swings with
  // garbage collection. Report the median of three runs, each on new data.
  const replaceRuns: number[] = [];
  for (const seed of [7, 8, 9]) {
    const reloaded = fresh();
    const replacement = generateRows(100_000, seed);
    replaceRuns.push(
      time(() => {
        reloaded.setOptions((prev: any) => ({ ...prev, data: replacement }));
        reloaded.setSorting([{ id: 'name', desc: false }]);
        reloaded.getRowModel();
      }),
    );
  }
  results['replace all data, then sort (median of 3)'] = median(replaceRuns);
  info['replace all data, then sort, slowest of 3'] = Math.max(...replaceRuns);
  // Editing grids (editMode set): the app saves one cell and passes a new
  // array that keeps every other row object. Median of three, sorted by name.
  const saveRuns: number[] = [];
  const refetchRuns: number[] = [];
  for (let run = 0; run < 3; run++) {
    const editing = makeTable(data, { reuseRows: true });
    editing.setSorting([{ id: 'name', desc: false }]);
    editing.getRowModel();
    const at = 500 + run;
    const next = data.slice();
    next[at] = { ...data[at], name: `Zed Edited ${run}` };
    saveRuns.push(
      time(() => {
        editing.setOptions((prev: any) => ({ ...prev, data: next }));
        editing.getRowModel();
      }),
    );
    // The same save, but the app refetches every row as new objects.
    const refetched = next.map((r) => ({ ...r }));
    refetchRuns.push(
      time(() => {
        editing.setOptions((prev: any) => ({ ...prev, data: refetched }));
        editing.getRowModel();
      }),
    );
  }
  results['editing: save one cell, app replaces one row, sorted (median of 3)'] = median(saveRuns);
  results['editing: save one cell, app refetches every row, sorted (median of 3)'] = median(refetchRuns);
  // Not a Success Criteria action: a reload while a filter, a search and a
  // sort are all active, so every key is rebuilt at once. Reported, not gated.
  const second = generateRows(100_000, 11);
  info['reload with filter, search and sort all active'] = time(() => {
    t.setOptions((prev: any) => ({ ...prev, data: second }));
    t.getRowModel();
  });
  return { results, info };
}

export function start() {
  (window as any).runEngineBench = runEngineBench;
  (window as any).benchReady = true;
}
