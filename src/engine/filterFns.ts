import type { FilterFn, Row } from '@tanstack/react-table';
import type { ColumnType } from './columnMeta';
import {
  type ConditionOperator,
  type FilterCondition,
  isConditionComplete,
  isConditionsFilterValue,
  isSetFilterValue,
} from './filterState';
import { dayKey, numberKey, searchKey, setKey, setValueOf, textKey } from './keys';
import { dayNumber, fold, toDate, toNumber } from './values';

type Test = (row: Row<any, any>, columnId: string) => boolean;
interface ResolvedConditions {
  join: 'and' | 'or';
  tests: Test[];
}

const PASS: ResolvedConditions = { join: 'and', tests: [] };

function blankTest(op: ConditionOperator): Test | undefined {
  // The grid stores blank cells as undefined (see columns.ts).
  if (op === 'blank') return (row, id) => row.getValue(id) === undefined;
  if (op === 'notBlank') return (row, id) => row.getValue(id) !== undefined;
  return undefined;
}

function textTest(c: FilterCondition): Test | undefined {
  const blank = blankTest(c.op);
  if (blank) return blank;
  const q = fold(String(c.value).trim());
  const has = (row: Row<any, any>, id: string) => row.getValue(id) !== undefined;
  switch (c.op) {
    case 'contains':
      return (row, id) => has(row, id) && textKey(row, id).includes(q);
    case 'notContains':
      return (row, id) => !has(row, id) || !textKey(row, id).includes(q);
    case 'equals':
      return (row, id) => has(row, id) && textKey(row, id).trim() === q;
    case 'notEqual':
      return (row, id) => !has(row, id) || textKey(row, id).trim() !== q;
    case 'startsWith':
      return (row, id) => has(row, id) && textKey(row, id).trimStart().startsWith(q);
    case 'endsWith':
      return (row, id) => has(row, id) && textKey(row, id).trimEnd().endsWith(q);
    default:
      return undefined;
  }
}

function rangeTests(
  c: FilterCondition,
  key: (row: Row<any, any>, id: string) => number,
  parse: (v: unknown) => number,
): Test | undefined {
  const blank = blankTest(c.op);
  if (blank) return blank;
  const a = parse(c.value);
  if (Number.isNaN(a)) return undefined;
  const at = (fn: (n: number) => boolean): Test => (row, id) => {
    const n = key(row, id);
    return !Number.isNaN(n) && fn(n);
  };
  switch (c.op) {
    case 'equals':
      return at((n) => n === a);
    case 'notEqual':
      return (row, id) => {
        const n = key(row, id);
        return Number.isNaN(n) || n !== a;
      };
    case 'lessThan':
    case 'before':
      return at((n) => n < a);
    case 'atMost':
      return at((n) => n <= a);
    case 'greaterThan':
    case 'after':
      return at((n) => n > a);
    case 'atLeast':
      return at((n) => n >= a);
    case 'between': {
      const b = parse(c.valueTo);
      if (Number.isNaN(b)) return undefined;
      const lo = Math.min(a, b);
      const hi = Math.max(a, b);
      return at((n) => n >= lo && n <= hi);
    }
    default:
      return undefined;
  }
}

function parseDay(v: unknown): number {
  const date = toDate(v);
  return date ? dayNumber(date) : NaN;
}

function makeConditionsFn(type: 'text' | 'number' | 'date'): FilterFn<any, any> {
  const build = (c: FilterCondition): Test | undefined => {
    if (type === 'text') return textTest(c);
    if (type === 'number') return rangeTests(c, numberKey, toNumber);
    return rangeTests(c, dayKey, parseDay);
  };
  const fn: FilterFn<any, any> = (row, columnId, resolved: ResolvedConditions) => {
    const { tests, join } = resolved;
    if (tests.length === 0) return true;
    if (join === 'and') {
      for (const test of tests) if (!test(row, columnId)) return false;
      return true;
    }
    for (const test of tests) if (test(row, columnId)) return true;
    return false;
  };
  // Runs once per filter value before any row is tested. Incomplete
  // conditions are dropped here, so a half-typed condition has no effect.
  fn.resolveFilterValue = (value: unknown): ResolvedConditions => {
    if (!isConditionsFilterValue(value)) return PASS;
    const tests: Test[] = [];
    for (const c of value.conditions) {
      if (!isConditionComplete(c)) continue;
      const test = build(c);
      if (test) tests.push(test);
    }
    return { join: value.join, tests };
  };
  fn.autoRemove = (value: unknown) =>
    !isConditionsFilterValue(value) || !value.conditions.some(isConditionComplete);
  return fn;
}

interface ResolvedSet {
  include: boolean;
  values: Set<string | number | boolean | null>;
}

function makeSetFn(type: ColumnType): FilterFn<any, any> {
  const fn: FilterFn<any, any> = (row, columnId, resolved: ResolvedSet) =>
    resolved.values.has(setKey(row, columnId, type)) === resolved.include;
  // The Set is built once per filter value, not once per row.
  fn.resolveFilterValue = (value: unknown): ResolvedSet => {
    if (!isSetFilterValue(value)) return { include: false, values: new Set() };
    const values = new Set(value.values.map((v) => (v === null ? null : setValueOf(v, type))));
    return { include: value.mode === 'include', values };
  };
  // Excluding nothing is no filter at all.
  fn.autoRemove = (value: unknown) =>
    !isSetFilterValue(value) || (value.mode === 'exclude' && value.values.length === 0);
  return fn;
}

/** The quick search: the folded query must appear in a cell's display text. */
export const globalSearch: FilterFn<any, any> = (row, columnId, query: string) =>
  searchKey(row, columnId).includes(query);
globalSearch.resolveFilterValue = (value: unknown) => fold(String(value ?? '').trim());
globalSearch.autoRemove = (value: unknown) => String(value ?? '').trim() === '';

export const dataTableFilterFns = {
  jdtTextConditions: makeConditionsFn('text'),
  jdtNumberConditions: makeConditionsFn('number'),
  jdtDateConditions: makeConditionsFn('date'),
  jdtSetText: makeSetFn('text'),
  jdtSetNumber: makeSetFn('number'),
  jdtSetDate: makeSetFn('date'),
  jdtSetBoolean: makeSetFn('boolean'),
  jdtSearch: globalSearch,
};
