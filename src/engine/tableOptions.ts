/** Table options the grid always sets. Apps cannot override these. */
export const GRID_TABLE_OPTIONS = {
  globalFilterFn: 'jdtSearch',
  // prepareColumns already decides which columns are searchable.
  getColumnCanGlobalFilter: () => true,
  sortDescFirst: false,
} as const;

/**
 * Settings the grid passes to its own row models through the table options.
 * Not part of the public API.
 */
export interface GridPrivate {
  /** Editing grids keep unchanged rows when `data` is replaced. */
  reuseRows?: boolean;
}

const NONE: GridPrivate = {};

export function gridPrivate(table: any): GridPrivate {
  return (table.options._jdtGrid as GridPrivate | undefined) ?? NONE;
}
