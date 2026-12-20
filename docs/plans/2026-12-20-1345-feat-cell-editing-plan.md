---
title: Cell Editing - Plan
type: feat
date: 2026-12-20
topic: cell-editing
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-brainstorm
execution: code
builds_on: docs/plans/2026-12-20-0111-feat-column-tools-selection-plan.md
---

# Cell Editing - Plan

## Goal Capsule

- **Objective:** People using any of the user's apps can correct a value right where they see it in the grid, and each app chooses whether a change saves immediately or waits for a Save click.
- **Means:** In-cell editing in release 0.3 of `@jxyeverfight/data-table`: off by default, opt-in per column, with text, number, date and select editors plus app-supplied editors.
- **Product authority:** The user, as the package's author and the developer of every app that uses it. This plan covers cell editing only; CSV export is the other half of 0.3 and gets its own brainstorm (see How This Work Fits Together).
- **Open blockers:** None.

---

## Product Contract

### Summary

Release 0.3 adds editing in place.
An app turns editing on for a grid and marks which columns are editable; editing then works like a spreadsheet, with four built-in editors and room for the app's own.
Each grid picks one of two save modes: every edit saved immediately, or edits held until the user saves or discards them.
Failed saves and rejected values keep what the person typed and show why.

### Problem Frame

The grid can show, sort, filter and select 100,000 rows, but changing a value still means leaving it for a separate form or dialog in each app.
Apps differ in how a change should land: some write each change to the database at once, others want a reviewable batch behind a Save button.
Without editing in the grid, each app builds its own edit forms and its own save flow.

### Key Decisions

- **Editing is off by default and turned on per grid.** An app that upgrades without changing its code gets no editing. Governs R47. (session-settled: user-directed — the user asked that the feature can be turned on and off and is off by default)
- **Columns opt in to editing.** Ids, totals and computed columns are safe unless marked editable. Governs R48. (session-settled: user-approved — chosen over every plain-value column becoming editable once editing is on: easier to edit something by accident)
- **Two save modes: immediate, or held until Save.** Governs R57–R62. (session-settled: user-directed — the user asked for a configurable mode, one saving right away and one with a save button)
- **Save and Discard sit in the toolbar, and an app can hide them for its own.** Governs R59, R61. (session-settled: user-directed — chosen over toolbar-only and over app-only buttons: "Both")
- **A failed save keeps the edit and shows the error.** Governs R63. (session-settled: user-approved — chosen over reverting to the old value (the typing is lost) and over leaving it entirely to the app)
- **Validation is a per-column check function.** Governs R56. (session-settled: user-approved — chosen over built-in rules such as required/min/max (less flexible) and over no grid validation)
- **Editing starts and ends like a spreadsheet.** Governs R49–R51. (session-settled: user-approved — chosen over explicit-only starts, where typing does nothing, and over single-click editing, which starts edits on every click)
- **Edited rows stay in place until the next sort, filter or search.** Governs R64. (session-settled: user-approved — chosen over re-sorting and re-filtering after every edit: rows would jump or vanish under the cursor)
- **Apps can plug in their own editors in 0.3.** Governs R55. (session-settled: user-approved — chosen over built-in editors only: adding custom editors later could change the editor interface)

---

<!-- ce-section: work-relationships -->
### How This Work Fits Together

This plan covers **cell editing**, one of the two parts of release 0.3.
It builds on the 0.1 keyboard cell focus (Enter and F2 already move into a cell), the 0.2 controllable-state pattern, and `getRowId` as used by selection.

- **CSV export** (the rest of 0.3): independent of editing and planned in its own brainstorm. They meet at one point, tentatively: an export taken while edits are unsaved or rows are held in place (R61) would use the values on screen.
- **Row details** (0.4) and **server mode** (0.5): later releases. Server mode is the case where a save goes to a database the grid never sees, which R57–R63 already assume.

---

### Requirements

Numbering continues from the 0.2 plan's R26–R46.

**Turning editing on**
- R47. Editing is off unless the app turns it on for the grid; with it off, the grid behaves exactly as in 0.2.
- R48. Only columns the app marks editable can be edited, and a column can add a per-row rule that locks some of its cells (for example, a paid delegate's fee).

**Starting and finishing an edit**
- R49. Double-click, Enter or F2 on an editable cell opens its editor with the current value; typing a printable character opens it with that character replacing the value.
- R50. Enter saves and moves focus down one row, Tab saves and moves right (Shift+Tab left), and Escape cancels and restores the value.
- R51. Clicking outside an open editor saves it, as Enter does without moving.
- R52. On a cell that isn't editable, Enter and F2 keep their 0.1 behavior of moving into the cell's own buttons and links.

**Editors**
- R53. Built-in editors exist for text, number, date and select; each column gets the editor for its type unless it names another.
- R54. The number editor accepts only numbers and the date editor only valid dates; the select editor offers a list the app supplies, fixed or per row.
- R55. A column can supply its own editor, which receives the value and ways to save or cancel, and gets the same keys, validation and save behavior as the built-in editors.
- R56. A column can supply a check that returns an error message for a bad value; the editor then stays open with the message and the value isn't saved.

**Saving**
- R57. The app chooses one save mode per grid: immediate, or held until Save.
- R58. In immediate mode, each finished edit is handed to the app straight away, and the cell shows the new value with a saving mark until the app's save completes.
- R59. In Save-button mode, finished edits are held and marked on their cells, and the toolbar shows the number of unsaved changes with Save and Discard.
- R60. Save hands every held edit to the app in one call; Discard drops them all and restores the old values.
- R61. An app can hide the toolbar's Save and Discard, read the held edits, and save or discard them from its own buttons.
- R62. Held edits stay through sorting, filtering, paging and reloads of `data`, matched to rows by `getRowId`; edits for rows that leave `data` are dropped.
- R63. When the app reports that a save failed, the cell keeps the edited value, is marked as failed, and shows the app's message on hover and keyboard focus, so the person can fix it or try again.

**Sort, filter and screen behavior**
- R64. A row whose edited value no longer fits the current sort or filters keeps its place and stays visible until the next sort, filter or search change.
- R65. The row being edited stays rendered while scrolling, so the open editor isn't lost.
- R66. Screen readers hear which cells are editable, when an editor opens and closes, validation and save errors, and the count of unsaved changes.

**Compatibility and speed**
- R67. Every 0.2 prop keeps its meaning, and the edit state follows the controllable-state pattern the other slices use.
- R68. With editing on and 100,000 rows, opening an editor, saving and moving to the next cell each feel instant, and scrolling meets the 0.1 frame targets with editing on or off.

---

### Acceptance Examples

- AE1. **Covers R49, R50, R58.** In immediate mode, a user focuses a delegate's name, types "Ana Cruz" and presses Enter: the app receives the change for that row, focus moves to the next row's name, and the cell shows "Ana Cruz" with a saving mark until the save finishes.
- AE2. **Covers R56.** A fee column rejects negative values; the user enters -50 and presses Enter, and the editor stays open with the column's message, with nothing sent to the app.
- AE3. **Covers R59, R60, R62.** In Save-button mode, the user edits three cells, sorts by church and goes to page 2; the toolbar still shows "3 unsaved changes", and Discard puts all three old values back.
- AE4. **Covers R63.** The app's save fails with "Network error"; the cell keeps the new value, shows it as failed with that message, and saving again retries.
- AE5. **Covers R64.** With a filter showing only unpaid delegates, the user marks one as paid; the row stays visible until the user changes a filter, sorts or searches.
- AE6. **Covers R48, R52.** A paid delegate's fee cell is locked by the column's per-row rule: double-click does nothing, and Enter moves into the cell's own controls as in 0.2.

---

### Success Criteria

- An app can turn editing on, mark columns editable and save changes to its own database in either mode without building its own edit form.
- Editing has no effect on grids that leave it off, and scrolling and the 0.1/0.2 benchmarks stay within their targets with editing on.
- Every editing action works from the keyboard alone and is announced to screen readers.

---

### Scope Boundaries

**Deferred to later releases**
- Undo and redo.
- Pasting into cells, fill-down, and editing every selected row at once.
- Adding and deleting rows from the grid.
- Warning before leaving the page with unsaved edits; the app can read the held edits (R61) and warn itself.

**Not part of this plan**
- CSV export, which has its own brainstorm.

---

### Outstanding Questions

**Deferred to Planning**
- Which real app screen adopts editing first, to try it on real data. The user hasn't named one yet.
- How "feels instant" in R68 translates into measured limits, following the existing benchmark style.
- The exact look of the saving, unsaved and failed marks on a cell, within the Minimal style.
