import { Badge, MantineProvider, Title } from '@mantine/core';
import '@mantine/core/styles.css';
import { createRoot } from 'react-dom/client';
import { DataTable, createColumnHelper } from '@jxyeverfight/data-table';
import '@jxyeverfight/data-table/styles.css';

interface Row { id: string; name: string; age: number; status: string }
const data: Row[] = Array.from({ length: 50 }, (_, i) => ({ id: `r${i}`, name: `Person ${i}`, age: 20 + (i % 30), status: i % 2 ? 'Paid' : 'Unpaid' }));
const col = createColumnHelper<Row>();
const columns = [
  col.accessor('name', { header: 'Name' }),
  col.accessor('age', { header: 'Age' }),
  col.accessor('status', { header: 'Status', cell: (c) => <Badge className="host-button" color="teal">{c.getValue()}</Badge> }),
];

createRoot(document.getElementById('root')!).render(
  <MantineProvider>
    <div style={{ width: 800, padding: 16 }}>
      <Title id="host-probe" order={3}>Host heading</Title>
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
    </div>
  </MantineProvider>,
);
