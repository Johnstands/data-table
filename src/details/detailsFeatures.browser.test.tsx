import { createRef } from 'react';
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { DataTable, editable, type DataTableHandle } from '..';
import { cell, gridElement, people, personColumns, renderGrid, scroller, wait, type Person } from '../../test/helpers';

const panel = (rowId: string) =>
  document.querySelector<HTMLElement>(`.jdt-body > .jdt-detail-row:not([data-hidden]) [data-jdt-panel][data-row-id="${rowId}"]`);
const outerRow = (rowId: string) => cell(rowId, 'name')!.closest<HTMLElement>('[role="row"]')!;
const top = (el: Element) => el.getBoundingClientRect().top;
const bottom = (el: Element) => el.getBoundingClientRect().bottom;
const Box = () => <div style={{ height: 60 }}>details</div>;

describe('row details with other features', () => {
  it('keeps rows open through a sort, hides filtered rows and shows them again (AE15)', async () => {
    await renderGrid({ renderDetail: () => <Box />, initialExpanded: { p1: true, p2: true, p3: true } });
    await wait(60);
    (document.querySelector('[data-header="true"][data-col-id="age"]') as HTMLElement).click();
    await wait(100);
    for (const id of ['p1', 'p2', 'p3']) {
      if (!cell(id, 'name')) continue;
      expect(Math.abs(top(panel(id)!) - bottom(outerRow(id)))).toBeLessThan(2);
    }
    const search = document.querySelector<HTMLInputElement>('.jdt-search')!;
    await userEvent.fill(search, 'Person 2');
    await wait(300);
    expect(cell('p1', 'name')).toBeNull();
    expect(panel('p1')).toBeNull();
    expect(panel('p2')).not.toBeNull();
    await userEvent.clear(search);
    await wait(300);
    // Still sorted by age: p1 (age 11) is the third row, in view.
    expect(panel('p1')).not.toBeNull();
    expect(Math.abs(top(panel('p1')!) - bottom(outerRow('p1')))).toBeLessThan(2);
  });

  it('autosizes a column from its own cells, not a nested grid in a panel', async () => {
    const nested = () => (
      <DataTable<Person>
        aria-label="Nested"
        columns={[{ accessorKey: 'name', header: 'Name', cell: () => 'x'.repeat(120) }]}
        data={people(2)}
        getRowId={(r) => r.id}
        height={120}
        toolbar={false}
      />
    );
    await renderGrid({ renderDetail: nested, initialExpanded: { p0: true }, initialColumnSizing: { name: 100 } });
    await wait(80);
    const header = document.querySelector<HTMLElement>('[data-header="true"][data-col-id="name"]')!;
    header.querySelector('.jdt-resize-handle')!.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    await wait(30);
    expect(header.getBoundingClientRect().width).toBeLessThan(300);
  });

  it('keeps rows open when paging away and back', async () => {
    await renderGrid({
      renderDetail: () => <Box />,
      initialExpanded: { p1: true },
      paginated: true,
      initialPagination: { pageIndex: 0, pageSize: 25 },
    });
    await wait(60);
    expect(panel('p1')).not.toBeNull();
    (document.querySelector('button[aria-label="Next page"]') as HTMLButtonElement).click();
    await wait(80);
    expect(panel('p1')).toBeNull();
    (document.querySelector('button[aria-label="Previous page"]') as HTMLButtonElement).click();
    await wait(80);
    expect(panel('p1')).not.toBeNull();
  });

  it('keeps pinned cells lined up above and below a panel while scrolling sideways', async () => {
    await render(
      <div style={{ width: 500 }}>
        {gridElement({
          renderDetail: () => <Box />,
          initialExpanded: { p1: true },
          initialColumnPinning: { start: ['name'], end: [] },
          initialColumnSizing: { church: 300, age: 300, gender: 300 },
        })}
      </div>,
    );
    await wait(60);
    scroller().scrollLeft = 300;
    await wait(60);
    const x = (id: string) => cell(id, 'name')!.getBoundingClientRect().left;
    expect(x('p0')).toBeCloseTo(x('p2'), 0);
    expect(x('p1')).toBeCloseTo(x('p2'), 0);
  });

  it('keeps rows and panels lined up after a column resize', async () => {
    const screen = await renderGrid({ renderDetail: () => <Box />, initialExpanded: { p1: true } });
    await wait(60);
    await screen.rerender(
      gridElement({ renderDetail: () => <Box />, initialExpanded: { p1: true }, columnSizing: { name: 400 } }),
    );
    await wait(80);
    expect(Math.abs(top(panel('p1')!) - bottom(outerRow('p1')))).toBeLessThan(2);
    expect(Math.abs(top(outerRow('p2')) - bottom(panel('p1')!))).toBeLessThan(2);
  });

  it('selects rows and edits cells in a row with an open panel', async () => {
    await renderGrid({
      renderDetail: () => <Box />,
      initialExpanded: { p1: true },
      selectionMode: 'multiple',
      editMode: 'immediate',
      onSaveEdits: () => undefined,
      columns: personColumns.map((c: any) => (c.accessorKey === 'name' ? { ...c, meta: { edit: editable<Person, string>() } } : c)),
    });
    await wait(60);
    cell('p1', '__select')!.querySelector('input')!.click();
    await wait(30);
    expect(outerRow('p1').getAttribute('aria-selected')).toBe('true');
    await userEvent.dblClick(cell('p1', 'name')!);
    await wait(30);
    const input = cell('p1', 'name')!.querySelector('input')!;
    await userEvent.fill(input, 'Renamed');
    await userEvent.keyboard('{Enter}');
    await wait(60);
    expect(cell('p1', 'name')!.textContent).toContain('Renamed');
    expect(panel('p1')).not.toBeNull();
  });

  it('leaves the chevron column and panels out of CSV export', async () => {
    const ref = createRef<DataTableHandle<Person>>();
    await render(gridElement({ ref, renderDetail: () => <Box />, initialExpanded: { p0: true } } as any));
    await wait(60);
    const { csv } = await ref.current!.getCsv();
    const lines = csv.split('\r\n');
    expect(lines[0]).toBe('Name,Church,Age,Gender,Joined');
    expect(csv).not.toContain('details');
    expect(lines.length).toBe(101);
  });
});
