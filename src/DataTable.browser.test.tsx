import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-react';
import { createColumnHelper, DataTable } from '.';
import { columnText, grid, header, nextFrame, people, personColumns, renderGrid, scroller, wait, type Person } from '../test/helpers';

async function settle() {
  await nextFrame();
  await nextFrame();
}

describe('grid shell', () => {
  it('renders only the rows in view out of 100,000 and reaches the last row', async () => {
    await renderGrid({ data: people(100_000) });
    await settle();
    const rendered = document.querySelectorAll('.jdt-row').length;
    expect(rendered).toBeGreaterThan(5);
    expect(rendered).toBeLessThan(40);
    expect(grid().getAttribute('aria-rowcount')).toBe('100001');
    scroller().scrollTop = scroller().scrollHeight;
    await settle();
    expect(document.querySelector('[data-row-id="p99999"]')).not.toBeNull();
  });

  it('keeps the header visible after scrolling far down', async () => {
    await renderGrid({ data: people(100_000) });
    await settle();
    scroller().scrollTop = 50_000 * 40;
    await settle();
    const h = header('name').getBoundingClientRect();
    const s = scroller().getBoundingClientRect();
    expect(Math.abs(h.top - s.top)).toBeLessThan(3);
  });

  it('renders only visible columns and reveals the last one when scrolled sideways', async () => {
    const col = createColumnHelper<Record<string, string>>();
    const cols = Array.from({ length: 20 }, (_, i) => col.accessor(`c${i}`, { header: `Col ${i}` }));
    const data = Array.from({ length: 50 }, (_, r) =>
      Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`c${i}`, `r${r}c${i}`])),
    );
    await render(
      <div style={{ width: 500 }}>
        <DataTable columns={cols} data={data} height={300} />
      </div>,
    );
    await settle();
    const headers = document.querySelectorAll('[role="columnheader"]').length;
    expect(headers).toBeLessThan(10);
    scroller().scrollLeft = scroller().scrollWidth;
    await settle();
    expect(header('c19')).not.toBeNull();
  });

  it('renders custom cell content', async () => {
    const col = createColumnHelper<Person>();
    await renderGrid({
      columns: [
        col.accessor('name', { header: 'Name' }),
        col.display({
          id: 'act',
          header: 'Act',
          cell: () => (
            <>
              <span className="my-badge">New</span>
              <button>Open</button>
            </>
          ),
        }),
      ],
    });
    await settle();
    const first = document.querySelector('[data-row-id="p0"][data-col-id="act"]')!;
    expect(first.querySelector('.my-badge')?.textContent).toBe('New');
    expect(first.querySelector('button')?.textContent).toBe('Open');
  });

  it('changes row height with density and keeps the first visible row', async () => {
    const screen = await renderGrid({ data: people(1000) });
    await settle();
    scroller().scrollTop = 100 * 40;
    await settle();
    const firstBefore = columnText('name').find((_, i, all) => all.length > 0);
    const rowsBefore = [...document.querySelectorAll<HTMLElement>('.jdt-row')];
    const topRow = rowsBefore
      .map((r) => ({ r, top: r.getBoundingClientRect().top }))
      .filter((x) => x.top >= scroller().getBoundingClientRect().top + 36 - 1)
      .sort((a, b) => a.top - b.top)[0].r.querySelector('[data-col-id="name"]')!.textContent;
    expect(firstBefore).toBeDefined();
    await screen.rerender(
      <div style={{ width: 900 }}>
        <DataTable<Person> columns={personColumns} data={people(1000)} getRowId={(r) => r.id} height={400} density="compact" />
      </div>,
    );
    await settle();
    const row = document.querySelector<HTMLElement>('.jdt-row')!;
    expect(row.getBoundingClientRect().height).toBe(32);
    const after = [...document.querySelectorAll<HTMLElement>('.jdt-row')]
      .map((r) => ({ r, top: r.getBoundingClientRect().top }))
      .filter((x) => x.top >= scroller().getBoundingClientRect().top + 32 - 1)
      .sort((a, b) => a.top - b.top)[0].r.querySelector('[data-col-id="name"]')!.textContent;
    expect(after).toBe(topRow);
  });

  it('applies each roundness setting to the container and the search box', async () => {
    const seen = new Set<string>();
    for (const radius of ['none', 'sm', 'md', 'lg', 'full'] as const) {
      const screen = await renderGrid({ radius });
      const container = getComputedStyle(scroller()).borderTopLeftRadius;
      const input = getComputedStyle(document.querySelector('.jdt-search')!).borderTopLeftRadius;
      seen.add(`${container}|${input}`);
      await screen.unmount();
    }
    expect(seen.size).toBe(5);
  });

  it('switches background and text colors in the dark scheme', async () => {
    const light = await renderGrid();
    const lightBg = getComputedStyle(scroller()).backgroundColor;
    const lightFg = getComputedStyle(document.querySelector('.jdt-root')!).color;
    await light.unmount();
    await renderGrid({ colorScheme: 'dark' });
    expect(getComputedStyle(scroller()).backgroundColor).not.toBe(lightBg);
    expect(getComputedStyle(document.querySelector('.jdt-root')!).color).not.toBe(lightFg);
  });

  it('uses the accent color for focus and lets one theme token change alone', async () => {
    await renderGrid({ accentColor: 'rgb(255, 0, 0)', theme: { border: 'rgb(0, 128, 0)' } });
    await settle();
    const root = document.querySelector<HTMLElement>('.jdt-root')!;
    expect(getComputedStyle(root).getPropertyValue('--jdt-focus').trim()).toBe('rgb(255, 0, 0)');
    expect(getComputedStyle(scroller()).borderTopColor).toBe('rgb(0, 128, 0)');
    expect(getComputedStyle(root).getPropertyValue('--jdt-divider').trim()).toBe('#eef0f3');
  });

  it('cuts off long text and shows the full value on hover and on focus', async () => {
    const long = 'A very long church name that cannot possibly fit inside this narrow column';
    const col = createColumnHelper<Person>();
    await render(
      <div style={{ width: 160 }}>
        <DataTable<Person>
          columns={[col.accessor('name', { header: 'Name', meta: { width: 120 } })]}
          data={[{ ...people(1)[0], name: long }]}
          getRowId={(r) => r.id}
          height={200}
        />
      </div>,
    );
    await settle();
    const target = document.querySelector<HTMLElement>('[data-row-id="p0"][data-col-id="name"]')!;
    const span = target.querySelector<HTMLElement>('.jdt-text')!;
    expect(getComputedStyle(span).textOverflow).toBe('ellipsis');
    expect(span.scrollWidth).toBeGreaterThan(span.clientWidth);
    target.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    await settle();
    expect(document.querySelector('[role="tooltip"]')?.textContent).toBe(long);
    target.dispatchEvent(new MouseEvent('mouseout', { bubbles: true }));
    await settle();
    expect(document.querySelector('[role="tooltip"]')).toBeNull();
    target.focus();
    await settle();
    expect(document.querySelector('[role="tooltip"]')?.textContent).toBe(long);
  });

  it('shows the empty message, the no-match message, and prefers empty', async () => {
    const empty = await renderGrid({ data: [] });
    expect(document.querySelector('.jdt-empty')?.textContent).toContain('No data');
    await empty.unmount();

    const nomatch = await renderGrid({ initialGlobalFilter: 'zzzz-nothing' });
    await settle();
    const text = document.querySelector('.jdt-empty')?.textContent ?? '';
    expect(text).toContain('No rows match');
    expect(text).toContain('Clear filters');
    await nomatch.unmount();

    await renderGrid({ data: [], initialGlobalFilter: 'zzzz' });
    expect(document.querySelector('.jdt-empty')?.textContent).toContain('No data');
  });

  it('lets the app replace or hide the empty message', async () => {
    const custom = await renderGrid({ data: [], emptyState: <b className="mine">Nothing yet</b> });
    expect(document.querySelector('.mine')?.textContent).toBe('Nothing yet');
    await custom.unmount();
    await renderGrid({ data: [], emptyState: null });
    expect(document.querySelector('.jdt-empty')).toBeNull();
  });

  it('reports the filtered row count plus the header in aria-rowcount', async () => {
    await renderGrid({ data: people(100), initialGlobalFilter: 'Person 1' });
    await settle();
    // Person 1, 10–19 → 11 rows.
    expect(grid().getAttribute('aria-rowcount')).toBe('12');
    await wait(0);
  });
});
