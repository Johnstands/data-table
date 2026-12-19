# Benchmarks

`npm run bench` runs these in Playwright's Chromium with the CPU slowed 4×,
which the plan uses as the stand-in for "an ordinary laptop". Every gated
action must finish in under 1,000 ms.

The data is 100,000 seeded rows × 20 columns (`generate.ts`): text, numbers,
numeric strings, ISO timestamps, booleans, blanks, and a church column with
about 2,000 distinct values.

## Latest engine numbers

Measured on 2026-12-19, Intel Core i5-10310U @ 1.70 GHz (a laptop CPU), Linux,
Chromium headless shell 161, 4× CPU slowdown. Times are in milliseconds.

| Action | ms | Under 1 s |
|---|---:|---|
| First sort, text (cold) | 657 | yes |
| Reverse sort, text (warm) | 267 | yes |
| First sort, number (cold) | 311 | yes |
| First sort, date (cold) | 358 | yes |
| Multi-sort, church then age | 652 | yes |
| Text filter (cold) | 267 | yes |
| Checklist values, 2,000 churches | 552 | yes |
| First quick search (cold) | 1,159 | **no** |
| Filter plus search plus sort | 529 | yes |
| Replace all data, then sort | 1,167 | **no** |
| Reload with filter, search and sort all active (not gated) | 1,694 | — |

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
