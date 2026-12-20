import { constructTable, tableFeatures } from '@tanstack/table-core';
import { storeReactivityBindings } from '@tanstack/table-core/store-reactivity-bindings';
import { describe, expect, it } from 'vitest';
import type { ColumnDef } from '@tanstack/react-table';
import { dataTableFeatures } from './features';
import { detectColumnTypes, prepareColumns } from './columns';
import { GRID_TABLE_OPTIONS } from './tableOptions';

const features = tableFeatures({ ...dataTableFeatures, coreReactivityFeature: storeReactivityBindings() });

type Rec = { id: string; name: string; age: number };

const COLUMNS: ColumnDef<any, Rec, any>[] = [{ accessorKey: 'name' }, { accessorKey: 'age' }];

function grid(data: Rec[], reuseRows: boolean) {
  const types = detectColumnTypes(COLUMNS as any, data);
  const table = constructTable({
    ...GRID_TABLE_OPTIONS,
    features,
    columns: prepareColumns(COLUMNS as any, types),
    data,
    getRowId: (r: Rec) => r.id,
    manualPagination: true,
    _jdtGrid: { reuseRows },
  } as any) as any;
  table.getRowModel();
  return table;
}

const replace = (table: any, data: Rec[]) => table.setOptions((prev: any) => ({ ...prev, data }));
const ids = (table: any): string[] => table.getRowModel().rows.map((r: any) => r.id);

/** A fresh grid on the same data and state: what reuse must always agree with. */
function reference(data: Rec[], state: (t: any) => void): string[] {
  const t = grid(data, false);
  state(t);
  return ids(t);
}

const NAMES = ['Ana', 'ben', 'Cruz', 'dee', 'Eli', 'item 10', 'item 2', 'Ana', 'zoe'];
const start = (): Rec[] => NAMES.map((name, i) => ({ id: `r${i}`, name, age: (i * 7) % 5 }));

describe('row reuse when data is replaced (editing grids)', () => {
  it('keeps every unchanged row object and rebuilds only the changed one', () => {
    const data = start();
    const t = grid(data, true);
    const before = t.getCoreRowModel().rows;
    const next = data.slice();
    next[3] = { ...data[3], name: 'Dee Edited' };
    replace(t, next);
    const after = t.getCoreRowModel().rows;
    for (let i = 0; i < next.length; i++) {
      if (i === 3) expect(after[i]).not.toBe(before[i]);
      else expect(after[i]).toBe(before[i]);
    }
    expect(after[3].getValue('name')).toBe('Dee Edited');
  });

  it('sorts, filters and searches exactly like a full rebuild after one row changes', () => {
    const data = start();
    const state = (t: any) => {
      t.setSorting([{ id: 'name', desc: false }]);
      t.setGlobalFilter('e');
    };
    const t = grid(data, true);
    state(t);
    t.getRowModel();
    const next = data.slice();
    next[0] = { ...data[0], name: 'Mia' };
    replace(t, next);
    expect(ids(t)).toEqual(reference(next, state));
  });

  it('ranks a new text value between two existing ones in natural order', () => {
    const data = start();
    const sortName = (t: any) => t.setSorting([{ id: 'name', desc: false }]);
    const t = grid(data, true);
    sortName(t);
    t.getRowModel();
    const next = data.slice();
    next[8] = { ...data[8], name: 'item 3' };
    replace(t, next);
    expect(ids(t)).toEqual(reference(next, sortName));
    const names = t.getRowModel().rows.map((r: any) => r.getValue('name'));
    expect(names.indexOf('item 3')).toBe(names.indexOf('item 2') + 1);
  });

  it('handles a new row and a removed row in the same replacement', () => {
    const data = start();
    const state = (t: any) => t.setSorting([{ id: 'age', desc: false }, { id: 'name', desc: true }]);
    const t = grid(data, true);
    state(t);
    t.getRowModel();
    const next = [...data.slice(0, 2), ...data.slice(3), { id: 'new', name: 'Bea', age: 2 }];
    replace(t, next);
    expect(ids(t)).toEqual(reference(next, state));
    expect(ids(t)).not.toContain('r2');
  });

  it('keeps sort ties in data order when a row is inserted at the top', () => {
    const data = start();
    const state = (t: any) => t.setSorting([{ id: 'age', desc: false }]);
    const t = grid(data, true);
    state(t);
    t.getRowModel();
    t.setGlobalFilter('a');
    t.getRowModel();
    const next = [{ id: 'top', name: 'Ann', age: 0 }, ...data];
    replace(t, next);
    expect(ids(t)).toEqual(reference(next, (r) => (state(r), r.setGlobalFilter('a'))));
  });

  it('rebuilds only the changed row when the app refetches every row as new objects', () => {
    const data = start();
    const t = grid(data, true);
    t.setSorting([{ id: 'name', desc: false }]);
    t.getRowModel();
    const before = t.getCoreRowModel().rows;
    const next = data.map((r) => ({ ...r }));
    next[5] = { ...next[5], age: 99 };
    replace(t, next);
    const after = t.getCoreRowModel().rows;
    expect(after.filter((row: any, i: number) => row !== before[i]).map((r: any) => r.id)).toEqual(['r5']);
    expect(after[0].original).toBe(next[0]);
    expect(ids(t)).toEqual(reference(next, (r) => r.setSorting([{ id: 'name', desc: false }])));
  });

  it('gives identical results when every row changes', () => {
    const data = start();
    const t = grid(data, true);
    t.setSorting([{ id: 'name', desc: false }]);
    t.getRowModel();
    const next = data.map((r, i) => ({ ...r, name: `${r.name}${i % 3}` }));
    replace(t, next);
    expect(ids(t)).toEqual(reference(next, (r) => r.setSorting([{ id: 'name', desc: false }])));
  });

  it('does no work when the same array is passed again', () => {
    const data = start();
    const t = grid(data, true);
    const model = t.getCoreRowModel();
    replace(t, data);
    expect(t.getCoreRowModel()).toBe(model);
  });

  it('rebuilds every row in a grid without editing, so a row mutated in place shows its new value', () => {
    const data = start();
    const t = grid(data, false);
    t.getRowModel();
    expect(t.getCoreRowModel().rows[1].getValue('name')).toBe('ben');
    data[1].name = 'Ben Mutated';
    replace(t, data.slice());
    expect(t.getCoreRowModel().rows[1].getValue('name')).toBe('Ben Mutated');
  });
});
