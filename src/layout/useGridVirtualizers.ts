import { defaultRangeExtractor, useVirtualizer, type Range } from '@tanstack/react-virtual';
import { useCallback, useLayoutEffect, useRef, type RefObject } from 'react';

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
 * Row and column virtualizers for the grid. Rows have a fixed
 * height per density, so nothing is measured. The focused row and column are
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

  const rows = useVirtualizer({
    count: o.rowCount,
    getScrollElement: () => o.scrollRef.current,
    estimateSize: () => o.rowHeight,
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

  // Fixed sizes: when density or widths change, drop the cached sizes.
  const sizeKey = `${o.rowHeight}|${widths.join(',')}`;
  const lastSizeKey = useRef(sizeKey);
  useLayoutEffect(() => {
    if (lastSizeKey.current === sizeKey) return;
    const scroller = o.scrollRef.current;
    const [oldHeight] = lastSizeKey.current.split('|').map(Number);
    lastSizeKey.current = sizeKey;
    // Keep the first visible row in place across a density change.
    const firstRow = scroller && oldHeight ? Math.floor(scroller.scrollTop / oldHeight) : 0;
    rows.measure();
    columns.measure();
    if (scroller && oldHeight !== o.rowHeight) scroller.scrollTop = firstRow * o.rowHeight;
  }, [sizeKey, rows, columns, o.rowHeight, o.scrollRef]);

  return { rows, columns };
}
