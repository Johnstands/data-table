import { flexRender, type Cell as TanStackCell } from '@tanstack/react-table';
import { memo } from 'react';
import type { DataTableColumnMeta } from '../engine/columnMeta';
import { displayText } from '../engine/values';
import { DEFAULT_CELL } from './defaultCell';

interface CellProps {
  cell: TanStackCell<any, any, unknown>;
  rowId: string;
  rowIndex: number;
  colIndex: number;
  isActive: boolean;
  /** Changes whenever the row's data does, so memo re-renders on new data. */
  original: unknown;
}

export function alignOf(meta: DataTableColumnMeta | undefined): 'start' | 'center' | 'end' {
  return meta?.align ?? (meta?.type === 'number' ? 'end' : 'start');
}

export const Cell = memo(function Cell({ cell, rowId, rowIndex, colIndex, isActive }: CellProps) {
  const column = cell.column;
  const meta = column.columnDef.meta as DataTableColumnMeta | undefined;
  const isDefault = column.columnDef.cell === DEFAULT_CELL;
  return (
    <div
      role="gridcell"
      className="jdt-cell"
      data-jdt-cell=""
      data-row-id={rowId}
      data-col-id={column.id}
      data-align={alignOf(meta)}
      data-active={isActive || undefined}
      data-default={isDefault || undefined}
      aria-colindex={colIndex + 1}
      tabIndex={isActive ? 0 : -1}
      style={{ gridColumn: colIndex + 1 }}
      data-row-index={rowIndex}
    >
      {isDefault ? (
        <span className="jdt-text">{displayText(cell.getValue(), meta?.type ?? 'text', meta?.format)}</span>
      ) : (
        flexRender(column.columnDef.cell, cell.getContext())
      )}
    </div>
  );
});
