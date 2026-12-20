import { constructTable, tableFeatures } from '@tanstack/table-core';
import { storeReactivityBindings } from '@tanstack/table-core/store-reactivity-bindings';
import { describe, expect, it } from 'vitest';
import type { ColumnDef } from '@tanstack/react-table';
import { dataTableFeatures } from './features';
import { detectColumnTypes, prepareColumns } from './columns';
import { GRID_TABLE_OPTIONS } from './tableOptions';
import { FILTER_STATE_VERSION } from './filterState';
import { applyEdits, createEditOverlay, freezeOrder, type EditOverlay } from './editOverlay';
import { NO_EDITS, setEdit, type CellEditsState } from '../editing/editState';

const features = tableFeatures({ ...dataTableFeatures, coreReactivityFeature: storeReactivityBindings() });

type Rec = { id: string; name: string; church: string; paid: boolean };
const COLUMNS: ColumnDef<any, Rec, any>[] = [{ accessorKey: 'name' }, { accessorKey: 'church' }, { accessorKey: 'paid' }];

function grid(data: Rec[]): { t: any; overlay: EditOverlay } {
  const overlay = createEditOverlay((r: Rec) => r.id);
  const types = detectColumnTypes(COLUMNS as any, data);
  const t = constructTable({
    ...GRID_TABLE_OPTIONS,
    features,
    columns: prepareColumns(COLUMNS as any, types, overlay),
    data,
    getRowId: (r: Rec) => r.id,
    manualPagination: true,
    _jdtGrid: { reuseRows: true, overlay },
  } as any) as any;
  t.getRowModel();
  return { t, overlay };
}

const DATA: Rec[] = [
  { id: 'a', name: 'Ana', church: 'Bethel', paid: false },
  { id: 'b', name: 'Ben', church: 'Calvary', paid: false },
  { id: 'c', name: 'Cy', church: 'Agape', paid: true },
  { id: 'd', name: 'Dee', church: 'Bethel', paid: false },
];
const ids = (t: any): string[] => t.getRowModel().rows.map((r: any) => r.id);
const held = (value: unknown) => ({ value, status: 'held' as const });
const edit = (t: any, overlay: EditOverlay, state: CellEditsState) => {
  freezeOrder(t, overlay);
  applyEdits(t, overlay, state);
};
const unpaid = { id: 'paid', value: { v: FILTER_STATE_VERSION, kind: 'set', mode: 'include', values: [false] } };
const contains = (value: string) => ({ v: FILTER_STATE_VERSION, kind: 'conditions', join: 'and', conditions: [{ op: 'contains', value }] });

describe('edited values in the engine', () => {
  it('shows the edited value in cells and matches it in a text filter', () => {
    const { t, overlay } = grid(DATA);
    edit(t, overlay, setEdit(NO_EDITS, 'b', 'name', held('Zara')));
    expect(t.getRowModel().rowsById.b.getValue('name')).toBe('Zara');
    t.setColumnFilters([{ id: 'name', value: contains('zar') }]);
    expect(ids(t)).toEqual(['b']);
  });

  it('shows the second value when the same cell is edited twice', () => {
    const { t, overlay } = grid(DATA);
    let s = setEdit(NO_EDITS, 'b', 'name', held('Zara'));
    edit(t, overlay, s);
    t.getRowModel();
    s = setEdit(s, 'b', 'name', held('Yuri'));
    edit(t, overlay, s);
    expect(t.getRowModel().rowsById.b.getValue('name')).toBe('Yuri');
    t.setGlobalFilter('yuri');
    expect(ids(t)).toEqual(['b']);
  });

  it('sorts an unsaved church edit under the new church once the sort changes (KTD6)', () => {
    const { t, overlay } = grid(DATA);
    t.setSorting([{ id: 'church', desc: false }]);
    expect(ids(t)).toEqual(['c', 'a', 'd', 'b']);
    edit(t, overlay, setEdit(NO_EDITS, 'b', 'church', held('Antioch')));
    // Frozen until the sort changes (R64).
    expect(ids(t)).toEqual(['c', 'a', 'd', 'b']);
    t.setSorting([{ id: 'church', desc: true }]);
    expect(ids(t)).toEqual(['a', 'd', 'b', 'c']);
  });

  it('Covers AE5: keeps an edited row visible under a filter until the filter changes', () => {
    const { t, overlay } = grid(DATA);
    t.setColumnFilters([unpaid]);
    expect(ids(t)).toEqual(['a', 'b', 'd']);
    edit(t, overlay, setEdit(NO_EDITS, 'b', 'paid', held(true)));
    expect(ids(t)).toEqual(['a', 'b', 'd']);
    // TanStack keeps an equal filter as is, so change it for real and back.
    t.setColumnFilters([]);
    t.setColumnFilters([unpaid]);
    expect(ids(t)).toEqual(['a', 'd']);
  });

  it('drops a row that no longer matches when the user sorts (Save-button mode)', () => {
    const { t, overlay } = grid(DATA);
    t.setColumnFilters([unpaid]);
    t.getRowModel();
    edit(t, overlay, setEdit(NO_EDITS, 'b', 'paid', held(true)));
    expect(ids(t)).toContain('b');
    t.setSorting([{ id: 'name', desc: false }]);
    expect(ids(t)).toEqual(['a', 'd']);
  });

  it('counts a frozen row among the filtered rows until the freeze is released (KTD8)', () => {
    const { t, overlay } = grid(DATA);
    t.setColumnFilters([unpaid]);
    t.getRowModel();
    edit(t, overlay, setEdit(NO_EDITS, 'a', 'paid', held(true)));
    expect(t.getFilteredRowModel().rows).toHaveLength(3);
    t.setGlobalFilter('x');
    t.setGlobalFilter('');
    expect(t.getFilteredRowModel().rows).toHaveLength(2);
  });

  it('keeps a row added while frozen hidden when it fails the filter', () => {
    const { t, overlay } = grid(DATA);
    t.setColumnFilters([unpaid]);
    t.getRowModel();
    edit(t, overlay, setEdit(NO_EDITS, 'a', 'name', held('Ann')));
    t.setOptions((p: any) => ({ ...p, data: [...DATA, { id: 'e', name: 'Eve', church: 'X', paid: true }, { id: 'f', name: 'Fay', church: 'Y', paid: false }] }));
    expect(ids(t)).toEqual(['a', 'b', 'd', 'f']);
  });
});
