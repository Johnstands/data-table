import {
  columnFacetingFeature,
  columnFilteringFeature,
  createColumnHelper as createTanStackColumnHelper,
  createFacetedRowModel,
  globalFilteringFeature,
  metaHelper,
  rowSortingFeature,
  tableFeatures,
} from '@tanstack/react-table';
import type { RowData } from '@tanstack/react-table';
import type { DataTableColumnMeta } from './columnMeta';
import { dataTableFilterFns } from './filterFns';
import { createDataTableFilteredRowModel, createDataTableSortedRowModel } from './rowModels';
import { dataTableSortFns } from './sortFns';

/**
 * The grid's TanStack feature set, built once. v9 reads features when the
 * table is created, and each feature must come before the slots that need it.
 */
export const dataTableFeatures = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  rowSortingFeature,
  columnFacetingFeature,
  filteredRowModel: createDataTableFilteredRowModel(),
  sortedRowModel: createDataTableSortedRowModel(),
  facetedRowModel: createFacetedRowModel(),
  filterFns: dataTableFilterFns,
  sortFns: dataTableSortFns,
  columnMeta: metaHelper<DataTableColumnMeta>(),
});

export type DataTableFeatures = typeof dataTableFeatures;

/** TanStack's column helper, typed for the grid's features. */
export function createColumnHelper<TData extends RowData>() {
  return createTanStackColumnHelper<DataTableFeatures, TData>();
}
