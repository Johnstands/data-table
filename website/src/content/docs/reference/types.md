---
title: Types
description: Every exported type, the theme colors and the pass-through options.
---

| Type | Definition |
|---|---|
| `DataTableProps<TData>` | The props above. |
| `DataTableHandle<TData>` | `{ table, saveEdits, discardEdits, exportCsv, getCsv }`; see [the ref](../datatable/#ref-datatablehandle). |
| `DataTableInstance<TData>` | TanStack's `ReactTable` for `DataTableFeatures`. |
| `DataTableFeatures` | `typeof dataTableFeatures` |
| `DataTableColumnMeta` | The [column `meta`](../column-meta/) options. |
| `ColumnType` | `'text' \| 'number' \| 'date' \| 'boolean'` |
| `FilterType` | `'text' \| 'number' \| 'date' \| 'checklist'` |
| `Density` | `'compact' \| 'normal' \| 'comfortable'` |
| `Radius` | `'none' \| 'sm' \| 'md' \| 'lg' \| 'full'` |
| `ColorScheme` | `'light' \| 'dark' \| 'auto'` |
| `SelectionMode` | `'single' \| 'multiple'` |
| `EditMode` | `'immediate' \| 'save-button'` |
| `CellChange`, `CellEditsState`, `CellEditorProps`, `ColumnEditConfig` | See [Cell editing](#cell-editing) below. |
| `ExportCsvOptions`, `CsvResult`, `ExportRows` | See [CSV export](#csv-export) below. |
| `DataTableTheme` | See below. |
| `DataTableSlot`, `DataTableFooterInfo` | See [Slots](#slots). |
| `DataTablePassThroughOptions<TData>` | See below. |
| `DataTableFilterValue` | `ConditionsFilterValue \| SetFilterValue` |
| `ConditionsFilterValue`, `FilterCondition`, `SetFilterValue` | See [Filter state](../filter-state/). |
| `TextOperator` | `'contains' \| 'notContains' \| 'equals' \| 'notEqual' \| 'startsWith' \| 'endsWith' \| 'blank' \| 'notBlank'` |
| `NumberOperator` | `'equals' \| 'notEqual' \| 'lessThan' \| 'atMost' \| 'greaterThan' \| 'atLeast' \| 'between' \| 'blank' \| 'notBlank'` |
| `DateOperator` | `'equals' \| 'before' \| 'after' \| 'between' \| 'blank' \| 'notBlank'` |
| `ConditionOperator` | `TextOperator \| NumberOperator \| DateOperator` |

## `DataTableTheme`

All values except `motionScale` are CSS colors. Each sets one [custom property](../css-variables/).

| Key | Custom property | Light | Dark | Used for |
|---|---|---|---|---|
| `background` | `--jdt-bg` | `#ffffff` | `#16181d` | grid and header background |
| `foreground` | `--jdt-fg` | `#1f2328` | `#e6e8eb` | cell text |
| `muted` | `--jdt-muted` | `#6b7280` | `#9aa1ab` | placeholders, counts, empty messages |
| `headerForeground` | `--jdt-header-fg` | `#6b7280` | `#8b929c` | header labels |
| `divider` | `--jdt-divider` | `#eef0f3` | `#23262d` | lines between rows, and `columnBorders` |
| `stripe` | `--jdt-stripe` | `#fafbfc` | `#1a1c21` | every second row with `striped` |
| `border` | `--jdt-border` | `#e3e6ea` | `#2c3038` | outer border, under the header, menus |
| `hover` | `--jdt-hover` | `#f6f7f9` | `#1d2026` | hovered row and buttons |
| `accent` | `--jdt-accent` | `#4f6bed` | `#7c93ff` | sort arrows, ticks, filter dots |
| `focus` | `--jdt-focus` | = `accent` | = `accent` | focus outline |
| `surface` | `--jdt-surface` | `#ffffff` | `#1c1f25` | menus, tooltip, buttons |
| `inputBackground` | `--jdt-input-bg` | `#ffffff` | `#121418` | search box and menu fields |
| `inputBorder` | `--jdt-input-border` | `#d5d9df` | `#343944` | search box and menu fields |
| `warning` | `--jdt-warning` | `#c77418` | `#f0a04b` | unsaved edits |
| `danger` | `--jdt-danger` | `#cf3f3f` | `#f07272` | failed saves and rejected values |
| `motionScale` | `--jdt-motion-scale` | `1` | `1` | a number multiplying every [motion](../../guides/motion/) duration |

## Slots

`toolbarEnd` and `footer` take a `DataTableSlot`: content, or a function that returns it from the grid's counts.

```ts
type DataTableSlot = ReactNode | ((info: DataTableFooterInfo) => ReactNode);

interface DataTableFooterInfo {
  matchingRows: number;          // rows passing the filters and search, on every page
  totalRows: number | undefined; // every row passed in; undefined in server mode
  selectedRows: number;          // selected rows, on every page
  loading: boolean;              // rows are loading
}
```

## Typing `meta`

`table.options.meta` is typed by TanStack Table's `TableMeta` interface. Declare your fields on it once, and every cell's `table.options.meta` is typed with no cast. The declaration covers every table in the app, so make each table's fields optional:

```ts
import type { RowData, TableFeatures } from '@tanstack/react-table';

declare module '@tanstack/react-table' {
  interface TableMeta<TFeatures extends TableFeatures, TData extends RowData> {
    sendingId?: string | null;
    onResend?: (id: string) => void;
  }
}
```

## Cell editing

```ts
type EditMode = 'immediate' | 'save-button';
type BuiltInEditor = 'text' | 'number' | 'date' | 'select';
type EditOption = string | number | boolean | { value: unknown; label: string };

interface ColumnEditConfig<TData, TValue> {
  editor?: BuiltInEditor | ((props: CellEditorProps<TData, TValue>) => ReactNode);
  options?: readonly EditOption[] | ((row: TData) => readonly EditOption[]);
  validate?: (value: TValue, row: TData) => string | null | undefined | void;
  canEdit?: (row: TData) => boolean;
}

interface CellEditorProps<TData, TValue> {
  value: TValue;                       // the value being edited
  row: TData;
  columnId: string;
  onChange: (value: TValue) => void;   // update without saving
  commit: (value?: TValue) => void;    // save and close
  cancel: () => void;                  // close without saving
  error?: string;                      // the validation message, if rejected
  options: { value: unknown; label: string }[];
}

interface CellChange<TData> {
  rowId: string;
  columnId: string;
  row: TData;              // the record before the change
  value: unknown;
  previousValue: unknown;  // the value in your data before the change
}

type SaveEditsResult = void | { failed?: { rowId: string; columnId: string; error: string }[] };

// Unsaved, saving and failed edits, by row id then column id. Plain JSON.
type CellEditsState = Record<string, Record<string, CellEdit>>;
interface CellEdit {
  value: unknown;
  status: 'held' | 'saving' | 'failed' | 'saved';  // held = waiting for Save
  error?: string;
}
```

## CSV export

```ts
type ExportRows = 'view' | 'selected' | 'page' | 'all';

interface ExportCsvOptions {
  rows?: ExportRows;               // default 'view': filtered and sorted, every page
  columns?: string[];              // column ids in order; default the visible columns as on screen
  values?: 'data' | 'formatted';   // default 'data'; 'formatted' writes the shown text
  fileName?: string;               // default '<aria-label or "export">-YYYY-MM-DD.csv'
  columnGroups?: boolean;          // default false; adds a row of column-group names
  protectFormulas?: boolean;       // default true; prefixes text starting with = + - @ with '
}

interface CsvResult {
  csv: string;           // the CSV text, without the byte-order mark the download adds
  rowCount: number;      // data rows written, not counting header rows
  unsavedEdits: number;  // unsaved, saving or failed edits whose values went into the file
  rowsLeftOut: number;   // server mode: rows past exportLimit, not written; 0 otherwise
}
```

See [CSV export](../../guides/export/) for what each option does.

## Server mode

```ts
interface ServerView {
  pageIndex: number;                  // counted from 0
  pageSize: number;
  sorting: SortingState;              // first key first
  columnFilters: ColumnFiltersState;  // values in the filter format, each with the column's `type`
  globalFilter: string;               // the quick search text
}

interface ServerPage<TData> {
  rows: TData[];   // the requested page
  total: number;   // every row matching the view
}

type FetchRows<TData> = (view: ServerView, context: { signal: AbortSignal }) => Promise<ServerPage<TData>>;

interface SelectAllMatching {
  view: { columnFilters: ColumnFiltersState; globalFilter: string };  // what the selection matched
  excluded: string[];                                                  // ids unticked since
}

// ChecklistValue is string | number | boolean | null; null stands for blanks.
type FilterValueOption = ChecklistValue | { value: ChecklistValue; count?: number };
type FilterValuesSource = readonly FilterValueOption[] | (() => Promise<readonly FilterValueOption[]>);
```

See [Server mode](../../guides/server-mode/).

## Row details

```ts
type ExpandedState = Record<string, true>;  // open rows by row id: { c1: true, c4: true }
```

See [Row details](../../guides/row-details/).

## `DataTablePassThroughOptions`

TanStack's `TableOptions` for `DataTableFeatures`, all optional, minus the options the grid owns. Passing an owned option is a type error:

`features`, `columns`, `data`, `state`, `initialState`, `onSortingChange`, `onColumnFiltersChange`, `onGlobalFilterChange`, `onColumnSizingChange`, `onColumnOrderChange`, `onColumnPinningChange`, `onColumnVisibilityChange`, `onRowSelectionChange`, `onPaginationChange`, `enableMultiRowSelection`, `manualPagination`, `autoResetPageIndex`, `globalFilterFn`, `getColumnCanGlobalFilter`, `sortDescFirst`, `getRowId`

Use the matching `<DataTable>` props for the ones that have one: `selectionMode` instead of `enableMultiRowSelection`, `paginated` instead of `manualPagination`.
