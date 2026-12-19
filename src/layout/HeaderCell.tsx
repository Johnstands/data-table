import { flexRender, type Header } from '@tanstack/react-table';
import type { DataTableColumnMeta } from '../engine/columnMeta';
import { alignOf } from './Cell';
import { ArrowIcon, FilterIcon } from './icons';

interface HeaderCellProps {
  header: Header<any, any, unknown>;
  colIndex: number;
  isActive: boolean;
  sortDirection: false | 'asc' | 'desc';
  /** 1-based position in a multi-column sort, or 0. */
  sortPosition: number;
  isFiltered: boolean;
  menuOpen: boolean;
  onSort: (multi: boolean) => void;
  onOpenFilter: (anchor: HTMLElement) => void;
}

export function headerText(header: Header<any, any, unknown>): string {
  const def = header.column.columnDef.header;
  return typeof def === 'string' ? def : header.column.id;
}

export function HeaderCell(p: HeaderCellProps) {
  const { header, colIndex, isActive, sortDirection, sortPosition } = p;
  const column = header.column;
  const meta = column.columnDef.meta as DataTableColumnMeta | undefined;
  const canSort = column.getCanSort();
  const canFilter = column.getCanFilter();
  const ariaSort = sortDirection === 'asc' ? 'ascending' : sortDirection === 'desc' ? 'descending' : undefined;
  const descId = `jdt-sortpos-${column.id}`;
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
      aria-sort={ariaSort}
      aria-colindex={colIndex + 1}
      aria-describedby={sortPosition > 1 ? descId : undefined}
      tabIndex={isActive ? 0 : -1}
      style={{ gridColumn: colIndex + 1 }}
      onClick={canSort ? (e) => p.onSort(e.shiftKey) : undefined}
    >
      <span className="jdt-header-label">
        {header.isPlaceholder ? null : flexRender(column.columnDef.header, header.getContext())}
      </span>
      {sortDirection ? (
        <span className="jdt-sort" aria-hidden="true">
          <ArrowIcon direction={sortDirection} />
          {sortPosition > 0 ? <span className="jdt-sort-index">{sortPosition}</span> : null}
        </span>
      ) : null}
      {sortPosition > 1 ? (
        <span id={descId} className="jdt-visually-hidden">
          sort priority {sortPosition}
        </span>
      ) : null}
      {canFilter ? (
        <button
          type="button"
          className="jdt-filter-button"
          tabIndex={-1}
          aria-label={`Filter ${headerText(header)}`}
          aria-haspopup="dialog"
          aria-expanded={p.menuOpen}
          data-filtered={p.isFiltered || undefined}
          onMouseDown={(e) => e.preventDefault()}
          onClick={(e) => {
            e.stopPropagation();
            p.onOpenFilter(e.currentTarget.closest('[data-jdt-cell]') as HTMLElement);
          }}
        >
          <FilterIcon />
          {p.isFiltered ? <span className="jdt-filter-dot" /> : null}
        </button>
      ) : null}
    </div>
  );
}
