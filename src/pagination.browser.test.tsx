import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { cell, columnText, header, people, renderGrid, scroller, wait } from '../test/helpers';

const pager = () => document.querySelector<HTMLElement>('.jdt-pager');
const pageText = () => pager()!.querySelector('.jdt-pager-page')!.textContent;
const rangeText = () => pager()!.querySelector('.jdt-pager-range')!.textContent;
const button = (label: string) => pager()!.querySelector<HTMLButtonElement>(`[aria-label="${label}"]`)!;
const sizeSelect = () => pager()!.querySelector('select')!;

describe('pagination', () => {
  it('has no pager unless paginated is set', async () => {
    await renderGrid();
    expect(pager()).toBeNull();
  });

  it('shows 50 rows a page by default and moves between pages', async () => {
    const onPaginationChange = vi.fn();
    await renderGrid({ paginated: true, data: people(120), onPaginationChange });
    expect(pageText()).toBe('Page 1 of 3');
    expect(rangeText()).toBe('1–50 of 120');
    expect(button('Previous page').disabled).toBe(true);
    button('Next page').click();
    await wait(20);
    expect(pageText()).toBe('Page 2 of 3');
    expect(columnText('name')[0]).toBe('Person 50');
    expect(onPaginationChange).toHaveBeenLastCalledWith({ pageIndex: 1, pageSize: 50 });
    button('Last page').click();
    await wait(20);
    expect(rangeText()).toBe('101–120 of 120');
    expect(button('Next page').disabled).toBe(true);
  });

  it('numbers rows across pages for screen readers', async () => {
    await renderGrid({ paginated: true, data: people(120), initialPagination: { pageIndex: 1, pageSize: 50 } });
    const first = cell('p50', 'name')!.closest('[role="row"]')!;
    // One header row, then rows 1–50 on page 1.
    expect(first.getAttribute('aria-rowindex')).toBe('52');
    expect(document.querySelector('[role="grid"]')!.getAttribute('aria-rowcount')).toBe('121');
  });

  it('changes the page size and starts again on page 1', async () => {
    await renderGrid({ paginated: true, data: people(120), initialPagination: { pageIndex: 2, pageSize: 50 } });
    await userEvent.selectOptions(sizeSelect(), '25');
    await wait(20);
    expect(pageText()).toBe('Page 1 of 5');
    expect(rangeText()).toBe('1–25 of 120');
  });

  it('accepts its own page sizes', async () => {
    await renderGrid({ paginated: true, pageSizeOptions: [10, 20], initialPagination: { pageIndex: 0, pageSize: 10 } });
    expect([...sizeSelect().options].map((o) => o.value)).toEqual(['10', '20']);
    expect(pageText()).toBe('Page 1 of 10');
  });

  it('goes back to page 1 when the sort, filters or search change', async () => {
    await renderGrid({ paginated: true, data: people(120), initialPagination: { pageIndex: 2, pageSize: 50 } });
    header('age').click();
    // Sorting applies in a transition, so wait for it rather than a fixed time.
    await vi.waitFor(() => expect(pageText()).toBe('Page 1 of 3'));
    expect(header('age').getAttribute('aria-sort')).toBe('ascending');
  });

  it('stays on the last page that exists when rows drop away', async () => {
    const screen = await renderGrid({ paginated: true, data: people(120), initialPagination: { pageIndex: 2, pageSize: 50 } });
    await screen.rerender(
      (await import('../test/helpers')).gridElement({
        paginated: true,
        data: people(60),
        initialPagination: { pageIndex: 2, pageSize: 50 },
      }),
    );
    await wait(30);
    expect(pageText()).toBe('Page 2 of 2');
    expect(rangeText()).toBe('51–60 of 60');
  });

  it('scrolls back to the top on a new page', async () => {
    await renderGrid({ paginated: true, data: people(120) });
    scroller().scrollTop = 800;
    await wait(30);
    button('Next page').click();
    await wait(30);
    expect(scroller().scrollTop).toBe(0);
  });
});
