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
- R89. The app can open all rows, close all rows, and control or save which rows are open, in the same way as selection and other grid state.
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
- R101. At 100,000 rows with 1,000 panels open, scrolling keeps every frame under 50 ms at the benchmarks' 4× CPU slowdown, and Expand all finishes in under one second.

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
