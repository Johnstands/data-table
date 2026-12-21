import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { cell, columnText, fakeServer, gridElement, header, people, personColumns, renderGrid, wait } from '../../test/helpers';

const root = () => document.querySelector<HTMLElement>('.jdt-root')!;
const bar = () => document.querySelector<HTMLElement>('.jdt-progress');
const errorBar = () => document.querySelector<HTMLElement>('.jdt-load-error');
const status = () => document.querySelector('[role="status"]')!.textContent;
const pagerButton = (label: string) => document.querySelector<HTMLButtonElement>(`.jdt-pager [aria-label="${label}"]`)!;
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r(null)));

describe('server mode: loading and errors', () => {
  it('shows the bar within a frame and keeps the old rows dimmed until the reply', async () => {
    const server = fakeServer(people(300), { manual: true });
    await renderGrid({ data: undefined, fetchRows: server.fetchRows });
    server.calls[0]!.resolve();
    await wait(20);
    expect(bar()).toBeNull();
    pagerButton('Next page').click();
    await nextFrame();
    expect(bar()).not.toBeNull();
    expect(root().hasAttribute('data-loading')).toBe(true);
    expect(columnText('name')[0]).toBe('Person 0');
    expect(getComputedStyle(document.querySelector('.jdt-body')!).pointerEvents).toBe('none');
    expect(document.querySelector('[role="grid"]')!.getAttribute('aria-busy')).toBe('true');
    expect(bar()!.closest('[role="grid"]')).toBeNull();
    server.calls[1]!.resolve();
    await wait(20);
    expect(bar()).toBeNull();
    expect(root().hasAttribute('data-loading')).toBe(false);
    expect(columnText('name')[0]).toBe('Person 50');
  });

  it('ignores Space and typing while rows load', async () => {
    const server = fakeServer(people(300), { manual: true });
    const edited: unknown[] = [];
    const cols = personColumns.map((c: any) => (c.accessorKey === 'name' ? { ...c, meta: { ...c.meta, edit: { kind: 'text' } } } : c));
    await renderGrid({
      data: undefined,
      fetchRows: server.fetchRows,
      columns: cols,
      selectionMode: 'multiple',
      editMode: 'immediate',
      onCellEdit: (c) => void edited.push(c),
    });
    server.calls[0]!.resolve();
    await wait(20);
    cell('p0', 'name')!.focus();
    await wait(10);
    pagerButton('Next page').click();
    await nextFrame();
    cell('p0', 'name')!.focus();
    await userEvent.keyboard(' ');
    await userEvent.keyboard('x');
    await wait(20);
    expect(document.querySelector('.jdt-editor')).toBeNull();
    expect(cell('p0', '__select')!.querySelector('input')!.checked).toBe(false);
  });

  it('keeps the rows and sort when a fetch fails, and Retry loads it (AE19)', async () => {
    const server = fakeServer(people(300));
    await renderGrid({ data: undefined, fetchRows: server.fetchRows });
    await wait(30);
    server.fail('Could not load rows');
    header('name').click();
    await expect.poll(() => errorBar()).not.toBeNull();
    expect(errorBar()!.getAttribute('role')).toBe('alert');
    expect(errorBar()!.textContent).toContain('Could not load rows');
    expect(columnText('name')[0]).toBe('Person 0');
    expect(header('name').getAttribute('aria-sort')).toBe('ascending');
    server.fail(null);
    const retry = errorBar()!.querySelector('button')!;
    retry.focus();
    retry.click();
    await expect.poll(() => errorBar()).toBeNull();
    expect(server.calls.at(-1)!.view.sorting).toEqual([{ id: 'name', desc: false }]);
    await expect.poll(() => document.activeElement!.closest('[role="grid"]')).not.toBeNull();
  });

  it('shows a failed first load with Retry where the empty state would be', async () => {
    const server = fakeServer(people(30));
    server.fail('Server unavailable');
    await renderGrid({ data: undefined, fetchRows: server.fetchRows });
    await wait(30);
    const empty = document.querySelector<HTMLElement>('.jdt-empty')!;
    expect(empty.textContent).toContain('Server unavailable');
    server.fail(null);
    empty.querySelector('button')!.click();
    await wait(30);
    expect(document.querySelector('.jdt-empty')).toBeNull();
    expect(columnText('name')[0]).toBe('Person 0');
  });

  it('shows placeholder rows while the first page loads', async () => {
    const server = fakeServer(people(30), { manual: true });
    await renderGrid({ data: undefined, fetchRows: server.fetchRows });
    expect(document.querySelectorAll('.jdt-placeholder-row').length).toBeGreaterThan(0);
    server.calls[0]!.resolve();
    await wait(20);
    expect(document.querySelector('.jdt-placeholder-row')).toBeNull();
  });

  it('puts Retry in the Tab order before the grid', async () => {
    const server = fakeServer(people(300));
    await render(
      <div>
        <button type="button">before</button>
        {gridElement({ data: undefined, fetchRows: server.fetchRows, toolbar: false })}
      </div>,
    );
    await wait(30);
    server.fail('Could not load rows');
    pagerButton('Next page').click();
    await wait(30);
    document.querySelector<HTMLButtonElement>('button')!.focus();
    await userEvent.tab();
    expect(document.activeElement!.textContent).toBe('Retry');
    await userEvent.tab();
    expect(document.activeElement!.closest('[role="grid"]')).not.toBeNull();
  });

  it('shows the empty state without filters and the no-match state with one', async () => {
    const empty = fakeServer([]);
    const screen = await renderGrid({ data: undefined, fetchRows: empty.fetchRows });
    await wait(30);
    expect(document.querySelector('.jdt-empty')!.textContent).toContain('No data to show');
    const some = fakeServer(people(30));
    await screen.unmount();
    await renderGrid({ data: undefined, fetchRows: some.fetchRows, initialGlobalFilter: 'nobody' });
    await wait(30);
    expect(document.querySelector('.jdt-empty')!.textContent).toContain('No rows match');
  });

  it('counts and numbers rows from the total', async () => {
    const server = fakeServer(people(500));
    await renderGrid({ data: undefined, fetchRows: server.fetchRows, initialPagination: { pageIndex: 1, pageSize: 50 } });
    await wait(30);
    expect(document.querySelector('[role="grid"]')!.getAttribute('aria-rowcount')).toBe('501');
    expect(cell('p50', 'name')!.closest('[role="row"]')!.getAttribute('aria-rowindex')).toBe('52');
  });

  it('announces loading, then the page, and gives the matching count after a filter', async () => {
    const server = fakeServer(people(500), { manual: true });
    await renderGrid({ data: undefined, fetchRows: server.fetchRows });
    server.calls[0]!.resolve();
    await wait(20);
    await expect.poll(() => status()).toBe('Page 1 of 10, 50 rows');
    pagerButton('Next page').click();
    await expect.poll(() => status()).toBe('Loading rows');
    server.calls[1]!.resolve();
    await expect.poll(() => status()).toBe('Page 2 of 10, 50 rows');
    const search = document.querySelector<HTMLInputElement>('.jdt-search input, input[type="search"]')!;
    await userEvent.fill(search, 'Person 1');
    await expect.poll(() => server.calls.at(-1)!.view.globalFilter).toBe('Person 1');
    await expect.poll(() => status()).toBe('Loading rows');
    server.calls.at(-1)!.resolve();
    await expect.poll(() => status()).toBe('111 matching rows');
    expect(document.querySelector('.jdt-toolbar')!.textContent).toContain('111 matching rows');
  });

  it('shows the error bar when fetchRows throws instead of rejecting', async () => {
    const fetchRows = () => {
      throw new Error('Bad query');
    };
    await renderGrid({ data: undefined, fetchRows: fetchRows as any });
    await expect.poll(() => document.querySelector('.jdt-empty')?.textContent ?? '').toContain('Bad query');
    expect(document.querySelector('[role="grid"]')).not.toBeNull();
  });

  it('keeps focus on Retry when it fails again, and leaves a later search alone', async () => {
    const server = fakeServer(people(300), { delay: 30 });
    await renderGrid({ data: undefined, fetchRows: server.fetchRows });
    await wait(30);
    server.fail('Could not load rows');
    header('name').click();
    await expect.poll(() => errorBar()?.querySelector('button') ?? null).not.toBeNull();
    const retry = errorBar()!.querySelector('button')!;
    retry.focus();
    const before = server.calls.length;
    retry.click();
    await expect.poll(() => server.calls.length).toBe(before + 1);
    await wait(80);
    expect(errorBar()?.querySelector('button')).toBeTruthy();
    await expect.poll(() => document.activeElement).toBe(errorBar()!.querySelector('button'));
    server.fail(null);
    const search = document.querySelector<HTMLInputElement>('.jdt-search input, input[type="search"]')!;
    search.focus();
    await userEvent.keyboard('Person 1');
    await expect.poll(() => errorBar()).toBeNull();
    await expect.poll(() => server.calls.at(-1)!.view.globalFilter).toBe('Person 1');
    await wait(60);
    expect(document.activeElement).toBe(search);
  });
});
