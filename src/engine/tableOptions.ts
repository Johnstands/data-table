/** Table options the grid always sets. Apps cannot override these. */
export const GRID_TABLE_OPTIONS = {
  globalFilterFn: 'jdtSearch',
  // prepareColumns already decides which columns are searchable.
  getColumnCanGlobalFilter: () => true,
  sortDescFirst: false,
} as const;
