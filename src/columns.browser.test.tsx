import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { createColumnHelper, type DataTableFeatures } from './index';
import type { ColumnDef } from '@tanstack/react-table';
import { header, nextFrame, renderGrid, wait, type Person, personColumns, columnText } from '../test/helpers';

const headerOrder = () =>
  [...document.querySelectorAll<HTMLElement>('[data-header="true"]')]
    .sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left)
    .map((h) => h.dataset.colId);

const width = (colId: string) => Math.round(header(colId).getBoundingClientRect().width);

async function openMenu(colId: string) {
  const button = header(colId).querySelector<HTMLElement>('.jdt-menu-button')!;
  button.click();
  await wait(30);
}

async function choose(label: string) {
  const item = [...document.querySelectorAll<HTMLElement>('.jdt-menu-item')].find((i) => i.textContent === label);
  if (!item) throw new Error(`No menu item "${label}"`);
  item.click();
  await wait(30);
}

function pointer(target: EventTarget, type: string, clientX: number) {
  target.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX, clientY: 10, pointerId: 1, button: 0 }));
}

describe('column tools', () => {
  it('pins a column to the left from its menu and unpins it again', async () => {
    await renderGrid();
    await openMenu('age');
    await choose('Pin to left');
    expect(headerOrder()[0]).toBe('age');
    expect(header('age').dataset.pin).toBe('start');
    await openMenu('age');
    await choose('Unpin');
    expect(headerOrder()).toEqual(['name', 'church', 'age', 'gender', 'joined']);
    expect(header('age').dataset.pin).toBeUndefined();
  });

  it('keeps a pinned column in view while the rest scrolls sideways', async () => {
    await renderGrid({ initialColumnPinning: { start: ['name'], end: [] }, initialColumnSizing: { church: 400, age: 400, gender: 400 } });
    await nextFrame();
    const scroll = document.querySelector('.jdt-scroll') as HTMLElement;
    const before = header('name').getBoundingClientRect().left;
    scroll.scrollLeft = 300;
    await wait(50);
    expect(Math.round(header('name').getBoundingClientRect().left)).toBe(Math.round(before));
  });

  it('moves a column with the menu and keeps the menu open', async () => {
    const onColumnOrderChange = vi.fn();
    await renderGrid({ onColumnOrderChange });
    await openMenu('name');
    await choose('Move right');
    expect(headerOrder()).toEqual(['church', 'name', 'age', 'gender', 'joined']);
    expect(document.querySelector('.jdt-menu')).not.toBeNull();
    expect(onColumnOrderChange).toHaveBeenLastCalledWith(['church', 'name', 'age', 'gender', 'joined']);
  });

  it('reorders a column by dragging its header', async () => {
    await renderGrid();
    const name = header('name');
    const gender = header('gender').getBoundingClientRect();
    const start = name.getBoundingClientRect().left + 20;
    pointer(name, 'pointerdown', start);
    pointer(window, 'pointermove', start + 10);
    pointer(window, 'pointermove', gender.left + gender.width * 0.75);
    await vi.waitFor(() => expect(document.querySelector('.jdt-drop-indicator')).not.toBeNull());
    pointer(window, 'pointerup', gender.left + gender.width * 0.75);
    await wait(30);
    expect(headerOrder()).toEqual(['church', 'age', 'gender', 'name', 'joined']);
    expect(document.querySelector('.jdt-drop-indicator')).toBeNull();
  });

  it('does not sort when a header drag ends', async () => {
    await renderGrid();
    const name = header('name');
    const start = name.getBoundingClientRect().left + 20;
    pointer(name, 'pointerdown', start);
    pointer(window, 'pointermove', start + 200);
    pointer(window, 'pointerup', start + 200);
    name.click();
    await wait(30);
    expect(name.getAttribute('aria-sort')).toBeNull();
  });

  it('resizes a column by dragging its edge, without moving the others', async () => {
    const onColumnSizingChange = vi.fn();
    await renderGrid({ onColumnSizingChange });
    await nextFrame();
    const ageBefore = width('age');
    const nameBefore = width('name');
    const handle = header('name').querySelector('.jdt-resize-handle')!;
    const x = header('name').getBoundingClientRect().right - 2;
    pointer(handle, 'pointerdown', x);
    pointer(handle, 'pointermove', x + 60);
    await nextFrame();
    await nextFrame();
    pointer(handle, 'pointerup', x + 60);
    await wait(30);
    expect(width('name')).toBe(nameBefore + 60);
    expect(width('age')).toBe(ageBefore);
    expect(onColumnSizingChange.mock.lastCall![0].name).toBe(nameBefore + 60);
  });

  it('never resizes past the column minimum', async () => {
    await renderGrid();
    await nextFrame();
    const handle = header('age').querySelector('.jdt-resize-handle')!;
    const x = header('age').getBoundingClientRect().right - 2;
    pointer(handle, 'pointerdown', x);
    pointer(handle, 'pointermove', x - 500);
    await nextFrame();
    pointer(handle, 'pointerup', x - 500);
    await wait(30);
    expect(width('age')).toBe(60);
  });

  it('makes a column wider and narrower from the menu', async () => {
    await renderGrid();
    await nextFrame();
    const before = width('age');
    await openMenu('age');
    await choose('Wider');
    await choose('Wider');
    expect(width('age')).toBe(before + 40);
    await choose('Narrower');
    expect(width('age')).toBe(before + 20);
  });

  it('autosizes a column to its widest rendered cell on double-click', async () => {
    const col = createColumnHelper<Person>();
    const columns: ColumnDef<DataTableFeatures, Person, any>[] = [
      col.accessor('name', { header: 'Name', cell: (c) => `${c.getValue()} — a much longer label than the rest` }),
      col.accessor('age', { header: 'Age' }),
    ];
    await renderGrid({ columns, initialColumnSizing: { name: 100 } });
    await nextFrame();
    header('name').querySelector('.jdt-resize-handle')!.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    await wait(30);
    // The plain-text cell wrapped at 100px; after autosize it fits on one line.
    const text = document.querySelector<HTMLElement>('[data-row-id="p0"][data-col-id="name"]')!.firstChild!;
    const range = document.createRange();
    range.selectNodeContents(text);
    expect(width('name')).toBeGreaterThan(250);
    expect(range.getClientRects().length).toBe(1);
  });

  it('hides a column from its menu and shows it again from the Columns list', async () => {
    await renderGrid();
    await openMenu('church');
    await choose('Hide column');
    expect(header('church')).toBeNull();
    const columnsButton = [...document.querySelectorAll<HTMLElement>('.jdt-toolbar .jdt-button')].find(
      (b) => b.textContent === 'Columns',
    )!;
    columnsButton.click();
    await wait(30);
    const box = [...document.querySelectorAll<HTMLLabelElement>('.jdt-chooser-item')]
      .find((l) => l.textContent?.includes('Church'))!
      .querySelector('input')!;
    expect(box.checked).toBe(false);
    box.click();
    await wait(30);
    expect(header('church')).not.toBeNull();
  });

  it('will not hide the last visible column', async () => {
    await renderGrid({ initialColumnVisibility: { church: false, age: false, gender: false, joined: false } });
    await openMenu('name');
    const labels = [...document.querySelectorAll('.jdt-menu-item')].map((i) => i.textContent);
    expect(labels).not.toContain('Hide column');
  });

  it('leaves hidden columns out of the quick search, unless a column opts in', async () => {
    await renderGrid({ initialColumnVisibility: { church: false }, initialGlobalFilter: 'Grace' });
    await wait(30);
    expect(document.querySelectorAll('.jdt-row').length).toBe(0);

    const columns = personColumns.map((c) =>
      (c as any).accessorKey === 'church' ? { ...c, meta: { ...(c.meta as object), searchWhenHidden: true } } : c,
    );
    document.body.innerHTML = '';
    await renderGrid({ columns, initialColumnVisibility: { church: false }, initialGlobalFilter: 'Grace' });
    await wait(30);
    // 20 of the 100 people are at Grace Baptist; one header row.
    expect(document.querySelector('[role="grid"]')!.getAttribute('aria-rowcount')).toBe('21');
  });

  it('opens the column menu from the keyboard and returns focus on Escape', async () => {
    await renderGrid();
    header('age').focus();
    await userEvent.keyboard('{Shift>}{F10}{/Shift}');
    await wait(30);
    expect(document.activeElement?.classList.contains('jdt-menu-item')).toBe(true);
    await userEvent.keyboard('{Escape}');
    await wait(30);
    expect(document.activeElement).toBe(header('age'));
  });

  it('resets every column change from the menu', async () => {
    await renderGrid({
      initialColumnPinning: { start: ['joined'], end: [] },
      initialColumnOrder: ['age', 'name', 'church', 'gender', 'joined'],
      initialColumnVisibility: { gender: false },
      initialColumnSizing: { name: 300 },
    });
    await openMenu('name');
    await choose('Reset columns');
    expect(headerOrder()).toEqual(['name', 'church', 'age', 'gender', 'joined']);
    expect(header('joined').dataset.pin).toBeUndefined();
  });

  it('turns resizing and reordering off for the whole grid or one column', async () => {
    const columns = personColumns.map((c) =>
      (c as any).accessorKey === 'age' ? { ...c, meta: { ...(c.meta as object), resizable: false } } : c,
    );
    await renderGrid({ columns, enableColumnReordering: false });
    expect(header('age').querySelector('.jdt-resize-handle')).toBeNull();
    expect(header('name').querySelector('.jdt-resize-handle')).not.toBeNull();
    await openMenu('name');
    const labels = [...document.querySelectorAll('.jdt-menu-item')].map((i) => i.textContent);
    expect(labels).not.toContain('Move right');
  });

  it('shows column groups as a header row above their columns', async () => {
    const col = createColumnHelper<Person>();
    const columns = [
      col.group({
        id: 'who',
        header: 'Who',
        columns: [col.accessor('name', { header: 'Name' }), col.accessor('age', { header: 'Age' })] as any,
      }),
      col.accessor('church', { header: 'Church' }),
    ] as ColumnDef<DataTableFeatures, Person, any>[];
    await renderGrid({ columns });
    await nextFrame();
    const group = document.querySelector<HTMLElement>('.jdt-group-header')!;
    expect(group.textContent).toBe('Who');
    expect(group.getAttribute('aria-colspan')).toBe('2');
    const span = group.getBoundingClientRect();
    expect(Math.round(span.width)).toBe(width('name') + width('age'));
    expect(document.querySelector('[role="grid"]')!.getAttribute('aria-rowcount')).toBe('102');
    expect(columnText('name')[0]).toBe('Person 0');
    // Church is in no group, so the group row has no cell above it.
    expect(document.querySelectorAll('.jdt-group-header').length).toBe(1);
  });

  it('splits a group into one piece per pin zone', async () => {
    const col = createColumnHelper<Person>();
    const columns = [
      col.group({
        id: 'who',
        header: 'Who',
        columns: [col.accessor('name', { header: 'Name' }), col.accessor('age', { header: 'Age' })] as any,
      }),
      col.accessor('church', { header: 'Church' }),
    ] as ColumnDef<DataTableFeatures, Person, any>[];
    await renderGrid({ columns, initialColumnPinning: { start: ['name'], end: [] } });
    await nextFrame();
    const pieces = [...document.querySelectorAll<HTMLElement>('.jdt-group-header')];
    expect(pieces.map((p) => [p.textContent, p.dataset.pin ?? null, p.getAttribute('aria-colspan')])).toEqual([
      ['Who', 'start', '1'],
      ['Who', null, '1'],
    ]);
  });
});
