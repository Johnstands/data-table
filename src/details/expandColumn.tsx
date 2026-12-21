import { createContext, useContext } from 'react';
import type { DataTableColumnMeta } from '../engine/columnMeta';
import { ChevronIcon } from '../layout/icons';
import { EXPAND_COLUMN_ID, type ExpandedState } from './expanded';

export const EXPAND_COLUMN_WIDTH = 40;

export interface ExpandApi {
  expanded: ExpandedState;
  toggle: (rowId: string) => void;
  canExpand: (rowId: string) => boolean;
  /** The element id of a row's panel, for `aria-controls`. */
  panelId: (rowId: string) => string;
}

export const ExpandContext = createContext<ExpandApi | null>(null);

const EXPAND_META: DataTableColumnMeta = {
  width: EXPAND_COLUMN_WIDTH,
  minWidth: EXPAND_COLUMN_WIDTH,
  maxWidth: EXPAND_COLUMN_WIDTH,
  filter: false,
  searchable: false,
  resizable: false,
  reorderable: false,
  exportable: false,
  align: 'center',
};

function ExpandButton({ rowId }: { rowId: string }) {
  const api = useContext(ExpandContext);
  if (!api || !api.canExpand(rowId)) return null;
  const open = !!api.expanded[rowId];
  return (
    <button
      type="button"
      className="jdt-expand"
      tabIndex={-1}
      aria-expanded={open}
      aria-controls={open ? api.panelId(rowId) : undefined}
      aria-label={open ? 'Hide details' : 'Show details'}
      data-open={open || undefined}
      onClick={(e) => {
        e.stopPropagation();
        api.toggle(rowId);
      }}
    >
      <ChevronIcon />
    </button>
  );
}

/** The chevron column the grid adds, pinned first, when row details are on. */
export function expandColumn(): any {
  return {
    id: EXPAND_COLUMN_ID,
    header: () => <span className="jdt-visually-hidden">Details</span>,
    cell: (ctx: { row: { id: string } }) => <ExpandButton rowId={ctx.row.id} />,
    enableSorting: false,
    enableColumnFilter: false,
    enableGlobalFilter: false,
    enableHiding: false,
    enablePinning: false,
    meta: EXPAND_META,
  };
}
