import { DataTable, createColumnHelper } from '@jxyeverfight/data-table';
import '@jxyeverfight/data-table/styles.css';
import { makeDelegates, type Delegate } from '../data/delegates';

const delegates = makeDelegates(1_000);

const col = createColumnHelper<Delegate>();

const columns = [
  col.accessor('name', { header: 'Name', meta: { width: 200 } }),
  col.accessor('church', { header: 'Church', meta: { filter: 'checklist', width: 220 } }),
  col.accessor('age', { header: 'Age', meta: { width: 100 } }),
  col.accessor('registeredAt', {
    header: 'Registered',
    meta: { type: 'date', width: 140, format: (value) => new Date(String(value)).toLocaleDateString() },
  }),
  col.display({
    id: 'actions',
    header: '',
    meta: { width: 90 },
    cell: ({ row }) => <button onClick={() => alert(`Open ${row.original.name}`)}>Open</button>,
  }),
];

export default function QuickStart() {
  return (
    <DataTable
      aria-label="Delegates"
      columns={columns}
      data={delegates}
      getRowId={(row) => row.id}
      height={420}
    />
  );
}
