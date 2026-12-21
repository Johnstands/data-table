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
  /** Folding away with motion: still drawn at `top`, but inert and hidden from screen readers. */
  folding?: boolean;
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
    // The observer reports the size on first observing and on every change,
    // after layout, so reading it never forces an extra layout.
    const observer = new ResizeObserver((entries) => {
      const entry = entries[entries.length - 1];
      const height = entry.borderBoxSize?.[0]?.blockSize ?? el.offsetHeight;
      if (!live.current.hidden && !live.current.folding && height > 0) live.current.onSize(live.current.rowId, height);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  // Measure before the first paint, so a panel never shows at its estimated height.
  useLayoutEffect(() => {
    if (!p.hidden && ref.current) p.onSize(p.rowId, ref.current.offsetHeight);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.hidden]);

  return (
    <div
      role="row"
      className="jdt-detail-row"
      aria-label={p.label}
      aria-rowindex={p.hidden || p.folding ? undefined : p.rowIndex}
      aria-hidden={p.hidden || p.folding || undefined}
      data-hidden={p.hidden || undefined}
      data-closing={p.folding || undefined}
      inert={p.folding || undefined}
      style={{ width: p.stripWidth, transform: p.hidden ? undefined : `translateY(${p.top}px)` }}
    >
      <div
        ref={ref}
        role="gridcell"
        id={p.id}
        className="jdt-detail"
        aria-colspan={p.colCount}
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
