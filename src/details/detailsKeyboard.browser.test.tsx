import { createRef } from 'react';
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { DataTable, editable, type DataTableHandle } from '..';
import { cell, gridElement, nextFrame, people, personColumns, renderGrid, scroller, wait, type Person } from '../../test/helpers';

const settle = async (ms = 0) => {
  if (ms) await wait(ms);
  await nextFrame();
  await nextFrame();
};
const active = () => document.activeElement as HTMLElement;
const outerGrid = () => document.querySelector<HTMLElement>('[role="grid"]')!;
/** Where focus is in the outer grid: "row:col", or "nested" inside a panel's grid. */
const pos = () => {
  const el = active();
  if (el.closest('[role="grid"]') !== outerGrid()) return 'nested';
  return `${el.dataset.header === 'true' ? 'header' : el.dataset.rowId}:${el.dataset.colId}`;
};
const panel = (rowId: string) =>
  document.querySelector<HTMLElement>(`.jdt-body > .jdt-detail-row [data-jdt-panel][data-row-id="${rowId}"]`);
const isOpen = (rowId: string) => cell(rowId, '__expand')!.querySelector('button')!.getAttribute('aria-expanded') === 'true';

function nested() {
  // Same row and column ids as the outer grid, to show the two stay apart.
  return (
    <DataTable<Person>
      aria-label="Nested"
      columns={personColumns}
      data={people(5)}
      getRowId={(r) => r.id}
      height="auto"
      toolbar={false}
      editMode="immediate"
      onSaveEdits={() => undefined}
    />
  );
}

describe('row details keyboard', () => {
  it('Enter on a chevron opens and closes the row; Space still selects it', async () => {
    await renderGrid({ renderDetail: () => <div>details</div>, selectionMode: 'multiple' });
    cell('p1', '__expand')!.focus();
    await settle();
    await userEvent.keyboard('{Enter}');
    await settle(30);
    expect(isOpen('p1')).toBe(true);
    await userEvent.keyboard('{Enter}');
    await settle(30);
    expect(isOpen('p1')).toBe(false);
    await userEvent.keyboard(' ');
    await settle(30);
    expect(cell('p1', 'name')!.closest('[role="row"]')!.getAttribute('aria-selected')).toBe('true');
  });

  it('steps onto a panel, into its grid and back out (AE16)', async () => {
    await renderGrid({ renderDetail: () => nested(), initialExpanded: { p1: true } });
    await settle(60);
    cell('p1', 'church')!.focus();
    await settle();
    await userEvent.keyboard('{ArrowDown}');
    await settle();
    expect(pos()).toBe('p1:__panel');
    expect(active()).toBe(panel('p1'));
    await userEvent.keyboard('{Enter}');
    await settle();
    expect(pos()).toBe('nested');
    // Arrows move inside the nested grid and leave the outer grid alone.
    await userEvent.keyboard('{ArrowDown}{ArrowRight}');
    await settle();
    expect(pos()).toBe('nested');
    await userEvent.keyboard('{Escape}');
    await settle();
    expect(pos()).toBe('p1:__panel');
    await userEvent.keyboard('{ArrowDown}');
    await settle();
    expect(pos()).toBe('p2:church');
    await userEvent.keyboard('{ArrowUp}');
    await settle();
    expect(pos()).toBe('p1:__panel');
    await userEvent.keyboard('{ArrowUp}');
    await settle();
    expect(pos()).toBe('p1:church');
  });

  it('leaves the outer grid unchanged by focus, clicks and typing in a nested grid with the same ids', async () => {
    await render(
      gridElement({
        renderDetail: () => nested(),
        initialExpanded: { p1: true },
        editMode: 'immediate',
        onSaveEdits: () => undefined,
        columns: personColumns.map((c: any) => ({ ...c, meta: { ...c.meta, edit: editable() } })),
      }),
    );
    await settle(80);
    const inner = panel('p1')!.querySelector<HTMLElement>('[data-row-id="p0"][data-col-id="name"]')!;
    await userEvent.dblClick(inner);
    await settle(30);
    expect(document.querySelectorAll('.jdt-body > .jdt-row .jdt-editor').length).toBe(0);
    await userEvent.keyboard('{Escape}');
    await settle();
    inner.focus();
    await settle();
    await userEvent.keyboard('x');
    await settle(30);
    expect(document.querySelectorAll('.jdt-body > .jdt-row .jdt-editor').length).toBe(0);
    // The outer grid's active spot is the panel, not a row cell with the nested grid's ids.
    const outerActive = [...outerGrid().querySelectorAll<HTMLElement>('[data-active="true"]')].filter(
      (el) => el.closest('[role="grid"]') === outerGrid(),
    );
    expect(outerActive).toEqual([panel('p1')]);
  });

  it('Tab from an outer cell skips over open panels', async () => {
    await render(
      <div>
        {gridElement({ renderDetail: () => <button type="button">inside</button>, initialExpanded: { p0: true, p1: true } })}
        <button type="button">after</button>
      </div>,
    );
    await settle(60);
    cell('p0', 'name')!.focus();
    await settle();
    await userEvent.keyboard('{Tab}');
    await settle();
    expect(active().textContent).toBe('after');
  });

  it('Shift+Tab from after the grid stops at its Tab stop, not in a panel', async () => {
    await render(
      <div>
        {gridElement({ renderDetail: () => <button type="button">inside</button>, initialExpanded: { p0: true, p1: true } })}
        <button type="button">after</button>
      </div>,
    );
    await settle(60);
    cell('p0', 'name')!.focus();
    await settle();
    await userEvent.keyboard('{Tab}');
    await settle();
    expect(active().textContent).toBe('after');
    await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
    await settle();
    expect(pos()).toBe('p0:name');
  });

  it('Shift+Tab from after the grid does not land in a nested grid', async () => {
    await render(
      <div>
        {gridElement({ renderDetail: nested, initialExpanded: { p0: true } })}
        <button type="button">after</button>
      </div>,
    );
    await settle(60);
    [...document.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent === 'after')!.focus();
    await settle();
    await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
    await settle();
    expect(pos()).not.toBe('nested');
    expect(outerGrid().contains(active())).toBe(true);
  });

  it('Tab from a nested grid leaves the outer grid', async () => {
    await render(
      <div>
        {gridElement({ renderDetail: nested, initialExpanded: { p0: true, p1: true } })}
        <button type="button">after</button>
      </div>,
    );
    await settle(60);
    const inner = [...panel('p0')!.querySelectorAll<HTMLElement>('[data-jdt-cell]')].find((c) => c.dataset.rowId === 'p0' && c.dataset.colId === 'name')!;
    inner.focus();
    await settle();
    expect(pos()).toBe('nested');
    await userEvent.keyboard('{Tab}');
    await settle();
    expect(active().textContent).toBe('after');
  });

  it('keeps the row in view when Arrow Down lands on a row with a tall panel', async () => {
    await renderGrid({ height: 300, renderDetail: () => <div style={{ height: 600 }} />, initialExpanded: { p6: true } });
    await settle(60);
    cell('p0', 'name')!.focus();
    await settle();
    for (let i = 0; i < 6; i++) await userEvent.keyboard('{ArrowDown}');
    await settle(30);
    expect(pos()).toBe('p6:name');
    const row = cell('p6', 'name')!.getBoundingClientRect();
    const view = scroller().getBoundingClientRect();
    expect(row.top).toBeGreaterThanOrEqual(view.top);
    expect(row.bottom).toBeLessThanOrEqual(view.bottom);
  });

  it('moves focus to the chevron when the focused panel closes or its row is filtered out', async () => {
    const ref = createRef<DataTableHandle<Person>>();
    await render(gridElement({ ref, renderDetail: () => <button type="button">inside</button>, initialExpanded: { p1: true } } as any));
    await settle(60);
    panel('p1')!.focus();
    await settle();
    expect(pos()).toBe('p1:__panel');
    ref.current!.collapseAll();
    await settle(60);
    expect(pos()).toBe('p1:__expand');

    cell('p1', '__expand')!.focus();
    await userEvent.keyboard('{Enter}');
    await settle(60);
    panel('p1')!.querySelector('button')!.focus();
    await settle();
    cell('p1', '__expand')!.querySelector('button')!.click();
    await settle(60);
    expect(document.activeElement).not.toBe(document.body);
    expect(pos()).toBe('p1:__expand');
  });

  it('hides chevrons on rows that cannot open, and Enter does nothing there', async () => {
    await renderGrid({ renderDetail: () => <div>d</div>, canExpandRow: (r) => r.id !== 'p2' });
    expect(cell('p2', '__expand')!.querySelector('button')).toBeNull();
    cell('p2', '__expand')!.focus();
    await settle();
    await userEvent.keyboard('{Enter}');
    await settle(30);
    expect(panel('p2')).toBeNull();
  });
});
