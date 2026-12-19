import { DataTable, createColumnHelper } from '@jxyeverfight/data-table';
import '@jxyeverfight/data-table/styles.css';
import { makeDelegates, type Delegate } from '../data/delegates';

const delegates = makeDelegates(1_000);
const col = createColumnHelper<Delegate>();

const columns = [
  // Text values get the text filter
  col.accessor('name', { header: 'Name', meta: { width: 160 } }),
  // A checklist of the column's values
  col.accessor('church', { header: 'Church', meta: { filter: 'checklist', width: 190 } }),
  // Numbers get the number filter
  col.accessor('age', { header: 'Age', meta: { width: 100 } }),
  // Date strings need `type: 'date'` to get the date filter
  col.accessor('registeredAt', {
    header: 'Registered',
    meta: { type: 'date', width: 130, format: (value) => new Date(String(value)).toLocaleDateString() },
  }),
  // Booleans get a checklist
  col.accessor('paid', {
    header: 'Paid',
    meta: { width: 90, format: (value) => (value ? 'Yes' : 'No') },
  }),
  // No filter at all
  col.accessor('email', { header: 'Email', meta: { filter: false, width: 150 } }),
];

export default function Filters() {
  return (
    <DataTable
      aria-label="Delegates aged 18 and over"
      columns={columns}
      data={delegates}
      getRowId={(row) => row.id}
      // Start with one filter on: age at least 18
      initialColumnFilters={[
        {
          id: 'age',
          value: { v: 1, kind: 'conditions', join: 'and', conditions: [{ op: 'atLeast', value: 18 }] },
        },
      ]}
      height={420}
    />
  );
}
