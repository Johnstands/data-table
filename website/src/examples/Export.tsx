import { useRef } from 'react';
import { DataTable, createColumnHelper, type DataTableHandle } from '@jxyeverfight/data-table';
import '@jxyeverfight/data-table/styles.css';
import { makeDelegates, type Delegate } from '../data/delegates';

const delegates = makeDelegates(1_000);
const col = createColumnHelper<Delegate>();

const columns = [
  col.accessor('name', { header: 'Name', meta: { width: 170 } }),
  col.accessor('church', { header: 'Church', meta: { filter: 'checklist', width: 200 } }),
  col.accessor('registeredAt', { header: 'Registered', meta: { type: 'date', width: 120 } }),
  col.accessor('amount', {
    header: 'Fee',
    meta: { type: 'number', width: 100, format: (v) => `₱${Number(v).toLocaleString()}` },
  }),
  col.accessor('paid', {
    header: 'Paid',
    // The cell shows Yes or No, and the file says the same.
    meta: { width: 90, exportValue: (row: Delegate) => (row.paid ? 'Yes' : 'No') },
    cell: (info) => (info.getValue() ? 'Yes' : 'No'),
  }),
  // Not exported: it holds no data.
  col.display({ id: 'actions', header: '', cell: () => 'View', meta: { width: 80 } }),
];

export default function Export() {
  const ref = useRef<DataTableHandle<Delegate>>(null);
  return (
    <>
      <div style={{ margin: '0 0 12px' }}>
        <button type="button" onClick={() => void ref.current?.exportCsv({ values: 'formatted' })}>
          Download formatted
        </button>
      </div>
      <DataTable
        ref={ref}
        aria-label="Delegates"
        columns={columns}
        data={delegates}
        getRowId={(row) => row.id}
        selectionMode="multiple"
        exportButton
        height={380}
      />
    </>
  );
}
