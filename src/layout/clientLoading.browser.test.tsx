import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { cell, columnText, gridElement, people, personColumns, renderGrid, wait } from '../../test/helpers';

const root = () => document.querySelector<HTMLElement>('.jdt-root')!;
const bar = () => document.querySelector<HTMLElement>('.jdt-progress');
const status = () => document.querySelector('[role="status"]')!.textContent;
const placeholders = () => document.querySelector('.jdt-placeholders');
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r(null)));

describe('loading with rows passed in', () => {
  it('dims the rows, shows the bar and announces the result (AE29)', async () => {
    const screen = await renderGrid({ data: people(40) });
    expect(bar()).toBeNull();
    await screen.rerender(gridElement({ data: people(40), loading: true }));
    await nextFrame();
    expect(bar()).not.toBeNull();
    expect(bar()!.closest('[role="grid"]')).toBeNull();
    expect(root().hasAttribute('data-loading')).toBe(true);
    expect(getComputedStyle(document.querySelector('.jdt-body')!).pointerEvents).toBe('none');
    expect(document.querySelector('[role="grid"]')!.getAttribute('aria-busy')).toBe('true');
    expect(columnText('name')[0]).toBe('Person 0');
    expect(placeholders()).toBeNull();
    await wait(20);
    expect(status()).toBe('Loading rows');
    await screen.rerender(gridElement({ data: people(42), loading: false }));
    await wait(20);
    expect(bar()).toBeNull();
    expect(root().hasAttribute('data-loading')).toBe(false);
    expect(document.querySelector('[role="grid"]')!.hasAttribute('aria-busy')).toBe(false);
    expect(status()).toBe('42 rows');
  });

  it('shows placeholder rows and no empty message on a first load (R140)', async () => {
    const screen = await renderGrid({ data: [], loading: true });
    await nextFrame();
    expect(placeholders()).not.toBeNull();
    expect(document.querySelector('.jdt-empty')).toBeNull();
    await screen.rerender(gridElement({ data: [], loading: false }));
    await nextFrame();
    expect(placeholders()).toBeNull();
    expect(document.querySelector('.jdt-empty')).not.toBeNull();
  });

  it('ignores Space and typing while loading (R141)', async () => {
    const edited: unknown[] = [];
    const cols = personColumns.map((c: any) => (c.accessorKey === 'name' ? { ...c, meta: { ...c.meta, edit: { kind: 'text' } } } : c));
    await renderGrid({
      data: people(20),
      loading: true,
      columns: cols,
      selectionMode: 'multiple',
      editMode: 'immediate',
      onCellEdit: (c) => void edited.push(c),
    });
    cell('p0', 'name')!.focus();
    await userEvent.keyboard(' ');
    await userEvent.keyboard('x');
    await wait(20);
    expect(document.querySelector('.jdt-editor')).toBeNull();
    expect(cell('p0', '__select')!.querySelector('input')!.checked).toBe(false);
  });

  it('leaves a grid without loading as it was (R143)', async () => {
    await renderGrid({ data: people(10) });
    expect(bar()).toBeNull();
    expect(placeholders()).toBeNull();
    expect(root().hasAttribute('data-loading')).toBe(false);
    expect(document.querySelector('[role="grid"]')!.hasAttribute('aria-busy')).toBe(false);
  });
});

describe('server mode without fetchRows keeps 0.6 placeholders', () => {
  it('shows no placeholder rows on its first load', async () => {
    await renderGrid({ data: [], rowCount: 0, loading: true });
    await nextFrame();
    expect(placeholders()).toBeNull();
  });
});
