import { expect, test } from '@playwright/test';

/** The Success Criteria target, measured with the CPU slowed 4× to stand in for an ordinary laptop. */
const LIMIT_MS = 1000;
const CPU_SLOWDOWN = 4;

test('sorting, filtering and search on 100,000 rows each finish under one second', async ({ page }) => {
  const cdp = await page.context().newCDPSession(page);
  await page.goto('http://localhost:5181/engine.html');
  await page.waitForFunction(() => (window as any).benchReady === true);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU_SLOWDOWN });
  const { results, info } = (await page.evaluate(() => (window as any).runEngineBench())) as {
    results: Record<string, number>;
    info: Record<string, number>;
  };
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  console.log(`\nEngine timings at ${CPU_SLOWDOWN}× CPU slowdown (ms):`);
  for (const [name, ms] of Object.entries(results)) console.log(`  ${ms.toString().padStart(5)}  ${name}`);
  for (const [name, ms] of Object.entries(info)) console.log(`  ${ms.toString().padStart(5)}  ${name} (informational)`);
  for (const [name, ms] of Object.entries(results)) expect.soft(ms, name).toBeLessThan(LIMIT_MS);
});
