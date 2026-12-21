/**
 * Positions of the open rows in the view, in ascending order. Works from the
 * open ids and a position lookup, so its cost follows the number of open rows,
 * not the number of rows.
 */
export function openPositions(
  openIds: readonly string[],
  positionOf: ReadonlyMap<string, number>,
  isOpen: (id: string) => boolean,
): number[] {
  const out: number[] = [];
  for (const id of openIds) {
    const at = positionOf.get(id);
    if (at !== undefined && isOpen(id)) out.push(at);
  }
  return out.sort((a, b) => a - b);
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
