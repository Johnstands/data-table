import type { ColumnEditConfig } from '../editing/types';
import type { ChecklistValue } from './filterState';

/** One checklist entry an app supplies, optionally with how many rows have it. */
export type FilterValueOption = ChecklistValue | { value: ChecklistValue; count?: number };

/** A checklist's values in server mode: a list, or a function that loads one. */
export type FilterValuesSource = readonly FilterValueOption[] | (() => Promise<readonly FilterValueOption[]>);

/** The data type of a column. It picks the sort order, default filter and search text. */
export type ColumnType = 'text' | 'number' | 'date' | 'boolean';

/** The four filter menus a column can use. */
export type FilterType = 'text' | 'number' | 'date' | 'checklist';

/** The filter menus that take typed conditions. */
export type ConditionsFilterType = Exclude<FilterType, 'checklist'>;

/** Grid settings an app puts on a TanStack column definition's `meta`. */
export interface DataTableColumnMeta {
  /**
   * The column's data type. Declare it when values arrive as strings, such as
   * Supabase dates and numerics; otherwise real numbers, booleans and Date
   * objects are detected and everything else is text.
   */
  type?: ColumnType;
  /** Override the default filter menu, or `false` to turn filtering off. */
  filter?: FilterType | false;
  /**
   * Server mode: the values a checklist filter lists, since the grid holds
   * only one page. A list, or a function returning a promise of one; each
   * entry may carry a row count. A checklist column without it shows a text
   * filter in server mode.
   */
  filterValues?: FilterValuesSource;
  /** Set to `false` to leave this column out of the quick search. */
  searchable?: boolean;
  /** Column width in pixels. */
  width?: number;
  /** Smallest width in pixels, for the app's layout and the user's resizing. */
  minWidth?: number;
  /** Largest width in pixels the user can resize the column to. */
  maxWidth?: number;
  /** Set to `false` so the user can't resize this column. */
  resizable?: boolean;
  /** Set to `false` so the user can't drag or move this column to a new position. */
  reorderable?: boolean;
  /** Show (`true`) or hide (`false`) this column's ⋮ menu, whatever the grid's `columnMenu` says. */
  menu?: boolean;
  /**
   * Keep searching this column while it is hidden. By default the quick
   * search skips hidden columns, so results match what's on screen.
   */
  searchWhenHidden?: boolean;
  /** Horizontal alignment of the cell content. Numbers default to right. */
  align?: 'start' | 'center' | 'end';
  /** Turns a value into the text shown in default cells and matched by search. */
  format?: (value: unknown) => string;
  /** Set to `false` to leave this column out of CSV exports. */
  exportable?: boolean;
  /** The value this column writes to a CSV export, in place of its data value or shown text. */
  exportValue?: (row: any) => unknown;
  /** Makes the column editable when the grid's `editMode` is set. Build it with `editable()`. */
  edit?: ColumnEditConfig<any, any>;
}
