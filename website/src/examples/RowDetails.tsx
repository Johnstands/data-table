import { DataTable, createColumnHelper } from '@jxyeverfight/data-table';
import '@jxyeverfight/data-table/styles.css';
import { CHURCHES, makeDelegates, type Delegate } from '../data/delegates';

const delegates = makeDelegates(400);

interface Church {
  id: string;
  name: string;
  delegates: Delegate[];
  paid: number;
}

// One row per church, holding its delegates.
const churches: Church[] = CHURCHES.map((name, i) => {
  const own = delegates.filter((d) => d.church === name);
  return { id: `c${i + 1}`, name, delegates: own, paid: own.filter((d) => d.paid).length };
});
churches.push({ id: 'c0', name: 'New church (no delegates yet)', delegates: [], paid: 0 });

const churchCol = createColumnHelper<Church>();
const churchColumns = [
  churchCol.accessor('name', { header: 'Church', meta: { width: 260 } }),
  churchCol.accessor((c) => c.delegates.length, { id: 'count', header: 'Delegates', meta: { type: 'number', width: 110 } }),
  churchCol.accessor('paid', { header: 'Paid', meta: { type: 'number', width: 90 } }),
];

const delegateCol = createColumnHelper<Delegate>();
const delegateColumns = [
  delegateCol.accessor('name', { header: 'Name', meta: { width: 170 } }),
  delegateCol.accessor('age', { header: 'Age', meta: { type: 'number', width: 80 } }),
  delegateCol.accessor('email', { header: 'Email', meta: { width: 260 } }),
  delegateCol.accessor('paid', { header: 'Paid', meta: { width: 80 }, cell: (info) => (info.getValue() ? 'Yes' : 'No') }),
];

export default function RowDetails() {
  return (
    <DataTable
      aria-label="Churches"
      columns={churchColumns}
      data={churches}
      getRowId={(church) => church.id}
      height={420}
      initialExpanded={{ c1: true }}
      // Only churches with delegates have a chevron.
      canExpandRow={(church) => church.delegates.length > 0}
      renderDetail={(church) => (
        <DataTable
          aria-label={`Delegates of ${church.name}`}
          columns={delegateColumns}
          data={church.delegates}
          getRowId={(d) => d.id}
          // As tall as its rows, up to 240 px; then it scrolls inside the panel.
          height="auto"
          maxHeight={240}
          toolbar={false}
        />
      )}
    />
  );
}
