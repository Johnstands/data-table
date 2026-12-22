---
title: Column meta
description: Grid options on each column definition, and the TanStack column options that still apply.
---

Grid settings go on each column definition's `meta`. They're typed as `DataTableColumnMeta` when columns are built with this package's [`createColumnHelper`](../helpers/#createcolumnhelper).

| Option | Type | Default | Description |
|---|---|---|---|
| `type` | [`ColumnType`](../types/) | detected | The data type. It decides the sort order, the default filter and the search text. Declare it when values arrive as strings, such as database dates or numerics. Otherwise the first non-blank value in the first 50 rows decides: a number gives `number`, a boolean `boolean`, a `Date` `date`, anything else `text`. |
| `filter` | [`FilterType`](../types/) `\| false` | from `type` | The filter menu. `text`, `number` and `date` columns get the matching menu, and `boolean` columns get `checklist`. `false` turns filtering off and hides the filter button. |
| `filterValues` | [`FilterValuesSource`](../types/#server-mode) | | Server mode: the values a checklist filter lists, as a list or a function that loads one. Each value can carry a `count`. A checklist column without it shows a text filter in server mode. |
| `searchable` | `boolean` | `true` | `false` leaves the column out of the quick search. |
| `searchWhenHidden` | `boolean` | `false` | Keep searching this column while the user has it hidden. By default the search skips hidden columns. |
| `width` | `number` | `160` | Width in pixels. Until the user resizes a column, when the total is narrower than the grid every column widens proportionally to fill it. |
| `minWidth` | `number` | `60` | The smallest width, for `width` and for the user's resizing. |
| `maxWidth` | `number` | `2000` | The largest width the user can resize the column to. |
| `resizable` | `boolean` | `true` | `false` removes the resize handle and the menu's Wider, Narrower and Autosize. |
| `reorderable` | `boolean` | `true` | `false` stops the column being dragged or moved from its menu. |
| `menu` | `boolean` | the grid's `columnMenu` | `false` hides the column's ⋮ menu; `true` shows it even with `columnMenu={false}`. |
| `align` | `'start' \| 'center' \| 'end'` | `'end'` for `number`, else `'start'` | Alignment of the cell and its header. |
| `format` | `(value: unknown) => string` | | Text for default cells and the quick search. It's not used for sorting or filtering, which use the raw value. |
| `exportable` | `boolean` | `true` | `false` leaves the column out of [CSV exports](../../guides/export/). |
| `exportValue` | `(row: TData) => unknown` | | What the column writes to a CSV export, from the row's record. Used in place of the data value or shown text, in both modes. A display column with `exportValue` is exported. |
| `edit` | [`ColumnEditConfig`](#editing) | | Makes the column editable when the grid's `editMode` is set. Build it with `editable()`. |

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
| `sortFn`, `filterFn` | Replace the grid's sort or filter for this column. A replaced `filterFn` receives the [filter state](../filter-state/) value. |
| `sortDescFirst: true` | The first click sorts descending. |
| `enableHiding: false` | The column can't be hidden from its menu or the Columns list. |
| `enablePinning: false` | No pin items in the column's menu. |
| `sortUndefined` | Where blanks sort: `'first'`, `'last'` (the grid's default), or `-1`/`1` to treat blanks as the lowest or highest value so they follow the sort direction. `false` behaves like `'last'`. |

Display columns (`col.display`, with no accessor) can't be sorted, filtered or searched.

## Editing

`meta.edit` takes these settings. Build them with `editable<TData, TValue>()` so `validate` and `canEdit` get typed values:

```tsx
meta: { edit: editable<Delegate, number>({ validate: (fee) => (fee < 0 ? 'No negative fees' : undefined) }) }
```

| Setting | Type | Description |
|---|---|---|
| `editor` | `'text' \| 'number' \| 'date' \| 'select'` or a component | The editor. Defaults to the one for the column's `type`; `boolean` columns and columns with `options` get `select`. A component receives [`CellEditorProps`](../types/#cell-editing). |
| `options` | `EditOption[]` or `(row) => EditOption[]` | Choices for the select editor: plain values, or `{ value, label }`. |
| `validate` | `(value, row) => string \| undefined` | Return a message to reject a value; the editor stays open with it. |
| `canEdit` | `(row) => boolean` | Return `false` to lock this cell for a row. |
