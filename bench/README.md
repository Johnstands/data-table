# Benchmarks

`npm run bench` builds the benchmark page for production and runs it in
Playwright's Chromium with the CPU slowed 4×, which the plan uses as the
stand-in for "an ordinary laptop". There are three benchmarks:

- `engine.bench.ts` times sorting, filtering and search on the row models alone.
- `grid.bench.ts` times the same actions through a mounted `<DataTable>`.
- `scroll.bench.ts` scrolls the mounted grid with the mouse wheel.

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
| First sort, text (cold) | 651 | yes |
| Reverse sort, text (warm) | 289 | yes |
| First sort, number (cold) | 319 | yes |
| First sort, date (cold) | 357 | yes |
| Multi-sort, church then age | 691 | yes |
| Text filter (cold) | 293 | yes |
| Checklist values, 2,000 churches | 564 | yes |
| First quick search, after the background build | 132 | yes |
| Filter plus search plus sort | 369 | yes |
| Replace all data, then sort | 1,165 | **no** |
| Quick search before the background build (not gated) | 1,119 | — |
| Background search build finishes after (wall clock, not gated) | 5,492 | — |
| Reload with filter, search and sort all active (not gated) | 2,126 | — |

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
| First sort, text (cold) | 830 | yes |
| Reverse sort, text (warm) | 432 | yes |
| First sort, number (cold) | 427 | yes |
| First sort, date (cold) | 459 | yes |
| Multi-sort, church then age | 808 | yes |
| Text filter (cold) | 343 | yes |
| Checklist values, 2,000 churches | 628 | yes |
| First quick search, after the background build | 175 | yes |
| Filter plus search plus sort | 415 | yes |
| Replace all data, then sort | 1,225 | **no** |

The grid adds about 60–180 ms to each engine time.

### Known gap

- **Replacing all data, then sorting** spends about 0.35 s in TanStack's own
  row rebuild and about 0.65 s on the cold text sort. Building the sort keys in
  idle time, like the search text, would help a sort made a few seconds after
  a reload, but not one made immediately.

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
Horizontal scrolling is not benchmarked yet.
