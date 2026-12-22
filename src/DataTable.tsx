import {
  functionalUpdate,
  useTable,
  type Column,
  type ColumnFiltersState,
  type ColumnOrderState,
  type ColumnPinningState,
  type ColumnSizingState,
  type Header,
  type PaginationState,
  type RowData,
  type RowSelectionState,
  type SortingState,
  type Updater,
  type ColumnVisibilityState,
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
  type PointerEvent as ReactPointerEvent,
  type ReactElement,
  type ReactNode,
  type Ref,
} from 'react';
import { LiveRegion } from './a11y/LiveRegion';
import type { SelectAllMatching, ServerView } from './server/types';
import { useServerRows } from './server/useServerRows';
import { useFocusController, type ActiveCell } from './a11y/useFocusController';
import type { ColumnType, DataTableColumnMeta } from './engine/columnMeta';
import { startBackgroundSearchBuild } from './engine/backgroundSearch';
import { detectColumnTypes, prepareColumns } from './engine/columns';
import { positionRowId } from './engine/values';
import { distinctValues } from './engine/distinct';
import { dataTableFeatures } from './engine/features';
import { GRID_TABLE_OPTIONS, gridPrivateOptions } from './engine/tableOptions';
import { ChecklistFilter } from './filtering/ChecklistFilter';
import { ConditionsFilter } from './filtering/ConditionsFilter';
import { FilterMenu } from './filtering/FilterMenu';
import { Cell } from './layout/Cell';
import { ColumnMenu, type ColumnAction, type ColumnMenuState } from './layout/ColumnMenu';
import {
  clampWidth,
  computeColumnLayout,
  moveColumn,
  moveColumnAfter,
  type ColumnPlacement,
} from './layout/columnLayout';
import { ColumnsChooser } from './layout/ColumnsChooser';
import { DEFAULT_CELL } from './layout/defaultCell';
import { EmptyState } from './layout/EmptyState';
import { GroupHeaderCell, HeaderCell } from './layout/HeaderCell';
import { OverflowTooltip } from './layout/OverflowTooltip';
import { LoadBar, LoadFailed, PlaceholderRows } from './layout/LoadBar';
import { ServerChecklist } from './filtering/ServerChecklist';
import { DEFAULT_EXPORT_LIMIT, fetchAllRows, type FetchedAll } from './export/serverExport';
import type { ExportStatus } from './layout/Toolbar';
import { Pager } from './layout/Pager';
import { ExportMenu, Toolbar, labelFor } from './layout/Toolbar';
import { useGridVirtualizers } from './layout/useGridVirtualizers';
import { ExpandContext, expandColumn, type ExpandApi } from './details/expandColumn';
import {
  EXPAND_COLUMN_ID,
  expandAllOf,
  isExpanded,
  isBuiltInColumn,
  pruneExpanded,
  type ExpandedState,
} from './details/expanded';
import { countBefore, openPositions } from './details/rowIndex';
import { ownedBy, PANEL_COLUMN_ID, type ScrollPart } from './details/boundary';
import { DetailPanel } from './details/DetailPanel';
import { useDetailSizes } from './details/useDetailSizes';
import {
  allSelected,
  allStateOf,
  pruneSelection,
  rangeOf,
  SELECT_COLUMN_ID,
  SelectionContext,
  selectionColumn,
  setRows,
  type SelectionApi,
} from './selection/selection';
import { useControllableState } from './state/useControllableState';
import { CellEditor, acceptsTypedKey, editorKindOf } from './editing/CellEditor';
import { NO_EDITS, changesText } from './editing/editState';
import { collectExport, defaultFileName } from './export/collect';
import { buildCsv } from './export/csv';
import { downloadCsv } from './export/download';
import type { CsvResult, ExportCsvOptions, ExportRows } from './export/types';
import { editConfigOf, isCellEditable, useEditing, useEditOverlay, type CommitMove } from './editing/useEditing';
import type { DataTableFooterInfo, DataTableHandle, DataTableProps, DataTableSlot, DataTableTheme, Density } from './types';
import { animateQuick, duration, MotionContext, PANEL_MS, useLingering, useMotionController, useSavedFlash } from './motion/motion';
import { panelRowOf, slide as slideRows, snapshot as snapshotRows, type SlideStart } from './motion/rowSlide';
import { useReducedMotion } from './motion/useReducedMotion';

/** Row and header heights per density, in pixels. The CSS reads them from inline variables. */
export const DENSITY_SIZES: Record<Density, { row: number; header: number }> = {
  compact: { row: 32, header: 32 },
  normal: { row: 40, header: 36 },
  comfortable: { row: 52, header: 44 },
};

const EMPTY_SORTING: SortingState = [];
const EMPTY_FILTERS: ColumnFiltersState = [];
const EMPTY_SIZING: ColumnSizingState = {};
const EMPTY_ORDER: ColumnOrderState = [];
const EMPTY_PINNING: ColumnPinningState = { start: [], end: [] };
const EMPTY_VISIBILITY: ColumnVisibilityState = {};
const EMPTY_SELECTION: RowSelectionState = {};
const DEFAULT_PAGINATION: PaginationState = { pageIndex: 0, pageSize: 50 };
const DEFAULT_PAGE_SIZES = [25, 50, 100, 500];
/** How far one "Wider" or "Narrower" step moves, in pixels. */
const WIDTH_STEP = 20;
/** How far the pointer must move before a header press becomes a drag. */
const DRAG_THRESHOLD = 6;

const THEME_VARS: Record<keyof DataTableTheme, string> = {
  background: '--jdt-bg',
  foreground: '--jdt-fg',
  muted: '--jdt-muted',
  headerForeground: '--jdt-header-fg',
  divider: '--jdt-divider',
  border: '--jdt-border',
  hover: '--jdt-hover',
  stripe: '--jdt-stripe',
  accent: '--jdt-accent',
  focus: '--jdt-focus',
  surface: '--jdt-surface',
  inputBackground: '--jdt-input-bg',
  inputBorder: '--jdt-input-border',
  warning: '--jdt-warning',
  danger: '--jdt-danger',
  motionScale: '--jdt-motion-scale',
};

type Menu = { kind: 'filter' | 'column'; colId: string } | { kind: 'columns' } | { kind: 'discard' } | { kind: 'export' } | null;
type AnyColumn = Column<typeof dataTableFeatures, any, unknown>;

/** With a footer, one bordered box around the rows and the bottom bar; otherwise the rows alone, as in 0.6. */
function Frame({ on, bar, children }: { on: boolean; bar: ReactNode; children: ReactNode }) {
  if (!on) return <>{children}</>;
  return (
    <div className="jdt-frame">
      {children}
      {bar}
    </div>
  );
}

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

function metaOf(column: AnyColumn | undefined): DataTableColumnMeta | undefined {
  return column?.columnDef.meta as DataTableColumnMeta | undefined;
}

const EMPTY_EXPANDED: ExpandedState = {};
const NO_DATA: never[] = [];
/** The quick search's pause in server mode, where each search is a request. */
const SERVER_SEARCH_DELAY_MS = 300;
/** How long the note after select-all matching ends stays on screen. */
const MATCHING_NOTE_MS = 4000;
const NO_POSITIONS: number[] = [];
const NO_IDS: string[] = [];
const NO_ROWS: Record<string, any> = {};
const DEFAULT_HEIGHT = 480;

/** Pinning without the grid's own columns, which the grid pins itself. */
function withoutBuiltIns(p: ColumnPinningState): ColumnPinningState {
  return { start: p.start.filter((x) => !isBuiltInColumn(x)), end: p.end.filter((x) => !isBuiltInColumn(x)) };
}

/**
 * The width a column's rendered cells need, measured from the DOM. Body cells
 * are copied into a hidden, unwrapped cell so any content measures at its
 * natural width, plain text included. Rows that aren't rendered aren't measured.
 */
function measureColumn(grid: HTMLElement, colId: string): number {
  const cells = grid.querySelectorAll<HTMLElement>(`[data-jdt-cell][data-col-id="${CSS.escape(colId)}"]`);
  const probe = document.createElement('div');
  probe.className = 'jdt-cell jdt-measure';
  probe.setAttribute('aria-hidden', 'true');
  grid.appendChild(probe);
  let need = 0;
  try {
    for (const cell of cells) {
      // Skip cells of a nested grid in a row details panel.
      if (!ownedBy(cell, grid)) continue;
      if (cell.dataset.header === 'true') {
        const style = getComputedStyle(cell);
        const padding = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
        const gap = parseFloat(style.columnGap) || 0;
        const parts = [...cell.children].filter((c) => !c.classList.contains('jdt-resize-handle')) as HTMLElement[];
        let content = gap * Math.max(0, parts.length - 1);
        for (const part of parts) content += part.classList.contains('jdt-header-label') ? part.scrollWidth : part.offsetWidth;
        need = Math.max(need, Math.ceil(content + padding + 2));
      } else {
        probe.dataset.align = cell.dataset.align;
        probe.replaceChildren(...[...cell.childNodes].map((n) => n.cloneNode(true)));
        need = Math.max(need, Math.ceil(probe.getBoundingClientRect().width + 2));
      }
    }
  } finally {
    probe.remove();
  }
  return need;
}

/**
 * A virtualized data grid on TanStack Table: typed sorting, four kinds of
 * column filter, a quick search, column tools, row selection and optional
 * pagination, with spreadsheet-style keyboard focus, styled by the package's
 * own stylesheet.
 */
export function DataTable<TData extends RowData>(
  props: DataTableProps<TData> & { ref?: Ref<DataTableHandle<TData>> },
): ReactElement {
  const {
    columns,
    data: dataProp,
    getRowId,
    height = 480,
    density = 'normal',
    striped = false,
    columnBorders = false,
    radius = 'md',
    motion = false,
    colorScheme = 'light',
    accentColor,
    theme,
    toolbar = true,
    searchPlaceholder = 'Search…',
    tableOptions,
    selectionMode,
    paginated: paginatedProp = false,
    pageSizeOptions = DEFAULT_PAGE_SIZES,
    enableColumnResizing = true,
    enableColumnReordering = true,
    editMode,
    editToolbar = true,
    exportButton = false,
    maxHeight = DEFAULT_HEIGHT,
    renderDetail,
    canExpandRow,
    detailMaxHeight = 400,
    detailKeepAlive = 20,
  } = props;
  const { fetchRows } = props;
  // Server mode: the app fetches each page, sort, filter and search.
  const server = !!fetchRows || props.rowCount !== undefined;
  const paginated = paginatedProp || server;
  const detailsOn = !!renderDetail;
  const autoHeight = height === 'auto';
  const editOverlay = useEditOverlay(editMode, getRowId);
  const selectionOn = selectionMode === 'single' || selectionMode === 'multiple';

  const gridId = useId();
  const menuId = `${gridId}-menu`;
  const scrollRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion(motion);
  const motionOn = motion && !reducedMotion;
  const motionCtl = useMotionController(motionOn, rootRef, scrollRef);
  const gridRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const columnsButtonRef = useRef<HTMLButtonElement>(null);
  const exportButtonRef = useRef<HTMLButtonElement>(null);

  const [sorting, setSorting] = useControllableState(props.sorting, props.initialSorting ?? EMPTY_SORTING, props.onSortingChange);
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
  const [columnSizing, setColumnSizing] = useControllableState(
    props.columnSizing,
    props.initialColumnSizing ?? EMPTY_SIZING,
    props.onColumnSizingChange,
  );
  const [columnOrder, setColumnOrder] = useControllableState(
    props.columnOrder,
    props.initialColumnOrder ?? EMPTY_ORDER,
    props.onColumnOrderChange,
  );
  const [columnPinning, setColumnPinning] = useControllableState(
    props.columnPinning,
    props.initialColumnPinning ?? EMPTY_PINNING,
    props.onColumnPinningChange,
  );
  const [columnVisibility, setColumnVisibility] = useControllableState(
    props.columnVisibility,
    props.initialColumnVisibility ?? EMPTY_VISIBILITY,
    props.onColumnVisibilityChange,
  );
  const [rowSelection, setRowSelection] = useControllableState(
    props.rowSelection,
    props.initialRowSelection ?? EMPTY_SELECTION,
    props.onRowSelectionChange,
  );
  const [matching, setMatching] = useControllableState<SelectAllMatching | null>(
    props.selectAllMatching,
    props.initialSelectAllMatching ?? null,
    props.onSelectAllMatchingChange,
  );
  const [pagination, setPagination] = useControllableState(
    props.pagination,
    props.initialPagination ?? DEFAULT_PAGINATION,
    props.onPaginationChange,
  );
  const [expanded, setExpanded] = useControllableState(
    props.expanded,
    props.initialExpanded ?? EMPTY_EXPANDED,
    props.onExpandedChange,
  );

  // --- Server mode --------------------------------------------------------
  const view = useMemo<ServerView>(
    () => ({
      pageIndex: pagination.pageIndex,
      pageSize: pagination.pageSize,
      sorting,
      columnFilters,
      globalFilter,
    }),
    [pagination.pageIndex, pagination.pageSize, sorting, columnFilters, globalFilter],
  );
  // What the app receives: each filter also says its column's type, so the
  // app's query can compare numbers and dates correctly. Added at send time.
  const withFilterTypes = useCallback(
    (v: ServerView): ServerView =>
      v.columnFilters.length
        ? {
            ...v,
            columnFilters: v.columnFilters.map((f) => {
              const type = typesRef.current[f.id];
              const value = f.value as Record<string, unknown> | null;
              return type && value && typeof value === 'object' ? { ...f, value: { ...value, type } } : f;
            }),
          }
        : v,
    [],
  );
  const setPageIndex = useCallback(
    (pageIndex: number) => setPagination((prev) => (prev.pageIndex === pageIndex ? prev : { ...prev, pageIndex })),
    [setPagination],
  );
  const serverRows = useServerRows(fetchRows, view, setPageIndex, withFilterTypes);
  const data: TData[] = fetchRows ? serverRows.rows : (dataProp ?? NO_DATA);
  /** Rows matching the view in server mode, as the app reports them. */
  const serverTotal = fetchRows ? serverRows.total : (props.rowCount ?? 0);
  /** Rows are loading: a server fetch, or the app's own `loading` in either mode. */
  const rowsLoading = fetchRows ? serverRows.loading : !!props.loading;
  const serverError = server ? (fetchRows ? serverRows.error : (props.loadError ?? null)) : null;
  const rowsLoadingRef = useRef(rowsLoading);
  // Rows that just arrived fade up from the loading dim instead of snapping back.
  const wasRowsLoading = useRef(rowsLoading);
  useLayoutEffect(() => {
    const was = wasRowsLoading.current;
    wasRowsLoading.current = rowsLoading;
    if (!was || rowsLoading || serverError) return;
    animateQuick(motionCtl, gridRef.current?.querySelector('.jdt-body'), [{ opacity: 0.55 }, { opacity: 1 }]);
  }, [rowsLoading, serverError, motionCtl]);
  rowsLoadingRef.current = rowsLoading;
  /** Whether a total has been reported, so the last-page clamp can trust it. */
  const totalKnown = !server || (fetchRows ? serverRows.loaded : !props.loading);
  // In server mode a sort, filter or search change resets the page in the same
  // update, so an app fetching on its own is told about both at once.
  const resetPageWith = server ? () => setPageIndex(0) : undefined;

  // Columns: add the selection column when selection is on, detect each
  // column's type once per data set, and attach the grid's sort and filter
  // functions. The engine works on a looser column type than the app's, whose
  // filter and sort names are tied to the grid's feature set, hence the casts
  // at this boundary.
  const allColumns = useMemo(() => {
    const own: any[] = [];
    if (detailsOn) own.push(expandColumn());
    if (selectionOn) own.push(selectionColumn());
    return own.length ? [...own, ...(columns as any[])] : (columns as any[]);
  }, [columns, selectionOn, detailsOn]);
  // In server mode each page is a different sample, so types are detected
  // once, from the first page with rows, and kept: a column's filter and
  // sort never change between pages.
  const lockedTypes = useRef<{ columns: unknown; types: Record<string, ColumnType> } | null>(null);
  const [types, typesKey] = useMemo(() => {
    const locked = lockedTypes.current;
    if (server && locked && locked.columns === allColumns) return [locked.types, JSON.stringify(locked.types)] as const;
    const detected = detectColumnTypes(allColumns, data);
    if (server && data.length) lockedTypes.current = { columns: allColumns, types: detected };
    return [detected, JSON.stringify(detected)] as const;
  }, [allColumns, data, server]);
  const typesRef = useRef(types);
  typesRef.current = types;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const prepared = useMemo(() => prepareColumns(allColumns, types, editOverlay), [allColumns, typesKey, editOverlay]);

  // The chevron and selection columns are always first among the start-pinned columns.
  const userPinning = useMemo(() => withoutBuiltIns(columnPinning), [columnPinning]);
  const effectivePinning = useMemo<ColumnPinningState>(() => {
    const own: string[] = [];
    if (detailsOn) own.push(EXPAND_COLUMN_ID);
    if (selectionOn) own.push(SELECT_COLUMN_ID);
    return own.length ? { start: [...own, ...userPinning.start], end: userPinning.end } : userPinning;
  }, [selectionOn, detailsOn, userPinning]);
  const effectivePinningRef = useRef(effectivePinning);
  effectivePinningRef.current = effectivePinning;

  const table = useTable<typeof dataTableFeatures, TData>({
    ...(tableOptions as object),
    ...GRID_TABLE_OPTIONS,
    features: dataTableFeatures,
    columns: prepared as any,
    data,
    getRowId,
    defaultColumn: { cell: DEFAULT_CELL, ...(tableOptions?.defaultColumn as object) },
    state: {
      sorting,
      columnFilters,
      globalFilter,
      columnSizing,
      columnOrder,
      columnPinning: effectivePinning,
      columnVisibility,
      rowSelection,
      pagination,
    },
    enableRowSelection: selectionOn ? (tableOptions?.enableRowSelection ?? true) : false,
    enableMultiRowSelection: selectionMode !== 'single',
    manualPagination: server || !paginated,
    autoResetPageIndex: false,
    // Server mode: the app's query sorts, filters and pages, so the grid's own
    // row models (and their 100,000-row caches) never run.
    ...(server ? { manualSorting: true, manualFiltering: true, rowCount: serverTotal } : {}),
    onSortingChange: (u: Updater<SortingState>) =>
      startTransition(() => {
        setSorting((prev) => functionalUpdate(u, prev) ?? []);
        resetPageWith?.();
      }),
    onColumnFiltersChange: (u: Updater<ColumnFiltersState>) =>
      startTransition(() => {
        setColumnFilters((prev) => functionalUpdate(u, prev) ?? []);
        resetPageWith?.();
      }),
    onGlobalFilterChange: (u: Updater<string>) =>
      startTransition(() => {
        setGlobalFilter((prev) => functionalUpdate(u, prev) ?? '');
        resetPageWith?.();
      }),
    onColumnSizingChange: (u: Updater<ColumnSizingState>) => setColumnSizing((prev) => functionalUpdate(u, prev) ?? {}),
    onColumnOrderChange: (u: Updater<ColumnOrderState>) => setColumnOrder((prev) => functionalUpdate(u, prev) ?? []),
    onColumnPinningChange: (u: Updater<ColumnPinningState>) =>
      setColumnPinning((prev) => withoutBuiltIns(functionalUpdate(u, effectivePinningRef.current) ?? prev)),
    onColumnVisibilityChange: (u: Updater<ColumnVisibilityState>) =>
      setColumnVisibility((prev) => functionalUpdate(u, prev) ?? {}),
    onRowSelectionChange: (u: Updater<RowSelectionState>) => setRowSelection((prev) => functionalUpdate(u, prev) ?? {}),
    onPaginationChange: (u: Updater<PaginationState>) =>
      setPagination((prev) => functionalUpdate(u, prev) ?? DEFAULT_PAGINATION),
    // The grid's private settings for its own row models (see tableOptions.ts).
    ...(gridPrivateOptions(editOverlay) as object),
  });

  const [announcement, setAnnouncement] = useState('');
  const nameOf = useCallback(
    (id: string) => {
      const def = table.getColumn(id)?.columnDef.header;
      return typeof def === 'string' ? def : id;
    },
    [table],
  );

  const editing = useEditing<TData>({
    table,
    overlay: editOverlay,
    editMode,
    getRowId,
    data,
    keepMissingRows: server,
    cellEdits: props.cellEdits,
    initialCellEdits: props.initialCellEdits,
    onCellEditsChange: props.onCellEditsChange,
    onCellEdit: props.onCellEdit,
    onSaveEdits: props.onSaveEdits,
    announce: setAnnouncement,
    nameOf,
  });

  // Build the quick-search text in idle time after data loads, so the first
  // search doesn't pay for it.
  useEffect(
    () => (server ? undefined : startBackgroundSearchBuild(table)),
    [server, table, data, prepared, columnVisibility],
  );

  // Columns in display order: start-pinned, then unpinned, then end-pinned.
  // Rebuilt only when the columns or their layout state change, not on every
  // scroll frame.
  const displayColumns = useMemo(
    () =>
      [
        ...table.getPinnedVisibleLeafColumns('start'),
        ...table.getPinnedVisibleLeafColumns('center'),
        ...table.getPinnedVisibleLeafColumns('end'),
      ] as unknown as AnyColumn[],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [table, prepared, effectivePinning, columnOrder, columnVisibility],
  );
  const colIds = useMemo(() => displayColumns.map((c) => c.id), [displayColumns]);
  // Where each displayed column's cell sits in row.getAllCells(), which
  // follows the column definitions, so rows can be drawn without building a
  // lookup object per row on every frame.
  const cellIndexes = useMemo(() => {
    const at = new Map(table.getAllLeafColumns().map((c, i) => [c.id, i]));
    return colIds.map((id) => at.get(id) ?? -1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [table, prepared, colIds]);

  const headerGroups = table.getHeaderGroups();
  const depth = headerGroups.length;
  const leafHeaders = new Map<string, Header<any, any, unknown>>();
  for (const h of headerGroups.at(-1)?.headers ?? []) leafHeaders.set(h.column.id, h as any);

  const preRows = table.getPrePaginatedRowModel().rows;
  const rows = table.getRowModel().rows;
  const rowIds = useMemo(() => rows.map((r) => r.id), [rows]);
  // Every filtered row, across pages. Without pages that is the same list, so
  // it is not built twice: at 100,000 rows each list costs a sort's worth of time.
  const filteredIds = useMemo(
    () => (preRows === rows ? rowIds : preRows.map((r) => r.id)),
    [preRows, rows, rowIds],
  );
  const filteredIdsRef = useRef(filteredIds);
  filteredIdsRef.current = filteredIds;
  const totalRows = data.length;
  const filteredCount = preRows.length;
  const filtered = columnFilters.length > 0 || globalFilter.trim() !== '';
  /** Rows across every page: the app's total in server mode. */
  const rowTotal = server ? serverTotal : filteredCount;
  const pageCount = paginated ? Math.max(1, Math.ceil(rowTotal / pagination.pageSize)) : 1;
  const pageStart = paginated ? pagination.pageIndex * pagination.pageSize : 0;

  const sizes = DENSITY_SIZES[density];
  const headHeight = sizes.header * depth;
  const containerWidth = useElementWidth(scrollRef);
  /** The visible width inside the grid's border. */
  const viewWidth = Math.max(0, containerWidth - 2);
  const layout = useMemo(
    () =>
      computeColumnLayout(
        displayColumns.map((c) => ({
          id: c.id,
          meta: metaOf(c),
          pin: (c.getIsPinned() || false) as 'start' | 'end' | false,
          fixed: isBuiltInColumn(c.id),
        })),
        columnSizing,
        containerWidth - 2,
        columnBorders,
      ),
    [displayColumns, columnSizing, containerWidth, columnBorders],
  );
  const layoutRef = useRef(layout);
  layoutRef.current = layout;

  const rowSelectionRef = useRef(rowSelection);
  rowSelectionRef.current = rowSelection;
  const editsRef = useRef(editOverlay?.edits ?? NO_EDITS);
  editsRef.current = editOverlay?.edits ?? NO_EDITS;
  useSavedFlash(editing.on ? editing.edits : NO_EDITS, motionCtl, () => gridRef.current?.querySelector<HTMLElement>('.jdt-body'));
  const viewRef = useRef(view);
  viewRef.current = view;
  const exportLimit = props.exportLimit ?? DEFAULT_EXPORT_LIMIT;
  /**
   * Builds the CSV. In server mode every row option but `page` first fetches
   * the pages it needs; `signal` cancels the requests and the build.
   */
  const buildExport = useCallback(
    async (
      options: ExportCsvOptions | undefined,
      run: { signal?: AbortSignal; onProgress?: (done: number, of: number) => void } = {},
    ): Promise<CsvResult> => {
      const which = options?.rows ?? 'view';
      let fetched: FetchedAll | undefined;
      if (server && which !== 'page') {
        if (!fetchRows) throw new Error('Exporting in server mode needs `fetchRows`');
        fetched = await fetchAllRows({
          // Export requests describe their filters exactly as page requests do.
          fetchRows: (v, context) => fetchRows(withFilterTypes(v), context),
          view: viewRef.current,
          rows: which,
          rowSelection: rowSelectionRef.current,
          matching: matchingRef.current,
          rowIdOf: (getRowId ?? positionRowId) as (r: any, i: number) => string,
          limit: exportLimit,
          signal: run.signal ?? new AbortController().signal,
          onProgress: run.onProgress ?? (() => {}),
        });
      }
      const collected = collectExport(
        {
          table,
          displayIds: layoutRef.current.placements.map((p) => p.id),
          edits: editsRef.current,
          rowSelection: rowSelectionRef.current,
          nameOf,
          records: fetched?.records,
        },
        options,
      );
      const csv = await buildCsv({
        rows: collected.rows,
        columns: collected.columns,
        groupRow: collected.groupRow,
        protectFormulas: options?.protectFormulas,
        signal: run.signal,
      });
      return {
        csv,
        rowCount: collected.rows.length,
        unsavedEdits: collected.unsavedEdits,
        rowsLeftOut: fetched?.limited ? fetched.total - collected.rows.length : 0,
      };
    },
    [table, nameOf, server, fetchRows, withFilterTypes, getRowId, exportLimit],
  );
  const getCsv = useCallback((options?: ExportCsvOptions) => buildExport(options), [buildExport]);
  const ariaLabel = props['aria-label'];
  const exportCsv = useCallback(
    async (options?: ExportCsvOptions): Promise<CsvResult> => {
      const result = await getCsv(options);
      downloadCsv(result.csv, options?.fileName ?? defaultFileName(ariaLabel));
      return result;
    },
    [getCsv, ariaLabel],
  );

  const [exporting, setExporting] = useState(false);
  const exportingRef = useRef(false);
  /** The toolbar export's progress or outcome, shown beside the button. */
  const [exportStatus, setExportStatus] = useState<ExportStatus | null>(null);
  const exportAbort = useRef<AbortController | null>(null);
  useEffect(() => () => exportAbort.current?.abort(), []);
  const runExport = useCallback(
    async (rows: ExportRows) => {
      if (exportingRef.current) return;
      exportingRef.current = true;
      setExporting(true);
      const abort = new AbortController();
      exportAbort.current = abort;
      const fetching = server && rows !== 'page';
      setExportStatus(fetching ? { kind: 'exporting', done: 0, of: 0 } : null);
      // Cleared first so a repeat of the same message is still a change the live region announces.
      setAnnouncement('');
      let refocus = false;
      try {
        let lastShown = 0;
        const result = await buildExport(
          { rows },
          {
            signal: abort.signal,
            onProgress: (done, of) => {
              setExportStatus({ kind: 'exporting', done, of });
              // Announce every 10% or so, not every page.
              if (of && (done - lastShown) / of >= 0.1) {
                lastShown = done;
                setAnnouncement(`Exporting ${done.toLocaleString()} of ${of.toLocaleString()} rows`);
              }
            },
          },
        );
        if (abort.signal.aborted) throw abort.signal.reason;
        downloadCsv(result.csv, defaultFileName(ariaLabel));
        const { rowCount, unsavedEdits, rowsLeftOut } = result;
        let what = `Exported ${rowCount.toLocaleString()} ${rowCount === 1 ? 'row' : 'rows'}`;
        if (rowsLeftOut) {
          what = `Exported the first ${rowCount.toLocaleString()} of ${(rowCount + rowsLeftOut).toLocaleString()} rows`;
          setExportStatus({ kind: 'limited', message: what });
        } else setExportStatus(null);
        setAnnouncement(unsavedEdits ? `${what}, including ${changesText(unsavedEdits, 'unsaved')}` : what);
        refocus = fetching;
      } catch (error) {
        if (abort.signal.aborted) {
          setExportStatus(null);
          setAnnouncement('Export cancelled');
        } else {
          const message = error instanceof Error && error.message ? error.message : 'Export failed';
          setExportStatus(fetching ? { kind: 'failed', message, rows } : null);
          // Outside server mode the failure is the app's own export value code, as in 0.3.
          setAnnouncement(fetching ? `Export failed: ${message}` : 'Export failed');
        }
        refocus = fetching;
      } finally {
        exportingRef.current = false;
        exportAbort.current = null;
        setExporting(false);
      }
      // The Cancel button is gone; focus goes back to Export once it is enabled again.
      if (refocus && document.activeElement?.closest('.jdt-export-status')) exportRefocus.current = true;
    },
    [buildExport, server, ariaLabel],
  );
  const exportRefocus = useRef(false);
  useEffect(() => {
    if (exporting || !exportRefocus.current) return;
    exportRefocus.current = false;
    exportButtonRef.current?.focus();
  }, [exporting]);
  const cancelExport = useCallback(() => {
    exportRefocus.current = true;
    exportAbort.current?.abort();
  }, []);

  // --- Row details ------------------------------------------------------
  const canExpandRef = useRef(canExpandRow);
  canExpandRef.current = canExpandRow;
  // Keyed on the core rows, which change only with the data: the table object
  // itself is new on every render, and everything built from canExpand (open
  // rows, their positions and sizes) would be rebuilt on every scroll frame.
  const coreRowsById = detailsOn ? (table.getCoreRowModel().rowsById as Record<string, any>) : NO_ROWS;
  const canExpand = useCallback(
    (id: string) => {
      if (!detailsOn) return false;
      const row = Object.hasOwn(coreRowsById, id) ? coreRowsById[id] : undefined;
      return !!row && (!canExpandRef.current || canExpandRef.current(row.original));
    },
    [coreRowsById, detailsOn],
  );
  // With motion on, a single toggle (never Expand all) records what is on
  // screen, so the rows below can slide from there once the layout is final.
  const [slide, setSlide] = useState<{
    token: number;
    rowId: string;
    opening: boolean;
    /** Rows rendered before the toggle, kept rendered so an opening slide has no gap. */
    pins: readonly number[];
    /** A folding panel's last place, kept on screen until the slide ends. */
    closing: { top: number } | null;
  } | null>(null);
  const slideStart = useRef<{ start: SlideStart; at: number; layoutKey?: string } | null>(null);
  const slideAnimations = useRef<Animation[]>([]);
  const expandedRef = useRef(expanded);
  expandedRef.current = expanded;
  const toggleExpanded = useCallback(
    (id: string) => {
      if (!canExpand(id)) return;
      const body = motionCtl.on && !motionCtl.scrolling() ? gridRef.current?.querySelector<HTMLElement>('.jdt-body') : null;
      if (body) {
        const opening = !isExpanded(expandedRef.current, id);
        const panelRow = opening ? null : panelRowOf(body, id);
        const top = panelRow ? parseFloat(panelRow.style.transform.replace(/^translateY\(/, '')) : NaN;
        slideStart.current = { start: snapshotRows(body, id), at: -1 };
        setSlide((prev) => ({
          token: (prev?.token ?? 0) + 1,
          rowId: id,
          opening,
          pins: virtualRef.current?.rows.getVirtualItems().map((item) => item.index) ?? [],
          closing: !opening && Number.isFinite(top) ? { top } : null,
        }));
      }
      setExpanded((prev) => {
        const next = { ...prev };
        if (isExpanded(next, id)) delete next[id];
        else next[id] = true;
        return next;
      });
    },
    [canExpand, setExpanded, motionCtl],
  );
  const expandAll = useCallback((): number => {
    if (!detailsOn) return 0;
    const { expanded: next, count } = expandAllOf(table.getCoreRowModel().rows as any[], canExpandRef.current);
    setExpanded(next);
    setAnnouncement(`${count.toLocaleString()} rows expanded`);
    return count;
  }, [detailsOn, table, setExpanded]);
  const collapseAll = useCallback(() => {
    setExpanded(EMPTY_EXPANDED);
  }, [setExpanded]);
  const expandApi = useMemo<ExpandApi | null>(
    () =>
      detailsOn
        ? { expanded, toggle: toggleExpanded, canExpand, panelId: (rowId) => `${gridId}-detail-${rowId}` }
        : null,
    [detailsOn, expanded, toggleExpanded, canExpand, gridId],
  );
  // Rows that leave the data close. In server mode a row off this page still exists, so it stays open.
  useEffect(() => {
    if (server || !Object.keys(expanded).length) return;
    const rowsById = table.getCoreRowModel().rowsById as Record<string, unknown>;
    const next = pruneExpanded(expanded, { has: (id) => Object.hasOwn(rowsById, id) });
    if (next !== expanded) setExpanded(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);
  useEffect(() => {
    if (detailsOn && !getRowId) {
      console.warn('[@jxyeverfight/data-table] `renderDetail` needs `getRowId`, so open rows follow records, not positions.');
    }
  }, [detailsOn, getRowId]);

  useImperativeHandle(
    props.ref,
    () => ({
      table: table as any,
      saveEdits: editing.saveEdits,
      discardEdits: editing.discardEdits,
      exportCsv,
      getCsv,
      expandAll,
      collapseAll,
      refresh: serverRows.refresh,
    }),
    [table, editing.saveEdits, editing.discardEdits, exportCsv, getCsv, expandAll, collapseAll, serverRows.refresh],
  );

  const [menu, setMenu] = useState<Menu>(null);
  // A menu that just closed is drawn from `shownMenu`, inert, while it fades out.
  const { shown: shownMenu, closing: menuClosing } = useLingering(menu, motionCtl, { cancelOnScroll: true });
  const shownMenuKey = shownMenu ? `${shownMenu.kind}:${'colId' in shownMenu ? shownMenu.colId : ''}` : '';
  const shownMenuRef = useRef(shownMenu);
  shownMenuRef.current = shownMenu;
  const menuColId = shownMenu && 'colId' in shownMenu ? shownMenu.colId : null;
  const discardButtonRef = useRef<HTMLButtonElement>(null);
  const menuColIndex = menuColId ? colIds.indexOf(menuColId) : -1;

  // --- Selection ---------------------------------------------------------
  const anchorRef = useRef<string | null>(null);
  const canSelect = useCallback(
    (id: string) => {
      const row = (table.getCoreRowModel().rowsById as Record<string, any>)[id];
      return !!row && row.getCanSelect() !== false;
    },
    [table],
  );
  const matchingRef = useRef(matching);
  matchingRef.current = matching;
  /** With every matching row selected, ticking and unticking edit the excluded ids. */
  const setExcluded = useCallback(
    (ids: readonly string[], selected: boolean) =>
      setMatching((prev) => {
        if (!prev) return prev;
        const excluded = new Set(prev.excluded);
        for (const id of ids) {
          if (selected) excluded.delete(id);
          else excluded.add(id);
        }
        return { ...prev, excluded: [...excluded] };
      }),
    [setMatching],
  );
  const toggleRow = useCallback(
    (rowId: string, range: boolean) => {
      if (!canSelect(rowId)) return;
      const all = matchingRef.current;
      if (all) {
        const ids = range ? rangeOf(filteredIdsRef.current, anchorRef.current, rowId).filter(canSelect) : [rowId];
        setExcluded(ids, all.excluded.includes(rowId));
        anchorRef.current = rowId;
        return;
      }
      setRowSelection((prev) => {
        if (selectionMode === 'single') return prev[rowId] ? {} : { [rowId]: true };
        const value = !prev[rowId];
        const ids = range ? rangeOf(filteredIdsRef.current, anchorRef.current, rowId).filter(canSelect) : [rowId];
        return setRows(prev, ids, value);
      });
      anchorRef.current = rowId;
    },
    [selectionMode, canSelect, setRowSelection, setExcluded],
  );
  const toggleAll = useCallback(() => {
    const ids = filteredIdsRef.current.filter(canSelect);
    const all = matchingRef.current;
    if (all) {
      const excluded = new Set(all.excluded);
      setExcluded(ids, ids.some((id) => excluded.has(id)));
      return;
    }
    setRowSelection((prev) => {
      const next = setRows(prev, ids, !allSelected(prev, ids));
      setAnnouncement(`${Object.keys(next).length.toLocaleString()} rows selected`);
      return next;
    });
  }, [canSelect, setRowSelection, setExcluded]);
  // What the checkboxes show. With every matching row selected, a row is
  // selected unless excluded; only the loaded page needs to be spelled out.
  const shownSelection = useMemo<RowSelectionState>(() => {
    if (!matching) return rowSelection;
    const excluded = new Set(matching.excluded);
    const out: RowSelectionState = {};
    for (const id of filteredIds) if (!excluded.has(id)) out[id] = true;
    return out;
  }, [matching, rowSelection, filteredIds]);
  // In server mode the header checkbox speaks for the page alone: other pages'
  // selections are invisible here, so they can't make it read "some".
  const allState = useMemo(() => {
    if (!selectionOn) return 'none';
    if (!server) return allStateOf(rowSelection, filteredIds);
    const on = filteredIds.reduce((n, id) => (shownSelection[id] ? n + 1 : n), 0);
    return on === 0 ? 'none' : on === filteredIds.length ? 'all' : 'some';
  }, [selectionOn, server, rowSelection, shownSelection, filteredIds]);
  const selectionApi = useMemo<SelectionApi | null>(
    () => (selectionOn ? { mode: selectionMode!, selection: shownSelection, toggle: toggleRow, allState, toggleAll } : null),
    [selectionOn, selectionMode, shownSelection, toggleRow, allState, toggleAll],
  );

  // --- Select all matching (server mode) ----------------------------------
  const canMatchAll = server && selectionMode === 'multiple';
  const [matchingNote, setMatchingNote] = useState<string | null>(null);
  const selectAllMatching = useCallback(() => {
    // The total on screen still belongs to the previous query while loading.
    if (rowsLoadingRef.current) return;
    setMatching({ view: { columnFilters, globalFilter }, excluded: [] });
    setAnnouncement(`All ${serverTotal.toLocaleString()} matching rows selected`);
  }, [setMatching, columnFilters, globalFilter, serverTotal]);
  const clearSelection = useCallback(() => {
    setMatching(null);
    setRowSelection(EMPTY_SELECTION);
    setAnnouncement('Selection cleared');
  }, [setMatching, setRowSelection]);
  // A new filter or search matches different rows: the selection of
  // "everything matching" no longer describes them, so it ends. Sorting keeps it.
  const firstViewChange = useRef(true);
  useEffect(() => {
    // A restored selection stands as given; only later changes end it.
    if (firstViewChange.current) {
      firstViewChange.current = false;
      return;
    }
    const all = matchingRef.current;
    if (!all) return;
    if (JSON.stringify(all.view) === JSON.stringify({ columnFilters, globalFilter })) return;
    setMatching(null);
    setRowSelection(EMPTY_SELECTION);
    setMatchingNote('Selection cleared because the filters changed');
    setAnnouncement('Selection of all matching rows cleared because the filters changed');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [columnFilters, globalFilter]);
  useEffect(() => {
    if (!matchingNote) return;
    const timer = setTimeout(() => setMatchingNote(null), MATCHING_NOTE_MS);
    return () => clearTimeout(timer);
  }, [matchingNote]);
  // Rows that leave the data leave the selection. In server mode a row off this page still exists.
  useEffect(() => {
    if (server || !Object.keys(rowSelection).length) return;
    const present = new Set(table.getCoreRowModel().rows.map((r) => r.id));
    const next = pruneSelection(rowSelection, present);
    if (next !== rowSelection) setRowSelection(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);
  useEffect(() => {
    if (selectionOn && !getRowId) {
      console.warn(
        '[@jxyeverfight/data-table] `selectionMode` needs `getRowId`, so the selection follows records, not positions.',
      );
    }
  }, [selectionOn, getRowId]);

  // --- Pagination --------------------------------------------------------
  // A new sort, filter or search starts again on the first page.
  const firstView = useRef(true);
  useEffect(() => {
    if (firstView.current) {
      firstView.current = false;
      return;
    }
    if (paginated) setPageIndex(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sorting, columnFilters, globalFilter]);
  // Fewer rows than before: stay on the last page that exists.
  useEffect(() => {
    // In server mode only a reported total counts, so a restored page survives the first fetch.
    if (paginated && totalKnown && pagination.pageIndex > pageCount - 1) setPageIndex(pageCount - 1);
  }, [paginated, totalKnown, pagination.pageIndex, pageCount, setPageIndex]);
  const firstPage = useRef(true);
  useEffect(() => {
    if (firstPage.current) {
      firstPage.current = false;
      return;
    }
    if (!paginated) return;
    // A new page starts at its first row.
    if (scrollRef.current && scrollRef.current.scrollTop !== 0) {
      motionCtl.markOwnScroll();
      scrollRef.current.scrollTop = 0;
    }
    if (server) announceAfterLoad.current ??= 'page';
    else setAnnouncement(`Page ${pagination.pageIndex + 1} of ${pageCount}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pagination.pageIndex]);

  // --- Focus and virtualization -----------------------------------------
  const scrollHeight = typeof height === 'number' ? height : autoHeight ? maxHeight : DEFAULT_HEIGHT;
  const pageSize = Math.max(1, Math.floor((scrollHeight - headHeight) / sizes.row) - 1);
  const virtualRef = useRef<ReturnType<typeof useGridVirtualizers> | null>(null);
  const isOpen = useCallback((id: string) => detailsOn && isExpanded(expanded, id) && canExpand(id), [detailsOn, expanded, canExpand]);
  const detailSizes = useDetailSizes(detailMaxHeight);
  // With panels a row and its panel are one item, which can be taller than the
  // view; focus brings just the part it lands on into view, a panel top first.
  const scrollRowIntoView = (index: number, part: ScrollPart) => {
    const v = virtualRef.current;
    const scroller = scrollRef.current;
    if (!v) return;
    const item = detailsOn ? v.rows.measurementsCache[index] : undefined;
    if (!item || !scroller) {
      const before = scroller?.scrollTop;
      v.rows.scrollToIndex(index, { align: 'auto' });
      if (scroller && scroller.scrollTop !== before) motionCtl.markOwnScroll();
      return;
    }
    const from = part === 'panel' ? item.start + sizes.row : item.start;
    const to = part === 'panel' ? item.end : item.start + sizes.row;
    const top = scroller.scrollTop + headHeight;
    const bottom = scroller.scrollTop + scroller.clientHeight;
    if (from < top) {
      motionCtl.markOwnScroll();
      scroller.scrollTop = from - headHeight;
    } else if (to > bottom) {
      motionCtl.markOwnScroll();
      scroller.scrollTop = Math.min(to - scroller.clientHeight, from - headHeight);
    }
  };
  const viewKey = useMemo(() => ({}), [sorting, columnFilters, globalFilter, pagination.pageIndex]);
  const focus = useFocusController({
    viewKey,
    gridRef,
    rowIds,
    colIds,
    pageSize,
    scrollToRow: (i, part) => scrollRowIntoView(i, part ?? 'row'),
    hasPanel: isOpen,
    panelsKey: expanded,
    panelFallbackColId: detailsOn ? EXPAND_COLUMN_ID : undefined,
    onEnterCell: (cell) => {
      if (cell.colId !== EXPAND_COLUMN_ID || cell.rowId === null || !canExpand(cell.rowId)) return false;
      toggleExpanded(cell.rowId);
      return true;
    },
    scrollToColumn: (i) => virtualRef.current?.columns.scrollToIndex(i, { align: 'auto' }),
    onHeaderSort: (colId, multi) => {
      const column = table.getColumn(colId);
      if (!column?.getCanSort()) return;
      column.toggleSorting(undefined, multi && column.getCanMultiSort());
    },
    onOpenFilter: (colId) => {
      if (table.getColumn(colId)?.getCanFilter()) setMenu({ kind: 'filter', colId });
    },
    onOpenMenu: (colId) => {
      if (!isBuiltInColumn(colId)) setMenu({ kind: 'column', colId });
    },
    isEditable: (cell: ActiveCell) => cell.rowId !== null && editing.canEdit(cell.rowId, cell.colId),
    onStartEdit: (cell: ActiveCell, typed?: string) => {
      // Rows that are about to be replaced can't be edited.
      if (rowsLoadingRef.current) return false;
      if (cell.rowId === null || !editing.canEdit(cell.rowId, cell.colId)) return false;
      const column = table.getColumn(cell.colId) as AnyColumn | undefined;
      const kind = editorKindOf(editConfigOf(column)!, metaOf(column)?.type ?? 'text');
      if (typed !== undefined && !acceptsTypedKey(kind, typed)) return false;
      // A date input can't start from one typed digit; it opens on the value instead.
      return editing.startEdit(cell.rowId, cell.colId, kind === 'date' ? undefined : typed);
    },
    onSpace: (cell: ActiveCell, shift: boolean) => {
      if (rowsLoadingRef.current) return true;
      if (!selectionOn || cell.colId === PANEL_COLUMN_ID) return false;
      if (cell.rowId === null) {
        if (cell.colId !== SELECT_COLUMN_ID || selectionMode !== 'multiple') return false;
        toggleAll();
        return true;
      }
      toggleRow(cell.rowId, shift);
      return true;
    },
  });

  // --- Editing ----------------------------------------------------------
  const commitEditor = (value: unknown, move: CommitMove): string | null => {
    const open = editing.open;
    if (!open) return null;
    const message = editing.commitEdit(open.rowId, open.colId, value);
    if (message) return message;
    if (move !== 'stay') {
      const r = rowIds.indexOf(open.rowId);
      const c = colIds.indexOf(open.colId);
      const nr = move === 'down' ? Math.min(rowIds.length - 1, r + 1) : move === 'up' ? Math.max(0, r - 1) : r;
      const nc = move === 'right' ? Math.min(colIds.length - 1, c + 1) : move === 'left' ? Math.max(0, c - 1) : c;
      focus.focusCell({ rowId: rowIds[nr] ?? open.rowId, colId: colIds[nc] ?? open.colId });
    }
    return null;
  };
  const cancelEditor = () => {
    editing.cancelEdit();
    focus.focusActive();
  };
  const editorFor = (rowId: string, colId: string, original: unknown) => {
    const open = editing.open;
    if (!open || open.rowId !== rowId || open.colId !== colId) return undefined;
    const column = table.getColumn(colId) as AnyColumn | undefined;
    const config = editConfigOf(column);
    if (!config) return undefined;
    return (
      <CellEditor
        key={`${rowId}:${colId}`}
        config={config}
        type={metaOf(column)?.type ?? 'text'}
        initial={open.initial}
        typed={open.typed}
        row={original}
        columnId={colId}
        label={`Edit ${nameOf(colId)}`}
        onCommit={commitEditor}
        onCancel={cancelEditor}
      />
    );
  };
  // Which displayed columns have editing settings, so cells can show the cue.
  const editConfigs = useMemo(
    () => (editing.on ? colIds.map((id) => editConfigOf(table.getColumn(id))) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [editing.on, table, prepared, colIds],
  );
  // On touch, tapping the cell that already has focus edits.
  const cellAt = (target: EventTarget): { rowId: string; colId: string } | null => {
    if (!ownedBy(target, gridRef.current)) return null;
    const el = (target as HTMLElement).closest?.<HTMLElement>('[data-jdt-cell]');
    if (!el || el.dataset.header === 'true' || el.hasAttribute('data-editing')) return null;
    if (el.dataset.colId === PANEL_COLUMN_ID) return null;
    if ((target as HTMLElement).closest('.jdt-editor')) return null;
    return { rowId: el.dataset.rowId ?? '', colId: el.dataset.colId ?? '' };
  };
  const tapOnActive = useRef(false);
  const onGridDoubleClick = (event: React.MouseEvent) => {
    const at = cellAt(event.target);
    if (at && editing.startEdit(at.rowId, at.colId)) event.preventDefault();
  };
  const onGridPointerDown = (event: React.PointerEvent) => {
    const el = (event.target as HTMLElement).closest?.('[data-jdt-cell]');
    tapOnActive.current = event.pointerType === 'touch' && !!el?.hasAttribute('data-active');
  };
  const onGridPointerUp = (event: React.PointerEvent) => {
    if (event.pointerType !== 'touch' || !tapOnActive.current) return;
    tapOnActive.current = false;
    const at = cellAt(event.target);
    if (at) editing.startEdit(at.rowId, at.colId);
  };

  const pinnedIndexes = useMemo(() => layout.placements.flatMap((p, i) => (p.pin ? [i] : [])), [layout]);
  const focusPin = focus.rowIndex >= 0 ? [focus.rowIndex] : [];
  const virtual = useGridVirtualizers({
    scrollRef,
    rowCount: rows.length,
    rowHeight: sizes.row,
    headerHeight: headHeight,
    columnWidths: layout.widths,
    pinnedRows: slide ? [...focusPin, ...slide.pins] : focusPin,
    pinnedColumns: [...pinnedIndexes, focus.colIndex, menuColIndex].filter((i) => i >= 0),
    details: detailsOn
      ? { rowIds, sizeOf: (i: number) => sizes.row + (isOpen(rowIds[i]) ? detailSizes.heightOf(rowIds[i]) : 0) }
      : undefined,
  });
  virtualRef.current = virtual;

  // Start the slide once the toggle's layout is committed. The new layout can
  // take a few commits to settle (the virtualizer applies the panel's size,
  // then the panel is measured), so while it settles the slide restarts from
  // the same starting snapshot whenever the body's layout changed.
  useLayoutEffect(() => {
    const pending = slideStart.current;
    if (!slide || !pending) return;
    const body = gridRef.current?.querySelector<HTMLElement>('.jdt-body');
    if (!body) return;
    const now = performance.now();
    if (pending.at < 0) pending.at = now;
    else if (now - pending.at > 50) return;
    const layoutKey = `${body.style.height}|${panelRowOf(body, slide.rowId)?.style.transform ?? ''}`;
    if (layoutKey === pending.layoutKey) return;
    pending.layoutKey = layoutKey;
    slideAnimations.current = slideRows(
      body,
      pending.start,
      slide.rowId,
      slide.opening,
      duration(PANEL_MS, rootRef.current),
      slideAnimations.current,
    ).map(motionCtl.track);
  });
  useEffect(() => {
    if (!slide) return;
    const end = () => {
      slideStart.current = null;
      setSlide(null);
    };
    if (!motionCtl.on) {
      end();
      return;
    }
    const timer = setTimeout(end, duration(PANEL_MS, rootRef.current));
    const stop = motionCtl.onUserScroll(end);
    return () => {
      clearTimeout(timer);
      stop();
    };
  }, [slide, motionCtl]);

  // Tell the virtualizer about each row whose size changed: opened, closed or
  // measured. Its resize keeps the rows on screen in place when the change is
  // above them. Many at once (Expand all) lay everything out again instead.
  const appliedSizes = useRef(new Map<string, number>());
  const rowIndexById = useMemo(() => {
    if (!detailsOn) return null;
    const m = new Map<string, number>();
    rowIds.forEach((id, i) => m.set(id, i));
    return m;
  }, [detailsOn, rowIds]);
  useLayoutEffect(() => {
    if (!rowIndexById) return;
    detailSizes.forget((id) => isExpanded(expanded, id));
    const applied = appliedSizes.current;
    const want = new Map<string, number>();
    for (const id of Object.keys(expanded)) {
      if (rowIndexById.has(id) && isOpen(id)) want.set(id, sizes.row + detailSizes.heightOf(id));
    }
    const changes: [number, number][] = [];
    for (const [id, size] of want) if (applied.get(id) !== size) changes.push([rowIndexById.get(id)!, size]);
    for (const id of applied.keys()) {
      if (want.has(id)) continue;
      const i = rowIndexById.get(id);
      // A closed row out of view keeps its entry until it is back, so its old size is undone then.
      if (i === undefined) want.set(id, applied.get(id)!);
      else changes.push([i, sizes.row]);
    }
    if (changes.length > 200) virtual.rows.measure();
    else for (const [i, size] of changes) virtual.rows.resizeItem(i, size);
    appliedSizes.current = want;
    // Only when a size can have changed, not on every scroll frame.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rowIndexById, expanded, isOpen, detailSizes.version, sizes.row]);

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
    // In server mode the count is known only once that view's rows arrive.
    if (server) announceAfterLoad.current = 'filter';
    else setAnnouncement(`${filteredCount.toLocaleString()} of ${totalRows.toLocaleString()} rows shown`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [columnFilters, globalFilter]);

  // Say when rows are loading, then what arrived.
  const announceAfterLoad = useRef<'filter' | 'page' | null>(null);
  const wasLoading = useRef(false);
  const retryRef = useRef<HTMLButtonElement>(null);
  const retryFocused = useRef(false);
  useEffect(() => {
    if (rowsLoading) {
      if (!wasLoading.current) setAnnouncement('Loading rows');
      wasLoading.current = true;
      return;
    }
    if (!wasLoading.current) return;
    wasLoading.current = false;
    if (serverError) {
      announceAfterLoad.current = null;
      // Retry failed again: focus that the old button took with it goes to
      // the new one, and a later load the user didn't start from Retry
      // leaves focus where it is.
      if (retryFocused.current) {
        retryFocused.current = false;
        requestAnimationFrame(() => {
          const lost = !document.activeElement || document.activeElement === document.body;
          if (lost) retryRef.current?.focus();
        });
      }
      return;
    }
    const kind = announceAfterLoad.current;
    announceAfterLoad.current = null;
    if (!server) {
      setAnnouncement(paginated ? `Page ${pagination.pageIndex + 1} of ${pageCount}, ${rows.length.toLocaleString()} rows` : `${filteredCount.toLocaleString()} rows`);
      return;
    }
    if (kind === 'filter') setAnnouncement(`${serverTotal.toLocaleString()} matching rows`);
    else setAnnouncement(`Page ${pagination.pageIndex + 1} of ${pageCount}, ${rows.length.toLocaleString()} rows`);
    // Retry was pressed: the bar has gone, so focus goes back to the grid.
    if (retryFocused.current) {
      retryFocused.current = false;
      focus.focusActive();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [server, rowsLoading, serverError]);
  const retry = fetchRows
    ? () => {
        retryFocused.current = document.activeElement === retryRef.current;
        serverRows.refresh();
      }
    : undefined;

  // Bumped on Clear all so the toolbar drops a search still waiting to commit.
  const [clearCount, setClearCount] = useState(0);
  const clearAll = useCallback(() => {
    setClearCount((n) => n + 1);
    table.setColumnFilters([]);
    table.setGlobalFilter('');
  }, [table]);

  // --- Column tools -----------------------------------------------------
  /** User widths, or every current width when the user has set none, so nothing jumps. */
  const frozenSizing = useCallback((prev: ColumnSizingState): ColumnSizingState => {
    if (Object.keys(prev).length) return prev;
    const frozen: ColumnSizingState = {};
    for (const p of layoutRef.current.placements) if (!isBuiltInColumn(p.id)) frozen[p.id] = p.width;
    return frozen;
  }, []);
  const setWidth = useCallback(
    (colId: string, width: number) => {
      const meta = metaOf(table.getColumn(colId) as AnyColumn | undefined);
      setColumnSizing((prev) => ({ ...frozenSizing(prev), [colId]: clampWidth(meta, width) }));
    },
    [table, frozenSizing, setColumnSizing],
  );
  const canResize = (column: AnyColumn) =>
    enableColumnResizing && !isBuiltInColumn(column.id) && metaOf(column)?.resizable !== false;
  const canReorder = (column: AnyColumn | undefined) =>
    !!column && enableColumnReordering && !isBuiltInColumn(column.id) && metaOf(column)?.reorderable !== false;

  const [resizing, setResizing] = useState<string | null>(null);
  const startResize = (colId: string, event: ReactPointerEvent<HTMLElement>) => {
    const handle = event.currentTarget;
    try {
      handle.setPointerCapture(event.pointerId);
    } catch {
      // The pointer is already gone; the move and up listeners still end the resize.
    }
    const startWidth = layoutRef.current.widths[colIds.indexOf(colId)] ?? 0;
    const startX = event.clientX;
    let lastX = startX;
    let frame = 0;
    setResizing(colId);
    const apply = () => {
      frame = 0;
      setWidth(colId, startWidth + (lastX - startX));
    };
    const onMove = (e: PointerEvent) => {
      lastX = e.clientX;
      if (!frame) frame = requestAnimationFrame(apply);
    };
    const onEnd = () => {
      handle.removeEventListener('pointermove', onMove);
      handle.removeEventListener('pointerup', onEnd);
      handle.removeEventListener('pointercancel', onEnd);
      if (frame) cancelAnimationFrame(frame);
      if (lastX !== startX) apply();
      setResizing(null);
    };
    handle.addEventListener('pointermove', onMove);
    handle.addEventListener('pointerup', onEnd);
    handle.addEventListener('pointercancel', onEnd);
  };
  const autosize = (colId: string) => {
    const grid = gridRef.current;
    const need = grid ? measureColumn(grid, colId) : 0;
    if (need > 0) setWidth(colId, need);
  };

  /** Every leaf column id in the current order, hidden ones included. */
  const fullOrder = (): string[] => {
    const defined = table.getAllLeafColumns().map((c) => c.id);
    if (!columnOrder.length) return defined;
    const known = new Set(defined);
    const listed = columnOrder.filter((id) => known.has(id));
    const listedSet = new Set(listed);
    return [...listed, ...defined.filter((id) => !listedSet.has(id))];
  };
  /** The displayed columns that share a pin zone with `colId`, in display order. */
  const zoneOf = (colId: string): string[] => {
    const pin = layout.placements.find((p) => p.id === colId)?.pin ?? false;
    return layout.placements.filter((p) => p.pin === pin && !isBuiltInColumn(p.id)).map((p) => p.id);
  };

  const [drag, setDrag] = useState<{ id: string; x: number } | null>(null);
  const suppressClick = useRef(false);
  const startDrag = (colId: string, event: ReactPointerEvent<HTMLElement>) => {
    if (event.button !== 0) return;
    const startX = event.clientX;
    const head = headRef.current;
    const zone = zoneOf(colId);
    let active = false;
    // Where the column will land: before `beforeId`, or after `afterId` at the zone's end.
    let beforeId: string | null = null;
    let afterId: string | null = null;
    const onMove = (e: PointerEvent) => {
      if (!active && Math.abs(e.clientX - startX) < DRAG_THRESHOLD) return;
      active = true;
      const cells = zone
        .map((id) => head?.querySelector<HTMLElement>(`[data-header="true"][data-col-id="${CSS.escape(id)}"]`))
        .filter((el): el is HTMLElement => !!el);
      if (!cells.length || !head) return;
      const headLeft = head.getBoundingClientRect().left;
      const hit = cells.find((cell) => {
        const r = cell.getBoundingClientRect();
        return e.clientX < r.left + r.width / 2;
      });
      if (hit) {
        beforeId = hit.dataset.colId!;
        afterId = null;
        setDrag({ id: colId, x: hit.getBoundingClientRect().left - headLeft });
      } else {
        const last = cells[cells.length - 1];
        beforeId = null;
        afterId = last.dataset.colId!;
        setDrag({ id: colId, x: last.getBoundingClientRect().right - headLeft });
      }
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      if (!active) return;
      // The click that ends a drag must not also sort.
      suppressClick.current = true;
      setTimeout(() => (suppressClick.current = false), 0);
      setDrag(null);
      const order = fullOrder();
      const next = beforeId ? moveColumn(order, colId, beforeId) : afterId ? moveColumnAfter(order, colId, afterId) : order;
      if (next.join('\u0000') !== order.join('\u0000')) {
        setColumnOrder(next);
        setAnnouncement(`${nameOf(colId)} moved`);
      }
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const visibleCount = displayColumns.filter((c) => !isBuiltInColumn(c.id)).length;
  const menuStateFor = (colId: string): ColumnMenuState | null => {
    const column = table.getColumn(colId) as AnyColumn | undefined;
    if (!column) return null;
    const zone = zoneOf(colId);
    const at = zone.indexOf(colId);
    const reorder = canReorder(column);
    const movable = (id: string | undefined) => !!id && canReorder(table.getColumn(id) as AnyColumn | undefined);
    return {
      canSort: column.getCanSort(),
      sorted: column.getIsSorted(),
      canPin: column.getCanPin(),
      pinned: (column.getIsPinned() || false) as 'start' | 'end' | false,
      canMoveLeft: reorder && at > 0 && movable(zone[at - 1]),
      canMoveRight: reorder && at >= 0 && at < zone.length - 1 && movable(zone[at + 1]),
      canResize: canResize(column),
      canHide: column.getCanHide() && visibleCount > 1,
    };
  };

  const closeMenu = useCallback(
    (returnFocus: boolean) => {
      const current = menu;
      setMenu(null);
      if (!returnFocus || !current) return;
      if (current.kind === 'columns') columnsButtonRef.current?.focus();
      else if (current.kind === 'discard') discardButtonRef.current?.focus();
      else if (current.kind === 'export') exportButtonRef.current?.focus();
      else focus.focusCell({ rowId: null, colId: current.colId });
    },
    [menu, focus],
  );

  const runColumnAction = (colId: string, action: ColumnAction) => {
    const column = table.getColumn(colId);
    if (!column) return;
    const name = nameOf(colId);
    const width = layout.widths[colIds.indexOf(colId)] ?? 0;
    const zone = zoneOf(colId);
    const at = zone.indexOf(colId);
    let keepOpen = false;
    switch (action) {
      case 'sortAsc':
        column.toggleSorting(false, false);
        break;
      case 'sortDesc':
        column.toggleSorting(true, false);
        break;
      case 'clearSort':
        column.clearSorting();
        break;
      case 'pinStart':
      case 'pinEnd':
      case 'unpin':
        setColumnPinning((prev) => {
          const p = withoutBuiltIns(prev);
          const start = p.start.filter((x) => x !== colId);
          const end = p.end.filter((x) => x !== colId);
          if (action === 'pinStart') start.push(colId);
          if (action === 'pinEnd') end.unshift(colId);
          return { start, end };
        });
        setAnnouncement(
          action === 'unpin' ? `${name} unpinned` : `${name} pinned to the ${action === 'pinStart' ? 'left' : 'right'}`,
        );
        break;
      case 'moveLeft':
      case 'moveRight': {
        keepOpen = true;
        const order = fullOrder();
        setColumnOrder(
          action === 'moveLeft' ? moveColumn(order, colId, zone[at - 1]) : moveColumnAfter(order, colId, zone[at + 1]),
        );
        setAnnouncement(`${name} moved to position ${action === 'moveLeft' ? at : at + 2} of ${zone.length}`);
        break;
      }
      case 'wider':
      case 'narrower': {
        keepOpen = true;
        const target = clampWidth(metaOf(column as AnyColumn), width + (action === 'wider' ? WIDTH_STEP : -WIDTH_STEP));
        setWidth(colId, target);
        setAnnouncement(`${name} width ${target} pixels`);
        break;
      }
      case 'autosize':
        autosize(colId);
        break;
      case 'hide':
        setColumnVisibility((prev) => ({ ...prev, [colId]: false }));
        setAnnouncement(`${name} hidden`);
        break;
      case 'reset':
        setColumnSizing({});
        setColumnOrder([]);
        setColumnPinning({ start: [], end: [] });
        setColumnVisibility({});
        setAnnouncement('Columns reset');
        break;
    }
    // A hidden column's header is gone, so focus stays where the grid puts it.
    if (!keepOpen) closeMenu(action !== 'hide');
  };

  // Built only while the Columns list is open, not on every scroll frame.
  const chooserColumns =
    shownMenu?.kind === 'columns'
      ? fullOrder()
          .filter((id) => !isBuiltInColumn(id))
          .map((id) => {
            const column = table.getColumn(id)!;
            return { id, label: nameOf(id), visible: column.getIsVisible(), canHide: column.getCanHide() };
          })
      : [];
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const columnsButton = useMemo(() => table.getAllLeafColumns().some((c) => !isBuiltInColumn(c.id) && c.getCanHide()), [table, prepared]);

  // Keyed on which menu is shown, not on the state object, so a closing menu
  // and the same menu opened again keep one anchor and one popover.
  const getMenuAnchor = useCallback(() => {
    const shown = shownMenuRef.current;
    if (!shown) return null;
    if (shown.kind === 'columns') return columnsButtonRef.current;
    if (shown.kind === 'discard') return discardButtonRef.current;
    if (shown.kind === 'export') return exportButtonRef.current;
    return (
      gridRef.current?.querySelector<HTMLElement>(`[data-header="true"][data-col-id="${CSS.escape(shown.colId)}"]`) ?? null
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shownMenuKey]);

  const rootStyle = useMemo(() => {
    const style: Record<string, string | number> = {
      '--jdt-row-height': `${sizes.row}px`,
      '--jdt-header-height': `${sizes.header}px`,
    };
    if (accentColor) style['--jdt-accent'] = accentColor;
    for (const [key, value] of Object.entries(theme ?? {})) {
      const name = THEME_VARS[key as keyof DataTableTheme];
      if (name && value != null && value !== '') style[name] = value;
    }
    return { ...style, ...props.style } as CSSProperties;
  }, [sizes, accentColor, theme, props.style]);

  const virtualRows = virtual.rows.getVirtualItems();
  const positionById = useMemo(() => {
    if (!detailsOn) return null;
    // Without pages the filtered rows are the rows shown, already indexed.
    if (filteredIds === rowIds) return rowIndexById;
    const m = new Map<string, number>();
    filteredIds.forEach((id, i) => m.set(id, i));
    return m;
  }, [detailsOn, filteredIds, rowIds, rowIndexById]);
  const openRowPositions = useMemo(
    () => (positionById ? openPositions(Object.keys(expanded), positionById, isOpen) : NO_POSITIONS),
    [positionById, expanded, isOpen],
  );
  const rowIndexOf = (index: number) => {
    const position = pageStart + index;
    return depth + position + countBefore(openRowPositions, position) + 1;
  };
  const shownPanels = new Map<string, (typeof virtualRows)[number]>();
  if (detailsOn) for (const vr of virtualRows) {
    const id = rowIds[vr.index];
    if (id !== undefined && isOpen(id)) shownPanels.set(id, vr);
  }
  // The rendered content of each kept panel, reused while its record and
  // renderDetail stay the same, so scroll frames don't render it again.
  const detailCache = useRef(new Map<string, { original: unknown; render: unknown; node: ReactNode }>());
  const detailContent = (id: string, original: TData): ReactNode => {
    const hit = detailCache.current.get(id);
    if (hit && hit.original === original && hit.render === renderDetail) return hit.node;
    const node = renderDetail!(original);
    detailCache.current.set(id, { original, render: renderDetail, node });
    return node;
  };
  const keptOpen = detailsOn ? detailSizes.keep([...shownPanels.keys()], detailKeepAlive, isOpen) : NO_IDS;
  const foldingId = slide?.closing && !isOpen(slide.rowId) ? slide.rowId : null;
  const keptPanels = foldingId && !keptOpen.includes(foldingId) ? [...keptOpen, foldingId] : keptOpen;
  if (detailCache.current.size > keptPanels.length) {
    const kept = new Set(keptPanels);
    for (const id of detailCache.current.keys()) if (!kept.has(id)) detailCache.current.delete(id);
  }
  const firstDataColId = colIds.find((id) => !isBuiltInColumn(id));
  const panelLabelOf = (row: any): string => {
    const value = firstDataColId ? row.getValue(firstDataColId) : undefined;
    return value == null || value === '' ? 'row' : String(value);
  };
  const virtualCols = virtual.columns.getVirtualItems();
  const tableMeta = (tableOptions as { meta?: unknown } | undefined)?.meta;
  const firstCol = virtualCols.length ? virtualCols[0].index : 0;
  const lastCol = virtualCols.length ? virtualCols[virtualCols.length - 1].index : -1;
  const activeRowId = focus.active?.rowId;
  const activeColId = focus.active?.colId;

  const filterCol = shownMenu?.kind === 'filter' ? (table.getColumn(shownMenu.colId) as AnyColumn | undefined) : undefined;
  const filterMeta = metaOf(filterCol);
  const menuValues = useMemo(
    () =>
      filterCol && filterMeta?.filter === 'checklist' && !server
        ? distinctValues(table.getCoreRowModel().rows as any, filterCol.id, filterMeta.type ?? 'text')
        : [],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filterCol, filterMeta, data],
  );
  const columnMenuState = shownMenu?.kind === 'column' ? menuStateFor(shownMenu.colId) : null;

  /**
   * Before the first rows: a server grid's first page (placeholders or the
   * error), or rows passed in that are still loading.
   */
  const firstLoad = server ? !!fetchRows && !serverRows.loaded : rowsLoading && data.length === 0;
  const noRows = !firstLoad && !rowsLoading && (server ? rowTotal === 0 : filteredCount === 0);
  // In the browser an empty data set is "empty" even with filters on.
  const nothingAtAll = server ? !filtered : totalRows === 0;
  const emptyKind = !noRows ? null : nothingAtAll ? 'empty' : 'no-match';
  const selectedCount = !selectionOn
    ? 0
    : matching
      ? Math.max(0, serverTotal - matching.excluded.length)
      : Object.keys(rowSelection).length;
  const pageAllSelected = allState === 'all' && filteredIds.length > 0;
  const showMatchingBar =
    canMatchAll && (!!matching || !!matchingNote || (pageAllSelected && serverTotal > filteredIds.length));

  // Group header rows: one per level above the leaf headers. Columns outside
  // any group get no cell (TanStack's placeholders). A group whose columns sit
  // in different pin zones, or that a hidden or moved column splits, shows as
  // one labelled piece per unbroken run. A piece renders when it is pinned or
  // overlaps the rendered columns.
  const groupRows = headerGroups.slice(0, -1).map((group) =>
    group.headers.flatMap((h) => {
      if ((h as any).isPlaceholder) return [];
      const leaves = (h as any).getLeafHeaders().filter((l: any) => !l.subHeaders.length);
      const indexes: number[] = leaves
        .map((l: any) => colIds.indexOf(l.column.id))
        .filter((i: number) => i >= 0)
        .sort((x: number, y: number) => x - y);
      const pieces: Array<{ key: string; header: any; start: number; span: number; pin: 'start' | 'end' | false; line: boolean; offset: number }> = [];
      let runStart = -1;
      for (let k = 0; k < indexes.length; k++) {
        const i = indexes[k];
        if (runStart < 0) runStart = i;
        const next = indexes[k + 1];
        const pin = layout.placements[i].pin;
        if (next === i + 1 && layout.placements[next].pin === pin) continue;
        const first = layout.placements[runStart];
        if (pin || (i >= firstCol && runStart <= lastCol)) {
          pieces.push({
            key: `${h.id}:${runStart}`,
            header: h,
            start: runStart,
            span: i - runStart + 1,
            pin,
            line: layout.placements[i].line,
            offset: pin === 'start' ? first.offset : pin === 'end' ? layout.placements[i].offset : 0,
          });
        }
        runStart = -1;
      }
      return pieces;
    }),
  );

  const slotInfo: DataTableFooterInfo = {
    matchingRows: server ? serverTotal : filteredCount,
    totalRows: server ? undefined : totalRows,
    selectedRows: selectedCount,
    loading: rowsLoading,
  };
  const resolveSlot = (slot: DataTableSlot) => (typeof slot === 'function' ? slot(slotInfo) : slot);
  const toolbarEnd = props.toolbarEnd === undefined ? undefined : resolveSlot(props.toolbarEnd);
  /** A footer puts the rows and a bottom bar (footer, then the pager) inside one border. */
  const framed = props.footer !== undefined;
  const pager = paginated ? (
    <Pager
      pageIndex={pagination.pageIndex}
      pageSize={pagination.pageSize}
      pageCount={pageCount}
      rowCount={rowTotal}
      pageSizeOptions={pageSizeOptions}
      gridId={gridId}
      inFooter={framed}
      onPage={setPageIndex}
      onPageSize={(size) => setPagination({ pageIndex: 0, pageSize: size })}
    />
  ) : null;

  return (
    <MotionContext.Provider value={motionCtl}>
    <div
      className={props.className ? `jdt-root ${props.className}` : 'jdt-root'}
      ref={rootRef}
      data-density={density}
      data-radius={radius}
      data-motion={motionOn ? '' : undefined}
      data-color-scheme={colorScheme}
      data-resizing={resizing ? '' : undefined}
      data-loading={rowsLoading ? '' : undefined}
      style={rootStyle}
    >
      {toolbar || toolbarEnd !== undefined ? (
        <Toolbar
          builtIns={toolbar}
          appControls={toolbarEnd}
          gridLabel={props['aria-label']}
          search={globalFilter}
          onSearch={(value) => table.setGlobalFilter(value)}
          placeholder={searchPlaceholder}
          searchDelay={props.searchDelay ?? (server ? SERVER_SEARCH_DELAY_MS : undefined)}
          filtered={filtered}
          shownRows={server ? serverTotal : filteredCount}
          totalRows={server ? undefined : totalRows}
          onClearAll={clearAll}
          gridId={gridId}
          resetKey={clearCount}
          columnsButton={columnsButton}
          columnsOpen={menu?.kind === 'columns'}
          columnsButtonRef={columnsButtonRef}
          onToggleColumns={() => setMenu((m) => (m?.kind === 'columns' ? null : { kind: 'columns' }))}
          selectedNote={selectedCount ? `${selectedCount.toLocaleString()} selected` : undefined}
          edits={
            editMode === 'save-button' && editToolbar && (editing.unsavedCount > 0 || editing.saving)
              ? {
                  count: editing.unsavedCount,
                  saving: editing.saving,
                  onSave: () => void editing.saveEdits(),
                  onDiscard: () => setMenu((m) => (m?.kind === 'discard' ? null : { kind: 'discard' })),
                  discardOpen: menu?.kind === 'discard',
                  discardButtonRef,
                }
              : undefined
          }
          exporter={
            exportButton && (!server || fetchRows)
              ? {
                  status: exportStatus,
                  onCancel: cancelExport,
                  onRetry: (rows) => void runExport(rows),
                  onDismiss: () => setExportStatus(null),
                  busy: exporting,
                  hasMenu: selectedCount > 0,
                  open: menu?.kind === 'export',
                  buttonRef: exportButtonRef,
                  onClick: () => {
                    if (selectedCount > 0) setMenu((m) => (m?.kind === 'export' ? null : { kind: 'export' }));
                    else void runExport('view');
                  },
                }
              : undefined
          }
        />
      ) : null}
      {showMatchingBar ? (
        <div className="jdt-select-bar">
          {matching ? (
            <>
              <span>
                All {serverTotal.toLocaleString()} matching rows selected
                {matching.excluded.length ? `, ${matching.excluded.length.toLocaleString()} excluded` : ''}
              </span>
              <button type="button" className="jdt-button" data-variant="subtle" onClick={clearSelection}>
                Clear selection
              </button>
            </>
          ) : matchingNote ? (
            <span>{matchingNote}</span>
          ) : (
            <>
              <span>All {filteredIds.length.toLocaleString()} rows on this page are selected.</span>
              <button
                type="button"
                className="jdt-button"
                data-variant="subtle"
                disabled={rowsLoading}
                onClick={selectAllMatching}
              >
                Select all {serverTotal.toLocaleString()} matching rows
              </button>
            </>
          )}
        </div>
      ) : null}
      <ExpandContext.Provider value={expandApi}>
      <SelectionContext.Provider value={selectionApi}>
        <Frame on={framed} bar={framed ? <div className="jdt-footer"><div className="jdt-footer-start">{resolveSlot(props.footer)}</div>{pager}</div> : null}>
        <div
          ref={scrollRef}
          className="jdt-scroll"
          data-framed={framed ? '' : undefined}
          style={autoHeight ? { height: 'auto', maxHeight } : { height }}
        >
          {server || rowsLoading ? (
            <LoadBar
              loading={rowsLoading}
              error={firstLoad ? null : serverError}
              onRetry={retry}
              retryRef={retryRef}
              top={headHeight}
              width={viewWidth}
            />
          ) : null}
          <div
            ref={gridRef}
            id={gridId}
            role="grid"
            className="jdt-grid"
            aria-label={props['aria-label']}
            aria-rowcount={rowTotal + depth + openRowPositions.length}
            aria-busy={rowsLoading || undefined}
            aria-colcount={colIds.length}
            aria-multiselectable={selectionMode === 'multiple' || undefined}
            style={{ width: layout.totalWidth, ['--jdt-template' as any]: layout.template }}
            onKeyDown={focus.onKeyDown}
            onFocus={focus.onFocus}
            onMouseDown={focus.onMouseDown}
            onDoubleClick={editing.on ? onGridDoubleClick : undefined}
            onPointerDown={editing.on ? onGridPointerDown : undefined}
            onPointerUp={editing.on ? onGridPointerUp : undefined}
          >
            <div ref={headRef} role="rowgroup" className="jdt-head">
              {groupRows.map((cells, level) => (
                <div
                  key={`group-${level}`}
                  role="row"
                  className="jdt-header-row jdt-group-row"
                  aria-rowindex={level + 1}
                  style={{ width: layout.totalWidth }}
                >
                  {cells.map(({ key, ...c }) => (
                    <GroupHeaderCell key={key} {...c} />
                  ))}
                </div>
              ))}
              <div role="row" className="jdt-header-row" aria-rowindex={depth} style={{ width: layout.totalWidth }}>
                {virtualCols.map((vc) => {
                  const colId = colIds[vc.index];
                  const header = colId ? leafHeaders.get(colId) : undefined;
                  const placement = layout.placements[vc.index] as ColumnPlacement | undefined;
                  if (!header || !placement) return null;
                  const column = header.column as unknown as AnyColumn;
                  const sortIndex = column.getSortIndex();
                  return (
                    <HeaderCell
                      key={header.id}
                      header={header}
                      colIndex={vc.index}
                      placement={placement}
                      isActive={activeRowId === null && activeColId === column.id}
                      sortDirection={column.getIsSorted()}
                      sortPosition={sorting.length > 1 && sortIndex >= 0 ? sortIndex + 1 : 0}
                      isFiltered={column.getIsFiltered()}
                      filterOpen={menu?.kind === 'filter' && menu.colId === column.id}
                      menuOpen={menu?.kind === 'column' && menu.colId === column.id}
                      showMenu={!isBuiltInColumn(column.id)}
                      canResize={canResize(column)}
                      canReorder={canReorder(column)}
                      dragging={drag?.id === column.id}
                      onSort={(multi) => {
                        if (suppressClick.current) return;
                        column.toggleSorting(undefined, multi && column.getCanMultiSort());
                      }}
                      onOpenFilter={() =>
                        setMenu((m) =>
                          m?.kind === 'filter' && m.colId === column.id ? null : { kind: 'filter', colId: column.id },
                        )
                      }
                      onOpenMenu={() =>
                        setMenu((m) =>
                          m?.kind === 'column' && m.colId === column.id ? null : { kind: 'column', colId: column.id },
                        )
                      }
                      onResizeStart={(e) => startResize(column.id, e)}
                      onAutosize={() => autosize(column.id)}
                      onDragStart={(e) => startDrag(column.id, e)}
                    />
                  );
                })}
              </div>
              {drag ? <div className="jdt-drop-indicator" style={{ left: drag.x }} aria-hidden="true" /> : null}
            </div>
            <div
              role="rowgroup"
              className="jdt-body"
              style={{ height: Math.max(0, virtual.rows.getTotalSize() - headHeight) }}
            >
              {virtualRows.map((vr) => {
                const row = rows[vr.index];
                if (!row) return null;
                const cells = row.getAllCells() as any[];
                const isActiveRow = activeRowId === row.id;
                const selected = selectionOn ? !!shownSelection[row.id] : undefined;
                const rowEdits = editing.on ? editing.edits[row.id] : undefined;
                return (
                  <div
                    key={row.id}
                    role="row"
                    className="jdt-row"
                    aria-rowindex={rowIndexOf(vr.index)}
                    aria-selected={selected}
                    data-selected={selected || undefined}
                    data-stripe={striped && vr.index % 2 === 1 ? '' : undefined}
                    style={{ transform: `translateY(${vr.start - headHeight}px)`, width: layout.totalWidth }}
                  >
                    {virtualCols.map((vc) => {
                      const colId = colIds[vc.index];
                      const cell = cells[cellIndexes[vc.index]];
                      const placement = layout.placements[vc.index];
                      if (!cell || !placement) return null;
                      const config = editConfigs?.[vc.index];
                      return (
                        <Cell
                          edit={rowEdits?.[colId]}
                          editable={isCellEditable(config, row.original)}
                          editor={editing.open ? editorFor(row.id, colId, row.original) : undefined}
                          key={cell.id}
                          cell={cell}
                          rowId={row.id}
                          rowIndex={vr.index}
                          colIndex={vc.index}
                          placement={placement}
                          isActive={isActiveRow && activeColId === colId}
                          original={row.original}
                          meta={tableMeta}
                        />
                      );
                    })}
                  </div>
                );
              })}
              {detailsOn
                ? keptPanels.map((id) => {
                    const vr = shownPanels.get(id);
                    const row = vr ? rows[vr.index] : coreRowsById[id];
                    if (!row) return null;
                    const folding = id === foldingId;
                    return (
                      <DetailPanel
                        key={id}
                        id={`${gridId}-detail-${id}`}
                        rowId={id}
                        top={vr ? vr.start - headHeight + sizes.row : folding ? slide!.closing!.top : 0}
                        folding={folding}
                        stripWidth={layout.totalWidth}
                        viewWidth={viewWidth}
                        maxHeight={detailMaxHeight}
                        hidden={!vr && !folding}
                        isActive={activeRowId === id && activeColId === PANEL_COLUMN_ID}
                        rowIndex={vr ? rowIndexOf(vr.index) + 1 : 0}
                        colCount={colIds.length}
                        label={`Details for ${panelLabelOf(row)}`}
                        onSize={detailSizes.report}
                      >
                        {detailContent(id, row.original)}
                      </DetailPanel>
                    );
                  })
                : null}
            </div>
            {firstLoad ? (
              <div style={{ width: viewWidth, position: 'sticky', left: 0 }}>
                {serverError && !rowsLoading ? (
                  <LoadFailed error={serverError} onRetry={retry} />
                ) : (
                  <PlaceholderRows count={8} height={sizes.row} />
                )}
              </div>
            ) : null}
            {emptyKind ? (
              <div style={{ width: viewWidth, position: 'sticky', left: 0 }}>
                <EmptyState
                  kind={emptyKind}
                  custom={emptyKind === 'empty' ? props.emptyState : props.noMatchState}
                  onClear={clearAll}
                />
              </div>
            ) : null}
          </div>
        </div>
        </Frame>
      </SelectionContext.Provider>
      </ExpandContext.Provider>
      {framed ? null : pager}
      {shownMenu?.kind === 'filter' && filterCol && filterMeta?.filter ? (
        <FilterMenu
          key={`filter-${filterCol.id}`}
          id={menuId}
          ariaLabel={`Filter ${nameOf(filterCol.id)}`}
          getAnchor={getMenuAnchor}
          onClose={closeMenu}
          closing={menuClosing}
        >
          {filterMeta.filter === 'checklist' && server ? (
            filterMeta.filterValues ? (
              <ServerChecklist
                label={nameOf(filterCol.id)}
                source={filterMeta.filterValues}
                value={filterCol.getFilterValue()}
                menuId={menuId}
                onChange={(value) => filterCol.setFilterValue(value)}
              />
            ) : (
              // Without app-supplied values there is nothing to list: the column filters as text.
              <ConditionsFilter
                kind="text"
                label={nameOf(filterCol.id)}
                value={filterCol.getFilterValue()}
                onChange={(value) => filterCol.setFilterValue(value)}
              />
            )
          ) : filterMeta.filter === 'checklist' ? (
            <ChecklistFilter
              label={nameOf(filterCol.id)}
              values={menuValues}
              value={filterCol.getFilterValue()}
              menuId={menuId}
              onChange={(value) => filterCol.setFilterValue(value)}
            />
          ) : (
            <ConditionsFilter
              kind={filterMeta.filter}
              label={nameOf(filterCol.id)}
              value={filterCol.getFilterValue()}
              onChange={(value) => filterCol.setFilterValue(value)}
            />
          )}
        </FilterMenu>
      ) : null}
      {shownMenu?.kind === 'column' && columnMenuState ? (
        <FilterMenu
          key={`column-${shownMenu.colId}`}
          id={menuId}
          ariaLabel={`${nameOf(shownMenu.colId)} column`}
          getAnchor={getMenuAnchor}
          onClose={closeMenu}
          closing={menuClosing}
        >
          <ColumnMenu
            label={nameOf(shownMenu.colId)}
            state={columnMenuState}
            onAction={(action) => runColumnAction(shownMenu.colId, action)}
          />
        </FilterMenu>
      ) : null}
      {shownMenu?.kind === 'discard' ? (
        <FilterMenu key="discard" id={menuId} ariaLabel="Discard changes" getAnchor={getMenuAnchor} onClose={closeMenu} closing={menuClosing}>
          <div className="jdt-confirm">
            <p className="jdt-confirm-text">
              Discard {changesText(editing.unsavedCount, 'unsaved')}?
            </p>
            <div className="jdt-confirm-actions">
              <button type="button" className="jdt-button" onClick={() => closeMenu(true)}>
                Keep editing
              </button>
              <button
                type="button"
                className="jdt-button"
                data-variant="danger"
                onClick={() => {
                  editing.discardEdits();
                  closeMenu(false);
                  focus.focusActive();
                }}
              >
                Discard
              </button>
            </div>
          </div>
        </FilterMenu>
      ) : null}
      {shownMenu?.kind === 'export' ? (
        <FilterMenu key="export" id={menuId} ariaLabel={labelFor('Export CSV', props['aria-label']) ?? 'Export CSV'} getAnchor={getMenuAnchor} onClose={closeMenu} closing={menuClosing}>
          <ExportMenu
            viewCount={rowTotal}
            // In server mode selected rows on other pages count too: the export fetches them.
            selectedCount={server ? selectedCount : filteredIds.reduce((n, id) => (rowSelection[id] ? n + 1 : n), 0)}
            gridLabel={props['aria-label']}
            onPick={(rows) => {
              closeMenu(true);
              void runExport(rows);
            }}
            onClose={() => closeMenu(true)}
          />
        </FilterMenu>
      ) : null}
      {shownMenu?.kind === 'columns' ? (
        <FilterMenu key="columns" id={menuId} ariaLabel={labelFor('Columns', props['aria-label']) ?? 'Columns'} getAnchor={getMenuAnchor} onClose={closeMenu} closing={menuClosing}>
          <ColumnsChooser
            columns={chooserColumns}
            onToggle={(id, visible) => setColumnVisibility((prev) => ({ ...prev, [id]: visible }))}
            onShowAll={() => setColumnVisibility({})}
          />
        </FilterMenu>
      ) : null}
      <LiveRegion message={announcement} />
      <OverflowTooltip gridRef={gridRef} scrollRef={scrollRef} />
    </div>
    </MotionContext.Provider>
  );
}
