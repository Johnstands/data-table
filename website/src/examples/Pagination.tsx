import { DataTable, createColumnHelper } from '@jxyeverfight/data-table';
import '@jxyeverfight/data-table/styles.css';
import { makeDelegates, type Delegate } from '../data/delegates';

const delegates = makeDelegates(1_000);
const col = createColumnHelper<Delegate>();

const columns = [
  col.accessor('name', { header: 'Name', meta: { width: 170 } }),
  col.accessor('church', { header: 'Church', meta: { filter: 'checklist', width: 200 } }),
  col.accessor('age', { header: 'Age', meta: { width: 90 } }),
  col.accessor('email', { header: 'Email', meta: { width: 230 } }),
];

export default function Pagination() {
  return (
    <DataTable
      aria-label="Delegates, a page at a time"
      columns={columns}
      data={delegates}
      getRowId={(row) => row.id}
      paginated
      pageSizeOptions={[10, 25, 50]}
      initialPagination={{ pageIndex: 0, pageSize: 10 }}
      // A summary in the bar under the rows, beside the pager.
      footer={(info) => `${info.matchingRows.toLocaleString()} of ${info.totalRows?.toLocaleString()} delegates`}
      height={460}
    />
  );
}
