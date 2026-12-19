import type { SortFn } from '@tanstack/react-table';

/**
 * Markers for the grid's four column types. `prepareColumns` sets them as each
 * column's `sortFn`, and the grid's sorted row model (rowModels.ts) recognises
 * them by identity and sorts by the column's precomputed rank array
 * (columnKeys.ts) instead of calling them. They are never called, so each is
 * a distinct function that only exists to be recognised. To change how
 * grid-typed columns sort, edit `sortKeys` in columnKeys.ts.
 */
function marker(name: string): SortFn<any, any> {
  const fn: SortFn<any, any> = () => {
    throw new Error(`${name} is a marker; the grid's sorted row model sorts this column by key arrays.`);
  };
  return fn;
}

export const dataTableSortFns = {
  jdtText: marker('jdtText'),
  jdtNumber: marker('jdtNumber'),
  jdtDate: marker('jdtDate'),
  jdtBoolean: marker('jdtBoolean'),
};
