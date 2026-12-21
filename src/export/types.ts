/** Which rows a CSV export takes. */
export type ExportRows = 'view' | 'selected' | 'page' | 'all';

/** Options for the ref's `exportCsv()` and `getCsv()`. */
export interface ExportCsvOptions {
  /**
   * `'view'` (default): every row the filters and search show, in sort order, across all pages.
   * `'selected'`: the selected rows the view shows, in view order. `'page'`: the current page.
   * `'all'`: every row in the data, in data order, ignoring filters and sorting.
   */
  rows?: ExportRows;
  /** Column ids to export, in this order. Defaults to the visible columns in on-screen order. */
  columns?: string[];
  /** `'data'` (default) writes the data values; `'formatted'` writes the text the cells show. */
  values?: 'data' | 'formatted';
  /** The downloaded file's name. Defaults to the grid's label plus today's date, e.g. `People-2026-12-20.csv`. */
  fileName?: string;
  /** Add a first header row with the column-group names. Defaults to false. */
  columnGroups?: boolean;
  /** Prefix text that starts with `=`, `+`, `-` or `@` with an apostrophe so spreadsheets don't run it. Defaults to true. */
  protectFormulas?: boolean;
}

/** What `getCsv()` resolves to. */
export interface CsvResult {
  /** The CSV text, without the byte-order mark the download adds. */
  csv: string;
  /** Data rows written, not counting header rows. */
  rowCount: number;
  /** Unsaved, saving or failed edits whose values went into the file. */
  unsavedEdits: number;
  /** Server mode: rows the export left out because the view had more than `exportLimit`. 0 otherwise. */
  rowsLeftOut: number;
}
