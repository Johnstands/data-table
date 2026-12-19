import type {
  ColumnDef,
  ColumnFiltersState,
  RowData,
  SortingState,
  TableOptions,
} from '@tanstack/react-table';
import type { CSSProperties, ReactNode } from 'react';
import type { DataTableFeatures } from './engine/features';
import type { ReactTable } from '@tanstack/react-table';

export type Density = 'compact' | 'normal' | 'comfortable';
export type Radius = 'none' | 'sm' | 'md' | 'lg' | 'full';
export type ColorScheme = 'light' | 'dark' | 'auto';

/** Theme values the app can override. Each maps to a `--jdt-*` custom property. */
export interface DataTableTheme {
  background: string;
  foreground: string;
  muted: string;
  headerForeground: string;
  divider: string;
  border: string;
  hover: string;
  accent: string;
  focus: string;
  surface: string;
  inputBackground: string;
  inputBorder: string;
}

/** The TanStack table the grid runs on. */
export type DataTableInstance<TData extends RowData> = ReactTable<DataTableFeatures, TData, any>;

/** What the grid's `ref` exposes. */
export interface DataTableHandle<TData extends RowData> {
  /** The underlying TanStack table, for anything the grid doesn't cover. */
  table: DataTableInstance<TData>;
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
  /** The rows. Keep the array stable between renders; a new array rebuilds every row. */
  data: TData[];
  /**
   * A stable id for each row. Required whenever the data can be replaced or
   * reloaded, so keyboard focus stays on the same record.
   */
  getRowId?: (row: TData, index: number) => string;

  /** Height of the scrolling area. Defaults to 480 pixels. */
  height?: number | string;
  density?: Density;
  radius?: Radius;
  colorScheme?: ColorScheme;
  /** Accent color for sort indicators, focus outlines and ticked checkboxes. */
  accentColor?: string;
  /** Override individual theme values. */
  theme?: Partial<DataTableTheme>;
  className?: string;
  style?: CSSProperties;
  /** Accessible name for the grid. */
  'aria-label'?: string;

  /** Show the toolbar with the quick search and "Clear all". Defaults to true. */
  toolbar?: boolean;
  searchPlaceholder?: string;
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

  /** Other TanStack table options, passed through. */
  tableOptions?: DataTablePassThroughOptions<TData>;
}
