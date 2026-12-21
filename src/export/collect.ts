import type { CellEditsState } from '../editing/editState';
import type { ColumnType, DataTableColumnMeta } from '../engine/columnMeta';
import { rawReaderOf } from '../engine/columns';
import { displayText, isBlank } from '../engine/values';
import { isBuiltInColumn } from '../details/expanded';
import type { CsvColumn } from './csv';
import type { ExportCsvOptions } from './types';

interface ExportRow {
  id: string;
  original: unknown;
  index: number;
}

export interface CollectInput {
  table: any;
  /** Visible column ids in on-screen order (start-pinned, middle, end-pinned). */
  displayIds: readonly string[];
  edits: CellEditsState;
  rowSelection: Readonly<Record<string, boolean>>;
  nameOf: (columnId: string) => string;
  /** Server mode: the fetched records to write, in place of the rows the grid holds. */
  records?: ExportRow[];
}

export interface CollectedExport {
  rows: ExportRow[];
  columns: CsvColumn<ExportRow>[];
  groupRow?: { label: string; span: number }[];
  unsavedEdits: number;
}

function metaOf(column: any): DataTableColumnMeta {
  return (column?.columnDef?.meta ?? {}) as DataTableColumnMeta;
}

function rowsFor(table: any, which: ExportCsvOptions['rows'], selection: Readonly<Record<string, boolean>>): ExportRow[] {
  if (which === 'page') return table.getRowModel().rows;
  if (which === 'all') return table.getCoreRowModel().rows;
  const view: ExportRow[] = table.getPrePaginatedRowModel().rows;
  if (which !== 'selected') return view;
  return view.filter((r) => selection[r.id]);
}

/** Columns a default export takes: shown, holding a value or an export value, and not marked out. */
function defaultColumns(table: any, displayIds: readonly string[]): any[] {
  const out: any[] = [];
  for (const id of displayIds) {
    if (isBuiltInColumn(id)) continue;
    const column = table.getColumn(id);
    const meta = metaOf(column);
    if (!column || meta.exportable === false) continue;
    if (!meta.exportValue && !column.columnDef.accessorFn) continue;
    out.push(column);
  }
  return out;
}

/** The top-level header group each column sits under, merged across neighbours. */
function groupRowOf(columns: any[], nameOf: (id: string) => string): { label: string; span: number }[] | undefined {
  const tops = columns.map((c) => {
    let top = c;
    while (top.parent) top = top.parent;
    return top === c ? null : top;
  });
  if (tops.every((t) => t === null)) return undefined;
  const groups: { label: string; span: number }[] = [];
  let last: unknown;
  tops.forEach((top, i) => {
    if (i > 0 && top !== null && top === last) groups[groups.length - 1].span++;
    else groups.push({ label: top ? nameOf(top.id) : '', span: 1 });
    last = top;
  });
  return groups;
}

/**
 * Picks the rows, columns and per-cell values an export writes. Values are read
 * from the data plus the edit state captured at the start, not from the live
 * edit overlay, so a save, refetch or filter change while the CSV is being
 * built can't mix two states in one file.
 */
export function collectExport(input: CollectInput, options: ExportCsvOptions = {}): CollectedExport {
  const { table, edits, nameOf } = input;
  const rows = input.records ?? rowsFor(table, options.rows, input.rowSelection);
  const chosen = options.columns
    ? options.columns.filter((id) => !isBuiltInColumn(id)).map((id) => table.getColumn(id)).filter(Boolean)
    : defaultColumns(table, input.displayIds);
  const formatted = options.values === 'formatted';
  const hasEdits = Object.keys(edits).length > 0;

  const columns = chosen.map((column): CsvColumn<ExportRow> => {
    const id: string = column.id;
    const meta = metaOf(column);
    const type: ColumnType = meta.type ?? 'text';
    const custom = meta.exportValue;
    const format = meta.format;
    const read = rawReaderOf(column);
    const valueOf = hasEdits
      ? (row: ExportRow): unknown => {
          const edit = edits[row.id]?.[id];
          return edit ? edit.value : read(row.original, row.index);
        }
      : (row: ExportRow): unknown => read(row.original, row.index);
    if (custom) return { header: nameOf(id), kind: type, value: (row) => custom(row.original) };
    if (formatted) return { header: nameOf(id), kind: type, text: true, value: (row) => {
      const value = valueOf(row);
      return isBlank(value) ? undefined : displayText(value, type, format);
    } };
    return { header: nameOf(id), kind: type, value: valueOf };
  });

  let unsavedEdits = 0;
  if (hasEdits) {
    // exportValue columns read the record, so their edits never reach the file.
    const ids = new Set<string>(chosen.filter((c: any) => !metaOf(c).exportValue).map((c: any) => c.id));
    for (const row of rows) {
      const rowEdits = edits[row.id];
      if (!rowEdits) continue;
      for (const colId in rowEdits) if (ids.has(colId) && rowEdits[colId].status !== 'saved') unsavedEdits++;
    }
  }

  return {
    rows,
    columns,
    groupRow: options.columnGroups ? groupRowOf(chosen, nameOf) : undefined,
    unsavedEdits,
  };
}

/** `People-2026-12-20.csv`: the grid's label, or "export", plus the local date. */
export function defaultFileName(label: string | undefined, now: Date = new Date()): string {
  const base = (label ?? '').replace(/[\\/:*?"<>|]+/g, '-').trim() || 'export';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${base}-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.csv`;
}
