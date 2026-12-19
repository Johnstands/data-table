---
title: "TanStack Table v9's built-in sort and filter row models miss 1 s at 100,000 rows"
module: engine
date: 2026-12-19
problem_type: performance_issue
component: frontend
severity: high
symptoms:
  - "Sorting or quick-searching 100,000 rows x 20 columns took over 1 s at 4x CPU slowdown with TanStack's default row models"
  - "The first quick search after new data loaded took about 1.2 s even with grid-owned row models"
root_cause: inefficient_algorithm
resolution_type: code_fix
tags:
  - tanstack-table
  - row-model
  - sorting
  - quick-search
  - virtualization
  - benchmark
---

# TanStack Table v9's built-in sort and filter row models miss 1 s at 100,000 rows

## Problem

The grid has to sort, filter and search 100,000 in-browser rows in under 1 s
on an ordinary laptop (the benchmark stands in for one with Playwright's
Chromium at 4x CPU slowdown). TanStack Table v9's own sorted and filtered row
models did not meet that on this data, per this session's benchmark runs.

## Symptoms

- Sorting calls a sort function per comparison, which reads cell values and
  parses them (dates, numeric strings) again and again: about n log n reads per
  sort, where 100,000 rows means millions of calls.
- The quick search calls a filter function per row per column: about
  2,000,000 calls at 100,000 x 20.
- Even after the grid owned its row models, the first search on new data still
  took about 1.2 s, because it built every row's search text at that moment.

## What Didn't Work

- TanStack's default `sortedRowModel` and `filteredRowModel` with the grid's
  own sort functions: correct, but every comparison went back through the
  per-row accessor and parse path.
- Building the search text lazily on the first search: correct, but that
  search paid for all 100,000 rows (about 1.1 s at 4x slowdown).

## Solution

The grid registers its own row models in the features object
(`src/engine/features.ts:26-27`), built in `src/engine/rowModels.ts`:

- **Sorting** reads one `Float64Array` of keys per column
  (`sortKeys`, `src/engine/columnKeys.ts:39`). Text keys are the value's rank
  in natural order, dates are epoch times, numbers are numbers, and blanks are
  `NaN`. The comparator compares numbers only. Keys are cached in a `WeakMap`
  keyed by the core rows array (`src/engine/columnKeys.ts:12`), so they are
  built once per data set.
- **The grid's sort functions are markers.** `GRID_SORT_TYPES` in
  `src/engine/rowModels.ts:7` maps each grid sort function to a column type.
  A column whose `sortFn` is one of them takes the key-array path. A column
  with an app-supplied sort function falls back to calling it, with
  TanStack's `sortUndefined` handling. Edit `columnKeys.ts`, not `sortFns.ts`,
  to change how grid-typed columns sort.
- **The quick search** checks one folded string per row covering every
  searchable column (`searchStrings`, `src/engine/columnKeys.ts:136`), instead
  of a filter call per column.
- **The search text is built in idle time** after data loads, in slices of at
  most 8 ms (`src/engine/backgroundSearch.ts`). The build is resumable, so a
  search typed before it finishes builds only the remaining rows and gives the
  same results.

Measured afterwards (bench/README.md, i5-10310U, 4x slowdown): first text
sort 651 ms, multi-sort 691 ms, text filter 293 ms, first quick search after
the background build 132 ms.

## Why This Works

Per-comparison and per-cell function calls dominate at this size. Turning each
column into one typed array once per data set makes sorting a numeric
comparison, and turning each row into one string makes search a single
`includes` per row. Doing the search build in idle time moves its cost off the
first keystroke.

## Prevention

- Do not switch the grid back to TanStack's default row models, or route
  grid-typed columns through per-row sort functions, without rerunning
  `npm run bench`. It gates each action at 1,000 ms.
- Run the benchmarks against a production build, as the bench config does.
  React's development build alone pushes scroll frames past 50 ms and skews
  every number.
- Still open: "replace all data, then sort" takes about 1.17 s, because
  TanStack's own core-row rebuild (about 0.35 s) is followed by a cold text
  sort-key build (about 0.65 s). See bench/README.md.
