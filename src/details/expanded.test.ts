import { describe, expect, it } from 'vitest';
import { expandAllOf, isExpanded, pruneExpanded } from './expanded';

const rows = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `r${i}`, original: { n: i } }));

describe('isExpanded', () => {
  it('ignores inherited object keys', () => {
    expect(isExpanded({}, 'constructor')).toBe(false);
    expect(isExpanded({ constructor: true as const }, 'constructor')).toBe(true);
  });
});

describe('pruneExpanded', () => {
  it('drops ids not in the data and keeps the rest', () => {
    expect(pruneExpanded({ a: true, b: true }, new Set(['a']))).toEqual({ a: true });
  });
  it('returns the same object when nothing changed', () => {
    const state = { a: true as const };
    expect(pruneExpanded(state, new Set(['a', 'b']))).toBe(state);
  });
});

describe('expandAllOf', () => {
  it('opens every row the rule allows, in data order', () => {
    const { expanded, count } = expandAllOf(rows(6), (r) => r.n % 2 === 0);
    expect(Object.keys(expanded)).toEqual(['r0', 'r2', 'r4']);
    expect(count).toBe(3);
  });
  it('opens at most the limit and reports how many', () => {
    const { expanded, count } = expandAllOf(rows(25_000), undefined);
    expect(count).toBe(10_000);
    expect(Object.keys(expanded).length).toBe(10_000);
    expect(expanded.r9999).toBe(true);
    expect(expanded.r10000).toBeUndefined();
  });
});
