import { createRef } from 'react';
import { createRoot } from 'react-dom/client';
import { DataTable, type DataTableHandle } from '../src';
import { FILTER_STATE_VERSION } from '../src/engine/filterState';
import '../src/styles/styles.css';
import { BENCH_COLUMNS, generateRows, type BenchRow } from './generate';

const ref = createRef<DataTableHandle<BenchRow>>();

// A filtered, sorted view that keeps nearly every row: blank churches (about 3%)
// are hidden and the rest are sorted by name.
function Bench({ data }: { data: BenchRow[] }) {
  return (
    <DataTable
      ref={ref}
      columns={BENCH_COLUMNS as any}
      data={data}
      getRowId={(r) => r.id}
      height={700}
      initialSorting={[{ id: 'name', desc: false }]}
      initialColumnFilters={[
        { id: 'church', value: { v: FILTER_STATE_VERSION, kind: 'set', mode: 'exclude', values: [null] } },
      ]}
    />
  );
}

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

async function settle(ms = 300) {
  const t0 = performance.now();
  while (performance.now() - t0 < ms) await frame();
}

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

/** Times getCsv() on the view, call to resolved text, and the longest frame while it runs. */
async function runExportBench(): Promise<{ results: Record<string, number>; info: Record<string, number> }> {
  const handle = ref.current!;
  const viewRows = handle.table.getPrePaginatedRowModel().rows.length;
  const columns = handle.table.getVisibleLeafColumns().length;
  let longest = 0;
  let exporting = false;
  const observer = new PerformanceObserver((list) => {
    if (!exporting) return;
    for (const entry of list.getEntries()) longest = Math.max(longest, Math.round(entry.duration));
  });
  observer.observe({ type: 'long-animation-frame', buffered: false });

  const times: number[] = [];
  for (let i = 0; i < 3; i++) {
    await settle();
    exporting = true;
    const t0 = performance.now();
    const result = await handle.getCsv({ rows: 'view' });
    times.push(Math.round(performance.now() - t0));
    // Let the frame the export ended in finish, so the observer reports it.
    await frame();
    await frame();
    exporting = false;
    if (result.rowCount !== viewRows) throw new Error(`exported ${result.rowCount} rows, the view shows ${viewRows}`);
    const lines = result.csv.split(/\r?\n/);
    if (lines[lines.length - 1] === '') lines.pop();
    if (lines.length !== result.rowCount + 1) {
      throw new Error(`the CSV has ${lines.length} lines, expected ${result.rowCount + 1} (header plus rows)`);
    }
  }
  await settle(200);
  observer.disconnect();
  return {
    results: {
      'export: view of 100,000 × 20 to CSV text (median of 3)': median(times),
      'export: longest frame during export': longest,
    },
    info: { 'rows in the view': viewRows, columns },
  };
}

export function start() {
  createRoot(document.getElementById('root')!).render(<Bench data={generateRows()} />);
  (window as any).runExportBench = runExportBench;
  (window as any).benchReady = true;
}
