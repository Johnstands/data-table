---
title: Motion - Plan
type: feat
date: 2026-12-21
topic: motion
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-brainstorm
execution: code
builds_on: docs/plans/2026-12-21-1724-feat-server-mode-plan.md
---

# Motion - Plan

## Goal Capsule

- **Objective:** People using the grid feel it respond the moment they act: menus open, row details unfold and saves confirm with short, calm motion. The motion is never slow or showy enough to irritate.
- **Means:** Optional motion in release 0.6 of `@jxyeverfight/data-table`, off unless an app turns it on.
- **Product authority:** The user, as the package's author and the developer of every app that uses it.
- **Open blockers:** None.
- **Stop conditions:** Stop and ask if a requirement can't be met without changing how a grid with motion off looks, behaves or benchmarks (R136), or if a motion would delay a click, key press or focus move (R131, R133).
- **Execution profile:** One feature branch and PR.
- **Who ships:** The implementer opens the PR; the user merges and decides when to release.

---

## Product Contract

### Summary

Release 0.6 adds optional motion for three kinds of moment.
Menus and popovers fade in quickly, row-details panels grow open so the rows below visibly slide, and small changes such as a sort, a tick or a save get a brief acknowledgement.
Motion is off by default, follows the operating system's reduced-motion setting, and never slows input.

### Problem Frame

Every state change in the grid is instant and abrupt today.
Menus and popovers pop into place, a row-details panel snaps open and pushes the rows below without warning, and a saved cell gives no visible confirmation.
The grid is fast, but sudden jumps can make it feel less responsive than it is and make it easy to lose track of what changed.
The only motion today is the row-details chevron turning, rows dimming while a server page loads, a pulse while a cell saves, and the loading progress bar.

### Key Decisions

- **Three kinds of moment, nothing else.** Menus and popovers, row details opening and closing, and short feedback on changes get motion. Rows sliding to new places on sort or filter is left out. Governs R127–R130. (session-settled: user-directed — chosen over also animating rows moving on sort and filter)
- **Off by default.** An app turns motion on with one setting; without it the grid behaves exactly as in 0.5. Governs R124, R125, R136. (session-settled: user-directed — chosen over on by default with an off switch, and over following only the operating system setting)
- **Snappy menus, smoother panels.** Menus, popovers and feedback use a quick style of about 90–140 ms with a fade and a tiny scale. Row-details panels use a gentler style of about 200–260 ms so the rows below are easy to follow. Chosen from a live sketch of three styles. Governs R127–R130. (session-settled: user-directed — chosen over snappy everywhere, smooth everywhere, and motion on feedback only)

---

<!-- ce-section: work-relationships -->
### How This Work Fits Together

This plan covers **motion**, release 0.6.
It touches surfaces from earlier releases: column menus and filter popovers (0.1–0.2), the edit Save bar, cell saving and the export menu (0.3), row details (0.4), and the loading bar and page fetches in server mode (0.5).
The appearance settings from 0.1 (`density`, `radius`, colors as CSS variables) are where the new setting sits.

- **Rows moving on sort or filter**: left out of this plan by choice; nothing here should prevent adding it later.

---

### Requirements

Numbering continues from the server mode plan's R102–R123.

**Turning it on**
- R124. Motion is off unless the app turns it on with one setting on the grid. That setting covers every motion in this plan; there is no per-moment switch.
- R125. When the operating system asks for reduced motion, the grid shows no motion from this plan even if the app turned it on.
- R126. The app can make all motion faster or slower through a single speed setting in the same way it sets the grid's colors, without changing which moments animate.

**Menus and popovers**
- R127. With motion on, the column menu, filter popovers, the export menu and the edit Save bar fade in with a slight scale in about 90–140 ms with a quick ease-out, and fade out the same way when they close.

**Row details**
- R128. With motion on, a row-details panel grows from closed to its height in about 200–260 ms with a gentle ease, and shrinks the same way when it closes. The rows below move with it instead of jumping.

**Feedback on changes**
- R129. With motion on, these get a short acknowledgement in the quick style: the sort arrow turns when a column's sort flips, a selection checkbox ticks, and a cell whose edit saved briefly flashes.
- R130. With motion on, in server mode, the rows of a newly arrived page fade in briefly instead of replacing the old rows in one frame.

**Never in the way**
- R131. A click, key press or touch during any motion acts at once, as it would with motion off. Keyboard focus moves immediately; it does not wait for a motion to finish.
- R132. Escape closes a menu or popover at once. A menu opened again while it is closing reverses smoothly instead of starting over or flickering.
- R133. No motion delays the visible result of what the user did. The final state is reached within the stated time, and the grid's speed targets for actions such as opening an editor or expanding a row still hold.
- R134. Nothing animates while the user scrolls, and scrolling 100,000 rows with motion on is as smooth as with motion off.
- R135. Screen readers announce the same things at the same moments as with motion off.

**Unchanged**
- R136. With motion off, the grid looks, behaves and benchmarks as in 0.5.
- R137. The motions that exist today (the chevron turning, rows dimming while a server page loads, the pulse while a cell saves, the loading progress bar) stay as they are and do not depend on the new setting.

---

### Acceptance Examples

- AE23. **Covers R124, R127, R136.** An app that doesn't set the new option sees its column menu appear in a single frame, exactly as in 0.5. The same app with motion turned on sees the menu fade in and be fully usable within about 140 ms.
- AE24. **Covers R125.** On a computer set to reduce motion, a grid with motion turned on opens menus and row details instantly.
- AE25. **Covers R128, R131.** A user expands a delegation's row details and, before the panel has finished opening, presses Arrow Down. Focus lands on the panel at once, and the panel finishes opening around it.
- AE26. **Covers R132.** A user opens a column menu, presses Escape and opens it again quickly. The menu closes on Escape at once and the second open neither flickers nor waits for the first close to finish.
- AE27. **Covers R129, R135.** With motion on, a user edits a fee and presses Enter. The cell flashes once as the save lands, and a screen reader hears the same announcement as with motion off.
- AE28. **Covers R130, R134.** With motion on in server mode, page 2's rows fade in when they arrive. While the user scrolls those rows, nothing animates.

---

### Success Criteria

- With motion on, people notice the grid responding to what they do, and nobody waits for an animation to finish before their next action.
- With motion off, which is the default, nothing about the grid changes, including its benchmarks.
- The docs demos let a reader turn motion on and off and see each of the three kinds of moment.

---

### Scope Boundaries

**Not part of this plan**
- Rows sliding to their new places when sort or a filter changes.
- Transitions when scrolling or when changing page in the browser (not server mode).
- Animated column resize, move, pin or hide.
- Separate switches for each kind of motion.
- Any change to today's chevron turn, loading dim, save pulse or progress bar.

---

### Outstanding Questions

**Deferred to Planning**
- The name and shape of the setting that turns motion on, and of the speed setting.
- How a closing menu or panel stays visible for its exit motion without delaying the next interaction.
- How row-details growth fits the variable row heights from 0.4 without rows overlapping.
- How "fade in" for a new server page avoids also animating rows that are only being re-rendered or scrolled into view.

**For the user**
- Which real youth-congress screen tries the grid first; motion can be judged there once that screen exists.

---

## Planning Contract

Product Contract preservation: Product Contract unchanged. The planning-time refinements the user confirmed in the planning synthesis are KTD1–KTD8. They resolve the open questions deferred to planning: KTD1 (names and shape of the switch and speed setting), KTD3 (how a closing menu stays visible without blocking input), KTD4 (how row-details growth fits variable row heights) and KTD5 (how a new server page fades in without animating scrolled rows).

### Key Technical Decisions

- KTD1. **One switch, resolved once.** A `motion?: boolean` prop (default `false`) sits next to `density` and `radius`. A `useReducedMotion` hook reads `matchMedia('(prefers-reduced-motion: reduce)')` through `useSyncExternalStore`, so a change to the OS setting applies without a reload. Motion is on only when the prop is true and reduced motion is off; the grid root then carries `data-motion`. Every new CSS rule is scoped under `[data-motion]`, and every new script-driven animation checks the same resolved flag, so a grid without it takes exactly the 0.5 path. Speed is `theme.motionScale` (a number, default 1), written to `--jdt-motion-scale` like the other theme values; every new duration is a base time multiplied by it. The speed applies to the motions this plan adds; the existing motions R137 names keep their own timings (KTD8), which is how R126's "all motion" and R137 read together. Governs R124, R125, R126, R136.
- KTD2. **Base timings.** Quick style (menus, popovers, the edit Save bar, feedback): 120 ms, ease-out (`cubic-bezier(0.2, 0, 0, 1)`), fade plus scale from 0.97. Panel style (row details): 240 ms, ease-in-out. Menus, popovers and the sort turn sit inside the ranges R127 and R129 fix. The saved-cell flash is a highlight that appears at once and fades over 450 ms, exactly as in the live sketch's quick style, which the user chose; its appearance is instant and only the fade-out is long. The flash is a `::after` overlay on the cell in the accent color, animating opacity from about 0.35 to 0, so it stays on theme in every host app and touches only opacity. Governs R127, R128, R129.
- KTD3. **Menus enter with CSS and leave through a short closing state.** Every menu and popover already opens through one host (`src/filtering/FilterMenu.tsx`, a native popover). Entering uses `@starting-style` on `:popover-open`, so no script runs on open. Closing keeps the last menu mounted for one quick duration with `data-closing`, `inert` and `pointer-events: none`, then unmounts it. Focus returns to the header cell or button at once, and Escape is handled before the closing state starts, so it never waits (R131, R132). Opening the same menu again while it closes clears `data-closing` on the same element, so the CSS transition reverses from where it is. Opening a different menu unmounts the closing one at once. A CSS-only exit is not enough here: React unmounts the menu as soon as it closes, so there is nothing left on screen to transition. The presence state keeps the closing menu's last `menu` value and an anchor getter built from it, so the FilterMenu layout effect (which depends on `getAnchor`) does not rerun and its cleanup does not call `hidePopover()` early. FilterMenu calls `hidePopover()` only when it finally unmounts, never while `data-closing` is set, and a reopen of the same menu passes the same getter, so `showPopover()` and `@starting-style` do not restart from opacity 0. The edit Save bar in `src/layout/Toolbar.tsx` uses the same enter and closing pattern. In browsers without `@starting-style`, menus open without the fade. Governs R127, R131, R132.
- KTD4. **Row details: final layout at once, motion is visual only.** The virtualizer gets the panel's real height in the same commit as without motion, as today (`useDetailSizes`). Rows, focus, `aria-rowindex` and scroll position are correct immediately, and an expand still costs one render (R131, R133, AE25).
  - **Opening:** the panel is revealed with a `clip-path` inset animation from the top edge. Each row currently rendered below it gets a Web Animations translate from minus the panel's height to 0, with `composite: 'add'` so it adds to the row's own positioning transform. Only rendered elements take part, so the cost does not depend on row count.
  - **What slides:** every rendered `.jdt-row` and every rendered, visible `.jdt-detail-row` below the toggled panel, so other open panels stay aligned with their rows.
  - **No blank strip:** for the panel duration, the rendered row range is extended through the existing range extractor, so every row whose final start minus the panel height falls inside the viewport is rendered and slid. Otherwise a panel taller than the 8-row overscan would leave an empty strip at the bottom at the start of the slide.
  - **Closing:** today a collapsed panel unmounts: `detailSizes.keep` drops ids that are no longer open, `shownPanels` needs the row to be open to give it a position, and the layout effect calls `detailSizes.forget`, which deletes its measured height. So a per-panel "closing until" entry, created at the moment of collapse, records the panel's last top offset and measured height before `forget` runs and keeps the id in the kept list. Until it ends, the panel renders at that recorded offset, `aria-hidden` and `inert`, and clips closed, while the rows below slide up from plus its height over it (they paint above it). When the entry ends, the panel unmounts exactly as a collapse does today.
  - **Toggling again mid-motion:** expanding a closing panel clears its closing entry, cancels its running animations and starts the opening reveal from the current clip and row offsets; collapsing an opening panel does the same in reverse. No two slides for the same panel run at once.
  - **Expand all opens instantly.** Only single toggles animate; Expand all and Collapse all change the layout with no reveal or slide, so their speed is unchanged. (session-settled: user-approved — chosen over animating only the panels on screen, after the document review raised R128's "rows below move" against Expand all)
  - **Unaffected:** keep-alive, measuring and the 0.4 variable-height logic.
  Governs R128, R131, R133.
- KTD5. **Feedback fires on change, never on mount.** Every feedback motion starts from a user action or a state transition, never from an element mounting. So rows and header cells that the virtualizers mount while scrolling never replay one (R134).
  - **Sort arrow:** today's `ArrowIcon` markup stays as it is, so the motion-off header is unchanged (R136). With motion on, `HeaderCell` starts a short Web Animation on the arrow when the direction it renders changes from one value to the other (a half-turn into the new arrow), never when an arrow first appears.
  - **Checkbox:** a quick scale pulse started from the selection toggle handler (click or Space), not from `:checked`.
  - **Saved cell:** `src/layout/Cell.tsx` keeps the edit's previous status in a ref and flashes when the previous status was `saving` and the edit is now either `saved` or gone, with the row still present. (`useEditing` drops an edit whose value is already in the data, so `saving` can go straight to no edit.) The flash is a Web Animation started from that change, so it runs to its end even if the saved edit is pruned a render later. A cell mounted with `saved` does not flash, and the flash starts only after the saving pulse has ended.
  - **New server page:** a counter rises when a reply is applied: inside `useServerRows` when the app passes `fetchRows`, and in `DataTable` when a controlled server-mode grid's `loading` goes from true to false with no load error. When it rises, the body fades from the dimmed level (0.55) to full opacity in the quick style, keyed to the reply, not to rows mounting. Under `[data-motion]` this fade takes the place of the dim's 120 ms return, so the two never compete for the body's opacity and the page never gets darker than the dim. The dim itself, and its return with motion off, stay as they are (R137).
  Governs R129, R130, R134, R137.
- KTD6. **Scrolling ends motion.** The first user scroll event on the grid's scroll container finishes every running grid animation at once: `root.getAnimations({ subtree: true })`, which covers both script-started animations and CSS transitions, each finished with `Animation.finish()`, and clears any closing panel or menu. New motions do not start while a scroll is in progress, for 100 ms after the last scroll event. Only the user's scrolling counts: the grid's own `scrollTop` writes (the reset to the top on a page change, and `scrollRowIntoView` when focus moves) set a flag before writing, and the next scroll event clears it without finishing anything. So Arrow Down into a half-visible panel (AE25) and a page fade arriving just after a page change both run. Governs R134.
- KTD7. **Announcements do not move.** No live-region or focus change is delayed until a motion ends. Every announcement is made where it is made in 0.5. Governs R135.
- KTD8. **Today's motions are untouched.** The chevron's 120 ms turn, the loading dim, the saving pulse, the progress bar and their reduced-motion rules keep their current selectors, timings and `@media (prefers-reduced-motion)` blocks. They do not read `--jdt-motion-scale` or `data-motion`. Governs R137.

### High-Level Technical Design

Directional only; the implementer decides the details.

```text
motion prop ─┐
             ├─► motionOn = motion && !reducedMotion ──► root[data-motion], --jdt-motion-scale
OS setting ──┘                │
                              ▼
menus (FilterMenu)   open: @starting-style on :popover-open
                     close: keep mounted 120ms×scale, data-closing + inert; focus returns now
row details          layout: final heights now (as 0.5)
                     visual: panel clip-path reveal; rendered rows below translate (composite add)
                     close: hide delayed 240ms×scale, inert + aria-hidden meanwhile
feedback             sort arrow: rotation transition │ checkbox: pulse from toggle handler
                     saved cell: saving→saved only    │ server page: on reply counter
scroll event ──► finish all running grid animations; no new ones until 100ms idle
```

### Assumptions

- Chromium, Firefox and Safari in current versions support Web Animations with `composite: 'add'` and `clip-path` inset animations. `@starting-style` is missing only in older Firefox, where menus open without the fade.
- Rows below a panel are positioned with `transform: translateY(...)` in `src/DataTable.tsx`. An added translate composes with it, so no row's own style changes during the slide.

### Implementation Constraints

- With motion off, no new listener, effect, observer or per-row work runs on load, sort, filter, scroll or expand (R136). The scroll listener from KTD6 is attached only while motion is on.
- New animations touch only `transform`, `opacity` and `clip-path`, never layout properties, so no motion forces a layout.
- New CSS lives under `[data-motion]` in `src/styles/styles.css` and follows the `.jdt-` prefix rule.
- No animation library is added.

### Sequencing

U1 first: every later unit reads its resolved flag and duration helper. U2, U3 and U4 are independent of each other. U5 (benchmarks) needs U3 and U4, and U6 (docs) comes last.

---

## Implementation Units

### U1. The switch, reduced motion and speed

**Goal:** One resolved motion flag and duration source for the whole grid.
**Requirements:** R124, R125, R126, R136, AE23 (off half), AE24.
**Dependencies:** None.
**Files:** `src/motion/useReducedMotion.ts` (new), `src/motion/motion.ts` (new: the duration helper reading `--jdt-motion-scale`, and the scroll handler that finishes the root's animations per KTD6), `src/DataTable.tsx`, `src/types.ts`, `src/index.ts`, `src/styles/styles.css`, `src/motion/motion.browser.test.tsx` (new), `test/types.test-d.ts`.
**Approach:** Add the `motion` prop and `theme.motionScale` (KTD1). Resolve the flag once in `DataTable` and set `data-motion` on the root only when it is on. Attach the scroll listener that finishes animations only while motion is on.
**Execution note:** Write the motion-off test first. It records the grid's DOM after opening a menu and expanding a row, with `motion` unset, and must stay identical through every later unit.
**Patterns to follow:** How `density` and `radius` reach the root attributes and how theme values become CSS variables in `src/DataTable.tsx`.
**Test scenarios:**
- With `motion` unset, the root has no `data-motion`, and after opening a menu and expanding a row `document.getAnimations()` holds nothing except the chevron's existing transform transition (KTD8) (R136, AE23).
- With `motion` on and `matchMedia` reporting reduced motion, there is no `data-motion` and no animation runs. Switching the stubbed setting off at runtime adds `data-motion` without a remount (R125, AE24).
- `theme={{ motionScale: 2 }}` sets `--jdt-motion-scale: 2`, and the duration helper returns twice the base (R126).
- The new prop and theme key type-check, and unknown values are rejected.
**Verification:** The motion-off browser test and the type tests pass.

### U2. Menus, popovers and the edit Save bar

**Goal:** Quick fade and scale in and out, never in the way.
**Requirements:** R127, R131, R132, R135, AE23 (on half), AE26.
**Dependencies:** U1.
**Files:** `src/filtering/FilterMenu.tsx`, `src/DataTable.tsx` (the menu state gains the closing entry), `src/layout/Toolbar.tsx`, `src/styles/styles.css`, `src/motion/menus.browser.test.tsx` (new).
**Approach:** As KTD3. The closing copy is the same React element, kept by a small presence state next to the existing `menu` state. It is removed on `transitionend` or after the duration, whichever comes first.
**Test scenarios:**
- With motion on, opening a column menu starts a transition on the popover, and it is fully opaque and clickable within the quick duration (AE23).
- Escape closes the menu: focus is back on the header cell in the same task, the closing copy is `inert`, and a key press during the exit goes to the grid, not the menu (R131, R132).
- Opening the same menu again during its exit reuses the element, with no second element and no flash to opacity 0 (AE26).
- Opening a different menu during an exit removes the closing one at once.
- The edit Save bar fades in when the first edit is held and out after Save, and its buttons work during the fade.
- Live-region announcements for filter changes are made at the same point with motion on and off (R135).
**Verification:** `npx vitest run --project browser src/motion` passes, and the existing menu, filter and export browser tests pass unchanged.

### U3. Row details

**Goal:** Panels unfold and fold, and the rows below follow, with the layout already final.
**Requirements:** R128, R131, R133, R134, AE25.
**Dependencies:** U1.
**Files:** `src/details/DetailPanel.tsx`, `src/DataTable.tsx`, `src/motion/rowSlide.ts` (new), `src/styles/styles.css`, `src/motion/details.browser.test.tsx` (new).
**Approach:** As KTD4. `rowSlide` takes the panel's height and the rendered rows and visible panels below it and starts one composite-add translate per element; KTD6 finds them through `getAnimations`, so nothing registers them. Delaying the unmount is the per-panel "closing until" entry from KTD4, which records the last offset and height and keeps the id in `detailSizes.keep`'s list. While it is set, the panel renders with `inert` and `aria-hidden` at that recorded position.
**Test scenarios:**
- With motion on, expanding a row runs a `clip-path` animation on the panel and one translate on each rendered row below. The virtualizer's total size already includes the panel height before the first frame (R128, R133).
- Arrow Down right after expanding focuses the panel at once, during the animation (AE25, R131).
- Collapsing keeps the panel visible, `inert` and `aria-hidden` at its last position for the panel duration, then it unmounts exactly as a collapse does without motion.
- Expanding a tall panel (taller than the overscan) leaves no empty strip at the bottom of the viewport during the slide.
- With two open panels, expanding a row above both keeps the lower panel aligned with its row throughout the slide.
- Toggling the same row twice within one panel duration leaves no overlapping animations and ends at the final layout.
- Scrolling during an expand finishes every running animation in that frame (R134). Arrow Down that scrolls a half-visible panel into view does not.
- Expand all with motion on starts no per-row slide, so it is as fast as without motion. Only single toggles animate.
- Pinned columns and the sticky chevron column stay aligned during the slide.
**Verification:** The new tests and the existing `src/details` browser tests pass.

### U4. Feedback on changes

**Goal:** Sort, tick, save and new-page acknowledgements that never replay while scrolling.
**Requirements:** R129, R130, R134, R135, R137, AE27, AE28.
**Dependencies:** U1.
**Files:** `src/layout/HeaderCell.tsx`, `src/layout/icons.tsx`, `src/selection/selection.tsx`, `src/layout/Cell.tsx`, `src/server/useServerRows.ts`, `src/DataTable.tsx`, `src/styles/styles.css`, `src/motion/feedback.browser.test.tsx` (new).
**Approach:** As KTD5. The sort arrow keeps today's markup; only the motion-on flip is new.
**Test scenarios:**
- Flipping a sort from ascending to descending runs one animation on the arrow. Adding a first sort shows the arrow without one. With motion off the header markup matches 0.5.
- Clicking a row checkbox or pressing Space on it runs one pulse. Scrolling that row out and back runs none.
- Committing an edit whose save resolves flashes that cell once. Scrolling it out and back during the `saved` state runs no flash. The screen-reader announcement matches motion off (AE27, R135).
- In server mode with `fetchRows`, a reply runs one body fade that never takes the body below the dim level. Scrolling those rows runs none (AE28, R134).
- In controlled server mode, `loading` going from true to false with no error runs the same fade.
- A save whose value is already in the data when it resolves (the edit goes from `saving` to gone) still flashes once.
- The chevron, loading dim, saving pulse and progress bar keep their computed styles with motion on and off (R137).
**Verification:** The new tests pass, and the sorting, selection, editing and server browser tests pass unchanged.

### U5. Benchmarks

**Goal:** Show that motion off costs nothing and motion on doesn't slow the grid.
**Requirements:** R133, R134, R136.
**Dependencies:** U3, U4.
**Files:** `bench/details-page.tsx`, `bench/details.bench.ts`, `bench/scroll-page.tsx`, `bench/scroll.bench.ts`, `bench/README.md`.
**Approach:** Add a `motion` switch to the details and scroll bench pages, keeping every existing run motion-off.
- **Gated with motion on:**
  - zero running animations sampled during a fast scroll, after the first frame
  - a single expand reaching its final layout (rows positioned at their final offsets) in the same commit as with motion off
- **Report only:** frame times with motion on, next to the motion-off baseline, because frame timing on this machine is too noisy to gate on (0.4 bench notes).
**Test scenarios:** Test expectation: none beyond the gates above; the benchmarks are the check.
**Verification:** `npm run bench` passes every existing gate unchanged, plus the new ones.

### U6. Docs and demos

**Goal:** Readers can see and switch motion.
**Requirements:** Success criterion 3; R124–R126 documented.
**Dependencies:** U1–U4.
**Files:** `website/src/content/docs/guides/motion.mdx` (new), `website/src/content/docs/reference/datatable.md`, `website/src/content/docs/reference/css-variables.md`, `website/src/content/docs/reference/types.md`, `website/src/content/docs/guides/theming.mdx`, `website/astro.config.mjs`, `website/src/content/docs/roadmap.md`, `README.md`.
**Approach:** The guide includes a live demo with a Motion toggle and a speed slider, covering a menu, a row with details, an editable cell and a sort. It explains that motion is off by default, that the OS setting wins, and what never animates.
**Test scenarios:** Test expectation: none; the docs check and build are the gate.
**Verification:** `cd website && npm run check && npx astro build` passes, and the guide page is in the build.

---

## Verification Contract

| Gate | Command | Proves | Units |
|---|---|---|---|
| Types | `npm run typecheck` | The new prop and theme key, with no change to existing types | U1 |
| Unit | `npm test` | The duration helper and existing unit tests | U1 |
| Browser | `npm run build && npx vitest run --project browser` | Motion off unchanged, reduced motion, menus, row details, feedback, scroll, announcements, axe | U1–U4 |
| Fixtures | `npm run test:fixtures` | Menus and panels render the same under plain, Tailwind 4 and Mantine 7 | U2, U3 |
| Performance | `npm run bench` | Every existing gate unchanged, plus the motion-on gates | U5 |
| Docs | `cd website && npm run check && npx astro build` | The motion guide and reference build and type-check | U6 |

---

## Definition of Done

- Every gate in the Verification Contract passes.
- Every R-ID (R124–R137) and AE-ID (AE23–AE28) is covered by at least one unit's test scenarios or verification.
- A grid without `motion` behaves, renders and benchmarks exactly as in 0.5.
- No abandoned experiments, dead code or debug output remain in the diff.
- The question of which real screen tries the grid first is still recorded for the user, not decided by the build.
