import type { ColumnDef } from '@tanstack/react-table';
import { expectTypeOf, test } from 'vitest';
import { createColumnHelper, editable, type CsvResult, type DataTableFeatures, type DataTableFooterInfo, type DataTableHandle, type DataTableProps, type ExpandedState, type ExportCsvOptions, type FetchRows, type SelectAllMatching, type ServerView } from '../src';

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

test('editable() types validate and canEdit by row and value', () => {
  const col = createColumnHelper<Row>();
  col.accessor('age', {
    meta: {
      edit: editable<Row, number>({
        validate: (age, row) => {
          expectTypeOf(age).toEqualTypeOf<number>();
          expectTypeOf(row).toEqualTypeOf<Row>();
          return age < 0 ? 'No' : undefined;
        },
        canEdit: (row) => row.id !== 'x',
      }),
    },
  });
  const props: DataTableProps<Row> = {
    columns: [],
    data: [],
    editMode: 'save-button',
    onSaveEdits: (changes) => ({ failed: changes.map((c) => ({ rowId: c.rowId, columnId: c.columnId, error: 'x' })) }),
  };
  void props;
});

test('editMode rejects an unknown mode', () => {
  // @ts-expect-error 'autosave' is not an edit mode
  const props: DataTableProps<Row> = { columns: [], data: [], editMode: 'autosave' };
  void props;
});

test('CSV export options, meta and ref methods are typed', () => {
  const col = createColumnHelper<Row>();
  col.accessor('age', { meta: { exportable: false, exportValue: (row: Row) => row.age * 2 } });
  const props: DataTableProps<Row> = { columns: [], data: [], exportButton: true };
  void props;
  const options: ExportCsvOptions = { rows: 'selected', values: 'formatted', columns: ['age'], fileName: 'x.csv', columnGroups: true, protectFormulas: false };
  void options;
  // @ts-expect-error 'everything' is not a rows option
  const badRows: ExportCsvOptions = { rows: 'everything' };
  // @ts-expect-error 'raw' is not a values option
  const badValues: ExportCsvOptions = { values: 'raw' };
  void badRows;
  void badValues;
  expectTypeOf<DataTableHandle<Row>['getCsv']>().returns.toEqualTypeOf<Promise<CsvResult>>();
  expectTypeOf<DataTableHandle<Row>['exportCsv']>().parameter(0).toEqualTypeOf<ExportCsvOptions | undefined>();
});

test('row details props, open state and ref methods are typed', () => {
  const props: DataTableProps<Row> = {
    columns: [],
    data: [],
    renderDetail: (row) => {
      expectTypeOf(row).toEqualTypeOf<Row>();
      return null;
    },
    canExpandRow: (row) => row.age > 0,
    detailMaxHeight: 300,
    detailKeepAlive: 10,
    expanded: { a: true },
    onExpandedChange: (expanded) => expectTypeOf(expanded).toEqualTypeOf<ExpandedState>(),
    height: 'auto',
    maxHeight: 200,
  };
  void props;
  // @ts-expect-error open state holds only `true`
  const bad: ExpandedState = { a: false };
  void bad;
  expectTypeOf<DataTableHandle<Row>['expandAll']>().returns.toEqualTypeOf<number>();
  expectTypeOf<DataTableHandle<Row>['collapseAll']>().returns.toEqualTypeOf<void>();
});

test('server mode props', () => {
  const fetchRows: FetchRows<Row> = async (view, { signal }) => {
    expectTypeOf(view).toEqualTypeOf<ServerView>();
    expectTypeOf(signal).toEqualTypeOf<AbortSignal>();
    return { rows: [] as Row[], total: 0 };
  };
  const props: DataTableProps<Row> = {
    'aria-label': 'People',
    columns: [],
    fetchRows,
    searchDelay: 300,
    selectionMode: 'multiple',
    onSelectAllMatchingChange: (value) => expectTypeOf(value).toEqualTypeOf<SelectAllMatching | null>(),
    initialSelectAllMatching: { view: { columnFilters: [], globalFilter: '' }, excluded: ['a'] },
  };
  void props;
  const controlled: DataTableProps<Row> = { 'aria-label': 'People', columns: [], data: [], rowCount: 10, loading: true, loadError: null };
  void controlled;
  // @ts-expect-error a fetch must return the total as well as the rows
  const bad: FetchRows<Row> = async () => ({ rows: [] as Row[] });
  void bad;
  expectTypeOf<DataTableHandle<Row>['refresh']>().returns.toEqualTypeOf<void>();
});

test('motion props', () => {
  const props: DataTableProps<Row> = { 'aria-label': 'People', columns: [], data: [], motion: true, theme: { motionScale: 1.5 } };
  void props;
  // @ts-expect-error motion is on or off
  const badMotion: DataTableProps<Row> = { 'aria-label': 'People', columns: [], data: [], motion: 'fast' };
  void badMotion;
  // @ts-expect-error the speed is a number
  const badScale: DataTableProps<Row> = { 'aria-label': 'People', columns: [], data: [], theme: { motionScale: 'slow' } };
  void badScale;
});

test('footer and toolbar slots', () => {
  const props: DataTableProps<Row> = {
    columns: [],
    data: [],
    footer: (info) => {
      expectTypeOf(info).toEqualTypeOf<DataTableFooterInfo>();
      expectTypeOf(info.totalRows).toEqualTypeOf<number | undefined>();
      expectTypeOf(info.loading).toEqualTypeOf<boolean>();
      return `${info.matchingRows} rows`;
    },
    toolbarEnd: 'Refresh',
  };
  void props;
  const plain: DataTableProps<Row> = { columns: [], data: [], footer: null, toolbarEnd: (info) => info.selectedRows };
  void plain;
  // @ts-expect-error a footer function returns content
  const bad: DataTableProps<Row> = { columns: [], data: [], footer: (info: DataTableFooterInfo) => ({ info }) };
  void bad;
});

test('stripes and column borders', () => {
  const props: DataTableProps<Row> = { columns: [], data: [], striped: true, columnBorders: true, theme: { stripe: '#eef' } };
  void props;
  // @ts-expect-error striped is on or off
  const bad: DataTableProps<Row> = { columns: [], data: [], striped: 'even' };
  void bad;
});

test('columnMenu and meta.menu are booleans', () => {
  const col = createColumnHelper<Row>();
  const props: DataTableProps<Row> = { columns: [col.accessor('age', { meta: { menu: true } })], data: [], columnMenu: false };
  void props;
  // @ts-expect-error meta.menu is on or off
  col.accessor('age', { meta: { menu: 'yes' } });
  // @ts-expect-error columnMenu is on or off
  const bad: DataTableProps<Row> = { columns: [], data: [], columnMenu: 'none' };
  void bad;
});
