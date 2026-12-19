import { useDebouncedCommit } from '../filtering/useDebouncedCommit';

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
      {p.filtered ? (
        <div className="jdt-toolbar-end">
          <span className="jdt-filtered-note">
            {p.shownRows.toLocaleString()} of {p.totalRows.toLocaleString()} rows
          </span>
          <button type="button" className="jdt-button" data-variant="subtle" onClick={p.onClearAll}>
            Clear all
          </button>
        </div>
      ) : null}
    </div>
  );
}
