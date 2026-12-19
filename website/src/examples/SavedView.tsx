import { useState } from 'react';
import type { ColumnFiltersState, SortingState } from '@tanstack/react-table';
import { DataTable, createColumnHelper, isDataTableFilterValue } from '@jxyeverfight/data-table';
import '@jxyeverfight/data-table/styles.css';
import { makeDelegates, type Delegate } from '../data/delegates';

const delegates = makeDelegates(1_000);
const col = createColumnHelper<Delegate>();

const columns = [
  col.accessor('name', { header: 'Name', meta: { width: 200 } }),
  col.accessor('church', { header: 'Church', meta: { filter: 'checklist', width: 230 } }),
  col.accessor('age', { header: 'Age', meta: { width: 100 } }),
  col.accessor('paid', { header: 'Paid', meta: { width: 100, format: (value) => (value ? 'Yes' : 'No') } }),
];

const KEY = 'data-table-docs:saved-view';

interface View {
  sorting: SortingState;
  filters: ColumnFiltersState;
  search: string;
}

function load(): View {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as View | null;
    if (saved) {
      // Drop any filter whose shape this version of the grid doesn't understand
      return { ...saved, filters: saved.filters.filter((f) => isDataTableFilterValue(f.value)) };
    }
  } catch {
    // ignore unreadable storage
  }
  return { sorting: [], filters: [], search: '' };
}

export default function SavedView() {
  const [view, setView] = useState(load);
  const update = (next: Partial<View>) =>
    setView((current) => {
      const merged = { ...current, ...next };
      localStorage.setItem(KEY, JSON.stringify(merged));
      return merged;
    });

  return (
    <div>
      <DataTable
        aria-label="Delegates with a saved view"
        columns={columns}
        data={delegates}
        getRowId={(row) => row.id}
        sorting={view.sorting}
        onSortingChange={(sorting) => update({ sorting })}
        columnFilters={view.filters}
        onColumnFiltersChange={(filters) => update({ filters })}
        globalFilter={view.search}
        onGlobalFilterChange={(search) => update({ search })}
        height={360}
      />
      <p style={{ margin: '12px 0 4px' }}>
        Saved in <code>localStorage</code>, and restored when you reload this page:{' '}
        <button onClick={() => update({ sorting: [], filters: [], search: '' })}>Reset view</button>
      </p>
      <pre style={{ fontSize: 12, maxHeight: 180, overflow: 'auto' }}>{JSON.stringify(view, null, 2)}</pre>
    </div>
  );
}
