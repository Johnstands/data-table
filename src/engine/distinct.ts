import type { Row } from '@tanstack/react-table';
import type { ColumnType } from './columnMeta';
import { setKey } from './keys';
import { fold, naturalCompare } from './values';

export type ChecklistValue = string | number | boolean | null;

/**
 * The distinct checklist values of a column across the given rows, in natural
 * ascending order with blanks (`null`) first. Only computed for the column
 * whose checklist is open.
 */
export function distinctValues(rows: readonly Row<any, any>[], columnId: string, type: ColumnType): ChecklistValue[] {
  const seen = new Set<ChecklistValue>();
  for (let i = 0; i < rows.length; i++) seen.add(setKey(rows[i], columnId, type));
  const hasBlank = seen.delete(null);
  const values = [...seen];
  if (type === 'number') (values as number[]).sort((a, b) => a - b);
  else if (type === 'boolean') (values as boolean[]).sort((a, b) => Number(a) - Number(b));
  else {
    const keyed = values.map((v) => [fold(String(v)), v] as const);
    keyed.sort((a, b) => naturalCompare(a[0], b[0]));
    return hasBlank ? [null, ...keyed.map((k) => k[1])] : keyed.map((k) => k[1]);
  }
  return hasBlank ? [null, ...values] : values;
}
