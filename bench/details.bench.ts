import { expect, test } from '@playwright/test';

/** The plan's row details targets (R101), with the CPU slowed 4× to stand in for an ordinary laptop. */
const LIMITS: Record<string, number> = {
  'details: longest frame scrolling with 1,000 panels open (median of 3)': 50,
  'details: longest frame scrolling with 1,000 panels open, a grid in each (median of 3)': 50,
  'details: Expand all on 100,000 rows (median of 3)': 1000,
};
const CPU_SLOWDOWN = 4;

test('100,000 rows with 1,000 panels open scroll with no frame over 50 ms, and Expand all takes under a second', async ({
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
  for (const [name, ms] of Object.entries(results)) console.log(`  ${ms.toString().padStart(5)}  ${name}  (target ${LIMITS[name]})`);
  console.log(`  ${JSON.stringify(info)}`);
  for (const [name, ms] of Object.entries(results)) expect.soft(ms, name).toBeLessThan(LIMITS[name]);
  expect.soft(info.opened, 'Expand all opened its limit of 10,000 rows').toBe(10_000);
  expect.soft(info.lastRowShown, 'the last row is reachable after Expand all').toBe(1);
});
