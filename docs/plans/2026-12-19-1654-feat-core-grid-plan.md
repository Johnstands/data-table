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
