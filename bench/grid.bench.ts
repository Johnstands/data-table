import { expect, test } from '@playwright/test';

/** The Success Criteria target, measured with the CPU slowed 4× to stand in for an ordinary laptop. */
const LIMIT_MS = 1000;
const CPU_SLOWDOWN = 4;

test('sorting, filtering and search through the mounted grid each finish under one second', async ({ page }) => {
  const cdp = await page.context().newCDPSession(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('http://localhost:5181/?grid');
  await page.waitForFunction(() => (window as any).benchReady === true);
  await page.waitForSelector('.jdt-row');
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU_SLOWDOWN });
  const { results, info } = (await page.evaluate(() => (window as any).runGridBench())) as {
    results: Record<string, number>;
    info: Record<string, number>;
  };
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  console.log(`\nGrid timings at ${CPU_SLOWDOWN}× CPU slowdown, action to painted result (ms):`);
  for (const [name, ms] of Object.entries(results)) console.log(`  ${ms.toString().padStart(5)}  ${name}`);
  for (const [name, ms] of Object.entries(info)) console.log(`  ${ms.toString().padStart(5)}  ${name} (informational)`);
  for (const [name, ms] of Object.entries(results)) expect.soft(ms, name).toBeLessThan(LIMIT_MS);
});
