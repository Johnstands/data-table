import {
  functionalUpdate,
  useTable,
  type ColumnFiltersState,
  type Updater,
  type RowData,
  type SortingState,
} from '@tanstack/react-table';
import {
  startTransition,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactElement,
  type Ref,
} from 'react';
import { LiveRegion } from './a11y/LiveRegion';
import { useFocusController } from './a11y/useFocusController';
import type { DataTableColumnMeta } from './engine/columnMeta';
import { startBackgroundSearchBuild } from './engine/backgroundSearch';
import { detectColumnTypes, prepareColumns } from './engine/columns';
import { distinctValues } from './engine/distinct';
import { dataTableFeatures } from './engine/features';
import { GRID_TABLE_OPTIONS } from './engine/tableOptions';
import { ChecklistFilter } from './filtering/ChecklistFilter';
import { ConditionsFilter } from './filtering/ConditionsFilter';
import { FilterMenu } from './filtering/FilterMenu';
import { Cell } from './layout/Cell';
import { DEFAULT_CELL } from './layout/defaultCell';
import { EmptyState } from './layout/EmptyState';
import { HeaderCell, headerText } from './layout/HeaderCell';
import { OverflowTooltip } from './layout/OverflowTooltip';
import { Toolbar } from './layout/Toolbar';
import { useGridVirtualizers } from './layout/useGridVirtualizers';
import { useControllableState } from './state/useControllableState';
import type { DataTableHandle, DataTableProps, DataTableTheme, Density } from './types';

/** Row and header heights per density, in pixels. The CSS reads them from inline variables. */
export const DENSITY_SIZES: Record<Density, { row: number; header: number }> = {
  compact: { row: 32, header: 32 },
  normal: { row: 40, header: 36 },
  comfortable: { row: 52, header: 44 },
};

const DEFAULT_WIDTH = 160;
const DEFAULT_MIN_WIDTH = 60;
const EMPTY_SORTING: SortingState = [];
const EMPTY_FILTERS: ColumnFiltersState = [];

const THEME_VARS: Record<keyof DataTableTheme, string> = {
  background: '--jdt-bg',
  foreground: '--jdt-fg',
  muted: '--jdt-muted',
  headerForeground: '--jdt-header-fg',
  divider: '--jdt-divider',
  border: '--jdt-border',
  hover: '--jdt-hover',
  accent: '--jdt-accent',
  focus: '--jdt-focus',
  surface: '--jdt-surface',
  inputBackground: '--jdt-input-bg',
  inputBorder: '--jdt-input-border',
};

function useElementWidth(ref: React.RefObject<HTMLElement | null>): number {
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const observer = new ResizeObserver(() => setWidth(el.clientWidth));
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}

function describeSort(sorting: SortingState, nameOf: (id: string) => string): string {
  if (!sorting.length) return 'Sorting removed';
  const parts = sorting.map((s) => `${nameOf(s.id)} ${s.desc ? 'descending' : 'ascending'}`);
  return `Sorted by ${parts.join(', then ')}`;
}

/**
 * A virtualized data grid on TanStack Table: typed sorting, four kinds of
 * column filter, a quick search, and spreadsheet-style keyboard focus, styled
 * by the package's own stylesheet.
 */
export function DataTable<TData extends RowData>(
  props: DataTableProps<TData> & { ref?: Ref<DataTableHandle<TData>> },
): ReactElement {
  const {
    columns,
    data,
    getRowId,
    height = 480,
    density = 'normal',
    radius = 'md',
    colorScheme = 'light',
    accentColor,
    theme,
    toolbar = true,
    searchPlaceholder = 'Search…',
    tableOptions,
  } = props;

  const gridId = useId();
  const menuId = `${gridId}-menu`;
  const scrollRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  const [sorting, setSorting] = useControllableState(
    props.sorting,
    props.initialSorting ?? EMPTY_SORTING,
    props.onSortingChange,
  );
  const [columnFilters, setColumnFilters] = useControllableState(
    props.columnFilters,
    props.initialColumnFilters ?? EMPTY_FILTERS,
    props.onColumnFiltersChange,
  );
  const [globalFilter, setGlobalFilter] = useControllableState(
    props.globalFilter,
    props.initialGlobalFilter ?? '',
    props.onGlobalFilterChange,
  );

  // Columns: detect each column's type once per data set and attach the
  // grid's sort and filter functions. The engine works on a looser column
  // type than the app's, whose filter and sort names are tied to the grid's
  // feature set, hence the casts at this boundary.
  const [types, typesKey] = useMemo(() => {
    const detected = detectColumnTypes(columns as any, data);
    return [detected, JSON.stringify(detected)] as const;
  }, [columns, data]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const prepared = useMemo(() => prepareColumns(columns as any, types), [columns, typesKey]);

  const table = useTable<typeof dataTableFeatures, TData>({
    ...(tableOptions as object),
    ...GRID_TABLE_OPTIONS,
    features: dataTableFeatures,
    columns: prepared as any,
    data,
    getRowId,
    defaultColumn: { cell: DEFAULT_CELL, ...(tableOptions?.defaultColumn as object) },
    state: { sorting, columnFilters, globalFilter },
    onSortingChange: (u: Updater<SortingState>) =>
      startTransition(() => setSorting((prev) => functionalUpdate(u, prev) ?? [])),
    onColumnFiltersChange: (u: Updater<ColumnFiltersState>) =>
      startTransition(() => setColumnFilters((prev) => functionalUpdate(u, prev) ?? [])),
    onGlobalFilterChange: (u: Updater<string>) =>
      startTransition(() => setGlobalFilter((prev) => functionalUpdate(u, prev) ?? '')),
  });

  useImperativeHandle(props.ref, () => ({ table: table as any }), [table]);

  // Build the quick-search text in idle time after data loads, so the first
  // search doesn't pay for it.
  useEffect(() => startBackgroundSearchBuild(table), [table, data, prepared]);

  const leafColumns = table.getAllLeafColumns();
  const colIds = useMemo(() => leafColumns.map((c) => c.id), [leafColumns]);
  const headers = table.getHeaderGroups().at(-1)?.headers ?? [];
  const rowModel = table.getRowModel();
  const rows = rowModel.rows;
  const rowIds = useMemo(() => rows.map((r) => r.id), [rows]);
  const totalRows = data.length;
  const filtered = columnFilters.length > 0 || globalFilter.trim() !== '';

  const sizes = DENSITY_SIZES[density];
  const containerWidth = useElementWidth(scrollRef);
  const baseWidths = useMemo(
    () =>
      leafColumns.map((c) => {
        const meta = c.columnDef.meta as DataTableColumnMeta | undefined;
        return Math.max(meta?.minWidth ?? DEFAULT_MIN_WIDTH, meta?.width ?? DEFAULT_WIDTH);
      }),
    [leafColumns],
  );
  // When the columns are narrower than the grid, widen them to fill it.
  const columnWidths = useMemo(() => {
    const total = baseWidths.reduce((a, b) => a + b, 0);
    const available = containerWidth - 2;
    if (!total || available <= total) return baseWidths;
    const scale = available / total;
    const widths = baseWidths.map((w) => Math.floor(w * scale));
    widths[widths.length - 1] += available - widths.reduce((a, b) => a + b, 0);
    return widths;
  }, [baseWidths, containerWidth]);
  const totalWidth = columnWidths.reduce((a, b) => a + b, 0);
  const template = columnWidths.map((w) => `${w}px`).join(' ');

  const [menuColumn, setMenuColumn] = useState<string | null>(null);
  const menuColIndex = menuColumn ? colIds.indexOf(menuColumn) : -1;

  const [announcement, setAnnouncement] = useState('');
  const nameOf = useCallback(
    (id: string) => {
      const h = headers.find((x) => x.column.id === id);
      return h ? headerText(h as any) : id;
    },
    [headers],
  );

  const scrollHeight = typeof height === 'number' ? height : 480;
  const pageSize = Math.max(1, Math.floor((scrollHeight - sizes.header) / sizes.row) - 1);
  const virtualRef = useRef<ReturnType<typeof useGridVirtualizers> | null>(null);
  const viewKey = useMemo(() => ({}), [sorting, columnFilters, globalFilter]);
  const focus = useFocusController({
    viewKey,
    gridRef,
    rowIds,
    colIds,
    pageSize,
    scrollToRow: (i) => virtualRef.current?.rows.scrollToIndex(i, { align: 'auto' }),
    scrollToColumn: (i) => virtualRef.current?.columns.scrollToIndex(i, { align: 'auto' }),
    onHeaderSort: (colId, multi) => {
      const column = table.getColumn(colId);
      if (!column?.getCanSort()) return;
      column.toggleSorting(undefined, multi && column.getCanMultiSort());
    },
    onOpenFilter: (colId) => {
      if (table.getColumn(colId)?.getCanFilter()) setMenuColumn(colId);
    },
  });

  const virtual = useGridVirtualizers({
    scrollRef,
    rowCount: rows.length,
    rowHeight: sizes.row,
    headerHeight: sizes.header,
    columnWidths,
    pinnedRows: focus.rowIndex >= 0 ? [focus.rowIndex] : [],
    pinnedColumns: [focus.colIndex, menuColIndex].filter((i) => i >= 0),
  });
  virtualRef.current = virtual;

  const firstSort = useRef(true);
  useEffect(() => {
    if (firstSort.current) {
      firstSort.current = false;
      return;
    }
    setAnnouncement(describeSort(sorting, nameOf));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sorting]);
  const firstFilter = useRef(true);
  useEffect(() => {
    if (firstFilter.current) {
      firstFilter.current = false;
      return;
    }
    setAnnouncement(`${rows.length.toLocaleString()} of ${totalRows.toLocaleString()} rows shown`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [columnFilters, globalFilter]);

  // Bumped on Clear all so the toolbar drops a search still waiting to commit.
  const [clearCount, setClearCount] = useState(0);
  const clearAll = useCallback(() => {
    setClearCount((n) => n + 1);
    table.setColumnFilters([]);
    table.setGlobalFilter('');
  }, [table]);

  const closeMenu = useCallback(
    (returnFocus: boolean) => {
      const colId = menuColumn;
      setMenuColumn(null);
      if (returnFocus && colId) focus.focusCell({ rowId: null, colId });
    },
    [menuColumn, focus],
  );
  const getMenuAnchor = useCallback(
    () =>
      menuColumn
        ? gridRef.current?.querySelector<HTMLElement>(
            `[data-header="true"][data-col-id="${CSS.escape(menuColumn)}"]`,
          ) ?? null
        : null,
    [menuColumn],
  );

  const rootStyle = useMemo(() => {
    const style: Record<string, string | number> = {
      '--jdt-row-height': `${sizes.row}px`,
      '--jdt-header-height': `${sizes.header}px`,
    };
    if (accentColor) style['--jdt-accent'] = accentColor;
    for (const [key, value] of Object.entries(theme ?? {})) {
      const name = THEME_VARS[key as keyof DataTableTheme];
      if (name && value) style[name] = value;
    }
    return { ...style, ...props.style } as CSSProperties;
  }, [sizes, accentColor, theme, props.style]);

  const virtualRows = virtual.rows.getVirtualItems();
  const virtualCols = virtual.columns.getVirtualItems();
  const activeRowId = focus.active?.rowId;
  const activeColId = focus.active?.colId;

  const menuCol = menuColumn ? table.getColumn(menuColumn) : undefined;
  const menuMeta = menuCol?.columnDef.meta as DataTableColumnMeta | undefined;
  const menuValues = useMemo(
    () =>
      menuCol && menuMeta?.filter === 'checklist'
        ? distinctValues(table.getCoreRowModel().rows as any, menuCol.id, menuMeta.type ?? 'text')
        : [],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [menuCol, menuMeta, data],
  );

  const emptyKind = totalRows === 0 ? 'empty' : rows.length === 0 ? 'no-match' : null;

  return (
    <div
      className={props.className ? `jdt-root ${props.className}` : 'jdt-root'}
      data-density={density}
      data-radius={radius}
      data-color-scheme={colorScheme}
      style={rootStyle}
    >
      {toolbar ? (
        <Toolbar
          search={globalFilter}
          onSearch={(value) => table.setGlobalFilter(value)}
          placeholder={searchPlaceholder}
          filtered={filtered}
          shownRows={rows.length}
          totalRows={totalRows}
          onClearAll={clearAll}
          gridId={gridId}
          resetKey={clearCount}
        />
      ) : null}
      <div ref={scrollRef} className="jdt-scroll" style={{ height }}>
        <div
          ref={gridRef}
          id={gridId}
          role="grid"
          className="jdt-grid"
          aria-label={props['aria-label']}
          aria-rowcount={rows.length + 1}
          aria-colcount={colIds.length}
          style={{ width: totalWidth, ['--jdt-template' as any]: template }}
          onKeyDown={focus.onKeyDown}
          onFocus={focus.onFocus}
          onMouseDown={focus.onMouseDown}
        >
          <div role="rowgroup" className="jdt-head">
            <div role="row" className="jdt-header-row" aria-rowindex={1} style={{ width: totalWidth }}>
              {virtualCols.map((vc) => {
                const header = headers[vc.index];
                if (!header) return null;
                const column = header.column;
                const sortIndex = column.getSortIndex();
                return (
                  <HeaderCell
                    key={header.id}
                    header={header as any}
                    colIndex={vc.index}
                    isActive={activeRowId === null && activeColId === column.id}
                    sortDirection={column.getIsSorted()}
                    sortPosition={sorting.length > 1 && sortIndex >= 0 ? sortIndex + 1 : 0}
                    isFiltered={column.getIsFiltered()}
                    menuOpen={menuColumn === column.id}
                    onSort={(multi) => column.toggleSorting(undefined, multi && column.getCanMultiSort())}
                    onOpenFilter={() => setMenuColumn((open) => (open === column.id ? null : column.id))}
                  />
                );
              })}
            </div>
          </div>
          <div
            role="rowgroup"
            className="jdt-body"
            style={{ height: Math.max(0, virtual.rows.getTotalSize() - sizes.header) }}
          >
            {virtualRows.map((vr) => {
              const row = rows[vr.index];
              if (!row) return null;
              const cells = row.getAllCells();
              const isActiveRow = activeRowId === row.id;
              return (
                <div
                  key={row.id}
                  role="row"
                  className="jdt-row"
                  aria-rowindex={vr.index + 2}
                  style={{ transform: `translateY(${vr.start - sizes.header}px)`, width: totalWidth }}
                >
                  {virtualCols.map((vc) => {
                    const cell = cells[vc.index];
                    if (!cell) return null;
                    return (
                      <Cell
                        key={cell.id}
                        cell={cell as any}
                        rowId={row.id}
                        rowIndex={vr.index}
                        colIndex={vc.index}
                        isActive={isActiveRow && activeColId === cell.column.id}
                        original={row.original}
                      />
                    );
                  })}
                </div>
              );
            })}
          </div>
          {emptyKind ? (
            <div style={{ width: Math.max(0, containerWidth - 2), position: 'sticky', left: 0 }}>
              <EmptyState
                kind={emptyKind}
                custom={emptyKind === 'empty' ? props.emptyState : props.noMatchState}
                onClear={clearAll}
              />
            </div>
          ) : null}
        </div>
      </div>
      {menuCol && menuMeta?.filter ? (
        <FilterMenu
          key={menuCol.id}
          id={menuId}
          label={nameOf(menuCol.id)}
          getAnchor={getMenuAnchor}
          onClose={closeMenu}
        >
          {menuMeta.filter === 'checklist' ? (
            <ChecklistFilter
              label={nameOf(menuCol.id)}
              values={menuValues}
              value={menuCol.getFilterValue()}
              menuId={menuId}
              onChange={(value) => menuCol.setFilterValue(value)}
            />
          ) : (
            <ConditionsFilter
              kind={menuMeta.filter}
              label={nameOf(menuCol.id)}
              value={menuCol.getFilterValue()}
              onChange={(value) => menuCol.setFilterValue(value)}
            />
          )}
        </FilterMenu>
      ) : null}
      <LiveRegion message={announcement} />
      <OverflowTooltip gridRef={gridRef} scrollRef={scrollRef} />
    </div>
  );
}
