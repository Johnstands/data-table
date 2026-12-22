import type { ColumnDef } from '@tanstack/react-table';
import { createRef } from 'react';
import { userEvent } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  FILTER_STATE_VERSION,
  createColumnHelper,
  editable,
  type CellEditsState,
  type DataTableFeatures,
  type DataTableHandle,
} from '.';
import { people, renderGrid, type Person } from '../test/helpers';

const lines = (csv: string) => csv.split('\r\n');
const firstCells = (csv: string) => lines(csv).map((l) => l.split(',')[0]);

async function gridWithRef(props: Parameters<typeof renderGrid>[0] = {}) {
  const ref = createRef<DataTableHandle<Person>>();
  await renderGrid({ ...props, ...({ ref } as object) });
  return ref;
}

const graceOnly = [
  { id: 'church', value: { v: FILTER_STATE_VERSION, kind: 'set', mode: 'include', values: ['Grace Baptist'] } },
];

afterEach(() => vi.restoreAllMocks());

describe('CSV export', () => {
  it('AE7: exports every filtered row in sort order across pages, without hidden columns, numbers unformatted', async () => {
    const ref = await gridWithRef({
      paginated: true,
      initialPagination: { pageIndex: 0, pageSize: 30 },
      initialColumnFilters: graceOnly as any,
      initialSorting: [{ id: 'age', desc: true }],
      initialColumnVisibility: { gender: false },
    });
    const { csv, rowCount, unsavedEdits } = await ref.current!.getCsv();
    const all = lines(csv);
    expect(all[0]).toBe('Name,Church,Age,Joined');
    // people(100) puts Grace Baptist on every fifth person: 20 rows, all on one page of 30 or more.
    expect(rowCount).toBe(20);
    expect(all).toHaveLength(21);
    expect(all.slice(1).every((l) => l.split(',')[1] === 'Grace Baptist')).toBe(true);
    const ages = all.slice(1).map((l) => Number(l.split(',')[2]));
    expect(ages).toEqual([...ages].sort((a, b) => b - a));
    expect(unsavedEdits).toBe(0);
  });

  it('exports every page of the view, not just the current one', async () => {
    const ref = await gridWithRef({ paginated: true, data: people(120), initialPagination: { pageIndex: 1, pageSize: 50 } });
    expect((await ref.current!.getCsv()).rowCount).toBe(120);
    const page = await ref.current!.getCsv({ rows: 'page' });
    expect(page.rowCount).toBe(50);
    expect(firstCells(page.csv)[1]).toBe('Person 50');
  });

  it('puts pinned columns first and last, as on screen, and keeps a moved column in place', async () => {
    const ref = await gridWithRef({
      initialColumnPinning: { start: ['age'], end: ['name'] },
      initialColumnOrder: ['name', 'joined', 'church', 'age', 'gender'],
    });
    expect(lines((await ref.current!.getCsv()).csv)[0]).toBe('Age,Joined,Church,Gender,Name');
  });

  it("rows: 'all' exports every row in data order, ignoring the filter and sort", async () => {
    const ref = await gridWithRef({ initialColumnFilters: graceOnly as any, initialSorting: [{ id: 'age', desc: true }] });
    const { csv, rowCount } = await ref.current!.getCsv({ rows: 'all' });
    expect(rowCount).toBe(100);
    expect(firstCells(csv).slice(1, 4)).toEqual(['Person 0', 'Person 1', 'Person 2']);
  });

  it('AE8: selected rows are the selected rows the view shows, in view order', async () => {
    // p0..p11 selected; the filter keeps Grace Baptist (p0, p5, p10), so the view shows three of them.
    const selection = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`p${i}`, true as const]));
    const ref = await gridWithRef({
      selectionMode: 'multiple',
      initialRowSelection: selection,
      initialColumnFilters: graceOnly as any,
      initialSorting: [{ id: 'name', desc: true }],
    });
    const { csv, rowCount } = await ref.current!.getCsv({ rows: 'selected' });
    expect(rowCount).toBe(3);
    expect(firstCells(csv).slice(1)).toEqual(['Person 10', 'Person 5', 'Person 0']);
    expect(lines(csv)[0]).toBe('Name,Church,Age,Gender,Joined');
  });

  it('AE9: exports unsaved edited values and counts them', async () => {
    const col = createColumnHelper<Person>();
    const columns: ColumnDef<DataTableFeatures, Person, any>[] = [
      col.accessor('name', { header: 'Name', meta: { edit: editable() } }),
      col.accessor('age', { header: 'Age', meta: { edit: editable() } }),
    ];
    const edits: CellEditsState = {
      p0: { name: { value: 'Zara', status: 'held' }, age: { value: 99, status: 'held' } },
      p1: { name: { value: 'Yuri', status: 'failed', error: 'No' } },
      p2: { age: { value: 70, status: 'saving' } },
    };
    const ref = await gridWithRef({ columns, editMode: 'save-button', onSaveEdits: () => {}, initialCellEdits: edits });
    const { csv, unsavedEdits } = await ref.current!.getCsv({ rows: 'all' });
    expect(lines(csv).slice(1, 4)).toEqual(['Zara,99', 'Yuri,11', 'Person 2,70']);
    expect(unsavedEdits).toBe(4);
  });

  it('counts only unsaved edits whose values went into the file', async () => {
    const col = createColumnHelper<Person>();
    const columns: ColumnDef<DataTableFeatures, Person, any>[] = [
      col.accessor('name', { header: 'Name', meta: { edit: editable() } }),
      col.accessor('age', { header: 'Age', meta: { edit: editable(), exportValue: (row: Person) => row.age } }),
      col.accessor('gender', { header: 'Gender', meta: { edit: editable(), exportable: false } }),
    ];
    const edits: CellEditsState = {
      p0: { name: { value: 'Zara', status: 'held' }, age: { value: 99, status: 'held' }, gender: { value: 'x', status: 'held' } },
      p1: { name: { value: 'Yuri', status: 'saved' } },
    };
    const ref = await gridWithRef({ columns, editMode: 'save-button', onSaveEdits: () => {}, initialCellEdits: edits });
    const { csv, unsavedEdits } = await ref.current!.getCsv({ rows: 'all' });
    expect(lines(csv)[1]).toBe('Zara,10');
    expect(unsavedEdits).toBe(1);
  });

  it("AE11: values: 'formatted' writes the shown text; exportValue wins in both modes", async () => {
    const col = createColumnHelper<Person>();
    const columns: ColumnDef<DataTableFeatures, Person, any>[] = [
      col.accessor('name', { header: 'Name', meta: { exportValue: (row: Person) => row.id } }),
      col.accessor('age', { header: 'Fee', meta: { format: (v) => `₱${Number(v) * 100}` } }),
      col.display({ id: 'actions', header: 'Actions', cell: () => 'Remove' }),
      col.accessor('gender', { header: 'Gender', meta: { exportable: false } }),
    ];
    const ref = await gridWithRef({ columns });
    expect(lines((await ref.current!.getCsv({ rows: 'all' })).csv).slice(0, 2)).toEqual(['Name,Fee', 'p0,10']);
    expect(lines((await ref.current!.getCsv({ rows: 'all', values: 'formatted' })).csv)[1]).toBe('p0,₱1000');
  });

  it('leaves out the selection checkbox; columns option picks columns in its order, hidden ones included', async () => {
    const ref = await gridWithRef({ selectionMode: 'multiple', initialColumnVisibility: { church: false } });
    expect(lines((await ref.current!.getCsv()).csv)[0]).toBe('Name,Age,Gender,Joined');
    expect(lines((await ref.current!.getCsv({ rows: 'all', columns: ['church', 'name'] })).csv).slice(0, 2)).toEqual([
      'Church,Name',
      'Grace Baptist,Person 0',
    ]);
  });

  it('exports a function header as the column id, and dates as the local day', async () => {
    const col = createColumnHelper<Person>();
    const columns: ColumnDef<DataTableFeatures, Person, any>[] = [
      col.accessor('name', { header: () => 'Name' }),
      col.accessor('joined', { header: 'Joined', meta: { type: 'date' } }),
    ];
    const ref = await gridWithRef({ columns });
    expect(lines((await ref.current!.getCsv({ rows: 'all' })).csv).slice(0, 2)).toEqual(['name,Joined', 'Person 0,2026-01-01']);
  });

  it('adds a column-group header row when asked', async () => {
    const col = createColumnHelper<Person>();
    const columns: ColumnDef<DataTableFeatures, Person, any>[] = [
      col.group({ id: 'who', header: 'Who', columns: [col.accessor('name', { header: 'Name' }), col.accessor('age', { header: 'Age' })] as any[] }),
      col.accessor('gender', { header: 'Gender' }),
    ];
    const ref = await gridWithRef({ columns });
    expect(lines((await ref.current!.getCsv({ columnGroups: true })).csv).slice(0, 2)).toEqual(['Who,,', 'Name,Age,Gender']);
  });

  it('downloads People-<today>.csv starting with the byte-order mark; a given fileName is used as is', async () => {
    const blobs: Blob[] = [];
    vi.spyOn(URL, 'createObjectURL').mockImplementation((b) => {
      blobs.push(b as Blob);
      return 'blob:test';
    });
    const names: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      names.push(this.download);
    });
    const ref = await gridWithRef();
    const result = await ref.current!.exportCsv();
    const d = new Date();
    const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    expect(names[0]).toBe(`People-${today}.csv`);
    const bytes = new Uint8Array(await blobs[0].arrayBuffer());
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    expect(new TextDecoder().decode(bytes.slice(3))).toBe(result.csv);
    expect(blobs[0].type).toBe('text/csv;charset=utf-8');
    await ref.current!.exportCsv({ fileName: 'delegates.csv' });
    expect(names[1]).toBe('delegates.csv');
  });
});

describe('Export CSV button', () => {
  const button = () => [...document.querySelectorAll<HTMLButtonElement>('.jdt-toolbar button')].find((b) => b.textContent?.includes('Export CSV'));
  const status = () => document.querySelector('[role="status"]')?.textContent ?? '';
  const menuItems = () => [...document.querySelectorAll<HTMLElement>('[role="menu"][aria-label^="Export CSV"] [role="menuitem"]')];
  function captureDownloads() {
    const blobs: Blob[] = [];
    vi.spyOn(URL, 'createObjectURL').mockImplementation((b) => {
      blobs.push(b as Blob);
      return 'blob:test';
    });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    return blobs;
  }
  const rowsIn = async (blob: Blob) => (await blob.text()).split('\r\n').length - 1;

  it('is absent unless exportButton is set', async () => {
    await renderGrid();
    expect(button()).toBeUndefined();
  });

  it('with no selection, exports the view and announces how many rows', async () => {
    const blobs = captureDownloads();
    await renderGrid({ exportButton: true, initialColumnFilters: graceOnly as any });
    expect(button()!.getAttribute('aria-haspopup')).toBeNull();
    await userEvent.click(button()!);
    await vi.waitFor(() => expect(status()).toBe('Exported 20 rows'));
    expect(blobs).toHaveLength(1);
    expect(await rowsIn(blobs[0])).toBe(20);
  });

  it('AE8: with rows selected, offers the view or the selected rows the view shows', async () => {
    const blobs = captureDownloads();
    const selection = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`p${i}`, true as const]));
    await renderGrid({ exportButton: true, selectionMode: 'multiple', initialRowSelection: selection });
    expect(button()!.getAttribute('aria-haspopup')).toBe('menu');
    await userEvent.click(button()!);
    expect(button()!.getAttribute('aria-expanded')).toBe('true');
    expect(menuItems().map((m) => m.textContent)).toEqual(['Visible rows (100)', 'Selected rows (12)']);
    expect(document.activeElement).toBe(menuItems()[0]);
    await userEvent.click(menuItems()[1]);
    await vi.waitFor(() => expect(status()).toBe('Exported 12 rows'));
    expect(await rowsIn(blobs[0])).toBe(12);
    expect(document.activeElement).toBe(button());
  });

  it('counts only selected rows the filters show', async () => {
    const selection = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`p${i}`, true as const]));
    await renderGrid({ exportButton: true, selectionMode: 'multiple', initialRowSelection: selection, initialColumnFilters: graceOnly as any });
    await userEvent.click(button()!);
    expect(menuItems().map((m) => m.textContent)).toEqual(['Visible rows (20)', 'Selected rows (3)']);
  });

  it('works from the keyboard: arrows move, Escape and Tab close and return focus', async () => {
    const selection = { p0: true as const };
    await renderGrid({ exportButton: true, selectionMode: 'multiple', initialRowSelection: selection });
    button()!.focus();
    await userEvent.keyboard('{Enter}');
    await vi.waitFor(() => expect(document.activeElement).toBe(menuItems()[0]));
    await userEvent.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(menuItems()[1]);
    await userEvent.keyboard('{Escape}');
    expect(menuItems()).toHaveLength(0);
    expect(document.activeElement).toBe(button());
    await userEvent.keyboard('{Enter}');
    await vi.waitFor(() => expect(menuItems()).toHaveLength(2));
    await userEvent.keyboard('{Tab}');
    expect(menuItems()).toHaveLength(0);
    expect(document.activeElement).toBe(button());
  });

  it('mentions unsaved edits that went into the file', async () => {
    captureDownloads();
    const col = createColumnHelper<Person>();
    const columns: ColumnDef<DataTableFeatures, Person, any>[] = [col.accessor('name', { header: 'Name', meta: { edit: editable() } })];
    await renderGrid({
      exportButton: true,
      columns,
      editMode: 'save-button',
      onSaveEdits: () => {},
      initialCellEdits: { p0: { name: { value: 'Zara', status: 'held' } }, p1: { name: { value: 'Yuri', status: 'held' } } },
    });
    await userEvent.click(button()!);
    await vi.waitFor(() => expect(status()).toBe('Exported 100 rows, including 2 unsaved changes'));
  });

  it('ignores clicks while exporting, and announces a failure then re-enables', async () => {
    let downloads = 0;
    vi.spyOn(URL, 'createObjectURL').mockImplementation(() => {
      downloads++;
      return 'blob:test';
    });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const col = createColumnHelper<Person>();
    let fail = false;
    const columns: ColumnDef<DataTableFeatures, Person, any>[] = [
      col.accessor('name', {
        header: 'Name',
        meta: {
          exportValue: (row: Person) => {
            if (fail) throw new Error('boom');
            // Slow on purpose, so the export is still running when the test looks.
            const until = performance.now() + 0.02;
            while (performance.now() < until);
            return row.name;
          },
        },
      }),
    ];
    await renderGrid({ exportButton: true, columns, data: people(30_000) });
    await userEvent.click(button()!);
    expect(button()!.disabled).toBe(true);
    expect(button()!.getAttribute('aria-busy')).toBe('true');
    button()!.click();
    await vi.waitFor(() => expect(status()).toBe('Exported 30,000 rows'), { timeout: 5000 });
    expect(downloads).toBe(1);
    fail = true;
    await userEvent.click(button()!);
    await vi.waitFor(() => expect(status()).toBe('Export failed'));
    expect(button()!.disabled).toBe(false);
  });

  it('announces a repeat export with the same row count again', async () => {
    captureDownloads();
    await renderGrid({ exportButton: true, initialColumnFilters: graceOnly as any });
    await userEvent.click(button()!);
    await vi.waitFor(() => expect(status()).toBe('Exported 20 rows'));
    const region = [...document.querySelectorAll('[role="status"]')].find((el) => el.textContent === 'Exported 20 rows')!;
    const changes: string[] = [];
    const observer = new MutationObserver(() => changes.push(region.textContent ?? ''));
    observer.observe(region, { childList: true, characterData: true, subtree: true });
    await vi.waitFor(() => expect(button()!.hasAttribute('disabled')).toBe(false));
    await userEvent.click(button()!);
    await vi.waitFor(() => expect(changes.at(-1)).toBe('Exported 20 rows'));
    observer.disconnect();
    expect(changes.length).toBeGreaterThan(1);
  });

  it('with every row filtered out, downloads a header-only file and says so', async () => {
    const blobs = captureDownloads();
    await renderGrid({ exportButton: true, initialGlobalFilter: 'no such person' });
    await userEvent.click(button()!);
    await vi.waitFor(() => expect(status()).toBe('Exported 0 rows'));
    expect(await rowsIn(blobs[0])).toBe(0);
  });
});
