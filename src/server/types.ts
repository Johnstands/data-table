import type { ColumnFiltersState, SortingState } from '@tanstack/react-table';

/**
 * What the user is looking at in server mode: the page, the sort, the column
 * filters and the quick search. The app's query does the sorting, filtering
 * and searching; each filter's value is in the grid's documented filter format.
 */
export interface ServerView {
  /** The page, from 0. */
  pageIndex: number;
  pageSize: number;
  sorting: SortingState;
  columnFilters: ColumnFiltersState;
  /** The quick search text; which columns it searches is up to the app. */
  globalFilter: string;
}

/** One page of rows and the total number of rows matching the view. */
export interface ServerPage<TData> {
  rows: TData[];
  total: number;
}

/** Fetches one page of the view. Abort work when `signal` aborts: the user has moved on. */
export type FetchRows<TData> = (view: ServerView, context: { signal: AbortSignal }) => Promise<ServerPage<TData>>;

/**
 * Every row matching a view is selected, in server mode, where the grid holds
 * only one page. `view` is the filters and search the selection matched;
 * `excluded` lists the ids the user unticked since. The app acts on
 * "everything matching `view`, except `excluded`" in its own query.
 */
export interface SelectAllMatching {
  view: { columnFilters: ColumnFiltersState; globalFilter: string };
  excluded: string[];
}
