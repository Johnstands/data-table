import { useMemo, useState } from 'react';
import type { RowData, TableFeatures } from '@tanstack/react-table';
import { DataTable, createColumnHelper } from '@jxyeverfight/data-table';
import '@jxyeverfight/data-table/styles.css';
import { makeDelegates, type Delegate } from '../data/delegates';

// Declared once in your app, this types `table.options.meta` in every cell, with no cast.
// It covers every table in the app, so list each table's fields, optional.
// (On this site it also types the Remove button in the custom cells demo.)
declare module '@tanstack/react-table' {
  interface TableMeta<TFeatures extends TableFeatures, TData extends RowData> {
    sendingId?: string | null;
    onResend?: (id: string) => void;
    onRemove?: (id: string) => void;
  }
}

const delegates = makeDelegates(100);
const col = createColumnHelper<Delegate>();

const columns = [
  col.accessor('name', { header: 'Name', meta: { width: 200 } }),
  col.accessor('email', { header: 'Email', meta: { width: 260 } }),
  col.display({
    id: 'resend',
    header: '',
    meta: { width: 150 },
    // Redraws when meta changes, so the button shows "Sending…" on the row being sent.
    cell: ({ row, table }) => {
      const meta = table.options.meta;
      const sending = meta?.sendingId === row.id;
      return (
        <button type="button" disabled={sending} onClick={() => meta?.onResend?.(row.id)}>
          {sending ? 'Sending…' : 'Resend email'}
        </button>
      );
    },
  }),
];

export default function LiveMeta() {
  const [sendingId, setSendingId] = useState<string | null>(null);
  // useMemo keeps meta the same object between renders, so cells redraw only when it changes.
  const meta = useMemo(
    () => ({
      sendingId,
      onResend: (id: string) => {
        setSendingId(id);
        setTimeout(() => setSendingId(null), 1500);
      },
    }),
    [sendingId],
  );
  return (
    <DataTable
      aria-label="Delegates to email"
      columns={columns}
      data={delegates}
      getRowId={(row) => row.id}
      tableOptions={{ meta }}
      height={360}
    />
  );
}
