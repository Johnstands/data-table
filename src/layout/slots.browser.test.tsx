import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { fakeServer, gridElement, people, personColumns, renderGrid, wait, type Person } from '../../test/helpers';
import { DataTable, type DataTableFooterInfo } from '..';

const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r(null)));
const footer = () => document.querySelector<HTMLElement>('.jdt-footer');
const scroll = () => document.querySelector<HTMLElement>('.jdt-scroll')!;
const pager = () => document.querySelector<HTMLElement>('.jdt-pager');

function summary(info: DataTableFooterInfo) {
  return info.loading ? '—' : `${info.matchingRows} delegation(s) · ${info.selectedRows} selected`;
}

describe('footer', () => {
  it('shows a summary that follows the search (AE30)', async () => {
    await renderGrid({ data: people(12), footer: summary });
    expect(footer()!.textContent).toContain('12 delegation(s)');
    const search = document.querySelector<HTMLInputElement>('.jdt-search')!;
    await userEvent.type(search, 'Person 1');
    await userEvent.keyboard('{Enter}');
    await wait(50);
    // Person 1, 10, 11
    expect(footer()!.textContent).toContain('3 delegation(s)');
  });

  it('frames the rows and the bar in one border, with the pager in the bar', async () => {
    await renderGrid({ data: people(120), paginated: true, footer: 'Summary' });
    expect(scroll().hasAttribute('data-framed')).toBe(true);
    expect(getComputedStyle(scroll()).borderTopStyle).toBe('solid');
    expect(getComputedStyle(scroll()).borderBottomStyle).toBe('none');
    expect(getComputedStyle(footer()!).borderBottomStyle).toBe('solid');
    // The bar sits flush under the rows, with no gap between the two halves of the border.
    expect(footer()!.getBoundingClientRect().top).toBeCloseTo(scroll().getBoundingClientRect().bottom, 0);
    expect(pager()!.closest('.jdt-footer')).not.toBeNull();
    expect(footer()!.querySelector('.jdt-footer-start')!.textContent).toBe('Summary');
  });

  it('wraps footer and pager without overlap at 390 px, at every density (R145)', async () => {
    for (const density of ['compact', 'normal', 'comfortable'] as const) {
      const screen = await render(
        <div style={{ width: 390 }}>
          <DataTable<Person>
            aria-label="People"
            columns={personColumns}
            data={people(120)}
            getRowId={(r) => r.id}
            height={300}
            paginated
            density={density}
            footer="120 delegation(s) · 840 delegate(s) · 3 unprinted"
          />
        </div>,
      );
      await nextFrame();
      const start = footer()!.querySelector('.jdt-footer-start')!.getBoundingClientRect();
      const p = pager()!.getBoundingClientRect();
      const overlap = start.right > p.left && start.left < p.right && start.bottom > p.top && start.top < p.bottom;
      expect(overlap).toBe(false);
      expect(footer()!.getBoundingClientRect().right).toBeLessThanOrEqual(document.querySelector('.jdt-root')!.getBoundingClientRect().right + 0.5);
      await screen.unmount();
    }
  });

  it('leaves a grid without a footer as in 0.6', async () => {
    await renderGrid({ data: people(120), paginated: true });
    expect(footer()).toBeNull();
    expect(scroll().hasAttribute('data-framed')).toBe(false);
    expect(getComputedStyle(scroll()).borderTopStyle).toBe('solid');
    expect(pager()!.parentElement!.classList.contains('jdt-root')).toBe(true);
  });

  it('gets no total and the server total in server mode', async () => {
    const seen: DataTableFooterInfo[] = [];
    const server = fakeServer(people(300));
    await renderGrid({ data: undefined, fetchRows: server.fetchRows, footer: (info) => (seen.push(info), 'x') });
    await wait(50);
    const last = seen.at(-1)!;
    expect(last.totalRows).toBeUndefined();
    expect(last.matchingRows).toBe(300);
  });

  it('keeps the rows mounted, scrolled and sized when the footer turns on and off', async () => {
    const screen = await renderGrid({ data: people(300) });
    await nextFrame();
    const before = scroll();
    before.scrollTop = 1200;
    await nextFrame();
    await screen.rerender(gridElement({ data: people(300), footer: 'Summary' }));
    await nextFrame();
    expect(scroll()).toBe(before);
    expect(scroll().scrollTop).toBe(1200);
    expect(footer()!.textContent).toBe('Summary');
    await screen.rerender(gridElement({ data: people(300) }));
    await nextFrame();
    expect(scroll()).toBe(before);
    expect(footer()).toBeNull();
    // The width observer still follows the scroller: widening the container stretches the columns.
    (scroll().parentElement!.parentElement as HTMLElement).style.width = '1300px';
    await wait(50);
    expect(document.querySelector<HTMLElement>('[role="grid"]')!.getBoundingClientRect().width).toBeGreaterThan(1250);
  });

  it('treats footer={null} as no footer, and keeps the bar for a function that returns null', async () => {
    const screen = await renderGrid({ data: people(10), footer: null });
    expect(footer()).toBeNull();
    expect(scroll().hasAttribute('data-framed')).toBe(false);
    await screen.unmount();
    await renderGrid({ data: people(10), footer: () => null });
    expect(footer()).not.toBeNull();
  });

  it('tells the footer when a first load is in progress', async () => {
    await renderGrid({ data: [], loading: true, footer: summary });
    expect(footer()!.textContent).toBe('—');
  });
});

describe('toolbar slot', () => {
  it('puts app controls after Export CSV, in Tab order (AE31)', async () => {
    await renderGrid({
      data: people(10),
      exportButton: true,
      toolbarEnd: (
        <>
          <button type="button">By Church</button>
          <button type="button">Refresh</button>
        </>
      ),
    });
    const buttons = [...document.querySelectorAll<HTMLButtonElement>('.jdt-toolbar button')].map((b) => b.textContent);
    const at = buttons.findIndex((t) => t?.includes('Export CSV'));
    expect(buttons.slice(at + 1)).toEqual(['By Church', 'Refresh']);
    const exportButton = [...document.querySelectorAll<HTMLButtonElement>('.jdt-toolbar button')][at];
    exportButton.focus();
    await userEvent.tab();
    expect(document.activeElement?.textContent).toBe('By Church');
    await userEvent.tab();
    expect(document.activeElement?.textContent).toBe('Refresh');
  });

  it('shows only the app controls with toolbar={false}', async () => {
    await renderGrid({ data: people(10), toolbar: false, toolbarEnd: <button type="button">Refresh</button> });
    expect(document.querySelector('.jdt-toolbar')).not.toBeNull();
    expect(document.querySelector('.jdt-search')).toBeNull();
    expect(document.querySelector('.jdt-toolbar')!.textContent).toBe('Refresh');
  });

  it('mounts no toolbar for an empty slot with toolbar={false}', async () => {
    for (const toolbarEnd of [null, false, () => null] as const) {
      const screen = await renderGrid({ data: people(10), toolbar: false, toolbarEnd });
      expect(document.querySelector('.jdt-toolbar')).toBeNull();
      await screen.unmount();
    }
  });

  it('keeps toolbar={false} hiding the toolbar when there is no slot', async () => {
    await renderGrid({ data: people(10), toolbar: false });
    expect(document.querySelector('.jdt-toolbar')).toBeNull();
  });
});
