---
title: DataTable props
description: Every prop of the DataTable component, and its ref.
---

```tsx
function DataTable<TData>(props: DataTableProps<TData> & { ref?: Ref<DataTableHandle<TData>> }): ReactElement;
```

A virtualized grid. `TData` is the type of one row, and is usually inferred from `columns` and `data`.

## Data

| Prop | Type | Default | Description |
|---|---|---|---|
| `columns` | `ColumnDef<DataTableFeatures, TData, any>[]` | required | TanStack column definitions. Build them with [`createColumnHelper`](../helpers/#createcolumnhelper). Keep the array stable between renders (module level or `useMemo`). |
| `data` | `TData[]` | required, unless `fetchRows` is given | The rows. Keep the array stable; a new array rebuilds every row and resets cached sort and search keys. In server mode with `rowCount`, the current page. |
| `getRowId` | `(row: TData, index: number) => string` | row position | A stable id per row. Keyboard focus follows this id through sorting, filtering and reloads. Pass it whenever `data` can be replaced. |

```tsx
<DataTable columns={columns} data={delegates} getRowId={(row) => row.id} />
```

## Size and look

| Prop | Type | Default | Description |
|---|---|---|---|
| `height` | `number \| string \| 'auto'` | `480` | Height of the scrolling area, in pixels or any CSS length (`'60vh'`). Page Up/Page Down assume 480 px when given a string. `'auto'` makes it as tall as its rows, up to `maxHeight`. |
| `maxHeight` | `number` | `480` | With `height="auto"`, the most the scrolling area grows to before its rows scroll inside it. The toolbar is extra. |
| `density` | [`Density`](../types/) | `'normal'` | Row height: `compact` 32 px, `normal` 40 px, `comfortable` 52 px. The header is 32, 36 or 44 px. |
| `radius` | [`Radius`](../types/) | `'md'` | Corner roundness of the grid, search box, menus and buttons. |
| `striped` | `boolean` | `false` | Give every second row the `stripe` color. Counts from the top of each page and follows sort and filter; detail panels don't count. Hover and selection show over it. |
| `columnBorders` | `boolean` | `false` | Draw a line at the end of each column, in the header and the rows, with the `divider` color. Not after the last column or beside a pinned edge, which has its own. |
| `motion` | `boolean` | `false` | Short animation for menus, row details and feedback. Stays off when the operating system asks for reduced motion. See [Motion](../../guides/motion/). |
| `colorScheme` | [`ColorScheme`](../types/) | `'light'` | `'auto'` follows the operating system's setting. |
| `accentColor` | `string` (CSS color) | `#4f6bed` light, `#7c93ff` dark | Sort arrows, focus outline, ticked checkboxes, filter dots. |
| `theme` | `Partial<`[`DataTableTheme`](../types/#datatabletheme)`>` | | Override individual colors. Applied after `accentColor`. |
| `className` | `string` | | Added to the root element next to `jdt-root`. |
| `style` | `CSSProperties` | | Inline styles on the root element. Custom properties work here too: `style={{ '--jdt-border': '#ccc' }}`. |
| `aria-label` | `string` | | Accessible name of the grid. Recommended. Also names the toolbar's controls: the search becomes "Search Delegates" and the buttons "Columns, Delegates", so two grids on one page never share a name. |

```tsx
<DataTable
  density="compact"
  radius="lg"
  colorScheme="auto"
  accentColor="#0ea5e9"
  theme={{ border: '#d0d7de' }}
  striped
  columnBorders
  height="70vh"
  aria-label="Delegates"
  …
/>
```

## Toolbar and messages

| Prop | Type | Default | Description |
|---|---|---|---|
| `toolbar` | `boolean` | `true` | Show the toolbar's built-in controls: the quick search, and while filtered, a row count and Clear all. `false` hides them; column filters still work. |
| `toolbarEnd` | [`DataTableSlot`](../types/#slots) | | Your own controls at the end of the toolbar, after the built-in buttons, such as a Refresh button or a view switch. Shown even with `toolbar={false}`. |
| `footer` | [`DataTableSlot`](../types/#slots) | | A bar under the rows, inside the grid's border, with the pager on its right when `paginated` is on. A function receives the row counts. Without it the grid looks as before. |
| `loading` | `boolean` | `false` | Your rows are loading. The rows on screen stay, dimmed and not clickable, under a thin progress bar; with no rows yet, placeholder rows show. Screen readers hear "Loading rows" and then the count. Works in server mode too. |
| `searchPlaceholder` | `string` | `'Search…'` | Placeholder text of the quick search. |
| `searchDelay` | `number` | `150`, or `300` in server mode | Milliseconds the quick search waits after typing stops before it applies. |
| `emptyState` | `ReactNode` | "No data to show" | Shown when `data` is empty, even if filters are active. `null` shows nothing. |
| `noMatchState` | `ReactNode` | "No rows match the current filters" plus a Clear filters button | Shown when filters or the search leave no rows. `null` shows nothing. |

```tsx
<DataTable
  loading={isFetching}
  toolbarEnd={<button onClick={refetch}>Refresh</button>}
  footer={({ matchingRows }) => `${matchingRows} delegates`}
  emptyState="No delegates yet"
  noMatchState={<p>Nothing matches. Try another church.</p>}
  …
/>
```

## Sorting, filters and search

Each state slice (these three, and the [column tools](#column-tools), [selection](#selection) and [pagination](#pagination) ones below) works in one of two modes:

- **Uncontrolled:** omit the value prop. The grid keeps the state itself, starting from the `initial…` prop.
- **Controlled:** pass the value prop and its `on…Change`. The grid never changes the state itself; it calls `on…Change` with the next value and waits for you to pass it back. Your value always wins.

`on…Change` also fires in uncontrolled mode, so you can observe changes without owning the state.

| Prop | Type | Default | Description |
|---|---|---|---|
| `sorting` | `SortingState` | | Controlled sort: `[{ id: 'church', desc: false }, { id: 'age', desc: true }]`, first key first. |
| `onSortingChange` | `(sorting: SortingState) => void` | | Called with the next sort after a header click or key press. |
| `initialSorting` | `SortingState` | `[]` | Starting sort when uncontrolled. |
| `columnFilters` | `ColumnFiltersState` | | Controlled column filters: `[{ id: 'gender', value: SetFilterValue }, …]`. Values follow [Filter state](../filter-state/). |
| `onColumnFiltersChange` | `(filters: ColumnFiltersState) => void` | | Called with the next filters as the user types or ticks. Only complete conditions are reported. |
| `initialColumnFilters` | `ColumnFiltersState` | `[]` | Starting filters when uncontrolled. |
| `globalFilter` | `string` | | Controlled quick-search text. |
| `onGlobalFilterChange` | `(search: string) => void` | | Called about 150 ms after typing stops (or on Enter), not on every keystroke. The search box shows each keystroke at once either way. |
| `initialGlobalFilter` | `string` | `''` | Starting search text when uncontrolled. |

`SortingState` and `ColumnFiltersState` are TanStack's types; import them from `@tanstack/react-table`.

```tsx
// Save and restore a user's view
const [sorting, setSorting] = useState<SortingState>(() => load('sorting') ?? []);
const [filters, setFilters] = useState<ColumnFiltersState>(() =>
  (load('filters') ?? []).filter((f) => isDataTableFilterValue(f.value)),
);

<DataTable
  sorting={sorting}
  onSortingChange={(s) => { setSorting(s); save('sorting', s); }}
  columnFilters={filters}
  onColumnFiltersChange={(f) => { setFilters(f); save('filters', f); }}
  …
/>
```

```tsx
// Start sorted, but let the grid own the state
<DataTable initialSorting={[{ id: 'registeredAt', desc: true }]} … />
```

**Clear all** sets `columnFilters` to `[]` and `globalFilter` to `''`, and leaves `sorting` alone.

## Column tools

Users resize, move, pin and hide columns from each header and the toolbar's **Columns** button; see [Column tools](../../guides/column-tools/). Each of the four arrangements is state that works like sorting: uncontrolled from its `initial…` prop, or controlled with the value prop and its `on…Change`.

| Prop | Type | Default | Description |
|---|---|---|---|
| `enableColumnResizing` | `boolean` | `true` | Let users resize columns. `meta.resizable: false` turns it off for one column. |
| `enableColumnReordering` | `boolean` | `true` | Let users drag headers or use the menu to move columns. `meta.reorderable: false` turns it off for one column. |
| `columnMenu` | `boolean` | `true` | Show the ⋮ menu in each header. `meta.menu` overrides it for one column. See [Turning the menu off](../../guides/column-tools/#turning-the-menu-off). |
| `columnSizing` / `onColumnSizingChange` / `initialColumnSizing` | `ColumnSizingState` | `{}` | Widths the user has set, in pixels: `{ name: 220, church: 180 }`. Empty until the first resize, which records every column's width so nothing jumps. |
| `columnOrder` / `onColumnOrderChange` / `initialColumnOrder` | `ColumnOrderState` | `[]` | Column ids in display order: `['age', 'name', 'church']`. Empty means definition order; ids left out keep their definition order after the listed ones. |
| `columnPinning` / `onColumnPinningChange` / `initialColumnPinning` | `ColumnPinningState` | `{ start: [], end: [] }` | Columns pinned to the left (`start`) and right (`end`) edges. |
| `columnVisibility` / `onColumnVisibilityChange` / `initialColumnVisibility` | `ColumnVisibilityState` | `{}` | `false` for each hidden column: `{ email: false }`. |

```tsx
// Remember how each user arranged the columns
const [order, setOrder] = useState<ColumnOrderState>(() => load('order') ?? []);
<DataTable columnOrder={order} onColumnOrderChange={(o) => { setOrder(o); save('order', o); }} … />
```

## Selection

See [Row selection](../../guides/selection/).

| Prop | Type | Default | Description |
|---|---|---|---|
| `selectionMode` | [`SelectionMode`](../types/) | off | `'multiple'` adds a checkbox column pinned at the left; `'single'` uses radio buttons. Needs `getRowId`. |
| `rowSelection` / `onRowSelectionChange` / `initialRowSelection` | `RowSelectionState` | `{}` | Selected row ids: `{ d12: true, d40: true }`. Rows that leave `data` leave the selection, except in server mode, where rows on other pages stay selected. |

To make some rows unselectable, pass `enableRowSelection: (row) => boolean` in `tableOptions`.

## Pagination

See [Pagination](../../guides/pagination/).

| Prop | Type | Default | Description |
|---|---|---|---|
| `paginated` | `boolean` | `false` | Show a page at a time with a footer to move between pages. |
| `pageSizeOptions` | `number[]` | `[25, 50, 100, 500]` | Sizes offered in the footer. |
| `pagination` / `onPaginationChange` / `initialPagination` | `PaginationState` | `{ pageIndex: 0, pageSize: 50 }` | The page, counted from 0, and the page size. A new sort, filter or search goes back to page 1. |

## Editing

See [Cell editing](../../guides/editing/).

| Prop | Type | Default | Description |
|---|---|---|---|
| `editMode` | [`EditMode`](../types/) | off | `'immediate'` saves each edit through `onCellEdit`; `'save-button'` holds edits for `onSaveEdits`. Only columns with `meta.edit` can be edited. Needs `getRowId`. |
| `onCellEdit` | `(change: CellChange<TData>) => void \| Promise<void>` | | Immediate mode. Reject or throw to mark the cell failed with the error's message. |
| `onSaveEdits` | `(changes: CellChange<TData>[]) => SaveEditsResult \| Promise<SaveEditsResult>` | | Save-button mode. Reject to fail them all, or return `{ failed: [{ rowId, columnId, error }] }` to fail some. |
| `editToolbar` | `boolean` | `true` | Show the unsaved count, Save and Discard in the toolbar in Save-button mode. |
| `cellEdits` / `onCellEditsChange` / `initialCellEdits` | [`CellEditsState`](../types/#cell-editing) | `{}` | Unsaved, saving and failed edits by row id, then column id: `{ d12: { name: { value: 'Ana', status: 'held' } } }`. |

## Row details

See [Row details](../../guides/row-details/). Needs `getRowId`.

| Prop | Type | Default | Description |
|---|---|---|---|
| `renderDetail` | `(row: TData) => ReactNode` | | Turns row details on: adds a chevron column pinned at the left, and renders this under each open row. A panel's content is rendered again only when its record or the `renderDetail` function changes; content that depends on other state should get it from props, context or its own hooks. |
| `canExpandRow` | `(row: TData) => boolean` | every row | Which rows can open. Rows that can't show no chevron. |
| `detailMaxHeight` | `number` | `400` | The most a panel grows to fit its content; past it the content scrolls inside the panel. |
| `detailKeepAlive` | `number` | `20` | How many recently seen panels stay mounted, hidden, after scrolling out of view. |
| `expanded` / `onExpandedChange` / `initialExpanded` | [`ExpandedState`](../types/#row-details) | `{}` | The open rows, as `{ [rowId]: true }`. |

## Export

See [CSV export](../../guides/export/).

| Prop | Type | Default | Description |
|---|---|---|---|
| `exportButton` | `boolean` | `false` | Show an **Export CSV** button in the toolbar. With rows selected it offers the visible rows or the selected ones. The ref's `exportCsv()` works either way. In server mode it needs `fetchRows`. |
| `exportLimit` | `number` | `100000` | Server mode: the most rows an export fetches and writes. Past it the export says how many rows were left out. |

`ColumnSizingState`, `ColumnOrderState`, `ColumnPinningState`, `ColumnVisibilityState`, `RowSelectionState` and `PaginationState` are TanStack's types; import them from `@tanstack/react-table`. All of them are plain JSON.

## Server mode

Either prop below turns server mode on. See [Server mode](../../guides/server-mode/).

| Prop | Type | Default | Description |
|---|---|---|---|
| `fetchRows` | [`FetchRows<TData>`](../types/#server-mode) | | The grid calls it with each new view (page, sort, filters, search) and shows the rows and total it returns. It aborts requests the user has moved on from. |
| `rowCount` | `number` | | For apps that fetch their own data: the total matching rows, with the current page passed as `data`. |
| `loading` | `boolean` | `false` | With `rowCount`: a page is loading. Shows the progress bar and dims the rows. (It works without server mode too; see [Toolbar and messages](#toolbar-and-messages).) |
| `loadError` | `string \| null` | `null` | With `rowCount`: the last request failed. Shows this message under the header. |
| `selectAllMatching` / `onSelectAllMatchingChange` / `initialSelectAllMatching` | [`SelectAllMatching \| null`](../types/#server-mode) | `null` | Every row matching a view is selected, minus the ids the user unticked since. Set when the user picks "Select all N matching rows". |

In server mode pages are always on, sorting and filtering are your query's job, and selected rows, open rows and edits on other pages are kept.

## TanStack options

| Prop | Type | Default | Description |
|---|---|---|---|
| `tableOptions` | [`DataTablePassThroughOptions<TData>`](../types/#datatablepassthroughoptions) | | Other TanStack table options, passed through unchanged. For example `meta`, `defaultColumn`, `enableMultiSort`, `maxMultiSortColCount`, `enableSortingRemoval`. Shift is always the multi-sort key, so `isMultiSortEvent` has no effect. |

```tsx
<DataTable
  tableOptions={{
    meta: { onDelete: (id: string) => remove(id) },  // read in cells via info.table.options.meta
    maxMultiSortColCount: 3,
  }}
  …
/>
```

`defaultColumn` is merged with the grid's own. Setting `defaultColumn.cell` replaces the grid's default text cell for every column, which also turns off the ellipsis tooltip.

## Ref: `DataTableHandle`

Pass `ref` to reach `table`, the TanStack v9 table the grid runs on. React 19 passes `ref` as a normal prop.

```ts
interface DataTableHandle<TData> {
  table: DataTableInstance<TData>;
  saveEdits: () => Promise<void>;  // Save every unsaved edit, as the toolbar's Save does
  discardEdits: () => void;        // Drop every unsaved edit without asking
  exportCsv: (options?: ExportCsvOptions) => Promise<CsvResult>;  // Download a CSV file
  getCsv: (options?: ExportCsvOptions) => Promise<CsvResult>;     // Build the CSV text only
  expandAll: () => number;         // Open every row that can open, up to 10,000; returns how many
  collapseAll: () => void;         // Close every row
  refresh: () => void;             // Server mode: fetch the current view again
}
```

`exportCsv()` and `getCsv()` take the same [`ExportCsvOptions`](../types/#csv-export) and resolve with a [`CsvResult`](../types/#csv-export): the text, the number of rows written, and how many unsaved edits went into it. `getCsv()` doesn't download, ignores `fileName`, and its text has no byte-order mark.

```tsx
await ref.current.exportCsv({ rows: 'selected', values: 'formatted' });
const { csv } = await ref.current.getCsv({ columns: ['name', 'email'] });
```

```tsx
const ref = useRef<DataTableHandle<Delegate>>(null);
<DataTable ref={ref} … />

ref.current.table.getRowModel().rows;            // rows as shown: filtered and sorted
ref.current.table.getFilteredRowModel().rows;    // filtered, before sorting
ref.current.table.store.state.sorting;           // current sort
ref.current.table.setSorting([{ id: 'name', desc: false }]);
ref.current.table.getColumn('church')?.setFilterValue(undefined);
```

Changes made through `table` follow the same rules as the UI. In controlled mode they call your `on…Change` and wait for the value to come back.
