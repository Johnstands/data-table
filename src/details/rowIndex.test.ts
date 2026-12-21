import { describe, expect, it } from 'vitest';
import { countBefore, openPositions } from './rowIndex';

describe('row index math', () => {
  const ids = Array.from({ length: 20 }, (_, i) => `r${i}`);
  const positionOf = new Map(ids.map((id, i) => [id, i]));
  // r99 isn't in the view; r5 is open in the state but can't open.
  const positions = openPositions(['r10', 'r99', 'r3', 'r5'], positionOf, (id) => id !== 'r5');

  it('finds the open rows in view order', () => {
    expect(positions).toEqual([3, 10]);
  });
  it('counts the open panels above a row', () => {
    expect(countBefore(positions, 12)).toBe(2);
    expect(countBefore(positions, 10)).toBe(1);
    expect(countBefore(positions, 3)).toBe(0);
    expect(countBefore(positions, 0)).toBe(0);
    expect(countBefore([], 5)).toBe(0);
  });
});
