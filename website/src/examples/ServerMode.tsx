import { useMemo } from 'react';
import {
  DataTable,
  createColumnHelper,
  type DataTableFilterValue,
  type FetchRows,
  type ServerView,
} from '@jxyeverfight/data-table';
import '@jxyeverfight/data-table/styles.css';
import { CHURCHES, makeDelegates, type Delegate } from '../data/delegates';

// A pretend database of 50,000 delegates. A real app queries Supabase or its
// own API here; this one sorts, filters and pages in memory after a short wait.
const table = makeDelegates(50_000);

function matches(row: Delegate, id: string, value: DataTableFilterValue): boolean {
  const cell = (row as unknown as Record<string, unknown>)[id];
  if (value.kind === 'set') return value.values.includes(cell as never) === (value.mode === 'include');
  const c = value.conditions[0];
  if (!c) return true;
  if (c.op === 'contains') return String(cell ?? '').toLowerCase().includes(String(c.value).toLowerCase());
  if (c.op === 'atLeast') return Number(cell) >= Number(c.value);
  if (c.op === 'atMost') return Number(cell) <= Number(c.value);
  return true;
}

const fetchRows: FetchRows<Delegate> = async (view: ServerView, { signal }) => {
  await new Promise((resolve) => setTimeout(resolve, 250));
  signal.throwIfAborted();
  let rows = table;
  const q = view.globalFilter.trim().toLowerCase();
  if (q) rows = rows.filter((r) => r.name.toLowerCase().includes(q) || r.email.includes(q));
  for (const f of view.columnFilters) rows = rows.filter((r) => matches(r, f.id, f.value as DataTableFilterValue));
  const sorted = [...rows];
  for (const s of [...view.sorting].reverse()) {
    sorted.sort((a, b) => {
      const x = (a as any)[s.id];
      const y = (b as any)[s.id];
      const order = x === y ? 0 : x == null ? 1 : y == null ? -1 : x < y ? -1 : 1;
      return s.desc ? -order : order;
    });
  }
  const start = view.pageIndex * view.pageSize;
  return { rows: sorted.slice(start, start + view.pageSize), total: sorted.length };
};

const col = createColumnHelper<Delegate>();

export default function ServerMode() {
  const columns = useMemo(
    () => [
      col.accessor('name', { header: 'Name', meta: { width: 170 } }),
      // The grid holds one page, so the checklist's values come from the app.
      col.accessor('church', { header: 'Church', meta: { filter: 'checklist', filterValues: CHURCHES, width: 210 } }),
      col.accessor('age', { header: 'Age', meta: { type: 'number', width: 80 } }),
      col.accessor('email', { header: 'Email', meta: { width: 240 } }),
    ],
    [],
  );
  return (
    <DataTable
      aria-label="Delegates"
      columns={columns}
      fetchRows={fetchRows}
      getRowId={(row) => row.id}
      selectionMode="multiple"
      exportButton
      height={380}
    />
  );
}
