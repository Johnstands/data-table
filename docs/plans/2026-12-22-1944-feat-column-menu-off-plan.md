---
title: Column menu off (0.8) - Plan
type: feat
date: 2026-12-22
topic: column-menu-off
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-plan-bootstrap
execution: code
builds_on: docs/plans/2026-12-22-1325-feat-host-app-fit-plan.md
---

# Column menu off (0.8) - Plan

## Goal Capsule

- **Objective:** An app can switch off the ⋮ column menu for the whole grid or for single columns, without losing sorting, filtering, or resizing and moving columns by dragging.
- **Means:** Release 0.8 of `@jxyeverfight/data-table`: a `columnMenu` prop, a `meta.menu` column option, tests and docs.
- **Product authority:** The user, as the package's author.
- **Open blockers:** None.
- **Stop conditions:** Stop and ask if a grid that sets neither option would render or behave differently from 0.7.
- **Execution profile:** One feature branch and PR into `main`, with the 0.8.0 version in its last commit. The `v0.8.0` tag is pushed only when the user says so.
- **Who ships:** The implementer opens the PR; the user merges and decides when to release.

---

## Product Contract

### Summary

Every header has a ⋮ menu (sort, pin, move, resize, hide, reset). Some tables don't want it: a short fixed list, or a screen where columns shouldn't be rearranged. 0.8 adds a grid-wide switch and a per-column override. Turning the menu off removes only the menu; every other column interaction keeps following its own option.

### Key Decisions

- **Menu off removes only the menu** (session-settled: user chose "Leave them, document it" in the brainstorm). Dragging to move and resize keep following `enableColumnReordering`, `meta.reorderable`, `enableColumnResizing` and `meta.resizable`. The docs say keyboard users then can't pin, move or resize that column, and how to fix the column for everyone.
- **A column overrides the grid either way** (session-settled: stated in the request). `meta.menu: true` keeps a column's menu under `columnMenu={false}`, and `meta.menu: false` removes it under the default.
- **No other reset entry point** (session-settled: confirmed in the planning synthesis). Reset columns stays in the ⋮ menu only; with the menu off everywhere, apps reset through the controlled column state, and the Column tools guide says so.

### Requirements

- R161. `DataTable` takes `columnMenu?: boolean`, default `true`. With `false`, no header shows the ⋮ button.
- R162. Column `meta` takes `menu?: boolean`. When set, it decides that column's menu regardless of `columnMenu`; when unset, the column follows `columnMenu`.
- R163. Built-in columns (selection checkbox, row-details chevron) never have a menu, as today, whatever the options say.
- R164. With the menu off for a column, its ⋮ button is not rendered, so it is out of the tab order and the accessibility tree.
- R165. With the menu off for a column, Shift+F10 and the context-menu key on its header do nothing.
- R166. With the menu off for a column, clicking its header and Enter / Shift+Enter still sort; its filter button and Alt+Down still open the filter; dragging its edge resizes when `meta.resizable` and `enableColumnResizing` allow; dragging the header moves it when `meta.reorderable` and `enableColumnReordering` allow; the toolbar's Columns button still hides and shows it.
- R167. A grid that sets neither option renders and behaves exactly as in 0.7.
- R168. The DataTable reference, the column `meta` reference, the Column tools and Keyboard guides and the CHANGELOG describe the options. The Column tools guide says what keyboard users lose with the menu off (pin, move, resize) and that Reset columns is then only reachable through the app's controlled column state.
- R169. The package version is 0.8.0.

### Acceptance Examples

- AE37. **Covers R161, R164.** With `columnMenu={false}`, no header has a button named "<column> column menu", and Tab never lands on one.
- AE38. **Covers R162.** With `columnMenu={false}` and `meta.menu: true` on Name, only Name has a ⋮ button and it opens. With the default and `meta.menu: false` on Fee, every header but Fee has one.
- AE39. **Covers R165, R166.** On a header with the menu off, Shift+F10 opens nothing and focus stays on the header; Enter sorts the column; Alt+Down opens its filter.
- AE40. **Covers R167.** A grid with neither option has a ⋮ button on every data column, and Shift+F10 opens the menu, as in 0.7.

### Scope Boundaries

- No new keyboard shortcuts for move, pin or resize.
- No reset button outside the ⋮ menu.
- No per-item control over the menu's contents (e.g. hiding only Pin).

---

## Planning Contract

Product Contract preservation: written in this run from the brainstorm chat result (no requirements-only file existed).

### Key Technical Decisions

- KTD1. **One helper decides "menu on?"** for a column: a `hasMenu(column)` closure in the DataTable component beside `canResize` / `canReorder` (`src/DataTable.tsx` ~1348), computing `!isBuiltInColumn(column.id) && (metaOf(column)?.menu ?? columnMenu)`, with `columnMenu` destructured with a default of `true`. `isBuiltInColumn` stays where it is (`src/details/expanded.ts`).
- KTD2. **The button and the keys use the same helper.** `showMenu` on `HeaderCell` (`src/DataTable.tsx` ~1912) and `onOpenMenu` (~1066, reached from Shift+F10 / ContextMenu in `src/a11y/useFocusController.ts` ~264) both call it, so they can't drift. No change to `useFocusController` itself.
- KTD3. **`HeaderCell` is unchanged.** It already renders the ⋮ button only when `showMenu` is true and keeps the filter button when `canFilter`.
- KTD4. **Types:** `columnMenu?: boolean` on `DataTableProps` (in `src/types.ts`, next to `enableColumnReordering`), `menu?: boolean` on `DataTableColumnMeta` (`src/engine/columnMeta.ts`), each with a doc comment.

### Implementation Constraints

- Keep the header markup identical when the menu is on (R167).
- Never run prettier; follow the existing file style.

---

## Implementation Units

### U1. Options, helper and wiring

- **Goal:** R161–R167.
- **Files:** `src/types.ts`, `src/engine/columnMeta.ts`, `src/DataTable.tsx`; new `src/layout/columnMenu.browser.test.tsx`; `test/helpers.tsx`, `src/columns.browser.test.tsx` (helper move only); `test/types.test-d.ts`.
- **Approach:** Add the two options (KTD4), the helper (KTD1), and use it for `showMenu` and in `onOpenMenu` (KTD2), where `onOpenMenu` calls it with `table.getColumn(colId)`. Move the `pointer()` helper from `src/columns.browser.test.tsx` into `test/helpers.tsx` so both files share it.
- **Test scenarios:**
  - AE37: `columnMenu={false}` → no "column menu" buttons; tabbing through the grid never focuses one.
  - AE38: both override directions.
  - AE39: Shift+F10 and ContextMenu on a menu-off header open no `role=menu`, focus stays on the header; Enter sorts; Alt+Down opens the filter; the filter button opens the filter.
  - Resize handle still present with the menu off and `meta.resizable` unset; absent with `meta.resizable: false`. Dragging a menu-off column's header with pointerdown / pointermove / pointerup (as in "reorders a column by dragging its header" in `src/columns.browser.test.tsx`) changes the header order when reordering is allowed.
  - AE40: default grid unchanged.
  - Built-in columns: with `meta.menu: true` impossible to set on them; with selection on and `columnMenu` default, the checkbox header still has no ⋮.
  - Type test: `meta.menu` accepts boolean, rejects a string; `columnMenu` accepts boolean.
- **Verification:** the new browser file passes; `tsc --noEmit`; `npm test`.

### U2. Accessibility check

- **Goal:** R164.
- **Files:** `src/a11y/axe.browser.test.tsx`.
- **Approach:** Add an axe run on a grid with `columnMenu={false}` and filters on, matching the existing axe cases.
- **Verification:** the axe file passes.

### U3. Docs, changelog and version

- **Goal:** R168, R169.
- **Files:** `website/src/content/docs/reference/datatable.md`, `website/src/content/docs/reference/column-meta.md`, `website/src/content/docs/guides/column-tools.mdx`, `website/src/content/docs/guides/keyboard.md*`, `CHANGELOG.md`, `README.md` (column options table, if it lists `resizable`/`reorderable`), `package.json`, `package-lock.json`.
- **Approach:**
  - DataTable reference: `columnMenu` row beside `enableColumnReordering`.
  - Column meta reference: `menu` row.
  - Column tools guide: a short "Turning the menu off" section with an example, what keyboard users lose, the `meta.reorderable` / `meta.resizable` advice, and the reset note. Add `columnMenu` and `meta.menu` to its "Options used here" table.
  - Keyboard guide: the Shift+F10 row says "when the column has a menu".
  - CHANGELOG 0.8.0 entry; roadmap line if the roadmap lists shipped releases.
  - Version 0.8.0 via `npm version 0.8.0 --no-git-tag-version`.
- **Verification:** `npm run check` and `astro build` in `website/` succeed.

---

## Verification Contract

- `npx tsc --noEmit -p .` clean; `npm test` passes with no type errors.
- `npm run test:browser` passes (known timing flakes rerun alone, as before).
- `npm run test:fixtures` passes.
- Website `npm run check` 0 errors and `astro build` succeeds.
- CI passes on the PR.

## Definition of Done

- R161–R169 met and AE37–AE40 covered by tests.
- One PR into `main` with the 0.8.0 version; not merged until the user says so.
- No `v0.8.0` tag until the user says so.
- Public wording (PR, docs, changelog) is general-purpose and names no app the grid is used in.
