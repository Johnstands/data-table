# @jxyeverfight/data-table

A fast, good-looking React data grid built on [TanStack Table](https://tanstack.com/table) v9. It scrolls smoothly through 100,000 rows and has:

- sorting by one or several columns
- text, number, date and checklist filters on each column
- a quick search across all columns
- column tools: resize, move, pin, hide and group columns
- row selection with checkboxes, and optional pagination
- CSV export of the rows and columns on screen
- server mode, for tables too big for the browser: your code fetches each page, sort, filter and search from the database
- spreadsheet-style keyboard navigation and screen-reader support

It ships its own stylesheet, so it looks the same in a Mantine app, a Tailwind app or a plain React app, and needs no UI library.

Guides and live examples are on the [documentation site](https://johnstands.github.io/data-table/). Every prop, option, type and export is listed in the [API reference](https://johnstands.github.io/data-table/reference/overview/).

## Install

```bash
npm install @jxyeverfight/data-table @tanstack/react-table
```

`react` and `react-dom` 19 and `@tanstack/react-table` 9 are peer dependencies; your app provides them.

Import the stylesheet once, for example in your app's root layout or entry file:

```ts
import '@jxyeverfight/data-table/styles.css';
```

That is the only setup.

## Quick start

```tsx
import { DataTable, createColumnHelper } from '@jxyeverfight/data-table';

interface Delegate {
  id: string;
  name: string;
  church: string | null;
  age: number;
  registeredAt: string; // ISO timestamp from the database
}

const col = createColumnHelper<Delegate>();

const columns = [
  col.accessor('name', { header: 'Name', meta: { width: 220 } }),
  col.accessor('church', { header: 'Church', meta: { filter: 'checklist' } }),
  col.accessor('age', { header: 'Age' }),
  col.accessor('registeredAt', { header: 'Registered', meta: { type: 'date' } }),
  col.display({
    id: 'actions',
    header: '',
    cell: ({ row }) => <button onClick={() => open(row.original.id)}>Open</button>,
  }),
];

export function DelegatesTable({ delegates }: { delegates: Delegate[] }) {
  return (
    <DataTable
      aria-label="Delegates"
      columns={columns}
      data={delegates}
      getRowId={(row) => row.id}
      height={600}
    />
  );
}
```

Columns are ordinary TanStack column definitions. Build them with the `createColumnHelper` from this package (not TanStack's), so the grid's `meta` options are typed. Keep `columns` and `data` stable between renders, by defining columns at module level or with `useMemo`. A new `data` array rebuilds every row.

### Next.js

The package is marked `"use client"`, so `<DataTable>` can be rendered from a server component. Column definitions that contain `cell` or `header` functions can't cross from server to client, though. Put them, and the `<DataTable>` that uses them, in a client file:

```tsx
// app/delegates/DelegatesTable.tsx
'use client';
import { DataTable, createColumnHelper } from '@jxyeverfight/data-table';
// …columns and component as above
```

Then fetch data in the server component and pass it down as `data`.

### Why `getRowId` matters

Keyboard focus follows a record, not a row position. With `getRowId`, focus stays on the same person when the list is sorted, filtered or reloaded. Without it, rows are identified by their position in `data`, and a reload can move focus to a different record. Pass it whenever the data can change.

## Column options (`meta`)

| Option | Type | Default | What it does |
|---|---|---|---|
| `type` | `'text' \| 'number' \| 'date' \| 'boolean'` | detected | The data type. It decides sort order, the default filter and search text. Declare it when values arrive as strings, such as database dates (`'2026-12-19T15:30:00+00:00'`) or numerics (`'1250.00'`). Otherwise real numbers, booleans and `Date` objects are detected from the first 50 rows, and everything else is text. |
| `filter` | `'text' \| 'number' \| 'date' \| 'checklist' \| false` | from `type` | The filter menu. Booleans default to a checklist. `false` turns filtering off for the column. |
| `searchable` | `boolean` | `true` | Set `false` to leave the column out of the quick search. |
| `searchWhenHidden` | `boolean` | `false` | Keep searching the column while it's hidden. |
| `width` | `number` | `160` | Width in pixels. Until the user resizes a column, columns narrower than the grid widen proportionally to fill it. |
| `minWidth` | `number` | `60` | The smallest width. |
| `maxWidth` | `number` | `2000` | The largest width a user can resize to. |
| `resizable` / `reorderable` | `boolean` | `true` | Set `false` to stop users resizing or moving the column. |
| `menu` | `boolean` | grid's `columnMenu` | Set `false` to hide the column's ⋮ menu, or `true` to keep it when the grid passes `columnMenu={false}`. |
| `align` | `'start' \| 'center' \| 'end'` | `end` for numbers | Cell alignment. |
| `format` | `(value) => string` | | The text shown in default cells and matched by search, e.g. currency. |

TanStack's own column options work as usual. For example, `enableSorting: false` turns sorting off for a column, and `sortFn` or `filterFn` replace the grid's.

**Blank values.** `null`, `undefined`, `''` and whitespace-only strings count as blank. They sort last in both directions, match the "Blank" filter condition, and appear as "(Blanks)" in checklists. A custom `cell` receives them as `undefined`.

**Long text** is cut off with "…". Hovering over the cell or focusing it with the keyboard shows the full value. This applies to cells the grid renders itself. A custom `cell` controls its own layout.

## Sorting

- Click a header to sort ascending, then descending, then not at all.
- Shift-click another header to add it as a further sort key. Each sorted header shows its position (1, 2, …).
- A plain click on any header makes it the only sort.

Numbers sort numerically and dates chronologically. Text sorts in natural order, ignoring case and accents, so "item 2" comes before "item 10".

## Filtering

- **Quick search** (the box above the grid) matches text in any searchable column, ignoring case and accents. It combines with column filters: a row must match both.
- **Column filters** open from the filter icon in a header. That icon appears on hover, or press Alt+Down (Option+Down on macOS) on a focused header.
  - **Text:** contains, does not contain, equals, does not equal, starts with, ends with, blank, not blank.
  - **Number:** equals, does not equal, less than, at most, greater than, at least, between, blank, not blank.
  - **Date:** equals, before, after, between, blank, not blank. Dates compare by calendar day in the user's time zone.
  - Each of these takes up to two conditions, joined by AND or OR.
  - **Checklist:** the column's distinct values with a search box, select all and a "(Blanks)" entry. It stays fast with thousands of values.
- Filters apply as you type or tick; there's no Apply button. An unfinished condition is ignored. Escape or a click outside closes the menu.
- A filtered header shows a dot. **Clear** in a menu removes that filter. **Clear all** in the toolbar, or "Clear filters" in the no-match message, removes every filter and the search, and leaves sorting alone.

## Keyboard

The grid is a single Tab stop. One cell is active at a time.

| Key | Action |
|---|---|
| Arrow keys | Move one cell. Up from the first row reaches the header. |
| Home / End | First / last cell in the row |
| Ctrl+Home / Ctrl+End (⌘ on macOS) | First / last cell in the grid |
| Page Up / Page Down | Move one page |
| Enter on a header | Sort; Shift+Enter adds to the sort |
| Alt+Down on a header (Option+Down on macOS) | Open its filter menu; Escape closes it and returns to the header |
| Shift+F10 or the context-menu key on a header | Open its column menu |
| Space on a cell | Select the row, when selection is on; Shift+Space selects a range |
| Enter or F2 on a cell | Move into the cell's buttons or links; Tab cycles them; Escape returns to the cell |
| Tab / Shift+Tab | Leave the grid |

Screen readers hear the grid's total row and column counts, each header's sort state, the active cell's position and whether its row is selected. Sort, filter, page and column changes are announced.

## Appearance

```tsx
<DataTable
  density="compact"     // 'compact' | 'normal' | 'comfortable'
  radius="lg"           // 'none' | 'sm' | 'md' | 'lg' | 'full'
  colorScheme="dark"    // 'light' | 'dark' | 'auto' (follows the OS)
  accentColor="#0ea5e9" // sort arrows, focus outline, ticked boxes
  theme={{ border: '#d0d7de', hover: '#f6f8fa' }}
  striped               // every second row tinted; off by default
  columnBorders         // a line between columns; off by default
  motion                // short animation; off by default
  …
/>
```

**Motion** is off by default. With `motion` on, menus fade in and out, row details slide open and closed, and the sort arrow, checkboxes, saved cells and new server pages get small feedback. It stays off when the operating system asks for reduced motion. `theme.motionScale` (or `--jdt-motion-scale`) speeds it up or slows it down.

`theme` accepts `background`, `foreground`, `muted`, `headerForeground`, `divider`, `border`, `hover`, `stripe`, `accent`, `focus`, `surface`, `inputBackground` and `inputBorder`. You can also set them in CSS on `.jdt-root` as `--jdt-bg`, `--jdt-fg`, `--jdt-muted`, `--jdt-header-fg`, `--jdt-divider`, `--jdt-border`, `--jdt-hover`, `--jdt-stripe`, `--jdt-accent`, `--jdt-focus`, `--jdt-surface`, `--jdt-input-bg` and `--jdt-input-border`.

**Layouts.** The grid fits its container. In a flex row or a CSS grid cell it scrolls sideways inside itself rather than widening the page, with no wrapper needed.

The grid uses your app's font.

**Follow your app's dark mode.** Pass your app's current scheme:

```tsx
// Mantine 7
const { colorScheme } = useMantineColorScheme();
<DataTable colorScheme={colorScheme === 'dark' ? 'dark' : 'light'} … />

// Tailwind with a `dark` class on <html>
const dark = useSyncExternalStore(
  (cb) => { const o = new MutationObserver(cb); o.observe(document.documentElement, { attributes: true }); return () => o.disconnect(); },
  () => document.documentElement.classList.contains('dark'),
  () => false,
);
<DataTable colorScheme={dark ? 'dark' : 'light'} … />
```

**Style isolation.** Every rule in the stylesheet targets the grid's own `.jdt-` classes. Tailwind's preflight and Mantine's global styles don't change the grid, and the grid's styles don't reach outside it or into your custom cells. A Tailwind button or a Mantine `Badge` in a cell keeps its own look.

## Empty and no-match states

With no data, the grid shows "No data to show". When filters leave no rows, it shows "No rows match the current filters" with a Clear filters button. Replace either message, or hide it with `null`:

```tsx
<DataTable emptyState="No delegates yet" noMatchState={null} … />
```

## Loading, toolbar controls and a footer

```tsx
<DataTable
  loading={isFetching}                                       // rows stay, dimmed, under a progress bar
  toolbarEnd={<button onClick={refetch}>Refresh</button>}    // your controls after the built-in ones
  footer={({ matchingRows }) => `${matchingRows} delegates`} // a bar under the rows, beside the pager
  …
/>
```

`loading` works whether you pass all your rows or use server mode. With no rows yet it shows placeholder rows. `footer` also gets `totalRows`, `selectedRows` and `loading`.

With an `aria-label`, the toolbar's controls carry the grid's name ("Search Delegates", "Columns, Delegates"), so a grid nested in a details panel never shares names with its parent.

## Column tools, selection and pages

Each header has a **⋮** menu to sort, pin, move, resize, autosize or hide the column. Users can also drag a header's edge to resize it, drag the header to move it, and show hidden columns from the toolbar's **Columns** button. `col.group({ header, columns })` puts a header above several columns.

```tsx
<DataTable
  initialColumnPinning={{ start: ['name'], end: [] }}
  initialColumnVisibility={{ email: false }}
  selectionMode="multiple"          // checkboxes; 'single' for one row
  onRowSelectionChange={setSelected} // { [rowId]: true }
  paginated                          // a page at a time, 50 rows by default
  …
/>
```

**Select all** selects every row that passes the current filters and search. Turn off resizing or moving for the whole grid with `enableColumnResizing={false}` or `enableColumnReordering={false}`. See the [column tools](https://johnstands.github.io/data-table/guides/column-tools/), [row selection](https://johnstands.github.io/data-table/guides/selection/) and [pagination](https://johnstands.github.io/data-table/guides/pagination/) guides.

## Editing

Editing is off unless you set `editMode`, and only columns with `meta.edit` can be edited. Double-click a cell, press Enter or F2, or just type. Enter saves and moves down, Tab saves and moves right, Escape cancels.

```tsx
import { editable } from '@jxyeverfight/data-table';

const columns = [
  col.accessor('name', { meta: { edit: editable<Delegate, string>({ validate: (v) => (v.trim() ? undefined : 'Required') }) } }),
  col.accessor('church', { meta: { edit: editable({ options: churches }) } }),
  col.accessor('amount', { meta: { edit: editable<Delegate, number>({ canEdit: (row) => !row.paid }) } }),
];

<DataTable
  editMode="immediate"                      // or 'save-button': held until Save
  onCellEdit={async (change) => save(change)} // reject to mark the cell failed
  getRowId={(row) => row.id}
  …
/>
```

In `'save-button'` mode the toolbar shows the unsaved count with Save and Discard, and `onSaveEdits(changes)` saves them together. A failed save keeps the typed value and shows your error message on the cell. Edited rows stay in place until the next sort, filter or search. See the [cell editing guide](https://johnstands.github.io/data-table/guides/editing/).

## Export

`exportButton` adds an **Export CSV** button to the toolbar. It downloads the rows the filters and search show, in sort order, with the columns on screen. With rows selected, it offers the selected rows too. From your own button, use the ref:

```tsx
const ref = useRef<DataTableHandle<Delegate>>(null);
<DataTable ref={ref} exportButton aria-label="Delegates" … />

ref.current.exportCsv();                                          // Delegates-2026-12-21.csv
ref.current.exportCsv({ rows: 'selected', values: 'formatted' }); // the text as shown
const { csv } = await ref.current.getCsv({ rows: 'all' });        // the text, no download
```

Numbers stay numbers and dates come out as `YYYY-MM-DD`, so spreadsheets can sum and sort them. Unsaved edits are included, text that would run as a formula opens as plain text, and the file opens in Excel as UTF-8. `meta.exportable: false` leaves a column out, and `meta.exportValue` sets what it writes. See the [CSV export guide](https://johnstands.github.io/data-table/guides/export/).

## Server mode

When a table is too big to load into the browser, pass `fetchRows` instead of `data`. The grid calls it with the page, sort, column filters and quick search the user picked, and shows the rows and total it returns:

```tsx
const fetchRows: FetchRows<Delegate> = async (view, { signal }) => {
  // view: { pageIndex, pageSize, sorting, columnFilters, globalFilter }
  const { rows, total } = await api.delegates(view, { signal });
  return { rows, total };
};

<DataTable aria-label="Delegates" columns={columns} fetchRows={fetchRows} getRowId={(r) => r.id} exportButton />
```

The grid handles loading, errors with Retry, and requests the user has moved on from. Apps that fetch for themselves pass the page as `data` with `rowCount`, `loading` and `loadError` instead. Checklist filters take their values from `meta.filterValues`. Selection, row details and edits are kept across pages; "Select all N matching rows" reports the view plus the unticked ids; and CSV export fetches every page. See the [server mode guide](https://johnstands.github.io/data-table/guides/server-mode/), which includes a Supabase query.

## Controlling state

Sorting, column filters and the quick search can each be uncontrolled (start from `initialSorting`, `initialColumnFilters` or `initialGlobalFilter`) or controlled (`value` plus `on…Change`). Use controlled state to save and restore a user's view, or to fetch data yourself in [server mode](#server-mode). Column widths, order, pinning and visibility, the row selection and the page work the same way: `columnSizing`, `columnOrder`, `columnPinning`, `columnVisibility`, `rowSelection` and `pagination`, each with its `on…Change` and `initial…` prop.

```tsx
const [sorting, setSorting] = useState<SortingState>([{ id: 'name', desc: false }]);
const [filters, setFilters] = useState<ColumnFiltersState>([]);
const [search, setSearch] = useState('');

<DataTable
  sorting={sorting} onSortingChange={setSorting}
  columnFilters={filters} onColumnFiltersChange={setFilters}
  globalFilter={search} onGlobalFilterChange={setSearch}
  …
/>
```

When a slice is controlled, the grid only reports changes, and your value always wins. The quick search shows each keystroke at once, but reports the text about 150 ms after typing stops, not on every key.

Filter values are plain JSON, safe to store in `localStorage` or a database:

```ts
// checklist
{ v: 1, kind: 'set', mode: 'include', values: ['Grace Baptist', null] } // null = blanks
// text, number or date
{ v: 1, kind: 'conditions', join: 'or', conditions: [{ op: 'atLeast', value: 18 }, { op: 'equals', value: 15 }] }
```

In a checklist, `include` shows only the listed values, so values that appear later stay hidden. `exclude` hides the listed values, so new values stay visible. `isDataTableFilterValue` checks a stored value before you restore it.

### The TanStack table

For anything the grid doesn't cover, a ref gives you the TanStack table:

```tsx
const ref = useRef<DataTableHandle<Delegate>>(null);
<DataTable ref={ref} … />
// ref.current.table.getRowModel().rows: the rows as shown, sorted and filtered
```

Other TanStack options can go through `tableOptions`, such as `meta`. Custom cells redraw when `meta` changes, so live state such as "which row is sending" can live there; wrap it in `useMemo` so they redraw only when a value changes (see [Live state in cells](https://johnstands.github.io/data-table/guides/custom-cells/#live-state-in-cells)). The options the grid owns (`features`, `state`, the sort and filter callbacks, and so on) are type errors there.

## Known limits

- **Server mode pages; it doesn't scroll endlessly.** Infinite scroll, live updates from the database and caching visited pages aren't included.
- **Autosize** fits a column to the rows on screen, not every row, since only those are rendered.
- **Controls that render outside their cell**, such as a dropdown that portals to `document.body`, don't work with the grid's keyboard handling yet. Ordinary buttons, links and inputs inside a cell work.
- **Browsers:** Chromium 114+, Safari/WebKit 17+, Firefox 125+, because filter menus use the native popover. For Tauri apps on macOS, that means macOS 14 or later.
- **100,000 rows** is the tested target. Every measured action finishes in under a second on a slow laptop, except that replacing all the data while sorted sits right at that limit (0.9 to 1.3 s, depending on how busy the machine is and when the browser collects garbage); see `bench/README.md` for all measured times.

## Credits

Built on [TanStack Table](https://tanstack.com/table) and [TanStack Virtual](https://tanstack.com/virtual).

## Developing

How the code is organised, and what to check when you change each part, is in [`docs/architecture.md`](docs/architecture.md).

```bash
npm install
npx playwright install chromium   # once, for the browser tests and benchmarks
npm run playground     # demo page with 100,000 rows at http://localhost:5180
npm run typecheck
npm test               # engine unit tests and type tests
npm run test:browser   # builds, then runs the rendering tests in Chromium
npm run bench          # 100,000-row benchmarks at 4× CPU slowdown
npm run build
```

The documentation site lives in `website/` (Astro Starlight). It runs the grid
from `src/`, so it always shows the code on `main`, and every merge to `main`
publishes it to GitHub Pages. Each live example is one file in
`website/src/examples/`, shown both running and as source.

```bash
cd website && npm install
npm run dev     # http://localhost:4321/data-table/
npm run check   # type-checks the pages and examples, as CI does
```

## Publishing

Pushing a version tag publishes to npm from GitHub Actions
(`.github/workflows/release.yml`). The workflow checks that the tag matches
`package.json`, runs every test, then runs `npm publish --provenance`.

`main` is protected, so the version bump goes through a pull request and the
tag is made on `main` after it merges:

```bash
git switch -c release/0.1.1
npm version patch --no-git-tag-version   # or minor / major
git commit -am "Release 0.1.1" && git push -u origin HEAD
# open and merge the pull request, then:
git switch main && git pull
git tag v0.1.1 && git push origin v0.1.1  # the tag starts the release
```

npm publishes through trusted publishing: the package's settings on
npmjs.com trust `Johnstands/data-table`, workflow `release.yml`, environment
`npm`, so no npm token is stored in GitHub. If a release fails at the publish
step, check those four values match the workflow exactly.

CI (`.github/workflows/ci.yml`) runs the typecheck, unit, browser and host-app
tests on every pull request and push to `main`. The benchmarks are not in CI,
because shared runners' timings are not comparable to the recorded ones.

## License

[MIT](LICENSE)
