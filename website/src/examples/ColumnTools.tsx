import { DataTable, createColumnHelper } from '@jxyeverfight/data-table';
import '@jxyeverfight/data-table/styles.css';
import { makeDelegates, type Delegate } from '../data/delegates';

const delegates = makeDelegates(1_000);
const col = createColumnHelper<Delegate>();

const columns = [
  col.accessor('name', { header: 'Name', meta: { width: 170 } }),
  // A column group: one header above several columns
  col.group({
    id: 'registration',
    header: 'Registration',
    columns: [
      col.accessor('church', { header: 'Church', meta: { filter: 'checklist', width: 200 } }),
      col.accessor('registeredAt', { header: 'Registered', meta: { type: 'date', width: 130 } }),
      col.accessor('amount', { header: 'Fee', meta: { type: 'number', width: 100 } }),
    ] as any,
  }),
  col.accessor('age', { header: 'Age', meta: { width: 90, maxWidth: 160 } }),
  col.accessor('email', { header: 'Email', meta: { width: 230 } }),
  // Fixed width, always last
  col.accessor('paid', {
    header: 'Paid',
    meta: { width: 90, resizable: false, reorderable: false },
    cell: (info) => (info.getValue() ? 'Yes' : 'No'),
  }),
];

export default function ColumnTools() {
  return (
    <DataTable
      aria-label="Delegates with column tools"
      columns={columns}
      data={delegates}
      getRowId={(row) => row.id}
      // Name stays put while the rest scrolls sideways
      initialColumnPinning={{ start: ['name'], end: [] }}
      // Email starts hidden; bring it back from the Columns list
      initialColumnVisibility={{ email: false }}
      height={420}
    />
  );
}
