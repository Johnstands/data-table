import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { messageOf } from '../engine/errors';
import type { FetchRows, ServerView } from './types';

const NO_ROWS: never[] = [];

export interface ServerRows<TData> {
  rows: TData[];
  total: number;
  loading: boolean;
  /** The last fetch's error message, until the next fetch succeeds. */
  error: string | null;
  /** True once any fetch has succeeded. */
  loaded: boolean;
  /** Fetch the current view again. */
  refresh: () => void;
}

function sameQuery(a: ServerView, b: ServerView): boolean {
  return (
    a.globalFilter === b.globalFilter &&
    JSON.stringify(a.sorting) === JSON.stringify(b.sorting) &&
    JSON.stringify(a.columnFilters) === JSON.stringify(b.columnFilters)
  );
}

/**
 * Runs the app's `fetchRows` for server mode: one request per settled view, the
 * older request aborted and its reply dropped when the view moves on. A new
 * sort, filter or search on a later page is fetched as page 0 (and reported
 * through `resetPage`), whether it came from the grid's own controls or from
 * the app's props, so a change never fetches the old page first.
 */
export function useServerRows<TData>(
  fetchRows: FetchRows<TData> | undefined,
  view: ServerView,
  resetPage: (pageIndex: number) => void,
  /** Adds details to the view sent to the app, such as each filter's column type. */
  prepare?: (view: ServerView) => ServerView,
): ServerRows<TData> {
  const [state, setState] = useState<{ rows: TData[]; total: number; loaded: boolean }>({
    rows: NO_ROWS,
    total: 0,
    loaded: false,
  });
  const [loading, setLoading] = useState(!!fetchRows);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const lastRequested = useRef<ServerView | null>(null);
  const lastRequestedKey = useRef('');
  const lastTick = useRef(0);
  const latest = useRef(0);
  const controller = useRef<AbortController | null>(null);
  const fetchRef = useRef(fetchRows);
  fetchRef.current = fetchRows;
  // Applied only to what is sent, so details it adds never trigger a fetch.
  const prepareRef = useRef(prepare);
  prepareRef.current = prepare;
  const resetRef = useRef(resetPage);
  resetRef.current = resetPage;

  // Grids not in server mode skip the serialization.
  const key = useMemo(() => (fetchRows ? JSON.stringify(view) : ''), [fetchRows, view]);
  useEffect(() => {
    const fetcher = fetchRef.current;
    if (!fetcher) return;
    const last = lastRequested.current;
    // The page reset reported below comes back as this same view: already asked for.
    if (last && tick === lastTick.current && lastRequestedKey.current === key) return;
    lastTick.current = tick;
    let wanted = view;
    if (last && view.pageIndex !== 0 && view.pageIndex === last.pageIndex && !sameQuery(view, last)) {
      wanted = { ...view, pageIndex: 0 };
      resetRef.current(0);
    }
    lastRequested.current = wanted;
    lastRequestedKey.current = wanted === view ? key : JSON.stringify(wanted);
    controller.current?.abort();
    const abort = new AbortController();
    controller.current = abort;
    const id = ++latest.current;
    setLoading(true);
    // A fetcher that throws before returning a promise fails like one that rejects.
    let request: ReturnType<FetchRows<TData>>;
    try {
      request = Promise.resolve(fetcher(prepareRef.current ? prepareRef.current(wanted) : wanted, { signal: abort.signal }));
    } catch (error) {
      request = Promise.reject(error);
    }
    request.then(
      (page) => {
        if (id !== latest.current) return;
        setState({ rows: page.rows, total: page.total, loaded: true });
        setError(null);
        setLoading(false);
      },
      (reason) => {
        if (id !== latest.current || abort.signal.aborted) return;
        setError(messageOf(reason, 'Could not load rows'));
        setLoading(false);
      },
    );
    // `view` is compared through its serialized key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, tick]);
  useEffect(
    () => () => {
      controller.current?.abort();
      // Mounted again (React's StrictMode does this in development): ask again.
      lastRequested.current = null;
    },
    [],
  );

  const refresh = useCallback(() => setTick((t) => t + 1), []);
  return { ...state, loading, error, refresh };
}
