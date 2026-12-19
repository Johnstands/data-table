---
title: "0.2: column tools, row selection and pagination"
status: decisions settled 2026-12-20 (owner accepted all nine proposals)
created: 2026-12-20
builds_on: docs/plans/2026-12-19-1654-feat-core-grid-plan.md
---

# 0.2: column tools, row selection and pagination

## Goal

The second release adds what admin tables reach for most once sorting and filtering work: changing columns (resize, reorder, pin, hide, group headers), selecting rows, and optional pagination. Each feature is opt-in or on by default without changing anything an app on 0.1.x already does, so upgrading is safe.

This draft was written without a brainstorm with the owner. The product choices that change what users see are collected under [Decisions for you](#decisions-for-you). **On 2026-12-20 the owner accepted all nine proposals as written** ("1-9 yes, go with your proposals"), so each *Proposed* answer below is now settled.

## Decisions for you

Each has a proposed default. Answer with the number and "yes", or a different choice.

1. **How do users reach column actions (pin, hide, autosize, reset)?**
   *Proposed:* a small "⋮" column-menu button in each header, next to the filter button, opening a menu in the same popover as filters. Mouse users also drag header edges to resize and drag headers to reorder.
   *Alternatives:* put column actions inside the existing filter menu as a second tab; or right-click on headers only.
2. **Is there a "Columns" button in the toolbar for showing and hiding columns?**
   *Proposed:* yes, a "Columns" button that opens a checklist of every column, with search when there are more than 10.
3. **Are columns resizable, reorderable and hideable by default?**
   *Proposed:* resize, reorder and hide on by default for every column, each switchable off per column (`meta.resizable: false` and so on) or for the whole grid. Pinning is available from the column menu but nothing is pinned unless the app or user pins it.
4. **When the user resizes a column, do the other columns still stretch to fill the grid?**
   *Proposed:* stretching stops for good once any column has a user-set width, so a resize never makes other columns jump. Widths given by the app still stretch to fill until then, as in 0.1.
5. **Row selection: checkboxes, click, or both?**
   *Proposed:* off by default. `rowSelection="multiple"` adds a checkbox column pinned left; a header checkbox selects or clears all rows that pass the current filters; Space on a focused row toggles it; Shift+click or Shift+Space selects a range. Clicking a row itself does not select (it stays free for the app's `onRowClick` later). `rowSelection="single"` uses radio-style selection.
6. **What does "select all" mean when filters are on?**
   *Proposed:* all rows that pass the current filters and search, not all 100,000. The header checkbox shows "some selected" when the selection includes rows that are filtered out.
7. **Pagination: replaces virtual scrolling, or within it?**
   *Proposed:* off by default (virtual scrolling stays the default). `pagination` turns on a footer with page size (25, 50, 100, 500) and previous/next/first/last; each page still scrolls virtually if it is taller than the grid.
8. **Do user column changes persist?**
   *Proposed:* not automatically. All new state (widths, order, pins, hidden columns, selection, page) is controllable like sorting and filters are today, and the Saved views guide shows saving it, the same way as filters.
9. **Does the quick search look inside hidden columns?**
   *Proposed:* no, so a search never matches a row for a reason the user can't see. An app can keep a column searchable while hidden with `meta.searchWhenHidden`.

## Requirements

Numbering continues from the 0.1 plan's R1–R25.

**Column sizing and resizing**
- R26. Dragging a header's right edge resizes the column live, within the column's `minWidth` and an optional `maxWidth`.
- R27. Double-clicking the edge, or "Autosize" in the column menu, fits the column to its header and the widest *rendered* cell; it never measures all 100,000 rows.
- R28. Keyboard: from the column menu, "Wider" and "Narrower" change the width in 20 px steps, and the new width is announced.

**Column order**
- R29. Dragging a header moves the column; a drop indicator shows where it will land. Columns cannot be dragged across a pinned/unpinned boundary.
- R30. Keyboard: "Move left" and "Move right" in the column menu, with the new position announced.

**Column pinning**
- R31. A column pinned left or right stays visible while scrolling sideways, with a subtle shadow at the edge when content scrolls under it.
- R32. Pinned columns are always rendered (never virtualized away); unpinned columns stay virtualized.

**Column visibility**
- R33. Columns can be hidden from the column menu and shown or hidden from the toolbar's Columns list. At least one column always stays visible.
- R34. Per decision 9: by default the quick search skips hidden columns, so results match what's on screen; `meta.searchWhenHidden` keeps a column searchable while hidden.

**Column groups**
- R35. Nested column definitions render a header row per level, with group headers spanning their columns. Sorting and filtering stay on leaf headers. Keyboard focus moves through group header rows too.

**Row selection**
- R36. Selection is off by default; on, it behaves per decision 5 and 6.
- R37. Selection follows row ids (`getRowId` is required when selection is on, with a console warning in development if it's missing), so it survives sorting, filtering and data reloads; rows that disappear from `data` drop out of the selection.
- R38. Selecting all 100,000 rows takes under 1 second at the 0.1 benchmark's 4× CPU slowdown.
- R39. Screen readers hear `aria-selected` on rows and an announcement of the selected count after select-all or clear.

**Pagination**
- R40. Per decision 7. Changing sort, filters or search returns to page 1. Page changes are announced.
- R41. The empty and no-match states, the "X of Y rows" note and focus all behave on a page as they do on the full list.

**State and API**
- R42. Each new state slice is controllable and uncontrolled with an `initial…` prop, exactly like sorting: `columnSizing`, `columnOrder`, `columnPinning`, `columnVisibility`, `rowSelection`, `pagination`, each with `on…Change`.
- R43. Every 0.1 prop keeps its meaning. An app that upgrades without changing its code gets the same grid, plus resize/reorder/hide affordances (per decision 3) and nothing else.
- R44. The ref's `table` keeps exposing TanStack's own APIs for the new features (`getSelectedRowModel`, `setColumnPinning`, …).

**Performance**
- R45. Dragging a resize or reorder keeps every frame under 50 ms at 4× slowdown with 100,000 rows and 20 columns, including with two pinned columns.
- R46. The 0.1 sort, filter, search and scroll targets still pass.

## How it's built

**TanStack features.** Add `columnSizingFeature`, `columnResizingFeature`, `columnOrderingFeature`, `columnPinningFeature`, `columnVisibilityFeature`, `rowSelectionFeature`, `rowPaginationFeature` and `createPaginatedRowModel` to `dataTableFeatures` (`src/engine/features.ts`), respecting v9's feature order. All of them exist in the installed `@tanstack/table-core` 9.x.

**Widths move into TanStack state.** Today `DataTable.tsx` computes widths from `meta.width` and stretches them. 0.2 seeds TanStack's `columnSizing` from `meta.width`/`minWidth`/`maxWidth`, keeps the stretch only until the first user resize (decision 4), and builds `--jdt-template` from `column.getSize()`.

**Resizing without re-rendering rows.** During a drag, only the `--jdt-template` custom property and the virtualizer's column sizes change; rows are already absolutely positioned and virtualized. Use TanStack's `columnResizeMode: 'onChange'` but throttle state commits to animation frames. If R45 fails, fall back to updating the CSS variable directly during the drag and committing on release.

**Pinning in a virtualized grid.** Column order becomes left-pinned, then center, then right-pinned (`getLeftLeafColumns`, `getCenterLeafColumns`, `getRightLeafColumns`). Pinned cells use `position: sticky` with `left`/`right` offsets from cumulative widths; the column virtualizer covers the center columns only, and pinned indexes are always in the rendered range (the existing `pinnedColumns` mechanism in `useGridVirtualizers`). The focus controller's `colIds` follow that visual order, so arrow keys move left to right on screen.

**Column groups.** `headers` becomes all header groups instead of `getHeaderGroups().at(-1)`. Each header row is one fixed height (`DENSITY_SIZES.header`), so the virtualizer's `paddingStart` becomes `header × depth`. Group header cells span with `grid-column: start / span n`. `aria-rowindex` shifts by the number of header rows.

**Column menu.** A second body for the existing `FilterMenu` popover host (`src/filtering/FilterMenu.tsx`), so it inherits top-layer rendering, focus trapping and Escape-to-header behavior. Contents: Sort ascending/descending, Pin left/right/unpin, Hide, Autosize, Wider/Narrower, Move left/right, Reset columns.

**Selection.** A built-in selection column (id `__select`) prepended and pinned left when `rowSelection` is set. Header checkbox uses `getIsAllRowsSelected`/`getIsSomeRowsSelected` over the filtered rows. Select-all builds the selection map directly from the filtered row ids rather than TanStack's per-row toggle, to meet R38; measure first and only add the fast path if TanStack's own is too slow.

**Pagination.** `createPaginatedRowModel` after the grid's sorted row model. A footer component beside the toolbar's style. `viewKey` in the focus controller also changes on page change, so focus scrolls into view.

**State.** Six more `useControllableState` slices wired as sorting is, each update wrapped in `startTransition` and passing updaters (see `docs/architecture.md`, "State").

## Implementation units

1. **Engine and state:** add the features and row model; six controllable state slices and their props and types; type tests. *Check:* unit tests that each slice works controlled and uncontrolled.
2. **Sizing and resizing:** widths from TanStack state; resize handle; autosize from rendered cells; stretch-until-resized. *Check:* browser tests for drag, double-click, min/max; resize benchmark (R45).
3. **Pinning:** sticky pinned cells, split virtualization, focus order, edge shadows. *Check:* browser tests for focus order and sticky positions while scrolling; sideways scroll benchmark with two pinned columns.
4. **Order and visibility:** header drag with drop indicator; toolbar Columns list; hide from menu; at-least-one-visible rule. *Check:* browser tests including keyboard moves and announcements.
5. **Column menu:** menu body in the popover host with all actions and keyboard access. *Check:* keyboard and axe tests.
6. **Column groups:** multi-row headers, spans, keyboard through group rows, aria indexes. *Check:* browser and axe tests.
7. **Row selection:** selection column, header checkbox, Space/Shift ranges, single mode, `aria-selected`, announcements, select-all fast path if needed. *Check:* browser tests; select-all benchmark (R38).
8. **Pagination:** paginated row model, footer, reset to page 1, announcements, empty states per page. *Check:* browser tests.
9. **Docs and release:** guides for each feature with live examples, reference pages for the new props and meta options, Saved views guide extended, roadmap updated, README; release as **0.2.0**.

Units 2–4 depend on 1; 5 depends on 2–4; 6 and 7 can run after 3; 8 after 1.

## Verification

- All 0.1 unit, browser, host-app and docs checks stay green (R43, R46).
- New browser tests per unit above, plus axe on every new control.
- Benchmarks: resize drag and reorder drag frame times (R45), select-all (R38), sideways scroll with pinned columns, and the existing sort/filter/search/scroll set.
- A manual screen-reader pass over the column menu, selection and pagination.

## Out of scope for 0.2

Editing, CSV export, row details and server mode (later releases per the roadmap); row pinning; cell range selection.

## Open questions for planning

- Whether TanStack's own select-all is fast enough at 100,000 rows (decides the fast path in unit 7).
- Whether `columnResizeMode: 'onChange'` with frame throttling meets R45 or the CSS-variable fallback is needed.
- Which real app table adopts the grid first; still the owner's choice from the 0.1 plan, and it may reorder these units.
