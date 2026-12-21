import { describe, expect, it, vi } from 'vitest';
import { cell, fakeServer, header, people, renderGrid, wait } from '../../test/helpers';

const bar = () => document.querySelector<HTMLElement>('.jdt-select-bar');
const barButton = (text: string) =>
  [...(bar()?.querySelectorAll<HTMLButtonElement>('button') ?? [])].find((b) => b.textContent!.startsWith(text))!;
const headerBox = () => header('__select').querySelector<HTMLInputElement>('input')!;
const rowBox = (id: string) => cell(id, '__select')!.querySelector<HTMLInputElement>('input')!;
const toolbar = () => document.querySelector('.jdt-toolbar')!.textContent ?? '';
const status = () => document.querySelector('[role="status"]')!.textContent;
const page = async (label: string, firstId: string) => {
  document.querySelector<HTMLButtonElement>(`.jdt-pager [aria-label="${label}"]`)!.click();
  await expect.poll(() => cell(firstId, 'name')).not.toBeNull();
};
const hope = [{ id: 'church', value: { v: 1, kind: 'set', mode: 'include', values: ['Hope Chapel'] } }] as any;

// 4,218 rows matching the filter: Hope Chapel is every fifth person.
const rows = people(21_090);

describe('server mode: select all matching', () => {
  it('selects the page, then every matching row minus the ones unticked (AE20)', async () => {
    const server = fakeServer(rows);
    const onSelectAllMatchingChange = vi.fn();
    await renderGrid({
      data: undefined,
      fetchRows: server.fetchRows,
      selectionMode: 'multiple',
      initialColumnFilters: hope,
      onSelectAllMatchingChange,
    });
    await expect.poll(() => cell('p2', 'name')).not.toBeNull();
    headerBox().click();
    await wait(20);
    expect(bar()!.textContent).toContain('Select all 4,218 matching rows');
    barButton('Select all 4,218').click();
    await wait(20);
    expect(bar()!.textContent).toContain('All 4,218 matching rows selected');
    await page('Next page', 'p252');
    await page('Next page', 'p502');
    expect(rowBox('p502').checked).toBe(true);
    rowBox('p502').click();
    rowBox('p507').click();
    await wait(20);
    const last = onSelectAllMatchingChange.mock.calls.at(-1)![0];
    expect(last).toEqual({ view: { columnFilters: hope, globalFilter: '' }, excluded: ['p502', 'p507'] });
    expect(toolbar()).toContain('4,216 selected');
    expect(bar()!.textContent).toContain('2 excluded');
    expect(headerBox().indeterminate).toBe(true);
  });

  it('keeps the selection on a sort, and clears it on a filter change and says so', async () => {
    const server = fakeServer(rows);
    const screen = await renderGrid({
      data: undefined,
      fetchRows: server.fetchRows,
      selectionMode: 'multiple',
      initialSelectAllMatching: { view: { columnFilters: [], globalFilter: '' }, excluded: [] },
    });
    await expect.poll(() => cell('p0', 'name')).not.toBeNull();
    header('age').click();
    await wait(40);
    expect(bar()!.textContent).toContain('All 21,090 matching rows selected');
    // The live region moves on to "Loading rows" and the new count, so record everything it says.
    const said: string[] = [];
    const observer = new MutationObserver(() => said.push(status() ?? ''));
    observer.observe(document.querySelector('[role="status"]')!, { subtree: true, childList: true, characterData: true });
    const search = document.querySelector<HTMLInputElement>('.jdt-toolbar input')!;
    search.focus();
    const { userEvent } = await import('vitest/browser');
    await userEvent.keyboard('Person 1');
    await expect
      .poll(() => bar()?.textContent ?? '', { timeout: 3000 })
      .toContain('Selection cleared because the filters changed');
    observer.disconnect();
    expect(said.some((t) => t.includes('cleared'))).toBe(true);
    expect(toolbar()).not.toContain('selected');
    void screen;
  });

  it('clears an all-matching selection in one action', async () => {
    const server = fakeServer(rows);
    await renderGrid({
      data: undefined,
      fetchRows: server.fetchRows,
      selectionMode: 'multiple',
      initialSelectAllMatching: { view: { columnFilters: [], globalFilter: '' }, excluded: ['p3'] },
    });
    await expect.poll(() => cell('p0', 'name')).not.toBeNull();
    expect(rowBox('p3').checked).toBe(false);
    expect(rowBox('p4').checked).toBe(true);
    barButton('Clear selection').click();
    await wait(20);
    expect(bar()).toBeNull();
    expect(rowBox('p4').checked).toBe(false);
    expect(toolbar()).not.toContain('selected');
  });

  it('checks the header only for the page, not for selections on other pages', async () => {
    const server = fakeServer(rows);
    await renderGrid({ data: undefined, fetchRows: server.fetchRows, selectionMode: 'multiple' });
    await expect.poll(() => cell('p0', 'name')).not.toBeNull();
    headerBox().click();
    await wait(20);
    expect(headerBox().checked).toBe(true);
    await page('Next page', 'p50');
    expect(headerBox().checked).toBe(false);
    expect(headerBox().indeterminate).toBe(false);
    rowBox('p50').click();
    await wait(10);
    expect(headerBox().indeterminate).toBe(true);
    expect(toolbar()).toContain('51 selected');
  });

  it('does not offer select all matching while a new query loads', async () => {
    const server = fakeServer(rows, { manual: true });
    await renderGrid({ data: undefined, fetchRows: server.fetchRows, selectionMode: 'multiple' });
    server.calls[0]!.resolve();
    await expect.poll(() => cell('p0', 'name')).not.toBeNull();
    headerBox().click();
    await wait(20);
    expect(barButton('Select all').disabled).toBe(false);
    header('age').click();
    await wait(20);
    expect(server.calls).toHaveLength(2);
    expect(barButton('Select all').disabled).toBe(true);
    barButton('Select all').click();
    await wait(20);
    expect(bar()!.textContent).not.toContain('matching rows selected');
  });
});
