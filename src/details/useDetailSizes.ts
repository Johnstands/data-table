import { useCallback, useRef, useState } from 'react';

/**
 * Measured panel heights by row id, and which panels stay mounted. A panel
 * not yet measured counts as the average of those measured so far, or the cap
 * before any has been, so many open panels keep the scroll area close to its
 * real height.
 */
export function useDetailSizes(cap: number) {
  const measured = useRef(new Map<string, number>());
  const total = useRef(0);
  const [version, setVersion] = useState(0);
  const recent = useRef<string[]>([]);

  const report = useCallback(
    (rowId: string, height: number) => {
      const h = Math.max(0, Math.min(cap, Math.round(height)));
      const map = measured.current;
      const old = map.get(rowId);
      if (old === h) return;
      // A first measurement equal to the estimate it was laid out with changes
      // no size, so there is nothing to lay out again.
      const unchanged = old === undefined && map.size > 0 && h === Math.round(total.current / map.size);
      total.current += h - (old ?? 0);
      map.set(rowId, h);
      if (!unchanged) setVersion((v) => v + 1);
    },
    [cap],
  );

  const heightOf = (rowId: string): number => {
    const map = measured.current;
    const h = map.get(rowId);
    if (h !== undefined) return h;
    return map.size ? Math.round(total.current / map.size) : cap;
  };

  /** Forget the heights of rows that are no longer open. */
  const forget = (isOpen: (rowId: string) => boolean) => {
    const map = measured.current;
    for (const [id, h] of map) {
      if (!isOpen(id)) {
        map.delete(id);
        total.current -= h;
      }
    }
  };

  /**
   * The panels to keep mounted: those shown now, then up to `keepAlive` of the
   * most recently shown others that are still open.
   */
  const keep = (shown: readonly string[], keepAlive: number, isOpen: (rowId: string) => boolean): string[] => {
    const shownSet = new Set(shown);
    const rest = recent.current.filter((id) => !shownSet.has(id) && isOpen(id)).slice(0, Math.max(0, keepAlive));
    recent.current = [...shown, ...rest];
    return recent.current;
  };

  return { version, report, heightOf, forget, keep };
}
