import type { CSSProperties } from 'react';
import type { DataTableColumnMeta } from '../engine/columnMeta';

export const DEFAULT_WIDTH = 160;
export const DEFAULT_MIN_WIDTH = 60;
/** Upper bound when a column sets no `maxWidth`. */
export const DEFAULT_MAX_WIDTH = 2000;

/** What the layout needs to know about one visible leaf column. */
export interface LayoutColumn {
  id: string;
  meta: DataTableColumnMeta | undefined;
  /** Where the column is pinned. */
  pin: 'start' | 'end' | false;
  /** Fixed-width columns (the selection checkbox) never stretch. */
  fixed?: boolean;
}

/** Where one column sits, for rendering. */
export interface ColumnPlacement {
  id: string;
  width: number;
  pin: 'start' | 'end' | false;
  /** Sticky offset from the start edge (start-pinned) or end edge (end-pinned). */
  offset: number;
  /** The last start-pinned or first end-pinned column, which draws the edge shadow. */
  edge: boolean;
  /**
   * With column borders on, draw the line at this column's end. Not after the
   * last column (the grid's border is there) or beside a pin edge, which
   * draws its own line. Always false with column borders off.
   */
  line: boolean;
}

export interface ColumnLayout {
  placements: ColumnPlacement[];
  widths: number[];
  totalWidth: number;
  template: string;
  /** True while widths are stretched to fill the grid (no user-set widths yet). */
  stretched: boolean;
}

export function minWidthOf(meta: DataTableColumnMeta | undefined): number {
  return meta?.minWidth ?? DEFAULT_MIN_WIDTH;
}

export function maxWidthOf(meta: DataTableColumnMeta | undefined): number {
  return Math.max(minWidthOf(meta), meta?.maxWidth ?? DEFAULT_MAX_WIDTH);
}

export function clampWidth(meta: DataTableColumnMeta | undefined, width: number): number {
  return Math.round(Math.min(maxWidthOf(meta), Math.max(minWidthOf(meta), width)));
}

/**
 * Display order, widths and sticky offsets. `columns` must already be in
 * display order: start-pinned, then unpinned, then end-pinned.
 *
 * Until the user sets any width (`sizing` is empty), columns narrower in
 * total than `available` are stretched to fill it, as in 0.1. Once any width
 * is set, nothing stretches, so a resize never makes other columns jump.
 */
export function computeColumnLayout(
  columns: readonly LayoutColumn[],
  sizing: Readonly<Record<string, number>>,
  available: number,
  lines = false,
): ColumnLayout {
  const userSized = Object.keys(sizing).length > 0;
  const base = columns.map((c) => clampWidth(c.meta, sizing[c.id] ?? c.meta?.width ?? DEFAULT_WIDTH));
  let widths = base;
  const baseTotal = base.reduce((a, b) => a + b, 0);
  const stretchable = base.reduce((sum, w, i) => sum + (columns[i].fixed ? 0 : w), 0);
  const stretched = !userSized && baseTotal > 0 && available > baseTotal && stretchable > 0;
  if (stretched) {
    const scale = (available - (baseTotal - stretchable)) / stretchable;
    widths = base.map((w, i) => (columns[i].fixed ? w : Math.floor(w * scale)));
    // Give the rounding remainder to the last stretchable column.
    let last = widths.length - 1;
    while (last > 0 && columns[last].fixed) last--;
    widths[last] += available - widths.reduce((a, b) => a + b, 0);
  }

  const placements: ColumnPlacement[] = columns.map((c, i) => ({
    id: c.id,
    width: widths[i],
    pin: c.pin,
    offset: 0,
    edge: false,
    line: false,
  }));
  let start = 0;
  let lastStart = -1;
  for (let i = 0; i < placements.length && placements[i].pin === 'start'; i++) {
    placements[i].offset = start;
    start += placements[i].width;
    lastStart = i;
  }
  let end = 0;
  let firstEnd = -1;
  for (let i = placements.length - 1; i >= 0 && placements[i].pin === 'end'; i--) {
    placements[i].offset = end;
    end += placements[i].width;
    firstEnd = i;
  }
  if (lastStart >= 0) placements[lastStart].edge = true;
  if (firstEnd >= 0) placements[firstEnd].edge = true;
  if (lines) {
    for (let i = 0; i < placements.length - 1; i++) {
      placements[i].line = i !== lastStart && i !== firstEnd - 1;
    }
  }

  const totalWidth = widths.reduce((a, b) => a + b, 0);
  return { placements, widths, totalWidth, template: widths.map((w) => `${w}px`).join(' '), stretched };
}

/** Inline styles that keep a pinned cell stuck to its edge while scrolling sideways. */
export function pinStyle(p: ColumnPlacement): CSSProperties | undefined {
  if (!p.pin) return undefined;
  return p.pin === 'start' ? { left: p.offset } : { right: p.offset };
}

/**
 * The new column order after moving `id` to sit before `beforeId` (or to the
 * end when `beforeId` is null). `order` is the full current order of every
 * leaf column id, hidden ones included.
 */
export function moveColumn(order: readonly string[], id: string, beforeId: string | null): string[] {
  if (id === beforeId) return [...order];
  const next = order.filter((x) => x !== id);
  const at = beforeId === null ? next.length : next.indexOf(beforeId);
  next.splice(at < 0 ? next.length : at, 0, id);
  return next;
}

/** The new column order after moving `id` to sit right after `afterId`. */
export function moveColumnAfter(order: readonly string[], id: string, afterId: string): string[] {
  const rest = order.filter((x) => x !== id);
  const at = rest.indexOf(afterId);
  return moveColumn(order, id, at >= 0 && at + 1 < rest.length ? rest[at + 1] : null);
}
