import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { createColumnHelper } from '.';
import { columnText, header, nextFrame, renderGrid, type Person } from '../test/helpers';

const settle = async () => {
  await nextFrame();
  await nextFrame();
};

const data: Person[] = [
  { id: 'a', name: 'Cara', church: 'Hope', age: 30, gender: 'F', joined: '2026-01-01' },
  { id: 'b', name: 'Ana', church: 'Grace', age: 40, gender: 'F', joined: '2026-01-02' },
  { id: 'c', name: 'Ben', church: 'Hope', age: 20, gender: 'M', joined: '2026-01-03' },
  { id: 'd', name: 'Dan', church: 'Grace', age: 25, gender: 'M', joined: '2026-01-04' },
];

describe('sorting', () => {
  it('sorts by church then age with shift-click, then a plain click leaves one sort (AE1)', async () => {
    await renderGrid({ data });
    await userEvent.click(header('church'));
    await userEvent.keyboard('{Shift>}');
    await userEvent.click(header('age'));
    await userEvent.keyboard('{/Shift}');
    await settle();
    expect(columnText('name')).toEqual(['Dan', 'Ana', 'Ben', 'Cara']);
    expect(header('church').querySelector('.jdt-sort-index')?.textContent).toBe('1');
    expect(header('age').querySelector('.jdt-sort-index')?.textContent).toBe('2');
    expect(header('church').getAttribute('aria-sort')).toBe('ascending');
    expect(header('age').getAttribute('aria-sort')).toBe('ascending');
    const descId = header('age').getAttribute('aria-describedby')!;
    expect(document.getElementById(descId)?.textContent).toContain('sort priority 2');

    await userEvent.click(header('name'));
    await settle();
    expect(columnText('name')).toEqual(['Ana', 'Ben', 'Cara', 'Dan']);
    expect(header('church').getAttribute('aria-sort')).toBeNull();
    expect(header('name').querySelector('.jdt-sort-index')).toBeNull();
  });

  it('cycles ascending, descending, unsorted', async () => {
    await renderGrid({ data });
    await userEvent.click(header('age'));
    await settle();
    expect(columnText('age')).toEqual(['20', '25', '30', '40']);
    await userEvent.click(header('age'));
    await settle();
    expect(columnText('age')).toEqual(['40', '30', '25', '20']);
    await userEvent.click(header('age'));
    await settle();
    expect(columnText('age')).toEqual(['30', '40', '20', '25']);
    expect(header('age').getAttribute('aria-sort')).toBeNull();
  });

  it('ignores clicks on a column with sorting turned off', async () => {
    const col = createColumnHelper<Person>();
    await renderGrid({
      data,
      columns: [col.accessor('name', { header: 'Name', enableSorting: false }), col.accessor('age', { header: 'Age' })],
    });
    await userEvent.click(header('name'));
    await settle();
    expect(columnText('name')).toEqual(['Cara', 'Ana', 'Ben', 'Dan']);
    expect(header('name').querySelector('.jdt-sort')).toBeNull();
  });

  it('announces the sort in the live region', async () => {
    await renderGrid({ data });
    await userEvent.click(header('church'));
    await settle();
    expect(document.querySelector('[role="status"]')?.textContent).toBe('Sorted by Church ascending');
  });
});
