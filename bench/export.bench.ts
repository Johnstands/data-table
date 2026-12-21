import { expect, test } from '@playwright/test';

/** The plan's export targets (R84), with the CPU slowed 4× to stand in for an ordinary laptop. */
const LIMITS: Record<string, number> = {
  'export: view of 100,000 × 20 to CSV text (median of 3)': 1000,
  'export: longest frame during export': 50,
};
const CPU_SLOWDOWN = 4;

test('exporting the view of 100,000 rows finishes under one second with no frame over 50 ms', async ({ page }) => {
  const cdp = await page.context().newCDPSession(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('http://localhost:5181/?export');
  await page.waitForFunction(() => (window as any).benchReady === true);
  await page.waitForSelector('.jdt-row');
  const loaf = await page.evaluate(() => PerformanceObserver.supportedEntryTypes.includes('long-animation-frame'));
  expect(loaf, 'the long-frame observer is supported, so "no long frames" is measured').toBe(true);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU_SLOWDOWN });
  const { results, info } = (await page.evaluate(() => (window as any).runExportBench())) as {
    results: Record<string, number>;
    info: Record<string, number>;
  };
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  console.log(`\nExport timings at ${CPU_SLOWDOWN}× CPU slowdown (ms), ${info['rows in the view']} rows × ${info.columns} columns:`);
  for (const [name, ms] of Object.entries(results)) console.log(`  ${ms.toString().padStart(5)}  ${name}  (target ${LIMITS[name]})`);
  for (const [name, ms] of Object.entries(results)) expect.soft(ms, name).toBeLessThan(LIMITS[name]);
});
