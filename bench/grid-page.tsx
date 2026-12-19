import { createRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { DataTable, type DataTableHandle } from '../src';
import { startBackgroundSearchBuild } from '../src/engine/backgroundSearch';
import { FILTER_STATE_VERSION } from '../src/engine/filterState';
import '../src/styles/styles.css';
import { BENCH_COLUMNS, generateRows, type BenchRow } from './generate';

const TIMEOUT_MS = 15_000;
const ref = createRef<DataTableHandle<BenchRow>>();
let replaceData: (rows: BenchRow[]) => void = () => {};

function Bench({ initial }: { initial: BenchRow[] }) {
  const [data, setData] = useState(initial);
  replaceData = (rows) => setData(rows);
  return <DataTable ref={ref} columns={BENCH_COLUMNS as any} data={data} getRowId={(r) => r.id} height={700} />;
}

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const header = (colId: string) => document.querySelector<HTMLElement>(`[data-header="true"][data-col-id="${colId}"]`)!;

/** What is on screen: the row count and the first visible rows' names. */
function screenState(): string {
  const count = document.querySelector('[role="grid"]')!.getAttribute('aria-rowcount');
  const rows = [...document.querySelectorAll<HTMLElement>('.jdt-row')]
    .sort((a, b) => Number(a.getAttribute('aria-rowindex')) - Number(b.getAttribute('aria-rowindex')))
    .slice(0, 3)
    .map((r) => r.querySelector('[data-col-id="name"]')?.textContent ?? '');
  return `${count}|${rows.join('|')}`;
}

/**
 * Time one user action from the event to the first frame painted after the
 * screen shows its result. A result that never appears counts as the timeout.
 */
async function timeUntil(action: () => void, done: () => boolean): Promise<number> {
  const t0 = performance.now();
  action();
  while (!done()) {
    if (performance.now() - t0 > TIMEOUT_MS) return TIMEOUT_MS;
    await frame();
  }
  await frame();
  return Math.round(performance.now() - t0);
}

async function timeScreenChange(action: () => void): Promise<number> {
  const before = screenState();
  return timeUntil(action, () => screenState() !== before);
}

/** Wait until the screen has not changed for 300 ms, so an untimed step has finished rendering. */
async function settle() {
  let state = screenState();
  let since = performance.now();
  while (performance.now() - since < 300) {
    await frame();
    const now = screenState();
    if (now !== state) {
      state = now;
      since = performance.now();
    }
  }
}

function click(el: HTMLElement, init: MouseEventInit = {}) {
  el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ...init }));
}

function typeSearch(text: string) {
  const input = document.querySelector<HTMLInputElement>('.jdt-search')!;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, text);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  // Enter applies the search at once instead of after the typing pause.
  input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
}

/** The first visible rows are ordered by church, then by age within a church. */
function multiSortShown(): boolean {
  const rows = [...document.querySelectorAll<HTMLElement>('.jdt-row')]
    .sort((a, b) => Number(a.getAttribute('aria-rowindex')) - Number(b.getAttribute('aria-rowindex')))
    .slice(0, 10)
    .map((r) => [r.querySelector('[data-col-id="church"]')?.textContent ?? '', Number(r.querySelector('[data-col-id="age"]')?.textContent)] as const);
  const sorting = ref.current!.table.store.state.sorting;
  if (sorting.length !== 2) return false;
  const order = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
  for (let i = 1; i < rows.length; i++) {
    const byChurch = order.compare(rows[i - 1][0], rows[i][0]);
    if (byChurch > 0 || (byChurch === 0 && rows[i][1] < rows[i - 1][1])) return false;
  }
  return rows.length > 1;
}

const contains = (value: string) => ({
  v: FILTER_STATE_VERSION,
  kind: 'conditions',
  join: 'and',
  conditions: [{ op: 'contains', value }],
});

/** Each timing is one user action through the mounted grid. */
async function runGridBench(): Promise<{ results: Record<string, number>; info: Record<string, number> }> {
  const results: Record<string, number> = {};
  const info: Record<string, number> = {};
  const table = () => ref.current!.table;

  results['first sort, text (cold)'] = await timeScreenChange(() => click(header('name')));
  results['reverse sort, text (warm)'] = await timeScreenChange(() => click(header('name')));
  results['first sort, number (cold)'] = await timeScreenChange(() => click(header('amount')));
  results['first sort, date (cold)'] = await timeScreenChange(() => click(header('joined')));
  results['multi-sort, church then age'] = await timeUntil(
    () => {
      click(header('church'));
      click(header('age'), { shiftKey: true });
    },
    multiSortShown,
  );
  table().setSorting([]);
  await settle();

  results['text filter (cold)'] = await timeScreenChange(() => table().getColumn('name').setFilterValue(contains('grace')));
  table().setColumnFilters([]);
  await settle();

  results['checklist values, 2,000 churches'] = await timeUntil(
    () => click(header('church').querySelector<HTMLElement>('.jdt-filter-button')!),
    () => document.querySelectorAll('.jdt-popover [role="option"]').length > 0,
  );
  document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  await settle();

  // Measure the first search the way a user meets it: after the grid's own
  // background build. Calling the builder again joins the build already running.
  const buildStart = performance.now();
  await new Promise<void>((done) => startBackgroundSearchBuild(table(), done));
  info['background search build finishes after (wall clock)'] = Math.round(performance.now() - buildStart);
  results['first quick search'] = await timeScreenChange(() => typeSearch('reyes'));

  table()
    .getColumn('gender')
    .setFilterValue({ v: FILTER_STATE_VERSION, kind: 'set', mode: 'include', values: ['Female'] });
  await settle();
  results['filter plus search plus sort'] = await timeScreenChange(() => click(header('age')));

  table().setColumnFilters([]);
  typeSearch('');
  await settle();
  // Replacing the data frees the old rows, so this one action swings with
  // garbage collection. Report the median of three runs, each on new data.
  const replaceRuns: number[] = [];
  for (const seed of [7, 8, 9]) {
    table().setSorting([]);
    await settle();
    const replacement = generateRows(100_000, seed);
    await settle();
    const t0 = performance.now();
    await timeScreenChange(() => flushSync(() => replaceData(replacement)));
    await timeScreenChange(() => click(header('name')));
    replaceRuns.push(Math.round(performance.now() - t0));
  }
  const sortedRuns = [...replaceRuns].sort((x, y) => x - y);
  results['replace all data, then sort (median of 3)'] = sortedRuns[1];
  info['replace all data, then sort, slowest of 3'] = sortedRuns[2];
  return { results, info };
}

export function start() {
  createRoot(document.getElementById('root')!).render(<Bench initial={generateRows()} />);
  (window as any).runGridBench = runGridBench;
  (window as any).benchReady = true;
}
