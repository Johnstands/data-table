export { DataTable } from './DataTable';
export type { DataTableProps } from './DataTable';

// Re-exported so apps can define columns without installing @tanstack/react-table themselves.
export { createColumnHelper } from '@tanstack/react-table';
export type { ColumnDef, SortingState, Row, CellContext, HeaderContext } from '@tanstack/react-table';
