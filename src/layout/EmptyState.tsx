import type { ReactNode } from 'react';

interface EmptyStateProps {
  kind: 'empty' | 'no-match';
  custom: ReactNode | undefined;
  onClear: () => void;
}

/** The message under the header when there are no rows to show (R19). */
export function EmptyState({ kind, custom, onClear }: EmptyStateProps) {
  if (custom === null) return null;
  return (
    <div className="jdt-empty" role="row">
      <div role="gridcell" aria-colindex={1}>
        {custom !== undefined ? (
          custom
        ) : kind === 'empty' ? (
          <span>No data to show</span>
        ) : (
          <>
            <span style={{ display: 'block', marginBottom: 10 }}>No rows match the current filters</span>
            <button type="button" className="jdt-button" onClick={onClear}>
              Clear filters
            </button>
          </>
        )}
      </div>
    </div>
  );
}
