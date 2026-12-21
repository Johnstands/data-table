---
title: Filter state
description: The JSON shapes of column filters, and the guards that check them.
---

A column filter's `value` (in `columnFilters` and `onColumnFiltersChange`) is plain JSON in one of two shapes. Both carry `v: 1`, the shape's version (`FILTER_STATE_VERSION`). A later release that changes a shape will bump `v`, and the [guards](#filter-state-guards) will reject values they don't understand.

In a [server mode](../../guides/server-mode/) view, each filter also carries `type`: the column's type (`'text'`, `'number'`, `'date'` or `'boolean'`), so a query can compare values correctly. The grid adds it to what it sends; it isn't in `columnFilters` state.

## `ConditionsFilterValue`: text, number and date filters

```ts
interface ConditionsFilterValue {
  v: 1;
  kind: 'conditions';
  join: 'and' | 'or';
  conditions: FilterCondition[]; // one or two
}

interface FilterCondition {
  op: ConditionOperator;
  value?: string | number; // text: string, number: number, date: 'YYYY-MM-DD'
  valueTo?: string | number; // upper end for 'between'
}
```

| Operator | Text | Number | Date | Matches |
|---|:-:|:-:|:-:|---|
| `contains` | ✓ | | | the text includes `value` |
| `notContains` | ✓ | | | the text doesn't include `value`, or the cell is blank |
| `equals` | ✓ | ✓ | ✓ | equal to `value`; dates match the whole calendar day |
| `notEqual` | ✓ | ✓ | | not equal to `value`, or the cell is blank |
| `startsWith` | ✓ | | | the text starts with `value` |
| `endsWith` | ✓ | | | the text ends with `value` |
| `lessThan` | | ✓ | | `< value` |
| `atMost` | | ✓ | | `<= value` |
| `greaterThan` | | ✓ | | `> value` |
| `atLeast` | | ✓ | | `>= value` |
| `before` | | | ✓ | on a day before `value` |
| `after` | | | ✓ | on a day after `value` |
| `between` | | ✓ | ✓ | from `value` to `valueTo`, both included; their order doesn't matter |
| `blank` | ✓ | ✓ | ✓ | blank cells; no `value` |
| `notBlank` | ✓ | ✓ | ✓ | non-blank cells; no `value` |

Text matching ignores case and accents, and trims spaces around `value`. Apart from the "not" operators, every operator except `blank` skips blank cells. A condition missing a value it needs is ignored. If no condition is complete, the filter is removed.

```ts
// Age is at least 18, or exactly 15
{ id: 'age', value: { v: 1, kind: 'conditions', join: 'or', conditions: [
  { op: 'atLeast', value: 18 },
  { op: 'equals', value: 15 },
] } }

// Registered in the first quarter
{ id: 'registeredAt', value: { v: 1, kind: 'conditions', join: 'and', conditions: [
  { op: 'between', value: '2026-01-01', valueTo: '2026-03-31' },
] } }
```

## `SetFilterValue`: checklist filters

```ts
interface SetFilterValue {
  v: 1;
  kind: 'set';
  mode: 'include' | 'exclude';
  values: Array<string | number | boolean | null>; // null = blanks
}
```

- `include` shows only rows whose value is listed. Values that appear later, after a data reload, stay hidden. `values: []` shows no rows.
- `exclude` hides rows whose value is listed. Values that appear later stay visible. An empty `exclude` list is removed as "no filter".

Values match what the checklist shows: text as the original string, numbers as numbers, booleans as `true`/`false`, and dates as `'YYYY-MM-DD'` in the user's time zone.

The menu picks the mode from what the user did. Unticking values from "all ticked" stores `exclude`. Ticking from "none ticked", or "Select all shown" during a search, stores `include`.

```ts
{ id: 'church', value: { v: 1, kind: 'set', mode: 'include', values: ['Grace Baptist', null] } }
{ id: 'gender', value: { v: 1, kind: 'set', mode: 'exclude', values: ['Male'] } }
```


## Filter-state guards

```ts
const FILTER_STATE_VERSION: 1;
function isDataTableFilterValue(value: unknown): value is DataTableFilterValue;
function isConditionsFilterValue(value: unknown): value is ConditionsFilterValue;
function isSetFilterValue(value: unknown): value is SetFilterValue;
```

These check a stored value's shape and version before you restore it. `isConditionsFilterValue` also rejects more than two conditions. `isDataTableFilterValue` accepts either shape.

```ts
const saved: ColumnFiltersState = JSON.parse(localStorage.getItem('filters') ?? '[]');
const usable = saved.filter((f) => isDataTableFilterValue(f.value));
```

A filter the grid can't read is ignored rather than throwing, but it still counts as "filtered" for the header dot and Clear all, so check before restoring.
