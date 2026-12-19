# @jxyeverfight/data-table

A [Mantine 7](https://mantine.dev) table built on [TanStack Table v8](https://tanstack.com/table). It gives you sorting, search across all columns, pagination with a rows-per-page select, row selection, row clicks, and loading and empty states.

## Install

```bash
npm install @jxyeverfight/data-table
```

The app must already have `react`, `react-dom` and `@mantine/core` (v7 or later) installed. You don't need to install `@tanstack/react-table` yourself, because this package includes it and re-exports what you need to define columns.

## Usage

```tsx
'use client';
import { useMemo } from 'react';
import { Badge, Button } from '@mantine/core';
import { DataTable, createColumnHelper } from '@jxyeverfight/data-table';

type Church = { id: string; name: string; district: string; delegates: number; locked: boolean };

const col = createColumnHelper<Church>();

const columns = [
  col.accessor('name', { header: 'Church' }),
  col.accessor('district', { header: 'District' }),
  col.accessor('delegates', { header: 'Delegates' }),
  col.accessor('locked', {
    header: 'Status',
    cell: (info) => (info.getValue() ? <Badge color="red">Locked</Badge> : <Badge>Open</Badge>),
  }),
];

export function ChurchesTable({ churches }: { churches: Church[] }) {
  return (
    <DataTable
      data={churches}
      columns={columns}
      getRowId={(c) => c.id}
      initialSorting={[{ id: 'name', desc: false }]}
      selectable
      onSelectionChange={(rows) => console.log(rows)}
      onRowClick={(c) => console.log('open', c.id)}
      toolbar={<Button size="xs">Export</Button>}
      tableProps={{ striped: true }}
    />
  );
}
```

Define `columns` outside the component, or wrap them in `useMemo`. Do the same for `data`. If you build either one fresh on every render, TanStack recomputes the whole table each time.

## Props

| Prop | Default | Notes |
|---|---|---|
| `data` | required | Array of rows |
| `columns` | required | TanStack `ColumnDef[]`. Set `enableSorting: false` or `enableGlobalFilter: false` on a column to turn those off for it |
| `searchable` | `true` | Search box that filters all columns |
| `searchPlaceholder` | `'Search…'` | |
| `pageSize` | `10` | `0` turns off pagination |
| `pageSizeOptions` | `[10, 25, 50, 100]` | |
| `initialSorting` | `[]` | e.g. `[{ id: 'name', desc: false }]` |
| `selectable` | `false` | Adds a checkbox column |
| `onSelectionChange` | | Called with the selected rows' data |
| `getRowId` | row index | Give a stable id so a selection survives data refreshes |
| `onRowClick` | | Makes rows clickable and highlights them on hover |
| `loading` | `false` | Shows a loader in the table body |
| `emptyMessage` | `'No records found'` | |
| `toolbar` | | Your own controls, placed to the right of the search box |
| `tableProps` | | Passed to Mantine `<Table>` |
| `minWidth` | `600` | Below this width the table scrolls sideways |

The built files begin with `"use client"`, so you can use the table directly inside a Next.js App Router page.

## Developing

```bash
npm install
npm run dev        # rebuilds dist/ on every save
```

To try it in an app before publishing, pack it and install the packed file:

```bash
npm run build && npm pack                                   # makes jxyeverfight-data-table-0.1.0.tgz
cd ../youth-congress && npm install ../data-table/jxyeverfight-data-table-0.1.0.tgz
```

Don't use `npm link` or `file:../data-table`. Both point the app at this folder, which has its own `node_modules/react`, so the app ends up with two copies of React and hooks break. When you're done testing, `npm install @jxyeverfight/data-table` switches the app to the published version.

## Publishing

```bash
npm login                  # once per machine
npm version patch          # or minor / major
npm publish                # prepublishOnly runs typecheck + build
git push --follow-tags
```
