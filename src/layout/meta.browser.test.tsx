import { describe, expect, it } from 'vitest';
import type { ColumnDef } from '@tanstack/react-table';
import { createColumnHelper, type DataTableFeatures } from '..';
import { cell, gridElement, people, renderGrid, wait, type Person } from '../../test/helpers';

interface ResendMeta {
  resendingId?: string | null;
}

const col = createColumnHelper<Person>();
let formatCalls = 0;
const columns: ColumnDef<DataTableFeatures, Person, any>[] = [
  col.accessor('name', { header: 'Name', meta: { format: (v) => (formatCalls++, String(v)) } }),
  col.display({
    id: 'resend',
    header: 'Resend',
    cell: ({ row, table }) => {
      const meta = table.options.meta as ResendMeta | undefined;
      return meta?.resendingId === row.id ? <span className="spinner">Sending…</span> : <button type="button">Resend</button>;
    },
  }),
];

/** Waits until the grid stops redrawing (its first layout can land late on a slow machine), up to 2 s. */
async function settle() {
  let last = -1;
  let still = 0;
  for (let i = 0; i < 40 && still < 3; i++) {
    await wait(50);
    still = formatCalls === last ? still + 1 : 0;
    last = formatCalls;
  }
}

const spinnerRow = () => document.querySelector('.spinner')?.closest('[data-row-id]')?.getAttribute('data-row-id') ?? null;

describe('cells and meta', () => {
  it('shows a new meta in custom cells without a remount (AE34)', async () => {
    const data = people(5);
    const screen = await renderGrid({ data, columns, tableOptions: { meta: { resendingId: null } } });
    expect(spinnerRow()).toBeNull();
    const before = cell('p2', 'resend');
    await screen.rerender(gridElement({ data, columns, tableOptions: { meta: { resendingId: 'p2' } } }));
    await wait(20);
    expect(spinnerRow()).toBe('p2');
    expect(cell('p2', 'resend')).toBe(before);
    await screen.rerender(gridElement({ data, columns, tableOptions: { meta: { resendingId: 'p4' } } }));
    await wait(20);
    expect(spinnerRow()).toBe('p4');
  });

  it('does not redraw plain cells when meta changes', async () => {
    const data = people(5);
    const screen = await renderGrid({ data, columns, tableOptions: { meta: { resendingId: null } } });
    await settle();
    const settled = formatCalls;
    await screen.rerender(gridElement({ data, columns, tableOptions: { meta: { resendingId: 'p1' } } }));
    await settle();
    expect(spinnerRow()).toBe('p1');
    expect(formatCalls).toBe(settled);
  });
});
