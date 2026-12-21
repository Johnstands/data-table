import { createRef } from 'react';
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { DataTable, type DataTableHandle } from '..';
import { cell, renderGrid, scroller, wait, type Person } from '../../test/helpers';

const chevron = (rowId: string) => cell(rowId, '__expand')!.querySelector('button')!;
const panelRow = (rowId: string) =>
  document.querySelector<HTMLElement>(`.jdt-body > .jdt-detail-row [data-jdt-panel][data-row-id="${rowId}"]`)
    ?.parentElement ?? null;
const outerRow = (rowId: string) => cell(rowId, 'name')!.closest<HTMLElement>('[role="row"]')!;
const top = (el: Element) => el.getBoundingClientRect().top;
const bottom = (el: Element) => el.getBoundingClientRect().bottom;
const running = (el: Element) => el.getAnimations().filter((a) => a.playState === 'running');

const renderDetail = () => <div style={{ height: 120 }}>details</div>;

describe('row details motion', () => {
  it('slides the rows below down while the panel reveals, and ends at the final layout', async () => {
    await renderGrid({ motion: true, renderDetail });
    const before = top(outerRow('p2'));
    chevron('p1').click();
    await wait(30);
    expect(running(outerRow('p2')).length).toBeGreaterThan(0);
    expect(running(panelRow('p1')!).length).toBeGreaterThan(0);
    // Mid-slide the next row is between its old and new place.
    const mid = top(outerRow('p2'));
    const end = bottom(panelRow('p1')!);
    expect(mid).toBeGreaterThan(before - 1);
    expect(mid).toBeLessThan(end - 1);
    await wait(320);
    expect(running(outerRow('p2'))).toEqual([]);
    expect(Math.abs(top(outerRow('p2')) - bottom(panelRow('p1')!))).toBeLessThan(2);
  });

  it('folds a closing panel away, inert and hidden from screen readers, then removes it', async () => {
    await renderGrid({ motion: true, renderDetail });
    chevron('p1').click();
    await wait(350);
    chevron('p1').click();
    await wait(30);
    const folding = panelRow('p1')!;
    expect(folding).not.toBeNull();
    expect(folding.inert).toBe(true);
    expect(folding.getAttribute('aria-hidden')).toBe('true');
    expect(chevron('p1').getAttribute('aria-expanded')).toBe('false');
    expect(running(outerRow('p2')).length).toBeGreaterThan(0);
    await wait(320);
    expect(panelRow('p1')).toBeNull();
    expect(Math.abs(top(outerRow('p2')) - bottom(outerRow('p1')))).toBeLessThan(2);
  });

  it('toggling again mid-slide reverses from where the rows are, without a jump', async () => {
    await renderGrid({ motion: true, renderDetail });
    const closedTop = top(outerRow('p2'));
    chevron('p1').click();
    await wait(90);
    const mid = top(outerRow('p2'));
    chevron('p1').click();
    await wait(5);
    expect(Math.abs(top(outerRow('p2')) - mid)).toBeLessThan(20);
    await wait(350);
    expect(Math.abs(top(outerRow('p2')) - closedTop)).toBeLessThan(2);
  });

  it('keyboard focus lands at once while the panel opens (AE25)', async () => {
    await renderGrid({ motion: true, renderDetail });
    cell('p1', 'name')!.focus();
    await wait(10);
    chevron('p1').click();
    cell('p1', 'name')!.focus();
    await userEvent.keyboard('{ArrowDown}');
    expect(document.activeElement?.hasAttribute('data-jdt-panel')).toBe(true);
    await userEvent.keyboard('{ArrowDown}');
    expect(document.activeElement?.getAttribute('data-row-id')).toBe('p2');
  });

  it('opens every row instantly with Expand all', async () => {
    const ref = createRef<DataTableHandle<Person>>();
    await renderGrid({ motion: true, renderDetail, ref } as any);
    ref.current!.expandAll();
    await wait(30);
    const animated = [...document.querySelectorAll('.jdt-body > *')].some((el) => running(el).length > 0);
    expect(animated).toBe(false);
  });

  it('a user scroll finishes the slide at once', async () => {
    await renderGrid({ motion: true, renderDetail });
    chevron('p1').click();
    await wait(30);
    const animated = () => [...document.querySelectorAll('.jdt-body > *')].some((el) => running(el).length > 0);
    expect(animated()).toBe(true);
    scroller().scrollTop = 40;
    scroller().dispatchEvent(new Event('scroll'));
    await wait(20);
    expect(animated()).toBe(false);
  });

  it('a toggle right after a user scroll opens without a slide', async () => {
    await renderGrid({ motion: true, renderDetail });
    scroller().scrollTop = 10;
    scroller().dispatchEvent(new Event('scroll'));
    chevron('p1').click();
    await wait(30);
    expect(panelRow('p1')).not.toBeNull();
    expect([...document.querySelectorAll('.jdt-body > *')].some((el) => running(el).length > 0)).toBe(false);
  });

  it('a nested grid with the same row ids does not take the outer slide', async () => {
    const nested = () => (
      <DataTable<Person>
        data={[{ id: 'p2', name: 'Nested', age: 1 } as Person]}
        columns={[{ accessorKey: 'name', header: 'Name' }]}
        getRowId={(r) => r.id}
        renderDetail={() => <div style={{ height: 40 }}>inner</div>}
        initialExpanded={{ p2: true }}
        height={160}
      />
    );
    await renderGrid({ motion: true, renderDetail: nested, initialExpanded: { p0: true } } as any);
    await wait(50);
    const inner = document.querySelector<HTMLElement>('.jdt-body .jdt-body > .jdt-detail-row')!;
    expect(inner).not.toBeNull();
    // The outer grid's own row p2 and panel, not the nested grid's.
    const outer = document.querySelector<HTMLElement>('.jdt-root')!;
    const outerBody = outer.querySelector<HTMLElement>('.jdt-body')!;
    const outerChevron = [...outerBody.querySelectorAll<HTMLElement>(':scope > .jdt-row > [data-row-id="p2"][data-col-id="__expand"] button')][0]!;
    outerChevron.click();
    await wait(30);
    expect(running(inner)).toEqual([]);
    const outerPanel = outerBody.querySelector<HTMLElement>(':scope > .jdt-detail-row > [data-jdt-panel][data-row-id="p2"]')!.parentElement!;
    expect(running(outerPanel).length).toBeGreaterThan(0);
  });

  it('opens and closes without motion when motion is off', async () => {
    await renderGrid({ renderDetail });
    chevron('p1').click();
    await wait(30);
    expect(running(outerRow('p2'))).toEqual([]);
    chevron('p1').click();
    await wait(30);
    expect(panelRow('p1')).toBeNull();
  });
});
