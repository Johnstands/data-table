import { useState } from 'react';
import { fold } from '../engine/values';

export interface ChooserColumn {
  id: string;
  label: string;
  visible: boolean;
  canHide: boolean;
}

/** Show the search box once a grid has more columns than this. */
const SEARCH_AFTER = 10;

/**
 * The toolbar's Columns list: a checkbox per column to show or hide it. The
 * last visible column can't be hidden.
 */
export function ColumnsChooser({
  columns,
  onToggle,
  onShowAll,
}: {
  columns: ChooserColumn[];
  onToggle: (id: string, visible: boolean) => void;
  onShowAll: () => void;
}) {
  const [query, setQuery] = useState('');
  const visibleCount = columns.filter((c) => c.visible).length;
  const shown = query ? columns.filter((c) => fold(c.label).includes(fold(query.trim()))) : columns;
  return (
    <div className="jdt-chooser">
      {columns.length > SEARCH_AFTER ? (
        <input
          type="search"
          className="jdt-search jdt-chooser-search"
          placeholder="Find a column…"
          aria-label="Find a column"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      ) : null}
      <div className="jdt-chooser-list" role="group" aria-label="Columns">
        {shown.map((c) => {
          const locked = !c.canHide || (c.visible && visibleCount === 1);
          return (
            <label key={c.id} className="jdt-chooser-item" data-disabled={locked || undefined}>
              <input
                type="checkbox"
                checked={c.visible}
                disabled={locked}
                onChange={(e) => onToggle(c.id, e.target.checked)}
              />
              <span>{c.label}</span>
            </label>
          );
        })}
        {!shown.length ? <p className="jdt-menu-empty">No columns match.</p> : null}
      </div>
      <div className="jdt-chooser-actions">
        <button type="button" className="jdt-button" data-variant="subtle" onClick={onShowAll}>
          Show all
        </button>
      </div>
    </div>
  );
}
