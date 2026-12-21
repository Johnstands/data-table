import type { ColumnDef } from '@tanstack/react-table';
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { createColumnHelper, type DataTableFeatures } from '..';
import { fakeServer, header, nextFrame, people, renderGrid, wait, type Person } from '../../test/helpers';

const col = createColumnHelper<Person>();
const menu = () => document.querySelector<HTMLElement>('.jdt-popover');
const options = () => [...menu()!.querySelectorAll('[role="option"]')].map((o) => o.textContent);
async function openMenu(colId: string) {
  header(colId).focus();
  await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}');
  await nextFrame();
  await nextFrame();
  expect(menu()).not.toBeNull();
}
const churchColumns = (filterValues?: any): ColumnDef<DataTableFeatures, Person, any>[] => [
  col.accessor('name', { header: 'Name' }),
  col.accessor('church', { header: 'Church', meta: { filter: 'checklist', filterValues } }),
  col.accessor('age', { header: 'Age' }),
];

describe('server mode: filters and search', () => {
  it('lists every church from the app, including ones not on the page (AE22)', async () => {
    const server = fakeServer(people(500));
    await renderGrid({
      data: undefined,
      fetchRows: server.fetchRows,
      columns: churchColumns(['Antioch', 'Grace Baptist', 'Hope Chapel', 'Zion (no rows here)']),
    });
    await expect.poll(() => server.calls.length).toBe(1);
    await openMenu('church');
    expect(options()).toEqual(['Antioch', 'Grace Baptist', 'Hope Chapel', 'Zion (no rows here)']);
  });

  it('shows loading, then values with counts, from an async list', async () => {
    const server = fakeServer(people(50));
    let resolve!: (v: any) => void;
    const load = () => new Promise((r) => (resolve = r));
    await renderGrid({ data: undefined, fetchRows: server.fetchRows, columns: churchColumns(load) });
    await openMenu('church');
    expect(menu()!.textContent).toContain('Loading values');
    resolve([{ value: 'Antioch', count: 1204 }, { value: 'Hope Chapel', count: 3 }]);
    await expect.poll(() => options()).toEqual(['Antioch1,204', 'Hope Chapel3']);
  });

  it('shows an error with Retry, and "No values" for an empty list', async () => {
    const server = fakeServer(people(50));
    let fail = true;
    const load = () => (fail ? Promise.reject(new Error('Values unavailable')) : Promise.resolve([]));
    await renderGrid({ data: undefined, fetchRows: server.fetchRows, columns: churchColumns(load) });
    await openMenu('church');
    await expect.poll(() => menu()!.querySelector('[role="alert"]')?.textContent).toBe('Values unavailable');
    fail = false;
    menu()!.querySelector('button')!.click();
    await expect.poll(() => menu()!.textContent).toContain('No values');
  });

  it('shows a text filter for a checklist column with no values from the app', async () => {
    const server = fakeServer(people(50));
    await renderGrid({ data: undefined, fetchRows: server.fetchRows, columns: churchColumns() });
    await openMenu('church');
    expect(menu()!.querySelector('[role="listbox"]')).toBeNull();
    expect(menu()!.querySelector('[aria-label="Condition 1 value"]')).not.toBeNull();
  });

  it('fetches page 1 with the ticked churches in the documented format, with the column type', async () => {
    const server = fakeServer(people(500));
    await renderGrid({
      data: undefined,
      fetchRows: server.fetchRows,
      columns: churchColumns(['Antioch', 'Grace Baptist', 'Hope Chapel']),
      initialPagination: { pageIndex: 2, pageSize: 50 },
    });
    await expect.poll(() => server.calls.length).toBe(1);
    await openMenu('church');
    // Every value starts ticked: untick all, then tick two.
    [...menu()!.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent === 'Select all')!.click();
    await wait(10);
    const opts = [...menu()!.querySelectorAll<HTMLElement>('[role="option"]')];
    opts[1]!.click();
    opts[2]!.click();
    await expect.poll(() => (server.calls.at(-1)!.view.columnFilters[0]?.value as any)?.values?.length).toBe(2);
    const last = server.calls.at(-1)!.view;
    expect(last.pageIndex).toBe(0);
    expect(last.columnFilters[0]).toEqual({
      id: 'church',
      value: { v: 1, kind: 'set', mode: 'include', values: ['Grace Baptist', 'Hope Chapel'], type: 'text' },
    });
  });

  it('keeps a number filter when a later page has only blank ages', async () => {
    const rows = people(100).map((p, i) => (i >= 50 ? { ...p, age: null as any } : p));
    const server = fakeServer(rows);
    await renderGrid({ data: undefined, fetchRows: server.fetchRows });
    await expect.poll(() => server.calls.length).toBe(1);
    document.querySelector<HTMLButtonElement>('.jdt-pager [aria-label="Next page"]')!.click();
    await expect.poll(() => server.calls.length).toBe(2);
    await wait(30);
    await openMenu('age');
    const ops = [...menu()!.querySelector('select')!.options].map((o) => o.value);
    expect(ops).toContain('greaterThan');
  });

  it('sends one request for quick typing, after the pause', async () => {
    const server = fakeServer(people(500));
    await renderGrid({ data: undefined, fetchRows: server.fetchRows });
    await expect.poll(() => server.calls.length).toBe(1);
    const search = document.querySelector<HTMLInputElement>('.jdt-toolbar input')!;
    search.focus();
    await userEvent.keyboard('mar');
    await wait(200);
    expect(server.calls.length).toBe(1);
    await expect.poll(() => server.calls.length).toBe(2);
    await wait(400);
    expect(server.calls.length).toBe(2);
    expect(server.calls[1]!.view.globalFilter).toBe('mar');
  });

  it('shows the error with Retry when the values function throws instead of rejecting', async () => {
    const server = fakeServer(people(50));
    const load = () => {
      throw new Error('Values unavailable');
    };
    await renderGrid({ data: undefined, fetchRows: server.fetchRows, columns: churchColumns(load) });
    await openMenu('church');
    await expect.poll(() => menu()!.querySelector('[role="alert"]')?.textContent).toBe('Values unavailable');
  });
});
