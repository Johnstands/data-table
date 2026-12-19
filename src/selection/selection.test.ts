import { describe, expect, it } from 'vitest';
import { allSelected, allStateOf, pruneSelection, rangeOf, setRows } from './selection';

describe('selection helpers', () => {
  it('reports all only when exactly the filtered rows are selected', () => {
    expect(allStateOf({}, ['a', 'b'])).toBe('none');
    expect(allStateOf({ a: true }, ['a', 'b'])).toBe('some');
    expect(allStateOf({ a: true, b: true }, ['a', 'b'])).toBe('all');
    // A selected row the filters hide makes it "some".
    expect(allStateOf({ a: true, b: true, z: true }, ['a', 'b'])).toBe('some');
    expect(allSelected({ a: true, b: true, z: true }, ['a', 'b'])).toBe(true);
  });

  it('selects and clears a set of rows, keeping the others', () => {
    expect(setRows({ z: true }, ['a', 'b'], true)).toEqual({ z: true, a: true, b: true });
    expect(setRows({ z: true, a: true }, ['a', 'b'], false)).toEqual({ z: true });
  });

  it('takes a range in display order from the anchor to the target, either direction', () => {
    const order = ['a', 'b', 'c', 'd'];
    expect(rangeOf(order, 'b', 'd')).toEqual(['b', 'c', 'd']);
    expect(rangeOf(order, 'd', 'b')).toEqual(['b', 'c', 'd']);
    expect(rangeOf(order, null, 'c')).toEqual(['c']);
    expect(rangeOf(order, 'gone', 'c')).toEqual(['c']);
  });

  it('drops rows that left the data and keeps the same object when nothing changed', () => {
    const sel = { a: true, b: true } as const;
    expect(pruneSelection(sel, new Set(['a', 'b', 'c']))).toBe(sel);
    expect(pruneSelection(sel, new Set(['a']))).toEqual({ a: true });
  });
});
