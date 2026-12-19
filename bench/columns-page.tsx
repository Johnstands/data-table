import { createRoot } from 'react-dom/client';
import { DataTable } from '../src';
import '../src/styles/styles.css';
import { BENCH_COLUMNS, generateRows } from './generate';

/** 100,000 rows with selection on and a column pinned at each edge. */
export function start() {
  const data = generateRows();
  createRoot(document.getElementById('root')!).render(
    <DataTable
      columns={BENCH_COLUMNS as any}
      data={data}
      getRowId={(r) => r.id}
      height={700}
      selectionMode="multiple"
      initialColumnPinning={{ start: ['name'], end: ['code'] }}
    />,
  );
  (window as any).benchReady = true;
}
