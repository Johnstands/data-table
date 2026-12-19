# API reference

Everything `@jxyeverfight/data-table` exports, as of version 0.1.0. For a walkthrough with examples, start with the [README](../README.md).

```ts
import {
  DataTable,
  createColumnHelper,
  dataTableFeatures,
  FILTER_STATE_VERSION,
  isDataTableFilterValue,
  isConditionsFilterValue,
  isSetFilterValue,
} from '@jxyeverfight/data-table';
import '@jxyeverfight/data-table/styles.css';
```

- [`<DataTable>`](#datatable)
- [Column `meta`](#column-meta)
- [`createColumnHelper`](#createcolumnhelper)
- [`dataTableFeatures`](#datatablefeatures)
- [Filter state](#filter-state)
- [Filter-state guards](#filter-state-guards)
- [Ref: `DataTableHandle`](#ref-datatablehandle)
- [Types](#types)
- [CSS custom properties](#css-custom-properties)

---

## `<DataTable>`

```tsx
function DataTable<TData>(props: DataTableProps<TData> & { ref?: Ref<DataTableHandle<TData>> }): ReactElement;
```

A virtualized grid. `TData` is the type of one row, and is usually inferred from `columns` and `data`.

### Data

| Prop | Type | Default | Description |
|---|---|---|---|
| `columns` | `ColumnDef<DataTableFeatures, TData, any>[]` | required | TanStack column definitions. Build them with [`createColumnHelper`](#createcolumnhelper). Keep the array stable between renders (module level or `useMemo`). |
| `data` | `TData[]` | required | The rows. Keep the array stable; a new array rebuilds every row and resets cached sort and search keys. |
| `getRowId` | `(row: TData, index: number) => string` | row position | A stable id per row. Keyboard focus follows this id through sorting, filtering and reloads. Pass it whenever `data` can be replaced. |

```tsx
<DataTable columns={columns} data={delegates} getRowId={(row) => row.id} />
```

### Size and look

| Prop | Type | Default | Description |
|---|---|---|---|
| `height` | `number \| string` | `480` | Height of the scrolling area, in pixels or any CSS length (`'60vh'`). Page Up/Page Down assume 480 px when given a string. |
| `density` | [`Density`](#types) | `'normal'` | Row height: `compact` 32 px, `normal` 40 px, `comfortable` 52 px. The header is 32, 36 or 44 px. |
| `radius` | [`Radius`](#types) | `'md'` | Corner roundness of the grid, search box, menus and buttons. |
| `colorScheme` | [`ColorScheme`](#types) | `'light'` | `'auto'` follows the operating system's setting. |
| `accentColor` | `string` (CSS color) | `#4f6bed` light, `#7c93ff` dark | Sort arrows, focus outline, ticked checkboxes, filter dots. |
| `theme` | `Partial<`[`DataTableTheme`](#datatabletheme)`>` | | Override individual colors. Applied after `accentColor`. |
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

### Toolbar and messages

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

### Sorting, filters and search

Each of the three state slices works in one of two modes:

- **Uncontrolled:** omit the value prop. The grid keeps the state itself, starting from the `initial…` prop.
- **Controlled:** pass the value prop and its `on…Change`. The grid never changes the state itself; it calls `on…Change` with the next value and waits for you to pass it back. Your value always wins.

`on…Change` also fires in uncontrolled mode, so you can observe changes without owning the state.

| Prop | Type | Default | Description |
|---|---|---|---|
| `sorting` | `SortingState` | | Controlled sort: `[{ id: 'church', desc: false }, { id: 'age', desc: true }]`, first key first. |
| `onSortingChange` | `(sorting: SortingState) => void` | | Called with the next sort after a header click or key press. |
| `initialSorting` | `SortingState` | `[]` | Starting sort when uncontrolled. |
| `columnFilters` | `ColumnFiltersState` | | Controlled column filters: `[{ id: 'gender', value: SetFilterValue }, …]`. Values follow [Filter state](#filter-state). |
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

### TanStack options

| Prop | Type | Default | Description |
|---|---|---|---|
| `tableOptions` | [`DataTablePassThroughOptions<TData>`](#datatablepassthroughoptions) | | Other TanStack table options, passed through unchanged. For example `meta`, `defaultColumn`, `enableMultiSort`, `maxMultiSortColCount`, `enableSortingRemoval`. Shift is always the multi-sort key, so `isMultiSortEvent` has no effect. |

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

### `ref`

| Prop | Type | Description |
|---|---|---|
| `ref` | `Ref<DataTableHandle<TData>>` | See [Ref: `DataTableHandle`](#ref-datatablehandle). React 19 passes `ref` as a normal prop. |

---

## Column `meta`

Grid settings go on each column definition's `meta`. They're typed as `DataTableColumnMeta` when columns are built with this package's [`createColumnHelper`](#createcolumnhelper).

| Option | Type | Default | Description |
|---|---|---|---|
| `type` | [`ColumnType`](#types) | detected | The data type. It decides the sort order, the default filter and the search text. Declare it when values arrive as strings, such as database dates or numerics. Otherwise the first non-blank value in the first 50 rows decides: a number gives `number`, a boolean `boolean`, a `Date` `date`, anything else `text`. |
| `filter` | [`FilterType`](#types) `\| false` | from `type` | The filter menu. `text`, `number` and `date` columns get the matching menu, and `boolean` columns get `checklist`. `false` turns filtering off and hides the filter button. |
| `searchable` | `boolean` | `true` | `false` leaves the column out of the quick search. |
| `width` | `number` | `160` | Width in pixels. When the total is narrower than the grid, every column widens proportionally to fill it. |
| `minWidth` | `number` | `60` | The smallest width; `width` below this is raised to it. |
| `align` | `'start' \| 'center' \| 'end'` | `'end'` for `number`, else `'start'` | Alignment of the cell and its header. |
| `format` | `(value: unknown) => string` | | Text for default cells and the quick search. It's not used for sorting or filtering, which use the raw value. |

```tsx
const col = createColumnHelper<Delegate>();

const columns = [
  col.accessor('name', { header: 'Name', meta: { width: 220 } }),
  col.accessor('church', { header: 'Church', meta: { filter: 'checklist', width: 240 } }),
  col.accessor('amount', {
    header: 'Amount',
    meta: { type: 'number', format: (v) => `₱${Number(v).toLocaleString()}` },
  }),
  col.accessor('registeredAt', { header: 'Registered', meta: { type: 'date' } }),
  col.accessor('notes', { header: 'Notes', meta: { searchable: false, filter: false } }),
];
```

**How each type sorts.**
- `text`: natural order (so "item 2" comes before "item 10"), ignoring case and accents.
- `number`: numeric, and parses numeric strings such as `'1250.00'`.
- `date`: chronological. It accepts `Date` objects, timestamps in milliseconds, ISO strings with a time zone (`'2026-12-19T15:30:00+00:00'`), and plain days (`'2026-12-19'`, read as that day in the user's time zone).
- `boolean`: `false` before `true`.

**Blank values.** `null`, `undefined`, `''` and whitespace-only strings are blank in every type, and in every direction they sort last. A custom `cell` receives a blank as `undefined`.

**Default cells.** A column with no `cell` shows its value as text: dates as `YYYY-MM-DD`, everything else with `String()`, or `format` when given. Text that doesn't fit ends in "…", and the full value shows on hover and keyboard focus. A column with a `cell` renders exactly what you return, with the host app's styles.

**TanStack column options** still work. Ones you set explicitly win over the grid's:

| Option | Effect |
|---|---|
| `enableSorting: false` | Header clicks don't sort this column. |
| `enableColumnFilter: false` | Same as `meta.filter: false`. |
| `enableGlobalFilter: false` | Same as `meta.searchable: false`. |
| `sortFn`, `filterFn` | Replace the grid's sort or filter for this column. A replaced `filterFn` receives the [filter state](#filter-state) value. |
| `sortDescFirst: true` | The first click sorts descending. |
| `sortUndefined` | Where blanks sort: `'first'`, `'last'` (the grid's default), or `-1`/`1` to treat blanks as the lowest or highest value so they follow the sort direction. `false` behaves like `'last'`. |

Display columns (`col.display`, with no accessor) can't be sorted, filtered or searched.

---

## `createColumnHelper`

```ts
function createColumnHelper<TData>(): ColumnHelper<DataTableFeatures, TData>;
```

TanStack's column helper, typed for the grid's features, so `meta` is checked as `DataTableColumnMeta`. Use it instead of the one from `@tanstack/react-table`.

```ts
const col = createColumnHelper<Delegate>();
col.accessor('age', { header: 'Age', meta: { filter: 'number' } }); // ok
col.accessor('age', { meta: { filter: 'range' } });                // type error
```

`col.accessor`, `col.display` and `col.group` work as in TanStack. Groups render only their leaf columns in this release.

---

## `dataTableFeatures`

```ts
const dataTableFeatures: TableFeatures; // column filtering, global filtering, row sorting, column faceting
type DataTableFeatures = typeof dataTableFeatures;
```

The TanStack v9 feature set the grid runs on, including its row models and its sort and filter functions. You rarely need it directly. Use `DataTableFeatures` as the first type parameter when you annotate TanStack types yourself:

```ts
import type { ColumnDef } from '@tanstack/react-table';
import type { DataTableFeatures } from '@jxyeverfight/data-table';

const columns: ColumnDef<DataTableFeatures, Delegate, any>[] = [ … ];
```

---

## Filter state

A column filter's `value` (in `columnFilters` and `onColumnFiltersChange`) is plain JSON in one of two shapes. Both carry `v: 1`, the shape's version (`FILTER_STATE_VERSION`). A later release that changes a shape will bump `v`, and the [guards](#filter-state-guards) will reject values they don't understand.

### `ConditionsFilterValue`: text, number and date filters

```ts
interface ConditionsFilterValue {
  v: 1;
  kind: 'conditions';
  join: 'and' | 'or';
  conditions: FilterCondition[]; // one or two
}

interface FilterCondition {
  op: ConditionOperator;
  value?: string | number; // text: string, number: number, date: 'YYYY-MM-DD'
  valueTo?: string | number; // upper end for 'between'
}
```

| Operator | Text | Number | Date | Matches |
|---|:-:|:-:|:-:|---|
| `contains` | ✓ | | | the text includes `value` |
| `notContains` | ✓ | | | the text doesn't include `value`, or the cell is blank |
| `equals` | ✓ | ✓ | ✓ | equal to `value`; dates match the whole calendar day |
| `notEqual` | ✓ | ✓ | | not equal to `value`, or the cell is blank |
| `startsWith` | ✓ | | | the text starts with `value` |
| `endsWith` | ✓ | | | the text ends with `value` |
| `lessThan` | | ✓ | | `< value` |
| `atMost` | | ✓ | | `<= value` |
| `greaterThan` | | ✓ | | `> value` |
| `atLeast` | | ✓ | | `>= value` |
| `before` | | | ✓ | on a day before `value` |
| `after` | | | ✓ | on a day after `value` |
| `between` | | ✓ | ✓ | from `value` to `valueTo`, both included; their order doesn't matter |
| `blank` | ✓ | ✓ | ✓ | blank cells; no `value` |
| `notBlank` | ✓ | ✓ | ✓ | non-blank cells; no `value` |

Text matching ignores case and accents, and trims spaces around `value`. Apart from the "not" operators, every operator except `blank` skips blank cells. A condition missing a value it needs is ignored. If no condition is complete, the filter is removed.

```ts
// Age is at least 18, or exactly 15
{ id: 'age', value: { v: 1, kind: 'conditions', join: 'or', conditions: [
  { op: 'atLeast', value: 18 },
  { op: 'equals', value: 15 },
] } }

// Registered in the first quarter
{ id: 'registeredAt', value: { v: 1, kind: 'conditions', join: 'and', conditions: [
  { op: 'between', value: '2026-01-01', valueTo: '2026-03-31' },
] } }
```

### `SetFilterValue`: checklist filters

```ts
interface SetFilterValue {
  v: 1;
  kind: 'set';
  mode: 'include' | 'exclude';
  values: Array<string | number | boolean | null>; // null = blanks
}
```

- `include` shows only rows whose value is listed. Values that appear later, after a data reload, stay hidden. `values: []` shows no rows.
- `exclude` hides rows whose value is listed. Values that appear later stay visible. An empty `exclude` list is removed as "no filter".

Values match what the checklist shows: text as the original string, numbers as numbers, booleans as `true`/`false`, and dates as `'YYYY-MM-DD'` in the user's time zone.

The menu picks the mode from what the user did. Unticking values from "all ticked" stores `exclude`. Ticking from "none ticked", or "Select all shown" during a search, stores `include`.

```ts
{ id: 'church', value: { v: 1, kind: 'set', mode: 'include', values: ['Grace Baptist', null] } }
{ id: 'gender', value: { v: 1, kind: 'set', mode: 'exclude', values: ['Male'] } }
```

---

## Filter-state guards

```ts
const FILTER_STATE_VERSION: 1;
function isDataTableFilterValue(value: unknown): value is DataTableFilterValue;
function isConditionsFilterValue(value: unknown): value is ConditionsFilterValue;
function isSetFilterValue(value: unknown): value is SetFilterValue;
```

These check a stored value's shape and version before you restore it. `isConditionsFilterValue` also rejects more than two conditions. `isDataTableFilterValue` accepts either shape.

```ts
const saved: ColumnFiltersState = JSON.parse(localStorage.getItem('filters') ?? '[]');
const usable = saved.filter((f) => isDataTableFilterValue(f.value));
```

A filter the grid can't read is ignored rather than throwing, but it still counts as "filtered" for the header dot and Clear all, so check before restoring.

---

## Ref: `DataTableHandle`

```ts
interface DataTableHandle<TData> {
  table: DataTableInstance<TData>;
}
```

`table` is the TanStack v9 table the grid runs on.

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

---

## Types

| Type | Definition |
|---|---|
| `DataTableProps<TData>` | The props above. |
| `DataTableHandle<TData>` | `{ table: DataTableInstance<TData> }` |
| `DataTableInstance<TData>` | TanStack's `ReactTable` for `DataTableFeatures`. |
| `DataTableFeatures` | `typeof dataTableFeatures` |
| `DataTableColumnMeta` | The [column `meta`](#column-meta) options. |
| `ColumnType` | `'text' \| 'number' \| 'date' \| 'boolean'` |
| `FilterType` | `'text' \| 'number' \| 'date' \| 'checklist'` |
| `Density` | `'compact' \| 'normal' \| 'comfortable'` |
| `Radius` | `'none' \| 'sm' \| 'md' \| 'lg' \| 'full'` |
| `ColorScheme` | `'light' \| 'dark' \| 'auto'` |
| `DataTableTheme` | See below. |
| `DataTablePassThroughOptions<TData>` | See below. |
| `DataTableFilterValue` | `ConditionsFilterValue \| SetFilterValue` |
| `ConditionsFilterValue`, `FilterCondition`, `SetFilterValue` | See [Filter state](#filter-state). |
| `TextOperator` | `'contains' \| 'notContains' \| 'equals' \| 'notEqual' \| 'startsWith' \| 'endsWith' \| 'blank' \| 'notBlank'` |
| `NumberOperator` | `'equals' \| 'notEqual' \| 'lessThan' \| 'atMost' \| 'greaterThan' \| 'atLeast' \| 'between' \| 'blank' \| 'notBlank'` |
| `DateOperator` | `'equals' \| 'before' \| 'after' \| 'between' \| 'blank' \| 'notBlank'` |
| `ConditionOperator` | `TextOperator \| NumberOperator \| DateOperator` |

### `DataTableTheme`

All values are CSS colors. Each sets one [custom property](#css-custom-properties).

| Key | Custom property | Light | Dark | Used for |
|---|---|---|---|---|
| `background` | `--jdt-bg` | `#ffffff` | `#16181d` | grid and header background |
| `foreground` | `--jdt-fg` | `#1f2328` | `#e6e8eb` | cell text |
| `muted` | `--jdt-muted` | `#6b7280` | `#9aa1ab` | placeholders, counts, empty messages |
| `headerForeground` | `--jdt-header-fg` | `#6b7280` | `#8b929c` | header labels |
| `divider` | `--jdt-divider` | `#eef0f3` | `#23262d` | lines between rows |
| `border` | `--jdt-border` | `#e3e6ea` | `#2c3038` | outer border, under the header, menus |
| `hover` | `--jdt-hover` | `#f6f7f9` | `#1d2026` | hovered row and buttons |
| `accent` | `--jdt-accent` | `#4f6bed` | `#7c93ff` | sort arrows, ticks, filter dots |
| `focus` | `--jdt-focus` | = `accent` | = `accent` | focus outline |
| `surface` | `--jdt-surface` | `#ffffff` | `#1c1f25` | menus, tooltip, buttons |
| `inputBackground` | `--jdt-input-bg` | `#ffffff` | `#121418` | search box and menu fields |
| `inputBorder` | `--jdt-input-border` | `#d5d9df` | `#343944` | search box and menu fields |

### `DataTablePassThroughOptions`

TanStack's `TableOptions` for `DataTableFeatures`, all optional, minus the options the grid owns. Passing an owned option is a type error:

`features`, `columns`, `data`, `state`, `initialState`, `onSortingChange`, `onColumnFiltersChange`, `onGlobalFilterChange`, `globalFilterFn`, `getColumnCanGlobalFilter`, `sortDescFirst`, `getRowId`

Use the matching `<DataTable>` props for the ones that have one.

---

## CSS custom properties

Set them on `.jdt-root`, or a class you pass with `className`, to theme the grid from CSS instead of props:

```css
.delegates-grid {
  --jdt-accent: #0ea5e9;
  --jdt-border: #d0d7de;
}
```

The [`DataTableTheme`](#datatabletheme) table lists the color properties. These also exist:

| Property | Default | Description |
|---|---|---|
| `--jdt-radius` | `10px` (`md`) | Corner radius of the grid and menus. Set by `radius`. |
| `--jdt-radius-sm` | `6px` (`md`) | Corner radius of inputs, buttons and the focus outline. Set by `radius`. |
| `--jdt-cell-px` | `12px` (`normal`) | Horizontal cell padding. Set by `density`. |
| `--jdt-font-size` | `14px` (`13px` compact) | Cell text size. |
| `--jdt-header-font-size` | `11px` | Header label size. |
| `--jdt-badge-bg` | 14% `accent` | Sort-position badge and pressed AND/OR button. |
| `--jdt-shadow` | soft shadow | Menu and tooltip shadow. |

Don't set `--jdt-row-height` or `--jdt-header-height` yourself. The grid writes them from `density`, and its scroll calculations depend on them matching.

The root element also carries `data-density`, `data-radius` and `data-color-scheme` attributes, if you want to target a mode in your own CSS:

```css
.jdt-root[data-color-scheme='dark'] { --jdt-accent: #38bdf8; }
```
