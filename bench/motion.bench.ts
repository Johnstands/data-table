import { expect, test } from '@playwright/test';

/**
 * Motion (0.6), at 4× CPU slowdown like the other benchmarks. Gated: motion
 * never changes the layout an expand produces (rows are at their final
 * offsets at once, the slide is only visual), and a scroll that starts
 * mid-slide leaves no grid animation running after its first frame.
 * Reported only: the longest frame with motion on next to motion off, since
 * frame times on one machine vary too much between runs to compare (see the
 * row details benchmark).
 */
const CPU_SLOWDOWN = 4;

test('motion leaves an expand at its final layout at once and nothing animating while scrolling', async ({ page }) => {
  const cdp = await page.context().newCDPSession(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('http://localhost:5181/?details');
  await page.waitForFunction(() => (window as any).benchReady === true);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU_SLOWDOWN });
  const result = (await page.evaluate(() => (window as any).runMotionBench())) as Record<
    'on' | 'off',
    { offsets: Record<string, string>; runningDuringScroll: number; animatedAtStart: number; longestFrame: number }
  >;
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  console.log(`\nMotion at ${CPU_SLOWDOWN}× CPU slowdown:`);
  for (const [mode, r] of Object.entries(result)) {
    console.log(
      `  motion ${mode}: animations right after the expand ${r.animatedAtStart}, most running in a scroll frame ${r.runningDuringScroll}, longest frame ${r.longestFrame} ms`,
    );
  }
  expect.soft(result.on.animatedAtStart, 'the expand did animate with motion on, so the checks mean something').toBeGreaterThan(0);
  expect.soft(result.off.animatedAtStart, 'nothing animates with motion off').toBe(0);
  const sameRows = Object.fromEntries(Object.keys(result.off.offsets).map((id) => [id, result.on.offsets[id]]));
  expect.soft(Object.keys(result.off.offsets).length, 'rows were compared').toBeGreaterThan(10);
  expect.soft(sameRows, 'rows reach their final layout at once with motion on').toEqual(result.off.offsets);
  expect.soft(result.on.runningDuringScroll, 'no grid animation runs while scrolling').toBe(0);
});
