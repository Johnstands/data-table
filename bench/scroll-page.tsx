import { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { DataTable } from '../src';
import '../src/styles/styles.css';
import { BENCH_COLUMNS, generateRows, type BenchRow } from './generate';

// ?scroll&stripes turns on striped rows, &borders column borders. ?scroll&meta swaps
// four columns for custom cells that read `table.options.meta`, and changes
// meta every 300 ms, so each change redraws every visible custom cell while
// the wheel loop runs.
const query = location.search;
const STRIPES = query.includes('stripes');
const BORDERS = query.includes('borders');
const META = query.includes('meta');
const META_COLUMNS = new Set(['name', 'city', 'role', 'code']);

interface BenchMeta {
  tick: number;
}

const metaColumns = (BENCH_COLUMNS as any[]).map((c) =>
  META_COLUMNS.has(c.accessorKey)
    ? {
        ...c,
        cell: ({ getValue, row, table }: any) => {
          const meta = table.options.meta as BenchMeta | undefined;
          const marked = meta ? (Number(row.id.slice(1)) + meta.tick) % 7 === 0 : false;
          return <span data-marked={marked || undefined}>{String(getValue() ?? '')}</span>;
        },
      }
    : c,
);

function MetaGrid({ data }: { data: BenchRow[] }) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 300);
    return () => clearInterval(id);
  }, []);
  const meta = useMemo<BenchMeta>(() => ({ tick }), [tick]);
  return <DataTable columns={metaColumns} data={data} getRowId={(r) => r.id} height={700} tableOptions={{ meta } as any} />;
}

export function start() {
  const data = generateRows();
  createRoot(document.getElementById('root')!).render(
    META ? (
      <MetaGrid data={data} />
    ) : (
      <DataTable
        columns={BENCH_COLUMNS as any}
        data={data}
        getRowId={(r) => r.id}
        height={700}
        striped={STRIPES}
        columnBorders={BORDERS}
      />
    ),
  );
  (window as any).benchReady = true;
}
