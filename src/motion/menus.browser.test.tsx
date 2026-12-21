import type { ColumnDef } from '@tanstack/react-table';
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { createColumnHelper, editable, type DataTableFeatures } from '..';
import { cell, header, renderGrid, scroller, wait, type Person } from '../../test/helpers';

const menuButton = (name: string) => document.querySelector<HTMLButtonElement>(`button[aria-label="${name} column menu"]`)!;
const popovers = () => [...document.querySelectorAll<HTMLElement>('.jdt-popover')];
const status = () => document.querySelector('[role="status"]')?.textContent ?? '';

describe('menu motion', () => {
  it('fades a menu in and makes it usable within the quick duration (AE23)', async () => {
    await renderGrid({ motion: true });
    menuButton('Name').click();
    await wait(10);
    const menu = popovers()[0]!;
    expect(menu.getAnimations().length).toBeGreaterThan(0);
    await wait(200);
    expect(getComputedStyle(menu).opacity).toBe('1');
    expect(menu.getAnimations()).toEqual([]);
    expect(menu.hasAttribute('inert')).toBe(false);
  });

  it('Escape returns focus at once and the fading copy is inert, then gone (R131, R132)', async () => {
    await renderGrid({ motion: true });
    menuButton('Name').click();
    await wait(200);
    await userEvent.keyboard('{Escape}');
    expect(document.activeElement).toBe(header('name'));
    const closing = popovers()[0]!;
    expect(closing.hasAttribute('data-closing')).toBe(true);
    expect(closing.inert).toBe(true);
    await userEvent.keyboard('{ArrowDown}');
    expect(document.activeElement?.getAttribute('data-row-id')).toBe('p0');
    await wait(250);
    expect(popovers()).toEqual([]);
  });

  it('a user scroll removes a fading menu at once', async () => {
    await renderGrid({ motion: true, theme: { motionScale: 6 } });
    menuButton('Name').click();
    await wait(50);
    await userEvent.keyboard('{Escape}');
    expect(popovers()).toHaveLength(1);
    scroller().scrollTop = 30;
    scroller().dispatchEvent(new Event('scroll'));
    await wait(10);
    expect(popovers()).toEqual([]);
  });

  it('reopening the same menu while it fades out reuses it without a flash (AE26)', async () => {
    // Slowed down, so a loaded machine still reopens it early in the fade.
    await renderGrid({ motion: true, theme: { motionScale: 6 } });
    menuButton('Name').click();
    await expect.poll(() => getComputedStyle(popovers()[0]!).opacity, { timeout: 3000 }).toBe('1');
    await userEvent.keyboard('{Escape}');
    const first = popovers()[0]!;
    menuButton('Name').click();
    await wait(5);
    expect(popovers()).toEqual([first]);
    expect(first.hasAttribute('data-closing')).toBe(false);
    expect(Number(getComputedStyle(first).opacity)).toBeGreaterThan(0.3);
    expect(first.contains(document.activeElement)).toBe(true);
  });

  it('opening a different menu removes the fading one at once', async () => {
    await renderGrid({ motion: true });
    menuButton('Name').click();
    await wait(200);
    await userEvent.keyboard('{Escape}');
    menuButton('Age').click();
    await wait(5);
    expect(popovers()).toHaveLength(1);
    expect(popovers()[0]!.getAttribute('aria-label')).toBe('Age column');
  });

  it('closes instantly without motion', async () => {
    await renderGrid();
    menuButton('Name').click();
    await wait(30);
    await userEvent.keyboard('{Escape}');
    expect(popovers()).toEqual([]);
  });

  it('announces a sort from the column menu the same way with and without motion (R135)', async () => {
    const run = async (motion: boolean) => {
      const screen = await renderGrid({ motion });
      menuButton('Age').click();
      await wait(30);
      const item = [...document.querySelectorAll<HTMLElement>('.jdt-popover [role="menuitem"]')].find((el) =>
        el.textContent?.includes('Sort ascending'),
      )!;
      item.click();
      await expect.poll(status).not.toBe('');
      const said = status();
      await screen.unmount();
      return said;
    };
    const off = await run(false);
    expect(off).not.toBe('');
    expect(await run(true)).toBe(off);
  });
});

const col = createColumnHelper<Person>();
const editColumns: ColumnDef<DataTableFeatures, Person, any>[] = [
  col.accessor('name', { header: 'Name', meta: { edit: editable() } }),
  col.accessor('age', { header: 'Age' }),
];

describe('Save bar motion', () => {
  it('fades the Save bar in and out, and its buttons work during the fade', async () => {
    const onSaveEdits = vi.fn(async () => {});
    await renderGrid({ motion: true, columns: editColumns, editMode: 'save-button', onSaveEdits });
    cell('p0', 'name')!.focus();
    await wait(10);
    await userEvent.keyboard('Al{Enter}');
    await wait(5);
    const bar = document.querySelector<HTMLElement>('.jdt-edit-bar')!;
    expect(bar.getAnimations().length).toBeGreaterThan(0);
    bar.querySelector<HTMLElement>('[data-variant="primary"]')!.click();
    await wait(30);
    expect(onSaveEdits).toHaveBeenCalledTimes(1);
    const leaving = document.querySelector<HTMLElement>('.jdt-edit-bar')!;
    expect(leaving.hasAttribute('data-closing')).toBe(true);
    expect(leaving.inert).toBe(true);
    await wait(250);
    expect(document.querySelector('.jdt-edit-bar')).toBeNull();
  });
});
