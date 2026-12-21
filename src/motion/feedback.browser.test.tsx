import type { ColumnDef } from '@tanstack/react-table';
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { createColumnHelper, editable, type DataTableFeatures } from '..';
import { cell, fakeServer, header, people, renderGrid, scroller, wait, type Person } from '../../test/helpers';

const arrow = (colId: string) => header(colId).querySelector('.jdt-sort svg');
const rowBox = (id: string) => cell(id, '__select')!.querySelector<HTMLInputElement>('input')!;
const animating = (el: Element | null | undefined) => !!el && el.getAnimations().length > 0;

const col = createColumnHelper<Person>();
const editColumns: ColumnDef<DataTableFeatures, Person, any>[] = [
  col.accessor('name', { header: 'Name', meta: { edit: editable() } }),
  col.accessor('age', { header: 'Age' }),
];

describe('feedback motion', () => {
  it('shows a new sort arrow without motion, then turns it over when the direction flips', async () => {
    // Slowed down, so the test sees the motion after the sort applies.
    await renderGrid({ motion: true, theme: { motionScale: 6 } });
    header('age').click();
    await expect.poll(() => arrow('age')).not.toBeNull();
    expect(animating(arrow('age'))).toBe(false);
    header('age').click();
    await expect.poll(() => header('age').getAttribute('aria-sort')).toBe('descending');
    const turning = arrow('age')!.getAnimations()[0]!;
    expect(JSON.stringify((turning.effect as KeyframeEffect).getKeyframes())).toContain('rotate');
  });

  it('does not animate an arrow that is already sorted when the grid mounts', async () => {
    await renderGrid({ motion: true, initialSorting: [{ id: 'age', desc: false }] } as any);
    await wait(5);
    expect(arrow('age')).not.toBeNull();
    expect(animating(arrow('age'))).toBe(false);
  });

  it('ticks a clicked checkbox', async () => {
    await renderGrid({ motion: true, selectionMode: 'multiple' });
    rowBox('p0').click();
    await wait(5);
    expect(animating(rowBox('p0'))).toBe(true);
  });

  it('flashes a cell once its edit is saved', async () => {
    let resolve!: () => void;
    const onCellEdit = () => new Promise<void>((r) => (resolve = r));
    await renderGrid({ motion: true, columns: editColumns, editMode: 'immediate', onCellEdit });
    cell('p0', 'name')!.focus();
    await wait(10);
    await userEvent.keyboard('Al{Enter}');
    await wait(20);
    expect(cell('p0', 'name')!.dataset.editStatus).toBe('saving');
    expect(cell('p0', 'name')!.getAnimations().filter((a) => (a as CSSAnimation).animationName === undefined)).toEqual([]);
    resolve();
    await wait(20);
    const flashes = cell('p0', 'name')!.getAnimations().filter((a) => !(a instanceof CSSAnimation));
    expect(flashes).toHaveLength(1);
  });

  it('a scroll while a cell is saving finishes the grid motion and leaves the saving pulse alone', async () => {
    const errors: unknown[] = [];
    const onError = (e: ErrorEvent) => errors.push(e.error ?? e.message);
    window.addEventListener('error', onError);
    try {
      await renderGrid({
        motion: true,
        theme: { motionScale: 6 },
        selectionMode: 'multiple',
        columns: editColumns,
        editMode: 'immediate',
        onCellEdit: () => new Promise<void>(() => {}),
      });
      cell('p0', 'name')!.focus();
      await wait(10);
      await userEvent.keyboard('Al{Enter}');
      await wait(20);
      expect(cell('p0', 'name')!.dataset.editStatus).toBe('saving');
      rowBox('p1').click();
      await wait(10);
      expect(animating(rowBox('p1'))).toBe(true);
      scroller().scrollTop = 20;
      scroller().dispatchEvent(new Event('scroll'));
      await wait(20);
      expect(errors).toEqual([]);
      expect(animating(rowBox('p1'))).toBe(false);
      // The pulse runs on the saving cell's ::before, so it is in the cell's subtree.
      const pulse = cell('p0', 'name')!.getAnimations({ subtree: true }).filter((a) => a instanceof CSSAnimation);
      expect(pulse.some((a) => a.playState === 'running')).toBe(true);
    } finally {
      window.removeEventListener('error', onError);
    }
  });

  it('fades a page in when it arrives from the server', async () => {
    const server = fakeServer(people(100), { manual: true });
    // Slowed down, so the fade is still running when a loaded machine gets to look.
    await renderGrid({ motion: true, theme: { motionScale: 6 }, data: undefined, fetchRows: server.fetchRows });
    server.calls[0]!.resolve();
    await expect.poll(() => cell('p0', 'name')).not.toBeNull();
    const body = document.querySelector('.jdt-body')!;
    // The loading dim is a CSS transition; the fade is the grid's own animation.
    const fades = () => body.getAnimations().filter((a) => !(a instanceof CSSTransition));
    // The first page's own fade ends first.
    await expect.poll(() => fades(), { timeout: 3000 }).toEqual([]);
    header('age').click();
    await expect.poll(() => server.calls.length).toBe(2);
    expect(fades()).toEqual([]);
    server.calls[1]!.resolve();
    await expect.poll(() => fades().length).toBe(1);
  });

  it('none of these move without motion', async () => {
    let resolve!: () => void;
    await renderGrid({
      selectionMode: 'multiple',
      columns: editColumns,
      editMode: 'immediate',
      onCellEdit: () => new Promise<void>((r) => (resolve = r)),
    });
    header('age').click();
    rowBox('p0').click();
    cell('p0', 'name')!.focus();
    await wait(10);
    await userEvent.keyboard('Al{Enter}');
    await wait(20);
    resolve();
    await wait(20);
    expect(animating(arrow('age'))).toBe(false);
    expect(animating(rowBox('p0'))).toBe(false);
    expect(cell('p0', 'name')!.getAnimations().filter((a) => !(a instanceof CSSAnimation))).toEqual([]);
  });
});
