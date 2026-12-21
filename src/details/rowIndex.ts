/** Positions in `ids` of the rows that are open, in ascending order. */
export function openPositions(ids: readonly string[], isOpen: (id: string) => boolean): number[] {
  const out: number[] = [];
  for (let i = 0; i < ids.length; i++) if (isOpen(ids[i])) out.push(i);
  return out;
}

/** How many of the sorted `positions` are below `position`: the open panels above that row. */
export function countBefore(positions: readonly number[], position: number): number {
  let lo = 0;
  let hi = positions.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (positions[mid] < position) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}
