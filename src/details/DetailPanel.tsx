import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { PANEL_COLUMN_ID } from './boundary';

interface Props {
  rowId: string;
  id: string;
  /** Offset from the top of the body; ignored when hidden. */
  top: number;
  /** Width of the whole row, so the panel's strip spans every column. */
  stripWidth: number;
  /** Width of the visible area, which the panel keeps while the columns scroll. */
  viewWidth: number;
  maxHeight: number;
  hidden: boolean;
  isActive: boolean;
  rowIndex: number;
  colCount: number;
  label: string;
  onSize: (rowId: string, height: number) => void;
  children: ReactNode;
}

/**
 * A row's details panel: a row of one cell spanning every column. Hidden
 * panels stay mounted, out of layout and out of the accessibility tree, so
 * their content keeps its state.
 */
export function DetailPanel(p: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const live = useRef(p);
  live.current = p;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      if (!live.current.hidden) live.current.onSize(live.current.rowId, el.offsetHeight);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  // Showing a panel again reports its height at once.
  useLayoutEffect(() => {
    if (!p.hidden && ref.current) p.onSize(p.rowId, ref.current.offsetHeight);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.hidden]);

  return (
    <div
      role="row"
      className="jdt-detail-row"
      aria-rowindex={p.hidden ? undefined : p.rowIndex}
      aria-hidden={p.hidden || undefined}
      data-hidden={p.hidden || undefined}
      style={p.hidden ? { width: p.stripWidth } : { transform: `translateY(${p.top}px)`, width: p.stripWidth }}
    >
      <div
        ref={ref}
        role="gridcell"
        id={p.id}
        className="jdt-detail"
        aria-colspan={p.colCount}
        aria-label={p.label}
        tabIndex={p.isActive ? 0 : -1}
        data-jdt-cell=""
        data-jdt-panel=""
        data-row-id={p.rowId}
        data-col-id={PANEL_COLUMN_ID}
        data-active={p.isActive || undefined}
        style={{ width: p.viewWidth, maxHeight: p.maxHeight }}
      >
        {p.children}
      </div>
    </div>
  );
}
