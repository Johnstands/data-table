import { defaultRangeExtractor, useVirtualizer, type Range } from '@tanstack/react-virtual';
import { useCallback, useLayoutEffect, useMemo, useRef, type RefObject } from 'react';

interface Options {
  scrollRef: RefObject<HTMLDivElement | null>;
  rowCount: number;
  rowHeight: number;
  /** Total height of the header rows, group rows included. */
  headerHeight: number;
  columnWidths: readonly number[];
  /** Row indexes that must stay rendered (the focused row). */
  pinnedRows: readonly number[];
  /** Column indexes that must stay rendered (pinned columns, the focused column, an open menu's column). */
  pinnedColumns: readonly number[];
  /**
   * With row details: each row's id, in display order, and a row's total
   * height, its panel included. Without them rows are a fixed height.
   */
  details?: { rowIds: readonly string[]; sizeOf: (index: number) => number };
}

/**
 * A range extractor that also keeps `pinned` indexes rendered. An index can be
 * pinned for several reasons at once (a pinned column that also has focus),
 * so each appears once.
 */
export function withPinned(pinned: readonly number[]) {
  return (range: Range) => {
    const indexes = defaultRangeExtractor(range);
    const extra = [...new Set(pinned)].filter((i) => i >= 0 && i < range.count && !indexes.includes(i));
    return extra.length ? [...indexes, ...extra].sort((a, b) => a - b) : indexes;
  };
}

/**
 * Row and column virtualizers for the grid. Rows have a fixed height per
 * density; with row details an open row adds its panel's height. The focused row and column are
 * always part of the rendered range, so focus never drops to the page.
 */
export function useGridVirtualizers(o: Options) {
  // A new extractor whenever the pinned indexes change, so the virtualizer
  // recomputes its range even when the scroll position did not move.
  const pinnedRowsKey = o.pinnedRows.join(',');
  const pinnedColumnsKey = o.pinnedColumns.join(',');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const rowExtractor = useCallback(withPinned(o.pinnedRows), [pinnedRowsKey]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const columnExtractor = useCallback(withPinned(o.pinnedColumns), [pinnedColumnsKey]);

  // With row details, sizes are keyed by row id so a sort never gives one row
  // another's panel height. The key function changes with the row order, which
  // is what makes the virtualizer lay the rows out again.
  const sizeOfRef = useRef(o.details?.sizeOf);
  sizeOfRef.current = o.details?.sizeOf;
  const detailIds = o.details?.rowIds;
  const getItemKey = useMemo(
    () => (detailIds ? (i: number) => detailIds[i] ?? i : undefined),
    [detailIds],
  );
  const rowHeight = o.rowHeight;
  const estimateSize = useCallback((i: number) => sizeOfRef.current?.(i) ?? rowHeight, [rowHeight]);

  const rows = useVirtualizer({
    count: o.rowCount,
    getScrollElement: () => o.scrollRef.current,
    estimateSize,
    ...(getItemKey ? { getItemKey } : null),
    overscan: 8,
    // Rows start below the sticky header.
    paddingStart: o.headerHeight,
    scrollPaddingStart: o.headerHeight,
    rangeExtractor: rowExtractor,
  });

  const widths = o.columnWidths;
  const columns = useVirtualizer({
    horizontal: true,
    count: widths.length,
    getScrollElement: () => o.scrollRef.current,
    estimateSize: (i) => widths[i] ?? 150,
    overscan: 2,
    rangeExtractor: columnExtractor,
  });

  // Fixed sizes: drop each axis's cached sizes only when that axis changes.
  // Re-measuring rows means rebuilding a position for every row, so a column
  // resize, which changes widths on every pointer move, must not do it.
  const lastRowHeight = useRef(o.rowHeight);
  useLayoutEffect(() => {
    const oldHeight = lastRowHeight.current;
    if (oldHeight === o.rowHeight) return;
    lastRowHeight.current = o.rowHeight;
    const scroller = o.scrollRef.current;
    // Keep the first visible row in place across a density change. With row
    // details heights vary, so the row is found from the layout, not divided out.
    const firstRow = scroller
      ? detailIds
        ? (rows.getVirtualItemForOffset(scroller.scrollTop)?.index ?? 0)
        : Math.floor(scroller.scrollTop / oldHeight)
      : 0;
    rows.measure();
    if (scroller) {
      scroller.scrollTop = detailIds
        ? (rows.getOffsetForIndex(firstRow, 'start')?.[0] ?? 0)
        : firstRow * o.rowHeight;
    }
  }, [rows, o.rowHeight, o.scrollRef]);

  const widthsKey = widths.join(',');
  const lastWidthsKey = useRef(widthsKey);
  useLayoutEffect(() => {
    if (lastWidthsKey.current === widthsKey) return;
    lastWidthsKey.current = widthsKey;
    columns.measure();
  }, [columns, widthsKey]);

  return { rows, columns };
}
