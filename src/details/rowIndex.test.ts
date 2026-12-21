import { describe, expect, it } from 'vitest';
import { countBefore, openPositions } from './rowIndex';

describe('row index math', () => {
  const ids = Array.from({ length: 20 }, (_, i) => `r${i}`);
  const positions = openPositions(ids, (id) => id === 'r3' || id === 'r10');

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
