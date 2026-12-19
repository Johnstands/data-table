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
| `data` | `TData[]` | required | The rows. Keep the array stable; a new array rebuilds every row and resets cached sort and search keys. |
| `getRowId` | `(row: TData, index: number) => string` | row position | A stable id per row. Keyboard focus follows this id through sorting, filtering and reloads. Pass it whenever `data` can be replaced. |

```tsx
<DataTable columns={columns} data={delegates} getRowId={(row) => row.id} />
```

## Size and look

| Prop | Type | Default | Description |
|---|---|---|---|
| `height` | `number \| string` | `480` | Height of the scrolling area, in pixels or any CSS length (`'60vh'`). Page Up/Page Down assume 480 px when given a string. |
| `density` | [`Density`](../types/) | `'normal'` | Row height: `compact` 32 px, `normal` 40 px, `comfortable` 52 px. The header is 32, 36 or 44 px. |
| `radius` | [`Radius`](../types/) | `'md'` | Corner roundness of the grid, search box, menus and buttons. |
| `colorScheme` | [`ColorScheme`](../types/) | `'light'` | `'auto'` follows the operating system's setting. |
| `accentColor` | `string` (CSS color) | `#4f6bed` light, `#7c93ff` dark | Sort arrows, focus outline, ticked checkboxes, filter dots. |
| `theme` | `Partial<`[`DataTableTheme`](../types/#datatabletheme)`>` | | Override individual colors. Applied after `accentColor`. |
| `className` | `string` | | Added to the root element next to `jdt-root`. |
| `style` | `CSSProperties` | | Inline styles on the root element. Custom properties work here too: `style={{ '--jdt-border': '#ccc' }}`. |
| `aria-label` | `string` | | Accessible name of the grid. Recommended. |

```tsx
<DataTable
  density="compact"
  radius="lg"
  colorScheme="auto"
  accentColor="#0ea5e9"
  theme={{ border: '#d0d7de' }}
  height="70vh"
  aria-label="Delegates"
  …
/>
```

## Toolbar and messages

| Prop | Type | Default | Description |
|---|---|---|---|
| `toolbar` | `boolean` | `true` | Show the toolbar above the grid: the quick search, and while filtered, a row count and Clear all. `false` hides it; column filters still work. |
| `searchPlaceholder` | `string` | `'Search…'` | Placeholder text of the quick search. |
| `emptyState` | `ReactNode` | "No data to show" | Shown when `data` is empty, even if filters are active. `null` shows nothing. |
| `noMatchState` | `ReactNode` | "No rows match the current filters" plus a Clear filters button | Shown when filters or the search leave no rows. `null` shows nothing. |

```tsx
<DataTable
  toolbar={false}
  emptyState={loading ? <Spinner /> : 'No delegates yet'}
  noMatchState={<p>Nothing matches. Try another church.</p>}
  …
/>
```

## Sorting, filters and search

Each of the three state slices works in one of two modes:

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
}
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
