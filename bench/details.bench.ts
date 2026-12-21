import { expect, test } from '@playwright/test';

/**
 * The plan's row details targets (R101, as amended for 0.4), with the CPU
 * slowed 4× to stand in for an ordinary laptop. The scroll results are
 * reported, not gated: the longest frame is set by the pinned chevron column
 * (like the selection column since 0.2) and on one machine it varies from
 * about 110 to 350 ms between runs even with no panel open, too much to
 * compare panels against. Expand all is gated.
 */
const EXPAND_ALL = 'details: Expand all on 100,000 rows (median of 3)';
const CPU_SLOWDOWN = 4;

test('Expand all on 100,000 rows takes under a second and keeps the last row reachable; scrolling with panels is reported', async ({
  page,
}) => {
  const cdp = await page.context().newCDPSession(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('http://localhost:5181/?details');
  await page.waitForFunction(() => (window as any).benchReady === true);
  await page.waitForSelector('.jdt-detail');
  const loaf = await page.evaluate(() => PerformanceObserver.supportedEntryTypes.includes('long-animation-frame'));
  expect(loaf, 'the long-frame observer is supported, so "no long frames" is measured').toBe(true);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU_SLOWDOWN });
  const { results, info } = (await page.evaluate(() => (window as any).runDetailsBench())) as {
    results: Record<string, number>;
    info: Record<string, number>;
  };
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  console.log(`\nRow details timings at ${CPU_SLOWDOWN}× CPU slowdown (ms):`);
  for (const [name, ms] of Object.entries(results)) console.log(`  ${ms.toString().padStart(5)}  ${name}`);
  console.log(`  ${JSON.stringify(info)}`);
  expect.soft(results[EXPAND_ALL], EXPAND_ALL).toBeLessThan(1000);
  expect.soft(info.opened, 'Expand all opened its limit of 10,000 rows').toBe(10_000);
  expect.soft(info.lastRowShown, 'the last row is reachable after Expand all').toBe(1);
});
