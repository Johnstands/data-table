import type { ColumnFiltersState, SortingState } from '@tanstack/react-table';
import { createRef, useState } from 'react';
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { DataTable, FILTER_STATE_VERSION, type DataTableHandle } from '.';
import { columnText, grid, header, nextFrame, people, personColumns, wait, type Person } from '../test/helpers';

const settle = async (ms = 0) => {
  if (ms) await wait(ms);
  await nextFrame();
  await nextFrame();
};

const small: Person[] = [
  { id: 'a', name: 'Cara', church: 'Hope', age: 30, gender: 'Female', joined: '2026-01-01' },
  { id: 'b', name: 'Ana', church: 'Grace', age: 40, gender: 'Female', joined: '2026-01-02' },
  { id: 'c', name: 'Ben', church: null, age: 20, gender: 'Male', joined: '2026-01-03' },
];

function grid1(props: Partial<React.ComponentProps<typeof DataTable<Person>>>) {
  return (
    <div style={{ width: 900 }}>
      <DataTable<Person> columns={personColumns} data={small} getRowId={(r) => r.id} height={300} {...props} />
    </div>
  );
}

describe('controlled state', () => {
  it('follows a controlled sorting prop and only reports header clicks', async () => {
    const calls: SortingState[] = [];
    const screen = await render(grid1({ sorting: [{ id: 'age', desc: false }], onSortingChange: (s) => calls.push(s) }));
    await settle();
    expect(columnText('name')).toEqual(['Ben', 'Cara', 'Ana']);
    await userEvent.click(header('name'));
    await settle();
    expect(calls).toEqual([[{ id: 'name', desc: false }]]);
    expect(columnText('name')).toEqual(['Ben', 'Cara', 'Ana']);
    await screen.rerender(grid1({ sorting: calls[0], onSortingChange: (s) => calls.push(s) }));
    await settle();
    expect(columnText('name')).toEqual(['Ana', 'Ben', 'Cara']);
  });

  it('restores filters from saved JSON, with header indicators', async () => {
    const saved: ColumnFiltersState = JSON.parse(
      JSON.stringify([
        { id: 'gender', value: { v: FILTER_STATE_VERSION, kind: 'set', mode: 'include', values: ['Female'] } },
        {
          id: 'age',
          value: { v: FILTER_STATE_VERSION, kind: 'conditions', join: 'and', conditions: [{ op: 'atLeast', value: 35 }] },
        },
      ]),
    );
    await render(grid1({ columnFilters: saved, onColumnFiltersChange: () => {} }));
    await settle();
    expect(columnText('name')).toEqual(['Ana']);
    expect(header('gender').querySelector('.jdt-filter-button[data-filtered]')).not.toBeNull();
    expect(header('age').querySelector('.jdt-filter-button[data-filtered]')).not.toBeNull();
  });

  it('reports the quick search once after typing pauses', async () => {
    const calls: string[] = [];
    await render(grid1({ onGlobalFilterChange: (s) => calls.push(s) }));
    await userEvent.type(document.querySelector<HTMLInputElement>('.jdt-search')!, 'grace');
    await settle(250);
    expect(calls).toEqual(['grace']);
  });

  it('shows typed search text at once but filters only when the app passes it back', async () => {
    function Harness({ echo }: { echo: boolean }) {
      const [search, setSearch] = useState('');
      return grid1({ globalFilter: search, onGlobalFilterChange: (s) => echo && setSearch(s) });
    }
    const screen = await render(<Harness echo={false} />);
    const input = document.querySelector<HTMLInputElement>('.jdt-search')!;
    await userEvent.type(input, 'Ana');
    expect(input.value).toBe('Ana');
    await settle(250);
    expect(grid().getAttribute('aria-rowcount')).toBe('4');
    await screen.unmount();
    await render(<Harness echo />);
    await userEvent.type(document.querySelector<HTMLInputElement>('.jdt-search')!, 'Ana');
    await settle(250);
    expect(grid().getAttribute('aria-rowcount')).toBe('2');
  });

  it('applies initialSorting on the first render when uncontrolled', async () => {
    await render(grid1({ initialSorting: [{ id: 'age', desc: true }] }));
    await settle();
    expect(columnText('name')).toEqual(['Ana', 'Cara', 'Ben']);
  });

  it('exposes the table through the ref with the same row count', async () => {
    const ref = createRef<DataTableHandle<Person>>();
    await render(
      <div style={{ width: 900 }}>
        <DataTable<Person>
          ref={ref}
          columns={personColumns}
          data={people(100)}
          getRowId={(r) => r.id}
          initialGlobalFilter="Person 1"
          initialSorting={[{ id: 'age', desc: true }]}
        />
      </div>,
    );
    await settle();
    expect(ref.current!.table.getRowModel().rows.length).toBe(Number(grid().getAttribute('aria-rowcount')) - 1);
    expect(ref.current!.table.store.state.sorting).toEqual([{ id: 'age', desc: true }]);
  });
});
