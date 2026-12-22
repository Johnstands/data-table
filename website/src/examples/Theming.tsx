import { useState } from 'react';
import { DataTable, createColumnHelper, type ColorScheme, type Density, type Radius } from '@jxyeverfight/data-table';
import '@jxyeverfight/data-table/styles.css';
import { makeDelegates, type Delegate } from '../data/delegates';

const delegates = makeDelegates(500);
const col = createColumnHelper<Delegate>();

const columns = [
  col.accessor('name', { header: 'Name', meta: { width: 200 } }),
  col.accessor('church', { header: 'Church', meta: { filter: 'checklist', width: 230 } }),
  col.accessor('age', { header: 'Age', meta: { width: 100 } }),
  col.accessor('email', { header: 'Email', meta: { width: 260 } }),
];

export default function Theming() {
  const [density, setDensity] = useState<Density>('normal');
  const [radius, setRadius] = useState<Radius>('md');
  const [colorScheme, setColorScheme] = useState<ColorScheme>('light');
  const [accentColor, setAccentColor] = useState('#4f6bed');
  const [striped, setStriped] = useState(false);
  const [columnBorders, setColumnBorders] = useState(false);

  return (
    <div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, marginBottom: 12 }}>
        <label>
          Density{' '}
          <select value={density} onChange={(e) => setDensity(e.target.value as Density)}>
            <option value="compact">compact</option>
            <option value="normal">normal</option>
            <option value="comfortable">comfortable</option>
          </select>
        </label>
        <label>
          Radius{' '}
          <select value={radius} onChange={(e) => setRadius(e.target.value as Radius)}>
            {['none', 'sm', 'md', 'lg', 'full'].map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </label>
        <label>
          Color scheme{' '}
          <select value={colorScheme} onChange={(e) => setColorScheme(e.target.value as ColorScheme)}>
            <option value="light">light</option>
            <option value="dark">dark</option>
            <option value="auto">auto</option>
          </select>
        </label>
        <label>
          Accent <input type="color" value={accentColor} onChange={(e) => setAccentColor(e.target.value)} />
        </label>
        <label>
          <input type="checkbox" checked={striped} onChange={(e) => setStriped(e.target.checked)} /> Striped
        </label>
        <label>
          <input type="checkbox" checked={columnBorders} onChange={(e) => setColumnBorders(e.target.checked)} /> Column borders
        </label>
      </div>
      <DataTable
        aria-label="Themed delegates"
        columns={columns}
        data={delegates}
        getRowId={(row) => row.id}
        density={density}
        radius={radius}
        colorScheme={colorScheme}
        accentColor={accentColor}
        striped={striped}
        columnBorders={columnBorders}
        initialSorting={[{ id: 'name', desc: false }]}
        height={380}
      />
    </div>
  );
}
