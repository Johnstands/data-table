import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent, MouseEvent as ReactMouseEvent, RefObject } from 'react';
import { focusablesIn, focusOutside } from './tabbables';

/** The active cell: a row id (`null` for the header row) and a column id. */
export interface ActiveCell {
  rowId: string | null;
  colId: string;
}

interface Options {
  gridRef: RefObject<HTMLDivElement | null>;
  rowIds: readonly string[];
  colIds: readonly string[];
  pageSize: number;
  scrollToRow: (index: number) => void;
  scrollToColumn: (index: number) => void;
  onHeaderSort: (colId: string, multi: boolean) => void;
  onOpenFilter: (colId: string) => void;
  /** Open the column menu for a header (Shift+F10 or the context-menu key). */
  onOpenMenu?: (colId: string) => void;
  /** Space on a cell. Returns true when it did something (row selection). */
  onSpace?: (cell: ActiveCell, shift: boolean) => boolean;
  /** Whether a body cell can be edited now. */
  isEditable?: (cell: ActiveCell) => boolean;
  /**
   * Open the cell's editor: with its value (Enter, F2), or starting from a
   * typed character. Returns true when an editor opened.
   */
  onStartEdit?: (cell: ActiveCell, typed?: string) => boolean;
  /**
   * Changes identity whenever sorting, filters or the search change. The
   * focused record is then scrolled into view; a data reload alone does not
   * scroll (it keeps the record focused where it is).
   */
  viewKey: unknown;
}

function cellSelector(cell: ActiveCell): string {
  const row = cell.rowId === null ? '[data-header="true"]' : `[data-row-id="${CSS.escape(cell.rowId)}"]`;
  return `[data-jdt-cell]${row}[data-col-id="${CSS.escape(cell.colId)}"]`;
}

/**
 * Spreadsheet-style focus: one cell is the grid's single Tab stop and arrow,
 * Home/End and Page keys move it. Focus follows the record (row id), so it
 * survives scrolling, sorting, filtering and data reloads. Enter or F2 moves
 * into a cell's own controls and Escape comes back out; Tab always leaves the
 * grid.
 */
export function useFocusController(o: Options) {
  const { gridRef, rowIds, colIds } = o;
  const [active, setActive] = useState<ActiveCell | null>(null);
  const [inside, setInside] = useState(false);
  const focusPending = useRef(false);
  const pointerDown = useRef(false);
  const lastRowIndex = useRef(0);
  const lastViewKey = useRef(o.viewKey);
  const optionsRef = useRef(o);
  optionsRef.current = o;

  // The cell that holds the Tab stop, even before the user has focused anything.
  const current: ActiveCell | null =
    active ?? (colIds.length ? { rowId: rowIds.length ? rowIds[0] : null, colId: colIds[0] } : null);
  const activeRowId = current?.rowId;
  const rowIndex = useMemo(() => (activeRowId == null ? -1 : rowIds.indexOf(activeRowId)), [rowIds, activeRowId]);
  const colIndex = current ? colIds.indexOf(current.colId) : -1;
  if (rowIndex >= 0) lastRowIndex.current = rowIndex;

  // Keep the active cell pointing at something that exists: when its record
  // was filtered out, move to the nearest remaining row, or to the header.
  useEffect(() => {
    if (!active) return;
    let next = active;
    if (!colIds.includes(active.colId)) {
      if (!colIds.length) return;
      next = { ...next, colId: colIds[0] };
    }
    if (next.rowId !== null && !rowIds.includes(next.rowId)) {
      const nearest = Math.min(lastRowIndex.current, rowIds.length - 1);
      next = { ...next, rowId: nearest >= 0 ? rowIds[nearest] : null };
      if (gridRef.current?.contains(document.activeElement)) focusPending.current = true;
    }
    if (next !== active) setActive(next);
  }, [active, rowIds, colIds, gridRef]);

  // After a sort, filter or search, bring the focused record into view.
  useEffect(() => {
    if (Object.is(lastViewKey.current, o.viewKey)) return;
    lastViewKey.current = o.viewKey;
    if (active && rowIndex >= 0) optionsRef.current.scrollToRow(rowIndex);
  }, [o.viewKey, rowIndex, active]);

  // Move DOM focus to the active cell after it renders.
  useLayoutEffect(() => {
    if (!focusPending.current || !current) return;
    const el = gridRef.current?.querySelector<HTMLElement>(cellSelector(current));
    if (el) {
      focusPending.current = false;
      el.focus({ preventScroll: true });
    }
  });

  const moveTo = useCallback(
    (cell: ActiveCell) => {
      const { scrollToRow, scrollToColumn } = optionsRef.current;
      setActive(cell);
      setInside(false);
      focusPending.current = true;
      const r = cell.rowId === null ? -1 : rowIds.indexOf(cell.rowId);
      if (r >= 0) scrollToRow(r);
      const c = colIds.indexOf(cell.colId);
      if (c >= 0) scrollToColumn(c);
    },
    [rowIds, colIds],
  );

  const focusActive = useCallback(() => {
    focusPending.current = true;
    setInside(false);
    setActive((a) => (a ? { ...a } : a));
  }, []);

  const onKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLDivElement>) => {
      if (!current) return;
      const grid = gridRef.current;
      if (!grid) return;
      const cellEl = (event.target as HTMLElement).closest<HTMLElement>('[data-jdt-cell]');

      if (event.key === 'Tab') {
        if (inside && cellEl) {
          // Inside a cell, Tab cycles through that cell's controls.
          const items = focusablesIn(cellEl);
          if (items.length) {
            event.preventDefault();
            const at = items.indexOf(event.target as HTMLElement);
            const step = event.shiftKey ? -1 : 1;
            items[(at + step + items.length) % items.length].focus();
          }
          return;
        }
        event.preventDefault();
        focusOutside(grid, event.shiftKey ? 'previous' : 'next');
        return;
      }

      if (inside) {
        if (event.key === 'Escape') {
          event.preventDefault();
          focusActive();
        }
        return;
      }

      const isHeader = current.rowId === null;
      const lastRow = rowIds.length - 1;
      const lastCol = colIds.length - 1;
      const ctrl = event.ctrlKey || event.metaKey;
      let r = rowIndex;
      let c = Math.max(0, colIndex);
      switch (event.key) {
        case 'ContextMenu':
        case 'F10':
          if (!isHeader || (event.key === 'F10' && !event.shiftKey)) return;
          event.preventDefault();
          optionsRef.current.onOpenMenu?.(current.colId);
          return;
        case 'ArrowRight':
          c = Math.min(lastCol, c + 1);
          break;
        case 'ArrowLeft':
          c = Math.max(0, c - 1);
          break;
        case 'ArrowDown':
          if (isHeader && event.altKey) {
            event.preventDefault();
            optionsRef.current.onOpenFilter(current.colId);
            return;
          }
          r = Math.min(lastRow, r + 1);
          break;
        case 'ArrowUp':
          r = Math.max(-1, r - 1);
          break;
        case 'Home':
          c = 0;
          if (ctrl) r = lastRow >= 0 ? 0 : -1;
          break;
        case 'End':
          c = lastCol;
          if (ctrl) r = lastRow;
          break;
        case 'PageDown':
          r = Math.min(lastRow, r + o.pageSize);
          break;
        case 'PageUp':
          r = Math.max(isHeader ? -1 : 0, r - o.pageSize);
          break;
        case ' ':
          if (optionsRef.current.onSpace?.(current, event.shiftKey)) event.preventDefault();
          return;
        case 'Enter':
        case 'F2':
          event.preventDefault();
          if (isHeader) {
            if (event.key === 'Enter') optionsRef.current.onHeaderSort(current.colId, event.shiftKey);
            return;
          }
          // On an editable cell, F2 edits; Enter edits too unless the cell has
          // its own buttons or links, which Enter still moves into (KTD17).
          if (optionsRef.current.isEditable?.(current)) {
            const controls = cellEl ? focusablesIn(cellEl).length > 0 : false;
            if (event.key === 'F2' || !controls) {
              optionsRef.current.onStartEdit?.(current);
              return;
            }
          }
          if (cellEl) {
            const items = focusablesIn(cellEl);
            if (items.length) {
              setInside(true);
              items[0].focus();
            }
          }
          return;
        default:
          // Typing a character on an editable cell starts editing with it.
          if (
            !isHeader &&
            event.key.length === 1 &&
            !ctrl &&
            !event.altKey &&
            optionsRef.current.onStartEdit?.(current, event.key)
          ) {
            event.preventDefault();
          }
          return;
      }
      event.preventDefault();
      moveTo({ rowId: r < 0 ? null : rowIds[r], colId: colIds[c] });
    },
    [current, inside, rowIds, colIds, rowIndex, colIndex, o.pageSize, gridRef, moveTo, focusActive],
  );

  const onMouseDown = useCallback(() => {
    pointerDown.current = true;
    requestAnimationFrame(() => {
      pointerDown.current = false;
    });
  }, []);

  const onFocus = useCallback(
    (event: React.FocusEvent<HTMLDivElement>) => {
      const grid = gridRef.current;
      const target = event.target as HTMLElement;
      const cellEl = target.closest<HTMLElement>('[data-jdt-cell]');
      if (!grid || !cellEl) return;
      const cell: ActiveCell = {
        rowId: cellEl.dataset.header === 'true' ? null : (cellEl.dataset.rowId ?? null),
        colId: cellEl.dataset.colId ?? '',
      };
      if (target === cellEl) {
        setActive(cell);
        setInside(false);
        return;
      }
      // Focus landed on a control inside a cell.
      if (pointerDown.current) {
        // A click: make that cell active and work inside it.
        setActive(cell);
        setInside(true);
        return;
      }
      const fromOutside = !event.relatedTarget || !grid.contains(event.relatedTarget as Node);
      if (fromOutside && !inside) {
        // Keyboard focus from outside never stops on a cell's control.
        focusActive();
      }
    },
    [gridRef, inside, focusActive],
  );

  return {
    active: current,
    rowIndex,
    colIndex,
    inside,
    onKeyDown,
    onMouseDown: onMouseDown as (e: ReactMouseEvent) => void,
    onFocus,
    focusActive,
    focusCell: moveTo,
  };
}
