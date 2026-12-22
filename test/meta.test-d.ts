import type { RowData, TableFeatures } from '@tanstack/react-table';
import { expectTypeOf, test } from 'vitest';
import { createColumnHelper, type DataTableProps } from '../src';

// What an app writes once to type `meta` in every cell, with no cast.
declare module '@tanstack/react-table' {
  interface TableMeta<TFeatures extends TableFeatures, TData extends RowData> {
    resendingId?: string | null;
    onResend?: (id: string) => void;
  }
}

interface Row {
  id: string;
  name: string;
}

test('a TableMeta declaration types meta in cells and in tableOptions', () => {
  const col = createColumnHelper<Row>();
  col.display({
    id: 'resend',
    cell: ({ table, row }) => {
      expectTypeOf(table.options.meta?.resendingId).toEqualTypeOf<string | null | undefined>();
      table.options.meta?.onResend?.(row.id);
      // @ts-expect-error not declared in TableMeta
      void table.options.meta?.sending;
      return null;
    },
  });
  const props: DataTableProps<Row> = { columns: [], data: [], tableOptions: { meta: { resendingId: 'r1' } } };
  void props;
  // @ts-expect-error resendingId is a string or null
  const bad: DataTableProps<Row> = { columns: [], data: [], tableOptions: { meta: { resendingId: 3 } } };
  void bad;
});
