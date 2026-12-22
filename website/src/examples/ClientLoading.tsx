import { useState } from 'react';
import { DataTable, createColumnHelper } from '@jxyeverfight/data-table';
import '@jxyeverfight/data-table/styles.css';
import { makeDelegates, type Delegate } from '../data/delegates';

const col = createColumnHelper<Delegate>();

const columns = [
  col.accessor('name', { header: 'Name', meta: { width: 190 } }),
  col.accessor('church', { header: 'Church', meta: { filter: 'checklist', width: 220 } }),
  col.accessor('age', { header: 'Age', meta: { width: 90 } }),
];

export default function ClientLoading() {
  const [delegates, setDelegates] = useState(() => makeDelegates(300));
  const [loading, setLoading] = useState(false);

  // Stands in for refetching every row from your database.
  const refresh = () => {
    setLoading(true);
    setTimeout(() => {
      setDelegates(makeDelegates(300));
      setLoading(false);
    }, 1200);
  };

  return (
    <DataTable
      aria-label="Delegates"
      columns={columns}
      data={delegates}
      getRowId={(row) => row.id}
      loading={loading}
      toolbarEnd={
        <button type="button" onClick={refresh} disabled={loading}>
          Refresh
        </button>
      }
      footer={(info) => `${info.matchingRows} delegate${info.matchingRows === 1 ? '' : 's'}`}
      height={360}
    />
  );
}
