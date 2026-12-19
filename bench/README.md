# Benchmarks

`npm run bench` builds the benchmark page for production and runs it in
Playwright's Chromium with the CPU slowed 4×, which the plan uses as the
stand-in for "an ordinary laptop". Every gated engine action must finish in
under 1,000 ms, and scrolling must never leave a gap or take a frame over
50 ms. A production build matters: React's development build alone pushes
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

### Known gap

- **Replacing all data, then sorting** spends about 0.35 s in TanStack's own
  row rebuild and about 0.65 s on the cold text sort. Building the sort keys in
  idle time, like the search text, would help a sort made a few seconds after
  a reload, but not one made immediately.

## Latest scroll numbers

Same machine and slowdown. The grid shows 100,000 rows × 20 columns at
1,200 × 700 px and scrolls 100 px per frame (about 6,000 px a second, a hard
trackpad flick) for 300 frames.

| Check | Result |
|---|---|
| Frames where rows did not cover the viewport | 0 |
| Frames over 50 ms (Long Animation Frames API) | 0 |

The background search build runs during this scroll and adds no long frames.
