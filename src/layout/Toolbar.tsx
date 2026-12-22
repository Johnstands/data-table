import type { ReactNode } from 'react';
import { changesText } from '../editing/editState';
import { useLingering, useMotion } from '../motion/motion';
import { useDebouncedCommit } from '../filtering/useDebouncedCommit';
import type { ExportRows } from '../export/types';
import { onMenuKeys } from './menuKeys';
import { ColumnsIcon, DownloadIcon } from './icons';

interface ToolbarProps {
  builtIns: boolean;
  appControls?: ReactNode;
  gridLabel?: string;
  search: string;
  onSearch: (value: string) => void;
  placeholder: string;
  filtered: boolean;
  /** Milliseconds the search waits after typing stops before it applies. */
  searchDelay?: number;
  shownRows: number;
  /** Unfiltered row count; unknown in server mode, where the note gives just the matching count. */
  totalRows?: number;
  onClearAll: () => void;
  gridId: string;
  /** Changes on Clear all, cancelling a search that hasn't committed yet. */
  resetKey: number;
  /** Show the Columns button (there are columns the user can hide). */
  columnsButton: boolean;
  columnsOpen: boolean;
  columnsButtonRef: { current: HTMLButtonElement | null };
  onToggleColumns: () => void;
  /** "3 selected", shown when rows are selected. */
  selectedNote?: string;
  /** Save-button mode with unsaved edits: the count and the Save and Discard buttons. */
  edits?: {
    count: number;
    saving: boolean;
    onSave: () => void;
    onDiscard: () => void;
    discardOpen: boolean;
    discardButtonRef: { current: HTMLButtonElement | null };
  };
  /** The Export CSV button, when the grid's `exportButton` is on. */
  exporter?: {
    /** Server mode: the export's progress, or how it ended. */
    status: ExportStatus | null;
    onCancel: () => void;
    onRetry: (rows: ExportRows) => void;
    onDismiss: () => void;
    busy: boolean;
    /** With rows selected the button opens a menu; otherwise it exports the view. */
    hasMenu: boolean;
    open: boolean;
    buttonRef: { current: HTMLButtonElement | null };
    onClick: () => void;
  };
}

export function menuLabel(text: string, gridLabel: string | undefined): string {
  return gridLabel ? `${text}, ${gridLabel}` : text;
}

/** Whether a slot value renders anything: `undefined`, `null` and `false` render nothing. */
export function hasContent(value: ReactNode): boolean {
  return value !== undefined && value !== null && value !== false;
}

function labelFor(text: string, gridLabel: string | undefined): string | undefined {
  return gridLabel ? menuLabel(text, gridLabel) : undefined;
}

export function Toolbar(p: ToolbarProps) {
  const [text, change, flush] = useDebouncedCommit(p.search, p.onSearch, p.resetKey, p.searchDelay);
  const { shown: edits, closing: editsClosing } = useLingering(p.edits, useMotion());
  const hasApp = hasContent(p.appControls);
  if (!p.builtIns) {
    return (
      <div className="jdt-toolbar" data-app-only="">
        <div className="jdt-toolbar-end" data-app-controls="">
          {p.appControls}
        </div>
      </div>
    );
  }
  return (
    <div className="jdt-toolbar" data-app-controls={hasApp ? '' : undefined}>
      <input
        type="search"
        className="jdt-search"
        placeholder={p.placeholder}
        aria-label={p.gridLabel ? `Search ${p.gridLabel}` : 'Search all columns'}
        aria-controls={p.gridId}
        value={text}
        onChange={(e) => change(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') flush();
        }}
      />
      <div className="jdt-toolbar-end">
        {edits ? (
          <div
            className="jdt-edit-bar"
            role="group"
            aria-label="Unsaved changes"
            data-closing={editsClosing ? '' : undefined}
            inert={editsClosing || undefined}
          >
            <span className="jdt-edit-note" data-saving={edits.saving || undefined}>
              {edits.saving
                ? 'Saving…'
                : changesText(edits.count, 'unsaved')}
            </span>
            <button
              ref={edits.discardButtonRef}
              type="button"
              className="jdt-button"
              data-variant="subtle"
              data-menu-toggle=""
              aria-haspopup="dialog"
              aria-expanded={edits.discardOpen}
              disabled={edits.saving}
              onClick={edits.onDiscard}
            >
              Discard
            </button>
            <button
              type="button"
              className="jdt-button"
              data-variant="primary"
              disabled={edits.saving || edits.count === 0}
              onClick={edits.onSave}
            >
              Save
            </button>
          </div>
        ) : null}
        {p.selectedNote ? <span className="jdt-filtered-note">{p.selectedNote}</span> : null}
        {p.filtered ? (
          <>
            <span className="jdt-filtered-note">
              {p.totalRows === undefined
                ? `${p.shownRows.toLocaleString()} matching rows`
                : `${p.shownRows.toLocaleString()} of ${p.totalRows.toLocaleString()} rows`}
            </span>
            <button
              type="button"
              className="jdt-button"
              data-variant="subtle"
              aria-label={labelFor('Clear all', p.gridLabel)}
              onClick={p.onClearAll}
            >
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
            aria-label={labelFor('Columns', p.gridLabel)}
            onClick={p.onToggleColumns}
          >
            <ColumnsIcon />
            Columns
          </button>
        ) : null}
        {p.exporter ? (
          <button
            ref={p.exporter.buttonRef}
            type="button"
            className="jdt-button"
            data-menu-toggle=""
            aria-haspopup={p.exporter.hasMenu ? 'menu' : undefined}
            aria-expanded={p.exporter.hasMenu ? p.exporter.open : undefined}
            aria-busy={p.exporter.busy || undefined}
            aria-label={labelFor('Export CSV', p.gridLabel)}
            disabled={p.exporter.busy}
            onClick={p.exporter.onClick}
          >
            <DownloadIcon />
            Export CSV
          </button>
        ) : null}
        {p.exporter?.status ? <ExportStatusNote status={p.exporter.status} exporter={p.exporter} /> : null}
        {hasApp ? p.appControls : null}
      </div>
    </div>
  );
}

/** A server-mode export in progress, failed, or stopped at the limit. */
export type ExportStatus =
  | { kind: 'exporting'; done: number; of: number }
  | { kind: 'failed'; message: string; rows: ExportRows }
  | { kind: 'limited'; message: string };

function ExportStatusNote({ status, exporter }: { status: ExportStatus; exporter: NonNullable<ToolbarProps['exporter']> }) {
  return (
    <span className="jdt-export-status" data-kind={status.kind}>
      {status.kind === 'exporting' ? (
        <>
          <span>
            {status.of
              ? `Exporting ${status.done.toLocaleString()} of ${status.of.toLocaleString()} rows`
              : 'Exporting…'}
          </span>
          <button type="button" className="jdt-button" data-variant="subtle" onClick={exporter.onCancel}>
            Cancel
          </button>
        </>
      ) : status.kind === 'failed' ? (
        <>
          <span role="alert">{status.message}</span>
          <button type="button" className="jdt-button" data-variant="subtle" onClick={() => exporter.onRetry(status.rows)}>
            Retry
          </button>
        </>
      ) : (
        <>
          <span>{status.message}</span>
          <button type="button" className="jdt-button" data-variant="subtle" aria-label="Dismiss" onClick={exporter.onDismiss}>
            ×
          </button>
        </>
      )}
    </span>
  );
}

/** "Visible rows (N)" or "Selected rows (M)": what the Export CSV button offers when rows are selected. */
export function ExportMenu(p: {
  viewCount: number;
  selectedCount: number;
  gridLabel?: string;
  onPick: (rows: ExportRows) => void;
  onClose: () => void;
}) {
  return (
    <div
      role="menu"
      aria-label={menuLabel('Export CSV', p.gridLabel)}
      className="jdt-menu"
      onKeyDown={(event) => {
        if (event.key === 'Tab') {
          event.preventDefault();
          event.stopPropagation();
          p.onClose();
          return;
        }
        onMenuKeys(event);
      }}
    >
      <button type="button" role="menuitem" className="jdt-menu-item" tabIndex={-1} onClick={() => p.onPick('view')}>
        Visible rows ({p.viewCount.toLocaleString()})
      </button>
      <button type="button" role="menuitem" className="jdt-menu-item" tabIndex={-1} onClick={() => p.onPick('selected')}>
        Selected rows ({p.selectedCount.toLocaleString()})
      </button>
    </div>
  );
}
