import type { CellContext } from '@tanstack/react-table';

/**
 * Marker for "the app gave this column no `cell`". The grid renders those
 * cells itself as cut-off text with a tooltip; app cells render untouched.
 */
export const DEFAULT_CELL = (_context: CellContext<any, any, any>) => null;
