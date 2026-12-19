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
