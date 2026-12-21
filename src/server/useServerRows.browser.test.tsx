import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import { DataTable, type DataTableHandle, type ServerView } from '..';
import {
  columnText,
  fakeServer,
  gridElement,
  header,
  people,
  personColumns,
  renderGrid,
  wait,
  type Person,
} from '../../test/helpers';

const pager = () => document.querySelector<HTMLElement>('.jdt-pager')!;
const rangeText = () => pager().querySelector('.jdt-pager-range')!.textContent;
const button = (label: string) => pager().querySelector<HTMLButtonElement>(`[aria-label="${label}"]`)!;
const views = (calls: { view: ServerView }[]) => calls.map((c) => c.view);

describe('server mode: fetching', () => {
  it('shows the fetched page and total, and fetches a sort once (AE17)', async () => {
    const server = fakeServer(people(50_000));
    await renderGrid({ data: undefined, fetchRows: server.fetchRows });
    await wait(30);
    expect(rangeText()).toBe('1–50 of 50,000');
    expect(columnText('name')[0]).toBe('Person 0');
    expect(server.calls).toHaveLength(1);
    header('church').click();
    await wait(30);
    expect(server.calls).toHaveLength(2);
    expect(server.calls[1]!.view).toMatchObject({ pageIndex: 0, sorting: [{ id: 'church', desc: false }] });
    expect(columnText('church')[0]).toBe('Faith Fellowship');
  });

  it('ends on the last page asked for when replies arrive out of order (AE18)', async () => {
    const server = fakeServer(people(500), { manual: true });
    await renderGrid({ data: undefined, fetchRows: server.fetchRows });
    server.calls[0]!.resolve();
    await wait(20);
    button('Next page').click();
    await wait(10);
    button('Next page').click();
    await wait(10);
    button('Next page').click();
    await wait(10);
    const [, p2, p3, p4] = server.calls;
    expect([p2, p3, p4].map((c) => c!.view.pageIndex)).toEqual([1, 2, 3]);
    expect(p2!.signal.aborted && p3!.signal.aborted).toBe(true);
    p4!.resolve();
    await wait(10);
    p3!.resolve();
    p2!.resolve();
    await wait(20);
    expect(columnText('name')[0]).toBe('Person 150');
    expect(rangeText()).toBe('151–200 of 500');
  });

  it('fetches page 1 with a new filter, never the old page with it', async () => {
    const server = fakeServer(people(500));
    const filter = [{ id: 'church', value: { v: 1, kind: 'set', mode: 'include', values: ['Hope Chapel'] } }];
    const screen = await renderGrid({ data: undefined, fetchRows: server.fetchRows, initialPagination: { pageIndex: 2, pageSize: 50 } });
    await wait(30);
    expect(server.calls.at(-1)!.view.pageIndex).toBe(2);
    await screen.rerender(gridElement({ data: undefined, fetchRows: server.fetchRows, columnFilters: filter as any }));
    await wait(30);
    const after = views(server.calls.slice(1));
    expect(after).toHaveLength(1);
    expect(after[0]).toMatchObject({ pageIndex: 0, columnFilters: filter });
    expect(rangeText()).toBe('1–50 of 100');
  });

  it('restores a saved view on its page and fetches it once', async () => {
    const server = fakeServer(people(500));
    await renderGrid({
      data: undefined,
      fetchRows: server.fetchRows,
      initialPagination: { pageIndex: 2, pageSize: 50 },
      initialSorting: [{ id: 'age', desc: true }],
      initialGlobalFilter: 'Person',
      initialColumnVisibility: { gender: false },
    });
    await wait(40);
    expect(server.calls).toHaveLength(1);
    expect(server.calls[0]!.view).toMatchObject({ pageIndex: 2, sorting: [{ id: 'age', desc: true }], globalFilter: 'Person' });
    expect(rangeText()).toBe('101–150 of 500');
    expect(header('gender')).toBeNull();
  });

  it('fetches the current view again on refresh()', async () => {
    const server = fakeServer(people(200));
    let handle: DataTableHandle<Person> | null = null;
    await render(gridElement({ data: undefined, fetchRows: server.fetchRows, ref: (h: DataTableHandle<Person> | null) => (handle = h) } as any));
    await wait(30);
    handle!.refresh();
    await wait(30);
    expect(server.calls).toHaveLength(2);
    expect(server.calls[1]!.view).toEqual(server.calls[0]!.view);
  });

  it('reports a sort and its page reset together when the app fetches itself', async () => {
    const seen: { sorting: unknown; pageIndex: number }[] = [];
    function App() {
      const [sorting, setSorting] = useState<any[]>([]);
      const [pagination, setPagination] = useState({ pageIndex: 3, pageSize: 50 });
      seen.push({ sorting, pageIndex: pagination.pageIndex });
      const page = people(500).slice(pagination.pageIndex * 50, pagination.pageIndex * 50 + 50);
      return (
        <div style={{ width: 900 }}>
          <DataTable<Person>
            aria-label="People"
            columns={personColumns}
            data={page}
            getRowId={(r) => r.id}
            height={400}
            rowCount={500}
            sorting={sorting}
            onSortingChange={setSorting}
            pagination={pagination}
            onPaginationChange={setPagination}
          />
        </div>
      );
    }
    await render(<App />);
    expect(rangeText()).toBe('151–200 of 500');
    header('name').click();
    await wait(30);
    const sorted = seen.filter((s) => (s.sorting as any[]).length > 0);
    expect(sorted.every((s) => s.pageIndex === 0)).toBe(true);
  });

  it('keeps sorting and filtering in the browser without fetchRows or rowCount', async () => {
    const fetchRows = vi.fn();
    await renderGrid({ data: people(30) });
    header('age').click();
    await wait(30);
    expect(columnText('age')[0]).toBe('10');
    expect(fetchRows).not.toHaveBeenCalled();
  });
});
