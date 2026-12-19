import { useState } from 'react';
import { DataTable, createColumnHelper } from '@jxyeverfight/data-table';
import '@jxyeverfight/data-table/styles.css';
import { makeDelegates, type Delegate } from '../data/delegates';

const col = createColumnHelper<Delegate>();

const badge = (paid: boolean) => ({
  padding: '2px 8px',
  borderRadius: 999,
  fontSize: 12,
  fontWeight: 600,
  background: paid ? '#dcfce7' : '#fee2e2',
  color: paid ? '#166534' : '#991b1b',
});

const columns = [
  col.accessor('name', { header: 'Name', meta: { width: 190 } }),
  // A badge, with the raw boolean still used for sorting and filtering
  col.accessor('paid', {
    header: 'Payment',
    meta: { width: 120, format: (value) => (value ? 'Paid' : 'Unpaid') },
    cell: (info) => <span style={badge(info.getValue())}>{info.getValue() ? 'Paid' : 'Unpaid'}</span>,
  }),
  // A link
  col.accessor('email', {
    header: 'Email',
    meta: { width: 280 },
    cell: (info) => <a href={`mailto:${info.getValue()}`}>{info.getValue()}</a>,
  }),
  // A button that calls back into the component through tableOptions.meta
  col.display({
    id: 'actions',
    header: '',
    meta: { width: 120 },
    cell: ({ row, table }) => {
      const { onRemove } = table.options.meta as { onRemove: (id: string) => void };
      return <button onClick={() => onRemove(row.id)}>Remove</button>;
    },
  }),
];

export default function CustomCells() {
  const [delegates, setDelegates] = useState(() => makeDelegates(200));
  return (
    <DataTable
      aria-label="Delegates with actions"
      columns={columns}
      data={delegates}
      getRowId={(row) => row.id}
      tableOptions={{
        meta: { onRemove: (id: string) => setDelegates((rows) => rows.filter((row) => row.id !== id)) },
      }}
      height={420}
    />
  );
}
