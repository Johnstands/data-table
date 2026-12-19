import type { SortFn } from '@tanstack/react-table';
import { booleanKey, numberKey, textKey, timeKey } from './keys';
import { naturalCompare } from './values';

// Blank values never reach these functions: the grid turns them into
// `undefined` and every column sorts `undefined` last (see columns.ts). These
// return the ascending order only; TanStack negates the result for descending.

function compareNumbers(a: number, b: number): number {
  const aNaN = Number.isNaN(a);
  const bNaN = Number.isNaN(b);
  if (aNaN || bNaN) return aNaN === bNaN ? 0 : aNaN ? 1 : -1;
  return a < b ? -1 : a > b ? 1 : 0;
}

export const sortText: SortFn<any, any> = (a, b, id) => naturalCompare(textKey(a, id), textKey(b, id));
export const sortNumber: SortFn<any, any> = (a, b, id) => compareNumbers(numberKey(a, id), numberKey(b, id));
export const sortDate: SortFn<any, any> = (a, b, id) => compareNumbers(timeKey(a, id), timeKey(b, id));
export const sortBoolean: SortFn<any, any> = (a, b, id) => booleanKey(a, id) - booleanKey(b, id);

export const dataTableSortFns = {
  jdtText: sortText,
  jdtNumber: sortNumber,
  jdtDate: sortDate,
  jdtBoolean: sortBoolean,
};
