---
title: Column helpers
description: createColumnHelper and dataTableFeatures.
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


## `editable`

```ts
function editable<TData, TValue>(config?: ColumnEditConfig<TData, TValue>): ColumnEditConfig;
```

Builds a column's [`meta.edit`](../column-meta/#editing) with typed callbacks: `validate` and `canEdit` get your row type and the column's value type. It returns the settings unchanged.

```tsx
col.accessor('amount', {
  meta: { edit: editable<Delegate, number>({ canEdit: (row) => !row.paid }) },
});
```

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
