import { useState } from 'react';
import {
  DataTable,
  createColumnHelper,
  editable,
  type CellChange,
  type EditMode,
} from '@jxyeverfight/data-table';
import '@jxyeverfight/data-table/styles.css';
import { CHURCHES, makeDelegates, type Delegate } from '../data/delegates';

const col = createColumnHelper<Delegate>();

const columns = [
  col.accessor('name', {
    header: 'Name',
    meta: {
      width: 170,
      edit: editable<Delegate, string>({
        validate: (name) => (name.trim() ? undefined : 'A name is required'),
      }),
    },
  }),
  col.accessor('church', {
    header: 'Church',
    meta: { filter: 'checklist', width: 200, edit: editable({ options: CHURCHES }) },
  }),
  col.accessor('age', {
    header: 'Age',
    meta: {
      width: 80,
      edit: editable<Delegate, number | null>({
        validate: (age) => (age === null || (age >= 10 && age <= 99) ? undefined : 'Ages are 10 to 99'),
      }),
    },
  }),
  col.accessor('paid', { header: 'Paid', meta: { width: 80, edit: editable() } }),
  col.accessor('amount', {
    header: 'Fee',
    meta: {
      type: 'number',
      width: 100,
      // A paid delegate's fee is locked.
      edit: editable<Delegate, number>({ canEdit: (row) => !row.paid }),
    },
  }),
];

/** Stands in for a database: waits a moment, and rejects names containing "fail". */
function fakeSave(changes: CellChange<Delegate>[]): Promise<void> {
  return new Promise((resolve, reject) =>
    setTimeout(() => {
      const bad = changes.find((c) => typeof c.value === 'string' && c.value.toLowerCase().includes('fail'));
      if (bad) reject(new Error('The server rejected this name'));
      else resolve();
    }, 400),
  );
}

export default function Editing() {
  const [data, setData] = useState(() => makeDelegates(1_000));
  const [mode, setMode] = useState<EditMode>('immediate');

  // After a save succeeds, put the new values in the app's own data.
  const apply = (changes: CellChange<Delegate>[]) =>
    setData((rows) => {
      const next = rows.slice();
      for (const c of changes) {
        const i = next.findIndex((r) => r.id === c.rowId);
        next[i] = { ...next[i], [c.columnId]: c.value };
      }
      return next;
    });

  return (
    <>
      <fieldset style={{ display: 'flex', gap: 16, border: 0, padding: 0, margin: '0 0 12px' }}>
        <legend style={{ marginBottom: 6 }}>Save mode</legend>
        {(['immediate', 'save-button'] as const).map((m) => (
          <label key={m} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <input type="radio" name="mode" checked={mode === m} onChange={() => setMode(m)} />
            {m === 'immediate' ? 'Save each edit right away' : 'Save with a button'}
          </label>
        ))}
      </fieldset>
      <DataTable
        key={mode}
        aria-label="Delegates you can edit"
        columns={columns}
        data={data}
        getRowId={(row) => row.id}
        editMode={mode}
        onCellEdit={async (change) => {
          await fakeSave([change]);
          apply([change]);
        }}
        onSaveEdits={async (changes) => {
          await fakeSave(changes);
          apply(changes);
        }}
        height={380}
      />
    </>
  );
}
