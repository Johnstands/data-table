import { expect, test } from '@playwright/test';

/** The plan's editing targets, with the CPU slowed 4× to stand in for an ordinary laptop. */
const LIMITS: Record<string, number> = {
  'editing: open the editor (F2), median of 5': 100,
  'editing: save and move down (Enter), median of 5': 100,
  'editing: save, app replaces one row, shown (median of 5)': 300,
  'editing: app refetches every row, shown (median of 3)': 1000,
};
const CPU_SLOWDOWN = 4;

test('editing at 100,000 rows: opening, saving and reloading stay within their targets', async ({ page }) => {
  const cdp = await page.context().newCDPSession(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('http://localhost:5181/?editing');
  await page.waitForFunction(() => (window as any).benchReady === true);
  await page.waitForSelector('.jdt-row');
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU_SLOWDOWN });
  const { results } = (await page.evaluate(() => (window as any).runEditingBench())) as {
    results: Record<string, number>;
  };
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  console.log(`\nEditing timings at ${CPU_SLOWDOWN}× CPU slowdown (ms):`);
  for (const [name, ms] of Object.entries(results)) console.log(`  ${ms.toString().padStart(5)}  ${name}  (target ${LIMITS[name]})`);
  for (const [name, ms] of Object.entries(results)) expect.soft(ms, name).toBeLessThan(LIMITS[name]);
});
