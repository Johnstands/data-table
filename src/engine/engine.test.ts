import { constructTable, tableFeatures } from '@tanstack/table-core';
import { storeReactivityBindings } from '@tanstack/table-core/store-reactivity-bindings';
import type { ConditionOperator } from './filterState';
import { describe, expect, it } from 'vitest';
import type { ColumnDef } from '@tanstack/react-table';
import { dataTableFeatures } from './features';
import { detectColumnTypes, defaultFilterType, prepareColumns } from './columns';
import { GRID_TABLE_OPTIONS } from './tableOptions';
import { fold, naturalCompare } from './values';
import { buildSearchStringsStep, searchableColumns } from './columnKeys';
import {
  FILTER_STATE_VERSION,
  isDataTableFilterValue,
  type ConditionsFilterValue,
  type SetFilterValue,
} from './filterState';

const features = tableFeatures({ ...dataTableFeatures, coreReactivityFeature: storeReactivityBindings() });

type Row = Record<string, unknown> & { id: string };

function grid(data: Row[], columns: ColumnDef<any, Row, any>[]) {
  const types = detectColumnTypes(columns as any, data);
  return constructTable({
    ...GRID_TABLE_OPTIONS,
    features,
    columns: prepareColumns(columns as any, types),
    data,
    getRowId: (r: Row) => r.id,
    // As in the grid without `paginated`: every row, no pages.
    manualPagination: true,
  } as any) as any;
}

const ids = (table: any): string[] => table.getRowModel().rows.map((r: any) => r.id);
const values = (table: any, col: string): unknown[] => table.getRowModel().rows.map((r: any) => r.getValue(col));
const rows = (list: Array<Record<string, unknown>>): Row[] => list.map((r, i) => ({ id: String(i), ...r }));

const cond = (join: 'and' | 'or', ...conditions: ConditionsFilterValue['conditions']): ConditionsFilterValue => ({
  v: FILTER_STATE_VERSION,
  kind: 'conditions',
  join,
  conditions,
});
const set = (mode: 'include' | 'exclude', vals: SetFilterValue['values']): SetFilterValue => ({
  v: FILTER_STATE_VERSION,
  kind: 'set',
  mode,
  values: vals,
});

describe('sorting', () => {
  it('sorts text in natural order, ignoring case', () => {
    const t = grid(rows([{ n: 'item 10' }, { n: 'Item 2' }, { n: 'item 1' }]), [{ accessorKey: 'n' }]);
    t.setSorting([{ id: 'n', desc: false }]);
    expect(values(t, 'n')).toEqual(['item 1', 'Item 2', 'item 10']);
  });

  it('sorts numeric strings numerically when the column is declared a number', () => {
    const t = grid(rows([{ a: '10' }, { a: '9' }, { a: '100' }]), [{ accessorKey: 'a', meta: { type: 'number' } }]);
    t.setSorting([{ id: 'a', desc: false }]);
    expect(values(t, 'a')).toEqual(['9', '10', '100']);
  });

  it('sorts ISO date strings chronologically when the column is declared a date', () => {
    const t = grid(
      rows([{ d: '2026-12-01T10:00:00Z' }, { d: '2025-01-31T00:00:00Z' }, { d: '2026-02-14T08:00:00Z' }]),
      [{ accessorKey: 'd', meta: { type: 'date' } }],
    );
    t.setSorting([{ id: 'd', desc: false }]);
    expect(values(t, 'd')).toEqual(['2025-01-31T00:00:00Z', '2026-02-14T08:00:00Z', '2026-12-01T10:00:00Z']);
  });

  it('keeps blank values last in both directions', () => {
    const t = grid(rows([{ n: '' }, { n: 'b' }, { n: null }, { n: 'a' }, { n: '  ' }]), [{ accessorKey: 'n' }]);
    t.setSorting([{ id: 'n', desc: false }]);
    expect(values(t, 'n').slice(0, 2)).toEqual(['a', 'b']);
    expect(values(t, 'n').slice(2)).toEqual([undefined, undefined, undefined]);
    t.setSorting([{ id: 'n', desc: true }]);
    expect(values(t, 'n').slice(0, 2)).toEqual(['b', 'a']);
    expect(values(t, 'n').slice(2)).toEqual([undefined, undefined, undefined]);
  });

  it("follows a column's own sortUndefined for blanks", () => {
    const data = rows([{ n: 'b' }, { n: null }, { n: 'a' }]);
    const first = grid(data, [{ accessorKey: 'n', sortUndefined: 'first' }]);
    first.setSorting([{ id: 'n', desc: false }]);
    expect(values(first, 'n')).toEqual([undefined, 'a', 'b']);
    first.setSorting([{ id: 'n', desc: true }]);
    expect(values(first, 'n')).toEqual([undefined, 'b', 'a']);
    const lowest = grid(data, [{ accessorKey: 'n', sortUndefined: -1 }]);
    lowest.setSorting([{ id: 'n', desc: false }]);
    expect(values(lowest, 'n')).toEqual([undefined, 'a', 'b']);
    lowest.setSorting([{ id: 'n', desc: true }]);
    expect(values(lowest, 'n')).toEqual(['b', 'a', undefined]);
  });

  it('orders by two keys with duplicates, blanks and ties exactly like a reference sort', () => {
    const words = ['b', 'A', 'a2', 'a10', null];
    const data = rows(
      Array.from({ length: 400 }, (_, i) => ({
        w: words[(i * 7) % words.length],
        n: i % 11 === 0 ? null : (i * 37) % 13,
      })),
    );
    const t = grid(data, [{ accessorKey: 'w' }, { accessorKey: 'n', meta: { type: 'number' } }]);
    const wordOrder = ['A', 'a2', 'a10', 'b'];
    for (const [wDesc, nDesc] of [
      [false, false],
      [false, true],
      [true, false],
      [true, true],
    ]) {
      t.setSorting([
        { id: 'w', desc: wDesc },
        { id: 'n', desc: nDesc },
      ]);
      const reference = [...data].sort((a, b) => {
        const wa = a.w == null ? Infinity : wordOrder.indexOf(a.w as string);
        const wb = b.w == null ? Infinity : wordOrder.indexOf(b.w as string);
        if (wa !== wb) return wa === Infinity ? 1 : wb === Infinity ? -1 : (wa - wb) * (wDesc ? -1 : 1);
        const na = a.n as number | null;
        const nb = b.n as number | null;
        if (na !== nb) return na == null ? 1 : nb == null ? -1 : (na - nb) * (nDesc ? -1 : 1);
        return Number(a.id) - Number(b.id);
      });
      expect(ids(t)).toEqual(reference.map((r) => r.id));
    }
  });

  it('ranks text exactly as naturalCompare orders it, with and without digit runs past the padding', () => {
    let seed = 7;
    const rand = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const parts = ['a', 'B', 'é', ' ', '-', '.', ':', '~', '0', '00', '7', '010', '99', '100'];
    const text = Array.from({ length: 300 }, () =>
      Array.from({ length: 1 + Math.floor(rand() * 5) }, () => parts[Math.floor(rand() * parts.length)]).join(''),
    );
    // The second list has 25-digit runs, which take the naturalCompare fallback.
    for (const list of [text, [...text, 'x' + '9'.repeat(25), 'x' + '1'.repeat(25)]]) {
      const data = rows(list.map((s) => ({ s })));
      const t = grid(data, [{ accessorKey: 's' }]);
      t.setSorting([{ id: 's', desc: false }]);
      const reference = [...data]
        .filter((r) => (r.s as string).trim() !== '')
        .sort((a, b) => naturalCompare(fold(a.s as string), fold(b.s as string)) || Number(a.id) - Number(b.id));
      expect(ids(t).slice(0, reference.length)).toEqual(reference.map((r) => r.id));
    }
  });

  it('sorts a number column ascending on its first sort', () => {
    const t = grid(rows([{ a: 3 }, { a: 1 }, { a: 2 }]), [{ accessorKey: 'a' }]);
    t.getColumn('a').toggleSorting();
    expect(t.store.state.sorting).toEqual([{ id: 'a', desc: false }]);
    expect(values(t, 'a')).toEqual([1, 2, 3]);
  });

  it('sorts booleans false before true with blanks last', () => {
    const t = grid(rows([{ b: true }, { b: null }, { b: false }]), [{ accessorKey: 'b' }]);
    t.setSorting([{ id: 'b', desc: false }]);
    expect(values(t, 'b')).toEqual([false, true, undefined]);
  });
});

describe('condition filters', () => {
  const ages = rows([15, 16, 17, 18, 40].map((age) => ({ age })));

  it('Covers AE2: "at least 18" OR "equals 15" keeps 15, 18 and 40; AND keeps nothing', () => {
    const t = grid(ages, [{ accessorKey: 'age' }]);
    t.setColumnFilters([{ id: 'age', value: cond('or', { op: 'atLeast', value: 18 }, { op: 'equals', value: 15 }) }]);
    expect(values(t, 'age')).toEqual([15, 18, 40]);
    t.setColumnFilters([{ id: 'age', value: cond('and', { op: 'atLeast', value: 18 }, { op: 'equals', value: 15 }) }]);
    expect(values(t, 'age')).toEqual([]);
  });

  it('ignores a second condition that has no value yet', () => {
    const t = grid(ages, [{ accessorKey: 'age' }]);
    t.setColumnFilters([{ id: 'age', value: cond('and', { op: 'greaterThan', value: 16 }, { op: 'lessThan', value: '' }) }]);
    expect(values(t, 'age')).toEqual([17, 18, 40]);
  });

  it('auto-removes a filter whose conditions are all empty', () => {
    const t = grid(ages, [{ accessorKey: 'age' }]);
    t.getColumn('age').setFilterValue(cond('and', { op: 'equals', value: '' }));
    expect(t.store.state.columnFilters).toEqual([]);
    expect(ids(t)).toHaveLength(5);
  });

  it('keeps blank rows for "does not contain"', () => {
    const t = grid(rows([{ c: 'Grace Baptist' }, { c: null }, { c: 'Kaya' }]), [{ accessorKey: 'c' }]);
    t.setColumnFilters([{ id: 'c', value: cond('and', { op: 'notContains', value: 'grace' }) }]);
    expect(values(t, 'c')).toEqual([undefined, 'Kaya']);
  });

  it('treats null, undefined, empty and whitespace-only values as blank', () => {
    const t = grid(rows([{ c: null }, { c: undefined }, { c: '' }, { c: '   ' }, { c: 'x' }]), [{ accessorKey: 'c' }]);
    t.setColumnFilters([{ id: 'c', value: cond('and', { op: 'blank' }) }]);
    expect(ids(t)).toEqual(['0', '1', '2', '3']);
  });

  it('matches a date "equals" filter against a timestamp later that local day', () => {
    const later = new Date(2026, 11, 19, 15, 30).toISOString();
    const t = grid(rows([{ d: later }, { d: new Date(2026, 11, 20, 1).toISOString() }]), [
      { accessorKey: 'd', meta: { type: 'date' } },
    ]);
    t.setColumnFilters([{ id: 'd', value: cond('and', { op: 'equals', value: '2026-12-19' }) }]);
    expect(values(t, 'd')).toEqual([later]);
  });

  it('applies "between" inclusively whichever way round the ends are typed', () => {
    const t = grid(ages, [{ accessorKey: 'age' }]);
    t.setColumnFilters([{ id: 'age', value: cond('and', { op: 'between', value: 18, valueTo: 16 }) }]);
    expect(values(t, 'age')).toEqual([16, 17, 18]);
  });

  it('matches every text operator ignoring case, accents and surrounding spaces, and keeps blanks only for the negative ones', () => {
    const data = rows([{ c: 'Grace Baptist' }, { c: '  Gráce  ' }, { c: 'Kaya Grace' }, { c: null }, { c: 'Kaya' }]);
    const run = (op: ConditionOperator, value?: string) => {
      const t = grid(data, [{ accessorKey: 'c' }]);
      t.setColumnFilters([{ id: 'c', value: cond('and', { op, value }) }]);
      return ids(t);
    };
    expect(run('contains', ' GRACE ')).toEqual(['0', '1', '2']);
    expect(run('equals', 'grace')).toEqual(['1']);
    expect(run('notEqual', 'grace')).toEqual(['0', '2', '3', '4']);
    expect(run('startsWith', 'grace')).toEqual(['0', '1']);
    expect(run('endsWith', 'grace')).toEqual(['1', '2']);
    expect(run('notBlank')).toEqual(['0', '1', '2', '4']);
  });

  it('keeps blank cells for "not equal" on numbers and dates, and drops them for the range operators', () => {
    const t = grid(rows([{ n: 5 }, { n: null }, { n: 7 }]), [{ accessorKey: 'n' }]);
    t.setColumnFilters([{ id: 'n', value: cond('and', { op: 'notEqual', value: 5 }) }]);
    expect(ids(t)).toEqual(['1', '2']);
    t.setColumnFilters([{ id: 'n', value: cond('and', { op: 'atMost', value: 7 }) }]);
    expect(ids(t)).toEqual(['0', '2']);
  });

  it('compares dates by local day for before, after, at most, at least, between and not equal', () => {
    const day = (d: number, h = 12) => new Date(2026, 11, d, h).toISOString();
    const data = rows([{ d: day(18) }, { d: day(19, 23) }, { d: day(20, 0) }, { d: null }]);
    const run = (op: ConditionOperator, value: string, valueTo?: string) => {
      const t = grid(data, [{ accessorKey: 'd', meta: { type: 'date' } }]);
      t.setColumnFilters([{ id: 'd', value: cond('and', { op, value, valueTo }) }]);
      return ids(t);
    };
    expect(run('before', '2026-12-19')).toEqual(['0']);
    expect(run('after', '2026-12-19')).toEqual(['2']);
    expect(run('atMost', '2026-12-19')).toEqual(['0', '1']);
    expect(run('atLeast', '2026-12-19')).toEqual(['1', '2']);
    expect(run('between', '2026-12-20', '2026-12-19')).toEqual(['1', '2']);
    expect(run('notEqual', '2026-12-19')).toEqual(['0', '2', '3']);
  });
});

describe('checklist filters', () => {
  it('Covers AE3: include mode with blanks ticked keeps rows with no church', () => {
    const t = grid(rows([{ c: 'Kaya' }, { c: null }, { c: 'Grace' }]), [{ accessorKey: 'c', meta: { filter: 'checklist' } }]);
    t.setColumnFilters([{ id: 'c', value: set('include', ['Kaya', null]) }]);
    expect(values(t, 'c')).toEqual(['Kaya', undefined]);
  });

  it('keeps showing a new value under exclude mode and hiding it under include mode, whatever the list sizes', () => {
    const before = rows([{ c: 'A' }, { c: 'B' }, { c: 'C' }]);
    const after = [...before, { id: '9', c: 'New' }];
    const columns = [{ accessorKey: 'c', meta: { filter: 'checklist' as const } }];
    const excl = grid(after, columns);
    excl.setColumnFilters([{ id: 'c', value: set('exclude', ['A', 'B']) }]);
    expect(values(excl, 'c')).toEqual(['C', 'New']);
    const incl = grid(after, columns);
    incl.setColumnFilters([{ id: 'c', value: set('include', ['C']) }]);
    expect(values(incl, 'c')).toEqual(['C']);
  });

  it('merges two timestamps on the same local day into one checklist value', () => {
    const t = grid(
      rows([{ d: new Date(2026, 11, 19, 8).toISOString() }, { d: new Date(2026, 11, 19, 20).toISOString() }]),
      [{ accessorKey: 'd', meta: { type: 'date', filter: 'checklist' } }],
    );
    t.setColumnFilters([{ id: 'd', value: set('include', ['2026-12-19']) }]);
    expect(ids(t)).toEqual(['0', '1']);
  });

  it('gives boolean columns a checklist filter by default', () => {
    const t = grid(rows([{ b: true }, { b: false }]), [{ accessorKey: 'b' }]);
    expect(t.getColumn('b').columnDef.meta.filter).toBe('checklist');
    t.setColumnFilters([{ id: 'b', value: set('include', [true]) }]);
    expect(ids(t)).toEqual(['0']);
  });
});

describe('quick search', () => {
  const people = rows([
    { name: 'Ana', church: 'Grace Baptist', note: 'x' },
    { name: 'Ben', church: 'gráce chapel', note: 'x' },
    { name: 'Cy', church: 'Kaya', note: 'grace' },
  ]);

  it('matches case- and accent-insensitively and skips columns that opt out', () => {
    const t = grid(people, [{ accessorKey: 'name' }, { accessorKey: 'church' }, { accessorKey: 'note', meta: { searchable: false } }]);
    t.setGlobalFilter('GRACE');
    expect(ids(t)).toEqual(['0', '1']);
  });

  it('matches a date column by its displayed day', () => {
    const t = grid(rows([{ d: new Date(2026, 11, 19, 9) }, { d: new Date(2026, 0, 2) }]), [{ accessorKey: 'd' }]);
    t.setGlobalFilter('2026-12-19');
    expect(ids(t)).toEqual(['0']);
  });

  it('combines with column filters: a row must match both (AE4)', () => {
    const t = grid(
      rows([
        { g: 'Female', n: 'Grace' },
        { g: 'Male', n: 'Grace' },
        { g: 'Female', n: 'Joy' },
      ]),
      [{ accessorKey: 'g', meta: { filter: 'checklist' } }, { accessorKey: 'n' }],
    );
    t.setColumnFilters([{ id: 'g', value: set('include', ['Female']) }]);
    t.setGlobalFilter('grace');
    expect(ids(t)).toEqual(['0']);
  });
});

describe('column types and filter state', () => {
  it('picks the default filter from the column type', () => {
    const data = rows([{ n: 1, d: new Date(), b: true, s: 'x' }]);
    const types = detectColumnTypes(
      [{ accessorKey: 'n' }, { accessorKey: 'd' }, { accessorKey: 'b' }, { accessorKey: 's' }, { accessorKey: 'x', meta: { type: 'number' } }] as any,
      data,
    );
    expect(types).toEqual({ n: 'number', d: 'date', b: 'boolean', s: 'text', x: 'number' });
    expect(defaultFilterType('number')).toBe('number');
    expect(defaultFilterType('date')).toBe('date');
    expect(defaultFilterType('boolean')).toBe('checklist');
  });

  it('turns filtering off for a column with filter: false', () => {
    const t = grid(rows([{ a: 'x' }]), [{ accessorKey: 'a', meta: { filter: false } }]);
    expect(t.getColumn('a').getCanFilter()).toBe(false);
  });

  it('round-trips filter state through JSON and rejects unknown versions', () => {
    const value = cond('or', { op: 'between', value: '2026-01-01', valueTo: '2026-12-31' });
    const restored = JSON.parse(JSON.stringify(value));
    expect(restored).toEqual(value);
    expect(isDataTableFilterValue(restored)).toBe(true);
    expect(isDataTableFilterValue({ ...restored, v: 2 })).toBe(false);
  });
});

describe('checklist values', () => {
  it('lists distinct values in natural order with blanks first', async () => {
    const { distinctValues } = await import('./distinct');
    const t = grid(rows([{ c: 'Kaya 10' }, { c: null }, { c: 'kaya 2' }, { c: 'Kaya 10' }, { c: '' }]), [
      { accessorKey: 'c', meta: { filter: 'checklist' } },
    ]);
    expect(distinctValues(t.getRowModel().rows, 'c', 'text')).toEqual([null, 'kaya 2', 'Kaya 10']);
  });

  it('lists each local day once for a date column', async () => {
    const { distinctValues } = await import('./distinct');
    const t = grid(
      rows([{ d: new Date(2026, 11, 19, 8) }, { d: new Date(2026, 11, 19, 22) }, { d: new Date(2026, 0, 5) }]),
      [{ accessorKey: 'd' }],
    );
    expect(distinctValues(t.getRowModel().rows, 'd', 'date')).toEqual(['2026-01-05', '2026-12-19']);
  });
});

describe('background search build', () => {
  const make = () =>
    grid(
      rows(Array.from({ length: 2000 }, (_, i) => ({ name: `Person ${i}`, church: i % 7 ? 'Grace Baptist' : 'Hope' }))),
      [{ accessorKey: 'name' }, { accessorKey: 'church' }],
    );

  it('gives the same matches when a search arrives halfway through the build', () => {
    const full = make();
    full.setGlobalFilter('hope');
    const expected = ids(full);

    const partial = make();
    let steps = 0;
    const done = buildSearchStringsStep(partial.getCoreRowModel().rows, searchableColumns(partial), () => ++steps >= 2);
    expect(done).toBe(false);
    partial.setGlobalFilter('hope');
    expect(ids(partial)).toEqual(expected);
    expect(expected.length).toBe(286);
  });

  it('finishes in steps and reports when every row is built', () => {
    const t = make();
    const cols = searchableColumns(t);
    const coreRows = t.getCoreRowModel().rows;
    let calls = 0;
    while (!buildSearchStringsStep(coreRows, cols, () => true)) calls++;
    expect(calls).toBeGreaterThan(3);
    t.setGlobalFilter('person 1999');
    expect(ids(t)).toEqual(['1999']);
  });
});
