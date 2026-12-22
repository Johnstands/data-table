# Changelog

Each release keeps the API of the last: new features are new props and column options. The [docs](https://johnstands.github.io/data-table/) cover every option.

## 0.8.0

**New**
- `columnMenu`: set `false` to remove the ⋮ menu from every header. Defaults to `true`.
- `meta.menu`: show or hide one column's menu, whatever `columnMenu` says.
- With the menu off, Shift+F10 and the context-menu key do nothing on that header; sorting, filters, resizing, dragging and the Columns button work as before.

## 0.7.0

Fits for host apps: what an app needs to replace its existing tables with this grid.

**New**
- `loading` works when you pass all your rows as `data`, not only in server mode. The rows on screen stay, dimmed and not clickable, under a thin progress bar; with no rows yet, placeholder rows show; screen readers hear "Loading rows" and then the count.
- `footer`: a bar under the rows, inside the grid's border, with the pager on its right when `paginated` is on. A function receives `matchingRows`, `totalRows`, `selectedRows` and `loading`. Grids without a footer look as before.
- `toolbarEnd`: your own controls at the end of the toolbar, such as a Refresh button. Shown even with `toolbar={false}`.
- `striped`: every second row gets the new `stripe` theme color (`--jdt-stripe`). It counts from the top of each page, follows sort and filter, and skips row details panels.
- `columnBorders`: a line at the end of each column, in the header and the rows.
- `DataTableSlot` and `DataTableFooterInfo` types.

**Fixed**
- The grid no longer widens a flex row or CSS grid cell to its full column width; it fits the space and scrolls sideways inside itself. No wrapper is needed.
- Custom cells redraw when `tableOptions.meta` changes, so live state such as "which row is sending" shows. Default cells don't redraw.
- With an `aria-label`, the quick search is named "Search <label>" and points at its grid, and Columns, Export CSV, Clear all and their menus carry the label too, so a nested grid never repeats its parent's names. Without a label, names are as before.
- The server-mode error bar has its background color again.

**Docs**
- Typing `meta` once for the app with TanStack Table's `TableMeta`, with a live example.
- Installing next to a package that brings TanStack Table 8, such as mantine-react-table.
- Demos for stripes and borders, a footer with the pager, live `meta` and loading without server mode.

## 0.6.0

- `motion`, off by default: menus fade, row details slide open and closed, and small feedback on sorting, ticking, saving and new pages. Follows the system's reduced-motion setting; `theme.motionScale` changes the speed.

## 0.5.0

- Server mode: fetch each page, sort, filter and search from a database through `fetchRows`, or fetch yourself with `rowCount`. Loading and error states with Retry, checklist values from your app, select all matching rows, and CSV export that fetches every page.
- Includes 0.3 and 0.4, which were not published on their own.

## 0.4

- Row details: a panel under any row with a nested grid or your own content, sized to fit and reachable by keyboard.
- `height="auto"`.

## 0.3

- Cell editing with text, number, date and select editors, or your own; saved right away or with a Save button.
- CSV export from a toolbar button or the ref.

## 0.2.0

- Column tools (resize, move, pin, hide, autosize), column groups, row selection and pagination.

## 0.1.0 – 0.1.2

- The core grid: 100,000 rows with virtual scrolling, sorting, column filters, quick search, keyboard focus and screen-reader support, and themes.
