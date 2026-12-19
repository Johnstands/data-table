import { describe, expect, it } from 'vitest';
import { withPinned } from './useGridVirtualizers';

describe('withPinned', () => {
  it('adds pinned indexes outside the range once each, in order', () => {
    const extract = withPinned([0, 0, 9, 3]);
    expect(extract({ startIndex: 4, endIndex: 6, overscan: 0, count: 20 })).toEqual([0, 3, 4, 5, 6, 9]);
  });

  it('ignores pinned indexes past the end', () => {
    expect(withPinned([25])({ startIndex: 0, endIndex: 2, overscan: 0, count: 20 })).toEqual([0, 1, 2]);
  });
});
