import type { ColumnDef } from '@tanstack/react-table';
import type { ColumnType, DataTableColumnMeta, FilterType } from './columnMeta';
import { isBlank } from './values';
import { NO_EDIT, overlayValue, type EditOverlay } from './editOverlay';

type AnyColumnDef = ColumnDef<any, any, any> & {
  accessorKey?: string | number;
  accessorFn?: (row: any, index: number) => unknown;
  columns?: AnyColumnDef[];
  id?: string;
  meta?: DataTableColumnMeta;
};

const SAMPLE_ROWS = 50;

function columnIdOf(def: AnyColumnDef): string | undefined {
  if (def.id !== undefined) return def.id;
  if (def.accessorKey !== undefined) return String(def.accessorKey).replaceAll('.', '_');
  return typeof def.header === 'string' ? def.header : undefined;
}

function readerOf(def: AnyColumnDef): ((row: any, index: number) => unknown) | undefined {
  if (def.accessorFn) return def.accessorFn;
  if (def.accessorKey === undefined) return undefined;
  const key = def.accessorKey;
  if (typeof key === 'string' && key.includes('.')) {
    const path = key.split('.');
    return (row) => path.reduce<any>((value, part) => (value == null ? undefined : value[part]), row);
  }
  return (row) => row[key];
}

function leafColumns(defs: readonly AnyColumnDef[]): AnyColumnDef[] {
  return defs.flatMap((def) => (def.columns ? leafColumns(def.columns) : [def]));
}

/** The first real number, boolean or Date in a column decides its type; anything else is text. */
function detectType(read: (row: any, index: number) => unknown, data: readonly unknown[]): ColumnType {
  const n = Math.min(data.length, SAMPLE_ROWS);
  for (let i = 0; i < n; i++) {
    const value = read(data[i], i);
    if (isBlank(value)) continue;
    if (typeof value === 'number') return 'number';
    if (typeof value === 'boolean') return 'boolean';
    if (value instanceof Date) return 'date';
    return 'text';
  }
  return 'text';
}

/**
 * The type of every accessor column: its declared `meta.type`, or one detected
 * from the first rows. Strings are never guessed to be dates or numbers;
 * columns holding them declare `meta.type`.
 */
export function detectColumnTypes(defs: readonly AnyColumnDef[], data: readonly unknown[]): Record<string, ColumnType> {
  const types: Record<string, ColumnType> = {};
  for (const def of leafColumns(defs)) {
    const id = columnIdOf(def);
    const read = readerOf(def);
    if (id === undefined || !read) continue;
    types[id] = def.meta?.type ?? detectType(read, data);
  }
  return types;
}

/** The filter menu a column gets unless its meta overrides it. */
export function defaultFilterType(type: ColumnType): FilterType {
  return type === 'boolean' ? 'checklist' : type;
}

const SORT_FN: Record<ColumnType, string> = {
  text: 'jdtText',
  number: 'jdtNumber',
  date: 'jdtDate',
  boolean: 'jdtBoolean',
};

function filterFnFor(filter: FilterType, type: ColumnType): string {
  if (filter === 'checklist') {
    return { text: 'jdtSetText', number: 'jdtSetNumber', date: 'jdtSetDate', boolean: 'jdtSetBoolean' }[type];
  }
  return { text: 'jdtTextConditions', number: 'jdtNumberConditions', date: 'jdtDateConditions' }[filter];
}

const RAW_READER = 'jdtReadRaw';

const NO_READER = () => undefined;

/** Reads a cell's value in the data, before any edit. Look it up once per column. */
export function rawReaderOf(column: { columnDef?: unknown } | undefined): (original: unknown, index: number) => unknown {
  const read = (column?.columnDef as Record<string, unknown> | undefined)?.[RAW_READER];
  return typeof read === 'function' ? (read as (original: unknown, index: number) => unknown) : NO_READER;
}

/** The cell's value in the data, before any edit: what a change reports as `previousValue`. */
export function rawValueOf(column: { columnDef?: unknown } | undefined, original: unknown, index: number): unknown {
  return rawReaderOf(column)(original, index);
}

/**
 * Turns the app's TanStack column definitions into the ones the grid runs:
 * blank values become `undefined` so they sort last in both directions, and
 * each column gets the grid's sort and filter functions for its type. Anything
 * the app set explicitly on a column wins.
 */

export function prepareColumns<T extends AnyColumnDef>(
  defs: readonly T[],
  types: Record<string, ColumnType>,
  overlay?: EditOverlay,
): T[] {
  return defs.map((def) => {
    if (def.columns) return { ...def, columns: prepareColumns(def.columns, types, overlay) };
    const id = columnIdOf(def);
    const read = readerOf(def);
    if (id === undefined || !read) return { ...def, enableSorting: def.enableSorting ?? false };
    const type = types[id] ?? 'text';
    const meta: DataTableColumnMeta = { ...def.meta, type };
    const filter = def.meta?.filter ?? defaultFilterType(type);
    const { accessorKey: _key, ...rest } = def;
    const prepared: AnyColumnDef = {
      ...rest,
      id,
      meta,
      [RAW_READER]: read,
      accessorFn: overlay
        ? (row: any, index: number) => {
            const edited = overlayValue(overlay, row, index, id);
            const value = edited === NO_EDIT ? read(row, index) : edited;
            return isBlank(value) ? undefined : value;
          }
        : (row: any, index: number) => {
            const value = read(row, index);
            return isBlank(value) ? undefined : value;
          },
      sortUndefined: def.sortUndefined ?? 'last',
      sortDescFirst: def.sortDescFirst ?? false,
      sortFn: def.sortFn ?? SORT_FN[type],
      enableColumnFilter: filter === false ? false : def.enableColumnFilter,
      filterFn: filter === false ? def.filterFn : (def.filterFn ?? filterFnFor(filter, type)),
      enableGlobalFilter: def.meta?.searchable === false ? false : (def.enableGlobalFilter ?? true),
    };
    if (filter !== false) prepared.meta = { ...meta, filter };
    return prepared as T;
  });
}
