import { computePosition, flip, offset, shift } from '@floating-ui/dom';
import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { focusablesIn } from '../a11y/tabbables';
import type { ColumnType } from '../engine/columnMeta';
import { dayStringOf } from '../engine/values';
import type { CommitMove } from './useEditing';
import type { BuiltInEditor, ColumnEditConfig, EditOption } from './types';

interface Props {
  config: ColumnEditConfig;
  type: ColumnType;
  /** The value the editor opens with, or the character that started the edit. */
  initial: unknown;
  typed: boolean;
  row: unknown;
  columnId: string;
  /** "Edit Name", for the editor's accessible name. */
  label: string;
  /** Saves `value`; returns a validation message when it is rejected. */
  onCommit: (value: unknown, move: CommitMove) => string | null;
  onCancel: () => void;
}

export function editorKindOf(config: ColumnEditConfig, type: ColumnType): BuiltInEditor | 'custom' {
  if (typeof config.editor === 'function') return 'custom';
  if (config.editor) return config.editor;
  if (config.options || type === 'boolean') return 'select';
  return type;
}

/** Whether typing `key` on the cell starts this editor. */
export function acceptsTypedKey(kind: BuiltInEditor | 'custom', key: string): boolean {
  if (kind === 'number') return /^[0-9.,-]$/.test(key);
  if (kind === 'date') return /^[0-9]$/.test(key);
  return true;
}

function optionsOf(config: ColumnEditConfig, type: ColumnType, row: unknown): { value: unknown; label: string }[] {
  const raw: readonly EditOption[] =
    typeof config.options === 'function' ? config.options(row) : (config.options ?? (type === 'boolean' ? [true, false] : []));
  return raw.map((o) =>
    typeof o === 'object' && o !== null
      ? o
      : { value: o, label: typeof o === 'boolean' ? (o ? 'Yes' : 'No') : String(o) },
  );
}

/** `yyyy-mm-dd` in local time, for a date input. */
function dateInputValue(value: unknown): string {
  return value === undefined || value === null ? '' : (dayStringOf(value) ?? '');
}

/** A date input's value back in the shape the column's data uses. */
function fromDateInput(text: string, original: unknown): unknown {
  if (!text) return null;
  const [y, m, d] = text.split('-').map(Number);
  if (original instanceof Date) return new Date(y, m - 1, d);
  if (typeof original === 'number') return new Date(y, m - 1, d).getTime();
  // Strings keep the data's shape where it can: a full timestamp keeps its time of day.
  if (typeof original === 'string' && original.length > 10 && original[10] === 'T') return text + original.slice(10);
  return text;
}

function parseNumber(text: string): number | null | typeof NaN {
  const t = text.trim().replace(/,/g, '');
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : NaN;
}

/** The editor in a cell: one at a time, a layer over the cell's content. */
export function CellEditor(p: Props) {
  const kind = editorKindOf(p.config, p.type);
  const options = kind === 'select' || kind === 'custom' ? optionsOf(p.config, p.type, p.row) : [];
  const initialText = (): string => {
    if (kind === 'date') return p.typed ? '' : dateInputValue(p.initial);
    if (kind === 'select') {
      if (p.typed) {
        const ch = String(p.initial).toLowerCase();
        const hit = options.findIndex((o) => o.label.toLowerCase().startsWith(ch));
        return hit >= 0 ? String(hit) : '';
      }
      const at = options.findIndex((o) => Object.is(o.value, p.initial) || String(o.value) === String(p.initial));
      return at >= 0 ? String(at) : '';
    }
    return p.initial === undefined || p.initial === null ? '' : String(p.initial);
  };
  const [text, setText] = useState(initialText);
  const [custom, setCustom] = useState<unknown>(p.initial);
  const [error, setError] = useState<string | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const messageRef = useRef<HTMLDivElement>(null);
  const messageId = useId();
  const done = useRef(false);

  // The original value's shape, for the date editor's output.
  const originalRef = useRef(p.typed ? undefined : p.initial);

  const valueOf = (): { value?: unknown; error?: string } => {
    switch (kind) {
      case 'custom':
        return { value: custom };
      case 'number': {
        const n = parseNumber(text);
        return Number.isNaN(n) ? { error: 'Enter a number' } : { value: n };
      }
      case 'date':
        return { value: fromDateInput(text, originalRef.current) };
      case 'select':
        return { value: text === '' ? null : options[Number(text)]?.value };
      default:
        return { value: text };
    }
  };

  const commit = (move: CommitMove, override?: { value: unknown }) => {
    if (done.current) return;
    const parsed = override ?? valueOf();
    if ('error' in parsed && parsed.error) {
      setError(parsed.error);
      return;
    }
    const message = p.onCommit(parsed.value, move);
    if (message) setError(message);
    else done.current = true;
  };
  const cancel = () => {
    if (done.current) return;
    done.current = true;
    p.onCancel();
  };

  useLayoutEffect(() => {
    const target = focusablesIn(wrapRef.current!)[0] as HTMLInputElement | undefined;
    target?.focus({ preventScroll: true });
    if (target instanceof HTMLInputElement && target.type !== 'date') {
      if (p.typed) target.setSelectionRange(target.value.length, target.value.length);
      else target.select();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The validation message sits under the editor, in the top layer so the
  // cell never clips it.
  useLayoutEffect(() => {
    const tip = messageRef.current;
    const wrap = wrapRef.current;
    if (!tip || !wrap || !error) return;
    if (typeof tip.showPopover === 'function' && !tip.matches(':popover-open')) tip.showPopover();
    void computePosition(wrap, tip, {
      strategy: 'fixed',
      placement: 'bottom-start',
      middleware: [offset(4), flip(), shift({ padding: 8 })],
    }).then(({ x, y }) => {
      tip.style.left = `${x}px`;
      tip.style.top = `${y}px`;
    });
  }, [error]);

  // Unmounting without a commit (the row scrolled out of the rendered set is
  // kept rendered, so this means the grid closed the editor) changes nothing.
  // Mounting resets the guard, since StrictMode mounts, unmounts and mounts again.
  useEffect(() => {
    done.current = false;
    return () => {
      done.current = true;
    };
  }, []);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    // Keys never reach the grid's own key handling while editing.
    e.stopPropagation();
    if (e.defaultPrevented || e.nativeEvent.isComposing) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      cancel();
    } else if (e.key === 'Enter' && !e.altKey && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      commit(e.shiftKey ? 'up' : 'down');
    } else if (e.key === 'Tab') {
      e.preventDefault();
      commit(e.shiftKey ? 'left' : 'right');
    }
  };

  // Clicking away saves, the same as Enter but staying put.
  const onBlur = (e: React.FocusEvent<HTMLDivElement>) => {
    const next = e.relatedTarget as Node | null;
    if (next && (wrapRef.current?.contains(next) || messageRef.current?.contains(next))) return;
    commit('stay');
  };

  const changed = (value: string) => {
    setText(value);
    if (error) setError(null);
  };
  const describedBy = error ? messageId : undefined;
  const common = {
    'aria-label': p.label,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': describedBy,
    className: 'jdt-editor-input',
  } as const;

  let body: ReactNode;
  if (kind === 'custom') {
    const Editor = p.config.editor as (props: any) => ReactNode;
    body = (
      <Editor
        value={custom}
        row={p.row}
        columnId={p.columnId}
        options={options}
        error={error ?? undefined}
        onChange={(v: unknown) => {
          setCustom(v);
          if (error) setError(null);
        }}
        commit={(v?: unknown) => commit('stay', { value: v === undefined ? custom : v })}
        cancel={cancel}
      />
    );
  } else if (kind === 'select') {
    body = (
      <select {...common} value={text} onChange={(e) => changed(e.target.value)}>
        {text === '' ? <option value="">—</option> : null}
        {options.map((o, i) => (
          <option key={i} value={String(i)}>
            {o.label}
          </option>
        ))}
      </select>
    );
  } else {
    body = (
      <input
        {...common}
        type={kind === 'date' ? 'date' : 'text'}
        inputMode={kind === 'number' ? 'decimal' : undefined}
        value={text}
        onChange={(e) => changed(e.target.value)}
      />
    );
  }

  return (
    <div ref={wrapRef} className="jdt-editor" data-kind={kind} onKeyDown={onKeyDown} onBlur={onBlur}>
      {body}
      {error ? (
        <div ref={messageRef} id={messageId} popover="manual" className="jdt-editor-message" role="alert">
          {error}
        </div>
      ) : null}
    </div>
  );
}
