import { expect, test, type Page } from '@playwright/test';

const FIXTURES = { plain: 5191, tailwind4: 5192, mantine7: 5193 } as const;

/** The grid's own measurements and colors, which must not depend on the host app. */
async function gridLook(page: Page) {
  return page.evaluate(() => {
    const css = (sel: string, props: string[]) => {
      const s = getComputedStyle(document.querySelector(sel)!);
      return Object.fromEntries(props.map((p) => [p, s.getPropertyValue(p)]));
    };
    const box = (sel: string) => document.querySelector(sel)!.getBoundingClientRect();
    return {
      headerHeight: box('.jdt-header-row').height,
      rowHeight: box('.jdt-row').height,
      cell: css('.jdt-cell', ['padding-left', 'padding-right', 'color', 'background-color']),
      header: css('.jdt-header-cell', ['padding-left', 'color', 'font-size', 'font-weight', 'text-transform', 'letter-spacing']),
      scroll: css('.jdt-scroll', ['border-top-color', 'border-top-width', 'border-top-left-radius', 'background-color']),
      search: css('.jdt-search', ['height', 'border-top-color', 'border-top-left-radius', 'padding-left', 'background-color']),
      row: css('.jdt-row', ['border-bottom-color', 'border-bottom-width', 'background-color']),
    };
  });
}

async function open(page: Page, name: keyof typeof FIXTURES) {
  await page.goto(`http://localhost:${FIXTURES[name]}/`);
  await page.waitForSelector('.jdt-row');
}

test('the grid looks the same in plain React, Tailwind 4 and Mantine 7 (AE6)', async ({ page }) => {
  const looks: Record<string, unknown> = {};
  for (const name of Object.keys(FIXTURES) as (keyof typeof FIXTURES)[]) {
    await open(page, name);
    looks[name] = await gridLook(page);
    await page.locator('.jdt-scroll').first().screenshot({ path: `test-results/fixture-${name}.png` });
  }
  expect(looks.tailwind4).toEqual(looks.plain);
  expect(looks.mantine7).toEqual(looks.plain);
});

test('a Tailwind-styled button in a cell keeps its Tailwind styles', async ({ page }) => {
  await open(page, 'tailwind4');
  const button = await page.locator('.host-button').first().evaluate((el) => {
    const s = getComputedStyle(el);
    return { bg: s.backgroundColor, color: s.color, radius: s.borderTopLeftRadius };
  });
  expect(button.bg).not.toBe('rgba(0, 0, 0, 0)');
  expect(button.color).toMatch(/255, 255, 255/);
  expect(button.radius).not.toBe('0px');
});

test('a Mantine Badge in a cell keeps its Mantine styles', async ({ page }) => {
  await open(page, 'mantine7');
  const badge = await page.locator('.host-button').first().evaluate((el) => {
    const s = getComputedStyle(el);
    return { bg: s.backgroundColor, transform: s.textTransform, radius: s.borderTopLeftRadius };
  });
  expect(badge.bg).not.toBe('rgba(0, 0, 0, 0)');
  expect(badge.transform).toBe('uppercase');
  expect(parseFloat(badge.radius)).toBeGreaterThan(4);
});

for (const name of Object.keys(FIXTURES) as (keyof typeof FIXTURES)[]) {
  test(`the grid stylesheet does not change the rest of the ${name} page`, async ({ page }) => {
    await open(page, name);
    const probe = () =>
      page.locator('#host-probe').evaluate((el) => {
        const s = getComputedStyle(el);
        return [s.fontSize, s.fontWeight, s.color, s.margin, s.fontFamily, s.lineHeight, s.boxSizing].join('|');
      });
    const withGrid = await probe();
    // Vite injects each imported stylesheet as its own <style> element in dev.
    const removed = await page.evaluate(() => {
      const tags = [...document.querySelectorAll('style')].filter((s) => s.textContent?.includes('.jdt-root'));
      tags.forEach((t) => t.remove());
      return tags.length;
    });
    expect(removed).toBe(1);
    expect(await probe()).toBe(withGrid);
  });
}

test('the chevron and an open panel look the same in plain React, Tailwind 4 and Mantine 7', async ({ page }) => {
  const looks: Record<string, unknown> = {};
  for (const name of Object.keys(FIXTURES) as (keyof typeof FIXTURES)[]) {
    await open(page, name);
    await page.waitForSelector('.jdt-detail');
    looks[name] = await page.evaluate(() => {
      const css = (el: Element, props: string[]) => {
        const s = getComputedStyle(el);
        return Object.fromEntries(props.map((p) => [p, s.getPropertyValue(p)]));
      };
      const grid = document.querySelector('[aria-label="Details fixture"]')!;
      const chevron = grid.querySelector('.jdt-expand')!;
      const panel = grid.querySelector('.jdt-detail')!;
      const row = grid.querySelector('.jdt-row')!.getBoundingClientRect();
      const box = panel.getBoundingClientRect();
      return {
        chevron: { ...css(chevron, ['width', 'height', 'color', 'background-color', 'border-top-width']), w: chevron.getBoundingClientRect().width },
        panel: css(panel, ['padding-top', 'padding-left', 'background-color', 'border-bottom-width', 'border-bottom-color']),
        gap: Math.round(box.top - row.bottom),
        height: Math.round(box.height),
      };
    });
  }
  expect(looks.tailwind4).toEqual(looks.plain);
  expect(looks.mantine7).toEqual(looks.plain);
});

test('server mode progress and error bars look the same in plain React, Tailwind 4 and Mantine 7', async ({ page }) => {
  const looks: Record<string, unknown> = {};
  for (const name of Object.keys(FIXTURES) as (keyof typeof FIXTURES)[]) {
    await open(page, name);
    await page.waitForSelector('.jdt-progress');
    await page.waitForSelector('.jdt-load-error');
    looks[name] = await page.evaluate(() => {
      const css = (sel: string, props: string[]) => {
        const s = getComputedStyle(document.querySelector(sel)!);
        return Object.fromEntries(props.map((p) => [p, s.getPropertyValue(p)]));
      };
      const progress = document.querySelector('.jdt-progress')!.getBoundingClientRect();
      const header = document.querySelector('[aria-label="Loading fixture"] .jdt-header-row')!.getBoundingClientRect();
      return {
        progressHeight: progress.height,
        underHeader: Math.round(progress.top - header.bottom),
        progress: css('.jdt-progress', ['background-color']),
        error: css('.jdt-load-error', ['color', 'background-color', 'padding-left', 'font-size', 'border-bottom-color']),
        dimmed: css('[aria-label="Loading fixture"] .jdt-body', ['opacity', 'pointer-events']),
      };
    });
  }
  expect(looks.plain).toMatchObject({ progressHeight: 2, underHeader: 0 });
  expect(looks.tailwind4).toEqual(looks.plain);
  expect(looks.mantine7).toEqual(looks.plain);
});

test('stripes, column borders and the footer frame look the same in plain React, Tailwind 4 and Mantine 7', async ({ page }) => {
  const looks: Record<string, unknown> = {};
  for (const name of Object.keys(FIXTURES) as (keyof typeof FIXTURES)[]) {
    await open(page, name);
    looks[name] = await page.evaluate(() => {
      const grid = document.querySelector('[aria-label="Framed fixture"]')!;
      const root = grid.closest('.jdt-root')!;
      const css = (el: Element, props: string[]) => {
        const s = getComputedStyle(el);
        return Object.fromEntries(props.map((p) => [p, s.getPropertyValue(p)]));
      };
      const rows = [...grid.querySelectorAll('.jdt-row')];
      return {
        plain: css(rows.find((r) => !r.hasAttribute('data-stripe'))!, ['background-color']),
        stripe: css(rows.find((r) => r.hasAttribute('data-stripe'))!, ['background-color']),
        line: css(grid.querySelector('.jdt-cell[data-col-line]')!, ['border-right-width', 'border-right-color']),
        headerLine: css(grid.querySelector('.jdt-header-cell[data-col-line]')!, ['border-right-width', 'border-right-color']),
        frame: css(root.querySelector('.jdt-scroll')!, ['border-top-width', 'border-top-color', 'border-top-left-radius', 'border-bottom-width']),
        footer: css(root.querySelector('.jdt-footer')!, ['padding-left', 'font-size', 'color', 'border-top-color', 'border-bottom-color', 'border-bottom-left-radius', 'margin-top']),
        text: root.querySelector('.jdt-footer-start')!.textContent,
      };
    });
  }
  expect((looks.plain as any).text).toBe('50 people');
  expect((looks.plain as any).stripe).not.toEqual((looks.plain as any).plain);
  expect(looks.tailwind4).toEqual(looks.plain);
  expect(looks.mantine7).toEqual(looks.plain);
});
