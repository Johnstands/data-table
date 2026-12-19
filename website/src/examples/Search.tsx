import { DataTable, createColumnHelper } from '@jxyeverfight/data-table';
import '@jxyeverfight/data-table/styles.css';
import { makeDelegates, type Delegate } from '../data/delegates';

const delegates = makeDelegates(1_000);
const col = createColumnHelper<Delegate>();
const pesos = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' });

const columns = [
  col.accessor('name', { header: 'Name', meta: { width: 190 } }),
  col.accessor('church', { header: 'Church', meta: { width: 220 } }),
  // Search matches the formatted text, so "₱1,200" finds these rows
  col.accessor('amount', {
    header: 'Fee',
    meta: { type: 'number', width: 120, format: (value) => pesos.format(Number(value)) },
  }),
  // Left out of the quick search
  col.accessor('email', { header: 'Email', meta: { searchable: false, width: 280 } }),
];

export default function Search() {
  return (
    <DataTable
      aria-label="Delegates"
      columns={columns}
      data={delegates}
      getRowId={(row) => row.id}
      searchPlaceholder="Search names, churches and fees…"
      initialGlobalFilter="hope"
      height={420}
    />
  );
}
