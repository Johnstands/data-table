import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { cell, header, people, renderGrid, wait } from '../test/helpers';

const box = (rowId: string) => cell(rowId, '__select')!.querySelector('input')!;
const selectAll = () => header('__select').querySelector('input')!;
const row = (rowId: string) => cell(rowId, 'name')!.closest('[role="row"]')!;
const note = () => document.querySelector('.jdt-toolbar')!.textContent ?? '';

describe('row selection', () => {
  it('has no selection column unless selectionMode is set', async () => {
    await renderGrid();
    expect(header('__select')).toBeNull();
    expect(document.querySelector('[role="grid"]')!.hasAttribute('aria-multiselectable')).toBe(false);
  });

  it('selects rows with their checkboxes and reports the selection', async () => {
    const onRowSelectionChange = vi.fn();
    await renderGrid({ selectionMode: 'multiple', onRowSelectionChange });
    expect(document.querySelector('[role="grid"]')!.getAttribute('aria-multiselectable')).toBe('true');
    box('p1').click();
    box('p3').click();
    await wait(20);
    expect(row('p1').getAttribute('aria-selected')).toBe('true');
    expect(row('p2').getAttribute('aria-selected')).toBe('false');
    expect(note()).toContain('2 selected');
    expect(onRowSelectionChange).toHaveBeenLastCalledWith({ p1: true, p3: true });
    box('p1').click();
    await wait(20);
    expect(onRowSelectionChange).toHaveBeenLastCalledWith({ p3: true });
  });

  it('keeps the selection column pinned first', async () => {
    await renderGrid({ selectionMode: 'multiple', initialColumnPinning: { start: ['age'], end: [] } });
    const order = [...document.querySelectorAll<HTMLElement>('[data-header="true"]')]
      .sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left)
      .map((h) => h.dataset.colId);
    expect(order.slice(0, 2)).toEqual(['__select', 'age']);
    expect(header('__select').dataset.pin).toBe('start');
  });

  it('does not select when a row is clicked', async () => {
    await renderGrid({ selectionMode: 'multiple' });
    cell('p2', 'name')!.click();
    await wait(20);
    expect(row('p2').getAttribute('aria-selected')).toBe('false');
  });

  it('toggles the focused row with Space and selects a range with Shift+Space', async () => {
    await renderGrid({ selectionMode: 'multiple' });
    cell('p1', 'name')!.focus();
    await userEvent.keyboard(' ');
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}');
    await userEvent.keyboard('{Shift>} {/Shift}');
    await wait(20);
    for (const id of ['p1', 'p2', 'p3', 'p4']) expect(row(id).getAttribute('aria-selected')).toBe('true');
    expect(row('p5').getAttribute('aria-selected')).toBe('false');
  });

  it('selects a range with Shift-click', async () => {
    await renderGrid({ selectionMode: 'multiple' });
    box('p2').click();
    box('p6').dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true }));
    await wait(20);
    expect(note()).toContain('5 selected');
  });

  it('selects every filtered row, and only those, with Select all', async () => {
    const onRowSelectionChange = vi.fn();
    await renderGrid({ selectionMode: 'multiple', initialGlobalFilter: 'Person 1', onRowSelectionChange });
    await wait(20);
    selectAll().click();
    await wait(20);
    // Person 1 and Person 10–19.
    expect(Object.keys(onRowSelectionChange.mock.lastCall![0]).length).toBe(11);
    expect(selectAll().checked).toBe(true);
  });

  it('shows Select all as partly checked when the selection includes rows the filters hide', async () => {
    await renderGrid({ selectionMode: 'multiple', initialRowSelection: { p2: true, p11: true }, initialGlobalFilter: 'Person 1' });
    await wait(20);
    expect(selectAll().indeterminate).toBe(true);
    selectAll().click();
    await wait(20);
    expect(selectAll().checked).toBe(false);
    expect(selectAll().indeterminate).toBe(true);
    expect(note()).toContain('12 selected');
  });

  it('selects all from the keyboard on the selection header', async () => {
    await renderGrid({ selectionMode: 'multiple', data: people(30) });
    header('__select').focus();
    await userEvent.keyboard(' ');
    await wait(20);
    expect(note()).toContain('30 selected');
  });

  it('allows one row at a time in single mode', async () => {
    const onRowSelectionChange = vi.fn();
    await renderGrid({ selectionMode: 'single', onRowSelectionChange });
    expect(box('p1').type).toBe('radio');
    expect(header('__select').querySelector('input')).toBeNull();
    box('p1').click();
    box('p4').click();
    await wait(20);
    expect(onRowSelectionChange).toHaveBeenLastCalledWith({ p4: true });
  });

  it('drops rows that leave the data from the selection', async () => {
    const onRowSelectionChange = vi.fn();
    const screen = await renderGrid({ selectionMode: 'multiple', initialRowSelection: { p1: true, p2: true }, onRowSelectionChange });
    await screen.rerender(
      // Same grid, without person 2.
      (await import('../test/helpers')).gridElement({
        selectionMode: 'multiple',
        initialRowSelection: { p1: true, p2: true },
        onRowSelectionChange,
        data: people(100).filter((p) => p.id !== 'p2'),
      }),
    );
    await wait(20);
    expect(onRowSelectionChange).toHaveBeenLastCalledWith({ p1: true });
  });

  it('respects a row the app marks as not selectable', async () => {
    await renderGrid({
      selectionMode: 'multiple',
      data: people(10),
      tableOptions: { enableRowSelection: (r: any) => r.original.age !== 12 },
    });
    selectAll().click();
    await wait(20);
    expect(note()).toContain('9 selected');
    expect(row('p2').getAttribute('aria-selected')).toBe('false');
  });
});
