import { createRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { DataTable, editable, type CellChange, type DataTableHandle } from '../src';
import '../src/styles/styles.css';
import { BENCH_COLUMNS, generateRows, type BenchRow } from './generate';

const TIMEOUT_MS = 15_000;
const ref = createRef<DataTableHandle<BenchRow>>();
let setData: (update: (rows: BenchRow[]) => BenchRow[]) => void = () => {};

// Name and amount are editable; the app saves by replacing the edited row.
const COLUMNS = BENCH_COLUMNS.map((c: any) =>
  c.accessorKey === 'name' || c.accessorKey === 'amount' ? { ...c, meta: { ...c.meta, edit: editable() } } : c,
);

// Saving takes a network round trip, then the app reloads the edited row.
// The round trip is left out of the save timing.
const NETWORK_MS = 50;
async function save(change: CellChange<BenchRow>) {
  await new Promise((r) => setTimeout(r, NETWORK_MS));
  setData((rows) => {
    const i = rows.findIndex((r) => r.id === change.rowId);
    const next = rows.slice();
    next[i] = { ...rows[i], [change.columnId]: change.value };
    return next;
  });
}

function Bench({ initial }: { initial: BenchRow[] }) {
  const [data, set] = useState(initial);
  setData = set;
  return (
    <DataTable
      ref={ref}
      columns={COLUMNS as any}
      data={data}
      getRowId={(r) => r.id}
      height={700}
      editMode="immediate"
      onCellEdit={save}
      initialSorting={[{ id: 'name', desc: false }]}
    />
  );
}

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const editorInput = () => document.querySelector<HTMLInputElement>('.jdt-editor-input');
const rowsInOrder = () =>
  [...document.querySelectorAll<HTMLElement>('.jdt-row')].sort(
    (a, b) => Number(a.getAttribute('aria-rowindex')) - Number(b.getAttribute('aria-rowindex')),
  );
const cellOf = (rowIndex: number, colId: string) =>
  rowsInOrder()[rowIndex].querySelector<HTMLElement>(`[data-col-id="${colId}"]`)!;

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

async function settle(ms = 300) {
  const t0 = performance.now();
  while (performance.now() - t0 < ms) await frame();
}

function key(target: HTMLElement, k: string) {
  target.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
}

function typeInto(input: HTMLInputElement, text: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, text);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

/** Each timing is one user action on the mounted, sorted 100,000-row grid. */
async function runEditingBench(options: { refetch?: boolean } = {}): Promise<{ results: Record<string, number> }> {
  const results: Record<string, number> = {};
  const opens: number[] = [];
  const commits: number[] = [];
  const saves: number[] = [];
  for (let i = 0; i < 5; i++) {
    const target = cellOf(i, 'amount');
    target.focus();
    await settle(100);
    opens.push(await timeUntil(() => key(target, 'F2'), () => !!editorInput()));
    const input = editorInput()!;
    const value = String(1000 + i);
    typeInto(input, value);
    await frame();
    const next = cellOf(i + 1, 'amount');
    // Enter saves and moves down: done when the editor is gone and focus moved.
    commits.push(await timeUntil(() => key(input, 'Enter'), () => !editorInput() && document.activeElement === next));
    // The app's save replaces the row: done when the saved mark is gone and the
    // cell shows the value from the new data.
    const t0 = performance.now();
    while (target.dataset.editStatus || !target.textContent?.includes(value)) {
      if (performance.now() - t0 > TIMEOUT_MS) break;
      await frame();
    }
    saves.push(Math.max(0, commits[i] + Math.round(performance.now() - t0) - NETWORK_MS));
    await settle(200);
  }
  results['editing: open the editor (F2), median of 5'] = median(opens);
  results['editing: save and move down (Enter), median of 5'] = median(commits);
  results['editing: save, app replaces one row, shown (median of 5)'] = median(saves);

  if (options.refetch === false) return { results };
  // A refetch: every row a new object, one value changed.
  const refetches: number[] = [];
  for (let i = 0; i < 3; i++) {
    const first = cellOf(0, 'amount');
    const value = String(5000 + i);
    const firstId = first.dataset.rowId!;
    refetches.push(
      await timeUntil(
        () => setData((rows) => rows.map((r) => (r.id === firstId ? { ...r, amount: Number(value) } : { ...r }))),
        () => !!cellOf(0, 'amount').textContent?.includes(value),
      ),
    );
    await settle();
  }
  results['editing: app refetches every row, shown (median of 3)'] = median(refetches);
  return { results };
}

export function start() {
  createRoot(document.getElementById('root')!).render(<Bench initial={generateRows()} />);
  (window as any).runEditingBench = runEditingBench;
  (window as any).benchReady = true;
}
