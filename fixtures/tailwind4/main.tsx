import { createRoot } from 'react-dom/client';
import { DataTable, createColumnHelper } from '@jxyeverfight/data-table';
import '@jxyeverfight/data-table/styles.css';
import './app.css';

interface Row { id: string; name: string; age: number; status: string }
const data: Row[] = Array.from({ length: 50 }, (_, i) => ({ id: `r${i}`, name: `Person ${i}`, age: 20 + (i % 30), status: i % 2 ? 'Paid' : 'Unpaid' }));
const col = createColumnHelper<Row>();
const columns = [
  col.accessor('name', { header: 'Name' }),
  col.accessor('age', { header: 'Age' }),
  col.accessor('status', {
    header: 'Status',
    cell: (c) => <button className="host-button rounded-md bg-blue-600 px-2 py-0.5 text-xs font-medium text-white">{c.getValue()}</button>,
  }),
];

createRoot(document.getElementById('root')!).render(
  <div style={{ width: 800, padding: 16 }}>
    <h1 id="host-probe" className="text-xl font-bold text-slate-800">Host heading</h1>
    <DataTable aria-label="Fixture" columns={columns} data={data} getRowId={(r) => r.id} height={300} />
      <DataTable
        aria-label="Details fixture"
        columns={columns}
        data={data}
        getRowId={(r) => r.id}
        height={300}
        initialExpanded={{ r0: true }}
        renderDetail={(r) => <div className="host-detail">Details for {r.name}</div>}
      />
      <DataTable
        aria-label="Loading fixture"
        columns={columns}
        data={data}
        getRowId={(r) => r.id}
        height={300}
        rowCount={500}
        loading
      />
      <DataTable
        aria-label="Error fixture"
        columns={columns}
        data={data}
        getRowId={(r) => r.id}
        height={300}
        rowCount={500}
        loadError="Could not load rows"
      />
      <DataTable
        aria-label="Framed fixture"
        columns={columns}
        data={data}
        getRowId={(r) => r.id}
        height={300}
        striped
        columnBorders
        paginated
        footer={(info) => `${info.matchingRows} people`}
      />
  </div>,
);
