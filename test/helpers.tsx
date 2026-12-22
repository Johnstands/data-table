import { render } from 'vitest-browser-react';
import type { ColumnDef } from '@tanstack/react-table';
import { DataTable, createColumnHelper, type DataTableFeatures, type DataTableProps } from '../src';
import '../src/styles/styles.css';

export interface Person {
  id: string;
  name: string;
  church: string | null;
  age: number;
  gender: string;
  joined: string;
}

const CHURCHES = ['Grace Baptist', 'Kaya Bible Church', 'Hope Chapel', 'Faith Fellowship', null];

export function people(count: number): Person[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `p${i}`,
    name: `Person ${i}`,
    church: CHURCHES[i % CHURCHES.length],
    age: 10 + (i % 50),
    gender: i % 2 ? 'Male' : 'Female',
    joined: `2026-${String(1 + (i % 12)).padStart(2, '0')}-${String(1 + (i % 28)).padStart(2, '0')}`,
  }));
}

const col = createColumnHelper<Person>();
export const personColumns: ColumnDef<DataTableFeatures, Person, any>[] = [
  col.accessor('name', { header: 'Name' }),
  col.accessor('church', { header: 'Church', meta: { filter: 'checklist' } }),
  col.accessor('age', { header: 'Age' }),
  col.accessor('gender', { header: 'Gender', meta: { filter: 'checklist' } }),
  col.accessor('joined', { header: 'Joined', meta: { type: 'date' } }),
];

/** The element renderGrid renders, for `rerender`. */
export function gridElement(props: Partial<DataTableProps<Person>> = {}) {
  return (
    <div style={{ width: 900 }}>
      <DataTable<Person>
        aria-label="People"
        columns={personColumns}
        data={people(100)}
        getRowId={(r) => r.id}
        height={400}
        {...props}
      />
    </div>
  );
}

export function renderGrid(props: Partial<DataTableProps<Person>> = {}) {
  return render(gridElement(props));
}

export const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r(null)));
export const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Dispatches a primary-button pointer event at `clientX`, as a mouse drag would. */
export function pointer(target: EventTarget, type: string, clientX: number) {
  target.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX, clientY: 10, pointerId: 1, button: 0 }));
}

export function grid(): HTMLElement {
  return document.querySelector('[role="grid"]') as HTMLElement;
}
export function scroller(): HTMLElement {
  return document.querySelector('.jdt-scroll') as HTMLElement;
}
/** Visible text of one column, top to bottom, for rendered rows. */
export function columnText(colId: string): string[] {
  const rows = [...document.querySelectorAll<HTMLElement>('.jdt-row')].sort(
    (a, b) => Number(a.getAttribute('aria-rowindex')) - Number(b.getAttribute('aria-rowindex')),
  );
  return rows.map((r) => r.querySelector<HTMLElement>(`[data-col-id="${colId}"]`)?.textContent ?? '');
}
export function header(colId: string): HTMLElement {
  return document.querySelector(`[data-header="true"][data-col-id="${colId}"]`) as HTMLElement;
}
export function cell(rowId: string, colId: string): HTMLElement | null {
  return document.querySelector(`[data-row-id="${rowId}"][data-col-id="${colId}"]`);
}

/** One call to a fake server's `fetchRows`. */
export interface FakeCall {
  view: import('../src').ServerView;
  signal: AbortSignal;
  /** Settle this call now, ignoring the server's delay. */
  resolve: () => void;
  reject: (reason: unknown) => void;
}

/**
 * A fake server for server-mode tests: sorts, filters (set filters and text
 * `contains`) and searches `rows` by name, then returns the page. Each call is
 * recorded; with `manual` the test settles calls itself, otherwise they settle
 * after `delay` ms. `fail` makes the next calls reject.
 */
export function fakeServer(rows: Person[], options: { delay?: number; manual?: boolean } = {}) {
  const calls: FakeCall[] = [];
  let failWith: string | null = null;
  const answer = (view: import('../src').ServerView) => {
    let out = rows.slice();
    const q = view.globalFilter.trim().toLowerCase();
    if (q) out = out.filter((r) => r.name.toLowerCase().includes(q));
    for (const f of view.columnFilters) {
      const v = f.value as any;
      if (v?.kind === 'set') {
        const set = new Set(v.values);
        out = out.filter((r) => set.has((r as any)[f.id]) === (v.mode === 'include'));
      } else if (v?.kind === 'conditions') {
        const c = v.conditions[0];
        if (c?.op === 'contains') out = out.filter((r) => String((r as any)[f.id] ?? '').toLowerCase().includes(String(c.value).toLowerCase()));
      }
    }
    for (const s of [...view.sorting].reverse()) {
      out.sort((a: any, b: any) => {
        const x = a[s.id];
        const y = b[s.id];
        const c = x === y ? 0 : x == null ? 1 : y == null ? -1 : x < y ? -1 : 1;
        return s.desc ? -c : c;
      });
    }
    const start = view.pageIndex * view.pageSize;
    return { rows: out.slice(start, start + view.pageSize), total: out.length };
  };
  const fetchRows = (view: import('../src').ServerView, { signal }: { signal: AbortSignal }) =>
    new Promise<{ rows: Person[]; total: number }>((res, rej) => {
      const failure = failWith;
      const call: FakeCall = {
        view,
        signal,
        resolve: () => (failure ? rej(new Error(failure)) : res(answer(view))),
        reject: rej,
      };
      calls.push(call);
      if (!options.manual) setTimeout(call.resolve, options.delay ?? 0);
    });
  return {
    fetchRows,
    calls,
    fail(message: string | null) {
      failWith = message;
    },
  };
}
