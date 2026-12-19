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
| First sort, text (cold) | 725 | yes |
| Reverse sort, text (warm) | 296 | yes |
| First sort, number (cold) | 306 | yes |
| First sort, date (cold) | 349 | yes |
| Multi-sort, church then age | 730 | yes |
| Text filter (cold) | 290 | yes |
| Checklist values, 2,000 churches | 568 | yes |
| First quick search (cold) | 1,182 | **no** |
| Filter plus search plus sort | 429 | yes |
| Replace all data, then sort | 1,161 | **no** |
| Reload with filter, search and sort all active (not gated) | 1,698 | — |

## Latest scroll numbers

Same machine and slowdown. The grid shows 100,000 rows × 20 columns at
1,200 × 700 px and scrolls 100 px per frame (about 6,000 px a second, a hard
trackpad flick) for 300 frames.

| Check | Result |
|---|---|
| Frames where rows did not cover the viewport | 0 |
| Frames over 50 ms (Long Animation Frames API) | 0 |

"Cold" means right after new data is mounted, so the time includes building
that column's comparison keys. Later actions on the same data reuse them.

### Known gaps

- **First quick search on new data** builds one lowercased search string per
  row across all 19 searchable columns. Reading and joining 1.9 million cells
  takes about 0.6 s at 4× slowdown, and parsing two timestamp columns about
  0.25 s more. Later searches on the same data take well under 100 ms.
  Without the slowdown, the first search takes about 0.3 s.
- **Replacing all data, then sorting** spends about 0.35 s in TanStack's own
  row rebuild and about 0.65 s on the cold text sort.

Options that would close these gaps, not built: building the search strings
in idle time after data loads, or moving search and sort-key building to a
web worker.
