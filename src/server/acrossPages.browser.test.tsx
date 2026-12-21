import type { ColumnDef } from '@tanstack/react-table';
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { createColumnHelper, editable, type DataTableFeatures, type DataTableHandle } from '..';
import { cell, fakeServer, gridElement, people, renderGrid, wait, type Person } from '../../test/helpers';

const col = createColumnHelper<Person>();
const editColumns: ColumnDef<DataTableFeatures, Person, any>[] = [
  col.accessor('name', { header: 'Name', meta: { edit: editable() } }),
  col.accessor('church', { header: 'Church' }),
  col.accessor('age', { header: 'Age' }),
];
const pagerButton = (label: string) => document.querySelector<HTMLButtonElement>(`.jdt-pager [aria-label="${label}"]`)!;
const toolbar = () => document.querySelector('.jdt-toolbar')!.textContent ?? '';
const text = (rowId: string, colId: string) => cell(rowId, colId)?.querySelector('.jdt-text')?.textContent ?? '';
const page = async (label: string, firstId: string) => {
  pagerButton(label).click();
  await expect.poll(() => cell(firstId, 'name')).not.toBeNull();
};
const editName = async (rowId: string, value: string) => {
  cell(rowId, 'name')!.focus();
  await wait(10);
  await userEvent.keyboard(`${value}{Enter}`);
  await wait(10);
};

describe('server mode: state across pages', () => {
  it('saves held edits from pages 1 and 3 together from page 2', async () => {
    const server = fakeServer(people(500));
    const onSaveEdits = vi.fn(async () => {});
    await renderGrid({ data: undefined, fetchRows: server.fetchRows, columns: editColumns, editMode: 'save-button', onSaveEdits });
    await expect.poll(() => cell('p0', 'name')).not.toBeNull();
    await editName('p0', 'Ann');
    await page('Next page', 'p50');
    await page('Next page', 'p100');
    await editName('p100', 'Cy');
    await page('Previous page', 'p50');
    expect(toolbar()).toContain('2 unsaved changes');
    await userEvent.click(document.querySelector<HTMLElement>('.jdt-edit-bar [data-variant="primary"]')!);
    await wait(30);
    const changes = (onSaveEdits.mock.calls[0] as any)[0];
    expect(changes.map((c: any) => [c.rowId, c.value, c.previousValue, c.row.id]).sort()).toEqual([
      ['p0', 'Ann', 'Person 0', 'p0'],
      ['p100', 'Cy', 'Person 100', 'p100'],
    ]);
    expect(toolbar()).not.toContain('unsaved');
  });

  it('keeps selected and open rows from other pages', async () => {
    const server = fakeServer(people(500));
    await renderGrid({
      data: undefined,
      fetchRows: server.fetchRows,
      selectionMode: 'multiple',
      renderDetail: (r) => <div>Details for {r.name}</div>,
    });
    await expect.poll(() => cell('p1', 'name')).not.toBeNull();
    cell('p1', '__select')!.querySelector('input')!.click();
    cell('p2', '__expand')!.querySelector('button')!.click();
    await wait(20);
    await page('Next page', 'p50');
    await page('Previous page', 'p1');
    expect(cell('p1', '__select')!.querySelector('input')!.checked).toBe(true);
    expect(cell('p2', '__expand')!.querySelector('button')!.getAttribute('aria-expanded')).toBe('true');
  });

  it('keeps a saved value shown without fetching, and shows the server value after refresh', async () => {
    const rows = people(200);
    const server = fakeServer(rows);
    let handle: DataTableHandle<Person> | null = null;
    await render(
      gridElement({
        data: undefined,
        fetchRows: server.fetchRows,
        columns: editColumns,
        editMode: 'immediate',
        onCellEdit: async () => {},
        ref: (h: DataTableHandle<Person> | null) => (handle = h),
      } as any),
    );
    await expect.poll(() => cell('p3', 'name')).not.toBeNull();
    const before = server.calls.length;
    await editName('p3', 'Dee');
    await wait(30);
    expect(text('p3', 'name')).toBe('Dee');
    expect(server.calls.length).toBe(before);
    // The server stored something else; a refresh shows it.
    rows[3] = { ...rows[3]!, name: 'Dee (server)' };
    handle!.refresh();
    await expect.poll(() => text('p3', 'name')).toBe('Dee (server)');
  });

  it('holds a restored edit for a row on another page until that page loads', async () => {
    const server = fakeServer(people(500));
    const onSaveEdits = vi.fn(async () => {});
    await renderGrid({
      data: undefined,
      fetchRows: server.fetchRows,
      columns: editColumns,
      editMode: 'save-button',
      onSaveEdits,
      initialCellEdits: { p60: { name: { value: 'Eve', status: 'held' } } },
    });
    await expect.poll(() => cell('p0', 'name')).not.toBeNull();
    expect(toolbar()).toContain('1 unsaved change');
    await userEvent.click(document.querySelector<HTMLElement>('.jdt-edit-bar [data-variant="primary"]')!);
    await wait(20);
    expect(onSaveEdits).not.toHaveBeenCalled();
    expect(toolbar()).toContain('1 unsaved change');
    await page('Next page', 'p60');
    expect(text('p60', 'name')).toBe('Eve');
    await userEvent.click(document.querySelector<HTMLElement>('.jdt-edit-bar [data-variant="primary"]')!);
    await wait(30);
    expect((onSaveEdits.mock.calls[0] as any)[0].map((c: any) => [c.rowId, c.value])).toEqual([['p60', 'Eve']]);
  });

  it('still drops selection, open rows and edits for rows gone from the data outside server mode', async () => {
    const screen = await renderGrid({
      data: people(10),
      columns: editColumns,
      editMode: 'save-button',
      selectionMode: 'multiple',
      renderDetail: (r) => <div>{r.name}</div>,
      initialRowSelection: { p8: true },
      initialExpanded: { p8: true },
      initialCellEdits: { p8: { name: { value: 'X', status: 'held' } } },
    });
    await wait(20);
    expect(toolbar()).toContain('1 unsaved change');
    await screen.rerender(
      gridElement({
        data: people(5),
        columns: editColumns,
        editMode: 'save-button',
        selectionMode: 'multiple',
        renderDetail: (r) => <div>{r.name}</div>,
      }),
    );
    await wait(30);
    expect(toolbar()).not.toContain('unsaved');
    expect(toolbar()).not.toContain('selected');
  });
});
