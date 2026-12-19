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

test('fast wheel scrolling 100,000 rows paints no blank rows and no frame over 50 ms', async ({ page }) => {
  const cdp = await page.context().newCDPSession(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('http://localhost:5181/?scroll');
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

  console.log(`\nWheel scroll at ${CPU_SLOWDOWN}× CPU slowdown: ${scrolledTo}px in ${steps} wheel events, about ${pxPerSecond} px/s`);
  console.log(`  painted screenshots checked: ${shots.length}, with blank rows: ${withGaps.length}`);
  console.log(`  frames over ${LONG_FRAME_MS} ms: ${JSON.stringify(longFrames)}`);
  expect.soft(scrolledTo, 'the wheel moved the grid the whole distance').toBeGreaterThanOrEqual(DISTANCE_PX * 0.95);
  expect.soft(pxPerSecond, 'the scroll ran at about the stated speed').toBeGreaterThanOrEqual(PX_PER_SECOND * 0.9);
  expect.soft(withGaps).toEqual([]);
  expect.soft(longFrames).toEqual([]);
});
