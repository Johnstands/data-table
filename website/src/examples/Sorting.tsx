import { DataTable, createColumnHelper } from '@jxyeverfight/data-table';
import '@jxyeverfight/data-table/styles.css';
import { makeDelegates, type Delegate } from '../data/delegates';

const delegates = makeDelegates(1_000);
const col = createColumnHelper<Delegate>();

const columns = [
  col.accessor('name', { header: 'Name', meta: { width: 170 } }),
  col.accessor('church', { header: 'Church', meta: { width: 200 } }),
  col.accessor('age', { header: 'Age', meta: { width: 100 } }),
  // Newest first on the first click
  col.accessor('registeredAt', {
    header: 'Registered',
    sortDescFirst: true,
    meta: { type: 'date', width: 130, format: (value) => new Date(String(value)).toLocaleDateString() },
  }),
  // Not sortable
  col.accessor('email', { header: 'Email', enableSorting: false, meta: { width: 220 } }),
];

export default function Sorting() {
  return (
    <DataTable
      aria-label="Delegates sorted by church, then age"
      columns={columns}
      data={delegates}
      getRowId={(row) => row.id}
      // Start sorted by church, then oldest first within each church
      initialSorting={[
        { id: 'church', desc: false },
        { id: 'age', desc: true },
      ]}
      height={420}
    />
  );
}
