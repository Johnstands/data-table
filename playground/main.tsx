import { StrictMode, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { DataTable, createColumnHelper, type ColorScheme, type Density, type Radius, type SelectionMode } from '../src';
import '../src/styles/styles.css';
import { generateRows, type BenchRow } from '../bench/generate';

const col = createColumnHelper<BenchRow>();

const columns = [
  col.group({
    id: 'delegate',
    header: 'Delegate',
    columns: [
      col.accessor('name', { header: 'Name', meta: { width: 200 } }),
      col.accessor('church', { header: 'Church', meta: { filter: 'checklist', width: 240 } }),
    ] as any,
  }),
  col.accessor('age', { header: 'Age', meta: { width: 90 } }),
  col.accessor('gender', { header: 'Gender', meta: { filter: 'checklist', width: 110 } }),
  col.accessor('joined', { header: 'Joined', meta: { type: 'date', width: 130 } }),
  col.accessor('amount', { header: 'Amount', meta: { type: 'number', width: 120 } }),
  col.accessor('active', {
    header: 'Status',
    meta: { width: 110 },
    cell: (info) => (
      <span className="badge" data-off={info.getValue() ? undefined : ''}>
        {info.getValue() ? 'Active' : 'Inactive'}
      </span>
    ),
  }),
  col.accessor('city', { header: 'City', meta: { filter: 'checklist' } }),
  col.accessor('email', { header: 'Email', meta: { width: 260 } }),
  col.accessor('phone', { header: 'Phone', meta: { width: 140 } }),
  col.accessor('role', { header: 'Role', meta: { filter: 'checklist', width: 120 } }),
  col.accessor('shirt', { header: 'Shirt', meta: { filter: 'checklist', width: 90 } }),
  col.accessor('room', { header: 'Room', meta: { width: 90 } }),
  col.accessor('score', { header: 'Score', meta: { width: 90 } }),
  col.accessor('notes', { header: 'Notes', meta: { width: 220 } }),
  col.accessor('region', { header: 'Region', meta: { filter: 'checklist', width: 120 } }),
  col.accessor('batch', { header: 'Batch', meta: { width: 100 } }),
  col.accessor('paidAt', { header: 'Paid at', meta: { type: 'date', width: 130 } }),
  col.accessor('code', { header: 'Code', meta: { width: 120 } }),
  col.display({
    id: 'actions',
    header: 'Actions',
    meta: { width: 110 },
    cell: (info) => (
      <button className="row-button" onClick={() => alert(`Open ${info.row.original.name}`)}>
        Open
      </button>
    ),
  }),
];

function App() {
  const [count, setCount] = useState(100_000);
  const data = useMemo(() => generateRows(count), [count]);
  const [density, setDensity] = useState<Density>('normal');
  const [radius, setRadius] = useState<Radius>('md');
  const [scheme, setScheme] = useState<ColorScheme>('light');
  const [accent, setAccent] = useState('#4f6bed');
  const [selection, setSelection] = useState<SelectionMode | 'off'>('multiple');
  const [paginated, setPaginated] = useState(false);
  document.body.toggleAttribute('data-dark', scheme === 'dark');
  return (
    <>
      <div className="controls">
        <label>
          Rows{' '}
          <select value={count} onChange={(e) => setCount(Number(e.target.value))}>
            {[0, 100, 10_000, 100_000].map((n) => (
              <option key={n} value={n}>{n.toLocaleString()}</option>
            ))}
          </select>
        </label>
        <label>
          Density{' '}
          <select value={density} onChange={(e) => setDensity(e.target.value as Density)}>
            <option>compact</option><option>normal</option><option>comfortable</option>
          </select>
        </label>
        <label>
          Roundness{' '}
          <select value={radius} onChange={(e) => setRadius(e.target.value as Radius)}>
            <option>none</option><option>sm</option><option>md</option><option>lg</option><option>full</option>
          </select>
        </label>
        <label>
          Theme{' '}
          <select value={scheme} onChange={(e) => setScheme(e.target.value as ColorScheme)}>
            <option>light</option><option>dark</option><option>auto</option>
          </select>
        </label>
        <label>
          Accent <input type="color" value={accent} onChange={(e) => setAccent(e.target.value)} />
        </label>
        <label>
          Selection{' '}
          <select value={selection} onChange={(e) => setSelection(e.target.value as SelectionMode | 'off')}>
            <option>off</option><option>single</option><option>multiple</option>
          </select>
        </label>
        <label>
          <input type="checkbox" checked={paginated} onChange={(e) => setPaginated(e.target.checked)} /> Pages
        </label>
      </div>
      <DataTable
        aria-label="Delegates"
        columns={columns}
        data={data}
        getRowId={(row) => row.id}
        height={600}
        density={density}
        radius={radius}
        colorScheme={scheme}
        accentColor={accent}
        selectionMode={selection === 'off' ? undefined : selection}
        paginated={paginated}
        initialColumnPinning={{ start: [], end: ['actions'] }}
      />
    </>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
