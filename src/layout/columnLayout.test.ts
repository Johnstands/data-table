import { describe, expect, it } from 'vitest';
import { clampWidth, computeColumnLayout, moveColumn, moveColumnAfter, type LayoutColumn } from './columnLayout';

const col = (id: string, width?: number, extra: Partial<LayoutColumn> = {}): LayoutColumn => ({
  id,
  meta: width === undefined ? undefined : { width, minWidth: 40 },
  pin: false,
  ...extra,
});

describe('column layout', () => {
  it('stretches columns to fill the grid until the user sets a width', () => {
    const cols = [col('a', 100), col('b', 100)];
    const free = computeColumnLayout(cols, {}, 400);
    expect(free.widths).toEqual([200, 200]);
    expect(free.stretched).toBe(true);
    const sized = computeColumnLayout(cols, { a: 120 }, 400);
    expect(sized.widths).toEqual([120, 100]);
    expect(sized.stretched).toBe(false);
  });

  it('never stretches a fixed-width column, and gives the rounding remainder to the last stretchable one', () => {
    const layout = computeColumnLayout([col('sel', 44, { fixed: true }), col('a', 100), col('b', 100)], {}, 345);
    expect(layout.widths[0]).toBe(44);
    expect(layout.totalWidth).toBe(345);
  });

  it('keeps every width within the column minimum and maximum', () => {
    expect(clampWidth({ minWidth: 80, maxWidth: 200 }, 10)).toBe(80);
    expect(clampWidth({ minWidth: 80, maxWidth: 200 }, 900)).toBe(200);
    expect(clampWidth(undefined, 10)).toBe(60);
    const layout = computeColumnLayout([{ id: 'a', meta: { width: 100 }, pin: false }], { a: 5 }, 400);
    expect(layout.widths).toEqual([60]);
  });

  it('gives start-pinned columns offsets from the start and end-pinned ones from the end, and marks the edges', () => {
    const layout = computeColumnLayout(
      [
        col('s1', 50, { pin: 'start' }),
        col('s2', 70, { pin: 'start' }),
        col('c', 100),
        col('e1', 80, { pin: 'end' }),
        col('e2', 90, { pin: 'end' }),
      ],
      { s1: 50 },
      0,
    );
    const by = Object.fromEntries(layout.placements.map((p) => [p.id, p]));
    expect([by.s1.offset, by.s2.offset]).toEqual([0, 50]);
    expect([by.e1.offset, by.e2.offset]).toEqual([90, 0]);
    expect(layout.placements.filter((p) => p.edge).map((p) => p.id)).toEqual(['s2', 'e1']);
  });

  it('marks column lines only when asked, skipping the last column and pin edges', () => {
    const cols = [col('s1', 50, { pin: 'start' }), col('a', 100), col('b', 100), col('e1', 80, { pin: 'end' })];
    expect(computeColumnLayout(cols, {}, 0).placements.some((p) => p.line)).toBe(false);
    const lines = computeColumnLayout(cols, {}, 0, true).placements.map((p) => p.line);
    // s1 is the start edge and b sits beside the end edge: both edges draw their own line.
    expect(lines).toEqual([false, true, false, false]);
  });

  it('moves a column before another, or to the end', () => {
    expect(moveColumn(['a', 'b', 'c', 'd'], 'd', 'b')).toEqual(['a', 'd', 'b', 'c']);
    expect(moveColumn(['a', 'b', 'c', 'd'], 'a', null)).toEqual(['b', 'c', 'd', 'a']);
    expect(moveColumn(['a', 'b', 'c'], 'b', 'b')).toEqual(['a', 'b', 'c']);
    expect(moveColumnAfter(['a', 'b', 'c', 'd'], 'a', 'b')).toEqual(['b', 'a', 'c', 'd']);
    expect(moveColumnAfter(['a', 'b', 'c', 'd'], 'a', 'd')).toEqual(['b', 'c', 'd', 'a']);
  });
});
