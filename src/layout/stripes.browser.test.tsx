import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { cell, header, people, renderGrid, scroller, wait } from '../../test/helpers';

const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r(null)));
const row = (id: string) => document.querySelector<HTMLElement>(`.jdt-row:has([data-row-id="${id}"])`)!;
const striped = (id: string) => row(id).hasAttribute('data-stripe');
const bg = (el: Element) => getComputedStyle(el).backgroundColor;

describe('striped rows', () => {
  it('stripes every second row on the page and restarts per page', async () => {
    await renderGrid({ data: people(120), striped: true, paginated: true });
    expect([0, 1, 2, 3].map((i) => striped(`p${i}`))).toEqual([false, true, false, true]);
    expect(bg(row('p1'))).not.toBe(bg(row('p0')));
    document.querySelector<HTMLButtonElement>('.jdt-pager [aria-label="Next page"]')!.click();
    await wait(30);
    const shown = [...document.querySelectorAll<HTMLElement>('.jdt-row')].sort(
      (x, y) => Number(x.getAttribute('aria-rowindex')) - Number(y.getAttribute('aria-rowindex')),
    );
    expect(shown[0].querySelector('[data-row-id="p0"]')).toBeNull();
    expect(shown.slice(0, 4).map((r) => r.hasAttribute('data-stripe'))).toEqual([false, true, false, true]);
  });

  it('follows the sort', async () => {
    await renderGrid({ data: people(10), striped: true });
    // Unsorted, p9 is on a striped row and p8 is not; descending by name swaps them.
    expect([striped('p9'), striped('p8')]).toEqual([true, false]);
    header('name').click();
    await wait(30);
    header('name').click();
    await expect.poll(() => [striped('p9'), striped('p8')]).toEqual([false, true]);
  });

  it('gives a details panel no stripe and keeps the pattern after it (AE32)', async () => {
    await renderGrid({
      data: people(10),
      striped: true,
      renderDetail: (r) => `Details for ${r.name}`,
      initialExpanded: { p2: true },
    });
    await nextFrame();
    const panel = document.querySelector('.jdt-detail-row')!;
    expect(panel.hasAttribute('data-stripe')).toBe(false);
    expect([0, 1, 2, 3, 4].map((i) => striped(`p${i}`))).toEqual([false, true, false, true, false]);
  });

  it('lets hover and selection show over the stripe', async () => {
    await renderGrid({ data: people(10), striped: true, selectionMode: 'multiple' });
    const stripe = bg(row('p1'));
    cell('p1', '__select')!.querySelector('input')!.click();
    await wait(30);
    expect(bg(row('p1'))).not.toBe(stripe);
    await userEvent.hover(row('p3'));
    expect(bg(row('p3'))).not.toBe(stripe);
  });

  it('carries the stripe under a pinned cell', async () => {
    await renderGrid({ data: people(10), striped: true, columnPinning: { start: ['name'], end: [] } });
    expect(bg(cell('p1', 'name')!)).toBe(bg(row('p1')));
  });

  it('keeps focus and edit marks visible on a striped row, in dark mode and every density', async () => {
    for (const density of ['compact', 'normal', 'comfortable'] as const) {
      const screen = await renderGrid({ data: people(10), striped: true, colorScheme: 'dark', density });
      const c = cell('p1', 'name')!;
      c.focus();
      await wait(20);
      expect(getComputedStyle(c).boxShadow).not.toBe('none');
      expect(bg(row('p1'))).not.toBe(bg(row('p0')));
      await screen.unmount();
    }
  });

  it('takes its colour from the theme (R149)', async () => {
    await renderGrid({ data: people(4), striped: true, theme: { stripe: 'rgb(238, 238, 255)' } });
    expect(bg(row('p1'))).toBe('rgb(238, 238, 255)');
  });
});

describe('column borders', () => {
  const rightOf = (el: Element) => Math.round(el.getBoundingClientRect().right);

  it('lines up header and body lines, while scrolling sideways (AE33)', async () => {
    await renderGrid({ data: people(10), columnBorders: true, columnPinning: { start: ['name'], end: [] } });
    for (const id of ['church', 'age']) {
      expect(getComputedStyle(cell('p0', id)!).borderRightStyle).toBe('solid');
      expect(rightOf(header(id))).toBe(rightOf(cell('p0', id)!));
    }
    scroller().scrollLeft = 120;
    await nextFrame();
    expect(rightOf(header('church'))).toBe(rightOf(cell('p0', 'church')!));
  });

  it('draws no line after the last column and none doubled at a pin edge', async () => {
    await renderGrid({ data: people(10), columnBorders: true, columnPinning: { start: ['name'], end: ['joined'] } });
    // The pin edges draw their own line.
    expect(getComputedStyle(cell('p0', 'name')!).borderRightStyle).toBe('none');
    expect(getComputedStyle(cell('p0', 'gender')!).borderRightStyle).toBe('none');
    // The last column meets the grid's own border.
    expect(getComputedStyle(cell('p0', 'joined')!).borderRightStyle).toBe('none');
    expect(getComputedStyle(header('joined')).borderRightStyle).toBe('none');
  });

  it('keeps the line where it is while a column resizes', async () => {
    await renderGrid({ data: people(10), columnBorders: true });
    const handle = header('church').querySelector<HTMLElement>('.jdt-resize-handle')!;
    expect(rightOf(handle)).toBe(rightOf(header('church')) - 1);
  });
});

describe('without the options', () => {
  it('renders no stripe or line markers', async () => {
    await renderGrid({ data: people(10) });
    expect(document.querySelector('[data-stripe]')).toBeNull();
    expect(document.querySelector('[data-col-line]')).toBeNull();
    expect(getComputedStyle(cell('p0', 'church')!).borderRightStyle).toBe('none');
  });
});

