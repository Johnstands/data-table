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
- How the API names its options (for example `rows`, `values`, `fileName`), decided in planning to fit the existing prop style.
