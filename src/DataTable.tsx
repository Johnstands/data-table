import { useMemo, useState, type ReactNode } from 'react';
import {
  Box,
  Center,
  Checkbox,
  Group,
  Loader,
  Pagination,
  ScrollArea,
  Select,
  Table,
  Text,
  TextInput,
  UnstyledButton,
  type TableProps,
} from '@mantine/core';
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type PaginationState,
  type Row,
  type RowSelectionState,
  type SortingState,
} from '@tanstack/react-table';

export interface DataTableProps<TData> {
  /** Rows to show. Keep this array stable (useMemo / state), or TanStack re-runs every render. */
  data: TData[];
  /** TanStack column definitions. Use createColumnHelper<TData>() for typed columns. */
  columns: ColumnDef<TData, any>[];

  /** Show a search box that filters across all columns. Default true. */
  searchable?: boolean;
  searchPlaceholder?: string;

  /** Page size; set to 0 to turn pagination off. Default 10. */
  pageSize?: number;
  /** Choices in the rows-per-page select. Default [10, 25, 50, 100]. */
  pageSizeOptions?: number[];

  /** Initial sort, e.g. [{ id: 'name', desc: false }]. */
  initialSorting?: SortingState;

  /** Show a checkbox column. onSelectionChange gets the selected rows' data. */
  selectable?: boolean;
  onSelectionChange?: (rows: TData[]) => void;
  /** Stable id per row (e.g. row => row.id) so selection survives data refreshes. */
  getRowId?: (row: TData, index: number) => string;

  onRowClick?: (row: TData) => void;

  loading?: boolean;
  /** Shown when there are no rows (or none match the search). */
  emptyMessage?: ReactNode;
  /** Extra controls placed to the right of the search box (buttons, filters). */
  toolbar?: ReactNode;

  /** Passed to Mantine <Table>, e.g. { striped: true, highlightOnHover: true }. */
  tableProps?: TableProps;
  /** Minimum table width before horizontal scrolling kicks in. Default 600. */
  minWidth?: number;
}

const DEFAULT_PAGE_SIZES = [10, 25, 50, 100];

export function DataTable<TData>({
  data,
  columns,
  searchable = true,
  searchPlaceholder = 'Search…',
  pageSize = 10,
  pageSizeOptions = DEFAULT_PAGE_SIZES,
  initialSorting = [],
  selectable = false,
  onSelectionChange,
  getRowId,
  onRowClick,
  loading = false,
  emptyMessage = 'No records found',
  toolbar,
  tableProps,
  minWidth = 600,
}: DataTableProps<TData>) {
  const paginated = pageSize > 0;
  const [sorting, setSorting] = useState<SortingState>(initialSorting);
  const [globalFilter, setGlobalFilter] = useState('');
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: paginated ? pageSize : Number.MAX_SAFE_INTEGER,
  });

  const allColumns = useMemo<ColumnDef<TData, any>[]>(() => {
    if (!selectable) return columns;
    const selectColumn: ColumnDef<TData, any> = {
      id: '__select',
      enableSorting: false,
      enableGlobalFilter: false,
      size: 40,
      header: ({ table }) => (
        <Checkbox
          aria-label="Select all rows"
          checked={table.getIsAllPageRowsSelected()}
          indeterminate={table.getIsSomePageRowsSelected()}
          onChange={table.getToggleAllPageRowsSelectedHandler()}
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          aria-label="Select row"
          checked={row.getIsSelected()}
          disabled={!row.getCanSelect()}
          onChange={row.getToggleSelectedHandler()}
          onClick={(e) => e.stopPropagation()}
        />
      ),
    };
    return [selectColumn, ...columns];
  }, [columns, selectable]);

  const table = useReactTable({
    data,
    columns: allColumns,
    state: { sorting, globalFilter, rowSelection, pagination },
    getRowId,
    enableRowSelection: selectable,
    onSortingChange: setSorting,
    onGlobalFilterChange: (value) => {
      setGlobalFilter(value);
      setPagination((p) => ({ ...p, pageIndex: 0 }));
    },
    onRowSelectionChange: (updater) => {
      setRowSelection((old) => {
        const next = typeof updater === 'function' ? updater(old) : updater;
        if (onSelectionChange) {
          const rows = table.getCoreRowModel().rows.filter((r) => next[r.id]);
          // Defer so the parent's setState doesn't run inside ours.
          queueMicrotask(() => onSelectionChange(rows.map((r) => r.original)));
        }
        return next;
      });
    },
    onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    ...(paginated ? { getPaginationRowModel: getPaginationRowModel() } : {}),
    autoResetPageIndex: false,
  });

  const rows = table.getRowModel().rows;
  const filteredCount = table.getFilteredRowModel().rows.length;
  const pageCount = table.getPageCount();
  const colCount = table.getVisibleLeafColumns().length;

  // If data shrinks (e.g. after a delete) keep the page index in range.
  if (paginated && pagination.pageIndex > 0 && pagination.pageIndex >= pageCount) {
    queueMicrotask(() => table.setPageIndex(Math.max(0, pageCount - 1)));
  }

  return (
    <Box>
      {(searchable || toolbar) && (
        <Group justify="space-between" mb="sm" wrap="wrap" gap="sm">
          {searchable ? (
            <TextInput
              placeholder={searchPlaceholder}
              value={globalFilter}
              onChange={(e) => table.setGlobalFilter(e.currentTarget.value)}
              style={{ flex: 1, minWidth: 200, maxWidth: 360 }}
              aria-label="Search table"
            />
          ) : (
            <span />
          )}
          {toolbar && <Group gap="xs">{toolbar}</Group>}
        </Group>
      )}

      <ScrollArea>
        <Table miw={minWidth} highlightOnHover={!!onRowClick} verticalSpacing="sm" {...tableProps}>
          <Table.Thead>
            {table.getHeaderGroups().map((group) => (
              <Table.Tr key={group.id}>
                {group.headers.map((header) => {
                  const canSort = header.column.getCanSort();
                  const sorted = header.column.getIsSorted();
                  const content = header.isPlaceholder
                    ? null
                    : flexRender(header.column.columnDef.header, header.getContext());
                  return (
                    <Table.Th
                      key={header.id}
                      style={{ width: header.column.columnDef.size ? header.getSize() : undefined }}
                      aria-sort={sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : undefined}
                    >
                      {canSort ? (
                        <UnstyledButton
                          onClick={header.column.getToggleSortingHandler()}
                          style={{ fontWeight: 'inherit', display: 'inline-flex', gap: 4, alignItems: 'center' }}
                        >
                          {content}
                          <Text component="span" size="xs" c={sorted ? undefined : 'dimmed'}>
                            {sorted === 'asc' ? '▲' : sorted === 'desc' ? '▼' : '↕'}
                          </Text>
                        </UnstyledButton>
                      ) : (
                        content
                      )}
                    </Table.Th>
                  );
                })}
              </Table.Tr>
            ))}
          </Table.Thead>

          <Table.Tbody>
            {loading ? (
              <Table.Tr>
                <Table.Td colSpan={colCount}>
                  <Center py="xl">
                    <Loader size="sm" />
                  </Center>
                </Table.Td>
              </Table.Tr>
            ) : rows.length === 0 ? (
              <Table.Tr>
                <Table.Td colSpan={colCount}>
                  <Text ta="center" c="dimmed" py="xl">
                    {emptyMessage}
                  </Text>
                </Table.Td>
              </Table.Tr>
            ) : (
              rows.map((row: Row<TData>) => (
                <Table.Tr
                  key={row.id}
                  bg={row.getIsSelected() ? 'var(--mantine-primary-color-light)' : undefined}
                  onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                  style={onRowClick ? { cursor: 'pointer' } : undefined}
                >
                  {row.getVisibleCells().map((cell) => (
                    <Table.Td key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</Table.Td>
                  ))}
                </Table.Tr>
              ))
            )}
          </Table.Tbody>
        </Table>
      </ScrollArea>

      {paginated && !loading && filteredCount > 0 && (
        <Group justify="space-between" mt="sm" wrap="wrap" gap="sm">
          <Group gap="xs">
            <Text size="sm" c="dimmed">
              {pagination.pageIndex * pagination.pageSize + 1}–
              {Math.min((pagination.pageIndex + 1) * pagination.pageSize, filteredCount)} of {filteredCount}
              {selectable && Object.keys(rowSelection).length > 0 && ` · ${Object.keys(rowSelection).length} selected`}
            </Text>
            <Select
              size="xs"
              w={80}
              data={pageSizeOptions.map(String)}
              value={String(pagination.pageSize)}
              onChange={(v) => v && table.setPagination({ pageIndex: 0, pageSize: Number(v) })}
              allowDeselect={false}
              aria-label="Rows per page"
            />
          </Group>
          {pageCount > 1 && (
            <Pagination
              size="sm"
              total={pageCount}
              value={pagination.pageIndex + 1}
              onChange={(p) => table.setPageIndex(p - 1)}
            />
          )}
        </Group>
      )}
    </Box>
  );
}
