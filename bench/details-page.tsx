import { createRef } from 'react';
import { flushSync } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';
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

const NESTED_COLUMNS = [{ accessorKey: 'name' }, { accessorKey: 'church' }, { accessorKey: 'email' }];

/** A small grid per panel, the main use of row details: the row and four rows near it. */
function NestedDetail({ row, data }: { row: BenchRow; data: BenchRow[] }) {
  const at = Number(row.id.slice(1));
  return (
    <DataTable
      aria-label={`Near ${row.name}`}
      columns={NESTED_COLUMNS as any}
      data={data.slice(at, at + 5)}
      getRowId={(r) => r.id}
      height="auto"
      toolbar={false}
    />
  );
}

/** `none`: row details on, nothing open, the baseline the panels are compared with. */
type Panel = 'none' | 'simple' | 'nested';

function Bench({ data, panel, motion = false }: { data: BenchRow[]; panel: Panel; motion?: boolean }) {
  return (
    <DataTable
      ref={ref}
      motion={motion}
      columns={BENCH_COLUMNS as any}
      data={data}
      getRowId={(r) => r.id}
      height={700}
      initialExpanded={panel === 'none' ? undefined : OPEN}
      renderDetail={panel === 'nested' ? (row) => <NestedDetail row={row} data={data} /> : (row) => <Detail row={row} />}
    />
  );
}

let root: Root;
let data: BenchRow[];
/** A fresh grid, so every run starts with the same 1,000 rows open and nothing measured. */
async function mount(panel: Panel, motion = false) {
  flushSync(() => root.render(null));
  await settle(100);
  flushSync(() => root.render(<Bench key={Math.random()} data={data} panel={panel} motion={motion} />));
  await settle();
}

const median = (runs: number[]) => [...runs].sort((x, y) => x - y)[Math.floor(runs.length / 2)];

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

/** Fast scrolling at the scroll benchmark's pace, 6,000 px a second, down 60,000 px (past about 50 open panels) and back. */
async function scrollRun(): Promise<number> {
  const scroller = document.querySelector('.jdt-scroll') as HTMLElement;
  return longestFrameDuring(async () => {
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
}

// Each action runs three times on a fresh grid and reports the median, like
// the other benchmarks' garbage-collection-sensitive actions.
async function runDetailsBench() {
  const results: Record<string, number> = {};
  const info: Record<string, number> = {};
  for (const panel of ['none', 'simple', 'nested'] as const) {
    const runs: number[] = [];
    for (let i = 0; i < 3; i++) {
      await mount(panel);
      runs.push(await scrollRun());
    }
    const name = { none: 'with none open', simple: 'with 1,000 panels open', nested: 'with 1,000 panels open, a grid in each' }[panel];
    results[`details: longest frame scrolling ${name} (median of 3)`] = median(runs);
    info[`${panel} scroll, slowest of 3`] = Math.max(...runs);
  }

  const expandRuns: number[] = [];
  let opened = 0;
  for (let i = 0; i < 3; i++) {
    await mount('simple');
    const t0 = performance.now();
    opened = ref.current!.expandAll();
    await frame();
    await frame();
    expandRuns.push(Math.round(performance.now() - t0));
  }
  results['details: Expand all on 100,000 rows (median of 3)'] = median(expandRuns);

  // After Expand all the last row is still reachable.
  const scroller = document.querySelector('.jdt-scroll') as HTMLElement;
  await settle();
  scroller.scrollTop = scroller.scrollHeight;
  await settle(400);
  scroller.scrollTop = scroller.scrollHeight;
  await settle(400);
  const lastRowShown = !!document.querySelector('[data-row-id="r99999"]');

  return {
    results,
    info: { ...info, longFrames: longFrames.length, opened, lastRowShown: lastRowShown ? 1 : 0, scrollHeight: scroller.scrollHeight },
  };
}

/** The grid's own animations still running, not counting CSS transitions such as the loading dim. */
function runningAnimations(): number {
  const grid = document.querySelector('.jdt-root');
  if (!grid) return 0;
  return grid.getAnimations({ subtree: true }).filter((a) => a.playState === 'running' && !(a instanceof CSSTransition)).length;
}

/**
 * Each rendered row's laid-out offset (its transform), by row id, which motion
 * must leave final at once. With motion on, rows that were on screen before
 * the expand stay rendered during the slide, so there can be a few more.
 */
function rowOffsets(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const el of document.querySelectorAll<HTMLElement>('.jdt-body > .jdt-row')) {
    const id = el.querySelector<HTMLElement>('[data-row-id]')?.dataset.rowId;
    if (id) out[id] = el.style.transform;
  }
  return out;
}

/**
 * Motion checks (0.6): one expand, then fast scrolling started mid-slide, with
 * motion off and on. Reports the layout right after the expand, the most
 * grid animations running in any scroll frame after the first, and the
 * longest frame.
 */
async function runMotionBench() {
  const out: Record<string, { offsets: Record<string, string>; runningDuringScroll: number; animatedAtStart: number; longestFrame: number }> = {};
  for (const motion of [false, true]) {
    await mount('none', motion);
    const chevron = document.querySelector<HTMLButtonElement>('[data-row-id="r1"][data-col-id="__expand"] button')!;
    chevron.click();
    await frame();
    await frame();
    const offsets = rowOffsets();
    const animatedAtStart = runningAnimations();
    let runningDuringScroll = 0;
    let frames = 0;
    const scroller = document.querySelector('.jdt-scroll') as HTMLElement;
    const longestFrame = await longestFrameDuring(async () => {
      const t0 = performance.now();
      for (;;) {
        await frame();
        if (frames++ > 0) runningDuringScroll = Math.max(runningDuringScroll, runningAnimations());
        const y = Math.min(30_000, ((performance.now() - t0) / 1000) * 6000);
        scroller.scrollTop = y;
        if (y >= 30_000) break;
      }
    });
    out[motion ? 'on' : 'off'] = { offsets, runningDuringScroll, animatedAtStart, longestFrame };
  }
  return out;
}

export function start() {
  data = generateRows();
  root = createRoot(document.getElementById('root')!);
  root.render(<Bench data={data} panel="simple" />);
  (window as any).runDetailsBench = runDetailsBench;
  (window as any).runMotionBench = runMotionBench;
  (window as any).benchReady = true;
}
