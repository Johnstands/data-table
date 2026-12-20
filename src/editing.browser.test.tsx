import type { ColumnDef } from '@tanstack/react-table';
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { createColumnHelper, editable, type CellEditorProps, type DataTableFeatures } from '.';
import { cell, columnText, header, people, renderGrid, wait, type Person } from '../test/helpers';

const col = createColumnHelper<Person>();
const editColumns: ColumnDef<DataTableFeatures, Person, any>[] = [
  col.accessor('name', {
    header: 'Name',
    meta: { edit: editable<Person, string>({ validate: (v) => (v.trim() ? undefined : 'Name is required') }) },
  }),
  col.accessor('church', {
    header: 'Church',
    meta: { filter: 'checklist', edit: editable({ options: ['Grace Baptist', 'Hope Chapel', 'Antioch'] }) },
  }),
  col.accessor('age', {
    header: 'Age',
    meta: { edit: editable<Person, number>({ canEdit: (r) => r.id !== 'p2' }) },
  }),
  col.accessor('gender', { header: 'Gender' }),
  col.accessor('joined', { header: 'Joined', meta: { type: 'date', edit: editable() } }),
];

const editor = () => document.querySelector<HTMLInputElement | HTMLSelectElement>('.jdt-editor-input');
const text = (rowId: string, colId: string) => cell(rowId, colId)!.querySelector('.jdt-text')?.textContent ?? '';
const focusCell = async (rowId: string, colId: string) => {
  cell(rowId, colId)!.focus();
  await wait(10);
};
const toolbar = () => document.querySelector('.jdt-toolbar')!.textContent ?? '';

describe('cell editing', () => {
  it('has no editing unless editMode is set', async () => {
    await renderGrid({ columns: editColumns });
    await focusCell('p0', 'name');
    await userEvent.keyboard('{F2}');
    expect(editor()).toBeNull();
    expect(cell('p0', 'name')!.hasAttribute('data-editable')).toBe(false);
  });

  it('marks editable cells only, and respects canEdit per row', async () => {
    await renderGrid({ columns: editColumns, editMode: 'immediate' });
    expect(cell('p0', 'name')!.hasAttribute('data-editable')).toBe(true);
    expect(cell('p0', 'gender')!.hasAttribute('data-editable')).toBe(false);
    expect(cell('p1', 'age')!.hasAttribute('data-editable')).toBe(true);
    expect(cell('p2', 'age')!.hasAttribute('data-editable')).toBe(false);
  });

  it('Covers AE1: edits with Enter, saves right away, and moves down', async () => {
    const onCellEdit = vi.fn(async () => {});
    await renderGrid({ columns: editColumns, editMode: 'immediate', onCellEdit });
    await focusCell('p0', 'name');
    await userEvent.keyboard('{Enter}');
    expect(editor()!.value).toBe('Person 0');
    await userEvent.keyboard('{Control>}a{/Control}Ana Cruz{Enter}');
    await wait(30);
    expect(editor()).toBeNull();
    expect(text('p0', 'name')).toBe('Ana Cruz');
    expect(onCellEdit).toHaveBeenCalledTimes(1);
    expect(onCellEdit).toHaveBeenCalledWith(
      expect.objectContaining({ rowId: 'p0', columnId: 'name', value: 'Ana Cruz', previousValue: 'Person 0' }),
    );
    expect(document.activeElement).toBe(cell('p1', 'name'));
  });

  it('starts fresh from a typed character, and Tab saves and moves right', async () => {
    const onCellEdit = vi.fn();
    await renderGrid({ columns: editColumns, editMode: 'immediate', onCellEdit });
    await focusCell('p3', 'name');
    await userEvent.keyboard('Z');
    expect(editor()!.value).toBe('Z');
    await userEvent.keyboard('oe{Tab}');
    await wait(20);
    expect(text('p3', 'name')).toBe('Zoe');
    expect(document.activeElement).toBe(cell('p3', 'church'));
  });

  it('Escape cancels without saving and returns focus to the cell', async () => {
    const onCellEdit = vi.fn();
    await renderGrid({ columns: editColumns, editMode: 'immediate', onCellEdit });
    await focusCell('p0', 'name');
    await userEvent.keyboard('Q{Escape}');
    await wait(20);
    expect(editor()).toBeNull();
    expect(text('p0', 'name')).toBe('Person 0');
    expect(onCellEdit).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(cell('p0', 'name'));
  });

  it('Space keeps selecting rows instead of editing', async () => {
    await renderGrid({ columns: editColumns, editMode: 'immediate', selectionMode: 'multiple' });
    await focusCell('p0', 'name');
    await userEvent.keyboard(' ');
    await wait(20);
    expect(editor()).toBeNull();
    expect(cell('p0', 'name')!.closest('[role="row"]')!.getAttribute('aria-selected')).toBe('true');
  });

  it('keeps a rejected value in the editor with its message', async () => {
    const onCellEdit = vi.fn();
    await renderGrid({ columns: editColumns, editMode: 'immediate', onCellEdit });
    await focusCell('p0', 'name');
    await userEvent.keyboard('{F2}{Control>}a{/Control}{Backspace}{Enter}');
    await wait(20);
    expect(editor()).not.toBeNull();
    expect(editor()!.getAttribute('aria-invalid')).toBe('true');
    const message = document.getElementById(editor()!.getAttribute('aria-describedby')!);
    expect(message?.textContent).toBe('Name is required');
    expect(onCellEdit).not.toHaveBeenCalled();
  });

  it('only number keys start a number editor, and it parses the value', async () => {
    const onCellEdit = vi.fn();
    await renderGrid({ columns: editColumns, editMode: 'immediate', onCellEdit });
    await focusCell('p0', 'age');
    await userEvent.keyboard('x');
    expect(editor()).toBeNull();
    await userEvent.keyboard('42{Enter}');
    await wait(20);
    expect(onCellEdit).toHaveBeenCalledWith(expect.objectContaining({ columnId: 'age', value: 42 }));
    expect(text('p0', 'age')).toBe('42');
  });

  it('edits with a select list of options', async () => {
    const onCellEdit = vi.fn();
    await renderGrid({ columns: editColumns, editMode: 'immediate', onCellEdit });
    await focusCell('p0', 'church');
    await userEvent.keyboard('{F2}');
    const select = editor() as HTMLSelectElement;
    expect(select.tagName).toBe('SELECT');
    await userEvent.selectOptions(select, 'Antioch');
    await userEvent.keyboard('{Enter}');
    await wait(20);
    expect(onCellEdit).toHaveBeenCalledWith(expect.objectContaining({ columnId: 'church', value: 'Antioch' }));
  });

  it('edits a date and keeps the data\'s string shape', async () => {
    const onCellEdit = vi.fn();
    await renderGrid({ columns: editColumns, editMode: 'immediate', onCellEdit });
    await focusCell('p0', 'joined');
    await userEvent.keyboard('{F2}');
    const input = editor() as HTMLInputElement;
    expect(input.type).toBe('date');
    expect(input.value).toBe('2026-01-01');
    await userEvent.fill(input, '2026-03-15');
    await userEvent.keyboard('{Enter}');
    await wait(20);
    expect(onCellEdit).toHaveBeenCalledWith(expect.objectContaining({ columnId: 'joined', value: '2026-03-15' }));
  });

  it('double-click opens the editor, and clicking away saves', async () => {
    const onCellEdit = vi.fn();
    await renderGrid({ columns: editColumns, editMode: 'immediate', onCellEdit });
    await userEvent.dblClick(cell('p1', 'name')!);
    expect(editor()).not.toBeNull();
    await userEvent.keyboard('{Control>}a{/Control}Ben');
    await userEvent.click(header('gender'));
    await wait(20);
    expect(editor()).toBeNull();
    expect(onCellEdit).toHaveBeenCalledWith(expect.objectContaining({ rowId: 'p1', value: 'Ben' }));
  });

  it('Covers AE3: keeps a failed edit with its message and retries it', async () => {
    let fail = true;
    const onCellEdit = vi.fn(async () => {
      if (fail) throw new Error('Network down');
    });
    await renderGrid({ columns: editColumns, editMode: 'immediate', onCellEdit });
    await focusCell('p0', 'name');
    await userEvent.keyboard('Xena{Enter}');
    await wait(50);
    const c = cell('p0', 'name')!;
    expect(c.dataset.editStatus).toBe('failed');
    expect(c.dataset.editError).toBe('Network down');
    expect(text('p0', 'name')).toBe('Xena');
    expect(c.textContent).toContain('not saved: Network down');
    fail = false;
    await focusCell('p0', 'name');
    await userEvent.keyboard('{Enter}{Enter}');
    await wait(50);
    expect(onCellEdit).toHaveBeenCalledTimes(2);
    expect(cell('p0', 'name')!.dataset.editStatus).toBeUndefined();
  });

  it('shows a saving mark until the save finishes, and a saving cell cannot be edited', async () => {
    let finish!: () => void;
    const onCellEdit = vi.fn(() => new Promise<void>((r) => (finish = r)));
    await renderGrid({ columns: editColumns, editMode: 'immediate', onCellEdit });
    await focusCell('p0', 'name');
    await userEvent.keyboard('Yan{Enter}');
    await wait(20);
    expect(cell('p0', 'name')!.dataset.editStatus).toBe('saving');
    await focusCell('p0', 'name');
    await userEvent.keyboard('{F2}');
    expect(editor()).toBeNull();
    finish();
    await wait(30);
    expect(cell('p0', 'name')!.dataset.editStatus).toBeUndefined();
    expect(text('p0', 'name')).toBe('Yan');
  });

  it('Covers AE2: holds edits until Save, then saves them together', async () => {
    const onSaveEdits = vi.fn(async () => {});
    await renderGrid({ columns: editColumns, editMode: 'save-button', onSaveEdits });
    expect(toolbar()).not.toContain('unsaved');
    await focusCell('p0', 'name');
    await userEvent.keyboard('Al{Enter}');
    await focusCell('p1', 'age');
    await userEvent.keyboard('33{Enter}');
    await wait(20);
    expect(cell('p0', 'name')!.dataset.editStatus).toBe('held');
    expect(toolbar()).toContain('2 unsaved changes');
    expect(onSaveEdits).not.toHaveBeenCalled();
    await userEvent.click(document.querySelector<HTMLElement>('.jdt-edit-bar [data-variant="primary"]')!);
    await wait(30);
    expect(onSaveEdits).toHaveBeenCalledTimes(1);
    const changes = (onSaveEdits.mock.calls[0] as any)[0];
    expect(changes.map((c: any) => [c.rowId, c.columnId, c.value]).sort()).toEqual([
      ['p0', 'name', 'Al'],
      ['p1', 'age', 33],
    ]);
    expect(toolbar()).not.toContain('unsaved');
    expect(cell('p0', 'name')!.dataset.editStatus).toBeUndefined();
  });

  it('marks only the changes the app reports as failed', async () => {
    const onSaveEdits = vi.fn(async () => ({ failed: [{ rowId: 'p1', columnId: 'age', error: 'Too old' }] }));
    await renderGrid({ columns: editColumns, editMode: 'save-button', onSaveEdits });
    await focusCell('p0', 'name');
    await userEvent.keyboard('Al{Enter}');
    await focusCell('p1', 'age');
    await userEvent.keyboard('99{Enter}');
    await userEvent.click(document.querySelector<HTMLElement>('.jdt-edit-bar [data-variant="primary"]')!);
    await wait(30);
    expect(cell('p0', 'name')!.dataset.editStatus).toBeUndefined();
    expect(cell('p1', 'age')!.dataset.editStatus).toBe('failed');
    expect(toolbar()).toContain('1 unsaved change');
  });

  it('Discard asks first, then restores the old values', async () => {
    await renderGrid({ columns: editColumns, editMode: 'save-button', onSaveEdits: vi.fn() });
    await focusCell('p0', 'name');
    await userEvent.keyboard('Al{Enter}');
    await wait(20);
    const discard = [...document.querySelectorAll<HTMLButtonElement>('.jdt-edit-bar button')].find((b) => b.textContent === 'Discard')!;
    await userEvent.click(discard);
    const dialog = document.querySelector('.jdt-confirm')!;
    expect(dialog.textContent).toContain('Discard 1 unsaved change?');
    await userEvent.click([...dialog.querySelectorAll('button')].find((b) => b.textContent === 'Keep editing')!);
    await wait(20);
    expect(text('p0', 'name')).toBe('Al');
    await userEvent.click(discard);
    await userEvent.click([...document.querySelectorAll<HTMLButtonElement>('.jdt-confirm button')].find((b) => b.textContent === 'Discard')!);
    await wait(20);
    expect(text('p0', 'name')).toBe('Person 0');
    expect(toolbar()).not.toContain('unsaved');
  });

  it('hides the edit toolbar when editToolbar is false, and the ref saves and discards', async () => {
    const onSaveEdits = vi.fn();
    const ref = { current: null as any };
    await renderGrid({ columns: editColumns, editMode: 'save-button', onSaveEdits, editToolbar: false, ref } as any);
    await focusCell('p0', 'name');
    await userEvent.keyboard('Al{Enter}');
    await wait(20);
    expect(document.querySelector('.jdt-edit-bar')).toBeNull();
    await ref.current.saveEdits();
    expect(onSaveEdits).toHaveBeenCalledTimes(1);
    await focusCell('p1', 'name');
    await userEvent.keyboard('Bo{Enter}');
    await wait(20);
    ref.current.discardEdits();
    await wait(20);
    expect(text('p1', 'name')).toBe('Person 1');
  });

  it('Covers AE4: an edited row stays in place until the next sort', async () => {
    await renderGrid({ columns: editColumns, editMode: 'save-button', initialSorting: [{ id: 'name', desc: false }] });
    const before = columnText('name').slice(0, 3);
    await focusCell('p0', 'name');
    await userEvent.keyboard('Zz{Enter}');
    await wait(20);
    // The cell's text includes its hidden "unsaved" note for screen readers.
    expect(columnText('name').slice(0, 3)).toEqual(['Zz, unsaved', ...before.slice(1)]);
    await userEvent.click(header('name'));
    await wait(30);
    // Now sorted Z to A for real: the edit comes first, then the highest name.
    expect(columnText('name').slice(0, 2)).toEqual(['Zz, unsaved', 'Person 99']);
  });

  it('gives a custom editor the value, options and commit', async () => {
    function Stepper({ value, commit, onChange }: CellEditorProps<Person, number>) {
      return (
        <div>
          <span>{value}</span>
          <button type="button" onClick={() => onChange(value + 1)}>
            more
          </button>
          <button type="button" onClick={() => commit()}>
            done
          </button>
        </div>
      );
    }
    const columns = [col.accessor('age', { header: 'Age', meta: { edit: editable<Person, number>({ editor: Stepper }) } })];
    const onCellEdit = vi.fn();
    await renderGrid({ columns, editMode: 'immediate', onCellEdit, data: people(5) });
    await focusCell('p0', 'age');
    await userEvent.keyboard('{F2}');
    const buttons = [...document.querySelectorAll<HTMLButtonElement>('.jdt-editor button')];
    await userEvent.click(buttons[0]);
    await userEvent.click(buttons[1]);
    await wait(20);
    expect(onCellEdit).toHaveBeenCalledWith(expect.objectContaining({ columnId: 'age', value: 11 }));
  });

  it('on a cell with its own buttons, Enter enters the controls and F2 edits', async () => {
    const columns = [
      col.accessor('name', {
        header: 'Name',
        cell: (c) => (
          <span>
            {c.getValue()} <button type="button">Open</button>
          </span>
        ),
        meta: { edit: editable() },
      }),
    ];
    await renderGrid({ columns, editMode: 'immediate', data: people(5) });
    await focusCell('p0', 'name');
    await userEvent.keyboard('{Enter}');
    expect(document.activeElement?.textContent).toBe('Open');
    await userEvent.keyboard('{Escape}{F2}');
    expect(editor()).not.toBeNull();
  });
});
