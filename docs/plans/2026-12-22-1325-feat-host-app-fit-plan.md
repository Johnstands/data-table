---
title: Host-app fit (0.7) - Plan
type: feat
date: 2026-12-22
topic: host-app-fit
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-brainstorm
execution: code
builds_on: docs/plans/2026-12-21-2257-feat-motion-plan.md
---

# Host-app fit (0.7) - Plan

## Goal Capsule

- **Objective:** A youth-congress table moved onto this grid looks and behaves like the mantine-react-table it replaces, with no workaround code in the app. The fit covers the loading overlay, the bottom summary bar, the controls above the table, striped rows and column borders.
- **Means:** Release 0.7 of `@jxyeverfight/data-table`: three new appearance and layout features, four fixes found in the youth-congress trial (Johnstands/youth-congress#264), and docs fixes.
- **Product authority:** The user, as the package's author and the developer of youth-congress.
- **Open blockers:** None.
- **Stop conditions:**
  - Stop and ask if a requirement can't be met without changing how a grid that doesn't use the new options looks or behaves, other than the container fit in R153.
  - Stop and ask if cells can't update on a meta change without slowing 100,000-row scrolling (R151 names the fallback).
- **Execution profile:** One feature branch and PR into `main`, then a version PR. The `v0.7.0` tag is pushed only when the user says so.
- **Who ships:** The implementer opens the PRs; the user merges and decides when to release.
- **Out of reach here:** youth-congress itself. It's not changed from this work. The user updates #264 and migrates the other screens after 0.7.0 is on npm.

---

## Product Contract

### Summary

Release 0.7 makes the grid a drop-in for the tables youth-congress has today.
Passing `loading` with rows in hand dims them and shows the progress bar, as server mode already does.
Apps get one slot under the rows, beside the pager, and one in the toolbar.
Striped rows and column borders are available, both off by default.
It also fixes the four problems the trial worked around:
- cells now update when `meta` changes
- the grid fits its container
- each grid's search and toolbar controls have their own names
- `meta` is typed in cells

### Problem Frame

youth-congress runs 17 mantine-react-table tables and plans to move all of them to this grid.
Every one is a Mantine table with stripes, column borders, an outer border and small text, a loading overlay while it reloads, and on some screens a one-line summary in its bottom bar.
The trial on Registration Management (#264) found the grid can't yet offer the loading state with passed-in rows, the summary bar, the controls above the table, stripes or column borders.
It also found four places where the app needed workaround code, each of which would repeat on every migrated table:
- a React context, because cells kept stale `meta`
- a wrapper with `contain: inline-size`, because the grid widened the page
- `.first()` in e2e tests, because two grids' search boxes had the same name
- a type cast in every cell, because `meta` was untyped

### Key Decisions

- **Statuses are badges, not row colours.** No per-row styling is added; apps show a status as a badge cell. Governs the Scope Boundaries. (session-settled: user-directed — chosen over a `rowClassName` / `getRowProps` option: youth-congress decided against coloured rows)
- **Grouping, full-screen mode and a density toggle stay out.** youth-congress switches the last two off everywhere and drops its one grouped table. Governs the Scope Boundaries. (session-settled: user-directed — chosen over building them for parity with mantine-react-table)
- **The footer can see the grid's counts.** It takes plain content or a function that receives the counts of matching, total and selected rows, so a summary like "N delegate(s)" stays right after filtering. Governs R144. (session-settled: user-approved — proposed over plain content only)
- **A toolbar slot ships with the footer.** It shares the footer's design and holds app controls such as a view switch and a Refresh button. Governs R146. (session-settled: user-approved — proposed over listing it for later)
- **Stripes follow the rows as shown.** They restart on each page and re-stripe after sorting or filtering; a details panel takes no stripe. Governs R147. (session-settled: user-approved — proposed over stripes that follow each row's position in the full data)
- **Meta changes must reach cells without slowing scrolling.** If that can't be done, the release documents that `meta` is for stable callbacks only and shows the pattern for live state. Governs R151. (session-settled: user-directed — the user named this fallback)

---

<!-- ce-section: work-relationships -->
### How This Work Fits Together

This plan covers release 0.7, the host-app fit.
It changes surfaces from earlier releases:
- the toolbar and quick search, and the appearance settings (`theme`, density, CSS variables) (0.1–0.2)
- custom cells and the edit states (0.3)
- row details (0.4)
- the server-mode loading state, pager and announcements (0.5)
- motion, which must work alongside stripes (0.6)

- **youth-congress migration**: uses this release. It updates #264 and moves the other screens once 0.7.0 is on npm; not active scope here.
- **Remaining trial findings**: the theme note (CSS variables as `theme` values, a Mantine colour recipe), hover-only filter buttons, and pinning on phones go on the roadmap, not into this plan.

---

### Requirements

Numbering continues from the motion plan's R124–R137.

**Loading with rows passed in**
- R138. `loading` takes effect when the app passes rows in, not only in server mode.
- R139. While loading with rows already shown, the rows stay on screen, dimmed and not clickable, and the thin progress bar shows under the header. It looks the same as server mode.
- R140. While loading with no rows yet, the grid shows its placeholder rows, as server mode does on a first load.
- R141. While loading, Space and typing in rows are ignored, as in server mode.
- R142. Screen readers hear "Loading rows" when loading starts and the result when it ends, as in server mode.
- R143. A grid that doesn't set `loading` behaves as in 0.6.

**App slots**
- R144. An app can put content under the rows, inside the grid's border. The content is either plain or a function that receives the number of rows matching the current filters and search, the total number of rows, and the number selected.
- R145. With pagination on, the footer content and the pager sit together in the same bottom bar without overlapping, at every density and on narrow screens.
- R146. An app can put its own controls at the end of the toolbar, after the built-in buttons. They are reachable by Tab like the built-in controls, and the toolbar still shows when its only content is the app's controls.

**Striped rows and column borders**
- R147. Striped rows, off by default, give alternating rows a different background. Stripes follow the rows as shown: they restart on each page, re-stripe after sorting or filtering, and a row details panel neither takes a stripe nor shifts the pattern. Server mode stripes each page the same way.
- R148. Column borders, off by default, draw vertical lines between columns. The lines line up between the header and the body, including at resize handles and next to pinned columns.
- R149. The stripe colour can be set in the theme like the grid's other colours, with sensible light and dark defaults.
- R150. With stripes or borders on, these still show clearly: hover, selected rows, keyboard focus, edited, saving and failed cells, pinned columns (the stripe and lines continue under them), dark mode, every density, and motion.

**Fixes from the trial**
- R151. When the app passes a new `meta`, cells that read it show the new value without a remount, and scrolling 100,000 rows stays as fast as in 0.6. If that can't be done, the docs say `meta` is for stable callbacks and show the recommended pattern for live state.
- R152. The type of `meta` reaches cells, so a cell reads the app's own fields with no cast. The custom-cells guide shows how.
- R153. The grid fits its container and scrolls sideways inside itself when its columns are wider. It never widens a flex row, a flex column, a CSS grid cell or a row details panel, and needs no wrapper. This changes every grid: one in a narrower container now scrolls inside itself instead of widening the page.
- R154. With an `aria-label`, the quick search is named "Search <label>" and points to the grid it searches. Without one it stays "Search all columns".
- R155. The Columns, Export CSV and Clear all controls name their grid the same way when it has an `aria-label`. Their visible text doesn't change. Two grids on one page, including a nested grid in a details panel, never share a control name.

**Docs and release**
- R156. The installation guide says how to install in an app where another package already has TanStack Table v8 at the top level: install `@tanstack/react-table@^9` first, then the grid. It also notes that `npm ci` from a lockfile is fine.
- R157. The pagination guide no longer calls server-side paging planned, and links the server mode guide.
- R158. A changelog starts at 0.7, with a short line for each earlier release, and the roadmap shows 0.7 and the trial findings left for later.
- R159. The reference, the CSS variables and theme tables, and the theming, custom-cells, pagination, server-mode and frameworks guides cover every new option. Live examples are added where those guides have them.
- R160. The package version is 0.7.0.

---

### Acceptance Examples

- AE29. **Covers R138, R139, R142.**
  - **Given** a grid showing 40 delegations passed in as rows.
  - **When** the app sets `loading` while it refetches after Refresh, then clears it.
  - **Then** the 40 rows stay visible, dimmed and not clickable, with the progress bar under the header, while loading. A screen reader hears "Loading rows" and then the new count.
- AE30. **Covers R144, R145.** On Registration Management with pagination on, the bottom bar shows "12 delegation(s) · 85 delegate(s) · 3 unprinted" beside the pager. Searching "Grace" updates the count to the matching delegations.
- AE31. **Covers R146.** The By Delegation / By Church switch and the Refresh button sit at the end of the toolbar, after Export CSV. Tab reaches them in order after the built-in controls.
- AE32. **Covers R147, R150.** With stripes on, a user expands row 3's details. Row 4 keeps its stripe and the panel has none. Hovering, selecting and focusing a striped row still show clearly in light and dark mode.
- AE33. **Covers R148.** With column borders on and the first column pinned, the vertical lines line up between header and body while scrolling sideways and while resizing a column.
- AE34. **Covers R151.** The app's meta says which delegation is resending. When it changes, that row's Resend button shows its spinner and the old one stops, with no React context in the app.
- AE35. **Covers R153.** A grid with 1,400 px of columns inside a 900 px dashboard flex layout scrolls sideways inside itself. The page doesn't widen, and the pinned Actions column stays on screen.
- AE36. **Covers R154, R155.** A Registration Management grid with a nested delegates grid in a details panel has search boxes named "Search Registration Management" and "Search Delegates". An e2e test finds each one by name without `.first()`.

---

### Success Criteria

- Moving a youth-congress table onto the grid needs no React context, width wrapper, meta cast or `.first()` in tests, and the migrated table shows its loading state, summary bar, toolbar controls, stripes and borders like the old one.
- A grid that doesn't use the new options looks and behaves as in 0.6, apart from fitting its container instead of widening it.
- The existing benchmarks don't regress, including with stripes on and with `meta` changing while scrolling.

---

### Scope Boundaries

**Not part of this plan**
- Per-row styling (`rowClassName`, `getRowProps`, row attributes from values).
- Grouping, full-screen mode, a density toggle button.
- A theme recipe for Mantine or docs on CSS variables as `theme` values.
- Filter and menu buttons that show without hovering the header.
- A breakpoint that turns pinning off on phones.
- Any change to youth-congress.

---

### Outstanding Questions

**Deferred to Planning**
- The names and shapes of the footer, toolbar-slot, stripe and border options, and of the stripe theme colour.
- How cells pick up a new `meta` without re-rendering every visible cell on unrelated changes, and what the benchmark must show.
- Whether `meta` typing comes from a type parameter on the grid and column helper or from a documented TanStack `TableMeta` augmentation.
- Whether stripes and borders draw on the row, the cell or both, given pinned columns, details panels and the existing hover, selection and edit colours.
- How the grid fits its container without breaking the sticky header, pinned columns or the row details panel's width.
