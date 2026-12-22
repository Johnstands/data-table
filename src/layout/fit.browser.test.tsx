import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-react';
import type { CSSProperties, ReactNode } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { DataTable, createColumnHelper, type DataTableFeatures } from '..';
import { nextFrame, people, type Person } from '../../test/helpers';
import '../styles/styles.css';

// Seven 200 px columns: a 1,400 px grid.
const col = createColumnHelper<Person>();
const wideColumns: ColumnDef<DataTableFeatures, Person, any>[] = [
  col.accessor('id', { header: 'Id', meta: { width: 200 } }),
  col.accessor('name', { header: 'Name', meta: { width: 200 } }),
  col.accessor('church', { header: 'Church', meta: { width: 200 } }),
  col.accessor('age', { header: 'Age', meta: { width: 200 } }),
  col.accessor('gender', { header: 'Gender', meta: { width: 200 } }),
  col.accessor('joined', { header: 'Joined', meta: { width: 200 } }),
  col.display({ id: 'actions', header: 'Actions', cell: () => 'Edit', meta: { width: 200 } }),
];

function Grid({ label = 'Wide', columns = wideColumns }: { label?: string; columns?: typeof wideColumns }) {
  return (
    <DataTable<Person>
      aria-label={label}
      columns={columns}
      data={people(30)}
      getRowId={(r) => r.id}
      height={300}
      columnPinning={{ start: [], end: ['actions'] }}
    />
  );
}

async function show(node: ReactNode) {
  await render(<div data-testid="host" style={{ width: 900 }}>{node}</div>);
  await nextFrame();
  await nextFrame();
}

const host = () => document.querySelector<HTMLElement>('[data-testid="host"]')!;
const root = () => document.querySelector<HTMLElement>('.jdt-root')!;
const scroll = () => document.querySelector<HTMLElement>('.jdt-scroll')!;

function expectFits(width = 900) {
  expect(host().scrollWidth).toBeLessThanOrEqual(width);
  expect(root().getBoundingClientRect().width).toBeLessThanOrEqual(width);
  expect(scroll().scrollWidth).toBeGreaterThan(scroll().clientWidth);
}

const flexRow: CSSProperties = { display: 'flex' };

describe('the grid fits its container', () => {
  it('in a dashboard flex row, the end-pinned column stays on screen (AE35)', async () => {
    await show(
      <div style={flexRow}>
        <aside style={{ width: 200, flex: 'none' }}>Menu</aside>
        <main style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
          <Grid />
        </main>
      </div>,
    );
    expectFits();
    const actions = document.querySelector<HTMLElement>('[data-header="true"][data-col-id="actions"]')!;
    expect(actions.getBoundingClientRect().right).toBeLessThanOrEqual(host().getBoundingClientRect().right + 0.5);
  });

  it('as an item of a flex row with no min-width set', async () => {
    await show(
      <div style={flexRow}>
        <div style={{ flex: 1 }}>
          <Grid />
        </div>
      </div>,
    );
    expectFits();
  });

  it('as a direct flex-row child', async () => {
    await show(
      <div style={flexRow}>
        <div style={{ display: 'contents' }} />
        <Grid />
      </div>,
    );
    expectFits();
  });

  it('in a flex column', async () => {
    await show(
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <Grid />
      </div>,
    );
    expectFits();
  });

  it('in a CSS grid 1fr cell', async () => {
    await show(
      <div style={{ display: 'grid', gridTemplateColumns: '1fr' }}>
        <Grid />
      </div>,
    );
    expectFits();
  });

  it('inside a row details panel', async () => {
    await show(
      <DataTable<Person>
        aria-label="Outer"
        columns={[col.accessor('name', { header: 'Name' })]}
        data={people(3)}
        getRowId={(r) => r.id}
        height={500}
        initialExpanded={{ p0: true }}
        renderDetail={() => <Grid label="Inner" />}
      />,
    );
    const inner = document.querySelectorAll<HTMLElement>('.jdt-root')[1];
    expect(inner).toBeTruthy();
    expect(inner.getBoundingClientRect().width).toBeLessThanOrEqual(900);
    expect(host().scrollWidth).toBeLessThanOrEqual(900);
  });

  it.each([
    ['an inline-block parent', { display: 'inline-block' }],
    ['an auto grid track', { display: 'grid', gridTemplateColumns: 'auto' }],
    ['a flex item that does not grow', { display: 'flex' }],
  ] as const)('keeps its natural width, capped at the space, in %s', async (_name, style) => {
    const small = wideColumns.slice(0, 2); // 400 px of columns
    await show(
      <div style={style as CSSProperties}>
        <Grid columns={small} />
      </div>,
    );
    const w = root().getBoundingClientRect().width;
    expect(w).toBeGreaterThanOrEqual(400);
    expect(w).toBeLessThanOrEqual(900);
    expect(host().scrollWidth).toBeLessThanOrEqual(900);
  });

  it.each([
    ['an inline-block parent', { display: 'inline-block' }],
    ['an auto grid track', { display: 'grid', gridTemplateColumns: 'auto' }],
  ] as const)('does not widen %s past the space', async (_name, style) => {
    await show(
      <div style={style as CSSProperties}>
        <Grid />
      </div>,
    );
    expectFits();
  });
});

describe('the framed grid fits too', () => {
  it('with a footer and pager in a flex row', async () => {
    await render(
      <div data-testid="host" style={{ width: 900 }}>
        <div style={{ display: 'flex' }}>
          <div style={{ flex: 1 }}>
            <DataTable<Person>
              aria-label="Wide"
              columns={wideColumns}
              data={people(80)}
              getRowId={(r) => r.id}
              height={300}
              paginated
              footer="80 delegation(s)"
            />
          </div>
        </div>
      </div>,
    );
    await nextFrame();
    expectFits();
    expect(document.querySelector<HTMLElement>('.jdt-footer')!.getBoundingClientRect().width).toBeLessThanOrEqual(900);
  });
});
