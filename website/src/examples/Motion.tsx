import { useState } from 'react';
import { DataTable, createColumnHelper, editable } from '@jxyeverfight/data-table';
import '@jxyeverfight/data-table/styles.css';
import { makeDelegates, type Delegate } from '../data/delegates';

const initial = makeDelegates(200);

const col = createColumnHelper<Delegate>();
const columns = [
  col.accessor('name', { header: 'Name', meta: { width: 190, edit: editable() } }),
  col.accessor('church', { header: 'Church', meta: { filter: 'checklist', width: 210 } }),
  col.accessor('age', { header: 'Age', meta: { type: 'number', width: 80 } }),
  col.accessor('email', { header: 'Email', meta: { width: 250 } }),
];

// Pretend each save takes half a second, so the saved flash is easy to see.
const save = () => new Promise<void>((resolve) => setTimeout(resolve, 500));

export default function Motion() {
  const [motion, setMotion] = useState(true);
  const [scale, setScale] = useState(1);
  return (
    <div>
      <div style={{ display: 'flex', gap: 24, alignItems: 'center', marginBottom: 12, flexWrap: 'wrap' }}>
        <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <input type="checkbox" checked={motion} onChange={(e) => setMotion(e.target.checked)} />
          Motion
        </label>
        <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          Speed
          <input
            type="range"
            min={0.5}
            max={3}
            step={0.5}
            value={scale}
            disabled={!motion}
            onChange={(e) => setScale(Number(e.target.value))}
          />
          {scale}×
        </label>
      </div>
      <DataTable
        aria-label="Delegates"
        columns={columns}
        data={initial}
        getRowId={(d) => d.id}
        height={420}
        motion={motion}
        // 1 is the default speed; 2 takes twice as long.
        theme={{ motionScale: scale }}
        selectionMode="multiple"
        editMode="immediate"
        onCellEdit={save}
        renderDetail={(d) => (
          <div style={{ padding: 12 }}>
            {d.name} registered on {new Date(d.registeredAt).toLocaleDateString()} and has {d.paid ? 'paid' : 'not paid yet'}.
          </div>
        )}
      />
    </div>
  );
}
