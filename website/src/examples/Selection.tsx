import { useState } from 'react';
import type { RowSelectionState } from '@tanstack/react-table';
import { DataTable, createColumnHelper } from '@jxyeverfight/data-table';
import '@jxyeverfight/data-table/styles.css';
import { makeDelegates, type Delegate } from '../data/delegates';

const delegates = makeDelegates(1_000);
const byId = new Map(delegates.map((d) => [d.id, d]));
const col = createColumnHelper<Delegate>();

const columns = [
  col.accessor('name', { header: 'Name', meta: { width: 170 } }),
  col.accessor('church', { header: 'Church', meta: { filter: 'checklist', width: 200 } }),
  col.accessor('amount', { header: 'Fee', meta: { type: 'number', width: 100 } }),
  col.accessor('paid', {
    header: 'Paid',
    meta: { width: 90 },
    cell: (info) => (info.getValue() ? 'Yes' : 'No'),
  }),
];

export default function Selection() {
  const [selected, setSelected] = useState<RowSelectionState>({});
  const ids = Object.keys(selected);
  const total = ids.reduce((sum, id) => sum + (byId.get(id)?.amount ?? 0), 0);
  return (
    <>
      <DataTable
        aria-label="Delegates you can select"
        columns={columns}
        data={delegates}
        getRowId={(row) => row.id}
        selectionMode="multiple"
        rowSelection={selected}
        onRowSelectionChange={setSelected}
        height={380}
      />
      <p style={{ margin: '12px 0 0' }}>
        {ids.length
          ? `${ids.length} delegates selected, ₱${total.toLocaleString()} in fees.`
          : 'Nothing selected yet.'}
      </p>
    </>
  );
}
