import { describe, expect, it } from 'vitest';
import { clearEdit, countUnsaved, getEdit, NO_EDITS, pruneEdits, setEdit } from './editState';

describe('edit state', () => {
  it('reads back an edit, and the original after clearing it', () => {
    const s = setEdit(NO_EDITS, 'r1', 'name', { value: 'Ana Cruz', status: 'held' });
    expect(getEdit(s, 'r1', 'name')?.value).toBe('Ana Cruz');
    expect(getEdit(clearEdit(s, 'r1', 'name'), 'r1', 'name')).toBeUndefined();
    expect(clearEdit(s, 'r1', 'name')).toEqual({});
  });

  it('counts held and failed edits as unsaved, not saving or saved ones', () => {
    let s = setEdit(NO_EDITS, 'r1', 'a', { value: 1, status: 'held' });
    s = setEdit(s, 'r1', 'b', { value: 2, status: 'failed', error: 'x' });
    s = setEdit(s, 'r2', 'a', { value: 3, status: 'saving' });
    s = setEdit(s, 'r3', 'a', { value: 4, status: 'saved' });
    expect(countUnsaved(s)).toBe(2);
  });

  it('drops edits for rows that left the data, and saved edits whose row came back', () => {
    let s = setEdit(NO_EDITS, 'gone', 'a', { value: 1, status: 'held' });
    s = setEdit(s, 'kept', 'a', { value: 2, status: 'held' });
    s = setEdit(s, 'kept', 'b', { value: 3, status: 'saved' });
    const next = pruneEdits(s, (id) => id === 'kept');
    expect(next).toEqual({ kept: { a: { value: 2, status: 'held' } } });
  });

  it('returns the same object when pruning changes nothing', () => {
    const s = setEdit(NO_EDITS, 'r1', 'a', { value: 1, status: 'held' });
    expect(pruneEdits(s, () => true)).toBe(s);
  });
});
