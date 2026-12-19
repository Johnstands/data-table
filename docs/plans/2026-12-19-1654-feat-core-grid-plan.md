---
title: Core Grid - Plan
type: feat
date: 2026-12-19
topic: core-grid
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-brainstorm
execution: code
---

# Core Grid - Plan

## Goal Capsule

- **Objective:** Any of the user's React apps can drop in one installed package and get a polished data grid that stays fast with 100,000 rows. The grid sorts by one or several columns, filters each column, searches everything at once, and can be used fully from the keyboard.
- **Means:** The first release of `@jxyeverfight/data-table`. TanStack Table supplies the row and column logic, and the package adds its own styling, virtual scrolling, filter menus and keyboard focus.
- **Product authority:** The user, as the package's author and as the developer of every app that will use it. This plan covers the core grid only. Column tools, editing, export, server mode and row details are later areas, not active scope (see How This Work Fits Together).
- **Open blockers:** None.

---

## Product Contract

### Summary

The first release of `@jxyeverfight/data-table` is a reusable React data grid built on TanStack Table.
It has its own Minimal look, with adjustable density and roundness, light and dark themes and an accent color.
It scrolls smoothly through 100,000 in-browser rows, sorts by one or several columns, and filters with text, number, date and checklist filters plus a quick search.
It supports keyboard cell focus and screen readers from the start.

### Problem Frame

Each of the user's React apps builds its own tables.
youth-congress has more than twenty hand-built Mantine tables with no virtual scrolling, column filters or keyboard navigation. Its larger data grids, in about 20 files, use mantine-react-table, a TanStack wrapper that is still in beta and ties them to Mantine; those grids already rely on column pinning, detail panels and row selection.
The apps don't share a UI library: youth-congress uses Mantine 7, QuizBowl, juancaloy and my-next-app use Tailwind 4, and bible-app (a Tauri app) uses neither.
So a Mantine-only table would serve one app.
Commercial grids cover the need, but row details, row grouping and checklist filters usually need a paid license.
The user wants one grid of their own that every app can share, and that can grow into a full-featured grid over later releases.

### Key Decisions

- **Reusable across all of the user's React apps, not built for youth-congress.** The grid must not assume any one app's UI library or data. Governs R1, R9. (session-settled: user-directed — chosen over a youth-congress-specific table: the user corrected the framing to "reusable by other projects, not only youth congress")
- **TanStack engine with the package's own styling.** The grid ships its own look and needs no Mantine or Tailwind. Governs R1, R5, R8, R9. (session-settled: user-directed — chosen over a Mantine-based grid and over a headless-plus-styled two-layer package: "using tanstack engine then add an elegant style to it")
- **Apps write TanStack's own column definitions.** The grid takes TanStack Table's column definitions and options directly and exposes the underlying table, instead of defining its own settings format. Governs R2, R4. (session-settled: user-approved — chosen over a settings format of its own (more to maintain for every future feature) and over a kit of parts assembled per app (look and behavior drift between apps): confirmed in the scoping synthesis)
- **The Minimal style is the base, with density and roundness adjustable.** Governs R5, R6, R7, R25. (session-settled: user-directed — chosen over the Crisp grid and Soft card directions shown in the style sketch: "Minimal is the one, the density and roundness should be configurable")
- **The target is 100,000 rows in the browser.** Governs R10, and sets the thresholds in Success Criteria. (session-settled: user-approved — chosen over 10,000 rows (less headroom) and 1,000,000 rows (needs heavier techniques that make everything else harder))
- **Sorting, filtering and virtual scrolling come first, and everything else waits.** Governs R10–R19 and Scope Boundaries. (session-settled: user-directed — the user's answer to what the first release needs: "sorting, filtering, virtual scroll first; rest can wait")
- **Server mode comes in a later release, and the first release must be ready for it.** Governs R24. (session-settled: user-approved — chosen over shipping server mode in the first release: a longer first release, and checklist values would need app-supplied data)
- **Filters are text, number, date and a checklist.** Governs R15–R18. (session-settled: user-approved — chosen over text, number and date filters only and over a single simple input per column)
- **Keyboard use is cell focus, like a spreadsheet, and it ships in the first release.** Retrofitting it after virtual scrolling would mean reworking the scrolling. Governs R20–R22. (session-settled: user-approved — chosen over row-only focus, which editing would later have to rework; kept in the first release per the scoping synthesis)
- **No pagination in the first release.** Virtual scrolling replaces it, and pagination returns later as an option.

---

<!-- ce-section: work-relationships -->
### How This Work Fits Together

This plan covers the **core grid**, which every later area builds on.
The breakdown below is the current understanding, not a committed roadmap.

- **Core grid** (this plan): styling and theming, virtual scrolling, sorting, filtering, quick search, keyboard cell focus.
  - **Row selection and pagination:** Depends on the core grid. Can proceed independently of the other later areas.
  - **Server mode** (app code fetches each sort, filter or page from a database such as Supabase): Depends on the core grid's controllable sort and filter state (R24). It shares the filter types and must supply checklist values from the server. Whether it includes infinite scroll is still to decide.
  - **Column tools** (resize, reorder, pin left or right, hide and show, column groups): Depends on the core grid's column virtualization and keyboard focus.
  - **Cell editing:** Depends on keyboard cell focus (R20).
  - **CSV export:** Depends on the core grid. It should export the sorted and filtered rows. Can proceed independently of the others.
  - **Row details** (expandable rows showing a nested grid or a custom panel): Depends on the core grid's virtual scrolling handling rows of different heights, and on keyboard focus moving into and out of the detail area. Still to decide: how deep nesting goes.

---

### Requirements

**Installing and using it**

- R1. The package installs into any React 19 app, whether it uses Mantine, Tailwind 4 or no UI library, and renders correctly without the app installing or configuring a UI library.
- R2. Apps define columns and table options with TanStack Table's own definitions, and can reach the underlying TanStack table for anything the grid doesn't cover.
- R3. The grid's components are client components, so a Next.js App Router page can import and render the grid without wrapping it. Column definitions that contain functions (custom cells, accessors, sort functions) must live in one of the app's client modules, and the README shows this pattern.
- R4. Any column can render custom cell content, such as badges, buttons and links, through its column definition.

**Look and theming**

- R5. The default look is the Minimal style:
  - no vertical cell lines, and only subtle dividers between rows
  - small, muted, uppercase column headers
  - generous row height, fixed for each density
  - a quiet hover highlight
  - a clear outline on the focused cell
- R6. Apps can choose at least three densities (compact, normal, comfortable), which change row height and cell padding.
- R7. Apps can set the corner roundness of the grid container and its menus and inputs, from square to fully rounded.
- R8. The grid ships light and dark themes. Apps can set an accent color and override individual theme values without editing the package.
- R9. Host-app global styles, such as Tailwind's base reset or Mantine's global styles, don't break the grid, and the grid's styles don't leak into the host app. Isolation covers the grid's own headers, rows, menus and inputs. Custom cell content (R4) keeps the host app's styles, such as Mantine components or Tailwind classes.
- R25. Long cell text is cut off with an ellipsis and shown in full on hover or keyboard focus, so rows keep a fixed height. Each column's width comes from its column definition, with a package default and a minimum.

**Scrolling and size**

- R10. The grid renders only the rows and columns in view, keeps the header fixed while scrolling, and meets the performance thresholds in Success Criteria at 100,000 rows × about 20 columns.

**Sorting**

- R11. Clicking a sortable column header cycles through ascending, descending and unsorted, and the header shows the current direction.
- R12. Shift-clicking another header adds it as a further sort key. Each sorted header shows its position in the sort order.
- R13. Sorting follows the column's data type: numbers numerically, dates chronologically, and text in natural order (so "item 2" comes before "item 10"). Columns can opt out of sorting.

**Filtering**

- R14. A quick search box filters rows by matching text across all searchable columns, and it combines with any column filters (a row must match both). Every column with a value is searchable by default, and the app can turn search off for a column.
- R15. Each filterable column opens a filter menu from its header, using one of four types:
  - text: contains, does not contain, equals, does not equal, starts with, ends with, blank, not blank
  - number: equals, does not equal, less than, at most, greater than, at least, between, blank, not blank
  - date: equals, before, after, between, blank, not blank
  - checklist
- R16. Text, number and date filters accept up to two conditions, joined by AND or OR. Filter changes take effect as the user types or ticks, with no Apply button, and a condition that isn't filled in yet is ignored. Escape or a click outside closes the menu.
- R17. The checklist filter lists the column's distinct values with a search box, select all, and an entry for blanks. It stays responsive when a column has thousands of distinct values.
- R18. Each column gets a default filter type based on its data. The app can override the type or turn filtering off for that column.
- R19. A header shows when its column is filtered. The user can clear one column's filter or all filters at once, and clearing all also empties the quick search (R14). When filters leave no rows, the grid says no rows match, which is a different message from the one for empty data. The app can replace or hide the empty-data content, so it can show its own loading state until a later loading overlay exists.

**Keyboard and accessibility**

- R20. One cell holds keyboard focus at a time, and the focus stays on the right cell as rows scroll in and out of view and after sorting or filtering. These keys move it:
  - arrow keys
  - Home and End within a row
  - Ctrl+Home and Ctrl+End to the first and last cell
  - Page Up and Page Down

  Focus follows records by a stable row id that the app supplies, and the README requires one whenever the data can be replaced or reloaded. When the focused cell contains buttons or links, Enter or F2 moves focus into them and Escape returns it to the cell. Controls inside cells are not separate Tab stops.
- R21. The header row is part of the arrow-key grid, so Up from the first row reaches it. On a focused header, Enter sorts, Shift+Enter adds to the sort and Alt+Down opens the filter menu. Filter menus work fully from the keyboard, and closing one returns focus to its header.
- R22. Screen readers get grid semantics, including the total row and column counts (not only the rendered ones), each header's sort state, and the focused cell's position.

**Ready for later releases**

- R23. Custom cells, the theme and the column definitions keep working unchanged when later releases add selection, pagination, column tools, editing, export or row details.
- R24. The app can read and set the current sort, filters and quick search, and is told when they change, so a later server mode can fetch data from that state and apps can save and restore a user's view.

### Acceptance Examples

- AE1. **Covers R11, R12.** **Given** rows sorted by Church ascending, **when** the user shift-clicks Age, **then** rows sort by Church and then by Age within each church, Church shows sort position 1 and Age shows position 2. **When** the user then plainly clicks Name, **then** the sort becomes Name ascending only.
- AE2. **Covers R16.** **Given** a number filter on Age set to "at least 18" OR "equals 15", **then** only rows with Age 15 or 18 and over remain. Switching the join to AND leaves no rows, and the grid shows the "no rows match" message.
- AE3. **Covers R17.** **Given** a Church column with 2,000 distinct values, **when** the user opens its checklist and types "kaya", **then** only matching values are listed. Select all then selects just those visible values. The user can also tick the blanks entry to include rows with no church.
- AE4. **Covers R14, R19.** **Given** a checklist filter on Gender = Female and a quick search of "grace", **then** only female rows containing "grace" in a searchable column remain. Clearing all filters removes the checklist filter and also empties the search box.
- AE5. **Covers R20.** **Given** focus on row 50,000, column Age, **when** the user sorts by Name, **then** focus stays on the same record and column, and the grid scrolls it into view. If filtering hides that record, focus moves to the nearest remaining row in the same column.
- AE6. **Covers R1, R9.** **Given** a Tailwind 4 app with Tailwind's base reset, a Mantine 7 app and a plain React app, **then** the grid looks the same in all three, and none of the host pages change appearance after the grid is added.

### Success Criteria

- With 100,000 rows × 20 columns in a demo page with generated data, on an ordinary laptop:
  - scrolling quickly shows no stutter and no blank rows during normal scrolling
  - sorting or filtering finishes in under one second
  - a checklist filter on a column with thousands of distinct values opens in under one second
- The grid installs and renders correctly in youth-congress (Mantine), one Tailwind 4 app and bible-app (Tauri), using only what the package README describes.
- A keyboard-only user can sort, filter, move through every cell and use buttons and links inside cells, and a screen reader announces headers, sort state and cell position.

### Scope Boundaries

**Deferred for later**

- Row selection and pagination
- Server mode, including any infinite scroll
- Column tools: resize, reorder, pin, hide and show, column groups
- Cell editing
- CSV export
- Row details
- Loading overlay and saving the user's view between visits (R24 makes saving possible; the feature itself is deferred)

**Outside this product's identity**

- Heavy spreadsheet-style features: pivot tables, row grouping with aggregation, built-in charts, Excel export, spreadsheet-style range selection and clipboard
- Versions for Vue, Angular or plain JavaScript
- Mobile-specific layouts, such as turning rows into cards on narrow screens

### Dependencies / Assumptions

- Every app that will use the grid runs React 19. This was checked in youth-congress, QuizBowl, juancaloy, my-next-app and bible-app.
- Touch scrolling should work, but the first release is designed and checked for desktop use with mouse and keyboard.
- The package publishes publicly under the user's `jxyeverfight` npm org. The repo is a bare package skeleton (`package.json`, `src/index.ts`, build config) with no component yet.

### Outstanding Questions

**Deferred to Planning**

- Which existing table in one of the user's apps must the first release replace, as proof it's usable? A hand-built youth-congress list keeps scope as it is; a mantine-react-table grid would pull column pinning, row selection or a loading state into the first release. The user chooses.

- Should TanStack Table be a dependency the package bundles, or a peer dependency the app installs alongside it?
- How should the styles be isolated so that R9 holds against Tailwind's base reset and Mantine's global styles?
- What exact row heights and paddings should each density use (R6), and what range does roundness cover (R7)?
- How are the checklist's distinct values computed and kept current at 100,000 rows without slowing sorting or filtering (R17)?
- How should the demo page and the performance checks be set up so the Success Criteria can be checked repeatably?

### Sources / Research

- TanStack Table and TanStack Virtual: https://tanstack.com/
- Earlier Mantine-based prototype of a smaller table (sorting, search, pagination, selection), kept in this repo's git history at commit `f0e4c6c`
- TanStack Table v9 (stable since 2026-08-04; 9.3.1 is current): https://tanstack.com/table/latest — the `useTable` + `tableFeatures` API, `sortFns`/`filterFns` slots, `table.Subscribe`
- TanStack Virtual 3.15 (`rangeExtractor`, `directDomUpdates`): https://tanstack.com/virtual/latest
- WAI-ARIA APG grid pattern: https://www.w3.org/WAI/ARIA/apg/patterns/grid/
- Floating UI (popover positioning without a UI library): https://floating-ui.com/

---

## Planning Contract

Product Contract preservation: Product Contract unchanged; Sources gained the four engine and standards references above.

### Key Technical Decisions

- KTD1. **TanStack Table v9 is a peer dependency (`@tanstack/react-table` ^9.3.1); TanStack Virtual (^3.15) and Floating UI are regular dependencies.** v9 column definitions are typed by the table's feature set (`ColumnDef<TFeatures, TData, TValue>`), so the app and the grid must share one copy of the engine for R2's "apps write TanStack's own column definitions" to type-check. The package also re-exports `createColumnHelper` bound to its feature set. Implements the Key Decision governing R2, R4. (session-settled: user-approved — chosen over a settings format of its own: less to maintain, consistent across apps)
- KTD2. **One module-level `dataTableFeatures` object, built once with `tableFeatures({...})`, registers column filtering, global filtering, sorting, faceting, their row models and the package's own `sortFns`/`filterFns`. The conditions filter is registered three times, once per data type (text, number, date), because v9 calls `resolveFilterValue` without the column, so each function must already know the type it parses.** v9 reads features once at mount and requires them in dependency order (column filtering before global filtering and faceting). The object and its type `DataTableFeatures` are exported. Apps cannot add features per render in the first release.
- KTD3. **Columns declare their data type in column `meta` (`type: 'text' | 'number' | 'date' | 'boolean'`), with auto-detection only for real `number`, `boolean` and `Date` values.** Supabase returns dates and numerics as strings, and TanStack's auto sort guesses from the first 10 rows. The declared type picks the sort function (R13), the default filter type (R18) and the search formatter (R14). Boolean columns sort false before true, default to the checklist filter with the values true and false, and are searched as the words "true" and "false". A typed `metaHelper` slot carries `type`, `filter` (override or `false`), `searchable`, `width`/`minWidth` and `align`.
- KTD4. **The package's own sort and filter functions replace TanStack's built-ins, all using keys precomputed once per data change.**
  - Text sort uses one shared `Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })` for natural order (R13).
  - Number and date sorts compare normalised numbers, so ISO date strings become timestamps once.
  - Blanks sort last in both directions. This is not done inside the sort functions, because TanStack negates their result for descending columns. Instead the grid's column defaults turn blank values (null, empty or whitespace-only strings) into `undefined` through a wrapped accessor and set `sortUndefined: 'last'`. The README notes that custom cells receive `undefined` for blank values.
  - Every column has `sortDescFirst: false`, so the first click is always ascending (R11).
  - Date sorting uses the full timestamp. Date filters and checklist values compare local calendar days, using a day number cached per cell, so "equals 2026-12-19" matches a timestamp later that day and timestamps on the same day merge into one checklist value.
  - Text filters and quick search compare against a lowercased, accent-folded key cached per cell, not recomputed per filter run.
  - The research behind this: v9's built-in alphanumeric sort and `includesString` re-lowercase values on every comparison, which at 100,000 rows threatens the one-second target.
- KTD5. **Filter state is a versioned, plain-JSON shape and is the public contract for R24.** Directional shape:
  - `conditions` filters hold `{ kind: 'conditions', join: 'and' | 'or', conditions: [{ op, value?, valueTo? }] }` with one or two entries.
  - `set` filters hold `{ kind: 'set', mode: 'include' | 'exclude', values: [...] }`, plus a reserved blanks token.
  - Date filter values are stored as `YYYY-MM-DD` days.
  - The checklist mode follows what the user did. Unticking values from all-selected stores exclude mode, so values that appear after a data reload stay visible. Ticking from none-selected, or Select all over a searched subset, stores include mode, so new values stay hidden. A stored filter therefore means the same thing whatever the list sizes.
  - Incomplete conditions live only in the open menu's draft state. They are never emitted to the app or applied, and `autoRemove` drops filters that end up empty (R16).
- KTD6. **The grid is built from `div`s with ARIA grid roles and laid out with CSS grid.** Rows are absolutely positioned and the header is sticky. Every row shares one `grid-template-columns` track list holding all column widths, and each rendered cell is placed with an explicit `grid-column`. That lets the rendered column range have gaps, which KTD7 and KTD10 need, where TanStack's official example uses left and right spacer cells that assume an unbroken range. Row height is fixed per density, so the row virtualizer uses fixed sizes and never measures (R10, R25).
- KTD7. **The focused row and column always stay rendered.** A custom `rangeExtractor` adds their indexes to the virtual range, so focus never falls to the page body while scrolling (R20). Focus uses roving `tabindex`, not `aria-activedescendant`, which is the react-data-grid approach for virtualized grids.
- KTD8. **The grid handles Tab itself and never rewrites the tabindex of app content.** While navigating cells, Tab and Shift+Tab move focus to the element before or after the grid. A `focusin` handler sends keyboard focus that lands on an in-cell control from outside the grid to the active cell. Clicking an in-cell control makes its cell active and enters the cell, so the click works normally. Enter or F2 enters a cell's controls and Escape leaves (R20, R23). This also covers controls the app renders later, such as a button that appears after its own state changes. Controls that portal out of a cell are unsupported in the first release, and the README says so.
- KTD9. **Styles ship as a separate stylesheet, never injected at runtime.**
  - The default `styles.css` is unlayered. It uses single prefixed-class selectors (`.jdt-…`) with no `:where()`, so Tailwind 4's preflight and Mantine's global styles can't override it.
  - No rule styles generic descendants, so custom cell content keeps host styling (R9).
  - Theming is CSS custom properties on the grid root; density, roundness and color scheme are `data-` attributes on it (R5–R8). The root also sets `color-scheme` so native inputs inside menus follow the dark theme.
  - Importing one CSS file is the only setup R1 allows, and the README says so.
- KTD10. **Filter menus use the native `popover` attribute inside the grid root, positioned with Floating UI, with `role="dialog"`.** Keeping them inside the root keeps the theme variables and style isolation. The top layer stops the scroll container from clipping them.
  - One menu host is a child of the grid root and a sibling of the `role="grid"` element, never inside a header cell. So keys typed in the menu don't reach the grid's key handling, and the dialog isn't nested in the grid.
  - While a menu is open, its column is added to the column range, so horizontal scrolling can't unmount the header it returns focus to.
  - The header's filter button is not a Tab stop. The keyboard reaches it only through Alt+Down on the header cell.
  - On open, focus moves to the menu's first control (the checklist search box, or the first operator select). Tab cycles inside the menu.
  - The virtualized checklist is one Tab stop: a listbox of checkbox options moved through with Up and Down and toggled with Space, with `aria-setsize` and `aria-posinset`.
  - Escape returns focus to the header cell (R21). An outside click closes the menu without moving focus. CSS anchor positioning is avoided because older WebKit WebViews in Tauri lack it.
- KTD11. **The grid uses one controlled-state path for R24.** `sorting`, `columnFilters` and `globalFilter` each accept a value plus an `on…Change` callback, or run uncontrolled with an `initial…` value. The prop is always authoritative.
  - Text inputs show each keystroke at once from local input state. After about 150 ms of inactivity one step commits the value.
  - Uncontrolled, the commit writes table state inside a React transition. Controlled, it calls `on…Change`, and rows recompute when the app passes the value back.
  - The grid owns `features`, row models, `sortFns`/`filterFns` and the slices above. The app may pass other TanStack options through (`getRowId`, `meta`, `columns`, `data`). Grid-owned options are rejected by the types.
- KTD12. **The build keeps tsup (already in the skeleton, 9.0.0 current) and adds a CSS build step and `exports` entries for both stylesheets.** tsup's README now points to tsdown. The switch is deferred until tsup actually blocks something, because tsup currently does everything this release needs.
- KTD13. **Tests run in a real browser.** Engine logic (sort and filter functions, state shape) is unit-tested with Vitest in Node. Everything that renders runs in Vitest Browser Mode with Playwright Chromium, because jsdom and happy-dom have no layout and the virtualizer renders no rows there. Accessibility is checked with axe in the same browser tests.
- KTD14. **The benchmark comes before the UI.** A Playwright benchmark at 4× CPU throttling is the reference for "an ordinary laptop" in Success Criteria. It covers 100,000 rows × 20 columns, sorting, a text filter, the checklist distinct-value build and scroll frames (via a Long Animation Frames observer). If the engine misses one second, the fix stays inside the engine layer before any UI depends on it.

### High-Level Technical Design

How the pieces connect. App state flows down through the engine into the virtualized view, and user actions flow back up as state changes:

```mermaid
flowchart TB
  App[App: columns, data, getRowId, controlled state] --> DT[DataTable component]
  DT --> Engine[useTable with dataTableFeatures]
  Engine --> RM[Row models: filtered then sorted]
  RM --> VR[Row virtualizer, fixed height per density]
  DT --> VC[Column virtualizer with spacer cells]
  VR --> Body[Body rows and cells]
  VC --> Body
  VC --> Header[Sticky header: sort, filter buttons]
  Header --> Menu[Filter popover: conditions or checklist]
  Menu -->|onColumnFiltersChange| Engine
  Search[Quick search] -->|onGlobalFilterChange| Engine
  Focus[Focus controller: roving tabindex] --> VR
  Focus --> VC
  Engine -->|state changes| App
```

Where keyboard focus can be, and what moves it (R20, R21). This shows the intended behavior:

```mermaid
stateDiagram-v2
  [*] --> BodyCell: Tab into grid
  BodyCell --> BodyCell: arrows, Home/End, PageUp/Down
  BodyCell --> HeaderCell: Up from first row
  HeaderCell --> BodyCell: Down
  HeaderCell --> FilterMenu: Alt+Down
  FilterMenu --> HeaderCell: Escape or close
  BodyCell --> InsideCell: Enter or F2 on interactive content
  InsideCell --> BodyCell: Escape
  BodyCell --> [*]: Tab out of grid
```

How a column filter value is applied to a row. Text, number and date columns take the conditions branch; checklist columns take the set branch:

```mermaid
flowchart TB
  F[Filter value from state] --> K{kind}
  K -->|conditions| C[Resolve each complete condition against the cached typed key]
  C --> J{join}
  J -->|and| A[All conditions pass]
  J -->|or| O[Any condition passes]
  K -->|set| S[Build Set once per filter value]
  S --> M{mode}
  M -->|include| I[Row value in set]
  M -->|exclude| E[Row value not in set]
  A --> G[Also must pass quick search]
  O --> G
  I --> G
  E --> G
```

### Assumptions

These are defaults chosen without asking you, because the hands-off run has no one to answer. Correct any of them:

- The checklist search box only narrows the list of values; it doesn't filter the grid by itself. Select all ticks the values currently visible in the list and leaves hidden ticks alone (AE3).
- Blank means null, undefined, an empty string or only whitespace. Negative operators ("does not contain", "does not equal") keep blank rows.
- Quick search matches each cell's value as formatted for its type, ignores case and accents, and treats the whole query as one piece of text.
- A plain click on a column that is already part of a multi-sort makes it the only sort column, at its next direction in the cycle (R11, R12).
- After a data update the grid keeps its scroll position and doesn't jump to the focused record. It scrolls only after a sort or filter the user started (AE5).
- In AE5, "nearest remaining row" means the next row below the old position, or the one above it at the end of the list. If no rows remain, focus moves to the same column's header.
- When the data is empty the empty-data message wins over the no-match message. Both can be replaced by the app (R19), and the no-match message includes a "Clear filters" button.
- `colorScheme` is a prop: `'light'`, `'dark'` or `'auto'` (follows the OS). The README shows how to wire it to Mantine's and Tailwind's dark-mode toggles.
- The grid takes the host app's font family and controls everything else. So AE6's "looks the same" means the same layout, spacing and colors, with each app's own font.
- The checklist lists values in natural ascending order, with blanks first, and shows no counts.
- `aria-rowcount` is the number of rows after filtering plus one for the header row. A polite announcement says the new row count after filters settle, and the sort after it changes.
- The date filter uses the browser's native date input, so dates are typed or picked the same way as everywhere else in the user's browser.

### Considered and Not Built

- **An opt-in `styles.layer.css` for apps that use CSS layers.** The unlayered default already beats Tailwind's preflight and Mantine's global styles, and no app needs layers. Adding the export later is cheap if an app does.
- **A second way to reach the table instance (`onTableReady`).** The imperative ref covers R2. Add the callback only if an app can't use a ref.
- **Development warnings for missing or duplicate row ids, a `data` array recreated every render, or grid-owned options passed through.** Each mistake shows up at once in the developer's own session (focus jumps, the grid lags) and the types reject grid-owned options. The README requirement for `getRowId` stays.

### Implementation Constraints

- Target React 19 and the browsers Next.js 16 supports, plus Tauri 2's WebViews.
- No dependency on Mantine, Tailwind or any UI library (R1).
- Filter menus need the native popover API: WebKit 17+ (Safari 17, so macOS Sonoma or newer for Tauri's WKWebView) and Chromium 114+. The README states this minimum for Tauri apps.
- Mantine fixture tests use Mantine 7, the version youth-congress actually runs.

---

## Implementation Units

```mermaid
flowchart TB
  U1 --> U2
  U2 --> U3
  U2 --> U4
  U4 --> U5
  U4 --> U6
  U5 --> U7
  U6 --> U7
  U5 --> U8
  U6 --> U8
  U7 --> U8
  U8 --> U9
```

### U1. Package scaffold, build and test harness

- **Goal:** Turn the bare skeleton into a buildable, testable package with the right dependency shape, CSS outputs and a demo page.
- **Requirements:** R1, R3; KTD1, KTD9, KTD12, KTD13.
- **Dependencies:** None.
- **Files:**
  - `package.json`
  - `tsup.config.ts`
  - `tsconfig.json`
  - `vitest.config.ts`
  - `playground/index.html`
  - `playground/main.tsx`
  - `playground/vite.config.ts`
  - `src/index.ts`
  - `src/styles/styles.css`
  - `README.md`
  - `test/smoke.browser.test.tsx`
- **Approach:**
  1. Dependencies: peer `react`, `react-dom` ^19 and `@tanstack/react-table` ^9.3.1; regular `@tanstack/react-virtual` ^3.15 and `@floating-ui/dom`. Dev dependencies cover building, Vitest with Browser Mode and Playwright, Vite and axe.
  2. `exports` entries for the JS entry and `./styles.css`. Mark the CSS file in `sideEffects`.
  3. Keep the `"use client"` banner (R3). Add a build step that copies `styles.css` into `dist`.
  4. Fix the `package.json` description and README, which still say "Mantine data table".
  5. Scripts: `build`, `typecheck`, `test` (Node unit), `test:browser` (builds first, so the smoke test imports a current `dist`), `test:fixtures`, `bench`, `playground`.
- **Execution note:** Mostly packaging. Prove it with a build plus an install smoke test from a packed tarball, not unit tests.
- **Test scenarios:**
  - A browser smoke test renders an empty placeholder component exported from the package entry, imported through the built `dist`, without errors.
  - The packed tarball contains `dist/index.js`, `dist/index.cjs`, the type files and the stylesheet, and nothing from `playground/` or `test/`.
- **Verification:** `build`, `typecheck` and `test:browser` all pass, and the playground opens in a browser.

### U2. Engine: features, column meta, sort and filter functions, state shape

- **Goal:** All sorting, filtering and search logic, independent of rendering and fast enough for 100,000 rows.
- **Requirements:** R2, R11, R13–R18, R24; KTD2–KTD5.
- **Dependencies:** U1.
- **Files:**
  - `src/engine/features.ts`
  - `src/engine/columnMeta.ts`
  - `src/engine/keys.ts`
  - `src/engine/sortFns.ts`
  - `src/engine/filterFns.ts`
  - `src/engine/filterState.ts`
  - `src/engine/defaultFilterType.ts`
  - `src/engine/*.test.ts`
- **Approach:**
  1. Build `dataTableFeatures` in dependency order, export its type and a bound `createColumnHelper`.
  2. Build the key cache lazily per column: a normalized sort key, a lowercased and accent-folded search string, and for dates a local day number. A column's keys are built on its first sort, filter or search, and dropped when the `data` reference changes (a WeakMap keyed by the data array).
  3. Sort functions per KTD4. The column defaults set `sortDescFirst: false`, `sortUndefined: 'last'` and the blank-to-`undefined` accessor wrapper.
  4. Three conditions filter functions (text, number, date), chosen by the column default from `meta.type`. Each one's `resolveFilterValue` drops incomplete conditions and parses values for its own type once, plus `autoRemove` for empty filters (KTD2, KTD5).
  5. A `set` filter function that builds its Set once in `resolveFilterValue`. Faceted unique values normalize dates so equal dates merge.
  6. A global filter function that uses the cached search strings and respects `meta.searchable` (R14).
  7. Type guards and a version number for the filter-state shape.
- **Execution note:** Implement test-first. These functions are pure, and the requirements give exact behavior.
- **Patterns to follow:** `dist/features/column-filtering/filterFns.js` and `row-sorting/sortFns.js` in `@tanstack/table-core` 9.3.1, for the `resolveFilterValue`/`autoRemove` contract.
- **Test scenarios:**
  - Text natural sort orders "item 2" before "item 10" and ignores case.
  - Number sort on numeric strings ("9", "10") orders numerically when `meta.type` is `number`.
  - Date sort on ISO strings from Supabase orders chronologically when `meta.type` is `date`.
  - Blank values sort last in both ascending and descending order.
  - The first sort on a number column is ascending.
  - Covers AE2. A number filter of "at least 18" OR "equals 15" keeps ages 15, 18 and 40 and drops 16 and 17. The same filter with AND keeps nothing.
  - A two-condition filter with an empty second condition behaves like the first condition alone.
  - A filter whose conditions are all empty is auto-removed from state.
  - "Does not contain" keeps rows whose cell is blank.
  - "Blank" matches null, undefined, "" and "   ".
  - Covers AE3. A set filter in include mode with blanks ticked keeps rows with no church.
  - A set filter stored in exclude mode still shows a value that first appears after a data reload, and one stored in include mode keeps hiding it, whatever the list sizes.
  - Unticking values from all-selected produces exclude mode; ticking from none-selected produces include mode.
  - A date "equals 2026-12-19" filter matches a timestamp at 15:30 local time that day.
  - Two timestamps on the same local day appear as one checklist value.
  - A boolean column sorts false before true with blanks last, and defaults to the checklist filter.
  - Quick search "grace" matches "Grace Baptist" and "gráce", and skips a column with `searchable: false`.
  - Quick search matches a date column formatted for display.
  - Default filter type: `meta.type` number gives a number filter; a column of `Date` values with no meta gives a date filter; `filter: false` disables filtering.
  - Filter state round-trips through `JSON.stringify` and `JSON.parse` unchanged, and the type guard rejects an unknown version.
- **Verification:** All engine tests pass, and a column helper typed with the exported features type is accepted where `ColumnDef<DataTableFeatures, Row>` is expected.

### U3. Performance benchmark harness

- **Goal:** Measure the Success Criteria early and repeatably, before any UI depends on the engine.
- **Requirements:** R10, R17, Success Criteria; KTD14.
- **Dependencies:** U2. U4 adds the scroll benchmark.
- **Files:**
  - `bench/generate.ts`
  - `bench/engine.bench.ts`
  - `bench/README.md`
- **Approach:**
  1. A seeded generator for 100,000 rows × 20 columns: mixed text, numbers, ISO dates, blanks, and a column with about 2,000 distinct values.
  2. Run in Playwright Chromium with CDP CPU throttling at 4×. Time a sort on text, number and date columns, a text filter, a checklist distinct-value build and a combined filter plus search. Time the first sort and first quick search cold, right after mounting new data, so the lazy key build is included, and time a full `data` replacement followed by a sort.
  3. Each measurement fails if it exceeds 1,000 ms.
  4. The scroll benchmark, added in U4, scrolls with per-frame `scrollTop` steps at a fast-scroll speed. After each step it checks that rendered rows cover the viewport with no gap, and it fails on any long animation frame over 50 ms.
  5. `bench/README.md` records the machine model alongside the numbers, so the 4× throttle reference can be reproduced.
- **Execution note:** Run this right after U2. If anything misses the threshold, fix the engine before starting U4.
- **Test expectation:** The benchmark is itself the test. Its pass or fail thresholds are the Success Criteria numbers.
- **Verification:** `bench` reports every measurement under one second at 4× throttling, and the numbers are recorded in `bench/README.md`.

### U4. Grid shell: virtualized layout, theming and empty states

- **Goal:** A `<DataTable>` that renders 100,000 rows smoothly in the Minimal style, with themes, density and roundness, and correct empty and no-match states.
- **Requirements:** R1, R4–R10, R19 (messages), R22 (counts), R25; KTD6, KTD7 (range extractor hook), KTD9.
- **Dependencies:** U2.
- **Files:**
  - `src/DataTable.tsx`
  - `src/layout/useGridVirtualizers.ts`
  - `src/layout/Cell.tsx`
  - `src/layout/HeaderRow.tsx`
  - `src/layout/EmptyState.tsx`
  - `src/layout/Toolbar.tsx`
  - `src/styles/styles.css`
  - `src/styles/tokens.css`
  - `src/DataTable.browser.test.tsx`
  - `bench/scroll.bench.ts`
  - `playground/main.tsx`
- **Approach:**
  1. CSS-grid layout per KTD6. The sticky header sits inside the scroll container.
  2. A toolbar above the grid, inside the root and themed: the quick search on the left, and on the right "Clear all" plus a filtered-state indicator. A prop hides it. It comes before the grid in Tab order.
  3. Fixed row height from the density attribute. A density change updates the virtualizer's row size and keeps the top visible row anchored.
  4. Column widths come from `meta.width`, with a package default and `meta.minWidth`.
  5. Overflowing text gets an ellipsis. The full value appears in a themed tooltip inside the grid root on hover and on keyboard focus, only when the text is actually cut off (`scrollWidth > clientWidth`) and only for default-rendered cells. Escape dismisses it.
  6. Theme tokens as CSS custom properties, with `data-density`, `data-radius` and `data-color-scheme` on the root (KTD9).
  7. `emptyState` and `noMatchState` props can replace or hide each message, and empty data wins (Assumptions).
  8. `aria-rowcount` and `aria-colcount`, plus `aria-rowindex` and `aria-colindex` on rendered cells.
- **Patterns to follow:** TanStack Virtual's official virtualized-columns example and Table v9's `table.Subscribe` for header-only re-renders.
- **Test scenarios:**
  - With 100,000 rows, only rows in view plus overscan are in the DOM, and scrolling to the bottom shows the last row.
  - The header stays visible after scrolling down 50,000 rows.
  - With 20 columns in a narrow container, only visible columns plus overscan render, and horizontal scrolling reveals the last column.
  - A custom cell rendering a button and a badge shows them in the cell.
  - Switching density from normal to compact changes row height, and the first visible row stays the same.
  - Each roundness setting changes the container and input corner radius.
  - Dark color scheme changes the background and text tokens.
  - Long text in a narrow column is cut off with an ellipsis, and its full value appears on hover and when the cell gets keyboard focus.
  - Setting an accent color changes the focus outline color, and overriding one theme token changes only that token's rendered color.
  - Empty data shows the empty message; data with a filter that matches nothing shows the no-match message with "Clear filters"; empty data with an active filter shows the empty message.
  - An app-supplied `emptyState` replaces the built-in message, and `emptyState={null}` hides it.
  - `aria-rowcount` equals filtered rows plus one.
- **Verification:** The browser tests pass, the playground scrolls 100,000 rows smoothly, and `bench/scroll.bench.ts` passes.

### U5. Sorting interaction

- **Goal:** Mouse and keyboard sorting with clear indicators and announcements.
- **Requirements:** R11–R13, R21 (sort keys), R22 (sort state); KTD4.
- **Dependencies:** U4.
- **Files:**
  - `src/layout/HeaderCell.tsx`
  - `src/a11y/LiveRegion.tsx`
  - `src/sorting.browser.test.tsx`
- **Approach:**
  1. Click cycles ascending → descending → none. Shift-click adds or cycles a column within the multi-sort. A plain click on a multi-sorted column makes it the only sort (Assumptions).
  2. The direction arrow and the sort-position number render inside `table.Subscribe` on the sorting state.
  3. `aria-sort` sits on every sorted header. Secondary headers include their sort position in their accessible description (for example "sort priority 2"). The polite live region announces each change.
- **Test scenarios:**
  - Covers AE1. Sort Church ascending, then shift-click Age: rows order by Church then Age, and the headers show 1 and 2. Then a plain click on Name leaves only Name ascending.
  - Three clicks on one header return it to unsorted.
  - A column with sorting disabled ignores clicks and shows no indicator.
  - After a sort, the live region contains the column name and direction.
  - Covers AE1. After the Church-then-Age sort, both headers carry `aria-sort`, and Age's description includes its sort position.
- **Verification:** The sorting browser tests pass.

### U6. Filtering interaction: quick search, filter menus, checklist

- **Goal:** The search box and the per-column filter menus, applied live, with indicators and clearing.
- **Requirements:** R14–R19, R21 (opening menus); KTD5, KTD10, KTD11.
- **Dependencies:** U4.
- **Files:**
  - `src/filtering/QuickSearch.tsx`
  - `src/filtering/FilterMenu.tsx`
  - `src/filtering/ConditionsFilter.tsx`
  - `src/filtering/ChecklistFilter.tsx`
  - `src/filtering/useDraftFilter.ts`
  - `src/filtering.browser.test.tsx`
- **Approach:**
  1. The header filter button opens the single menu host per KTD10, positioned with Floating UI against that header.
  2. The conditions editor shows the operator lists from R15, the second condition and the AND/OR join. A draft holds incomplete input, and only complete conditions are committed (KTD5).
  3. Dates use the native date input (Assumptions).
  4. The checklist reads faceted unique values only for the open column. Its list is virtualized for thousands of values, with a search box, select all over the visible values, and a blanks entry.
  5. Changes commit live per KTD11. Keyboard behavior inside the menu, and on closing it, follows KTD10. The live region announces the new row count after a filter or search commits.
  6. A filtered indicator on the header. Clear in the menu removes one filter. "Clear all" (in the toolbar and the no-match message) removes every column filter and the quick search, and leaves sorting alone.
- **Test scenarios:**
  - Covers AE2. Entering "at least 18" OR "equals 15" in the Age menu shows only matching rows, and switching to AND shows the no-match message.
  - Covers AE3. With 2,000 church values, typing "kaya" in the checklist search lists only matching values, select all ticks just those, and ticking blanks adds rows with no church.
  - Covers AE4. A Gender = Female checklist plus the quick search "grace" leaves only female rows containing "grace". Clear all removes both and empties the search box.
  - Typing a first condition updates rows without pressing any button. A second condition with no value has no effect.
  - The header shows the filtered indicator while a filter is active, and it disappears after Clear.
  - The filter menu is not clipped by the scroll container, and it uses the grid's dark theme when the grid is dark.
  - Escape closes the menu and focus returns to its header cell.
  - Opening a menu with Alt+Down focuses its first control; Tab stays inside the menu; in the checklist, Down moves between values and Space toggles one.
  - Scrolling horizontally while a menu is open keeps it open, and Escape still returns focus to its header.
  - After a filter commits, the live region announces the new row count.
  - A column with `meta.filter: false` shows no filter button.
- **Verification:** The filtering browser tests pass, and the U3 benchmarks still pass with filters applied through the UI.

### U7. Keyboard navigation and accessibility

- **Goal:** Spreadsheet-style cell focus that survives virtualization, sorting, filtering and data reloads, with full screen-reader semantics.
- **Requirements:** R20–R22, R23 (tab stops), AE5; KTD7, KTD8.
- **Dependencies:** U4, U5, U6.
- **Files:**
  - `src/a11y/useFocusController.ts`
  - `src/a11y/useCellTabStops.ts`
  - `src/a11y/keyboard.browser.test.tsx`
  - `src/a11y/axe.browser.test.tsx`
- **Approach:**
  1. Focus state is a pair of row id and column id, following the state diagram above.
  2. Roving `tabindex` puts exactly one tab stop in the grid. The `rangeExtractor` keeps the focused row and column rendered.
  3. Keys follow R20 and R21. Alt+Down is Option+Down on macOS, and the README documents both.
  4. Tab handling and entering cells per KTD8.
  5. After sorting or filtering, focus follows the row id. If the row was filtered out, focus moves to the nearest remaining row or, with no rows left, to the header (Assumptions). After a data reload, focus stays on the row id without scrolling.
  6. A mouse click on a cell moves focus there; a click on a control inside a cell follows KTD8.
- **Test scenarios:**
  - Arrow keys move focus one cell, Home and End jump within the row, Ctrl+Home and Ctrl+End jump to the first and last cell, and Page Down moves by one page.
  - Covers AE5. With focus on row 50,000 in the Age column, sorting by Name keeps focus on the same record and column and scrolls it into view.
  - Covers AE5. Filtering out the focused record moves focus to the nearest remaining row in the same column, and filtering out every row moves focus to the column header.
  - Scrolling the focused row far out of view by mouse and then pressing an arrow key continues from the focused cell instead of losing focus.
  - Up from the first row focuses the header. On a header, Enter sorts, Shift+Enter adds to the sort and Alt+Down opens the filter menu.
  - On a cell with a button, Tab leaves the grid, Enter moves focus to the button, activating it fires its handler, and Escape returns focus to the cell.
  - A button that appears in a cell after its own state changes is still skipped by Tab.
  - With focus in column 1, scrolling horizontally until that column is off-screen leaves the visible columns at the same x positions as when nothing is pinned.
  - Replacing `data` with a new array containing the same ids keeps focus on the same record.
  - axe reports no violations for the grid in light and dark themes, with a filter menu open.
- **Verification:** The keyboard and axe browser tests pass, and a manual pass with a screen reader in the playground announces headers, sort state and cell position.

### U8. Controlled state API and public surface

- **Goal:** Let apps read, set and observe sort, filters and search, and finalize the exported API.
- **Requirements:** R2, R24; KTD5, KTD11.
- **Dependencies:** U5, U6, U7.
- **Files:**
  - `src/DataTable.tsx`
  - `src/types.ts`
  - `src/index.ts`
  - `src/state.browser.test.tsx`
  - `test/types.test-d.ts`
- **Approach:**
  1. Props: `sorting`/`onSortingChange`/`initialSorting`, `columnFilters`/`onColumnFiltersChange`/`initialColumnFilters` and `globalFilter`/`onGlobalFilterChange`/`initialGlobalFilter`.
  2. A `tableOptions` pass-through for the options listed in KTD11.
  3. An imperative ref exposes the TanStack table instance (R2).
  4. Final exports: `DataTable`, `createColumnHelper`, `dataTableFeatures`, the types and the filter-state guards.
- **Test scenarios:**
  - A controlled `sorting` prop set by the app changes row order, and a header click calls `onSortingChange` with the new state without changing order until the app passes it back.
  - Setting `columnFilters` to a saved JSON value restores the same visible rows and header indicators.
  - Typing in the quick search fires `onGlobalFilterChange` once after the debounce, not on every keystroke.
  - A controlled quick search shows the typed text at once but filters rows only after the app passes the value back.
  - Uncontrolled mode with `initialSorting` sorts on first render.
  - The table instance from the ref reports the same sorted row count as the grid.
  - A type test confirms that columns built with the exported `createColumnHelper` are accepted, and that passing a grid-owned option such as `features` through `tableOptions` is a type error.
- **Verification:** The state browser tests and the type tests pass.

### U9. Documentation and host-app fixtures

- **Goal:** Prove R1, R9 and AE6 in real host setups, and document everything an app needs.
- **Requirements:** R1, R3, R8, R9, AE6, Success Criteria (install using the README only); KTD8, KTD9.
- **Dependencies:** U8.
- **Files:**
  - `README.md`
  - `fixtures/tailwind4/`
  - `fixtures/mantine7/`
  - `fixtures/plain/`
  - `fixtures/fixtures.spec.ts`
  - `playwright.fixtures.config.ts`
- **Approach:**
  1. README:
     - install with the peer dependency
     - the one CSS import
     - the Next.js client-file pattern for column definitions (R3)
     - why `getRowId` is required
     - theming tokens, density, roundness and `colorScheme`, including wiring for Mantine and Tailwind dark mode
     - keyboard shortcuts
     - the controlled-state shape
     - blank values reach custom cells as `undefined`
     - known limits: portaled cell controls, no pagination yet, the WebKit minimum for Tauri
  2. Three minimal Vite fixture apps, one each for Tailwind 4 with its preflight, Mantine 7 with its global styles, and plain React. Each installs the packed tarball and renders the same grid with a Mantine badge or Tailwind-styled button in a custom cell.
  3. `test:fixtures` builds, packs, installs the tarball into each fixture, then runs Playwright Test with one web server per fixture. It screenshots the grid in each fixture and compares layout and colors. It also checks that a host element outside the grid keeps its styles.
- **Test scenarios:**
  - Covers AE6. The grid's header height, row height, padding, border and background colors match across the three fixtures, with only the font family allowed to differ.
  - A Tailwind-styled button inside a custom cell in the Tailwind fixture keeps its Tailwind styles.
  - A Mantine `Badge` inside a custom cell in the Mantine fixture keeps its Mantine styles.
  - An element outside the grid in each fixture looks the same with and without the grid's stylesheet loaded.
- **Verification:** The fixture tests pass, and following only the README in a fresh fixture produces a working grid.

---

## Verification Contract

These scripts are created in U1 and run from the repo root.

| Gate | Command | Proves | Units |
|---|---|---|---|
| Types | `npm run typecheck` | Public types and column-definition compatibility | All |
| Engine | `npm test` | Sort, filter, search and state-shape behavior | U2 |
| Browser | `npm run test:browser` | Rendering, virtualization, interaction, keyboard, axe, controlled state | U1, U4–U8 |
| Fixtures | `npm run test:fixtures` | The packed tarball installs and renders identically under Tailwind 4, Mantine 7 and plain React, without changing host styles | U9 |
| Performance | `npm run bench` | Every Success Criteria timing under 1 s at 4× CPU throttling (cold and warm), no long animation frames over 50 ms, no blank rows while scrolling | U3, U4, U6 |
| Build | `npm run build`, then `npm pack --dry-run` | Both module formats, the types, the stylesheet, nothing extra in the tarball | U1 |

---

## Definition of Done

- Every gate in the Verification Contract passes.
- Every R-ID and AE-ID in the Product Contract is covered by at least one unit's test scenarios or verification.
- The playground shows 100,000 generated rows with sorting, filtering, search, keyboard focus, density, roundness and both themes working.
- `bench/README.md` records the measured numbers.
- The README covers every item in U9's approach.
- No abandoned experiments, dead code or leftover debug output remain in the diff.
- The open question about which real table the first release replaces is still recorded for the user, not decided by the build.
