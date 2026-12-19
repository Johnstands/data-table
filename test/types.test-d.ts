import type { ColumnDef } from '@tanstack/react-table';
import { expectTypeOf, test } from 'vitest';
import { createColumnHelper, type DataTableFeatures, type DataTableProps } from '../src';

interface Row {
  id: string;
  age: number;
}

test('columns from the exported helper are accepted', () => {
  const col = createColumnHelper<Row>();
  const columns = [col.accessor('age', { header: 'Age', meta: { type: 'number', filter: 'number' } })];
  expectTypeOf(columns[0]).toExtend<ColumnDef<DataTableFeatures, Row, any>>();
  const props: DataTableProps<Row> = { columns, data: [] };
  expectTypeOf(props).toExtend<DataTableProps<Row>>();
});

test('grid-owned options cannot be passed through tableOptions', () => {
  const props: DataTableProps<Row> = {
    columns: [],
    data: [],
    // @ts-expect-error features belong to the grid
    tableOptions: { features: {} },
  };
  void props;
});

test('column meta rejects an unknown filter type', () => {
  const col = createColumnHelper<Row>();
  // @ts-expect-error 'range' is not a filter type
  col.accessor('age', { meta: { filter: 'range' } });
});
