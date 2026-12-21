import { flexRender, type Cell as TanStackCell } from '@tanstack/react-table';
import { memo, useLayoutEffect, useRef, type ReactNode } from 'react';
import { flash, useMotion } from '../motion/motion';
import type { CellEdit, CellEditStatus } from '../editing/editState';
import type { DataTableColumnMeta } from '../engine/columnMeta';
import { displayText } from '../engine/values';
import { pinStyle, type ColumnPlacement } from './columnLayout';
import { DEFAULT_CELL } from './defaultCell';

interface CellProps {
  cell: TanStackCell<any, any, unknown>;
  rowId: string;
  rowIndex: number;
  colIndex: number;
  placement: ColumnPlacement;
  isActive: boolean;
  /** Changes whenever the row's data does, so memo re-renders on new data. */
  original: unknown;
  /** The cell's unsaved, saving or failed edit, if any. */
  edit?: CellEdit;
  /** The column and row allow editing: shows the edit cue. */
  editable?: boolean;
  /** The open editor, when this cell is being edited. */
  editor?: ReactNode;
}

const STATUS_TEXT: Partial<Record<CellEditStatus, string>> = { held: 'unsaved', saving: 'saving', failed: 'not saved' };

/**
 * Cells depend on a placement's pin side, offset and edge, not its width: the
 * row's grid template sizes them. The layout builds new placement objects on
 * every resize step, so comparing values keeps a column drag from re-rendering
 * every visible cell.
 */
function sameCell(a: CellProps, b: CellProps): boolean {
  return (
    a.cell === b.cell &&
    a.rowId === b.rowId &&
    a.rowIndex === b.rowIndex &&
    a.colIndex === b.colIndex &&
    a.isActive === b.isActive &&
    a.original === b.original &&
    a.edit === b.edit &&
    a.editable === b.editable &&
    a.editor === b.editor &&
    a.placement.pin === b.placement.pin &&
    a.placement.offset === b.placement.offset &&
    a.placement.edge === b.placement.edge
  );
}

export function alignOf(meta: DataTableColumnMeta | undefined): 'start' | 'center' | 'end' {
  return meta?.align ?? (meta?.type === 'number' ? 'end' : 'start');
}

export const Cell = memo(function Cell({ cell, rowId, rowIndex, colIndex, placement, isActive, edit, editable, editor }: CellProps) {
  const column = cell.column;
  const meta = column.columnDef.meta as DataTableColumnMeta | undefined;
  const isDefault = column.columnDef.cell === DEFAULT_CELL;
  // With motion on, a value that finished saving flashes once.
  const motion = useMotion();
  const ref = useRef<HTMLDivElement>(null);
  const lastStatus = useRef(edit?.status);
  useLayoutEffect(() => {
    const was = lastStatus.current;
    lastStatus.current = edit?.status;
    if (was === 'saving' && (!edit || edit.status === 'saved')) flash(motion, ref.current);
  }, [edit, motion]);
  return (
    <div
      ref={ref}
      role="gridcell"
      className="jdt-cell"
      data-jdt-cell=""
      data-row-id={rowId}
      data-col-id={column.id}
      data-align={alignOf(meta)}
      data-active={isActive || undefined}
      data-default={isDefault || undefined}
      data-pin={placement.pin || undefined}
      data-pin-edge={placement.edge || undefined}
      data-editable={editable || undefined}
      data-editing={editor ? '' : undefined}
      data-edit-status={edit && edit.status !== 'saved' ? edit.status : undefined}
      data-edit-error={edit?.status === 'failed' ? edit.error : undefined}
      aria-colindex={colIndex + 1}
      tabIndex={isActive ? 0 : -1}
      style={{ gridColumn: colIndex + 1, ...pinStyle(placement) }}
      data-row-index={rowIndex}
    >
      {isDefault ? (
        <span className="jdt-text">{displayText(cell.getValue(), meta?.type ?? 'text', meta?.format)}</span>
      ) : (
        flexRender(column.columnDef.cell, cell.getContext())
      )}
      {edit && STATUS_TEXT[edit.status] ? (
        <span className="jdt-visually-hidden">
          {`, ${STATUS_TEXT[edit.status]}${edit.status === 'failed' && edit.error ? `: ${edit.error}` : ''}`}
        </span>
      ) : null}
      {editor}
    </div>
  );
}, sameCell);

