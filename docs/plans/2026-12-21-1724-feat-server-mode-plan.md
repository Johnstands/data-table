---
title: Server Mode - Plan
type: feat
date: 2026-12-21
topic: server-mode
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-brainstorm
execution: code
builds_on: docs/plans/2026-12-21-0938-feat-row-details-plan.md
---

# Server Mode - Plan

## Goal Capsule

- **Objective:** Screens in the user's apps whose tables are too big to load into the browser at once (registrations, delegates, vouchers in Supabase) can use this grid and keep its sorting, filters, search, selection and export.
- **Means:** Server mode in release 0.5 of `@jxyeverfight/data-table`: the grid shows one page at a time and asks the app for each page, sort, filter and search.
- **Product authority:** The user, as the package's author and the developer of every app that uses it.
- **Open blockers:** None.
- **Stop conditions:** Stop and ask if a requirement can't be met without changing behavior for grids that load all their rows (R123), or if a feature from 0.1–0.4 can't work in server mode as R116–R120 describe.
- **Execution profile:** One feature branch and PR.
- **Who ships:** The implementer opens the PR; the user merges and decides when to release.

---

## Product Contract

### Summary

Release 0.5 adds server mode.
The grid shows one page of rows and asks the app for the rows and total count of each page, sort, filter or search the user picks.
An app connects either a fetch function that the grid calls, or its own fetching through controlled state.
Checklist filters, Select all, CSV export, editing and row details all keep working, each in the way a server-backed table needs.

### Problem Frame

The user's apps keep their records in Supabase, and some tables are too large to load into the browser at once.
Every grid feature in 0.1–0.4 assumes all rows are in memory: sorting, filters, search, checklist values, Select all and CSV export all work on the loaded array.
A large screen today must either load everything first or give those features up.
The first release was built so server mode could be added later without breaking anything: sort, filters, search and paging are already readable, settable and reported to the app (R24).

### Key Decisions

- **Pages, not infinite scroll.** The grid shows one page at a time with the existing pager; each change asks the app for that page plus the total count. Governs R102, R103. (session-settled: user-approved — chosen over infinite scroll and over offering both)
- **Two ways to connect, on the same state.** A fetch function the grid calls and manages, and controlled props for apps that fetch themselves (for example with React Query). Governs R104–R106. (session-settled: user-directed — chosen over only a fetch function and over only controlled props)
- **Checklist values come from the app.** A checklist column in server mode gets its values from a list or function the app supplies; counts are optional; without one the column falls back to a text filter. Governs R112. (session-settled: user-approved — chosen over values from the loaded page and over no checklists in server mode)
- **Select all: the page, then all matching.** The header checkbox selects the page; a bar then offers to select every matching row, which the app receives as "all rows matching this view, minus any unticked" rather than a list of ids. Governs R113, R114. (session-settled: user-approved — chosen over page-only and over fetching every matching id)
- **CSV export fetches every page.** The grid fetches page after page with the current view, builds the same CSV as 0.3, and shows progress with Cancel. Governs R117, R118. (session-settled: user-approved — chosen over exporting the current page, an app-made export, and no export)
- **Keep the old rows while loading.** Rows stay on screen, dimmed and not clickable, with a thin progress bar until the new page arrives; the very first load shows placeholder rows. Governs R108. (session-settled: user-approved — chosen over placeholder rows on every fetch and over an overlay spinner)
- **A failed fetch keeps the rows and offers Retry.** The last good rows stay, a bar shows the app's error with Retry, and the user's chosen view stays selected. Governs R109. (session-settled: user-approved — chosen over clearing the rows and over reverting the user's change)
- **No refetch after a saved edit.** The saved value stays and the row stays put until the next view change; the app can ask the grid to refetch. Governs R119. (session-settled: user-approved — chosen over refetching after every save)

---

<!-- ce-section: work-relationships -->
### How This Work Fits Together

This plan covers **server mode**, release 0.5.
It builds on the controllable sort, filter, search and pagination state from 0.1 (R24), the pager and selection from 0.2, editing and CSV export from 0.3, and row details from 0.4.

- **Infinite scroll**: deferred; this plan's paging should not prevent adding it later.
- **A ready-made Supabase helper** (turning the grid's view into a Supabase query): deferred; the guide shows how to write that translation by hand.

---

### Requirements

Numbering continues from the row details plan's R86–R101.

**Turning it on and paging**
- R102. Server mode is off unless the app turns it on; with it off, the grid looks and behaves as in 0.4.
- R103. In server mode the grid shows one page at a time with the pager, using the total count the app reports. Changing page, page size, sort, any filter or the quick search asks for new rows; a sort, filter or search change goes back to the first page.

**Connecting the data**
- R104. The app can give the grid a function that receives the current view (page, page size, sort, filters, search) and returns that page's rows and the total count. The grid calls it whenever the view changes and when it first shows.
- R105. Alternatively, the app can fetch on its own: it is told when the view changes, as since 0.1, and passes the rows, the total and whether it is loading back to the grid.
- R106. The grid describes the view; the app's query does the sorting, filtering and searching. Filters arrive in the grid's own documented format, including the operator, values and text/number/date type of each filter.
- R107. When the view changes again before a reply arrives, the older reply is ignored, so the grid never shows rows for a view the user has left.

**Loading and errors**
- R108. While new rows load, the current rows stay on screen, dimmed and not clickable, with a thin progress bar under the header. The first load, with nothing to show yet, shows placeholder rows.
- R109. When a fetch fails, the last good rows stay, and a bar under the header shows the app's error message with a Retry button that asks for the same view again. A failed first load shows the message where the empty state would be.
- R110. The app can ask the grid to fetch the current view again, for example after changing data elsewhere.
- R111. The empty and no-match states from 0.1 still show when a page comes back with no rows, depending on whether any filter or search is applied.

**Filters and search**
- R112. A checklist column in server mode lists values the app supplies for it, as a fixed list or a function that may load them; counts next to each value are optional. A checklist column with no supplied values shows a text filter instead.
- R113. The quick search is sent to the app as text; which columns it searches is the app's choice.

**Selection**
- R114. The header checkbox selects or clears the rows on the current page. Once the whole page is selected, a bar offers to select every row matching the current view, showing the total.
- R115. When every matching row is selected, the app receives the selection as the view it matches plus the ids the user unticked since, not as a list of every id. Changing the sort keeps that selection; changing a filter or the search clears it back to ordinary selection. Rows selected one by one are kept by id across pages, as in 0.2.

**Other features in server mode**
- R116. Row details, cell editing, column tools and keyboard navigation work on the loaded page as they do in 0.4. Open rows and unsaved edits are kept by row id across page changes, as selection is.
- R117. CSV export fetches every page of the current view with the same sort, filters and search, builds the same file as in 0.3, and shows progress with a Cancel button. It works only when the app gave the grid a fetch function; with controlled props alone the Export button is hidden.
- R118. Export stops at a limit (about 100,000 rows by default, and the app can change it) and says so clearly when the view has more rows than that.
- R119. After an edit is saved, the grid does not fetch again; the saved value stays and the row stays where it is until the next view change or until the app asks for a refetch.

**Compatibility and speed**
- R120. Every existing prop keeps its meaning, and an app's saved view (sort, filters, search, page, column layout) restores the same way in server mode.
- R121. A view change shows the progress bar within one frame, and the new rows replace the old in the frame after the reply arrives.
- R122. Fast changes (typing in the search, clicking through pages) don't send a request per keystroke: search waits for typing to pause, as it does today.
- R123. Grids that don't use server mode behave and benchmark exactly as before.

---

### Acceptance Examples

- AE17. **Covers R103, R104, R106.** A registrations screen with 50,000 rows in Supabase connects a fetch function. The grid shows 50 rows and "1–50 of 50,000"; sorting by church asks for page 1 sorted by church; ticking two churches in a checklist filter asks for page 1 filtered to those churches, and the pager shows the new total.
- AE18. **Covers R107, R108.** A user clicks pages 2, 3 and 4 quickly. The rows stay dimmed with the bar showing; the grid ends on page 4's rows, even if page 3's reply arrives last.
- AE19. **Covers R109.** The network drops while the user sorts by name. The previous rows stay, a bar shows "Could not load rows" with Retry, and the Name header still shows the sort; once back online, Retry loads the sorted page.
- AE20. **Covers R114, R115.** On page 1 of 4,218 matching rows, the user ticks the header checkbox, then "Select all 4,218 matching rows", then unticks two rows on page 3. The app receives the view's filters plus those two excluded ids, and the selection count reads 4,216.
- AE21. **Covers R117, R118.** Exporting a filtered view of 12,000 rows shows progress through the pages and produces one CSV with all 12,000 rows in the current sort. Cancelling midway leaves no file. A view of 250,000 rows exports the first 100,000 and says the rest were left out.
- AE22. **Covers R112.** The church checklist in server mode lists every church from the app's list, including ones with no rows on the current page.

---

### Success Criteria

- A youth-congress screen with more rows than it can load at once uses the grid in server mode, with sorting, filters, search, selection and export working against Supabase.
- Fast paging, sorting and typing never show rows from a view the user has left.
- Grids that load all their rows are unchanged in behavior and benchmarks.

---

### Scope Boundaries

**Not part of this plan**
- Infinite scroll.
- Live updates pushed from the database.
- Grouping, totals or other aggregates computed on the server.
- Caching pages already visited.
- A ready-made Supabase query helper.

---

### Outstanding Questions

**Deferred to Planning**
- The exact names of the new props, ref methods and the shape of the view the fetch function receives.
- How the selection-of-all-matching is represented in the selection state the app reads and saves.
- How long search typing must pause before a fetch.

**For the user**
- Which real youth-congress screen tries server mode first.

---

## Planning Contract

Product Contract preservation: Product Contract unchanged. The planning-time refinements the user confirmed in the scoping synthesis are KTD1–KTD10; the open questions deferred to planning are resolved in KTD7 (names and the view's shape), KTD5 (how all-matching selection is stored) and KTD9 (the search pause).

### Key Technical Decisions

- KTD1. **One switch, chosen once.** Server mode is on when the app passes `fetchRows` or `rowCount` (controlled). With it on, the grid sets TanStack's `manualSorting`, `manualFiltering` and `manualPagination` and passes the app's total as `rowCount`, so the grid's own sort, filter and search row models, their per-rows caches, the background search build and checklist value building never run. Outside server mode nothing changes, including `tableOptions` an app already passes for those switches. Governs R102, R123.
- KTD2. **One fetch per settled view.** Page, page size, sort, filters and search form one view object. A sort, filter or search change resets the page in the same state update, not in a later effect, and the fetch runs from one effect on the committed view, so a change never fetches the old page first. Each fetch gets an `AbortSignal`; a newer view aborts the older request, and a reply for anything but the latest view is dropped. Governs R103, R104, R107.
- KTD3. **One row count for everything.** A single derived count (the app's total in server mode, the filtered count otherwise) replaces each place that reads the filtered count or the data length: the pager, the "N of M rows" note, `aria-rowcount`, row numbering on later pages, the last-page clamp, the empty and no-match states and the export menu. Governs R103, R111.
- KTD4. **Ids outside the page are kept, and edits carry their row.** In server mode the prune steps for selection, open rows and edits that run when data changes are skipped. Each edit stores a copy of its row record and previous value when it is made, so Save-button saves include held edits from every page and the overlay works when their row isn't loaded. Governs R116, R119.
- KTD5. **All-matching selection is its own state.** A controllable `selectAllMatching` holds `{ view, excluded }`: the filters and search it matched plus the ids unticked since. The header checkbox and "N selected" read the page or that state, never the whole selection object. A sort change keeps it; a filter or search change clears it. Governs R114, R115.
- KTD6. **Column types are fixed after the first page.** A declared `meta.type` always wins. Otherwise the grid detects types from the first page that returns rows and keeps them for the grid's lifetime, so a column's filter and sort never change between pages. Governs R106, R112.
- KTD7. **API names.** `fetchRows(view, { signal }) => Promise<{ rows, total }>`, where `view` is `{ pageIndex, pageSize, sorting, columnFilters, globalFilter }` in the grid's documented filter format. Controlled alternative: `rowCount`, `loading`, `loadError` (string), with the view reported through the existing `onSortingChange`, `onColumnFiltersChange`, `onGlobalFilterChange` and `onPaginationChange`. Per column: `meta.filterValues` (an array of values or `{ value, count }`, or a function returning a promise of one). Ref: `refresh()`. Props: `exportLimit` (default 100,000), `searchDelay`. Resolves the deferred naming question.
- KTD8. **Loading and error UI live outside the grid element.** The progress bar and the error bar with Retry sit between the toolbar and `role="grid"`, so the grid keeps its ARIA structure and single Tab stop. While loading, rows get a dimmed class and the click, double-click, Space, Enter and typing handlers refuse to act. Placeholder rows for the first load render once, outside the per-frame row loop. Governs R108, R109.
- KTD9. **Search waits longer in server mode.** The quick search commits after `searchDelay` ms: 150 outside server mode, as today, and 300 by default in server mode. Resolves the deferred pause question. Governs R122.
- KTD10. **Export reuses the 0.3 builder.** Server-mode export calls `fetchRows` page by page (page size 1,000) with the current sort, filters and search, feeds the records to the existing column and value code in `src/export/collect.ts` and `buildCsv`, stops at `exportLimit`, and aborts every request and the build on Cancel. The toolbar export control gains a progress state with a Cancel button. Governs R117, R118.

### High-Level Technical Design

Directional only; the implementer decides the details.

```text
fetchRows or rowCount given? ──no──► 0.4 path (own row models, caches, prune on reload)
        │yes
        ▼
view = { pageIndex, pageSize, sorting, columnFilters, globalFilter }
  sort/filter/search change ──► same update sets pageIndex 0
        │
        ▼
one effect on committed view ──► abort previous ──► fetchRows(view, {signal})
        │                                              │
        │                         latest view? ──no──► drop reply
        ▼                                              │yes
loading: rows dimmed, handlers refuse, bar shown       ▼
                                         rows = reply.rows, total = reply.total
                                         error ──► keep rows, error bar + Retry
rowCount() = server ? total : filteredCount   (pager, note, aria-rowcount, empty states, export)
selection / expanded / edits: no prune in server mode; edits carry row copies
selectAllMatching = { view, excluded }   cleared on filter/search change
```

### Assumptions

- TanStack Table 9.3.1 skips the custom sort and filter row models when `manualSorting` and `manualFiltering` are set (confirmed in research); with `manualPagination` and `rowCount` it reports page counts from `rowCount`.
- `buildCsv` already accepts an `AbortSignal`, so Cancel needs no change inside it.

### Implementation Constraints

- Grids not in server mode take exactly today's code path: no new per-row work on load, sort, filter, search or scroll (R123). The "replace all data then sort" benchmark is already close to its limit, so the shared path gets no added per-row branch.
- The error bar and progress bar stay outside `role="grid"`.
- Follow the stylesheet's `.jdt-` prefix rule for the progress bar, error bar, placeholder rows and dimmed state.

### Sequencing

U1 (mode switch, view and fetching) first. U2 (row count, loading and errors) needs U1. U3 (state across pages and edits) and U4 (filters and search) need U1. U5 (all-matching selection) needs U2 and U3. U6 (export) needs U2. U7 (benchmarks unchanged) and U8 (docs) last.

---

## Implementation Units

### U1. Server mode switch, view and fetching

- **Goal:** Turn on server mode, build the view, and fetch once per settled view, dropping stale replies.
- **Requirements:** R102, R103, R104, R105, R107, R110; KTD1, KTD2, KTD7.
- **Dependencies:** None.
- **Files:** `src/types.ts`, `src/DataTable.tsx`, `src/engine/tableOptions.ts`, `src/server/useServerRows.ts` (new), `src/server/useServerRows.browser.test.tsx` (new), `test/helpers.tsx` (a fake server with adjustable delay and failures), `test/types.test-d.ts`.
- **Approach:** Detect the mode from `fetchRows` or `rowCount`. Set the manual switches and `rowCount` only in server mode. Reset the page inside the same state update as a sort, filter or search change. One hook owns the request lifecycle: abort the previous request, call `fetchRows`, keep the reply only for the latest view, expose `rows`, `total`, `loading`, `error`, and `refresh()` on the ref. In controlled mode use `rowCount`, `loading` and `loadError` from props.
- **Test scenarios:**
  - AE17: 50 of 50,000 rows show, with "1–50 of 50,000"; sorting by church fetches page 1 sorted by church, once.
  - AE18: clicking pages 2, 3, 4 quickly ends on page 4's rows even when page 3's reply arrives last.
  - A filter change on page 3 fetches page 1 with the filter and never page 3 with it.
  - `ref.refresh()` fetches the current view again.
  - Controlled mode: changing sort calls `onSortingChange`; rows, `rowCount` and `loading` from props are shown, and no fetch is made.
  - A grid without `fetchRows` or `rowCount` sorts and filters in the browser as before.
- **Verification:** `npm run typecheck`, `npm test`, `npm run build && npx vitest run --project browser src/server/`.

### U2. Row count, loading, errors and empty states

- **Goal:** Make every count follow the app's total, and show loading, errors and empty states as settled.
- **Requirements:** R103, R108, R109, R111, R121; KTD3, KTD8.
- **Dependencies:** U1.
- **Files:** `src/DataTable.tsx`, `src/layout/Toolbar.tsx`, `src/layout/LoadBar.tsx` (new), `src/styles/styles.css`, `src/server/loading.browser.test.tsx` (new).
- **Approach:** Add one derived row count and use it in each place listed in KTD3. Render the progress bar and error bar between the toolbar and the grid element. Dim rows and make the row and keyboard handlers refuse while loading. Render placeholder rows on the first load. Show a failed first load in the empty-state area.
- **Test scenarios:**
  - The progress bar appears within one frame of a page change, and the old rows stay dimmed until the reply.
  - While loading, clicking a cell, Space and typing do nothing.
  - AE19: a failed fetch keeps the rows and the sort indicator, shows the app's message with Retry, and Retry loads the sorted page.
  - A failed first load shows the message where the empty state would be.
  - Tab from before the grid with the error bar showing reaches Retry, then the grid's single stop.
  - A page with no rows shows the empty state without filters and the no-match state with a filter.
  - `aria-rowcount` equals the total, and rows on page 2 are numbered from 51.
- **Verification:** browser tests in `src/server/`, plus `src/a11y/axe.browser.test.tsx` with a server-mode grid added.

### U3. State across pages, and edits that carry their row

- **Goal:** Keep selection, open rows and edits for rows that aren't on the current page.
- **Requirements:** R116, R119; KTD4.
- **Dependencies:** U1.
- **Files:** `src/DataTable.tsx`, `src/editing/useEditing.ts`, `src/engine/editOverlay.ts`, `src/server/acrossPages.browser.test.tsx` (new).
- **Approach:** Skip the data-change prune steps for selection, expanded rows and edits in server mode. Store each edit's row record and previous value when the edit is made, and read those in `saveEdits`, the unsaved count and the overlay instead of looking the row up in the loaded page. After a successful save, don't fetch again.
- **Test scenarios:**
  - In Save-button mode, edits held on pages 1 and 3 are both passed to `onSaveEdits` when saving from page 2, and the unsaved count clears.
  - A row selected on page 1 is still selected after visiting page 2 and returning.
  - An open row on page 1 is still open after paging away and back.
  - A saved edit stays shown and no fetch is made; the row stays in place.
  - Outside server mode, ids that leave the data are still pruned on reload.
- **Verification:** browser tests in `src/server/`; existing editing, selection and details browser tests pass unchanged.

### U4. Filters, checklist values and search

- **Goal:** Send filters and search to the app, list app-supplied checklist values, and keep column types stable.
- **Requirements:** R106, R112, R113, R122; KTD6, KTD7, KTD9.
- **Dependencies:** U1.
- **Files:** `src/engine/columns.ts`, `src/engine/columnMeta.ts`, `src/filtering/` (checklist menu and the debounced commit in `useDebouncedCommit.ts`), `src/server/filters.browser.test.tsx` (new).
- **Approach:** In server mode a checklist column reads `meta.filterValues` (array or async function, with optional counts) instead of building distinct values; with none it shows the text filter. Detect undeclared column types once from the first page with rows and keep them. Use `searchDelay` for the quick search's commit.
- **Test scenarios:**
  - AE22: the church checklist lists every church from the app's list, including ones with no rows on the page.
  - An async `filterValues` shows a loading state, then its values with counts.
  - A checklist column with no `filterValues` in server mode shows a text filter.
  - Ticking two churches fetches page 1 with a filter in the documented format.
  - A number column without `meta.type` keeps its number filter after a page whose first rows are blank.
  - Typing "mar" quickly sends one fetch after the pause, not three.
- **Verification:** browser tests in `src/server/`; existing filter tests pass unchanged.

### U5. Select all matching

- **Goal:** Select the page, then all matching rows, reported as the view plus excluded ids.
- **Requirements:** R114, R115; KTD5.
- **Dependencies:** U2, U3.
- **Files:** `src/selection/selection.tsx`, `src/DataTable.tsx`, `src/types.ts`, `src/server/selectAll.browser.test.tsx` (new).
- **Approach:** Add the controllable `selectAllMatching` state. Scope the header checkbox and "N selected" to the page or to that state. Show the "Select all N matching rows" bar once the page is fully selected. Keep it on sort changes and clear it on filter or search changes.
- **Test scenarios:**
  - AE20: header checkbox, then "Select all 4,218 matching rows", then unticking two rows on page 3 gives the app the view's filters plus those two ids, and the count reads 4,216.
  - Changing the sort keeps the all-matching selection; changing a filter clears it.
  - The header checkbox shows checked only for the page's state, not for selections on other pages.
- **Verification:** browser tests in `src/server/`; `test/types.test-d.ts` covers the new state's types.

### U6. CSV export from the server

- **Goal:** Export every page of the view, with progress, Cancel and the limit.
- **Requirements:** R117, R118; KTD10.
- **Dependencies:** U2.
- **Files:** `src/export/collect.ts`, `src/export/serverExport.ts` (new), `src/layout/Toolbar.tsx`, `src/server/export.browser.test.tsx` (new).
- **Approach:** Fetch pages of 1,000 with the current view, pass the records through the existing column and value code, and build the file with `buildCsv`. Show progress and a Cancel button in the export control; Cancel aborts requests and the build and produces no file. Stop at `exportLimit` and say how many rows were left out. Hide the Export button in controlled mode without `fetchRows`.
- **Test scenarios:**
  - AE21: a filtered view of 12,000 rows exports all 12,000 in the current sort, with progress shown.
  - Cancelling midway produces no file and aborts the remaining requests.
  - A view of 250,000 rows exports 100,000 and reports the rest left out.
  - Controlled mode without `fetchRows` shows no Export button.
- **Verification:** browser tests in `src/server/`; existing export tests pass unchanged.

### U7. Benchmarks unchanged

- **Goal:** Show grids not in server mode are unaffected.
- **Requirements:** R123.
- **Dependencies:** U1–U6.
- **Files:** `bench/README.md`.
- **Approach:** Run every existing benchmark on a production build, median of 3, before and after, and record the comparison.
- **Test scenarios:**
  - Every existing benchmark gate passes, within run-to-run noise of `main`.
- **Verification:** `npm run bench`.

### U8. Docs

- **Goal:** Document server mode.
- **Requirements:** R102–R123.
- **Dependencies:** U1–U6.
- **Files:** `website/src/content/docs/guides/server-mode.mdx` (new, with a live example backed by a fake server and a hand-written Supabase query example), `website/src/content/docs/reference/datatable.md`, `website/src/content/docs/reference/types.md`, `website/src/content/docs/roadmap.md`, `website/astro.config.mjs`, `README.md`, `docs/architecture.md`.
- **Approach:** A guide covering both ways to connect, the filter format and its translation into a Supabase query, checklist values, select all matching, export and errors. Reference rows for every new prop, ref method and type. Mark 0.5 in the roadmap.
- **Test scenarios:**
  - Test expectation: none — docs only; the docs check and build verify them.
- **Verification:** `cd website && npm run check && npx astro build`.

---

## Verification Contract

| Gate | Command | Proves | Units |
|---|---|---|---|
| Types | `npm run typecheck` | New props, state and ref typing; no change to existing types | U1, U5 |
| Unit | `npm test` | View building, edit snapshots, row count | U1, U3 |
| Browser | `npm run build && npx vitest run --project browser` | Fetching, stale replies, loading, errors, empty states, state across pages, filters, select all matching, export, axe | U1–U6 |
| Fixtures | `npm run test:fixtures` | The progress and error bars render the same under plain, Tailwind 4 and Mantine 7 | U2 |
| Performance | `npm run bench` | Every existing gate, unchanged | U7 |
| Docs | `cd website && npm run check && npx astro build` | The server mode guide and reference build and type-check | U8 |

---

## Definition of Done

- Every gate in the Verification Contract passes.
- Every R-ID (R102–R123) and AE-ID (AE17–AE22) is covered by at least one unit's test scenarios or verification.
- A grid not in server mode behaves and benchmarks exactly as before.
- No abandoned experiments, dead code or debug output remain in the diff.
- The question of which real screen tries server mode first is still recorded for the user, not decided by the build.
