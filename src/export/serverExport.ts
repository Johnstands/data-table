import type { RowSelectionState } from '@tanstack/react-table';
import type { FetchRows, SelectAllMatching, ServerView } from '../server/types';
import type { ExportRows } from './types';

/** Rows per request: under the row caps common servers apply (Supabase defaults to 1,000). */
export const EXPORT_PAGE_SIZE = 500;
export const DEFAULT_EXPORT_LIMIT = 100_000;

export interface FetchedRecord {
  id: string;
  original: unknown;
  index: number;
}

export interface FetchAllInput {
  fetchRows: FetchRows<any>;
  /** The view on screen; its page is ignored. */
  view: ServerView;
  rows: ExportRows;
  /** Selection by id, used for `rows: 'selected'` unless every matching row is selected. */
  rowSelection: RowSelectionState;
  matching: SelectAllMatching | null;
  rowIdOf: (record: any, index: number) => string;
  limit: number;
  signal: AbortSignal;
  /** Records written so far, and how many the export will take in all. */
  onProgress: (done: number, of: number) => void;
}

export interface FetchedAll {
  records: FetchedRecord[];
  /** Rows the view matched, which may be more than were written. */
  total: number;
  /** True when the limit stopped the export before every row was written. */
  limited: boolean;
}

/** Thrown when a page holds fewer rows than the total promised: skipping rows would write a wrong file. */
export class ShortPageError extends Error {
  constructor() {
    super('The server sent fewer rows than expected, so the export stopped');
  }
}

/**
 * Fetches every page of the view a server-mode export takes, in the view's
 * sort, and keeps the records it writes. `selected` keeps selected rows (or,
 * with every matching row selected, every row of that view except the ones
 * unticked); `all` ignores filters, search and sort, as it does in the
 * browser.
 */
export async function fetchAllRows(input: FetchAllInput): Promise<FetchedAll> {
  const { fetchRows, rows: which, rowSelection, matching, rowIdOf, limit, signal, onProgress } = input;
  let view: ServerView = { ...input.view, pageIndex: 0, pageSize: EXPORT_PAGE_SIZE };
  if (which === 'all') view = { ...view, sorting: [], columnFilters: [], globalFilter: '' };
  if (which === 'selected' && matching) view = { ...view, ...matching.view };

  const excluded = matching ? new Set(matching.excluded) : null;
  const keep =
    which !== 'selected'
      ? null
      : matching
        ? (id: string) => !excluded!.has(id)
        : (id: string) => !!rowSelection[id];
  // Selected by id: the export is done once every selected row is found.
  const wanted = which === 'selected' && !matching ? Object.keys(rowSelection).length : Infinity;

  const records: FetchedRecord[] = [];
  let total = 0;
  let seen = 0;
  for (;;) {
    signal.throwIfAborted();
    const page = await fetchRows(view, { signal });
    signal.throwIfAborted();
    total = page.total;
    const target = Math.min(limit, matching && which === 'selected' ? total - excluded!.size : total, wanted);
    for (let i = 0; i < page.rows.length; i++) {
      const record = page.rows[i];
      const index = seen + i;
      const id = rowIdOf(record, index);
      if (keep && !keep(id)) continue;
      if (records.length >= limit) break;
      records.push({ id, original: record, index });
    }
    seen += page.rows.length;
    onProgress(Math.min(records.length, target), target);
    // Selected rows the view no longer shows are never found, so the scan
    // also stops after `limit` rows, as every export does.
    if (records.length >= target || records.length >= limit || seen >= total || seen >= limit) break;
    if (page.rows.length < view.pageSize) throw new ShortPageError();
    view = { ...view, pageIndex: view.pageIndex + 1 };
  }
  const writable = which === 'selected' ? (matching ? total - excluded!.size : wanted) : total;
  const cut = records.length >= limit || (seen >= limit && seen < total);
  return { records, total: writable, limited: writable > records.length && cut };
}
