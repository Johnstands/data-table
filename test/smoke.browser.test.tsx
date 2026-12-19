import { expect, it } from 'vitest';
import { render } from 'vitest-browser-react';
// The built package, exactly as an app would import it.
import { DataTable, createColumnHelper } from '../dist/index.js';
import '../dist/styles.css';

it('renders from the built package with its stylesheet', async () => {
  const col = createColumnHelper<{ id: string; name: string }>();
  await render(
    <div style={{ width: 400 }}>
      <DataTable columns={[col.accessor('name', { header: 'Name' })]} data={[{ id: '1', name: 'Ana' }]} height={200} />
    </div>,
  );
  const cell = document.querySelector('[role="gridcell"]');
  expect(cell?.textContent).toBe('Ana');
  expect(getComputedStyle(document.querySelector('.jdt-scroll')!).borderTopStyle).toBe('solid');
});
