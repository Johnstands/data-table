import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent, MouseEvent as ReactMouseEvent, RefObject } from 'react';
import { focusablesIn, focusOutside } from './tabbables';
import { ownedBy, ownPanelOf, PANEL_COLUMN_ID, type ScrollPart } from '../details/boundary';

// Whether Tab is down, so focus that arrives from outside can tell the
// browser's Tab order apart from a click or a script. The browser moves focus
// between the key's down and up.
let tabDown = false;
let tabTracking = false;
function trackTabKey() {
  if (tabTracking || typeof document === 'undefined') return;
  tabTracking = true;
  document.addEventListener('keydown', (e) => (tabDown = e.key === 'Tab'), true);
  document.addEventListener('keyup', () => (tabDown = false), true);
  document.addEventListener('pointerdown', () => (tabDown = false), true);
}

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
  /** Bring a row into view: the row itself, or its details panel. */
  scrollToRow: (index: number, part?: ScrollPart) => void;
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
  /** Whether a row has an open details panel, which is a focus stop under it. */
  hasPanel?: (rowId: string) => boolean;
  /** Changes whenever panels open or close. */
  panelsKey?: unknown;
  /** Where focus goes when the focused panel closes. Defaults to the first column. */
  panelFallbackColId?: string;
  /** Enter on a body cell, before editing or moving into its controls. Return true when handled. */
  onEnterCell?: (cell: ActiveCell) => boolean;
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
  useEffect(trackTabKey, []);
  const lastRowIndex = useRef(0);
  // The column focus came from when it moved onto a panel, to go back to.
  const panelFromCol = useRef<string | null>(null);
  const lastViewKey = useRef(o.viewKey);
  const optionsRef = useRef(o);
  optionsRef.current = o;

  // The cell that holds the Tab stop, even before the user has focused anything.
  const current: ActiveCell | null =
    active ?? (colIds.length ? { rowId: rowIds.length ? rowIds[0] : null, colId: colIds[0] } : null);
  const currentRef = useRef(current);
  currentRef.current = current;
  const activeRowId = current?.rowId;
  const rowIndex = useMemo(() => (activeRowId == null ? -1 : rowIds.indexOf(activeRowId)), [rowIds, activeRowId]);
  const colIndex = current ? colIds.indexOf(current.colId) : -1;
  if (rowIndex >= 0) lastRowIndex.current = rowIndex;

  // Keep the active cell pointing at something that exists: when its record
  // was filtered out, move to the nearest remaining row, or to the header.
  useEffect(() => {
    if (!active) return;
    let next = active;
    if (active.colId !== PANEL_COLUMN_ID && !colIds.includes(active.colId)) {
      if (!colIds.length) return;
      next = { ...next, colId: colIds[0] };
    }
    const focusHere = () => {
      const el = document.activeElement;
      return !el || el === document.body || !!gridRef.current?.contains(el);
    };
    if (next.rowId !== null && !rowIds.includes(next.rowId)) {
      const nearest = Math.min(lastRowIndex.current, rowIds.length - 1);
      next = { ...next, rowId: nearest >= 0 ? rowIds[nearest] : null };
      if (focusHere()) focusPending.current = true;
    }
    // A focused panel that closed hands focus to its row's chevron.
    if (next.colId === PANEL_COLUMN_ID && (next.rowId === null || !optionsRef.current.hasPanel?.(next.rowId))) {
      const fallback = optionsRef.current.panelFallbackColId;
      next = { ...next, colId: fallback && colIds.includes(fallback) ? fallback : (colIds[0] ?? '') };
      setInside(false);
      if (focusHere()) focusPending.current = true;
    }
    if (next !== active) setActive(next);
  }, [active, rowIds, colIds, gridRef, o.panelsKey]);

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
      if (r >= 0) scrollToRow(r, cell.colId === PANEL_COLUMN_ID ? 'panel' : 'row');
      const c = colIds.indexOf(cell.colId);
      if (c >= 0) scrollToColumn(c);
    },
    [rowIds, colIds],
  );

  const focusActive = useCallback(() => {
    focusPending.current = true;
    setInside(false);
    // A new object, so the focus effect runs even when nothing else changes;
    // with no active cell yet, the cell that shows as the Tab stop.
    setActive((a) => (a ? { ...a } : currentRef.current && { ...currentRef.current }));
  }, []);

  const onKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLDivElement>) => {
      if (!current) return;
      const grid = gridRef.current;
      if (!grid) return;
      if (!ownedBy(event.target, grid)) {
        // A key from a grid nested in a panel: it handles its own keys. The
        // one it leaves, Escape, comes back out to the panel.
        const panel = ownPanelOf(event.target, grid);
        if (!panel || event.defaultPrevented || event.key !== 'Escape') return;
        event.preventDefault();
        setActive({ rowId: panel.dataset.rowId ?? null, colId: PANEL_COLUMN_ID });
        focusActive();
        return;
      }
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
      const hasPanel = (id: string | undefined) => !!id && !!optionsRef.current.hasPanel?.(id);
      // On a panel: Up and Down leave it, Enter goes into its content.
      if (current.colId === PANEL_COLUMN_ID && current.rowId !== null) {
        const back = panelFromCol.current && colIds.includes(panelFromCol.current) ? panelFromCol.current : colIds[0];
        switch (event.key) {
          case 'ArrowDown':
            event.preventDefault();
            if (rowIndex < rowIds.length - 1) moveTo({ rowId: rowIds[rowIndex + 1], colId: back });
            return;
          case 'ArrowUp':
            event.preventDefault();
            moveTo({ rowId: current.rowId, colId: back });
            return;
          case 'ArrowLeft':
          case 'ArrowRight':
          case 'Home':
          case 'End':
            event.preventDefault();
            return;
          case 'Enter':
          case 'F2': {
            event.preventDefault();
            const items = cellEl ? focusablesIn(cellEl).filter((el) => el !== cellEl) : [];
            const first = items.find((el) => el.tabIndex >= 0) ?? items[0];
            if (first) {
              setInside(true);
              first.focus();
            }
            return;
          }
          default:
            return;
        }
      }
      const toPanel = (rowId: string) => {
        panelFromCol.current = current.colId;
        moveTo({ rowId, colId: PANEL_COLUMN_ID });
      };
      if (!isHeader && !event.ctrlKey && !event.metaKey && !event.altKey) {
        if (event.key === 'ArrowDown' && hasPanel(current.rowId!)) {
          event.preventDefault();
          toPanel(current.rowId!);
          return;
        }
        if (event.key === 'ArrowUp' && rowIndex > 0 && hasPanel(rowIds[rowIndex - 1])) {
          event.preventDefault();
          toPanel(rowIds[rowIndex - 1]);
          return;
        }
      }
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
          if (event.key === 'Enter' && optionsRef.current.onEnterCell?.(current)) return;
          // On an editable cell, F2 edits; Enter edits too unless the cell has
          // its own buttons or links, which Enter still moves into .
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
      if (!grid) return;
      const fromOutside = !event.relatedTarget || !grid.contains(event.relatedTarget as Node);
      // The browser's Tab order can reach panel content; the grid is one Tab stop.
      const tabbedIntoPanel = fromOutside && tabDown && !!target.closest('[data-jdt-panel]');
      if (tabbedIntoPanel) {
        focusActive();
        return;
      }
      if (!ownedBy(target, grid)) {
        // Focus went into a grid nested in a panel: that panel is where this grid is.
        const panel = ownPanelOf(target, grid);
        if (panel) {
          setActive({ rowId: panel.dataset.rowId ?? null, colId: PANEL_COLUMN_ID });
          setInside(true);
        }
        return;
      }
      const cellEl = target.closest<HTMLElement>('[data-jdt-cell]');
      if (!cellEl) return;
      const cell: ActiveCell = {
        rowId: cellEl.dataset.header === 'true' ? null : (cellEl.dataset.rowId ?? null),
        colId: cellEl.dataset.colId ?? '',
      };
      if (target === cellEl) {
        setActive(cell);
        setInside(false);
        return;
      }
      // Focus landed on a control inside a cell. Inside a panel's content that
      // panel is the active spot however focus got there, so closing it brings
      // focus back to its row.
      if (pointerDown.current || cell.colId === PANEL_COLUMN_ID) {
        // A click: make that cell active and work inside it.
        setActive(cell);
        setInside(true);
        return;
      }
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
