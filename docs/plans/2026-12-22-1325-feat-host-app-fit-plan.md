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
- **Execution profile:** One feature branch and PR into `main`, with the 0.7.0 version in its last commit. The `v0.7.0` tag is pushed only when the user says so.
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
- **The footer frame is opt-in.** Only a grid with a footer gets one border around the rows and a bottom bar holding the footer and the pager. A grid without a footer keeps 0.6's look, with the pager below the border. Governs R144, R145. (session-settled: user-directed — chosen over moving the pager inside the border for every paginated grid, and over a footer outside the border)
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

---

## Planning Contract

Product Contract preservation: one Key Decision added, no scope change. "The footer frame is opt-in" records the user's choice in planning, after research showed the pager sits outside the border today. The Goal Capsule's execution profile now puts the version in the feature PR. Two requirements are read more narrowly in planning, without changing their intent: R144's total is the row count in client mode and unknown in server mode, where the grid only has the matching total (KTD2); and R155's "never share a control name" holds for grids with an `aria-label`, since unlabelled grids keep 0.6's names (R154, KTD9). The planning-time refinements the user confirmed in the planning synthesis are KTD1–KTD9. They resolve the questions deferred to planning:
- option names and shapes: KTD2, KTD3, KTD4, KTD5
- cells picking up `meta`: KTD6
- where `meta` typing comes from: KTD7
- where stripes and borders draw: KTD4, KTD5
- fitting the container: KTD8

### Key Technical Decisions

- KTD1. **Client loading reuses server mode's loading.** Today one flag, `serverLoading = server && …` (`src/DataTable.tsx:367`), drives the dimming (`data-loading` on the root), the blocked input, the progress bar (server-only guard at `:1812`), the placeholder rows (only with `fetchRows`, `:1661`) and the "Loading rows" announcement (early return at `:1278`). It becomes one `rowsLoading` flag: the server value in server mode, `!!props.loading` otherwise.
  - **Every gate reads it:** each server-only guard on those paths reads the new flag.
  - **Empty state:** the "no rows" message is suppressed while loading (`:1662`).
  - **Placeholders:** in client mode they show when `loading` is set and `data` is empty. Server mode keeps 0.6's rule (a `fetchRows` grid's first load only), so existing server-mode grids don't change.
  - **In passing:** the error bar's `var(--jdt-background)` (`src/styles/styles.css:1115`, a variable that doesn't exist) becomes `var(--jdt-bg)`.
  Governs R138–R143.
- KTD2. **`footer` and the opt-in frame.**
  - **Props:** `footer?: ReactNode | ((info: DataTableFooterInfo) => ReactNode)`, with `DataTableFooterInfo = { matchingRows: number; totalRows: number | undefined; selectedRows: number; loading: boolean }`. `loading` is the same flag as KTD1's, so a footer can show a dash instead of "0 delegation(s)" under the placeholder rows of a first load. `totalRows` is `data.length` in client mode and `undefined` in server mode, where only the matching total is known.
  - **Frame:** when `footer` is set, a `.jdt-frame` wrapper takes the border and radius that `.jdt-scroll` has today (`styles.css:202-212`). `.jdt-scroll` is borderless inside it, and a `.jdt-footer` bar below it holds the footer on the start side and the `Pager` on the end side, wrapping on narrow widths.
  - **Without `footer`:** the DOM and CSS are exactly 0.6's, with the pager outside the border.
  - **Measurements:** anything that measures `.jdt-scroll` (virtualizer, scroll handlers, bench selectors) keeps measuring `.jdt-scroll`.
  Governs R144, R145.
- KTD3. **`toolbarEnd` slot.**
  - **Prop:** `toolbarEnd?: ReactNode | ((info: DataTableFooterInfo) => ReactNode)`, rendered last in `.jdt-toolbar-end`, after Export CSV.
  - **Without the built-in toolbar:** with `toolbar={false}` and `toolbarEnd` set, the toolbar renders with only the app's controls, so no search.
  - **Wrapping:** a toolbar holding app controls gets a data attribute that lets it wrap. Toolbars without the slot keep 0.6's no-wrap layout.
  Governs R146.
- KTD4. **`striped` as a row attribute.**
  - **Prop:** `striped?: boolean`. The row element gets `data-stripe` when `vr.index % 2 === 1`. `vr.index` is the index within the current page's rows (`src/DataTable.tsx:538`, `:1906-1922`), so stripes restart per page and follow sort and filter.
  - **No `nth-child`:** rows are a virtual window and detail panels are sibling elements. Panels (`.jdt-detail-row`) never get the attribute.
  - **Theme:** a `--jdt-stripe` variable with light and dark defaults, and a `stripe` key in `DataTableTheme`.
  - **Order:** the stripe rule comes before the hover and selected rules, so hover and selection win (same specificity, source order).
  - **Pinned cells and memo:** they already inherit the row background (`styles.css:609-615`). `Cell` gets no new prop for stripes, so its memo is unchanged.
  Governs R147, R149, R150.
- KTD5. **`columnBorders` as cell borders.**
  - **How it draws:** `columnBorders?: boolean` sets `data-column-borders` on the root. Body and header cells then get `border-inline-end: 1px solid var(--jdt-divider)`, except the last column. Cells are `box-sizing: border-box` in a pixel grid, so widths don't move.
  - **Why a border:** focus, the edit cue and the failed state use box-shadow, and the edit flag and pin edge use `::before`/`::after`.
  - **Resize handle:** it sits over the line.
  - **Edges:** the line merges with the pin-edge line at pinned edges, and group headers don't draw a second line.
  Governs R148, R150.
- KTD6. **Custom cells re-render on a new `meta`.** The cause is only the memo comparison in `src/layout/Cell.tsx:34`: the cell's `table` already holds the live options.
  - **The change:** `Cell` takes a `meta` prop (`tableOptions?.meta`). The memo compares it only when the column has a custom `cell` renderer, so default cells never re-render for it.
  - **Speed:** scrolling doesn't change `meta`, so frame cost is unchanged.
  - **Docs:** the custom-cells guide says to keep `meta` stable with `useMemo` and shows live state, such as which row is resending, through `meta`.
  - **Fallback:** if the benchmark in U5 fails, stop and ask before writing anything else for R151. The user then chooses between the docs fallback R151 names and another approach.
  Governs R151.
- KTD7. **Typed `meta` through TanStack's `TableMeta` declaration.**
  - **What the app writes:** `declare module '@tanstack/react-table' { interface TableMeta<TFeatures extends TableFeatures, TData extends RowData> { … } }`. This already types `tableOptions.meta` and `table.options.meta` in cells with no cast and no package change; research checked it with `tsc`.
  - **Docs and tests:** the custom-cells guide documents it, and the type tests cover it.
  - **Not a type parameter on the grid:** column types are invariant in their features type, so that route would rework every public type.
  - **Trade-off:** one meta shape per app; table-specific fields are optional.
  Governs R152.
- KTD8. **The grid stops reporting its column width to its parents.**
  - **The change:** `.jdt-root` becomes a one-column grid, `display: grid; grid-template-columns: minmax(0, 1fr); row-gap: 8px`, in place of today's flex column with an 8 px gap. Its min-content width is then about zero while its max-content width is still the grid's width. Its intrinsic minimum no longer includes the grid's `width: layout.totalWidth` (`src/DataTable.tsx:1832`), so flex rows, flex columns, grid cells and details panels stay their own width, and the grid scrolls sideways inside `.jdt-scroll`.
  - **Content-sized parents** (inline-block, an `auto` grid track, a flex item that doesn't grow) size from max-content, capped at the available space, so they keep the grid's natural width. `contain: inline-size` would collapse them to the root's padding, and a percentage `min-inline-size` cap resolves against zero there, so neither is the first choice. No `width: 100%` either: it overflows when an app adds side margins through `className`.
  - **Order of proof:** U1 proves the grid root against every container case before other units start. `contain: inline-size` is kept only as a fallback for any parent case that still widens.
  - **If none works:** the frameworks guide documents giving the grid a sized parent, and the plan stops to ask (R153).
  Governs R153.
- KTD9. **Control names carry the grid's label.**
  - **Search:** with `aria-label`, the search is "Search <label>". It already has `aria-controls` pointing at the grid (`src/layout/Toolbar.tsx:63-64`).
  - **Columns, Export CSV, Clear all:** they get an `aria-label` that starts with their visible text, e.g. "Columns, Registration Management", so the spoken name contains the visible one. Their popovers' names follow the same pattern. Only the search keeps `aria-controls`; the buttons already point at their own popovers.
  - **Without `aria-label`:** names are as in 0.6.
  - **Pager buttons:** unchanged.
  Governs R154, R155.

### High-Level Technical Design

Directional only; the implementer decides the details.

```text
.jdt-root  (display: grid; columns minmax(0, 1fr); row-gap 8px; data-column-borders?)
├─ .jdt-toolbar   search · built-ins · toolbarEnd   (wraps only with toolbarEnd)
├─ [footer set] .jdt-frame (border + radius)          [no footer] as 0.6:
│    ├─ .jdt-scroll (borderless)                      .jdt-scroll (border + radius)
│    │    └─ rows: .jdt-row[data-stripe?] …           Pager (outside border)
│    └─ .jdt-footer   footer(info) · Pager
loading: rowsLoading = server ? serverLoading : !!loading
         → data-loading, progress bar, placeholders (no rows), input block, "Loading rows"
cells:   memo compares meta only for custom renderers
```

### Assumptions

- Current Chromium, Firefox and Safari size a `minmax(0, 1fr)` grid column as described in KTD8.
- youth-congress keeps one `meta` declaration for all its tables.

### Implementation Constraints

- A grid that sets none of `loading` (client mode), `footer`, `toolbarEnd`, `striped` or `columnBorders`, and has no `aria-label`, renders the same DOM and styles as 0.6. The exceptions are the container fit (R153) and the error bar's background fix in KTD1, which makes a missing colour appear.
- New CSS follows the style-isolation rule in `src/styles/styles.css:1-11`: single `.jdt-` class or attribute selectors, nothing reaching host content in the slots.
- No new dependency.
- Don't add the returned `table` object to any memo or effect dependency that must stay stable across scroll frames: it is new every render.

### Sequencing

U1 first: its fallback decides R153 and whether the plan stops. U2–U6 are independent of each other. U3 and U4 both touch `.jdt-scroll` styles, so whichever lands second rebases its selectors. U7 (docs, changelog, version) comes last.

---

## Implementation Units

### U1. The grid fits its container

**Goal:** A grid never widens its parent, and still keeps its natural width in a parent that sizes to its content.
**Requirements:** R153, AE35.
**Dependencies:** None.
**Files:** `src/styles/styles.css`, `src/layout/fit.browser.test.tsx` (new), `docs/architecture.md`.
**Approach:** Apply KTD8. Prove the one-column grid root in browser tests against every container case before changing anything else; reach for `contain: inline-size` only for a case that still widens.
**Execution note:** Write the container tests first, and watch the flex-row and content-sized cases fail on 0.6's CSS.
**Patterns to follow:** The style-isolation rule; the existing fixed-width host in `test/helpers.tsx`.
**Test scenarios:**
- A 1,400 px-wide grid in a 900 px dashboard layout (a sidebar plus a flex row whose main area holds the grid) keeps the page at 900 px. It scrolls sideways inside `.jdt-scroll`, and the end-pinned column is on screen (AE35).
- The same in a flex column, a CSS grid `1fr` cell and a row details panel.
- An inline-block parent, an `auto` grid track and a flex item without grow give the grid its natural width capped at the available space, not zero.
- The sticky header, pinned columns and a details panel's width behave as in 0.6 inside a fixed-width host.
**Verification:** The new tests pass, and the existing browser suite and fixtures pass unchanged.

### U2. Loading with rows passed in

**Goal:** `loading` works the same with passed-in rows as in server mode.
**Requirements:** R138–R143, AE29.
**Dependencies:** None.
**Files:** `src/DataTable.tsx`, `src/layout/LoadBar.tsx`, `src/types.ts` (doc comment on `loading`), `src/styles/styles.css` (the `--jdt-bg` fix), `src/server/loading.browser.test.tsx` (reference) and `src/layout/clientLoading.browser.test.tsx` (new).
**Approach:** Apply KTD1, turning every server-only gate on the loading paths into the new flag.
**Patterns to follow:** The server-mode loading tests in `src/server/loading.browser.test.tsx`.
**Test scenarios:**
- A server-mode grid without `fetchRows` (app-managed `rowCount` and `loading`) shows no placeholder rows on its first load, as in 0.6.
- With 40 rows passed in, setting `loading` dims them, blocks clicks, shows the progress bar outside `role=grid`, and sets `aria-busy`. Clearing it restores them, and a screen reader hears "Loading rows" then the count (AE29, R139, R142).
- `loading` with `data={[]}` shows the placeholder rows and no "no rows" message (R140).
- While loading, Space on a row doesn't toggle selection, and typing doesn't start an edit (R141).
- Without `loading`, the DOM is 0.6's (R143).
**Verification:** The new and existing loading tests pass.

### U3. Footer and toolbar slot

**Goal:** Apps can put a summary under the rows and controls in the toolbar.
**Requirements:** R144–R146, AE30, AE31.
**Dependencies:** None.
**Files:** `src/DataTable.tsx`, `src/layout/Toolbar.tsx`, `src/layout/Pager.tsx`, `src/types.ts`, `src/index.ts`, `src/styles/styles.css`, `src/layout/slots.browser.test.tsx` (new), `test/types.test-d.ts`.
**Approach:** Apply KTD2 and KTD3. Compute `DataTableFooterInfo` from the counts the toolbar already receives (`filteredCount`, `totalRows`, `selectedCount`).
**Patterns to follow:** How the toolbar receives counts today; the pager's wrapping CSS (`styles.css:844-855`).
**Test scenarios:**
- A function footer shows "12 delegation(s) · 85 delegate(s)" from `info`. Searching updates it to the matching count (AE30).
- With `paginated`, the footer and pager share one bar inside the frame's border. At 390 px they wrap without overlap, at every density (R145).
- Without `footer`, the DOM matches 0.6, with the border on `.jdt-scroll` and the pager outside it.
- In server mode, `info.totalRows` is `undefined` and `matchingRows` is the server total.
- During a first load with placeholder rows, a function footer gets `info.loading === true`.
- `toolbarEnd` controls come after Export CSV, and Tab reaches them in order (AE31).
- With `toolbar={false}` and `toolbarEnd`, the toolbar shows only the app's controls.
- The new props type-check, including the function forms.
**Verification:** The new tests and type tests pass.

### U4. Striped rows and column borders

**Goal:** Opt-in stripes and column lines that hold up with every other visual state.
**Requirements:** R147–R150, AE32, AE33.
**Dependencies:** None.
**Files:** `src/DataTable.tsx`, `src/layout/HeaderCell.tsx`, `src/styles/styles.css`, `src/types.ts`, `src/layout/stripes.browser.test.tsx` (new), `fixtures/` (a striped, bordered grid with a footer in each host app).
**Approach:** Apply KTD4 and KTD5.
**Patterns to follow:** The existing theme-key-to-variable mapping in `src/DataTable.tsx` and the light and dark defaults in `styles.css`.
**Test scenarios:**
- Rows 1, 3, 5 on a page carry `data-stripe` and get `--jdt-stripe`. Page 2 starts unstriped again. Sorting re-stripes.
- Expanding row 3's details leaves row 4 striped, and the panel has no stripe (AE32).
- Hover and selection on a striped row show their own colours. Keyboard focus, edited, saving and failed cells keep their marks, in light and dark mode and at every density (R150).
- With the first column pinned, the stripe continues under the pinned cell while scrolling sideways.
- With column borders, every header and body line is at the same x while scrolling sideways and while resizing. There's no double line at the pin edge or at group headers, and none after the last column (AE33).
- `theme={{ stripe: '#eef' }}` sets `--jdt-stripe` (R149).
- Neither prop set gives the same DOM and styles as 0.6.
**Verification:** The new tests pass, and the fixtures show the grid the same in plain React, Tailwind 4 and Mantine 7.

### U5. Cells and `meta`

**Goal:** Custom cells show a new `meta` without slowing scrolling, and read it typed.
**Requirements:** R151, R152, AE34.
**Dependencies:** None.
**Files:** `src/layout/Cell.tsx`, `src/DataTable.tsx`, `src/layout/meta.browser.test.tsx` (new), `test/types.test-d.ts`, `bench/meta.bench.ts` (new, or a variant in `bench/scroll.bench.ts`), `bench/scroll-page.tsx`.
**Approach:** Apply KTD6 and KTD7.
**Execution note:** Write the stale-meta test first and watch it fail on 0.6.
**Test scenarios:**
- A custom cell shows a spinner when `meta.resendingId` equals its row id. Changing `meta` moves the spinner to the new row without a remount, and no React context is involved (AE34).
- Changing `meta` doesn't re-render default (non-custom) cells, counted with a render probe.
- A `TableMeta` declaration in the type test makes `table.options.meta.resendingId` typed in a cell with no cast. A wrong field is a type error.
- Bench: scrolling 100,000 rows while `meta` changes every 300 ms keeps every frame within the existing 50 ms gate. The bench page's meta variant swaps several columns for custom `cell` renderers that read `table.options.meta` (e.g. a per-row flag compared to `meta.resendingId`), so each change re-renders every visible custom cell during the wheel loop. Stripes and borders on, with `meta` stable, also stays within it.
**Verification:** The new tests, type tests and bench pass. If the bench fails, stop and ask (KTD6).

### U6. Control names

**Goal:** Two grids on one page never share a control name.
**Requirements:** R154, R155, AE36.
**Dependencies:** None.
**Files:** `src/layout/Toolbar.tsx`, `src/layout/ColumnsChooser.tsx`, `src/DataTable.tsx` (passing the label, popover names), `src/layout/names.browser.test.tsx` (new).
**Approach:** Apply KTD9.
**Test scenarios:**
- A grid labelled "Registration Management" with a nested grid labelled "Delegates" in a panel has search boxes "Search Registration Management" and "Search Delegates", each with `aria-controls` pointing at its own grid. `getByRole('searchbox', { name })` finds each without `.first()` (AE36).
- Columns, Export CSV and Clear all, and their popovers, are named "<visible text>, <label>" and are unique between the two grids. Their visible text is unchanged.
- Without `aria-label`, every name is as in 0.6.
- The axe check passes on the two-grid page.
**Verification:** The new tests and the existing toolbar tests pass.

### U7. Docs, changelog and version

**Goal:** Every new option is documented with live examples, and the package says 0.7.0.
**Requirements:** R156–R160.
**Dependencies:** U1–U6.
**Files:**
- `website/src/content/docs/reference/datatable.md`, `css-variables.md`, `types.md`
- `website/src/content/docs/guides/theming.mdx`, `custom-cells.mdx`, `pagination.mdx`, `server-mode.mdx`
- `website/src/content/docs/getting-started/installation.md`, `frameworks.md`
- `website/src/content/docs/roadmap.md`, `website/src/examples/` (new demos)
- `CHANGELOG.md` (new), `README.md`, `docs/architecture.md`, `package.json`, `package-lock.json`
**Approach:**
- **Reference and guides:** document each option where its neighbours are. Add live demos to the theming guide (stripes and borders), custom-cells (live meta), pagination (footer with pager) and server-mode (client loading beside server loading).
- **Installation:** add the TanStack v8-first install note.
- **Pagination guide:** remove "planned for 0.5" and link the server mode guide.
- **Changelog:** start it at 0.7.0, with one line for each of 0.1–0.6.
- **Roadmap:** add 0.7, and list the trial findings left for later.
- **Version:** bump to 0.7.0.
**Test scenarios:** Test expectation: none -- docs and version only; covered by the docs build.
**Verification:** `cd website && npm run check && npx astro build` passes, and every new demo renders.

---

## Verification Contract

| Gate | Command | Proves | Units |
|---|---|---|---|
| Types | `npm run typecheck` | New props, `DataTableFooterInfo`, the theme key; a `TableMeta` declaration types meta in cells | U3, U4, U5 |
| Unit | `npm test` | Existing unit and type tests | all |
| Browser | `npm run build && npx vitest run --project browser` | Container fit, client loading, slots, stripes and borders, meta, names, and 0.6 DOM without the new options | U1–U6 |
| Fixtures | `npm run test:fixtures` | A striped, bordered grid with a footer looks the same in plain React, Tailwind 4 and Mantine 7, with no style leaks | U1, U3, U4 |
| Performance | `npm run bench` | Existing gates unchanged; scrolling with stripes and borders on, and with `meta` changing, within the 50 ms frame gate | U4, U5 |
| Docs | `cd website && npm run check && npx astro build` | Reference, guides, demos and changelog build | U7 |

---

## Definition of Done

- Every gate in the Verification Contract passes. A scroll benchmark that misses on this machine must miss the same way on the 0.6 base when the two are run alternately, as in 0.6.
- Every R-ID (R138–R160) and AE-ID (AE29–AE36) is covered by at least one unit's test scenarios or verification.
- A grid that sets none of the new options, with no `aria-label`, renders and behaves as in 0.6, apart from fitting its container (R153) and the error bar's background (KTD1).
- No abandoned experiments, dead code or debug output remain in the diff.
- The `v0.7.0` tag is not pushed until the user says so, and youth-congress is not changed.
