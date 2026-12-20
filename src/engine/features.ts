import {
  columnFacetingFeature,
  columnFilteringFeature,
  columnOrderingFeature,
  columnPinningFeature,
  columnSizingFeature,
  columnVisibilityFeature,
  createColumnHelper as createTanStackColumnHelper,
  createFacetedRowModel,
  createPaginatedRowModel,
  globalFilteringFeature,
  metaHelper,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  tableFeatures,
} from '@tanstack/react-table';
import type { RowData } from '@tanstack/react-table';
import type { DataTableColumnMeta } from './columnMeta';
import { dataTableFilterFns } from './filterFns';
import { createDataTableCoreRowModel } from './coreRowModel';
import { createDataTableFilteredRowModel, createDataTableSortedRowModel } from './rowModels';
import { dataTableSortFns } from './sortFns';

/**
 * The grid's TanStack feature set, built once. v9 reads features when the
 * table is created, and each feature must come before the slots that need it.
 */
export const dataTableFeatures = tableFeatures({
  columnVisibilityFeature,
  columnOrderingFeature,
  columnPinningFeature,
  columnSizingFeature,
  columnFilteringFeature,
  globalFilteringFeature,
  rowSortingFeature,
  columnFacetingFeature,
  rowSelectionFeature,
  rowPaginationFeature,
  coreRowModel: createDataTableCoreRowModel(),
  filteredRowModel: createDataTableFilteredRowModel(),
  sortedRowModel: createDataTableSortedRowModel(),
  facetedRowModel: createFacetedRowModel(),
  // Used only when the grid's `paginated` prop is on; otherwise the grid sets
  // manualPagination and TanStack skips it.
  paginatedRowModel: createPaginatedRowModel(),
  filterFns: dataTableFilterFns,
  sortFns: dataTableSortFns,
  columnMeta: metaHelper<DataTableColumnMeta>(),
});

export type DataTableFeatures = typeof dataTableFeatures;

/** TanStack's column helper, typed for the grid's features. */
export function createColumnHelper<TData extends RowData>() {
  return createTanStackColumnHelper<DataTableFeatures, TData>();
}
