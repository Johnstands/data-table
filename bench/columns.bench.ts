import { expect, test, type Page } from '@playwright/test';

/** The Success Criteria targets, measured with the CPU slowed 4× to stand in for an ordinary laptop. */
const CPU_SLOWDOWN = 4;
const LIMIT_MS = 1000;
const LONG_FRAME_MS = 50;

async function open(page: Page) {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('http://localhost:5181/?columns');
  await page.waitForFunction(() => (window as any).benchReady === true);
  await page.waitForSelector('.jdt-row');
  const loaf = await page.evaluate(() => PerformanceObserver.supportedEntryTypes.includes('long-animation-frame'));
  expect(loaf, 'the long-frame observer is supported, so "no long frames" is measured').toBe(true);
}

/** Start collecting frames longer than LONG_FRAME_MS into window.longFrames. */
async function watchFrames(page: Page) {
  await page.evaluate((longFrame) => {
    const frames: number[] = [];
    (window as any).longFrames = frames;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) if (entry.duration > longFrame) frames.push(Math.round(entry.duration));
    }).observe({ type: 'long-animation-frame', buffered: false });
  }, LONG_FRAME_MS);
}

test('selecting and clearing all 100,000 rows each finish under one second', async ({ page }) => {
  await open(page);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU_SLOWDOWN });
  const results = await page.evaluate(async () => {
    const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
    const box = () => document.querySelector<HTMLInputElement>('[data-header="true"][data-col-id="__select"] input')!;
    const note = () => document.querySelector('.jdt-toolbar')!.textContent ?? '';
    async function time(done: () => boolean) {
      const t0 = performance.now();
      box().click();
      while (!done()) {
        if (performance.now() - t0 > 15_000) return 15_000;
        await frame();
      }
      await frame();
      return Math.round(performance.now() - t0);
    }
    return {
      'select all 100,000 rows': await time(() => note().includes('100,000 selected') && box().checked),
      'clear the selection': await time(() => !note().includes('selected') && !box().checked),
    };
  });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  console.log(`\nSelection timings at ${CPU_SLOWDOWN}× CPU slowdown, click to painted result (ms):`);
  for (const [name, ms] of Object.entries(results)) console.log(`  ${ms.toString().padStart(5)}  ${name}`);
  for (const [name, ms] of Object.entries(results)) expect.soft(ms, name).toBeLessThan(LIMIT_MS);
});

test('dragging a column edge keeps every frame under 50 ms', async ({ page }) => {
  await open(page);
  await watchFrames(page);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU_SLOWDOWN });
  // One pointer move per frame for 90 frames, 3 px each: a steady drag.
  const grew = await page.evaluate(async () => {
    const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
    const header = () => document.querySelector<HTMLElement>('[data-header="true"][data-col-id="church"]')!;
    const handle = header().querySelector('.jdt-resize-handle')!;
    const before = header().getBoundingClientRect().width;
    const x = header().getBoundingClientRect().right - 2;
    const send = (type: string, clientX: number) =>
      handle.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX, clientY: 10, pointerId: 1, button: 0 }));
    send('pointerdown', x);
    for (let i = 1; i <= 90; i++) {
      send('pointermove', x + i * 3);
      await frame();
    }
    send('pointerup', x + 270);
    await frame();
    await frame();
    return Math.round(header().getBoundingClientRect().width - before);
  });
  await page.waitForTimeout(200);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  const longFrames = await page.evaluate(() => (window as any).longFrames as number[]);
  console.log(`\nColumn resize drag at ${CPU_SLOWDOWN}× CPU slowdown: grew ${grew} px`);
  console.log(`  frames over ${LONG_FRAME_MS} ms: ${JSON.stringify(longFrames)}`);
  expect(grew, 'the drag resized the column by the distance moved').toBe(270);
  expect.soft(longFrames).toEqual([]);
});

test('fast sideways scrolling keeps pinned columns in place and no frame over 50 ms', async ({ page }) => {
  await open(page);
  const start = await page.evaluate(() => {
    const scroller = document.querySelector('.jdt-scroll') as HTMLElement;
    const r = scroller.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, maxLeft: scroller.scrollWidth - scroller.clientWidth };
  });
  expect(start.maxLeft, 'the grid is wider than the window, so there is something to scroll').toBeGreaterThan(1000);
  await watchFrames(page);
  // Record where the pinned headers sit after every frame.
  await page.evaluate(() => {
    const drift: number[] = [];
    (window as any).pinDrift = drift;
    const left = () => document.querySelector('[data-header="true"][data-col-id="name"]')!.getBoundingClientRect().left;
    const right = () => document.querySelector('[data-header="true"][data-col-id="code"]')!.getBoundingClientRect().right;
    const l0 = left();
    const r0 = right();
    const tick = () => {
      drift.push(Math.max(Math.abs(left() - l0), Math.abs(right() - r0)));
      if (!(window as any).stopDrift) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await page.mouse.move(start.x, start.y);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU_SLOWDOWN });
  // Three sweeps across the full width, at about 3,000 px a second.
  const t0 = Date.now();
  let sent = 0;
  for (const direction of [1, -1, 1]) {
    let moved = 0;
    while (moved < start.maxLeft) {
      const target = Math.round(((Date.now() - t0) / 1000) * 3000);
      const delta = Math.max(1, Math.min(start.maxLeft - moved, target - sent));
      await page.mouse.wheel(direction * delta, 0);
      moved += delta;
      sent += delta;
    }
  }
  await page.waitForTimeout(200);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  const { longFrames, drift, frames } = await page.evaluate(() => {
    (window as any).stopDrift = true;
    const d = (window as any).pinDrift as number[];
    return { longFrames: (window as any).longFrames as number[], drift: Math.max(...d), frames: d.length };
  });
  console.log(`\nSideways scroll with pinned columns at ${CPU_SLOWDOWN}× CPU slowdown: ${frames} frames`);
  console.log(`  pinned columns moved at most ${drift} px; frames over ${LONG_FRAME_MS} ms: ${JSON.stringify(longFrames)}`);
  expect(drift, 'pinned columns never moved').toBeLessThanOrEqual(1);
  expect.soft(longFrames).toEqual([]);
});
