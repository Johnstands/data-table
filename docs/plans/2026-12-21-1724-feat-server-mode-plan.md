---
title: Server Mode - Plan
type: feat
date: 2026-12-21
topic: server-mode
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-brainstorm
execution: code
builds_on: docs/plans/2026-12-21-0938-feat-row-details-plan.md
---

# Server Mode - Plan

## Goal Capsule

- **Objective:** Screens in the user's apps whose tables are too big to load into the browser at once (registrations, delegates, vouchers in Supabase) can use this grid and keep its sorting, filters, search, selection and export.
- **Means:** Server mode in release 0.5 of `@jxyeverfight/data-table`: the grid shows one page at a time and asks the app for each page, sort, filter and search.
- **Product authority:** The user, as the package's author and the developer of every app that uses it.
- **Open blockers:** None.
- **Stop conditions:** Stop and ask if a requirement can't be met without changing behavior for grids that load all their rows (R123), or if a feature from 0.1–0.4 can't work in server mode as R116–R120 describe.
- **Execution profile:** One feature branch and PR.
- **Who ships:** The implementer opens the PR; the user merges and decides when to release.

---

## Product Contract

### Summary

Release 0.5 adds server mode.
The grid shows one page of rows and asks the app for the rows and total count of each page, sort, filter or search the user picks.
An app connects either a fetch function that the grid calls, or its own fetching through controlled state.
Checklist filters, Select all, CSV export, editing and row details all keep working, each in the way a server-backed table needs.

### Problem Frame

The user's apps keep their records in Supabase, and some tables are too large to load into the browser at once.
Every grid feature in 0.1–0.4 assumes all rows are in memory: sorting, filters, search, checklist values, Select all and CSV export all work on the loaded array.
A large screen today must either load everything first or give those features up.
The first release was built so server mode could be added later without breaking anything: sort, filters, search and paging are already readable, settable and reported to the app (R24).

### Key Decisions

- **Pages, not infinite scroll.** The grid shows one page at a time with the existing pager; each change asks the app for that page plus the total count. Governs R102, R103. (session-settled: user-approved — chosen over infinite scroll and over offering both)
- **Two ways to connect, on the same state.** A fetch function the grid calls and manages, and controlled props for apps that fetch themselves (for example with React Query). Governs R104–R106. (session-settled: user-directed — chosen over only a fetch function and over only controlled props)
- **Checklist values come from the app.** A checklist column in server mode gets its values from a list or function the app supplies; counts are optional; without one the column falls back to a text filter. Governs R112. (session-settled: user-approved — chosen over values from the loaded page and over no checklists in server mode)
- **Select all: the page, then all matching.** The header checkbox selects the page; a bar then offers to select every matching row, which the app receives as "all rows matching this view, minus any unticked" rather than a list of ids. Governs R113, R114. (session-settled: user-approved — chosen over page-only and over fetching every matching id)
- **CSV export fetches every page.** The grid fetches page after page with the current view, builds the same CSV as 0.3, and shows progress with Cancel. Governs R117, R118. (session-settled: user-approved — chosen over exporting the current page, an app-made export, and no export)
- **Keep the old rows while loading.** Rows stay on screen, dimmed and not clickable, with a thin progress bar until the new page arrives; the very first load shows placeholder rows. Governs R108. (session-settled: user-approved — chosen over placeholder rows on every fetch and over an overlay spinner)
- **A failed fetch keeps the rows and offers Retry.** The last good rows stay, a bar shows the app's error with Retry, and the user's chosen view stays selected. Governs R109. (session-settled: user-approved — chosen over clearing the rows and over reverting the user's change)
- **No refetch after a saved edit.** The saved value stays and the row stays put until the next view change; the app can ask the grid to refetch. Governs R119. (session-settled: user-approved — chosen over refetching after every save)

---

<!-- ce-section: work-relationships -->
### How This Work Fits Together

This plan covers **server mode**, release 0.5.
It builds on the controllable sort, filter, search and pagination state from 0.1 (R24), the pager and selection from 0.2, editing and CSV export from 0.3, and row details from 0.4.

- **Infinite scroll**: deferred; this plan's paging should not prevent adding it later.
- **A ready-made Supabase helper** (turning the grid's view into a Supabase query): deferred; the guide shows how to write that translation by hand.

---

### Requirements

Numbering continues from the row details plan's R86–R101.

**Turning it on and paging**
- R102. Server mode is off unless the app turns it on; with it off, the grid looks and behaves as in 0.4.
- R103. In server mode the grid shows one page at a time with the pager, using the total count the app reports. Changing page, page size, sort, any filter or the quick search asks for new rows; a sort, filter or search change goes back to the first page.

**Connecting the data**
- R104. The app can give the grid a function that receives the current view (page, page size, sort, filters, search) and returns that page's rows and the total count. The grid calls it whenever the view changes and when it first shows.
- R105. Alternatively, the app can fetch on its own: it is told when the view changes, as since 0.1, and passes the rows, the total and whether it is loading back to the grid.
- R106. The grid describes the view; the app's query does the sorting, filtering and searching. Filters arrive in the grid's own documented format, including the operator, values and text/number/date type of each filter.
- R107. When the view changes again before a reply arrives, the older reply is ignored, so the grid never shows rows for a view the user has left.

**Loading and errors**
- R108. While new rows load, the current rows stay on screen, dimmed and not clickable, with a thin progress bar under the header. The first load, with nothing to show yet, shows placeholder rows.
- R109. When a fetch fails, the last good rows stay, and a bar under the header shows the app's error message with a Retry button that asks for the same view again. A failed first load shows the message where the empty state would be.
- R110. The app can ask the grid to fetch the current view again, for example after changing data elsewhere.
- R111. The empty and no-match states from 0.1 still show when a page comes back with no rows, depending on whether any filter or search is applied.

**Filters and search**
- R112. A checklist column in server mode lists values the app supplies for it, as a fixed list or a function that may load them; counts next to each value are optional. A checklist column with no supplied values shows a text filter instead.
- R113. The quick search is sent to the app as text; which columns it searches is the app's choice.

**Selection**
- R114. The header checkbox selects or clears the rows on the current page. Once the whole page is selected, a bar offers to select every row matching the current view, showing the total.
- R115. When every matching row is selected, the app receives the selection as the view it matches plus the ids the user unticked since, not as a list of every id. Changing the sort keeps that selection; changing a filter or the search clears it back to ordinary selection. Rows selected one by one are kept by id across pages, as in 0.2.

**Other features in server mode**
- R116. Row details, cell editing, column tools and keyboard navigation work on the loaded page as they do in 0.4. Open rows and unsaved edits are kept by row id across page changes, as selection is.
- R117. CSV export fetches every page of the current view with the same sort, filters and search, builds the same file as in 0.3, and shows progress with a Cancel button. It works only when the app gave the grid a fetch function; with controlled props alone the Export button is hidden.
- R118. Export stops at a limit (about 100,000 rows by default, and the app can change it) and says so clearly when the view has more rows than that.
- R119. After an edit is saved, the grid does not fetch again; the saved value stays and the row stays where it is until the next view change or until the app asks for a refetch.

**Compatibility and speed**
- R120. Every existing prop keeps its meaning, and an app's saved view (sort, filters, search, page, column layout) restores the same way in server mode.
- R121. A view change shows the progress bar within one frame, and the new rows replace the old in the frame after the reply arrives.
- R122. Fast changes (typing in the search, clicking through pages) don't send a request per keystroke: search waits for typing to pause, as it does today.
- R123. Grids that don't use server mode behave and benchmark exactly as before.

---

### Acceptance Examples

- AE17. **Covers R103, R104, R106.** A registrations screen with 50,000 rows in Supabase connects a fetch function. The grid shows 50 rows and "1–50 of 50,000"; sorting by church asks for page 1 sorted by church; ticking two churches in a checklist filter asks for page 1 filtered to those churches, and the pager shows the new total.
- AE18. **Covers R107, R108.** A user clicks pages 2, 3 and 4 quickly. The rows stay dimmed with the bar showing; the grid ends on page 4's rows, even if page 3's reply arrives last.
- AE19. **Covers R109.** The network drops while the user sorts by name. The previous rows stay, a bar shows "Could not load rows" with Retry, and the Name header still shows the sort; once back online, Retry loads the sorted page.
- AE20. **Covers R114, R115.** On page 1 of 4,218 matching rows, the user ticks the header checkbox, then "Select all 4,218 matching rows", then unticks two rows on page 3. The app receives the view's filters plus those two excluded ids, and the selection count reads 4,216.
- AE21. **Covers R117, R118.** Exporting a filtered view of 12,000 rows shows progress through the pages and produces one CSV with all 12,000 rows in the current sort. Cancelling midway leaves no file. A view of 250,000 rows exports the first 100,000 and says the rest were left out.
- AE22. **Covers R112.** The church checklist in server mode lists every church from the app's list, including ones with no rows on the current page.

---

### Success Criteria

- A youth-congress screen with more rows than it can load at once uses the grid in server mode, with sorting, filters, search, selection and export working against Supabase.
- Fast paging, sorting and typing never show rows from a view the user has left.
- Grids that load all their rows are unchanged in behavior and benchmarks.

---

### Scope Boundaries

**Not part of this plan**
- Infinite scroll.
- Live updates pushed from the database.
- Grouping, totals or other aggregates computed on the server.
- Caching pages already visited.
- A ready-made Supabase query helper.

---

### Outstanding Questions

**Deferred to Planning**
- The exact names of the new props, ref methods and the shape of the view the fetch function receives.
- How the selection-of-all-matching is represented in the selection state the app reads and saves.
- How long search typing must pause before a fetch.

**For the user**
- Which real youth-congress screen tries server mode first.
