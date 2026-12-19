---
title: Types
description: Every exported type, the theme colors and the pass-through options.
---

| Type | Definition |
|---|---|
| `DataTableProps<TData>` | The props above. |
| `DataTableHandle<TData>` | `{ table: DataTableInstance<TData> }` |
| `DataTableInstance<TData>` | TanStack's `ReactTable` for `DataTableFeatures`. |
| `DataTableFeatures` | `typeof dataTableFeatures` |
| `DataTableColumnMeta` | The [column `meta`](../column-meta/) options. |
| `ColumnType` | `'text' \| 'number' \| 'date' \| 'boolean'` |
| `FilterType` | `'text' \| 'number' \| 'date' \| 'checklist'` |
| `Density` | `'compact' \| 'normal' \| 'comfortable'` |
| `Radius` | `'none' \| 'sm' \| 'md' \| 'lg' \| 'full'` |
| `ColorScheme` | `'light' \| 'dark' \| 'auto'` |
| `SelectionMode` | `'single' \| 'multiple'` |
| `DataTableTheme` | See below. |
| `DataTablePassThroughOptions<TData>` | See below. |
| `DataTableFilterValue` | `ConditionsFilterValue \| SetFilterValue` |
| `ConditionsFilterValue`, `FilterCondition`, `SetFilterValue` | See [Filter state](../filter-state/). |
| `TextOperator` | `'contains' \| 'notContains' \| 'equals' \| 'notEqual' \| 'startsWith' \| 'endsWith' \| 'blank' \| 'notBlank'` |
| `NumberOperator` | `'equals' \| 'notEqual' \| 'lessThan' \| 'atMost' \| 'greaterThan' \| 'atLeast' \| 'between' \| 'blank' \| 'notBlank'` |
| `DateOperator` | `'equals' \| 'before' \| 'after' \| 'between' \| 'blank' \| 'notBlank'` |
| `ConditionOperator` | `TextOperator \| NumberOperator \| DateOperator` |

## `DataTableTheme`

All values are CSS colors. Each sets one [custom property](../css-variables/).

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

## `DataTablePassThroughOptions`

TanStack's `TableOptions` for `DataTableFeatures`, all optional, minus the options the grid owns. Passing an owned option is a type error:

`features`, `columns`, `data`, `state`, `initialState`, `onSortingChange`, `onColumnFiltersChange`, `onGlobalFilterChange`, `onColumnSizingChange`, `onColumnOrderChange`, `onColumnPinningChange`, `onColumnVisibilityChange`, `onRowSelectionChange`, `onPaginationChange`, `enableMultiRowSelection`, `manualPagination`, `autoResetPageIndex`, `globalFilterFn`, `getColumnCanGlobalFilter`, `sortDescFirst`, `getRowId`

Use the matching `<DataTable>` props for the ones that have one: `selectionMode` instead of `enableMultiRowSelection`, `paginated` instead of `manualPagination`.
