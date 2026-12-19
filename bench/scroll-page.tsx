import { createRoot } from 'react-dom/client';
import { DataTable } from '../src';
import '../src/styles/styles.css';
import { BENCH_COLUMNS, generateRows } from './generate';

export function start() {
  const data = generateRows();
  createRoot(document.getElementById('root')!).render(
    <DataTable columns={BENCH_COLUMNS as any} data={data} getRowId={(r) => r.id} height={700} />,
  );
  (window as any).benchReady = true;
}
