import { flexRender, type Header } from '@tanstack/react-table';
import { useLayoutEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { animateQuick, useMotion } from '../motion/motion';
import type { DataTableColumnMeta } from '../engine/columnMeta';
import { alignOf } from './Cell';
import { pinStyle, type ColumnPlacement } from './columnLayout';
import { ArrowIcon, FilterIcon, MoreIcon } from './icons';

interface HeaderCellProps {
  header: Header<any, any, unknown>;
  colIndex: number;
  placement: ColumnPlacement;
  isActive: boolean;
  sortDirection: false | 'asc' | 'desc';
  /** 1-based position in a multi-column sort, or 0. */
  sortPosition: number;
  isFiltered: boolean;
  filterOpen: boolean;
  menuOpen: boolean;
  showMenu: boolean;
  canResize: boolean;
  canReorder: boolean;
  dragging: boolean;
  onSort: (multi: boolean) => void;
  onOpenFilter: () => void;
  onOpenMenu: () => void;
  onResizeStart: (event: ReactPointerEvent<HTMLElement>) => void;
  onAutosize: () => void;
  onDragStart: (event: ReactPointerEvent<HTMLElement>) => void;
}

export function headerText(header: Header<any, any, unknown>): string {
  const def = header.column.columnDef.header;
  return typeof def === 'string' ? def : header.column.id;
}

export function HeaderCell(p: HeaderCellProps) {
  const { header, colIndex, placement, isActive, sortDirection, sortPosition } = p;
  const column = header.column;
  const meta = column.columnDef.meta as DataTableColumnMeta | undefined;
  const canSort = column.getCanSort();
  const canFilter = column.getCanFilter();
  const ariaSort = sortDirection === 'asc' ? 'ascending' : sortDirection === 'desc' ? 'descending' : undefined;
  const descId = `jdt-sortpos-${column.id}`;
  const motion = useMotion();
  const sortRef = useRef<HTMLSpanElement>(null);
  const lastDirection = useRef(sortDirection);
  useLayoutEffect(() => {
    const was = lastDirection.current;
    lastDirection.current = sortDirection;
    // Only a flip turns the arrow; an arrow that first appears does not move.
    if (!was || !sortDirection || was === sortDirection) return;
    animateQuick(motion, sortRef.current?.firstElementChild, [{ transform: 'rotate(180deg)' }, { transform: 'rotate(0deg)' }]);
  }, [sortDirection, motion]);
  const name = headerText(header);
  return (
    <div
      role="columnheader"
      className="jdt-header-cell"
      data-jdt-cell=""
      data-header="true"
      data-col-id={column.id}
      data-align={alignOf(meta)}
      data-sortable={canSort || undefined}
      data-active={isActive || undefined}
      data-pin={placement.pin || undefined}
      data-pin-edge={placement.edge || undefined}
      data-col-line={placement.line || undefined}
      data-dragging={p.dragging || undefined}
      aria-sort={ariaSort}
      aria-colindex={colIndex + 1}
      aria-describedby={sortPosition > 1 ? descId : undefined}
      tabIndex={isActive ? 0 : -1}
      style={{ gridColumn: colIndex + 1, ...pinStyle(placement) }}
      onClick={canSort ? (e) => p.onSort(e.shiftKey) : undefined}
      onPointerDown={p.canReorder ? p.onDragStart : undefined}
    >
      <span className="jdt-header-label">
        {header.isPlaceholder ? null : flexRender(column.columnDef.header, header.getContext())}
      </span>
      {sortDirection ? (
        <span ref={sortRef} className="jdt-sort" aria-hidden="true">
          <ArrowIcon direction={sortDirection} />
          {sortPosition > 0 ? <span className="jdt-sort-index">{sortPosition}</span> : null}
        </span>
      ) : null}
      {sortPosition > 1 ? (
        <span id={descId} className="jdt-visually-hidden">
          sort priority {sortPosition}
        </span>
      ) : null}
      {canFilter || p.showMenu ? (
        <span className="jdt-header-buttons">
          {canFilter ? (
            <button
              type="button"
              className="jdt-header-button jdt-filter-button"
              data-menu-toggle=""
              tabIndex={-1}
              aria-label={`Filter ${name}`}
              aria-haspopup="dialog"
              aria-expanded={p.filterOpen}
              data-filtered={p.isFiltered || undefined}
              onPointerDown={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => {
                e.stopPropagation();
                p.onOpenFilter();
              }}
            >
              <FilterIcon />
              {p.isFiltered ? <span className="jdt-filter-dot" /> : null}
            </button>
          ) : null}
          {p.showMenu ? (
            <button
              type="button"
              className="jdt-header-button jdt-menu-button"
              data-menu-toggle=""
              tabIndex={-1}
              aria-label={`${name} column menu`}
              aria-haspopup="menu"
              aria-expanded={p.menuOpen}
              onPointerDown={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => {
                e.stopPropagation();
                p.onOpenMenu();
              }}
            >
              <MoreIcon />
            </button>
          ) : null}
        </span>
      ) : null}
      {p.canResize ? (
        <span
          className="jdt-resize-handle"
          aria-hidden="true"
          onPointerDown={(e) => {
            e.stopPropagation();
            p.onResizeStart(e);
          }}
          onClick={(e) => e.stopPropagation()}
          onDoubleClick={(e) => {
            e.stopPropagation();
            p.onAutosize();
          }}
        />
      ) : null}
    </div>
  );
}

/** A group header spanning its columns. It isn't a keyboard stop: group headers have no actions. */
export function GroupHeaderCell({
  header,
  start,
  span,
  pin,
  line,
  offset,
}: {
  header: Header<any, any, unknown>;
  start: number;
  span: number;
  pin: 'start' | 'end' | false;
  line: boolean;
  offset: number;
}) {
  return (
    <div
      role="columnheader"
      className="jdt-header-cell jdt-group-header"
      data-pin={pin || undefined}
      data-col-line={line || undefined}
      aria-colindex={start + 1}
      aria-colspan={span}
      style={{
        gridColumn: `${start + 1} / span ${span}`,
        ...(pin === 'start' ? { left: offset } : pin === 'end' ? { right: offset } : undefined),
      }}
    >
      <span className="jdt-header-label">
        {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
      </span>
    </div>
  );
}
