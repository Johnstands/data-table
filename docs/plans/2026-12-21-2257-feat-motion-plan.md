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
