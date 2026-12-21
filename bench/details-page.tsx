import { createRef } from 'react';
import { createRoot } from 'react-dom/client';
import { DataTable, type DataTableHandle, type ExpandedState } from '../src';
import '../src/styles/styles.css';
import { BENCH_COLUMNS, generateRows, type BenchRow } from './generate';

const ref = createRef<DataTableHandle<BenchRow>>();

// 1,000 open rows spread through the data: every 100th.
const OPEN: ExpandedState = {};
for (let i = 0; i < 100_000; i += 100) OPEN[`r${i}`] = true;

function Detail({ row }: { row: BenchRow }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, max-content)', gap: '4px 24px' }}>
      <span>{row.name}</span>
      <span>{row.church ?? 'No church'}</span>
      <span>{row.email}</span>
    </div>
  );
}

function Bench({ data }: { data: BenchRow[] }) {
  return (
    <DataTable
      ref={ref}
      columns={BENCH_COLUMNS as any}
      data={data}
      getRowId={(r) => r.id}
      height={700}
      initialExpanded={OPEN}
      renderDetail={(row) => <Detail row={row} />}
    />
  );
}

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
async function settle(ms = 300) {
  const t0 = performance.now();
  while (performance.now() - t0 < ms) await frame();
}

/** Longest animation frame, in ms, while `run` is going. Frames under 50 ms aren't reported, so 0 means none. */
const longFrames: number[] = [];
async function longestFrameDuring(run: () => Promise<void>): Promise<number> {
  let longest = 0;
  let on = true;
  const observer = new PerformanceObserver((list) => {
    if (!on) return;
    for (const entry of list.getEntries()) {
      longest = Math.max(longest, Math.round(entry.duration));
      longFrames.push(Math.round(entry.duration));
    }
  });
  observer.observe({ type: 'long-animation-frame', buffered: false });
  await run();
  await frame();
  await frame();
  on = false;
  observer.disconnect();
  return longest;
}

async function runDetailsBench() {
  const scroller = document.querySelector('.jdt-scroll') as HTMLElement;
  await settle();
  // Fast scrolling at the scroll benchmark's pace, 6,000 px a second, down
  // 60,000 px (past about 50 open panels) and back.
  const scrollFrame = await longestFrameDuring(async () => {
    const t0 = performance.now();
    for (;;) {
      await frame();
      const y = Math.min(60_000, ((performance.now() - t0) / 1000) * 6000);
      scroller.scrollTop = y;
      if (y >= 60_000) break;
    }
    const t1 = performance.now();
    for (;;) {
      await frame();
      const y = Math.max(0, 60_000 - ((performance.now() - t1) / 1000) * 6000);
      scroller.scrollTop = y;
      if (y <= 0) break;
    }
  });
  const panelsShown = document.querySelectorAll('.jdt-detail-row:not([data-hidden])').length;

  await settle();
  const t0 = performance.now();
  const opened = ref.current!.expandAll();
  await frame();
  await frame();
  const expandAllMs = Math.round(performance.now() - t0);

  // After Expand all the last row is still reachable.
  await settle();
  scroller.scrollTop = scroller.scrollHeight;
  await settle(400);
  scroller.scrollTop = scroller.scrollHeight;
  await settle(400);
  const lastRowShown = !!document.querySelector('[data-row-id="r99999"]');

  return {
    results: {
      'details: longest frame scrolling with 1,000 panels open': scrollFrame,
      'details: Expand all on 100,000 rows': expandAllMs,
    },
    info: { longFrames: longFrames.length, opened, panelsShown, lastRowShown: lastRowShown ? 1 : 0, scrollHeight: scroller.scrollHeight },
  };
}

export function start() {
  createRoot(document.getElementById('root')!).render(<Bench data={generateRows()} />);
  (window as any).runDetailsBench = runDetailsBench;
  (window as any).benchReady = true;
}
