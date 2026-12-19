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
  /** Set to `false` to leave this column out of the quick search. */
  searchable?: boolean;
  /** Column width in pixels. */
  width?: number;
  /** Smallest width in pixels. */
  minWidth?: number;
  /** Horizontal alignment of the cell content. Numbers default to right. */
  align?: 'start' | 'center' | 'end';
  /** Turns a value into the text shown in default cells and matched by search. */
  format?: (value: unknown) => string;
}
