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
- **Stop conditions:** Stop and ask if a requirement can't be met without changing 0.2 behavior for grids that leave editing off (R47, R67), or if U1 can't bring the immediate-save reload under its gate.
- **Execution profile:** One feature branch and PR. The engine work (U1, U2) comes first because every later unit depends on it and it carries the speed risk.
- **Who ships:** The implementer opens the PR; the user merges and decides when to release.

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
- The exact look of the saving, unsaved and failed marks on a cell, within the Minimal style (decided during U6).

---

## Planning Contract

Product Contract preservation: Product Contract unchanged, except that the Outstanding Question on R68's measured limits is now answered by U8's gates. The planning-time refinements the user confirmed in the scoping synthesis are KTD6–KTD10.

### Key Technical Decisions

- KTD1. **Editing is turned on by choosing a save mode.** `editMode: 'immediate' | 'save-button'` on `<DataTable>`; leaving it unset means no editing at all, so no edit code runs and no cell is editable (R47, R57). Immediate mode calls `onCellEdit(change)`; Save-button mode calls `onSaveEdits(changes)`. Both may return a promise, and a rejection (or a returned failure list in Save-button mode) marks the affected cells as failed with the error's message (R63). Implements the Key Decisions governing R47, R57–R63.
- KTD2. **Per-column editing lives in `meta.edit`, built with a typed helper.** v9's `columnMeta: metaHelper<DataTableColumnMeta>()` fixes the meta type, so row-typed callbacks in plain meta would be `any`. The package exports `editable<TData, TValue>({ editor, options, validate, canEdit })`, which returns the `meta.edit` fragment with `row` and `value` typed, and `meta.edit` itself accepts the loose shape for apps that skip the helper. Rejected: merging into TanStack's global `ColumnMeta` declaration, which leaks into the app's other TanStack tables. Governs R48, R53–R56.
- KTD3. **Edits are one controllable state slice, keyed by row id then column id.** `cellEdits` / `onCellEditsChange` / `initialCellEdits`, following `useControllableState` with updaters and no `startTransition` (R67). Each entry holds the edited value and a status: `held`, `saving` or `failed` with a message. Entries for row ids that leave `data` are pruned the way selection prunes, returning the same object when nothing changed (R62). Editing requires `getRowId` and warns once without it, as selection does.
- KTD4. **Replacing `data` reuses unchanged rows.** Immediate saves end with the app passing a new `data` array, and today that rebuilds all 100,000 TanStack rows and every sort and search key (about 1 s sorted, 4× slowdown). A grid-owned core row model keeps row objects, and their cached sort ranks and search text, for every row whose `original` object is the same reference and whose `getRowId` id is unchanged; only new or changed originals are rebuilt and re-keyed. Ranks for a changed text value are updated by inserting into the column's sorted distinct values instead of re-ranking the column. This is the speed fix for R58 and R68, and it applies to every reload, not just edits.
- KTD5. **Edited values feed the engine through an overlay, invalidated per column.** The grid's value reader returns a `cellEdits` value when one exists, so sorting, filtering, search and custom cells all see the value on screen. When edits change for a column, only that column's cached keys are refreshed for the edited rows (KTD4's incremental path), never the whole store.
- KTD6. **Unsaved edits count for sort, filter and search.** (session-settled: user-approved — chosen over ignoring unsaved edits until Save: rows would sort by values nobody can see) Governs R59, R64.
- KTD7. **Space never starts an edit.** It keeps selecting rows as in 0.2; any other printable character starts an edit with that character (R49). (session-settled: user-approved — chosen over Space starting an edit when selection is off: one rule for Space everywhere)
- KTD8. **Held rows count as shown.** While R64 holds rows in place, they count in the "N of M rows" note, `aria-rowcount`, the page count and Select all, so the counts match the screen. (session-settled: user-approved — chosen over counting only rows that match the filters)
- KTD9. **Custom cells receive the edited value.** A column with its own `cell` gets a cell context whose `getValue()` returns the `cellEdits` value while an edit is held, saving or failed. (session-settled: user-approved — confirmed in the scoping synthesis)
- KTD10. **Two new theme colors: `warning` and `danger`.** Added to `DataTableTheme`, the light, dark and auto blocks in `styles.css`, and the CSS custom properties reference, for the saving/unsaved and failed marks. (session-settled: user-approved — confirmed in the scoping synthesis)
- KTD11. **R64's hold lives in the sorted row model, not in `DataTable`.** While a hold is on, the sorted model returns the frozen order of row ids captured at the first edit, looking each id up in the current core rows; held rows bypass the filtered model. The hold is released when `sorting`, `columnFilters` or `globalFilter` change, the same set the page-reset effect uses, and never by a page change. Rows that arrive during a hold go to the end of the frozen order. The hold reaches the shared row models through a grid-private table option. Holding in `DataTable` would break with pagination.
- KTD12. **One editor at a time, rendered inside the active cell.** The open editor is an absolutely positioned layer filling the cell, so row heights stay fixed (R25). The editor's own keydown handler stops propagation for every key it handles, so the focus controller only sees Enter, Tab and Escape after the editor has decided to commit or cancel. The editing row joins the always-rendered rows alongside the focused row (R65). The select editor opens its list in the grid's popover host, reusing the checklist's virtualized list for long option lists; a click outside the editor and its list commits (R51).
- KTD13. **Custom editors get one small contract.** `editor: (props) => ReactNode` where props are `{ value, row, column, onChange, commit, cancel, error }`. The grid handles keys, validation, saving and marks around it (R55). The built-in editors are written against the same contract, so it is exercised by the grid's own tests.

### High-Level Technical Design

Directional, not a specification.

```text
 user action ──► focus controller ──► editor (KTD12/13)
                                         │ commit(value)
                                         ▼
                               validate (meta.edit.validate)
                                 │ ok              │ message
                                 ▼                 └─► editor stays open, shows message (R56)
                         cellEdits[rowId][colId] = { value, status }
                                 │
             ┌───────────────────┴────────────────────┐
     editMode: immediate                       editMode: save-button
     status = saving                            status = held
     onCellEdit(change) ─► resolve: drop entry  toolbar: "N unsaved · Save · Discard"
                        └► reject: failed+msg   Save ─► onSaveEdits(all) ─► per-cell result
                                 │
                 app replaces `data` (KTD4 reuses unchanged rows)
                                 │
     engine value reader = cellEdits value ?? original (KTD5); hold layer keeps order (KTD11)
```

### Assumptions

- The first real screen to use editing is not chosen yet; the plan does not depend on it.
- Apps that save immediately replace one or a few row objects per save and keep the others by reference. KTD4's speed depends on it, and the guide says so.

### Implementation Constraints

- Grids without `editMode` must render, scroll and benchmark exactly as 0.2 (R47, R67).
- Follow `docs/architecture.md`: updaters for state changes, `.jdt-` prefixed styles with no `:where()`, no per-row allocation in the row render loop, re-measuring split by axis.
- No new runtime dependencies.

### Sequencing

U1 → U2 → U3 → U4 → U5 → U6 → U7, with U8 (benchmarks) started alongside U1 so the speed gate exists before the engine changes, and U9 (docs) last.

---

## Implementation Units

### U1. Reuse unchanged rows when `data` is replaced

- **Goal:** Replacing `data` with an array where few rows changed costs time in proportion to the changed rows, not all 100,000.
- **Requirements:** R58, R68; KTD4.
- **Dependencies:** None.
- **Files:** `src/engine/rowModels.ts`, `src/engine/columnKeys.ts`, `src/engine/backgroundSearch.ts`, `src/engine/features.ts`, `src/DataTable.tsx`, `src/engine/engine.test.ts`, `bench/engine-page.ts`, `bench/engine.bench.ts`.
- **Approach:**
  1. Add a grid-owned core row model that, given the previous rows and the new `data`, reuses each previous row whose `original` is the same reference and whose id is unchanged, and builds only the rest.
  2. Carry the key store and background search text forward from the previous rows instead of keying them only by the row array; rebuild entries only for new or changed rows.
  3. Update text ranks for changed values by inserting into the column's sorted distinct values.
  4. Fall back to a full rebuild when more than a set share of rows changed, so a full reload is never slower than today.
- **Execution note:** Write the engine benchmark for "one row changed in a new array, sorted" first and record the 0.2 number before changing the row model.
- **Patterns to follow:** The existing key store and background search in `src/engine/columnKeys.ts` and `src/engine/backgroundSearch.ts`; `docs/solutions/performance-issues/tanstack-row-models-too-slow-at-100k-rows.md`.
- **Test scenarios:**
  - Replacing `data` with one changed object keeps every other row object identical (`===`) and re-keys only the changed row.
  - After the replacement, sorted order, filter results and search results equal those of a full rebuild from scratch on the same data.
  - A changed text value that sorts between two existing values gets a rank that orders correctly against both, in natural order.
  - A new row and a removed row in the same replacement are handled; the removed row's keys are gone.
  - Replacing every row object falls back to the full rebuild and gives identical results.
  - Same array passed again does no work.
- **Verification:** Engine and existing browser tests pass unchanged; the new benchmark meets the U8 gate.

### U2. Edit state, value overlay and the hold

- **Goal:** The grid keeps edits per cell, shows and sorts by edited values, and holds rows in place until the next sort, filter or search.
- **Requirements:** R59, R62, R64, R67; KTD3, KTD5, KTD6, KTD8, KTD11.
- **Dependencies:** U1.
- **Files:** `src/editing/editState.ts` (new), `src/editing/editState.test.ts` (new), `src/engine/rowModels.ts`, `src/engine/columns.ts`, `src/engine/tableOptions.ts`, `src/DataTable.tsx`, `src/types.ts`.
- **Approach:**
  1. Add the `cellEdits` slice with `useControllableState` and pure helpers to set, clear, mark saving, mark failed and prune entries.
  2. Route the grid's value reader through the overlay so the engine sees edited values, and refresh only the edited columns' keys when edits change.
  3. Add the hold to the sorted row model through a grid-private table option, captured on the first edit and released on sort, filter or search changes.
  4. Make the toolbar count, `aria-rowcount`, page count and Select all read the held row set.
- **Patterns to follow:** Selection's state slice and `[data]` pruning in `src/selection/selection.tsx`; the page-reset effect's dependency set in `src/DataTable.tsx`.
- **Test scenarios:**
  - Setting an edit for a row and column, then reading it back, returns the edited value; clearing it returns the original.
  - Pruning after `data` drops a row removes that row's edits and returns the same object when nothing changed.
  - An unsaved church edit makes the next sort place the row under the new church (KTD6).
  - Covers AE5. With a filter for unpaid delegates, editing one to paid keeps it visible; changing the filter removes it.
  - A held row counts in the "N of M rows" note, the page count and Select all until the hold is released (KTD8).
  - Changing the page does not release the hold; sorting does.
  - Controlled `cellEdits` never changes unless the app passes it back.
- **Verification:** Unit and browser tests pass; a grid without `editMode` builds no overlay and no hold.

### U3. Column editing API and types

- **Goal:** Apps can turn editing on, mark columns editable and configure editors with typed rows and values.
- **Requirements:** R47, R48, R53–R57, R61, R67; KTD1, KTD2, KTD13.
- **Dependencies:** U2.
- **Files:** `src/engine/columnMeta.ts`, `src/editing/editable.ts` (new), `src/types.ts`, `src/index.ts`, `test/types.test-d.ts`.
- **Approach:**
  1. Add `meta.edit` (editor, options, validate, canEdit) and the `editable<TData, TValue>()` helper.
  2. Add `editMode`, `onCellEdit`, `onSaveEdits`, `editToolbar` and the `cellEdits` trio to `DataTableProps`, plus `saveEdits()` and `discardEdits()` on the ref handle.
  3. Add the new grid-owned options to the pass-through exclusions if any TanStack option collides.
- **Patterns to follow:** How 0.2 added `selectionMode` and its state trio in `src/types.ts`; the type tests in `test/types.test-d.ts`.
- **Test scenarios:**
  - `editable<Delegate, number>({ validate: (v, row) => … })` types `v` as number and `row` as `Delegate`.
  - A wrong-typed `validate` is a type error.
  - Every existing 0.2 prop still type-checks unchanged.
  - Test expectation for runtime behavior: none in this unit — covered by U4–U6.
- **Verification:** `npm run typecheck` passes, including the new type tests.

### U4. Editors

- **Goal:** Text, number, date and select editors, and the custom editor contract they share.
- **Requirements:** R53–R56; KTD12, KTD13.
- **Dependencies:** U3.
- **Files:** `src/editing/editors.tsx` (new), `src/editing/EditorHost.tsx` (new), `src/layout/Cell.tsx`, `src/styles/styles.css`, `src/editing.browser.test.tsx` (new).
- **Approach:**
  1. Render the open editor as a layer inside the active cell; the cell's memo comparison adds the editing flag and status as primitive props.
  2. Text and number editors are inputs; the number editor rejects non-numbers; the date editor is a date input that only commits valid days.
  3. The select editor shows its options in the grid's popover host, reusing the checklist list for long lists, with options fixed or from a per-row function.
  4. Run `validate` on commit and keep the editor open with the message on failure.
- **Patterns to follow:** `src/filtering/ConditionsFilter.tsx` inputs; `src/filtering/ChecklistFilter.tsx` list and `src/filtering/FilterMenu.tsx` popover host.
- **Test scenarios:**
  - Covers AE2. A fee of -50 with a negative-fee check keeps the editor open with the message and sends nothing to the app.
  - Typing letters in a number editor doesn't change its value; a valid number commits as a number.
  - The date editor commits a picked day in the column's stored format.
  - The select editor shows the column's options, and a per-row options function gives different options on different rows.
  - A custom editor receives the value, and calling `commit` saves through the same path as a built-in editor.
- **Verification:** Browser tests pass; editors render inside fixed-height rows in all three densities.

### U5. Keyboard and mouse flow

- **Goal:** Editing starts, moves and ends like a spreadsheet.
- **Requirements:** R49–R52, R65; KTD7, KTD12.
- **Dependencies:** U4.
- **Files:** `src/a11y/useFocusController.ts`, `src/layout/useGridVirtualizers.ts`, `src/DataTable.tsx`, `src/editing.browser.test.tsx`, `src/a11y/keyboard.browser.test.tsx`.
- **Approach:**
  1. On an editable cell, Enter and F2 open the editor, a printable character other than Space opens it with that character, and a double-click opens it.
  2. While an editor is open: Enter commits and moves down, Tab and Shift+Tab commit and move right or left, Escape cancels, and a click outside commits without moving.
  3. Locked and non-editable cells keep 0.2's Enter/F2 behavior.
  4. Keep the editing row rendered while scrolling.
- **Patterns to follow:** The focus controller's existing Enter/F2 branch and `focusCell`; `withPinned` in `src/layout/useGridVirtualizers.ts`.
- **Test scenarios:**
  - Covers AE1. Typing "Ana Cruz" on a name cell and pressing Enter commits and focuses the next row's name.
  - F2 opens with the current value; typing "x" opens with "x" only.
  - Space on a focused row selects it and opens no editor, with selection on (KTD7).
  - Tab while editing commits and moves right; Tab while not editing still leaves the grid.
  - Escape restores the old value and returns focus to the cell.
  - Clicking another cell while editing commits the first edit.
  - Covers AE6. On a locked cell, double-click does nothing and Enter moves into the cell's controls.
  - Scrolling 200 rows away with an editor open keeps the editor mounted and its typed text.
- **Verification:** New and existing keyboard tests pass.

### U6. Saving, marks and failures

- **Goal:** Both save modes work end to end, with saving, unsaved and failed marks.
- **Requirements:** R57–R63; KTD1, KTD9, KTD10.
- **Dependencies:** U5.
- **Files:** `src/editing/useSaving.ts` (new), `src/layout/Toolbar.tsx`, `src/layout/Cell.tsx`, `src/layout/OverflowTooltip.tsx`, `src/styles/styles.css`, `src/types.ts`, `src/editing.browser.test.tsx`.
- **Approach:**
  1. Immediate mode marks the cell `saving`, calls `onCellEdit`, and drops the entry when it resolves or marks it `failed` with the message when it rejects.
  2. Save-button mode marks cells `held`; the toolbar shows the count with Save and Discard unless `editToolbar={false}`; `ref.saveEdits()` and `ref.discardEdits()` do the same from the app.
  3. Failed cells show the message on hover and focus through the overflow tooltip host; committing again retries.
  4. Custom cells get the edited value through an overridden cell context (KTD9).
  5. Add the `warning` and `danger` theme colors.
- **Patterns to follow:** The toolbar's filtered note and buttons in `src/layout/Toolbar.tsx`; `data-*` attributes on cells for styling.
- **Test scenarios:**
  - Covers AE1. In immediate mode the cell shows the new value with the saving mark until the app's promise resolves.
  - Covers AE3. In Save-button mode, three edits survive a sort and a page change, the toolbar shows "3 unsaved changes", and Discard restores all three.
  - Save passes all held edits in one call; a returned failure for one cell marks only that cell failed.
  - Covers AE4. A rejected save with "Network error" keeps the value, marks the cell failed, shows the message on focus, and a second commit retries.
  - With `editToolbar={false}` there is no Save or Discard, and `ref.saveEdits()` saves.
  - A custom badge cell shows the held value, not the original.
  - Reloading `data` with the saved value clears nothing the app didn't save, and a held edit for a row still in `data` survives the reload.
- **Verification:** Browser tests pass in both modes, light and dark.

### U7. Screen readers

- **Goal:** Editing is announced and marked for assistive technology.
- **Requirements:** R66.
- **Dependencies:** U6.
- **Files:** `src/a11y/LiveRegion.tsx`, `src/layout/Cell.tsx`, `src/a11y/axe.browser.test.tsx`, `src/editing.browser.test.tsx`.
- **Approach:** With editing on, non-editable cells get `aria-readonly`; the editor gets an accessible name from the column header; opening and closing, validation messages, save failures and the unsaved count are announced through the live region.
- **Patterns to follow:** Existing announcements for sort, filters and pages in `src/a11y/LiveRegion.tsx`.
- **Test scenarios:**
  - axe passes with an editor open, with a failed cell, and with the Save-button toolbar shown.
  - A validation failure and a save failure are announced with their messages.
  - The unsaved count is announced after each held edit.
- **Verification:** axe and browser tests pass.

### U8. Editing benchmarks

- **Goal:** The speed targets in R68 are measured and gated.
- **Requirements:** R68.
- **Dependencies:** None to start; final numbers after U6.
- **Files:** `bench/editing-page.tsx` (new), `bench/editing.bench.ts` (new), `bench/main.ts`, `bench/README.md`.
- **Approach:** A 100,000-row page sorted by a text column with editing on in each mode. Gates at 4× slowdown:
  - opening an editor, committing and moving to the next cell each paint within 100 ms;
  - an immediate save followed by the app replacing one row in a new `data` array finishes under 300 ms;
  - fast scrolling with editing on has no frame over 50 ms;
  - every existing benchmark still passes with editing off.
- **Patterns to follow:** `bench/columns.bench.ts` and `bench/columns-page.tsx`.
- **Test expectation:** The benchmark is the test.
- **Verification:** `npm run bench` passes and `bench/README.md` records the numbers.

### U9. Docs

- **Goal:** Apps can adopt editing from the docs alone.
- **Requirements:** R47–R68 (documentation of each).
- **Dependencies:** U6, U7.
- **Files:** `website/src/content/docs/guides/editing.mdx` (new), `website/src/examples/Editing.tsx` (new), `website/src/content/docs/reference/datatable.md`, `website/src/content/docs/reference/column-meta.md`, `website/src/content/docs/reference/types.md`, `website/src/content/docs/reference/css-variables.md`, `website/src/content/docs/guides/keyboard.mdx`, `website/src/content/docs/roadmap.md`, `website/astro.config.mjs`, `README.md`, `docs/architecture.md`.
- **Approach:** One guide with a live example that switches between the two modes and simulates a failing save; the reference gains the new props, `meta.edit`, `editable()`, the `cellEdits` shape and the two colors; the keyboard guide gains the editing keys; the guide states KTD4's assumption about replacing only changed row objects.
- **Test expectation:** none -- documentation; the docs site check type-checks the example.
- **Verification:** The docs site check and build pass, and the example works in a browser.

---

## Verification Contract

| Gate | Command | Proves | Units |
|---|---|---|---|
| Types | `npm run typecheck` | Editing props, `editable()` typing, no change to 0.2 types | U3 |
| Unit | `npm test` | Row reuse, edit state, overlay, hold | U1, U2 |
| Browser | `npm run test:browser` | Editors, keys, both save modes, failures, marks, axe | U4–U7 |
| Fixtures | `npm run test:fixtures` | Editing renders the same under plain, Tailwind 4 and Mantine 7 | U4, U6 |
| Performance | `npm run bench` | U8's gates plus every existing gate | U1, U8 |
| Docs | `cd website && npm run check && npx astro build` | The editing guide and reference build and type-check | U9 |

---

## Definition of Done

- Every gate in the Verification Contract passes.
- Every R-ID (R47–R68) and AE-ID (AE1–AE6) is covered by at least one unit's test scenarios or verification.
- A grid without `editMode` behaves and benchmarks exactly as 0.2.
- `bench/README.md` records the editing numbers.
- No abandoned experiments, dead code or debug output remain in the diff.
- The question of which real screen adopts editing first is still recorded for the user, not decided by the build.
