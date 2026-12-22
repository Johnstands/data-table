import { expect, test, type Page } from '@playwright/test';

const CPU_SLOWDOWN = 4;
const LONG_FRAME_MS = 50;
/** A hard trackpad flick. Each wheel event scrolls whatever keeps the grid on this pace. */
const PX_PER_SECOND = 6000;
/** About 1,500 rows at the default row height. */
const DISTANCE_PX = 60_000;
/** Check what was painted after every this-many wheel steps. */
const SHOT_EVERY = 5;
/** Fewer dark pixels than this in a row-height band means nothing was painted there. */
const MIN_INK = 12;

interface Clip {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Count the row-height bands of each screenshot that hold no text. Decoding
 * runs in the page with the CPU at full speed, after the scroll run.
 */
async function blankBands(page: Page, shots: Buffer[], band: number): Promise<number[]> {
  return page.evaluate(
    async ({ images, band, minInk }) => {
      const out: number[] = [];
      for (const b64 of images) {
        const blob = await (await fetch(`data:image/png;base64,${b64}`)).blob();
        const bitmap = await createImageBitmap(blob);
        const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
        const ctx = canvas.getContext('2d')!;
        ctx.drawImage(bitmap, 0, 0);
        const { data, width, height } = ctx.getImageData(0, 0, bitmap.width, bitmap.height);
        let blank = 0;
        for (let top = 0; top + band <= height; top += band) {
          let ink = 0;
          for (let y = top; y < top + band; y++) {
            for (let x = 0; x < width; x++) {
              const i = (y * width + x) * 4;
              if (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114 < 140) ink++;
            }
          }
          if (ink < minInk) blank++;
        }
        out.push(blank);
      }
      return out;
    },
    { images: shots.map((s) => s.toString('base64')), band, minInk: MIN_INK },
  );
}

/** The plain grid, then striped rows with column borders, then custom cells while meta changes every 300 ms. */
const WHEEL_VARIANTS = [
  ['', ''],
  ['&stripes&borders', ' with stripes and column borders'],
  ['&meta', ' while meta changes every 300 ms'],
] as const;

for (const [variant, label] of WHEEL_VARIANTS)
test(`fast wheel scrolling 100,000 rows${label} paints no blank rows and no frame over 50 ms`, async ({ page }) => {
  const cdp = await page.context().newCDPSession(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(`http://localhost:5181/?scroll${variant}`);
  await page.waitForFunction(() => (window as any).benchReady === true);
  await page.waitForSelector('.jdt-row');

  const layout = await page.evaluate(() => {
    const scroller = document.querySelector('.jdt-scroll') as HTMLElement;
    const view = scroller.getBoundingClientRect();
    const header = (document.querySelector('.jdt-header-row') as HTMLElement).getBoundingClientRect().height;
    const row = (document.querySelector('.jdt-row') as HTMLElement).getBoundingClientRect().height;
    return {
      clip: { x: view.left, y: view.top + header, width: scroller.clientWidth, height: scroller.clientHeight - header },
      row,
      loafSupported: PerformanceObserver.supportedEntryTypes.includes('long-animation-frame'),
    };
  });
  const clip: Clip = layout.clip;

  // The detector must see painted rows as filled and an empty body as blank,
  // or a pass would mean nothing.
  const filled = await page.screenshot({ clip });
  await page.evaluate(() => {
    const style = document.createElement('style');
    style.id = 'bench-hide';
    style.textContent = '.jdt-row { visibility: hidden !important; }';
    document.head.append(style);
  });
  const empty = await page.screenshot({ clip });
  await page.evaluate(() => document.getElementById('bench-hide')?.remove());
  const bands = Math.floor(clip.height / layout.row);
  const [filledBlank, emptyBlank] = await blankBands(page, [filled, empty], layout.row);
  expect(filledBlank, 'a fully painted grid shows no blank bands').toBe(0);
  expect(emptyBlank, 'an empty grid body is all blank bands').toBe(bands);
  expect(layout.loafSupported, 'the long-frame observer is supported, so "no long frames" is measured').toBe(true);

  await page.evaluate((longFrame) => {
    const frames: number[] = [];
    (window as any).longFrames = frames;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) if (entry.duration > longFrame) frames.push(Math.round(entry.duration));
    }).observe({ type: 'long-animation-frame', buffered: false });
  }, LONG_FRAME_MS);

  await page.mouse.move(clip.x + clip.width / 2, clip.y + clip.height / 2);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU_SLOWDOWN });
  const shots: Buffer[] = [];
  let shotMs = 0;
  let sent = 0;
  let steps = 0;
  const t0 = Date.now();
  while (sent < DISTANCE_PX) {
    const target = Math.min(DISTANCE_PX, Math.round(((Date.now() - t0 - shotMs) / 1000) * PX_PER_SECOND));
    const delta = Math.max(1, target - sent);
    await page.mouse.wheel(0, delta);
    sent += delta;
    steps++;
    if (steps % SHOT_EVERY === 0) {
      const s0 = Date.now();
      shots.push(await page.screenshot({ clip }));
      shotMs += Date.now() - s0;
    }
  }
  const scrollMs = Date.now() - t0 - shotMs;
  await page.waitForTimeout(200);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });

  const { scrolledTo, longFrames } = await page.evaluate(() => ({
    scrolledTo: (document.querySelector('.jdt-scroll') as HTMLElement).scrollTop,
    longFrames: (window as any).longFrames as number[],
  }));
  const blanks = await blankBands(page, shots, layout.row);
  const withGaps = blanks.map((n, i) => (n ? `shot ${i + 1}: ${n} of ${bands} bands blank` : '')).filter(Boolean);
  const pxPerSecond = Math.round(scrolledTo / (scrollMs / 1000));

  console.log(`\nWheel scroll${label} at ${CPU_SLOWDOWN}× CPU slowdown: ${scrolledTo}px in ${steps} wheel events, about ${pxPerSecond} px/s`);
  console.log(`  painted screenshots checked: ${shots.length}, with blank rows: ${withGaps.length}`);
  console.log(`  frames over ${LONG_FRAME_MS} ms: ${JSON.stringify(longFrames)}`);
  expect.soft(scrolledTo, 'the wheel moved the grid the whole distance').toBeGreaterThanOrEqual(DISTANCE_PX * 0.95);
  expect.soft(pxPerSecond, 'the scroll ran at about the stated speed').toBeGreaterThanOrEqual(PX_PER_SECOND * 0.9);
  expect.soft(withGaps).toEqual([]);
  expect.soft(longFrames).toEqual([]);
});

/** Back-and-forth sweeps across the 20-column grid. */
const SIDEWAYS_PX = 30_000;
/** Width of the tiles checked for an undrawn cell; narrower than any column. */
const TILE_PX = 16;
/** Bench-only: every drawn cell is dark, so an undrawn one is a white tile. */
const CELL_TINT = '.jdt-row [data-jdt-cell] { background: #333 !important; }';

/** Count the tiles (one row high, TILE_PX wide) of each screenshot that are almost all white. */
async function whiteTiles(page: Page, shots: Buffer[], rowHeight: number): Promise<number[]> {
  return page.evaluate(
    async ({ images, rowHeight, tile }) => {
      const out: number[] = [];
      for (const b64 of images) {
        const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob());
        const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
        const ctx = canvas.getContext('2d')!;
        ctx.drawImage(bitmap, 0, 0);
        const { data, width, height } = ctx.getImageData(0, 0, bitmap.width, bitmap.height);
        let white = 0;
        for (let top = 0; top + rowHeight <= height; top += rowHeight) {
          for (let left = 0; left + tile <= width; left += tile) {
            let light = 0;
            for (let y = top; y < top + rowHeight; y++) {
              for (let x = left; x < left + tile; x++) {
                const i = (y * width + x) * 4;
                if (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114 > 200) light++;
              }
            }
            if (light > rowHeight * tile * 0.9) white++;
          }
        }
        out.push(white);
      }
      return out;
    },
    { images: shots.map((s) => s.toString('base64')), rowHeight, tile: TILE_PX },
  );
}

test('fast sideways scrolling leaves no cell undrawn and no frame over 50 ms', async ({ page }) => {
  const cdp = await page.context().newCDPSession(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('http://localhost:5181/?scroll');
  await page.waitForFunction(() => (window as any).benchReady === true);
  await page.waitForSelector('.jdt-row');
  await page.addStyleTag({ content: CELL_TINT });

  const layout = await page.evaluate(() => {
    const scroller = document.querySelector('.jdt-scroll') as HTMLElement;
    const view = scroller.getBoundingClientRect();
    const header = (document.querySelector('.jdt-header-row') as HTMLElement).getBoundingClientRect().height;
    const row = (document.querySelector('.jdt-row') as HTMLElement).getBoundingClientRect().height;
    return {
      // Inside the grid's 1px border on each side.
      clip: { x: view.left + 1, y: view.top + header, width: scroller.clientWidth - 2, height: scroller.clientHeight - header },
      row,
      maxLeft: scroller.scrollWidth - scroller.clientWidth,
    };
  });
  const clip: Clip = layout.clip;
  expect(layout.maxLeft, 'the grid is wider than the window, so there is something to scroll').toBeGreaterThan(1000);

  // The detector must see a drawn grid as all dark and an undrawn body as all white.
  const tiles = Math.floor(clip.height / layout.row) * Math.floor(clip.width / TILE_PX);
  const filled = await page.screenshot({ clip });
  await page.evaluate(() => {
    const style = document.createElement('style');
    style.id = 'bench-hide';
    style.textContent = '.jdt-row { visibility: hidden !important; }';
    document.head.append(style);
  });
  const empty = await page.screenshot({ clip });
  await page.evaluate(() => document.getElementById('bench-hide')?.remove());
  const [filledWhite, emptyWhite] = await whiteTiles(page, [filled, empty], layout.row);
  expect(filledWhite, 'a fully drawn grid has no white tiles').toBe(0);
  expect(emptyWhite, 'an undrawn grid body is all white tiles').toBe(tiles);

  await page.evaluate((longFrame) => {
    const frames: number[] = [];
    (window as any).longFrames = frames;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) if (entry.duration > longFrame) frames.push(Math.round(entry.duration));
    }).observe({ type: 'long-animation-frame', buffered: false });
  }, LONG_FRAME_MS);

  await page.mouse.move(clip.x + clip.width / 2, clip.y + clip.height / 2);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU_SLOWDOWN });
  const shots: Buffer[] = [];
  let shotMs = 0;
  let sent = 0;
  let steps = 0;
  let travelled = 0;
  let direction = 1;
  let lastLeft = 0;
  const t0 = Date.now();
  while (sent < SIDEWAYS_PX) {
    const target = Math.min(SIDEWAYS_PX, Math.round(((Date.now() - t0 - shotMs) / 1000) * PX_PER_SECOND));
    const delta = Math.max(1, target - sent);
    await page.mouse.wheel(direction * delta, 0);
    sent += delta;
    steps++;
    const left = await page.evaluate(() => (document.querySelector('.jdt-scroll') as HTMLElement).scrollLeft);
    travelled += Math.abs(left - lastLeft);
    lastLeft = left;
    if (left >= layout.maxLeft - 1) direction = -1;
    else if (left <= 0) direction = 1;
    if (steps % SHOT_EVERY === 0) {
      const s0 = Date.now();
      shots.push(await page.screenshot({ clip }));
      shotMs += Date.now() - s0;
    }
  }
  const scrollMs = Date.now() - t0 - shotMs;
  await page.waitForTimeout(200);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });

  const longFrames = await page.evaluate(() => (window as any).longFrames as number[]);
  const white = await whiteTiles(page, shots, layout.row);
  const withGaps = white.map((n, i) => (n ? `shot ${i + 1}: ${n} of ${tiles} tiles undrawn` : '')).filter(Boolean);
  if (process.env.BENCH_SHOTS) {
    const { writeFileSync } = await import('node:fs');
    white.forEach((n, i) => n && writeFileSync(`${process.env.BENCH_SHOTS}/sideways-${i + 1}.png`, shots[i]));
  }
  const pxPerSecond = Math.round(travelled / (scrollMs / 1000));

  console.log(`\nSideways wheel scroll at ${CPU_SLOWDOWN}× CPU slowdown: ${travelled}px in ${steps} wheel events, about ${pxPerSecond} px/s`);
  console.log(`  drawn screenshots checked: ${shots.length}, with undrawn cells: ${withGaps.length}`);
  console.log(`  frames over ${LONG_FRAME_MS} ms: ${JSON.stringify(longFrames)}`);
  expect.soft(travelled, 'the wheel moved the grid most of the distance').toBeGreaterThanOrEqual(SIDEWAYS_PX * 0.8);
  expect.soft(withGaps).toEqual([]);
  expect.soft(longFrames).toEqual([]);
});
