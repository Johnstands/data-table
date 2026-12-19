import type { Ref } from 'react';
import { useDebouncedCommit } from '../filtering/useDebouncedCommit';
import { ColumnsIcon } from './icons';

interface ToolbarProps {
  search: string;
  onSearch: (value: string) => void;
  placeholder: string;
  filtered: boolean;
  shownRows: number;
  totalRows: number;
  onClearAll: () => void;
  gridId: string;
  /** Changes on Clear all, cancelling a search that hasn't committed yet. */
  resetKey: number;
  /** Show the Columns button (there are columns the user can hide). */
  columnsButton: boolean;
  columnsOpen: boolean;
  columnsButtonRef: Ref<HTMLButtonElement>;
  onToggleColumns: () => void;
  /** "3 selected", shown when rows are selected. */
  selectedNote?: string;
}

export function Toolbar(p: ToolbarProps) {
  const [text, change, flush] = useDebouncedCommit(p.search, p.onSearch, p.resetKey);
  return (
    <div className="jdt-toolbar">
      <input
        type="search"
        className="jdt-search"
        placeholder={p.placeholder}
        aria-label="Search all columns"
        aria-controls={p.gridId}
        value={text}
        onChange={(e) => change(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') flush();
        }}
      />
      <div className="jdt-toolbar-end">
        {p.selectedNote ? <span className="jdt-filtered-note">{p.selectedNote}</span> : null}
        {p.filtered ? (
          <>
            <span className="jdt-filtered-note">
              {p.shownRows.toLocaleString()} of {p.totalRows.toLocaleString()} rows
            </span>
            <button type="button" className="jdt-button" data-variant="subtle" onClick={p.onClearAll}>
              Clear all
            </button>
          </>
        ) : null}
        {p.columnsButton ? (
          <button
            ref={p.columnsButtonRef}
            type="button"
            className="jdt-button"
            data-menu-toggle=""
            aria-haspopup="dialog"
            aria-expanded={p.columnsOpen}
            onClick={p.onToggleColumns}
          >
            <ColumnsIcon />
            Columns
          </button>
        ) : null}
      </div>
    </div>
  );
}
