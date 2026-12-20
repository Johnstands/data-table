import type { ReactNode } from 'react';

/** How edits are saved: each one straight away, or held until Save. */
export type EditMode = 'immediate' | 'save-button';

/** The built-in editors. Columns get the one for their type unless they choose. */
export type BuiltInEditor = 'text' | 'number' | 'date' | 'select';

/** A choice in a select editor: a plain value, or a value with its label. */
export type EditOption = string | number | boolean | { value: unknown; label: string };

/** What the grid gives a custom editor. */
export interface CellEditorProps<TData = any, TValue = any> {
  /** The value being edited (the cell's value, or the character that started the edit). */
  value: TValue;
  row: TData;
  columnId: string;
  /** Update the editor's value without saving. */
  onChange: (value: TValue) => void;
  /** Save the editor's value (or `value`, when given) and close it. */
  commit: (value?: TValue) => void;
  /** Close without saving. */
  cancel: () => void;
  /** The validation message for the current value, if it was rejected. */
  error?: string;
  /** The column's select options, for editors that offer a list. */
  options: { value: unknown; label: string }[];
}

/** Per-column editing settings, in `meta.edit`. Build them with `editable()` for typed callbacks. */
export interface ColumnEditConfig<TData = any, TValue = any> {
  /** A built-in editor, or a component of your own. Defaults to the one for the column's type. */
  editor?: BuiltInEditor | ((props: CellEditorProps<TData, TValue>) => ReactNode);
  /** Choices for the select editor, fixed or worked out per row. */
  options?: readonly EditOption[] | ((row: TData) => readonly EditOption[]);
  /** Return a message to reject a value; it keeps the editor open with the message. */
  validate?: (value: TValue, row: TData) => string | null | undefined | void;
  /** Return `false` to lock this cell for a row, such as a paid delegate's fee. */
  canEdit?: (row: TData) => boolean;
}

/** One saved change, as the grid hands it to the app. */
export interface CellChange<TData = any> {
  rowId: string;
  columnId: string;
  /** The row's original record, before the change. */
  row: TData;
  value: unknown;
  previousValue: unknown;
}

/** A change the app could not save, with the message to show on the cell. */
export interface FailedChange {
  rowId: string;
  columnId: string;
  error: string;
}

/** What `onSaveEdits` may return: nothing when every change saved, or the ones that failed. */
export type SaveEditsResult = void | { failed?: FailedChange[] };

/**
 * Typed editing settings for one column:
 * `meta: { edit: editable<Delegate, number>({ validate: (fee) => fee < 0 ? 'No negative fees' : undefined }) }`.
 */
export function editable<TData = any, TValue = any>(config: ColumnEditConfig<TData, TValue> = {}): ColumnEditConfig<any, any> {
  return config as ColumnEditConfig<any, any>;
}
