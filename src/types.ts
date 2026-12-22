import type { CellEditsState } from './editing/editState';
import type { CellChange, EditMode, SaveEditsResult } from './editing/types';
import type { CsvResult, ExportCsvOptions } from './export/types';
import type { ExpandedState } from './details/expanded';
import type { FetchRows, SelectAllMatching } from './server/types';
import type {
  ColumnDef,
  ColumnFiltersState,
  ColumnOrderState,
  ColumnPinningState,
  ColumnSizingState,
  PaginationState,
  RowData,
  RowSelectionState,
  SortingState,
  TableOptions,
  ColumnVisibilityState,
} from '@tanstack/react-table';
import type { CSSProperties, ReactNode } from 'react';
import type { DataTableFeatures } from './engine/features';
import type { ReactTable } from '@tanstack/react-table';

export type Density = 'compact' | 'normal' | 'comfortable';
export type Radius = 'none' | 'sm' | 'md' | 'lg' | 'full';
export type ColorScheme = 'light' | 'dark' | 'auto';
export type SelectionMode = 'single' | 'multiple';

/** What a `footer` or `toolbarEnd` function receives. */
export interface DataTableFooterInfo {
  /** Rows matching the current filters and search, across all pages. */
  matchingRows: number;
  /** All rows passed in. Unknown in server mode, where only the matching total is known. */
  totalRows: number | undefined;
  /** Rows selected (in server mode, including "all matching" minus any unticked). */
  selectedRows: number;
  /** Rows are loading. On a first load the counts are 0, so a summary can show a dash instead. */
  loading: boolean;
}

/** Content for the footer or toolbar slot: plain content, or built from the grid's counts. */
export type DataTableSlot = ReactNode | ((info: DataTableFooterInfo) => ReactNode);

/** Theme values the app can override. Each maps to a `--jdt-*` custom property. */
export interface DataTableTheme {
  background: string;
  foreground: string;
  muted: string;
  headerForeground: string;
  divider: string;
  border: string;
  hover: string;
  /** The background of every second row when `striped` is on. */
  stripe: string;
  accent: string;
  focus: string;
  surface: string;
  inputBackground: string;
  inputBorder: string;
  /** Marks unsaved edits. */
  warning: string;
  /** Marks failed saves and rejected values. */
  danger: string;
  /**
   * How long the grid's motion takes, as a multiple of its normal speed: 2 is
   * twice as slow, 0.5 twice as fast. Applies only with `motion` on.
   */
  motionScale: number;
}

/** The TanStack table the grid runs on. */
export type DataTableInstance<TData extends RowData> = ReactTable<DataTableFeatures, TData, any>;

/** What the grid's `ref` exposes. */
export interface DataTableHandle<TData extends RowData> {
  /** The underlying TanStack table, for anything the grid doesn't cover. */
  table: DataTableInstance<TData>;
  /** Save every held edit (Save-button mode), as the toolbar's Save does. */
  saveEdits: () => Promise<void>;
  /** Drop every held edit without asking, restoring the old values. */
  discardEdits: () => void;
  /** Download the grid's data as a CSV file. Resolves with what was written. */
  exportCsv: (options?: ExportCsvOptions) => Promise<CsvResult>;
  /** Build the CSV text without downloading it. */
  getCsv: (options?: ExportCsvOptions) => Promise<CsvResult>;
  /** Open every row that can open, up to 10,000 in data order. Returns how many it opened. */
  expandAll: () => number;
  /** Close every open row. */
  collapseAll: () => void;
  /** Server mode with `fetchRows`: fetch the current view again. Does nothing otherwise. */
  refresh: () => void;
}

/** Table options the grid owns. Apps set these through the grid's own props instead. */
type GridOwnedOption =
  | 'features'
  | 'columns'
  | 'data'
  | 'state'
  | 'initialState'
  | 'onSortingChange'
  | 'onColumnFiltersChange'
  | 'onGlobalFilterChange'
  | 'onColumnSizingChange'
  | 'onColumnOrderChange'
  | 'onColumnPinningChange'
  | 'onColumnVisibilityChange'
  | 'onRowSelectionChange'
  | 'onPaginationChange'
  | 'enableMultiRowSelection'
  | 'manualPagination'
  | 'autoResetPageIndex'
  | 'globalFilterFn'
  | 'getColumnCanGlobalFilter'
  | 'sortDescFirst'
  | 'getRowId';

/** Other TanStack options the app may pass through unchanged. */
export type DataTablePassThroughOptions<TData extends RowData> = Omit<
  Partial<TableOptions<DataTableFeatures, TData>>,
  GridOwnedOption
>;

export interface DataTableProps<TData extends RowData> {
  /** TanStack column definitions, typed for the grid (see `createColumnHelper`). */
  columns: ColumnDef<DataTableFeatures, TData, any>[];
  /**
   * The rows. Keep the array stable between renders; a new array rebuilds every
   * row. In server mode, the current page's rows (not needed with `fetchRows`).
   */
  data?: TData[];
  /**
   * A stable id for each row. Required whenever the data can be replaced or
   * reloaded, so keyboard focus stays on the same record.
   */
  getRowId?: (row: TData, index: number) => string;

  /**
   * Height of the scrolling area. Defaults to 480 pixels. `'auto'` makes the
   * grid as tall as its header and rows, up to `maxHeight`, scrolling inside
   * past that.
   */
  height?: number | string;
  /** With `height="auto"`, the most the grid grows to, in pixels. Defaults to 480. */
  maxHeight?: number;
  density?: Density;
  radius?: Radius;
  /** Give every second row on the page a background (`theme.stripe`). Off by default. */
  striped?: boolean;
  /** Draw a line between columns, in the header and the rows. Off by default. */
  columnBorders?: boolean;
  /**
   * Short motion for menus, row details and feedback on changes. Off by
   * default; when the OS asks for reduced motion it stays off.
   */
  motion?: boolean;
  colorScheme?: ColorScheme;
  /** Accent color for sort indicators, focus outlines and ticked checkboxes. */
  accentColor?: string;
  /** Override individual theme values. */
  theme?: Partial<DataTableTheme>;
  className?: string;
  style?: CSSProperties;
  /** Accessible name for the grid. */
  'aria-label'?: string;

  /**
   * Show the toolbar with the quick search and "Clear all". Defaults to true.
   * Set to false with `toolbarEnd` to show only your own controls.
   */
  toolbar?: boolean;
  /** Your own controls at the end of the toolbar, after the built-in buttons. */
  toolbarEnd?: DataTableSlot;
  /**
   * Content under the rows, inside the grid's border, such as a one-line
   * summary. Shares a bar with the pager when `paginated` is on.
   */
  footer?: DataTableSlot;
  searchPlaceholder?: string;
  /**
   * Milliseconds the quick search waits after typing stops before it applies.
   * Defaults to 150, or 300 in server mode, where each search is a request.
   */
  searchDelay?: number;
  /** Shown when `data` is empty. `null` hides it. */
  emptyState?: ReactNode;
  /** Shown when filters leave no rows. `null` hides it. */
  noMatchState?: ReactNode;

  sorting?: SortingState;
  onSortingChange?: (sorting: SortingState) => void;
  initialSorting?: SortingState;
  columnFilters?: ColumnFiltersState;
  onColumnFiltersChange?: (filters: ColumnFiltersState) => void;
  initialColumnFilters?: ColumnFiltersState;
  globalFilter?: string;
  onGlobalFilterChange?: (search: string) => void;
  initialGlobalFilter?: string;

  /** Let users resize columns by dragging a header's edge. Defaults to true; `meta.resizable: false` turns it off for one column. */
  enableColumnResizing?: boolean;
  /** Let users drag headers or use the column menu to reorder columns. Defaults to true; `meta.reorderable: false` turns it off for one column. */
  enableColumnReordering?: boolean;
  /** Show the ⋮ column menu in headers. Defaults to true; `meta.menu` overrides it for one column. Sorting, filters, dragging and the Columns button keep working without it. */
  columnMenu?: boolean;
  /** Column widths the user has set, in pixels by column id. Empty until the first resize. */
  columnSizing?: ColumnSizingState;
  onColumnSizingChange?: (sizing: ColumnSizingState) => void;
  initialColumnSizing?: ColumnSizingState;
  /** Column ids in display order. Empty means definition order. */
  columnOrder?: ColumnOrderState;
  onColumnOrderChange?: (order: ColumnOrderState) => void;
  initialColumnOrder?: ColumnOrderState;
  /** Columns pinned to the start (left) and end (right) edges. */
  columnPinning?: ColumnPinningState;
  onColumnPinningChange?: (pinning: ColumnPinningState) => void;
  initialColumnPinning?: ColumnPinningState;
  /** `false` for each hidden column id. */
  columnVisibility?: ColumnVisibilityState;
  onColumnVisibilityChange?: (visibility: ColumnVisibilityState) => void;
  initialColumnVisibility?: ColumnVisibilityState;

  /** Turn on row selection with checkboxes: one row at a time, or many. Off by default. */
  selectionMode?: SelectionMode;
  /** Selected row ids, as `{ [rowId]: true }`. Needs `getRowId`. */
  rowSelection?: RowSelectionState;
  onRowSelectionChange?: (selection: RowSelectionState) => void;
  initialRowSelection?: RowSelectionState;
  /**
   * Server mode: every row matching the view is selected, minus `excluded`.
   * Set when the user picks "Select all N matching rows"; null otherwise. A
   * sort change keeps it, a filter or search change clears it.
   */
  selectAllMatching?: SelectAllMatching | null;
  onSelectAllMatchingChange?: (value: SelectAllMatching | null) => void;
  initialSelectAllMatching?: SelectAllMatching | null;

  /** Split the rows into pages with a footer to move between them. Off by default; virtual scrolling still applies within a page. */
  paginated?: boolean;
  /** Page sizes offered in the footer. Defaults to 25, 50, 100 and 500. */
  pageSizeOptions?: number[];
  /** The current page (from 0) and page size. Defaults to the first page of 50 rows. */
  pagination?: PaginationState;
  onPaginationChange?: (pagination: PaginationState) => void;
  initialPagination?: PaginationState;

  /**
   * Turn on editing for columns with `meta.edit`: save each edit straight
   * away, or hold edits until Save. Off when unset. Needs `getRowId`.
   */
  editMode?: EditMode;
  /** Immediate mode: save one change. Reject (or throw) to mark the cell failed with the error's message. */
  onCellEdit?: (change: CellChange<TData>) => void | Promise<void>;
  /** Save-button mode: save every held change. Reject, or return the ones that failed. */
  onSaveEdits?: (changes: CellChange<TData>[]) => SaveEditsResult | Promise<SaveEditsResult>;
  /** Show Save and Discard in the toolbar in Save-button mode. Defaults to true; use the ref's `saveEdits()` and `discardEdits()` for your own buttons. */
  editToolbar?: boolean;
  /** Show an "Export CSV" button in the toolbar. Off by default; the ref's `exportCsv()` works either way. */
  exportButton?: boolean;
  /**
   * Server mode: the most rows an export fetches and writes. Defaults to
   * 100,000; past it the export says how many rows were left out.
   */
  exportLimit?: number;
  /** Unsaved and saving edits, by row id then column id. */
  cellEdits?: CellEditsState;
  onCellEditsChange?: (edits: CellEditsState) => void;
  initialCellEdits?: CellEditsState;

  /**
   * Turn on row details: a chevron column opens a panel under the row with
   * whatever this returns, such as a nested `DataTable`. Off when unset. Needs
   * `getRowId`.
   */
  renderDetail?: (row: TData) => ReactNode;
  /** Which rows can open. Defaults to every row. */
  canExpandRow?: (row: TData) => boolean;
  /** The tallest a panel grows, in pixels, before its content scrolls inside. Defaults to 400. */
  detailMaxHeight?: number;
  /** How many panels that scrolled out of view stay mounted, keeping their state. Defaults to 20. */
  detailKeepAlive?: number;
  /** Open row ids, as `{ [rowId]: true }`. */
  expanded?: ExpandedState;
  onExpandedChange?: (expanded: ExpandedState) => void;
  initialExpanded?: ExpandedState;

  /**
   * Server mode: the grid shows one page at a time and calls this for the rows
   * and total of each page, sort, filter and search the user picks. Handles
   * loading, errors and out-of-date replies. Pages are always on.
   */
  fetchRows?: FetchRows<TData>;
  /**
   * Server mode with your own fetching: the total rows matching the view. Pass
   * the page's rows as `data`, and listen to the sort, filter, search and
   * pagination change callbacks to know what to fetch.
   */
  rowCount?: number;
  /**
   * Rows are loading. Rows on screen stay, dimmed and not clickable, under a
   * progress bar; with no rows yet the grid shows placeholder rows. Works with
   * rows passed as `data` (a refresh) and in server mode with your own fetching.
   */
  loading?: boolean;
  /** Server mode with your own fetching: the last fetch failed, with this message. */
  loadError?: string | null;

  /** Other TanStack table options, passed through. */
  tableOptions?: DataTablePassThroughOptions<TData>;
}
