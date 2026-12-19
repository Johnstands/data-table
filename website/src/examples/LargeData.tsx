import { useMemo } from 'react';
import { DataTable, createColumnHelper } from '@jxyeverfight/data-table';
import '@jxyeverfight/data-table/styles.css';
import { makeDelegates, type Delegate } from '../data/delegates';

const col = createColumnHelper<Delegate>();

const columns = [
  col.accessor('name', { header: 'Name', meta: { width: 170 } }),
  col.accessor('church', { header: 'Church', meta: { filter: 'checklist', width: 200 } }),
  col.accessor('age', { header: 'Age', meta: { width: 100 } }),
  col.accessor('registeredAt', {
    header: 'Registered',
    meta: { type: 'date', width: 130, format: (value) => new Date(String(value)).toLocaleDateString() },
  }),
  col.accessor('email', { header: 'Email', meta: { width: 220 } }),
];

export default function LargeData() {
  // Build the rows once. A new array on every render would rebuild every row.
  const delegates = useMemo(() => makeDelegates(100_000), []);
  return (
    <DataTable
      aria-label="100,000 delegates"
      columns={columns}
      data={delegates}
      getRowId={(row) => row.id}
      height={480}
    />
  );
}
