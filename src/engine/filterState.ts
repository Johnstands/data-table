/**
 * The saved shape of a column filter. It is plain JSON, so apps can store a
 * user's view and a later server mode can turn it into a query. `v` versions
 * the shape; readers reject versions they do not know.
 */
import type { ColumnType } from './columnMeta';

export const FILTER_STATE_VERSION = 1;

export type TextOperator =
  | 'contains'
  | 'notContains'
  | 'equals'
  | 'notEqual'
  | 'startsWith'
  | 'endsWith'
  | 'blank'
  | 'notBlank';

export type NumberOperator =
  | 'equals'
  | 'notEqual'
  | 'lessThan'
  | 'atMost'
  | 'greaterThan'
  | 'atLeast'
  | 'between'
  | 'blank'
  | 'notBlank';

export type DateOperator = 'equals' | 'before' | 'after' | 'between' | 'blank' | 'notBlank';

export type ConditionOperator = TextOperator | NumberOperator | DateOperator;

export interface FilterCondition {
  op: ConditionOperator;
  /** Text, a number, or a `YYYY-MM-DD` day for date columns. */
  value?: string | number;
  /** The upper end for `between`. */
  valueTo?: string | number;
}

/** A text, number or date filter: one or two conditions joined by AND or OR. */
export interface ConditionsFilterValue {
  v: typeof FILTER_STATE_VERSION;
  /** The column's type. Added to filters in a server-mode view so the app's query can compare correctly. */
  type?: ColumnType;
  kind: 'conditions';
  join: 'and' | 'or';
  conditions: FilterCondition[];
}

/**
 * A checklist filter. `include` keeps only the listed values, so values that
 * appear later stay hidden. `exclude` hides the listed values, so values that
 * appear later stay visible. `null` in `values` stands for blanks.
 */
export interface SetFilterValue {
  v: typeof FILTER_STATE_VERSION;
  /** The column's type. Added to filters in a server-mode view so the app's query can compare correctly. */
  type?: ColumnType;
  kind: 'set';
  mode: 'include' | 'exclude';
  values: ChecklistValue[];
}

/** One checklist entry; `null` stands for blanks. */
export type ChecklistValue = string | number | boolean | null;

export type DataTableFilterValue = ConditionsFilterValue | SetFilterValue;

const NO_VALUE_OPS = new Set<ConditionOperator>(['blank', 'notBlank']);

/** Whether an operator needs no typed value. */
export function operatorNeedsValue(op: ConditionOperator): boolean {
  return !NO_VALUE_OPS.has(op);
}

function isFilled(v: unknown): boolean {
  return v !== undefined && v !== null && !(typeof v === 'string' && v.trim() === '');
}

/** Whether a condition is complete enough to apply. */
export function isConditionComplete(condition: FilterCondition): boolean {
  if (!operatorNeedsValue(condition.op)) return true;
  if (!isFilled(condition.value)) return false;
  return condition.op !== 'between' || isFilled(condition.valueTo);
}

export function isConditionsFilterValue(value: unknown): value is ConditionsFilterValue {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Partial<ConditionsFilterValue>;
  return (
    v.v === FILTER_STATE_VERSION &&
    v.kind === 'conditions' &&
    (v.join === 'and' || v.join === 'or') &&
    Array.isArray(v.conditions) &&
    v.conditions.length <= 2 &&
    v.conditions.every((c) => typeof c === 'object' && c !== null && typeof c.op === 'string')
  );
}

export function isSetFilterValue(value: unknown): value is SetFilterValue {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Partial<SetFilterValue>;
  return (
    v.v === FILTER_STATE_VERSION &&
    v.kind === 'set' &&
    (v.mode === 'include' || v.mode === 'exclude') &&
    Array.isArray(v.values)
  );
}

/** Whether a value is a filter this version of the grid can apply. */
export function isDataTableFilterValue(value: unknown): value is DataTableFilterValue {
  return isConditionsFilterValue(value) || isSetFilterValue(value);
}
