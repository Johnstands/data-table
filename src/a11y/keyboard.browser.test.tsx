import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { createRef, useState } from 'react';
import { createColumnHelper, DataTable, type DataTableHandle } from '..';
import { cell, header, nextFrame, people, personColumns, renderGrid, scroller, wait, type Person } from '../../test/helpers';

const settle = async (ms = 0) => {
  if (ms) await wait(ms);
  await nextFrame();
  await nextFrame();
};
const active = () => document.activeElement as HTMLElement;
const pos = () => `${active().dataset.header === 'true' ? 'header' : active().dataset.rowId}:${active().dataset.colId}`;

async function focusFirstCell() {
  cell('p0', 'name')!.focus();
  await settle();
}

describe('keyboard navigation', () => {
  it('moves with arrows, Home/End, Ctrl+Home/End and Page Down', async () => {
    await renderGrid({ data: people(200) });
    await focusFirstCell();
    await userEvent.keyboard('{ArrowRight}');
    await settle();
    expect(pos()).toBe('p0:church');
    await userEvent.keyboard('{ArrowDown}');
    await settle();
    expect(pos()).toBe('p1:church');
    await userEvent.keyboard('{End}');
    await settle();
    expect(pos()).toBe('p1:joined');
    await userEvent.keyboard('{Home}');
    await settle();
    expect(pos()).toBe('p1:name');
    await userEvent.keyboard('{Control>}{End}{/Control}');
    await settle();
    expect(pos()).toBe('p199:joined');
    await userEvent.keyboard('{Control>}{Home}{/Control}');
    await settle();
    expect(pos()).toBe('p0:name');
    await userEvent.keyboard('{PageDown}');
    await settle();
    const row = Number(active().dataset.rowId!.slice(1));
    expect(row).toBeGreaterThan(5);
    expect(row).toBeLessThan(12);
  });

  it('keeps focus on the same record after sorting and scrolls it into view (AE5)', async () => {
    const ref = createRef<DataTableHandle<Person>>();
    await render(
      <div style={{ width: 900 }}>
        <DataTable<Person> ref={ref} columns={personColumns} data={people(100_000)} getRowId={(r) => r.id} height={400} />
      </div>,
    );
    await settle();
    scroller().scrollTop = 49_995 * 40;
    await settle();
    cell('p49999', 'age')!.focus();
    await settle();
    expect(pos()).toBe('p49999:age');
    // Sort by Age without moving focus: p49999 (age 59) moves to the last 2,000 rows.
    const before = scroller().scrollTop;
    ref.current!.table.setSorting([{ id: 'age', desc: false }]);
    await settle(50);
    await settle();
    expect(pos()).toBe('p49999:age');
    const box = active().getBoundingClientRect();
    const view = scroller().getBoundingClientRect();
    expect(box.top).toBeGreaterThanOrEqual(view.top);
    expect(box.bottom).toBeLessThanOrEqual(view.bottom + 1);
    expect(scroller().scrollTop).toBeGreaterThan(before + 40 * 40_000);
  });

  it('moves focus to the nearest row when its record is filtered out, and to the header when none remain (AE5)', async () => {
    const data = people(10);
    await renderGrid({ data });
    cell('p4', 'age')!.focus();
    await settle();
    const search = document.querySelector<HTMLInputElement>('.jdt-search')!;
    // Filter out p4 but keep others: search for "Person" keeps all; use a filter that drops p4 only.
    await userEvent.type(search, 'Person 5');
    await settle(250);
    // p4 is gone; the active cell moved to the remaining row.
    const activeCell = document.querySelector('[role="gridcell"][tabindex="0"]') as HTMLElement;
    expect(activeCell.dataset.rowId).toBe('p5');
    expect(activeCell.dataset.colId).toBe('age');
    await userEvent.clear(search);
    await userEvent.type(search, 'zzzz');
    await settle(250);
    const tabStop = document.querySelector('[role="grid"] [tabindex="0"]') as HTMLElement;
    expect(tabStop.dataset.header).toBe('true');
    expect(tabStop.dataset.colId).toBe('age');
  });

  it('continues from the focused cell after scrolling it out of view', async () => {
    await renderGrid({ data: people(10_000) });
    await focusFirstCell();
    scroller().scrollTop = 5000 * 40;
    await settle();
    expect(document.activeElement).toBe(cell('p0', 'name'));
    await userEvent.keyboard('{ArrowDown}');
    await settle();
    expect(pos()).toBe('p1:name');
  });

  it('reaches the header from the first row; Enter sorts, Shift+Enter adds, Alt+Down opens the menu', async () => {
    await renderGrid({ data: people(20) });
    await focusFirstCell();
    await userEvent.keyboard('{ArrowUp}');
    await settle();
    expect(pos()).toBe('header:name');
    await userEvent.keyboard('{Enter}');
    await settle();
    expect(header('name').getAttribute('aria-sort')).toBe('ascending');
    await userEvent.keyboard('{ArrowRight}{ArrowRight}');
    await settle();
    await userEvent.keyboard('{Shift>}{Enter}{/Shift}');
    await settle();
    expect(header('age').getAttribute('aria-sort')).toBe('ascending');
    expect(header('name').getAttribute('aria-sort')).toBe('ascending');
    await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}');
    await settle();
    expect(document.querySelector('.jdt-popover')).not.toBeNull();
  });

  it('Tab leaves the grid; Enter enters a cell button, Escape returns to the cell', async () => {
    let clicks = 0;
    const col = createColumnHelper<Person>();
    await render(
      <div style={{ width: 900 }}>
        <input id="before" />
        <DataTable<Person>
          toolbar={false}
          columns={[
            col.accessor('name', { header: 'Name' }),
            col.display({ id: 'act', header: 'Act', cell: () => <button onClick={() => clicks++}>Open</button> }),
          ]}
          data={people(5)}
          getRowId={(r) => r.id}
          height={300}
        />
        <input id="after" />
      </div>,
    );
    await settle();
    cell('p0', 'act')!.focus();
    await settle();
    await userEvent.keyboard('{Tab}');
    expect(active().id).toBe('after');
    await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
    await settle();
    expect(pos()).toBe('p0:act');
    await userEvent.keyboard('{Enter}');
    expect(active().tagName).toBe('BUTTON');
    await userEvent.keyboard('{Enter}');
    expect(clicks).toBe(1);
    await userEvent.keyboard('{Escape}');
    await settle();
    expect(pos()).toBe('p0:act');
    await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
    expect(active().id).toBe('before');
  });

  it('skips a button that appears in a cell later', async () => {
    function Late() {
      const [shown, setShown] = useState(false);
      return shown ? <button>Late</button> : <span onClick={() => setShown(true)}>show</span>;
    }
    const col = createColumnHelper<Person>();
    await render(
      <div style={{ width: 900 }}>
        <DataTable<Person>
          toolbar={false}
          columns={[col.display({ id: 'late', header: 'Late', cell: () => <Late /> })]}
          data={people(2)}
          getRowId={(r) => r.id}
          height={200}
        />
        <input id="after" />
      </div>,
    );
    await settle();
    (cell('p0', 'late')!.querySelector('span') as HTMLElement).click();
    await settle();
    cell('p0', 'late')!.focus();
    await settle();
    await userEvent.keyboard('{Tab}');
    expect(active().id).toBe('after');
  });

  it('keeps visible columns in place while the focused column is scrolled away', async () => {
    const col = createColumnHelper<Person>();
    const many = Array.from({ length: 15 }, (_, i) => col.accessor('age', { id: `c${i}`, header: `C${i}`, meta: { width: 150 } }));
    await render(
      <div style={{ width: 600 }}>
        <DataTable<Person> columns={many} data={people(10)} getRowId={(r) => r.id} height={300} />
      </div>,
    );
    await settle();
    cell('p0', 'c0')!.focus();
    await settle();
    scroller().scrollLeft = 150 * 8;
    await settle();
    const c9 = header('c9').getBoundingClientRect().left - scroller().getBoundingClientRect().left;
    // c9 starts at 9 × 150 minus the scroll offset, just as if nothing were kept rendered.
    expect(Math.round(c9)).toBe(150 * 9 - 150 * 8 + 1);
    expect(cell('p0', 'c0')).not.toBeNull();
  });

  it('keeps focus on the same record after the data is replaced', async () => {
    const screen = await renderGrid({ data: people(50) });
    cell('p10', 'age')!.focus();
    await settle();
    await screen.rerender(
      <div style={{ width: 900 }}>
        <DataTable<Person> columns={personColumns} data={people(50).reverse()} getRowId={(r) => r.id} height={400} />
      </div>,
    );
    await settle();
    expect(pos()).toBe('p10:age');
  });
});
