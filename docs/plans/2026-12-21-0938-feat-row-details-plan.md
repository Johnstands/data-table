---
title: Row Details - Plan
type: feat
date: 2026-12-21
topic: row-details
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-brainstorm
execution: code
builds_on: docs/plans/2026-12-21-0043-feat-csv-export-plan.md
---

# Row Details - Plan

## Goal Capsule

- **Objective:** Screens in the user's apps that show parent records with child records inside them (delegations with their delegates, rooms with their beds, voucher batches with their vouchers) can move to this grid without losing their detail panels.
- **Means:** Row details in release 0.4 of `@jxyeverfight/data-table`: rows that expand to show any React content under them, most often another `DataTable`, while 100,000-row scrolling stays fast.
- **Product authority:** The user, as the package's author and the developer of every app that uses it.
- **Open blockers:** None.
- **Stop conditions:** Stop and ask if a requirement can't be met without changing behavior for grids that don't use row details (R100), or if scrolling or Expand all can't meet R101.
- **Execution profile:** One feature branch and PR.
- **Who ships:** The implementer opens the PR; the user merges and decides when to release.

---

## Product Contract

### Summary

Release 0.4 adds row details.
An app gives the grid a function that returns what to show under a row, and a chevron column lets people open any number of rows.
A panel fits its content up to a cap, stays in view while the parent scrolls sideways, is one keyboard stop below its row, and keeps its content alive for a while after it scrolls away.

### Problem Frame

Five youth-congress screens (registration management, accommodation, facilities rooms, the ID manager and vouchers) show a nested table under each parent row through mantine-react-table's detail panels.
That ties them to Mantine and to a wrapper still in beta, and this grid cannot show anything under a row, so none of those screens can move to it.
Some of those nested tables take their rows from the parent record; others fetch them by the parent's id when they appear, so a panel that remounts on every scroll would refetch every time.
The grid's virtual scrolling assumes every row has the same height, so a panel of varying height is the main technical change.

### Key Decisions

- **The panel holds any React content.** One `renderDetail(row)` function returns whatever the app wants; a nested `DataTable` works inside it with all its features. This matches the `renderDetailPanel` shape the apps use now. Governs R86, R87. (session-settled: user-approved — chosen over a built-in nested grid declared in the columns, and over offering both)
- **Panels fit their content, with a cap.** A panel grows to fit what's inside and follows it as it loads or changes, up to a maximum height the app can set; past that it scrolls inside. Governs R91, R92. (session-settled: user-approved — chosen over fitting with no cap and over a fixed height)
- **A chevron column, any number open.** A chevron column at the left toggles each row; several rows can be open at once; Expand all and Collapse all are available to the app, and which rows are open can be controlled and saved. Governs R88–R90. (session-settled: user-approved — chosen over one open row at a time and over clicking the row)
- **Panels stay in view sideways.** A panel is as wide as the visible grid area and stays in place while the parent's columns scroll sideways. Governs R93. (session-settled: user-approved — chosen over a panel that scrolls with the columns)
- **The panel is one keyboard stop.** Arrow Down from a row lands on its panel, and again moves to the next row; Enter moves into the panel's content and Escape comes back out. Governs R95. (session-settled: user-approved — chosen over reaching the panel by Tab only)
- **Expand all opens at most 10,000 rows.** Many thousands of open panels would make the scroll area taller than browsers can draw (about 33 million pixels in Chrome, 18 million in Firefox). Governs R89, R101. (session-settled: user-approved — chosen over limiting Expand all to 30,000 with the cap as the estimate, and over no limit)
- **Recently seen panels stay alive.** A panel that scrolls away stays mounted but hidden, up to a limit of recently seen panels; older ones unmount. Governs R94. (session-settled: user-approved — chosen over unmounting offscreen panels and over keeping every open panel mounted)

---

<!-- ce-section: work-relationships -->
### How This Work Fits Together

This plan covers **row details**, release 0.4.
It builds on the virtual scrolling and keyboard focus from 0.1, the selection checkbox column from 0.2 (the chevron column follows its pattern), and the controlled-state pattern every release uses.

- **Server mode** (0.5): the grid holds one page of rows from the app's database. Row details there work the same way, since the panel's content fetches its own data; nothing in this plan should prevent that.
- **CSV export** (0.3): exports leave panels out, as the CSV export plan already decided.

---

### Requirements

Numbering continues from the CSV export plan's R69–R85.

**Turning it on**
- R86. Row details are off unless the app gives the grid a function that returns a row's detail content; with it off, the grid looks and behaves as in 0.3.
- R87. The content can be any React content. A nested `DataTable` inside a panel keeps all its features, including its own row details.

**Opening and closing**
- R88. A chevron column at the left of the grid opens and closes each row; any number of rows can be open at once. An app can limit which rows can open with a per-row rule; by default every row can.
- R89. The app can open all rows, close all rows, and control or save which rows are open, in the same way as selection and other grid state. Opening all rows opens at most 10,000 and reports how many it opened, so the grid stays within what browsers can scroll.
- R90. Open rows stay open through sorting, filtering, paging and data reloads, keyed by the row's id. A panel whose row is filtered out is not shown, and shows again when the row returns.

**Size and position**
- R91. A panel is as tall as its content, and follows it as the content loads or changes size.
- R92. A panel's height is capped (by default about 400 pixels, and the app can set it); content taller than the cap scrolls inside the panel.
- R93. A panel is as wide as the visible grid area and stays in place while the parent's columns scroll sideways.

**Lifetime**
- R94. A panel that scrolls out of view stays mounted but hidden, so scrolling back shows it instantly with its fetched data, sort and scroll intact. Only a limited number of recently seen panels stay mounted (about 20 by default); older ones unmount and mount again when they return.

**Keyboard and screen readers**
- R95. Arrow Down from an open row lands on its panel as one focus stop, and Arrow Down again moves to the next row. Enter moves into the panel's content, and Escape returns to the panel stop. A key on a focused row opens and closes it.
- R96. Screen readers hear the chevron as expanded or collapsed, and the panel as a region that belongs to its row.

**Working with other features**
- R97. Row selection, cell editing, column tools, pagination and quick search keep working with open rows. Rows below an open panel are positioned below it, and pinned columns stay aligned in rows above and below it.
- R98. CSV export leaves panels out.

**Compatibility and speed**
- R99. Every existing prop keeps its meaning.
- R100. Grids that don't use row details behave and benchmark exactly as before.
- R101. At 100,000 rows with 1,000 panels open, scrolling at the benchmarks' 4× CPU slowdown is measured and reported next to the same grid with no panel open, and Expand all on 100,000 rows (opening its 10,000) finishes in under one second. (Amended 2026-12-21, session-settled: user-directed. The original target was every frame under 50 ms; the pinned chevron column alone, built like 0.2's selection column, gives 116–139 ms, and the user accepted that for 0.4 rather than changing how pinned columns are laid out first.)

---

### Acceptance Examples

- AE12. **Covers R86, R87, R88.** A delegations grid gives `renderDetail` a nested `DataTable` of that delegation's delegates. Clicking a delegation's chevron shows its delegates under it; the nested table can be sorted and filtered on its own.
- AE13. **Covers R91, R92.** A delegation with 2 delegates opens to a short panel; one with 500 delegates opens to a panel at the height cap, with the nested table scrolling inside it. A panel whose content fetches grows when the data arrives.
- AE14. **Covers R94.** A nested table that fetches its rows by the parent's id is opened, sorted by name, then scrolled far out of view and back. It shows at once, still sorted, without fetching again.
- AE15. **Covers R90.** With three delegations open, sorting the parent grid by church keeps those three open in their new positions; filtering one out hides its panel, and clearing the filter shows it again.
- AE16. **Covers R95, R96.** A keyboard user arrows down onto an open delegation, then onto its panel, presses Enter to reach the nested table's cells, presses Escape to return to the panel, and Arrow Down to reach the next delegation. A screen reader announces the chevron's state and the panel as belonging to its row.

---

### Success Criteria

- A youth-congress screen that uses `renderDetailPanel` today can move to this grid with its nested table unchanged in behavior.
- Open panels never cause rows to overlap, jump or misalign while scrolling, sorting, filtering or resizing columns.
- Grids without row details are unchanged, and grids with them stay within R101.

---

### Scope Boundaries

**Not part of this plan**
- Row grouping and tree data (child rows nested in the same columns as their parent).
- Panels that open in a side drawer or dialog instead of under the row.
- Exporting panel content.
- Printing.

---

### Outstanding Questions

**Deferred to Planning**
- The exact names of the new props and ref methods.
- The key that opens and closes a focused row.

**For the user**
- Which real youth-congress screen tries row details first. Registration management (delegations with their delegates) is the suggested first screen.

---

## Planning Contract

Product Contract preservation: Product Contract unchanged. The planning-time refinements the user confirmed in the scoping synthesis are KTD1–KTD10. Settled with the user during document review: KTD2's estimate, KTD11, and the 10,000-row Expand all limit, which also amends R89 and R101; the open questions deferred to planning are resolved in KTD8 (names) and KTD6 (the toggle key).

### Key Technical Decisions

- KTD1. **One virtual item per data row, panel included.** The row virtualizer keeps one item per row. A row with an open panel is that row's height plus its panel's measured height. Item sizes are keyed by row id through the virtualizer's `getItemKey`, so sorting and filtering never hand one row's panel height to another. Governs R91, R97.
- KTD2. **Panels are measured, capped, and estimated from those measured until seen.** A `ResizeObserver` on each rendered panel reports its content height, capped at `detailMaxHeight`; past the cap the panel scrolls inside. A panel not yet measured counts as the average height of the panels measured so far, or the cap before any has been measured. (session-settled: user-approved — replaces "assumed at the cap" from the planning synthesis, so that many open panels stay within browser scroll limits) Each measured change is reported through the virtualizer's `resizeItem`, whose built-in scroll correction keeps rows on screen in place when a panel above the visible area measures smaller or larger than assumed; the grid adds no correction of its own, which would move the view twice. Measured heights are remembered per row id while the row is open. Governs R91, R92.
- KTD3. **Panels live in their own layer, with a keep-alive list.** The grid body draws a panel layer next to the rows, keyed by row id, so a panel's lifetime doesn't follow its row's. Panels whose rows are in the rendered range are shown under their row; up to `detailKeepAlive` (default 20) most recently shown panels stay mounted but hidden with `content-visibility: hidden` and `visibility: hidden`, out of layout; older ones unmount. Hidden panels are left out of the accessibility tree. Governs R94.
- KTD4. **Width through a sticky strip.** Each panel sits in a strip as wide as the grid's full column width; the panel inside sticks to the left edge (`position: sticky; left: 0`) at the scroll area's visible width, the same technique the empty-state message uses. Governs R93.
- KTD5. **A built-in chevron column at the far left.** Made the same way as the selection checkbox column (`SELECT_COLUMN_ID` in `src/selection/selection.tsx`), with its own reserved id (`__expand`). With both on, the chevron is first. It can't be hidden, moved or resized, is never exported, and shows no chevron for rows the per-row rule rejects. Governs R88, R98.
- KTD6. **The panel is a focus position of its own.** The focus model's active position gains a panel form (the row id plus a reserved panel marker). Arrow Down from an open row moves to its panel and Arrow Down again to the next row; Arrow Up does the reverse. Left, Right, Home and End on a panel stay on it. Enter on a panel moves into its content, and Escape returns, reusing how cells with their own controls work. Enter on a chevron cell opens or closes the row; Space keeps selecting rows. Resolves the deferred toggle-key question.
  - **The two grids stay apart.** The panel sits inside the parent's grid element, so the parent's key, focus, mouse, double-click and pointer handlers, and its cell lookup, ignore any event whose target's nearest `role="grid"` is not the parent's own grid. The one exception is the parent's Escape and Tab handling while focus is inside its own panel, and only when the content did not already handle the key (`event.defaultPrevented`). A nested `DataTable` keeps its own focus model, and its first Escape leaves its own cell controls, not the parent's panel.
  - **Panel content is out of the Tab order until entered.** While focus isn't inside a panel, its content is `inert`; Enter on the panel stop removes `inert` and moves focus in, and Escape restores it. Tab from a parent cell therefore never lands inside an open panel.
  - **Focus scrolls to the stop, not the whole item.** For a row with an open panel, focus moves scroll with `scrollToOffset`: a row stop brings `[item.start, item.start + rowHeight]` into view, and a panel stop brings the panel into view top first.
  - **When the focused panel goes away**, because the row is closed, filtered out, removed by a reload or unmounted from the keep-alive list, focus moves to the row's chevron cell, or to the nearest remaining row when the row itself is gone.
  Governs R95.
- KTD7. **Panels are rows to screen readers, and row numbers count them.** A panel is `role="row"` holding one `role="gridcell"` that spans every column (`aria-colspan`) and is labelled "Details for" plus the row's name. `aria-rowcount` adds the number of open panels among the shown rows, and each row's `aria-rowindex` adds the number of open panels above it, found by binary search in the sorted list of open rows' positions. The chevron button carries `aria-expanded` and `aria-controls`. Governs R96.
- KTD8. **API names.** Props: `renderDetail(row)`, `canExpandRow(row)` (default: every row), `detailMaxHeight` (default 400), `detailKeepAlive` (default 20), and the state trio `expanded`, `onExpandedChange`, `initialExpanded` (a `Record<rowId, true>`, like `rowSelection`). Ref: `expandAll()`, `collapseAll()`. These follow the existing prop style (`rowSelection`, `onRowSelectionChange`, `editToolbar`). Resolves the deferred naming question.
- KTD9. **Open state follows the selection pattern.** It's controllable through the hook every release uses (`src/state/useControllableState.ts`), keyed by row id. Filtering, sorting and paging don't change it; ids no longer in the data are dropped on reload, as selection does with `pruneSelection`. Expand all opens the rows the per-row rule allows in the app's data, not only the shown rows, in data order up to 10,000, and returns how many it opened. Governs R89, R90.
- KTD11. **A grid can fit its rows.** `DataTable` accepts `height="auto"` with an optional `maxHeight`: the grid is as tall as its header and rows, up to `maxHeight`, and virtual-scrolls inside past that. A nested grid in a panel uses it with `maxHeight` at most the panel's cap, so the panel fits the nested grid and there is only one scrollbar. Without `height="auto"` a grid keeps today's fixed height. Governs R87, R91, R92. (session-settled: user-approved — chosen over apps giving nested grids a fixed height)
- KTD10. **Grids without row details take today's path.** Without `renderDetail` the grid creates no chevron column, no panel layer, no observers and no per-row size lookups, and the virtualizer keeps its fixed-size estimate. Governs R86, R100.

### High-Level Technical Design

Directional only; the implementer decides the details.

```text
props.renderDetail? ──no──► 0.3 path (fixed row height, no panel layer)
        │yes
        ▼
expanded state (controllable, by row id) ──► chevron column (__expand) toggles it
        │
        ▼
row virtualizer: getItemKey = row.id
  estimateSize(i) = rowHeight + (open(row i) ? measured(row id) ?? detailMaxHeight : 0)
        │
        ├─► rows layer: row at vr.start (unchanged)
        └─► panel layer, keyed by row id
              shown:  strip at vr.start + rowHeight, sticky panel, ResizeObserver → measured
              recent: hidden (content-visibility), kept up to detailKeepAlive
              older:  unmounted
focus: {rowId, colId} | {rowId, panel}   aria-rowindex += open panels above (binary search)
```

### Assumptions

- `@tanstack/react-virtual` (installed `@tanstack/virtual-core` 3.22.2) supports variable heights through `resizeItem` and `measure()`; a changed `estimateSize` result alone does not re-lay out rows, and once `resizeItem` has cached a size for a key, `estimateSize` is ignored for that row. Its measurement memo depends on `getItemKey`, so that function must change identity when the shown rows' order or filter changes, or a sort reuses the old layout. U3 is written to these rules.
- `content-visibility: hidden` keeps a hidden panel's DOM, React state and nested scroll position in Chromium. U1 checks this before anything depends on it; if it fails, hidden panels use `visibility: hidden` with a fixed off-screen position instead, and the nested scroll position is saved and restored.

### Implementation Constraints

- Grids without `renderDetail` must not pay for row details: no new work on data load, sort, scroll or render (R100).
- Rows keep their current element structure, so custom cells, editing and selection need no change.
- Follow the stylesheet's `.jdt-` prefix rule for the chevron, panel strip and panel.

### Sequencing

U1 (the keep-alive check) first, since KTD3 depends on it. U2 (API and state) next; U3 (variable heights and the panel layer) needs U2; U4 (chevron column, keyboard and screen readers) needs U3; U5 (working with other features) needs U4; U6 (benchmark) and U7 (docs) last.

---

## Implementation Units

### U1. Check that hidden panels keep their state

- **Goal:** Prove or replace KTD3's hiding technique before building on it.
- **Requirements:** R94; KTD3.
- **Dependencies:** None.
- **Files:** `src/details/keepAlive.browser.test.tsx` (new; kept as a regression test).
- **Approach:** Mount a nested `DataTable` in a container, sort it and scroll it, hide the container with `content-visibility: hidden` plus `visibility: hidden` and take it out of layout, then show it again. If its sort, scroll position or component state is lost, switch to the fallback in Assumptions and record the switch in the PR.
- **Test scenarios:**
  - A nested grid sorted by name and scrolled to row 200 is hidden and shown again; it is still sorted and at row 200, and its component did not remount.
- **Verification:** `npm run build && npx vitest run --project browser src/details/keepAlive.browser.test.tsx` passes.

### U2. API, types and open state

- **Goal:** The props, ref methods and open-row state, with no visible change yet.
- **Requirements:** R86, R87, R88, R89, R90, R99; KTD8, KTD9, KTD10, KTD11.
- **Dependencies:** None.
- **Files:** `src/types.ts`, `src/index.ts`, `src/DataTable.tsx`, `src/layout/useGridVirtualizers.ts` (for `height="auto"`), `src/details/expanded.ts` (new: pruning and expand-all helpers), `src/details/expanded.test.ts` (new), `test/types.test-d.ts`.
- **Approach:** Add `height="auto"` with `maxHeight` (KTD11): the scroll area's height follows the virtualizer's total size, capped at `maxHeight`. Add the KTD8 props and ref methods; hold open state with `useControllableState`; prune ids missing from the data on reload, as `pruneSelection` does; `expandAll` honours `canExpandRow` over the app's data.
- **Test scenarios:**
  - Types: `renderDetail` receives the row type; `expanded` is `Record<string, true>`; `expandAll`/`collapseAll` exist on the handle.
  - Pruning drops ids not in the data and keeps the rest; filtering does not prune.
  - `expandAll` skips rows `canExpandRow` rejects, opens at most 10,000 rows in data order, and returns how many it opened.
  - A grid with `height="auto"` and 3 rows is as tall as its header and 3 rows; with 500 rows and `maxHeight` 400 it is 400 px tall and scrolls inside; a grid without it keeps the fixed height.
  - Controlled `expanded` with `onExpandedChange` receives each change; uncontrolled starts from `initialExpanded`.
- **Verification:** `npm test` passes (unit and type tests).

### U3. Variable row heights and the panel layer

- **Goal:** Open rows show their panel under them at the right height, without overlap, and recent panels stay alive.
- **Requirements:** R87, R91, R92, R93, R94, R97, R100; KTD1, KTD2, KTD3, KTD4, KTD10.
- **Dependencies:** U1, U2.
- **Files:** `src/layout/useGridVirtualizers.ts`, `src/details/DetailLayer.tsx` (new), `src/details/useDetailSizes.ts` (new: measured heights and keep-alive list), `src/DataTable.tsx`, `src/styles/styles.css`, `src/details/details.browser.test.tsx` (new), `src/layout/useGridVirtualizers.test.ts`.
- **Approach:**
  1. With row details on, pass a `getItemKey` memoized on the shown rows array (so it changes identity when their order or filter changes) and an `estimateSize` that reads the measured-height map, adding the measured or capped panel height for open rows (KTD1, KTD2). Opening, closing or a measured change calls `rows.resizeItem(index, rowHeight + panelHeight)`, and closing calls `resizeItem(index, rowHeight)`; Expand all, Collapse all and density changes call `rows.measure()`. With it off, leave the virtualizer options as today (KTD10).
  2. Render the panel layer: a strip per shown open row at `vr.start + rowHeight`, a sticky panel inside at the visible width with `max-height: detailMaxHeight` and internal scrolling (KTD4).
  3. Observe each shown panel's height; on change, update the map and report it through `resizeItem`, relying on its built-in scroll correction for panels above the view (KTD2).
  4. Keep the most recently shown panels mounted and hidden up to `detailKeepAlive`; unmount the rest (KTD3).
  5. Keep the density-change logic working: a density change re-measures rows and keeps the first visible row in place. With row details on, find that row with `getVirtualItemForOffset(scrollTop)` rather than `scrollTop / oldHeight`, since heights vary.
- **Patterns to follow:** `withPinned` in `src/layout/useGridVirtualizers.ts` for keeping items rendered; the empty state's sticky wrapper in `src/DataTable.tsx` for KTD4.
- **Test scenarios:**
  - AE12: opening a delegation shows its nested grid under it; the next row starts below the panel.
  - AE13: a 2-row nested grid with `height="auto"` gives a short panel; a 500-row one is at the cap, with only the nested grid scrolling (one scrollbar); a panel whose content arrives later grows and pushes the rows below down.
  - AE14: a nested grid that fetches by id, sorted and scrolled away and back, is still sorted and its fetch ran once.
  - With 25 panels opened and scrolled past, the oldest unmounts and the 20 most recent stay mounted.
  - Scrolling sideways leaves the panel in place while the parent's cells move.
  - A panel above the view that measures 100 px smaller than the cap does not move the rows on screen.
  - Sorting with panels open re-lays out rows: each panel stays under its own row, with its own height.
  - Closing a measured panel returns its row to the plain row height.
  - Changing density with panels open keeps rows from overlapping.
  - Before any panel is measured, an unmeasured panel counts as the cap; after some are measured, unmeasured ones count as their average.
  - A grid without `renderDetail` renders no panel layer and no chevron column.
- **Verification:** `npm run build && npx vitest run --project browser src/details` passes.

### U4. Chevron column, keyboard and screen readers

- **Goal:** People can open and close rows by mouse and keyboard, step onto and into panels, and hear what's happening.
- **Requirements:** R88, R95, R96; KTD5, KTD6, KTD7.
- **Dependencies:** U3.
- **Files:** `src/details/expandColumn.tsx` (new), `src/details/rowIndex.ts` (new), `src/details/rowIndex.test.ts` (new), `src/a11y/useFocusController.ts`, `src/DataTable.tsx`, `src/layout/icons.tsx`, `src/styles/styles.css`, `src/a11y/keyboard.browser.test.tsx`, `src/a11y/axe.browser.test.tsx`, the fixture apps under `fixtures/plain`, `fixtures/tailwind4` and `fixtures/mantine7`, and `fixtures/fixtures.spec.ts`.
- **Approach:**
  1. Build the chevron column like the selection column (KTD5), placed before it.
  2. Extend the focus model with the panel position and the arrow, Enter and Escape behaviour of KTD6, including the boundary between the two grids, `inert` panel content, scrolling to the stop, and where focus goes when its panel disappears; keep the focused row's panel rendered, as the focused row is today.
  4. Add a grid with the chevron column and one open panel to each fixture app.
  3. Compute `aria-rowcount` and `aria-rowindex` with open panels counted (KTD7), with `rowIndex.ts` holding the binary-search helper.
- **Patterns to follow:** `src/selection/selection.tsx` for the column; the Enter/Escape handling of cells with controls in `src/a11y/useFocusController.ts`.
- **Test scenarios:**
  - AE16: Arrow Down from an open row lands on its panel; Enter reaches the nested grid's first cell; Escape returns to the panel; Arrow Down reaches the next row; Arrow Up from that row returns to the panel.
  - Enter on a chevron cell opens and closes the row; Space still selects it.
  - The chevron has `aria-expanded` matching the state and `aria-controls` pointing at the panel; the panel is a row with one cell spanning every column, labelled "Details for" the row.
  - Row index math: with panels open above positions 3 and 10, the row at position 12 gets `aria-rowindex` 2 higher than without panels; `aria-rowcount` includes open panels among shown rows only.
  - Rows `canExpandRow` rejects show no chevron and Enter does nothing.
  - A nested grid whose row and column ids match the parent's: focus, arrows, Escape, double-click and typing inside it leave the parent's active cell and edits unchanged, and its first Escape leaves the nested grid's own cell controls.
  - Tab from a parent cell skips over open panels' content.
  - In a 300 px tall grid, Arrow Down onto a row with an open panel keeps that row in view.
  - With focus on a panel or inside it, closing the row by its chevron or by `collapseAll()`, or filtering the row out, moves focus to the row's chevron cell or the nearest remaining row, never to the page.
  - The chevron and an open panel render the same under the plain, Tailwind 4 and Mantine 7 fixture apps.
  - The axe check passes with panels open.
- **Verification:** `npm test` and `npx vitest run --project browser src/a11y src/details` pass.

### U5. Working with other features

- **Goal:** Open panels don't break selection, editing, column tools, pagination, search, sorting or export.
- **Requirements:** R90, R97, R98, R99; KTD5, KTD9.
- **Dependencies:** U4.
- **Files:** `src/details/details.browser.test.tsx`, `src/export/collect.ts` (only if the chevron column needs excluding), `src/DataTable.tsx`.
- **Test scenarios:**
  - AE15: with three rows open, sorting keeps them open in their new places; filtering one out hides its panel; clearing the filter shows it again.
  - Paging away from and back to a page keeps its open rows open.
  - Pinned columns stay aligned in rows above and below an open panel while scrolling sideways.
  - Resizing a column with panels open keeps every row and panel aligned.
  - Selecting rows and editing a cell in a row with an open panel work as without panels.
  - CSV export of a grid with open panels has no chevron column and no panel content.
  - A data reload that drops an open row's id removes it from the open state; one that keeps it keeps it open.
- **Verification:** `npm run build && npx vitest run --project browser` passes.

### U6. Row details benchmark

- **Goal:** Measure R101 and confirm R100.
- **Requirements:** R100, R101.
- **Dependencies:** U5.
- **Files:** `bench/details-page.tsx` (new), `bench/details.bench.ts` (new), `bench/main.ts`, `bench/README.md`.
- **Approach:** 100,000 rows with a small nested panel; open 1,000 spread through the data; scroll fast top to bottom and back, recording the longest frame; time Expand all. Same 4× CPU slowdown, production build and median-of-3 as the other benchmarks.
- **Test scenarios:**
  - Scrolling with 1,000 panels open is measured and reported next to the same grid with none open (R101 as amended).
  - Expand all on 100,000 rows opens 10,000 and finishes under 1,000 ms; scrolling to the last row afterwards reaches it.
  - Every existing benchmark still passes its limit.
- **Verification:** `npm run bench` passes; `bench/README.md` records the numbers.

### U7. Docs

- **Goal:** Apps can learn and copy row details from the docs site.
- **Requirements:** R86–R98 as documentation.
- **Dependencies:** U5.
- **Files:** `website/src/content/docs/guides/row-details.mdx` (new), `website/src/examples/RowDetails.tsx` (new), `website/astro.config.mjs`, `website/src/content/docs/reference/datatable.md`, `website/src/content/docs/reference/types.md`, `website/src/content/docs/guides/keyboard.mdx`, `website/src/content/docs/roadmap.md`, `README.md`, `docs/architecture.md`.
- **Approach:** A guide with a live example of delegations with a nested delegates grid, the props and ref methods, the keyboard keys, and the keep-alive behaviour; reference entries; the roadmap marking 0.4 done; an architecture note on variable heights and the panel layer.
- **Test scenarios:**
  - The example type-checks and runs on the docs site.
- **Verification:** `cd website && npm run check && npx astro build` passes.

---

## Verification Contract

| Gate | Command | Proves | Units |
|---|---|---|---|
| Types | `npm run typecheck` | New props, state and ref typing; no change to existing types | U2 |
| Unit | `npm test` | Open-state helpers, row-index math | U2, U4 |
| Browser | `npm run build && npx vitest run --project browser` | Panels, heights, keep-alive, keyboard, screen readers, other features, axe | U1, U3, U4, U5 |
| Fixtures | `npm run test:fixtures` | The chevron and panels render the same under plain, Tailwind 4 and Mantine 7 | U4 |
| Performance | `npm run bench` | U6's gates plus every existing gate | U6 |
| Docs | `cd website && npm run check && npx astro build` | The row details guide and reference build and type-check | U7 |

---

## Definition of Done

- Every gate in the Verification Contract passes.
- Every R-ID (R86–R101) and AE-ID (AE12–AE16) is covered by at least one unit's test scenarios or verification.
- A grid without `renderDetail` behaves and benchmarks exactly as before.
- `bench/README.md` records the row details numbers.
- No abandoned experiments, dead code or debug output remain in the diff.
- The question of which real screen tries row details first is still recorded for the user, not decided by the build.
