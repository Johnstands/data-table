import type { Ref } from 'react';

interface LoadBarProps {
  loading: boolean;
  /** The app's error message, or null. */
  error: string | null;
  /** Fetch the view again. Without it the error shows no Retry button. */
  onRetry?: () => void;
  retryRef?: Ref<HTMLButtonElement>;
  /** Where the column header ends, in pixels from the top of the scroll area. */
  top: number;
  /** The visible width of the scroll area. */
  width: number;
}

/**
 * Server mode's progress bar and error bar. They sit outside the grid element,
 * so the grid keeps its row structure and its single Tab stop, and are drawn
 * just under the column header, staying in view while the rows scroll.
 */
export function LoadBar({ loading, error, onRetry, retryRef, top, width }: LoadBarProps) {
  if (!loading && !error) return null;
  return (
    <div className="jdt-load-layer" style={{ width }}>
      <div className="jdt-load-anchor" style={{ top }}>
        {loading ? <div className="jdt-progress" aria-hidden="true" /> : null}
        {error && !loading ? (
          <div className="jdt-load-error" role="alert">
            <span>{error}</span>
            {onRetry ? (
              <button ref={retryRef} type="button" className="jdt-button" onClick={onRetry}>
                Retry
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

/** Grey rows shown while the first page loads. */
export function PlaceholderRows({ count, height }: { count: number; height: number }) {
  return (
    <div className="jdt-placeholders" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="jdt-placeholder-row" style={{ height }}>
          <span className="jdt-placeholder-bar" />
        </div>
      ))}
    </div>
  );
}

/** A first load that failed: the message and Retry where the empty state would be. */
export function LoadFailed({ error, onRetry }: { error: string; onRetry?: () => void }) {
  return (
    <div className="jdt-empty" role="row">
      <div role="gridcell" aria-colindex={1}>
        <span style={{ display: 'block', marginBottom: 10 }}>{error}</span>
        {onRetry ? (
          <button type="button" className="jdt-button" onClick={onRetry}>
            Retry
          </button>
        ) : null}
      </div>
    </div>
  );
}
