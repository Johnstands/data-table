import { expect, test } from '@playwright/test';

const CPU_SLOWDOWN = 4;
const LONG_FRAME_MS = 50;
/** About 6,000 px a second: a hard flick on a trackpad. */
const STEP_PX = 100;
const STEPS = 300;

test('fast scrolling 100,000 rows leaves no gaps and no frame over 50 ms', async ({ page }) => {
  const cdp = await page.context().newCDPSession(page);
  await page.goto('http://localhost:5181/?scroll');
  await page.waitForFunction(() => (window as any).benchReady === true);
  await page.waitForSelector('.jdt-row');
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU_SLOWDOWN });

  const result = await page.evaluate(
    async ({ step, steps, longFrame }) => {
      const scroller = document.querySelector('.jdt-scroll') as HTMLElement;
      const longFrames: number[] = [];
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) if (entry.duration > longFrame) longFrames.push(Math.round(entry.duration));
      });
      observer.observe({ type: 'long-animation-frame', buffered: false });
      const gaps: string[] = [];
      const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));
      const header = (document.querySelector('.jdt-header-row') as HTMLElement).getBoundingClientRect().height;
      for (let i = 0; i < steps; i++) {
        scroller.scrollTop += step;
        await frame();
        await frame();
        const view = scroller.getBoundingClientRect();
        const top = view.top + header;
        const rows = [...document.querySelectorAll<HTMLElement>('.jdt-row')]
          .map((r) => r.getBoundingClientRect())
          .filter((r) => r.bottom > top && r.top < view.bottom)
          .sort((a, b) => a.top - b.top);
        if (!rows.length || rows[0].top > top + 0.5 || rows[rows.length - 1].bottom < view.bottom - 1) {
          gaps.push(`step ${i}: rows do not cover the viewport`);
          continue;
        }
        for (let j = 1; j < rows.length; j++) {
          if (rows[j].top - rows[j - 1].bottom > 0.5) gaps.push(`step ${i}: gap between rows`);
        }
      }
      await new Promise((r) => setTimeout(r, 200));
      observer.disconnect();
      return { gaps, longFrames, scrolledTo: scroller.scrollTop };
    },
    { step: STEP_PX, steps: STEPS, longFrame: LONG_FRAME_MS },
  );
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  console.log(`\nScroll at ${CPU_SLOWDOWN}× CPU slowdown: scrolled ${result.scrolledTo}px in ${STEPS} steps`);
  console.log(`  gaps: ${result.gaps.length}, frames over ${LONG_FRAME_MS} ms: ${JSON.stringify(result.longFrames)}`);
  expect.soft(result.gaps).toEqual([]);
  expect.soft(result.longFrames).toEqual([]);
});
