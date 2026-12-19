---
title: API reference
description: Everything @jxyeverfight/data-table exports.
---

Everything the package exports. For a walk-through with a live example, start with the [quick start](../../getting-started/quick-start/).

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

| Page | What's on it |
|---|---|
| [`<DataTable>` props](../datatable/) | Data, size and look, toolbar and messages, sorting, filters and search, TanStack options, and the ref |
| [Column `meta`](../column-meta/) | Per-column type, filter, search, width, alignment and format, plus the TanStack column options that still apply |
| [Column helpers](../helpers/) | `createColumnHelper` and `dataTableFeatures` |
| [Filter state](../filter-state/) | The JSON shapes of column filters, every operator, and the guards for saved filters |
| [Types](../types/) | Every exported type, the theme colors and the pass-through options |
| [CSS custom properties](../css-variables/) | Theming from CSS |
