import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import type { ColumnDef } from '@tanstack/react-table';
import { createColumnHelper, type DataTableFeatures } from '..';
import { gridElement, header, pointer, renderGrid, wait, type Person } from '../../test/helpers';

const col = createColumnHelper<Person>();
const columns = (meta: { name?: boolean; age?: boolean } = {}): ColumnDef<DataTableFeatures, Person, any>[] => [
  col.accessor('name', { header: 'Name', meta: meta.name === undefined ? undefined : { menu: meta.name } }),
  col.accessor('church', { header: 'Church', meta: { filter: 'checklist' } }),
  col.accessor('age', { header: 'Age', meta: meta.age === undefined ? undefined : { menu: meta.age } }),
  col.accessor('gender', { header: 'Gender' }),
];

const menuButton = (colId: string) => header(colId).querySelector<HTMLElement>('.jdt-menu-button');
const withMenu = () => [...document.querySelectorAll<HTMLElement>('[data-header="true"]')].filter((h) => h.querySelector('.jdt-menu-button')).map((h) => h.dataset.colId);
const headerOrder = () =>
  [...document.querySelectorAll<HTMLElement>('[data-header="true"]')]
    .sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left)
    .map((h) => h.dataset.colId);

describe('turning the column menu off', () => {
  it('shows a menu on every data column by default, and Shift+F10 opens it (AE40)', async () => {
    await renderGrid({ columns: columns(), selectionMode: 'multiple' });
    expect(withMenu()).toEqual(['name', 'church', 'age', 'gender']);
    header('age').focus();
    await userEvent.keyboard('{Shift>}{F10}{/Shift}');
    await wait(30);
    expect(document.querySelector('[role="menu"]')).not.toBeNull();
  });

  it('removes every menu button with columnMenu={false} (AE37)', async () => {
    await renderGrid({ columns: columns(), columnMenu: false });
    expect(withMenu()).toEqual([]);
    expect(document.querySelectorAll('[aria-label$="column menu"]')).toHaveLength(0);
    // Built-in columns never had one; the filter button stays.
    expect(header('church').querySelector('.jdt-filter-button')).not.toBeNull();
  });

  it('keeps the menu on a column with meta.menu: true under columnMenu={false} (AE38)', async () => {
    await renderGrid({ columns: columns({ name: true }), columnMenu: false });
    expect(withMenu()).toEqual(['name']);
    menuButton('name')!.click();
    await wait(30);
    expect(document.querySelector('[role="menu"]')).not.toBeNull();
  });

  it('removes the menu from a column with meta.menu: false under the default (AE38)', async () => {
    await renderGrid({ columns: columns({ age: false }) });
    expect(withMenu()).toEqual(['name', 'church', 'gender']);
  });

  it('closes an open menu when the app turns menus off', async () => {
    const screen = await renderGrid({ columns: columns() });
    menuButton('age')!.click();
    await wait(30);
    expect(document.querySelector('[role="menu"]')).not.toBeNull();
    await screen.rerender(gridElement({ columns: columns(), columnMenu: false }));
    await wait(30);
    expect(document.querySelector('[role="menu"]')).toBeNull();
  });

  it('ignores Shift+F10 and the context-menu key, but still sorts and filters (AE39)', async () => {
    await renderGrid({ columns: columns(), columnMenu: false });
    const church = header('church');
    church.focus();
    await userEvent.keyboard('{Shift>}{F10}{/Shift}');
    await userEvent.keyboard('{ContextMenu}');
    await wait(30);
    expect(document.querySelector('[role="menu"]')).toBeNull();
    expect(document.activeElement).toBe(church);
    await userEvent.keyboard('{Enter}');
    await wait(30);
    expect(church.getAttribute('aria-sort')).toBe('ascending');
    await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}');
    await wait(50);
    expect(document.querySelector('[role="dialog"]')).not.toBeNull();
    await userEvent.keyboard('{Escape}');
    header('church').querySelector<HTMLElement>('.jdt-filter-button')!.click();
    await wait(50);
    expect(document.querySelector('[role="dialog"]')).not.toBeNull();
  });

  it('keeps resizing and dragging, which follow their own options', async () => {
    await renderGrid({
      columns: [...columns().slice(0, 3), col.accessor('gender', { header: 'Gender', meta: { resizable: false } })],
      columnMenu: false,
    });
    expect(header('name').querySelector('.jdt-resize-handle')).not.toBeNull();
    expect(header('gender').querySelector('.jdt-resize-handle')).toBeNull();
    const name = header('name');
    const age = header('age').getBoundingClientRect();
    const start = name.getBoundingClientRect().left + 20;
    pointer(name, 'pointerdown', start);
    pointer(window, 'pointermove', start + 10);
    pointer(window, 'pointermove', age.left + age.width * 0.75);
    await vi.waitFor(() => expect(document.querySelector('.jdt-drop-indicator')).not.toBeNull());
    pointer(window, 'pointerup', age.left + age.width * 0.75);
    await wait(30);
    expect(headerOrder()).toEqual(['church', 'age', 'name', 'gender']);
  });
});
