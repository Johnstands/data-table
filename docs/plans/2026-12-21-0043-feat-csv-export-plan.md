---
title: CSV Export - Plan
type: feat
date: 2026-12-21
topic: csv-export
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-brainstorm
execution: code
builds_on: docs/plans/2026-12-20-1345-feat-cell-editing-plan.md
---

# CSV Export - Plan

## Goal Capsule

- **Objective:** People using any of the user's apps can take what they see in a grid into a spreadsheet in one step, and apps get that without writing their own export code.
- **Means:** CSV export in release 0.3 of `@jxyeverfight/data-table`: an optional toolbar button plus an API, exporting the current view's rows and columns as spreadsheet-ready values.
- **Product authority:** The user, as the package's author and the developer of every app that uses it. This plan covers CSV export, the second half of 0.3; cell editing, the first half, is merged.
- **Open blockers:** None.
- **Stop conditions:** Stop and ask if a requirement can't be met without changing behavior for grids that don't use export (R83), or if exporting 100,000 rows can't meet R84.
- **Execution profile:** One feature branch and PR.
- **Who ships:** The implementer opens the PR; the user merges and decides when to release.

---

## Product Contract

### Summary

Release 0.3 adds CSV export.
An app can turn on an "Export CSV" toolbar button, or export from its own button through the grid's ref, or get the CSV text to send somewhere else.
The export matches the current view: the rows the filters and search show, in their sort order, and the columns on screen in their order.
Values come out as spreadsheet-ready data, numbers as numbers and dates as ISO dates, with text that could run as a formula made safe.

### Problem Frame

The grid can show, sort, filter, select and now edit 100,000 rows, but there is no way to take that data into a spreadsheet.
Admins of the user's apps (for example, registration lists) regularly need a file to share, print or work on in Excel or Google Sheets.
Without export in the grid, each app writes its own CSV code, and that code drifts from what the grid shows: the sort, the filters, hidden columns and unsaved edits.

### Key Decisions

- **A toolbar button and an API.** The button is optional and off by default; `ref.exportCsv()` downloads, and a function returns the CSV text. Governs R69–R71. (session-settled: user-approved — chosen over API only and over a toolbar button only)
- **The default rows are what the view shows.** Every row that passes the filters and search, in sort order, across all pages; selected rows, the current page or all data are options. Governs R72–R74. (session-settled: user-approved — chosen over "selected rows, else view" and over all data)
- **Data values by default, shown text on request.** Numbers stay numbers and dates become ISO dates, so spreadsheets can sum and sort them; a column can supply its own export value, and an option exports the text as shown. Governs R77–R79. (session-settled: user-approved — chosen over shown text by default and over data values only)
- **Columns as on screen.** Visible columns in their on-screen order; hidden columns, the selection checkbox and columns marked not exportable are left out. Governs R75, R76. (session-settled: user-approved — chosen over every data column and over the app listing columns each time)
- **Edited values on screen are exported.** This matches sort and filter, which already use edited values; the export reports how many unsaved edits it included. Governs R80. (session-settled: user-approved — chosen over saved data only and over asking when edits are unsaved)
- **Formula protection on by default.** Text that a spreadsheet would run as a formula opens as plain text; apps can turn this off. Governs R81. (session-settled: user-approved — chosen over always protecting with no option and over no protection)

---

<!-- ce-section: work-relationships -->
### How This Work Fits Together

This plan covers **CSV export**, the second part of release 0.3; **cell editing**, the first part, is merged.
It builds on the toolbar from 0.1, column visibility, order and pinning plus row selection and pagination from 0.2, and the edited values that 0.3 editing already feeds to sort and filter.

- **Row details** (0.4): rows that expand to show more. Exporting a row's details is not part of this plan.
- **Server mode** (0.5): the grid holds only one page of rows, so a full export needs the app to fetch every row. Export in server mode is deferred to that release.

---

### Requirements

Numbering continues from the cell editing plan's R47–R68.

**Starting an export**
- R69. An app can turn on an "Export CSV" button in the grid's toolbar; it is off by default, and with it off the toolbar looks as in 0.3 editing.
- R70. An app can start an export from its own controls through the grid's ref; the file downloads as if the button were pressed.
- R71. An app can get the CSV as text instead of a download, with the same options, so it can send or store it elsewhere.

**Which rows**
- R72. By default the export holds every row that passes the current filters and quick search, in the current sort order, across all pages, not only the page on screen.
- R73. An export option chooses the rows instead: the view (default), the selected rows, the current page, or all of the app's data ignoring filters and search.
- R74. When rows are selected, the toolbar button offers a choice between the view and the selected rows.

**Which columns**
- R75. The export holds the visible columns in their on-screen order: left-pinned columns, then the rest, then right-pinned columns.
- R76. Hidden columns, the row-selection checkbox column, and columns the app marks not exportable are left out. On request, the column groups are written as an extra header row above the column headers.

**Values**
- R77. By default each cell holds its data value: numbers as plain numbers, dates as ISO dates (2026-12-20), true/false as text, and blanks as empty cells.
- R78. A column can supply its own export value for each row, which wins over the default.
- R79. An export option writes each cell as the text the grid shows, using the column's format.
- R80. A cell with an edit the grid shows (held, saving or failed) exports the edited value, and the export reports how many unsaved edits it included.
- R81. By default, a text cell starting with `=`, `+`, `-`, `@`, a tab or a carriage return is written so spreadsheets open it as plain text, not a formula; real numbers such as -5 are unchanged. An app can turn this protection off.

**The file**
- R82. The file opens correctly in Excel, Google Sheets and Numbers, including the peso sign and accented names. The header row uses each column's header text, or its id when the header isn't plain text. The file name defaults to the grid's label plus the date (for example `People-2026-12-20.csv`), and the app can set its own.

**Compatibility and speed**
- R83. Every existing prop keeps its meaning, and grids that don't use export behave and benchmark exactly as before.
- R84. Exporting the view of 100,000 rows by 20 columns finishes in under a second at the benchmarks' 4× CPU slowdown, and the grid stays usable while it runs.
- R85. The export button and its rows choice work from the keyboard and are announced to screen readers, including when the export finishes.

---

### Acceptance Examples

- AE7. **Covers R72, R75, R77.** A registration grid is filtered to one church and sorted by name, with 30 rows a page and the Email column hidden. Export CSV downloads every matching delegate (not only page one) in name order, without an Email column, with fees as plain numbers.
- AE8. **Covers R74, R73.** With 12 rows selected, the toolbar button offers "Visible rows" and "Selected rows"; choosing Selected rows exports exactly those 12, in the view's order.
- AE9. **Covers R80.** In Save-button mode with 3 unsaved changes, the export holds the edited values, and the app learns that 3 unsaved edits were included.
- AE10. **Covers R81.** A delegate whose name was typed as `=HYPERLINK("http://x","click")` exports so that Excel shows that text instead of a link, while an amount of -50 stays the number -50.
- AE11. **Covers R79, R78.** With the shown-text option, a fee column formatted as ₱1,200 exports "₱1,200"; a column with its own export value exports that value in both modes.

---

### Success Criteria

- An app can give its users a CSV of the current view with one prop, or from its own button, without writing export code.
- The exported file opens in Excel and Google Sheets with the right characters, numbers that sum, and no live formulas from typed data.
- Grids that don't use export are unchanged, and exporting 100,000 rows stays within R84.

---

### Scope Boundaries

**Deferred to later releases**
- Excel (.xlsx) files and other formats.
- Exporting row details (0.4).
- Export in server mode (0.5), where the app must fetch every row.

**Not part of this plan**
- Importing CSV into the grid.
- Choosing columns for an export in a dialog; the app can pass columns through the API or hide them first.

---

### Outstanding Questions

**Deferred to Planning**
- Which real app screen tries export first. The user hasn't named one yet.
- How the API names its options: decided in planning as KTD8.

---

## Planning Contract

Product Contract preservation: Product Contract unchanged; R84's "stays usable" is measured by U5's gate. The planning-time refinements the user confirmed in the scoping synthesis are KTD3–KTD7.

### Key Technical Decisions

- KTD1. **A builder module apart from the grid.** `src/export/csv.ts` turns rows, an ordered column list and a value function into CSV text, with no React and no TanStack table. The grid's job is only to choose the rows, columns and values for the requested options. This keeps quoting, formula protection and speed testable as plain unit tests. Governs R77–R82, R84.
- KTD2. **The build runs in back-to-back time slices.** The builder processes rows in batches of up to about 40 ms (under U5's 50 ms long-frame gate) and yields between them with a macrotask (`MessageChannel`, falling back to `setTimeout(0)`), not idle callbacks. Idle-time slicing, as the background search build uses, takes 5.3 s of wall clock for a pass of similar size at 4× (`bench/README.md`), far past R84's 1 s. `exportCsv()` and `getCsv()` return promises, and the grid keeps scrolling during a large export. Governs R84.
- KTD3. **"Selected rows" means selected rows the view shows, in the view's order.** A row selected and then hidden by a filter is not exported. (session-settled: user-approved — chosen over also appending selected rows that the filters hide) Refines R73, R74; matches AE8.
- KTD4. **"All data" keeps the app's data order.** It ignores the view, so it ignores sorting too. (session-settled: user-approved) Refines R73.
- KTD5. **Formula protection looks at the underlying value.** Only cells whose underlying value is text, not a number, get the leading apostrophe; in shown-text mode a number formatted as "-₱50" stays as it is. (session-settled: user-approved) Refines R81; matches AE10.
- KTD6. **The column-group header row puts each group's name over its first column** and leaves the rest of its span blank, since CSV can't merge cells. (session-settled: user-approved) Refines R76.
- KTD7. **Date columns export the local calendar day** (2026-12-20), the same day the grid sorts and filters by, including when the stored value is a full timestamp; an app that wants the time gives the column an `exportValue`. (session-settled: user-approved — the user chose the local day over keeping the original timestamp) Refines R77.
- KTD8. **API names.** The `exportButton` prop shows the toolbar button; `ref.exportCsv(options)` downloads; `ref.getCsv(options)` returns a promise of `{ csv, rowCount, unsavedEdits }`. Options: `columns` (column ids to export, in that order; defaults to the on-screen columns, as the Scope Boundaries promise), `rows` (`'view' | 'selected' | 'page' | 'all'`, default `'view'`), `values` (`'data' | 'formatted'`, default `'data'`), `fileName`, `columnGroups` (default false), `protectFormulas` (default true). Column meta gains `exportable?: boolean` and `exportValue?: (row) => unknown`. These follow the existing prop style (`editToolbar`, `searchable`, `format`). Resolves the deferred naming question.
- KTD9. **Rows and columns come from what the grid already computes.** View rows are the pre-pagination row model the grid renders from, which already includes rows held in place after an edit (cell editing R64). Page rows are the current row model. Column order comes from the column layout's placements, which already put left-pinned, middle and right-pinned columns in on-screen order and include only visible columns. Values come from `row.getValue()`, which already returns edited values. No second copy of the sort, filter or column order is built. Because the build spans several slices, the export captures its row list, column list and the edit state at the start, and reads values against that captured edit state, so a save, refetch or filter change mid-export can't mix two states in one file or make `unsavedEdits` disagree with the values written. Governs R72, R75, R80.
- KTD10. **The download is a Blob.** A Blob of the byte-order mark plus the CSV text, typed `text/csv;charset=utf-8`, downloads through a temporary link with a `download` name; the object URL is revoked afterwards. Lines end in CRLF and fields are quoted only when they hold a comma, quote, CR or LF (RFC 4180). Governs R82.

### High-Level Technical Design

Directional only; the implementer decides the details.

```text
toolbar button / ref.exportCsv(opts) / ref.getCsv(opts)
        │
        ▼
collectExport(table, layout, opts)          (src/export/collect.ts)
  rows    ← view: pre-pagination model │ page: row model │ selected: view ∩ selection │ all: core rows
  columns ← layout placements minus select column minus exportable:false
  value(row, col) ← exportValue ?? (values === 'formatted' ? shown text : data value)
  unsavedEdits ← held/saving/failed edits among exported rows × columns
        │
        ▼
buildCsv({ header, groupRow?, rows, columns, value, protectFormulas })   (src/export/csv.ts, time-sliced)
        │
        ▼
getCsv → { csv, rowCount, unsavedEdits }    exportCsv → Blob(BOM + csv) → download
```

### Assumptions

- The data value of a cell with no `exportValue` is the grid's own value for it: a number column's numbers, a date column's dates, and text as given. Objects in a text column are written with `String(value)`; apps that store objects give the column an `exportValue`.
- The file name's date is the user's local date at export time.

### Implementation Constraints

- Grids that don't use export must not build anything for it: no work on data load, sort or render (R83).
- The builder must not read the DOM, so the CSV matches the data and not just the rendered rows.
- Follow the stylesheet's `.jdt-` prefix rule for the new button and menu, and the toolbar's existing button styles.

### Sequencing

U1 (builder) and U2 (API and types) first; U3 (collecting rows and columns) needs both; U4 (toolbar) needs U3; U5 (benchmark) and U6 (docs) last.

---

## Implementation Units

### U1. CSV builder

- **Goal:** Correct, spreadsheet-safe CSV text from rows and columns, built without freezing the page.
- **Requirements:** R77, R79, R81, R82, R84; KTD1, KTD2, KTD5, KTD6, KTD7, KTD10.
- **Dependencies:** None.
- **Files:** `src/export/csv.ts` (new), `src/export/csv.test.ts` (new).
- **Approach:**
  1. A cell formatter: blank values become empty fields; numbers are written plainly without locale formatting; date-column values become the day string the grid already uses (`dayStringOf` in `src/engine/values.ts`); booleans become `true`/`false`; other values use `String()`.
  2. Quoting per RFC 4180, and formula protection for text values starting with `=`, `+`, `-`, `@`, tab or CR.
  3. Header row from column names, plus the optional group row (KTD6).
  4. Build in batches with a yield between them (KTD2), returning a promise of the text.
  5. Keep the per-cell path free of per-cell allocation: resolve each column's type, formatter and `exportValue` once per column, and build each row with one join, so 2 million cells fit in about 1 s at 4× slowdown.
- **Patterns to follow:** `src/engine/backgroundSearch.ts` for the cancel-and-resume shape only, not its idle-callback scheduling; `displayText` and `dayStringOf` in `src/engine/values.ts` for value-to-text.
- **Test scenarios:**
  - A value with a comma, a quote and a line break comes out quoted, with the quote doubled.
  - Blank, `null` and `undefined` cells are empty fields; `0` and `false` are not blank.
  - The number `-5` is written as `-5`; the text `-5` and `=SUM(A1)` get the leading apostrophe; with protection off, neither changes.
  - With `TZ` pinned as in `src/engine/values.test.ts`, a date-column value `2026-12-20T12:00:00Z` (or the same Date) exports per KTD7.
  - Group row: groups spanning 2 and 3 columns put their names in columns 1 and 3, with blanks elsewhere.
  - 50,000 rows build to the same text in batches as in one pass.
- **Verification:** `npm test` passes.

### U2. Export API and types

- **Goal:** Apps can turn the button on, mark columns, and call export from the ref with typed options.
- **Requirements:** R69–R71, R73, R76, R78, R79, R81, R82, R83; KTD8.
- **Dependencies:** None.
- **Files:** `src/export/types.ts` (new), `src/engine/columnMeta.ts`, `src/types.ts`, `src/index.ts`, `test/types.test-d.ts`.
- **Approach:**
  1. `ExportCsvOptions` and `CsvResult` types; `exportable` and `exportValue` on column meta.
  2. `exportButton` on `DataTableProps`; `exportCsv()` and `getCsv()` on `DataTableHandle`.
- **Patterns to follow:** How cell editing added `editToolbar` and the ref's `saveEdits()` in `src/types.ts`, and its type tests.
- **Test scenarios:**
  - `rows: 'everything'` and `values: 'raw'` are type errors.
  - `exportValue` receives the row type.
  - Every existing prop still type-checks unchanged.
  - Test expectation for runtime behavior: none in this unit — covered by U3 and U4.
- **Verification:** `npm run typecheck` passes, including the new type tests.

### U3. Collecting rows, columns and values

- **Goal:** `getCsv()` and `exportCsv()` produce exactly the rows, columns and values the options ask for.
- **Requirements:** R70–R73, R75–R80, R82; KTD3, KTD4, KTD9, KTD10; AE7, AE9, AE11.
- **Dependencies:** U1, U2.
- **Files:** `src/export/collect.ts` (new), `src/export/download.ts` (new), `src/DataTable.tsx`, `src/export.browser.test.tsx` (new).
- **Approach:**
  1. Choose rows per KTD3, KTD4 and KTD9, and columns from the layout placements without the select column and `exportable: false` columns, or from the `columns` option when given (unknown ids ignored).
  2. Pick each value: `exportValue`, else the shown text (the column's `format` through `displayText`) in formatted mode, else the data value.
  3. Count unsaved edits among the exported cells.
  4. Wire `getCsv` and `exportCsv` onto the ref; `exportCsv` builds the Blob and downloads (KTD10) with the default file name from `aria-label` plus the local date.
- **Patterns to follow:** The ref wiring in `src/DataTable.tsx` (`useImperativeHandle`); `filteredIds` and `nameOf` there; the browser test helpers in `test/helpers.tsx`.
- **Test scenarios:**
  - Covers AE7: filtered to one church, sorted by name, 30 per page, with a column hidden, the CSV has every matching row in name order, without the hidden column, with numbers unformatted.
  - Pinned columns come first and last, as on screen; a reordered column keeps its new place.
  - `rows: 'page'` has only the current page; `rows: 'all'` has every row in data order, ignoring the filter.
  - Covers AE8 (selected half): with 12 rows selected (some filtered out), `rows: 'selected'` has the selected rows the view shows, in view order.
  - Covers AE9: in Save-button mode with 3 unsaved edits, the CSV has the edited values and `unsavedEdits` is 3.
  - Covers AE11: with `values: 'formatted'`, a fee formatted as ₱1,200 exports `₱1,200`; a column with `exportValue` exports that value in both modes.
  - A column with `exportable: false` and the selection checkbox are absent.
  - `columns: ['name', 'church']` exports those two columns in that order, including a hidden one.
  - A header that is a function exports the column id.
  - `exportCsv()` downloads a file named `People-<today>.csv` whose content starts with the byte-order mark, and a given `fileName` is used as is.
- **Verification:** `npm run test:browser` passes.

### U4. Toolbar button

- **Goal:** People can export from the grid without the app writing any code.
- **Requirements:** R69, R74, R85; AE8.
- **Dependencies:** U3.
- **Files:** `src/layout/Toolbar.tsx`, `src/DataTable.tsx`, `src/styles/styles.css`, `src/export.browser.test.tsx`.
- **Approach:**
  1. With `exportButton`, an "Export CSV" button in the toolbar. With no rows selected it exports the view directly. With rows selected it opens a small menu: "Visible rows (N)" and "Selected rows (M)", where N is the view's row count and M the number of selected rows the view shows (the rows actually exported, KTD3).
  2. The menu is a `role="menu"` with `menuitem` items; the button has `aria-haspopup="menu"` and `aria-expanded`; focus starts on the first item, and Tab or Escape closes it.
  3. While an export runs, the button is disabled with `aria-busy="true"` and ignores repeat clicks; a failed export announces "Export failed" and re-enables it.
  4. Announce the result in the live region: "Exported 1,234 rows", plus ", including 3 unsaved edits" when any went in (R80). An empty view still downloads a header-only file and announces "Exported 0 rows", matching `getCsv()`.
- **Patterns to follow:** The Columns button and its popover menu in `src/layout/ColumnsChooser.tsx` and `src/layout/Toolbar.tsx`; the live-region announcements in `src/a11y/LiveRegion.tsx`.
- **Test scenarios:**
  - Without `exportButton`, the toolbar has no export button.
  - With no selection, clicking exports the view.
  - Covers AE8 (button half): with 12 rows selected, the menu offers both choices with their counts, and Selected rows exports those 12.
  - The menu works from the keyboard: Enter opens it, arrow keys move, Escape closes it and returns focus.
  - After an export, the live region says how many rows were exported, and mentions unsaved edits when any went in.
  - A second click while an export runs starts no second download; a builder error announces "Export failed" and re-enables the button.
  - With every row filtered out, the button downloads a header-only file and announces "Exported 0 rows".
  - With 12 rows selected and 3 of them filtered out, the menu reads "Selected rows (9)".
  - The button and menu pass the axe checks the other toolbar tests run.
- **Verification:** `npm run test:browser` and `npm run test:fixtures` pass.

### U5. Export benchmark

- **Goal:** Prove R84 at 100,000 rows and that grids without export are unchanged.
- **Requirements:** R83, R84.
- **Dependencies:** U3.
- **Files:** `bench/export.bench.ts` (new), `bench/export-page.tsx` (new), `bench/main.ts`, `bench/README.md`.
- **Approach:** Mount the grid with 100,000 rows × 20 columns, filtered and sorted; time `getCsv()` from call to resolved text at 4× CPU slowdown, median of 3; record the longest main-thread task during it.
- **Patterns to follow:** `bench/editing.bench.ts` and its page; the long-task measurement in `bench/columns.bench.ts`.
- **Test scenarios:**
  - Exporting the view of 100,000 × 20 finishes under 1,000 ms.
  - No main-thread task during the export takes over 50 ms.
  - The existing engine, grid, scroll and columns benchmarks still pass.
- **Verification:** `npm run bench` passes, and `bench/README.md` records the export numbers.

### U6. Docs

- **Goal:** App developers can find and use export.
- **Requirements:** R69–R82.
- **Dependencies:** U4.
- **Files:** `website/src/content/docs/guides/export.mdx` (new), `website/src/examples/Export.tsx` (new), `website/src/content/docs/reference/datatable.md`, `website/src/content/docs/reference/column-meta.md`, `website/src/content/docs/reference/types.md`, `website/src/content/docs/roadmap.md`, `website/astro.config.mjs`, `README.md`, `docs/architecture.md`.
- **Approach:** A guide with a live example (button, selected rows, formatted values), reference entries for the new prop, ref methods, options and meta, the roadmap marking 0.3 complete, and a short architecture note on where export lives.
- **Patterns to follow:** The editing guide and example added in 0.3 editing.
- **Test scenarios:** Test expectation: none — docs only; the docs check covers the example's types.
- **Verification:** `cd website && npm run check && npx astro build` passes.

---

## Verification Contract

| Gate | Command | Proves | Units |
|---|---|---|---|
| Types | `npm run typecheck` | Export props, options and meta typing; no change to existing types | U2 |
| Unit | `npm test` | Quoting, values, formula protection, group row, batching | U1 |
| Browser | `npm run test:browser` | Rows, columns, values, edits, download, toolbar, keyboard, axe | U3, U4 |
| Fixtures | `npm run test:fixtures` | The button renders the same under plain, Tailwind 4 and Mantine 7 | U4 |
| Performance | `npm run bench` | U5's gates plus every existing gate | U5 |
| Docs | `cd website && npm run check && npx astro build` | The export guide and reference build and type-check | U6 |

---

## Definition of Done

- Every gate in the Verification Contract passes.
- Every R-ID (R69–R85) and AE-ID (AE7–AE11) is covered by at least one unit's test scenarios or verification.
- A grid without `exportButton` that never calls export behaves and benchmarks exactly as before.
- `bench/README.md` records the export numbers.
- No abandoned experiments, dead code or debug output remain in the diff.
- The question of which real screen tries export first is still recorded for the user, not decided by the build.
