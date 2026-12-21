# Benchmarks

`npm run bench` builds the benchmark page for production and runs it in
Playwright's Chromium with the CPU slowed 4×, which the plan uses as the
stand-in for "an ordinary laptop". There are three benchmarks:

- `engine.bench.ts` times sorting, filtering and search on the row models alone.
- `grid.bench.ts` times the same actions through a mounted `<DataTable>`.
- `scroll.bench.ts` scrolls the mounted grid with the mouse wheel, down and sideways.
- `columns.bench.ts` times selecting all rows, dragging a column edge, and scrolling sideways past pinned columns.
- `editing.bench.ts` times opening an editor, saving and moving down, a save that reloads one row, and a full refetch, on a sorted, editable grid.
- `details.bench.ts` scrolls 100,000 rows with 1,000 row-detail panels open (every 100th row) at 6,000 px/s, once with simple panels and once with a small grid in each, then times Expand all and checks the last row is still reachable. Each action runs three times on a fresh grid and reports the median.
- `motion.bench.ts` (0.6) opens one row's details with motion off and on, checks every row is at the same final offset either way (the slide is only visual), then scrolls fast from mid-slide and checks no grid animation is still running after the first scroll frame. The longest frame for each is reported, not gated. On 2026-12-22 at 4× slowdown: 54 ms off, 53 ms on, no animation running while scrolling.

Every gated action must finish in under 1,000 ms, and scrolling must never
paint a blank row or take a frame over 50 ms. A production build matters: React's development build alone pushes
every scroll frame past 50 ms.

The data is 100,000 seeded rows × 20 columns (`generate.ts`): text, numbers,
numeric strings, ISO timestamps, booleans, blanks, and a church column with
about 2,000 distinct values.

## Latest engine numbers

Measured on 2026-12-19, Intel Core i5-10310U @ 1.70 GHz (a laptop CPU), Linux,
Chromium headless shell 161, 4× CPU slowdown. Times are in milliseconds.

| Action | ms | Under 1 s |
|---|---:|---|
| First sort, text (cold) | 486 | yes |
| Reverse sort, text (warm) | 61 | yes |
| First sort, number (cold) | 236 | yes |
| First sort, date (cold) | 280 | yes |
| Multi-sort, church then age | 518 | yes |
| Text filter (cold) | 258 | yes |
| Checklist values, 2,000 churches | 493 | yes |
| First quick search, after the background build | 135 | yes |
| Filter plus search plus sort | 392 | yes |
| Replace all data, then sort (median of 3) | 915 | yes |
| Replace all data, then sort, slowest of 3 (not gated) | 918 | — |
| Quick search before the background build (not gated) | 1,120 | — |
| Background search build finishes after (wall clock, not gated) | 5,284 | — |
| Reload with filter, search and sort all active (not gated) | 1,695 | — |

"Cold" means right after new data is mounted, so the time includes building
that column's comparison keys. Later actions on the same data reuse them.

### Background search build

After data loads, the grid builds the quick-search text (one lowercased string
per row across all searchable columns) in idle time, in slices of at most
8 ms, so it never delays a frame. At 4× slowdown it finishes about 5.5 s after
the data arrives. A search typed before
then builds the remaining rows at once, so it is never wrong, only slower:
about 1.1 s if typed the instant the data arrives.

## Latest grid numbers

The engine numbers above time the row models alone. `grid.bench.ts` times the
same actions through a mounted `<DataTable>`, the way a user meets them:
header clicks (Shift-click for the second sort key), the filter button for the
checklist, and the search box with Enter. Each time runs from the event to the
first frame painted after the result is on screen, so it includes React's
transition, the grid's re-render and the virtualizer. Same machine and
slowdown; times in milliseconds.

| Action | ms | Under 1 s |
|---|---:|---|
| First sort, text (cold) | 653 | yes |
| Reverse sort, text (warm) | 195 | yes |
| First sort, number (cold) | 371 | yes |
| First sort, date (cold) | 380 | yes |
| Multi-sort, church then age | 704 | yes |
| Text filter (cold) | 347 | yes |
| Checklist values, 2,000 churches | 552 | yes |
| First quick search, after the background build | 160 | yes |
| Filter plus search plus sort | 368 | yes |
| Replace all data, then sort (median of 3) | 953 | yes |
| Replace all data, then sort, slowest of 3 (not gated) | 1,106 | — |

The grid adds about 10–190 ms to each engine time.

### Replacing all the data

Replacing all 100,000 rows while a sort is active is the slowest action, and
the closest to the limit. About 40% of it is TanStack rebuilding its row
objects for the new data; the rest is ranking the sorted text column (folding
case, then a native sort of the distinct values with digit runs zero-padded so
plain string order matches natural order) and drawing the result. Freeing the
old rows makes it swing with garbage collection, so the benchmark reports the
median of three runs on fresh data, and the slowest run beside it. One slowest
run of 1.87 s was seen while tuning; the medians have stayed under 1 s.

**Re-measured for 0.2 (2026-12-20).** On a busier machine (load average about
2), this action measured 1,012 ms for 0.1.2 and 1,087–1,265 ms for 0.2 through
the grid, and 941 ms (0.2) against 984 ms (0.1.2) in the engine alone. The
two versions overlap within the run-to-run noise, so 0.2 adds no measurable
cost here, but the action now sits right at the limit rather than under it.

## Latest scroll numbers

Same machine and slowdown. The grid shows 100,000 rows × 20 columns in a
1,280 × 800 window. The benchmark scrolls 60,000 px (about 1,500 rows) with
real mouse-wheel input, paced at 6,000 px a second (a hard trackpad flick):
each wheel event scrolls however far keeps that pace. After every fifth wheel
event it takes a screenshot of the grid body, which shows what was actually
painted, and counts row-height bands with no text in them.

Before scrolling it checks that the check itself works: a fully painted grid
must show no blank bands, the same grid with its rows hidden must be all blank
bands, and the browser must support the Long Animation Frames API, so "no long
frames" is a measurement and not a missing observer.

| Check | Result |
|---|---|
| Measured speed | 5,967 px/s |
| Painted screenshots with blank rows | 0 of 67 |
| Frames over 50 ms (Long Animation Frames API) | 0 |

The background search build runs during this scroll and adds no long frames.

### Sideways

A second test sweeps the same grid sideways and back with the wheel at the
same pace, for 30,000 px of travel (its 20 columns are much wider than the
1,280 px window). Gaps between short values make "no text in this strip" a
false alarm, so for this test only every cell is tinted dark, and each
screenshot is cut into tiles one row high and 16 px wide: a white tile is a
cell that was not drawn. Before scrolling it checks that a drawn grid has no
white tiles and an undrawn body is all white tiles.

| Check (two runs) | Result |
|---|---|
| Measured speed | 5,212–5,249 px/s |
| Screenshots with undrawn cells | 0 of 69 |
| Frames over 50 ms | 0 |

One earlier run saw a single 58 ms frame; it has not come back in later runs.

## Column tools and selection (0.2)

`columns.bench.ts` uses its own page: 100,000 rows with selection on, Name
pinned left and Code pinned right. Same machine and slowdown; measured
2026-12-20.

| Check | Result | Limit |
|---|---|---|
| Select all 100,000 rows, until the count is on screen | 509 ms | 1,000 ms |
| Clear the selection | 543 ms | 1,000 ms |
| Dragging a column edge 270 px over 90 frames | no frame over 50 ms | 50 ms |
| Three fast sideways sweeps with pinned columns | pinned columns moved 0 px; no frame over 50 ms in 3 of 4 runs (one run had a 60 ms frame) | 50 ms |

The resize check first failed with frames of 51–77 ms: every width change
made the row virtualizer re-measure all 100,000 rows. Rows are now
re-measured only when the row height changes, and columns only when widths
change.

**Vertical scrolling in 0.2.** With the column tools in place, the fast wheel
scroll check sometimes records one frame just over 50 ms (51–61 ms). Run
alternately with 0.1.2 on the same machine, both versions showed the same
pattern: 0.1.2 had a slow frame in two of three runs, and 0.2 in one of three.
It looks like machine noise at this load rather than a 0.2 regression, but
it means the "no frame over 50 ms" check is flaky here.

## Editing (0.3)

`editing.bench.ts` uses its own page: 100,000 rows sorted by name, with Name
and Amount editable in immediate mode. Its save waits 50 ms, standing in for
the network, then replaces the edited row in `data`; the 50 ms is left out
of the save time. Same machine and slowdown; measured 2026-12-20.

| Check | Result | Limit |
|---|---|---|
| Open the editor with F2 (median of 5) | 33 ms | 100 ms |
| Save and move down with Enter (median of 5) | 34 ms | 100 ms |
| Save, app replaces the row, new value shown (median of 5) | 190 ms | 300 ms |
| App refetches all 100,000 rows as new objects, change shown (median of 3) | 834 ms | 1,000 ms |

Before two fixes the save took 546 ms. Every value read worked out its
row's id to look for an edit, and every status change (saving, saved)
rebuilt the held-in-place row order over all 100,000 rows. Edits are now
found by row record, and while rows are held in place status changes don't
redo the order or the filtering.

Grids without `editMode` run the same code as 0.2. The mounted-grid "replace
all data, then sort" measured 926–1,207 ms on this branch and 1,009–1,033 ms
on 0.2 the same afternoon: the same borderline result as before, not a
change.

## CSV export (0.3)

`export.bench.ts` uses its own page: 100,000 rows × 20 columns, sorted by
name, with blank churches filtered out (96,981 rows in the view). It calls
`getCsv()` three times and takes the median, and watches for long frames
while it runs. Same machine and 4× slowdown; measured 2026-12-21.

| Check | Result | Limit |
|---|---|---|
| View of 100,000 × 20 to CSV text (median of 3) | 1,274–1,322 ms | 1,000 ms |
| Longest frame during the export | 0 ms (none over 50) | 50 ms |

**The time target is missed.** The export works in 25 ms slices, so the grid
stays responsive throughout, but the whole file takes about 1.3 seconds.
Changes that helped:

- Slices of 25 ms instead of 40, and each slice joins its own lines, so the
  final join never lands in one long frame (it had made a 60–74 ms frame).
- Each column's raw reader is looked up once per export, not once per cell.
- The whitespace check runs only on text that could be blank.
- Each calendar day's `YYYY-MM-DD` text is built once per export
  (1,343 → about 1,300 ms).

What's left is the work itself: in Node, without slowdown, the builder takes
about 250 ms for the same rows, and joining each row's fields was already
the fastest of the layouts tried (per-row join, one flat buffer, columns
first). Grids that don't export run no new code; the other benchmarks
measured within their usual range on this branch, including the two
borderline ones ("replace all data, then sort" read 911–1,153 ms on `main`
and 1,173–1,181 ms here the same night).

## Row details numbers

Measured on 2026-12-21, same machine and settings.

| Action | Result | Target |
|---|---:|---|
| Expand all on 100,000 rows (opens 10,000), median of 3 | 152 ms | under 1,000 ms: yes |
| Last row reachable after Expand all | yes | yes |
| Longest frame scrolling with 1,000 panels open, median of 3 | 139–340 ms | reported only (see below) |
| The same with a small grid in each panel, median of 3 | 116–424 ms | reported only |
| The same with row details on and no panel open, median of 3 | 111–345 ms | reported only |

The plan's first scroll target, no frame over 50 ms, was dropped for 0.4: the
pinned chevron column alone misses it, and the user accepted that rather than
changing how pinned columns are laid out first. The benchmark reports the
scroll numbers without gating them. Across four runs on 2026-12-21 the median
longest frame moved between about 110 and 350 ms even with no panel open, so a
panels-versus-none comparison would pass or fail by chance.

The scroll misses 50 ms because of the pinned chevron column, not the
panels. The same scroll with row details on and no row open gives 118–122 ms.
With row details off and selection on (its checkbox column is pinned the same
way, as in 0.2), it gives 93–160 ms. With one ordinary pinned column, 84–102 ms.
With nothing pinned, no frame reaches 50 ms. Pinned cells are `position: sticky`,
and at this speed laying them out on every frame is what costs the time.

Panels with a grid in them cost about the same as simple ones, because a
panel's content is only rendered again when its record changes, not on every
scroll frame. Single runs vary: in one of two benchmark runs the slowest of
the three nested-grid scrolls reached 378 ms.


## Server mode (0.5): grids not in server mode

Server mode adds no benchmark of its own: with `fetchRows` the grid runs none
of its row models, and what it waits on is the app's server. What matters is
that grids *not* in server mode are unchanged (R123). Every benchmark ran on a
production build of this branch and of `main` (`59ec9fe`) on 2026-12-21, one
after the other on an otherwise idle machine, same laptop and 4× slowdown.
Times in milliseconds.

| Action | `main` | 0.5 branch |
|---|---:|---:|
| Engine: first sort, text (cold) | 419 | 413 |
| Engine: multi-sort, church then age | 450 | 448 |
| Engine: checklist values, 2,000 churches | 499 | 500 |
| Engine: replace all data, then sort (median of 3) | 759 | 759 |
| Grid: first sort, text (cold) | 566 | 608 |
| Grid: multi-sort, church then age | 614 | 621 |
| Grid: replace all data, then sort (median of 3) | 864 | 902 |
| Select all 100,000 rows | 460 | 475 |
| Editing: app refetches every row, shown (median of 3) | 758 | 790 |
| Row details: Expand all on 100,000 rows (median of 3) | 130 | 126 |
| Export: view of 100,000 × 20 (median of 3) | 1,201 | 1,206 |

Every gate that passes on `main` passes on the branch, except one that fails
on both by chance. The two scroll benchmarks keep every frame under 50 ms only
some of the time on this machine, on either branch. In 16 alternating runs of
`scroll.bench.ts` each, at least one of its two tests saw a frame over 50 ms in
11 runs of the branch and 7 runs of `main`. The slow frames were 50–64 ms on
both, and `main` had the single worst run (14 slow frames). The export
benchmark misses its 1,000 ms target on both, as it has since 0.3.
