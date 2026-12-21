import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { DataTable } from '..';
import { cell, gridElement, people, personColumns, renderGrid, scroller, wait, type Person } from '../../test/helpers';

const chevron = (rowId: string) => cell(rowId, '__expand')?.querySelector('button') ?? null;
const panel = (rowId: string) =>
  document.querySelector<HTMLElement>(`.jdt-body > .jdt-detail-row [data-jdt-panel][data-row-id="${rowId}"]`);
const outerRow = (rowId: string) => cell(rowId, 'name')!.closest<HTMLElement>('[role="row"]')!;
const top = (el: Element) => el.getBoundingClientRect().top;
const bottom = (el: Element) => el.getBoundingClientRect().bottom;

function Box({ height }: { height: number }) {
  return <div style={{ height }}>details</div>;
}

describe('row details', () => {
  it('adds no chevron column or panels without renderDetail', async () => {
    await renderGrid();
    expect(cell('p0', '__expand')).toBeNull();
    expect(document.querySelector('.jdt-detail-row')).toBeNull();
  });

  it('opens a panel under its row and pushes the next row down (AE12)', async () => {
    await renderGrid({ renderDetail: () => <Box height={120} /> });
    expect(chevron('p1')!.getAttribute('aria-expanded')).toBe('false');
    expect(chevron('p1')!.getBoundingClientRect().width).toBe(20);
    chevron('p1')!.click();
    await wait(60);
    const p = panel('p1')!;
    expect(p).not.toBeNull();
    expect(chevron('p1')!.getAttribute('aria-expanded')).toBe('true');
    expect(chevron('p1')!.getAttribute('aria-controls')).toBe(p.id);
    expect(Math.abs(top(p) - bottom(outerRow('p1')))).toBeLessThan(2);
    expect(Math.abs(top(outerRow('p2')) - bottom(p))).toBeLessThan(2);
    expect(p.offsetHeight).toBeGreaterThan(120);
    chevron('p1')!.click();
    await wait(60);
    expect(panel('p1')).toBeNull();
    expect(Math.abs(top(outerRow('p2')) - bottom(outerRow('p1')))).toBeLessThan(2);
  });

  it('does not render panel content again while scrolling, only when its row changes', async () => {
    let renders = 0;
    function Counted({ name }: { name: string }) {
      renders++;
      return <div style={{ height: 40 }}>{name}</div>;
    }
    const renderDetail = (r: Person) => <Counted name={r.name} />;
    const screen = await renderGrid({ renderDetail, initialExpanded: { p0: true, p1: true } });
    await wait(80);
    const before = renders;
    for (let i = 1; i <= 6; i++) {
      scroller().scrollTop = i * 120;
      await wait(30);
    }
    expect(renders).toBe(before);
    const data = people(100).map((p) => (p.id === 'p0' ? { ...p, name: 'Renamed' } : p));
    scroller().scrollTop = 0;
    await screen.rerender(gridElement({ renderDetail, data, initialExpanded: { p0: true, p1: true } }));
    await wait(80);
    expect(panel('p0')!.textContent).toContain('Renamed');
  });

  it('follows a controlled expanded prop and only proposes changes', async () => {
    const onExpandedChange = vi.fn();
    const screen = await renderGrid({ renderDetail: () => <Box height={40} />, expanded: { p0: true }, onExpandedChange });
    await wait(60);
    expect(panel('p0')).not.toBeNull();
    chevron('p1')!.click();
    await wait(60);
    expect(onExpandedChange).toHaveBeenLastCalledWith({ p0: true, p1: true });
    expect(panel('p1')).toBeNull();
    await screen.rerender(gridElement({ renderDetail: () => <Box height={40} />, expanded: { p1: true }, onExpandedChange }));
    await wait(60);
    expect(panel('p0')).toBeNull();
    expect(panel('p1')).not.toBeNull();
  });

  it('treats row ids like "constructor" as ordinary ids', async () => {
    const ids = ['constructor', 'toString', 'p2'];
    await renderGrid({
      data: people(3).map((p, i) => ({ ...p, id: ids[i] })),
      renderDetail: () => <Box height={40} />,
    });
    expect(chevron('constructor')!.getAttribute('aria-expanded')).toBe('false');
    expect(panel('constructor')).toBeNull();
    chevron('constructor')!.click();
    await wait(60);
    expect(panel('constructor')).not.toBeNull();
    chevron('constructor')!.click();
    await wait(60);
    expect(panel('constructor')).toBeNull();
    expect(chevron('toString')!.getAttribute('aria-expanded')).toBe('false');
  });

  it('fits short content and caps tall content, which scrolls inside (AE13)', async () => {
    await renderGrid({
      renderDetail: (r) => <Box height={r.id === 'p0' ? 40 : 900} />,
      initialExpanded: { p0: true, p1: true },
      detailMaxHeight: 300,
    });
    await wait(80);
    expect(panel('p0')!.offsetHeight).toBeLessThan(100);
    expect(panel('p1')!.offsetHeight).toBe(300);
    expect(panel('p1')!.scrollHeight).toBeGreaterThan(300);
    expect(Math.abs(top(outerRow('p2')) - bottom(panel('p1')!))).toBeLessThan(2);
  });

  it('follows content that grows after it opens', async () => {
    function Growing() {
      const [h, setH] = useState(30);
      return (
        <div style={{ height: h }}>
          <button type="button" onClick={() => setH(200)}>
            grow
          </button>
        </div>
      );
    }
    await renderGrid({ renderDetail: () => <Growing />, initialExpanded: { p0: true } });
    await wait(60);
    (panel('p0')!.querySelector('button') as HTMLButtonElement).click();
    await wait(80);
    expect(panel('p0')!.offsetHeight).toBeGreaterThan(200);
    expect(Math.abs(top(outerRow('p1')) - bottom(panel('p0')!))).toBeLessThan(2);
  });

  it('a nested grid with height="auto" makes a short panel with one scrollbar', async () => {
    const nested = (count: number) => (
      <DataTable<Person>
        aria-label="Nested"
        columns={personColumns}
        data={people(count)}
        getRowId={(r) => r.id}
        height="auto"
        maxHeight={200}
      />
    );
    await renderGrid({
      renderDetail: (r) => nested(r.id === 'p0' ? 2 : 500),
      initialExpanded: { p0: true, p1: true },
      detailMaxHeight: 300,
    });
    await wait(120);
    const short = panel('p0')!;
    const long = panel('p1')!;
    // The nested grid is as tall as its toolbar, header and 2 rows, under the cap.
    const shortInner = short.querySelector<HTMLElement>('.jdt-scroll')!;
    expect(shortInner.scrollHeight).toBe(shortInner.clientHeight);
    expect(short.offsetHeight).toBeLessThan(250);
    expect(short.scrollHeight).toBe(short.clientHeight);
    expect(long.scrollHeight).toBe(long.clientHeight);
    const inner = long.querySelector<HTMLElement>('.jdt-scroll')!;
    expect(inner.scrollHeight).toBeGreaterThan(inner.clientHeight);
  });

  it('keeps each panel under its own row after a sort', async () => {
    await renderGrid({
      renderDetail: (r) => <Box height={r.id === 'p1' ? 60 : 150} />,
      initialExpanded: { p1: true, p2: true },
    });
    await wait(60);
    (document.querySelector('[data-header="true"][data-col-id="name"]') as HTMLElement).click();
    await wait(30);
    (document.querySelector('[data-header="true"][data-col-id="name"]') as HTMLElement).click();
    await wait(100);
    scroller().scrollTop = scroller().scrollHeight;
    await wait(100);
    for (const id of ['p1', 'p2']) {
      expect(Math.abs(top(panel(id)!) - bottom(outerRow(id)))).toBeLessThan(2);
    }
    expect(panel('p1')!.offsetHeight).toBeLessThan(panel('p2')!.offsetHeight);
  });

  it('keeps rows on screen still when a panel above them opens and is measured', async () => {
    const props = { renderDetail: () => <Box height={40} />, data: people(400), detailMaxHeight: 300 };
    const screen = await renderGrid(props);
    scroller().scrollTop = 40 * 36;
    await wait(60);
    const visible = () =>
      [...document.querySelectorAll<HTMLElement>('.jdt-body > .jdt-row')].find((r) => top(r) > top(scroller()) + 120)!;
    const watched = visible();
    const id = watched.querySelector<HTMLElement>('[data-row-id]')!.dataset.rowId!;
    const before = top(watched);
    // A row a few rows above the view: rendered (overscan), so measured at once.
    const n = Number(id.slice(1));
    await screen.rerender(gridElement({ ...props, expanded: { [`p${n - 6}`]: true } }));
    await wait(120);
    expect(Math.abs(top(outerRow(id)) - before)).toBeLessThan(2);
  });

  it('keeps the most recently seen panels mounted and unmounts older ones', async () => {
    const mounted = new Set<string>();
    function Tracked({ id }: { id: string }) {
      useState(() => mounted.add(id));
      return <Box height={60} />;
    }
    const expanded = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`p${i * 10}`, true as const]));
    await renderGrid({
      renderDetail: (r) => <Tracked id={r.id} />,
      initialExpanded: expanded,
      data: people(400),
      detailKeepAlive: 5,
    });
    for (let y = 0; y <= scroller().scrollHeight; y += 300) {
      scroller().scrollTop = y;
      await wait(16);
    }
    await wait(60);
    const kept = document.querySelectorAll('.jdt-body > .jdt-detail-row').length;
    const shown = document.querySelectorAll('.jdt-body > .jdt-detail-row:not([data-hidden])').length;
    expect(kept - shown).toBe(5);
    expect(mounted.size).toBe(30);
  });

  it('keeps a panel in view while the columns scroll sideways', async () => {
    await render(
      <div style={{ width: 400 }}>
        <DataTable<Person>
          aria-label="People"
          columns={personColumns}
          data={people(20)}
          getRowId={(r) => r.id}
          height={400}
          initialColumnSizing={{ name: 300, church: 300, age: 300 }}
          renderDetail={() => <Box height={50} />}
          initialExpanded={{ p0: true }}
        />
      </div>,
    );
    await wait(60);
    const left = panel('p0')!.getBoundingClientRect().left;
    const nameLeft = cell('p0', 'church')!.getBoundingClientRect().left;
    scroller().scrollLeft = 250;
    await wait(60);
    expect(panel('p0')!.getBoundingClientRect().left).toBeCloseTo(left, 0);
    expect(cell('p0', 'church')!.getBoundingClientRect().left).toBeLessThan(nameLeft - 200);
  });

  it('keeps rows from overlapping after a density change', async () => {
    const screen = await renderGrid({ renderDetail: () => <Box height={80} />, initialExpanded: { p1: true } });
    await wait(60);
    await screen.rerender(gridElement({ renderDetail: () => <Box height={80} />, initialExpanded: { p1: true }, density: 'compact' }));
    await wait(80);
    expect(Math.abs(top(panel('p1')!) - bottom(outerRow('p1')))).toBeLessThan(2);
    expect(Math.abs(top(outerRow('p2')) - bottom(panel('p1')!))).toBeLessThan(2);
  });

  it('expandAll opens rows the rule allows and collapseAll closes them', async () => {
    const ref = { current: null as any };
    const onExpandedChange = vi.fn();
    await render(
      gridElement({
        ref,
        renderDetail: () => <Box height={30} />,
        canExpandRow: (r: Person) => r.age % 2 === 0,
        onExpandedChange,
      } as any),
    );
    let count = 0;
    count = ref.current.expandAll();
    await wait(60);
    expect(count).toBe(50);
    expect(Object.keys(onExpandedChange.mock.lastCall![0]).length).toBe(50);
    expect(chevron('p1')).toBeNull();
    ref.current.collapseAll();
    await wait(60);
    expect(onExpandedChange).toHaveBeenLastCalledWith({});
    expect(document.querySelector('.jdt-body > .jdt-detail-row')).toBeNull();
  });

  it('closes rows that leave the data, and keeps those that stay', async () => {
    const onExpandedChange = vi.fn();
    const screen = await renderGrid({
      renderDetail: () => <Box height={30} />,
      initialExpanded: { p1: true, p2: true },
      onExpandedChange,
    });
    await screen.rerender(
      gridElement({
        data: people(100).filter((p) => p.id !== 'p1'),
        renderDetail: () => <Box height={30} />,
        initialExpanded: { p1: true, p2: true },
        onExpandedChange,
      }),
    );
    await wait(60);
    expect(onExpandedChange).toHaveBeenLastCalledWith({ p2: true });
  });

  it('counts open panels in the row numbers for screen readers', async () => {
    await renderGrid({ renderDetail: () => <Box height={30} />, initialExpanded: { p3: true, p10: true } });
    await wait(60);
    const g = document.querySelector('[role="grid"]')!;
    expect(g.getAttribute('aria-rowcount')).toBe(String(100 + 1 + 2));
    const index = (id: string) => Number(outerRow(id).getAttribute('aria-rowindex'));
    expect(index('p3')).toBe(5);
    expect(Number(panel('p3')!.closest('[role="row"]')!.getAttribute('aria-rowindex'))).toBe(6);
    expect(index('p4')).toBe(7);
    expect(index('p12')).toBe(16);
    const p = panel('p3')!;
    expect(p.getAttribute('role')).toBe('gridcell');
    expect(p.getAttribute('aria-colspan')).toBe(String(personColumns.length + 1));
    expect(p.closest('[role="row"]')!.getAttribute('aria-label')).toBe('Details for Person 3');
  });
});
