# Architecture

How `@jxyeverfight/data-table` is put together, and what to check when you change each part. For how to *use* the grid, see the [documentation site](https://johnstands.github.io/data-table/). For why the engine looks the way it does at 100,000 rows, see [`docs/solutions/performance-issues/tanstack-row-models-too-slow-at-100k-rows.md`](solutions/performance-issues/tanstack-row-models-too-slow-at-100k-rows.md).

## In one paragraph

`<DataTable>` is one React component around a TanStack Table v9 instance. TanStack holds the table model: columns, rows and the sort, filter and search state. The grid supplies its own feature set, including its own sorted and filtered row models built on precomputed key arrays, because TanStack's defaults were too slow at 100,000 rows. TanStack Virtual renders only the visible rows and columns, a focus controller gives spreadsheet-style keyboard navigation, and one prefixed stylesheet themes everything through CSS custom properties.

```mermaid
flowchart LR
  P[props: columns, data, state] --> S[useControllableState x3]
  P --> C[detectColumnTypes + prepareColumns]
  S --> T[useTable with dataTableFeatures]
  C --> T
  T --> RM[grid row models<br/>filter, then sort]
  K[columnKeys: whole-column ranks<br/>and search text] --> RM
  RM --> V[useGridVirtualizers<br/>rows x columns]
  V --> R[rendered cells]
  F[useFocusController] --> V
  F --> R
  T --> M[FilterMenu<br/>native popover]
```

## Where things live

| Folder | What's in it |
|---|---|
| `src/DataTable.tsx` | The component. Wires state, the TanStack table, column widths, virtualizers, focus, the filter menu and the toolbar together. Start here. |
| `src/engine/` | Everything that isn't React: column types, sort and filter functions, row models, key caches, filter-state JSON, background search. Pure TypeScript, unit-tested in Node. |
| `src/state/` | `useControllableState`: one state slice that is either the app's or the grid's. |
| `src/layout/` | Header and body cells, the toolbar, empty states, the overflow tooltip, and the virtualizers. |
| `src/filtering/` | The filter menu host and its two bodies: conditions (text, number, date) and the checklist. |
| `src/details/` | Row details: open-row state, the chevron column, panel heights and keep-alive, the panel layer, row numbering with panels, and the boundary between a grid and a grid nested in a panel. |
| `src/export/` | CSV export: `collect.ts` picks the rows, columns and values; `csv.ts` builds the text; `download.ts` saves the file; `serverExport.ts` fetches every page in server mode. |
| `src/server/` | Server mode: `useServerRows` (one request per view, aborting stale ones), the public types, and the server-mode browser tests. |
| `src/a11y/` | The focus controller, Tab-stop helpers and the live region for announcements. |
| `src/styles/styles.css` | The whole stylesheet. Copied to `dist/styles.css` on build. |
| `src/types.ts`, `src/index.ts` | The public types and the export list. Anything not exported from `index.ts` is private. |
| `test/` | The built-package smoke test (imports `dist/`) and the public type tests (`types.test-d.ts`). |
| `fixtures/` | Plain, Tailwind 4 and Mantine 7 host apps that install the packed package. |
| `bench/` | The 100,000-row benchmarks (engine, mounted grid, scroll). |
| `website/` | The documentation site (Astro Starlight). |

## What happens on a render

1. **State.** Sorting, column filters and the quick search each go through `useControllableState`. If the app passed the value it's controlled, and the grid only calls `on…Change`; otherwise the grid keeps it, starting from the `initial…` prop.
2. **Columns.** `detectColumnTypes` decides each accessor column's type once per `data` array: `meta.type` if declared, else the first non-blank value in the first 50 rows (number, boolean, `Date`, otherwise text). Strings are never guessed to be numbers or dates. `prepareColumns` then turns blank values into `undefined`, and attaches the grid's sort and filter functions for the type. Anything the app set explicitly on a column wins.
3. **Table.** `useTable` gets the prepared columns, `dataTableFeatures`, the three state slices, and change handlers that wrap each update in `startTransition`, so typing and clicking stay responsive while 100,000 rows re-sort.
4. **Rows.** `table.getRowModel()` runs the grid's filtered row model, then its sorted row model (see [Engine](#engine)).
5. **Layout.** Column widths come from `meta.width` (default 160, at least `meta.minWidth`), scaled up to fill the grid when they're narrower than it. `useGridVirtualizers` picks the visible rows and columns.
6. **Render.** The header row and only the visible body rows and cells. Rows are absolutely positioned with `translateY`. Below the grid, the filter menu (when open), the live region and the overflow tooltip.

## Engine

### Two key caches

The engine never re-parses or re-lowercases a value during a sort or filter. It keeps keys in two places:

| Cache | File | Built | Used by |
|---|---|---|---|
| Whole-column arrays | `engine/columnKeys.ts` | Once per column per `data` array, in a `WeakMap` keyed by the core rows array | Sorting (rank arrays) and the quick search (one folded string per row) |
| Per-cell keys on the row objects | `engine/keys.ts` | Lazily, the first time a filter or checklist needs a column | Column filters and checklist values |

A new `data` array creates new rows, which drops both caches. That is why the docs insist on keeping `data` stable.

Editing grids are the exception. With `editMode` set, `engine/coreRowModel.ts` keeps the row objects of records that didn't change (matched by `getRowId`, then by value), and `carryColumnKeys` carries both caches over, so the reload after a save rebuilds only the changed rows. Above half the rows changed, it builds from scratch.

### Sorting

`engine/rowModels.ts` has the sorted row model. For each sorted column it takes the column's rank array from `sortKeys`: the row's rank among the column's distinct values, natural order for text, numeric for numbers, dates and booleans, `NaN` for blanks.

- **Packed native sort.** When every sorted column uses a grid sort function, `packedOrder` packs each row's ranks, blank placement and position into one number and sorts a `Float64Array` with no JavaScript comparator. This is what keeps a 100,000-row sort under a second.
- **Fallback.** A column with an app-supplied `sortFn`, or a combination whose packed number would pass 2^53, uses a comparator instead.
- **Text ranks.** `rankNaturally` pads every digit run to 20 digits so a plain string sort matches `naturalCompare` ("item 2" before "item 10"), and falls back to `naturalCompare` for longer runs.
- **The grid's sort functions are markers.** `engine/sortFns.ts` defines `jdtText`, `jdtNumber` and so on. The sorted row model recognises them (`GRID_SORT_TYPES`) and reads the key arrays instead of calling them. To change how grid-typed columns sort, edit `columnKeys.ts`.

### Filtering and search

- **Column filters** are TanStack filter functions in `engine/filterFns.ts`, one per filter kind and type (`jdtTextConditions`, `jdtSetNumber`, …). Their values are the versioned JSON shapes in `engine/filterState.ts`, which apps may store; the guards there reject shapes they don't recognise.
- **The quick search** checks one folded string per row (`searchStrings` in `columnKeys.ts`) with a single `includes`, instead of a filter call per column.
- **Background search build.** `engine/backgroundSearch.ts` builds those strings in idle-time slices of at most 8 ms after data loads. The build is resumable, so a search typed before it finishes builds only the rest and gets the same rows.
- **Checklist values** come from `engine/distinct.ts`, only for the column whose menu is open.

### The feature set

`engine/features.ts` builds `dataTableFeatures` once: TanStack's filtering, global filtering, sorting and faceting features, plus the grid's row models, filter and sort functions, and the typed `meta` helper. TanStack v9 reads features when the table is created, and order matters: each feature must come before the slots that need it. `createColumnHelper` is TanStack's helper typed for this feature set.

### Editing

`editing/useEditing.ts` holds the edits (`cellEdits`, keyed by row id then column id) and runs the saves. Edited values reach the engine through one object, the overlay in `engine/editOverlay.ts`:

- **The prepared accessors read it.** `prepareColumns` wraps each column's accessor so it returns the edited value when there is one. Sorting, filters, search and cells then all see the value on screen, with no separate code path. The overlay finds edits by row record (a `WeakMap`), not by working out each row's id on every read.
- **Applying an edit clears only that cell's caches**: TanStack's value cache, the filter keys, and the column's sort rank and search string for that row (`refreshCellKeys`). A new text value gets a rank between its neighbours (`insertRank`), so the rest of the column keeps its ranks.
- **Rows held in place.** Before the first edit under an active sort, filter or search, `freezeOrder` records the order on screen. The sorted model returns that order, and the filtered model keeps those rows, until the sort, filters or search atoms change. A page change doesn't release it. While frozen, edit status changes don't re-run the row models at all.

Grids without `editMode` get no overlay and no row reuse, so they run exactly the 0.2 code.

### Export

`DataTable.tsx` gives the ref's `exportCsv()` and `getCsv()` and the toolbar's Export CSV button. Each export has three steps in `src/export/`:

- **`collect.ts`** picks the rows (the pre-pagination row model for the view, then the selected, page or all rows), the columns (on-screen order, minus the checkbox, columns marked `exportable: false`, and columns with neither an accessor nor `exportValue`), and a value function per column. Values are read from the data plus the edit state captured when the export starts, not the live overlay, so a save, refetch or filter change while the file is built can't mix two states in one file.
- **`csv.ts`** turns them into text: quoting, CRLF, formula protection by the underlying value, dates as the local day, and the optional column-group row. It has no React or TanStack dependency and is unit-tested in Node (`csv.test.ts`). It works in time slices of about 25 ms, so a frame stays under 50 ms on a slow laptop, and yields with a macrotask (`MessageChannel`, else `setTimeout`), not idle callbacks: idle-time slicing, as the background search uses, takes seconds for a pass this size.
- **`download.ts`** saves the text as a UTF-8 file with a byte-order mark, so Excel reads ₱ and accents correctly.

Grids that never export run none of this code.

## State

`useControllableState` returns `[value, set]`. In controlled mode `set` calls `onChange` and does nothing else, so the app's value always wins. `set` resolves an updater function against the latest value, not the rendered one.

That matters because every state change goes through `startTransition`: the rendered value can lag behind. Code that builds the next value from the rendered one loses quick successive changes. The checklist filter hit exactly this, two fast clicks keeping only the second, so it now passes an updater to `column.setFilterValue`. **Any new control that changes sort, filter or search state should pass an updater too.**

0.2 adds six more slices the same way: column sizing, order, pinning and visibility, row selection and pagination. Only sort, filters and search go through `startTransition`; the column, selection and page slices update at once, since they don't re-sort 100,000 rows.

- **The selection column** (`selection/selection.tsx`, id `__select`) is added to the columns only when `selectionMode` is set. It's always forced first in the start pins, and stripped from the pinning value reported to the app, so apps never see or save it.
- **Pagination is off unless asked for.** The grid sets TanStack's `manualPagination` to `!paginated`, so TanStack skips its paginated row model entirely. A bare table built in tests or the bench must pass `manualPagination: true` for the same reason, or it gets TanStack's default 10-row pages.
- **Select all** works on the filtered rows (`preRows`, before pagination), not the page on screen. Its checked/partial state is computed only while selection is on.

## Server mode

`fetchRows` or `rowCount` turns it on (`server` in `DataTable.tsx`). The grid then sets TanStack's `manualSorting`, `manualFiltering` and `manualPagination` with `rowCount`, so none of the grid's row models, key caches or background search run: `data` is just the page.

- **Fetching.** `useServerRows` keys the view (`pageIndex`, `pageSize`, `sorting`, `columnFilters`, `globalFilter`) as JSON and makes one request per settled view. A newer view aborts the older request, and only the latest request's reply is kept. A sort, filter or search change on a later page is fetched as page 0: the grid's own handlers reset the page in the same event, and a prop-driven change is caught in the hook, which fetches page 0 and reports the reset. Details the app needs but that must not trigger a fetch, such as each filter's column `type`, are added at send time (`withFilterTypes`).
- **One row count.** `rowTotal` is the app's total in server mode and the filtered count otherwise. The pager, `aria-rowcount`, row numbers, empty states, the toolbar note and the export menu read it. The last-page clamp waits until a total has arrived, so a restored page 3 isn't clamped to page 1 by the initial 0.
- **Column types** are detected once, from the first page with rows, and kept (`lockedTypes`), so a page of blanks can't turn a number column's filter into a text one.
- **State across pages.** The prune effects that drop ids missing from `data` are skipped for selection, open rows and edits. Saved edits are still dropped when new rows arrive. `useEditing` copies each edit's record and previous value when it's made, so a Save-button save can send edits whose rows are on other pages.
- **Select all matching** is a separate controllable slice, `{ view, excluded }`. While it's set, checkboxes read "not excluded", toggles edit `excluded`, and the count is total minus excluded. A filter or search change clears it; the first run of that check is skipped so a restored value stands.
- **Loading UI** lives in `layout/LoadBar.tsx`, outside `role="grid"`, positioned under the header. While loading, rows are dimmed and refuse pointer events, and Space and typing are ignored.
- **Export** in server mode goes through `fetchAllRows` (500-row pages, the view's sort, `exportLimit`, a short page is an error), then the same `collect.ts` and `csv.ts` as the browser export, which take the fetched records in place of the table's rows.

## Layout and virtualization

- **Fixed row heights.** Each density has a fixed row and header height (`DENSITY_SIZES` in `DataTable.tsx`), written to `--jdt-row-height` and `--jdt-header-height` inline. Rows are never measured, which keeps scrolling cheap. It's also why cells are one line and long text is cut off with "…".
- **Row details make a row and its panel one virtual item.** With `renderDetail`, an open row's size is the row height plus its panel's measured height (`details/useDetailSizes.ts`; unmeasured panels count as the average measured so far). Sizes are keyed by row id (`getItemKey`), so a sort never gives one row another's panel height. A layout effect in `DataTable.tsx` passes each size change to the virtualizer's `resizeItem`, which keeps the rows on screen still when a panel above them changes. It runs only when the open rows or a measured height change, never per scroll frame.
- **Panels are a separate layer** after the rows in `.jdt-body` (`details/DetailPanel.tsx`), positioned at their row's offset and sticky at the left, so they stay in view while columns scroll sideways. Hidden panels stay mounted with `content-visibility: hidden`, up to `detailKeepAlive`.
- **Grids nested in a panel are separate grids.** The parent ignores keys, focus and clicks whose target's closest `role="grid"` isn't its own (`details/boundary.ts`), except Escape, which brings focus back to the panel stop.
- **Both axes are virtualized** (`layout/useGridVirtualizers.ts`, TanStack Virtual). The focused row and column, and the column whose filter menu is open, are always kept in the rendered range, so focus and the menu's anchor never disappear while scrolling.
- **The header row is inside the scroll container**, sticky at the top, so it scrolls sideways with the body. With column groups there is one header row per level; the virtualizer's header height is the header size times the depth.
- **Display order** is start-pinned, then unpinned, then end-pinned columns (`displayColumns`), memoized on the column state, not rebuilt every scroll frame. `cellIndexes` maps each displayed column to its index in `row.getAllCells()`, because TanStack's `getAllCellsByColumnId()` builds a new object on every call, which was measurable at scroll speed.
- **Pinned columns** are always in the rendered set (`withPinned`), position `sticky` with offsets from `layout/columnLayout.ts`. Rendered column ids must stay unique; `withPinned` de-duplicates because a pinned column can also be the focused or menu column.
- **Widths freeze on the first resize.** Until then columns stretch to fill the grid. The first resize writes every column's current width to `columnSizing` so nothing else jumps.
- **Re-measuring is split by axis.** The row virtualizer re-measures only when the row height changes, and the column virtualizer only when widths change. Re-measuring rows on every width change made each resize frame re-lay out 100,000 rows (51–77 ms frames).
- **Cells are memoized** (`layout/Cell.tsx`, `sameCell`) on the cell, row, position, active state and placement values, so a width change re-renders only what moved.
- **Group headers** skip TanStack's placeholder headers, and a group whose columns land in different pin zones is split into one piece per unbroken run, each keyed `groupId:runStart`.

## Keyboard and accessibility

- **One Tab stop.** `a11y/useFocusController.ts` keeps one active cell as the grid's only Tab stop, and arrow, Home/End and Page keys move it. Enter or F2 moves into a cell's own controls; Escape comes back out; Tab always leaves the grid.
- **Focus follows the record.** The active cell is a row id plus a column id, not a position. That's why `getRowId` matters: with it, focus survives sorting, filtering and reloads. When the focused row is filtered out, focus moves to the nearest remaining row. `viewKey` changes when sort, filters or search change, and the focused record is then scrolled into view; a data reload alone doesn't scroll.
- **Screen readers** get `role="grid"` with `aria-rowcount` and `aria-colcount` for the full table, `aria-rowindex` on each rendered row, sort state on headers, and announcements of sort and filter changes through `a11y/LiveRegion.tsx`.
- **The overflow tooltip** (`layout/OverflowTooltip.tsx`) shows a cut-off default cell's full text on hover and focus. It keeps its own state, so showing it never re-renders the grid. Cells with an app `cell` render untouched and get no tooltip (`layout/defaultCell.ts` marks the default).

## Filter menus

`filtering/FilterMenu.tsx` hosts one menu at a time. It is a native popover, so it renders in the top layer and the scroll container can't clip it, positioned with Floating UI. It sits inside `.jdt-root`, so it keeps the theme, but as a sibling of the grid, so keys typed in it never reach the grid's keyboard handling. That native popover is why the grid needs Chromium 114+, Safari 17+ or Firefox 125+.

## Styles

- Every rule targets one `.jdt-` class, with no `:where()` and no rules on generic descendants. Host styles (Tailwind's preflight, Mantine's globals) can't override the grid, and the grid can't reach into custom cells or the rest of the page. The fixture tests check both directions.
- `.jdt-root` is a one-column CSS grid (`minmax(0, 1fr)`), not a flex column. Its minimum width is zero, so it never widens a flex row or a `1fr` cell, while a parent sized by its content still gets the grid's natural width. Don't give the root `contain: inline-size` or `width: 100%`: the first collapses it in content-sized parents, the second overflows when an app adds margins. `src/layout/fit.browser.test.tsx` covers each container.
- `Cell`'s memo compares `tableOptions.meta`, but only for columns with their own `cell`: default cells never read it, so a new `meta` redraws custom cells and nothing else. Keep that split if you change the memo; `src/layout/meta.browser.test.tsx` checks both halves, and `bench/scroll.bench.ts` scrolls while `meta` changes.
- Theme values are custom properties on `.jdt-root`. `accentColor` and `theme` props write them inline; apps can also set them in CSS.
- `data-density`, `data-radius` and `data-color-scheme` on the root select the modes. Dark colors apply for `dark`, and for `auto` under `prefers-color-scheme: dark`.
- Don't let apps (or new CSS) set `--jdt-row-height` or `--jdt-header-height`: the virtualizer's math depends on them matching `DENSITY_SIZES`.

## The package

- `tsup` builds `src/index.ts` to ESM and CJS with type declarations, and copies the stylesheet to `dist/styles.css`.
- A `"use client"` banner makes the bundle a client component for Next.js.
- `react`, `react-dom` and `@tanstack/react-table` are peer dependencies and stay external. `@tanstack/react-virtual` and `@floating-ui/dom` are ordinary dependencies.
- `"sideEffects": ["*.css"]` lets apps tree-shake everything but the stylesheet import.

## Tests and benchmarks

| Command | What it checks | Where |
|---|---|---|
| `npm test` | Engine logic in Node (sort order against reference sorts, filters, values), plus the public type tests | `src/engine/*.test.ts`, `test/types.test-d.ts` |
| `npm run test:browser` | The component in Chromium: rendering, sorting, filtering, controlled state, keyboard, axe accessibility, and the built package | `src/**/*.browser.test.tsx`, `test/smoke.browser.test.tsx` |
| `npm run test:fixtures` | The packed package in plain, Tailwind 4 and Mantine 7 apps, with style isolation both ways | `fixtures/` |
| `npm run bench` | 100,000-row timings at 4x CPU slowdown against a production build: engine alone, mounted grid, and fast scrolling. Each action is gated at 1 s. | `bench/`, results in `bench/README.md` |
| `cd website && npm run check` | Every docs page and example type-checks | `website/` |

CI runs everything except the benchmarks, whose timings on shared runners aren't comparable. The smoke test imports `dist/`, so build before typechecking on a clean checkout (CI and `prepublishOnly` already do).

## Changing things safely

| If you change… | Also do |
|---|---|
| Sorting, filtering or search in `src/engine/` | Run `npm test` and `npm run bench`. Keep the reference-order tests passing; they compare against independent sorts. Don't switch back to TanStack's default row models (see the learning linked at the top). |
| Anything that sets sort, filter or search state | Pass an updater, not a value built from the rendered state. |
| Row or header heights | Change `DENSITY_SIZES` only; the CSS reads it. Re-run the scroll benchmark. |
| Row details | Keep anything built from `canExpand` or `isOpen` stable across renders: the TanStack `table` object is new on every render, so depending on it rebuilds per scroll frame. Run `bench/details.bench.ts`. |
| `styles.css` | Keep the `.jdt-` prefix and no `:where()`. Run `npm run test:fixtures`, and `src/layout/fit.browser.test.tsx` for anything on `.jdt-root` or `.jdt-scroll`. |
| A public prop, option or export | Update `src/types.ts`/`src/index.ts`, `test/types.test-d.ts`, and the reference pages in `website/src/content/docs/reference/`. Add or update a guide example if users will reach for it. |
| The filter-state JSON shape | Bump `FILTER_STATE_VERSION` and make the guards reject the old shape. Saved filters in apps depend on it. |
| Keyboard behavior | Run the keyboard and axe browser tests, and update the key table in `website/src/content/docs/guides/keyboard.mdx`. |
| Editing, the overlay or row reuse | Run `src/editing.browser.test.tsx`, the engine tests and `bench/editing.bench.ts`. Any cache added to the engine must be cleared for an edited cell in `applyEdits`. |
| Server mode | Run the `src/server/` browser tests. Anything new that reads row counts should read `rowTotal`, and anything that reads `data` should remember it's one page. Keep per-row work out of the client path (`server` checks happen once per render, not per row). |
| CSV export in `src/export/` | Run `src/export/csv.test.ts`, `src/export.browser.test.tsx` and `bench/export.bench.ts`. Keep `csv.ts` free of React and TanStack, and read values from the edit state captured at the start. |
| Column layout, pinning or resizing | Run `src/columns.browser.test.tsx` and the `columns.bench.ts` benchmark. Keep re-measuring split by axis. |
| The row render loop in `DataTable.tsx` | Don't allocate per row per frame (no `getAllCellsByColumnId()`, no new objects for memoized cells). Re-run the scroll benchmarks. |

Releases are tag-driven; see the README's Publishing section and [`docs/solutions/integration-issues/npm-trusted-publishing-from-github-actions.md`](solutions/integration-issues/npm-trusted-publishing-from-github-actions.md).
