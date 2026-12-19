import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { createColumnHelper } from '.';
import { columnText, grid, header, nextFrame, people, renderGrid, scroller, wait, type Person } from '../test/helpers';

const settle = async (ms = 0) => {
  if (ms) await wait(ms);
  await nextFrame();
  await nextFrame();
};
const COMMIT = 200;

function menu(): HTMLElement | null {
  return document.querySelector('.jdt-popover');
}

async function openMenu(colId: string) {
  header(colId).focus();
  await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}');
  await settle();
  expect(menu()).not.toBeNull();
}

const ages: Person[] = [15, 16, 17, 18, 40].map((age, i) => ({
  id: `a${i}`,
  name: `P${age}`,
  church: null,
  age,
  gender: i % 2 ? 'Male' : 'Female',
  joined: '2026-01-01',
}));

describe('filtering', () => {
  it('applies two number conditions with OR, and AND leaves no rows (AE2)', async () => {
    await renderGrid({ data: ages });
    await openMenu('age');
    const [op1, op2] = menu()!.querySelectorAll('select');
    await userEvent.selectOptions(op1, 'atLeast');
    await userEvent.type(menu()!.querySelector('[aria-label="Condition 1 value"]')!, '18');
    await settle(COMMIT);
    expect(columnText('age')).toEqual(['18', '40']);
    await userEvent.click(menu()!.querySelector('button[aria-pressed="false"]')!);
    await userEvent.selectOptions(op2, 'equals');
    await userEvent.type(menu()!.querySelector('[aria-label="Condition 2 value"]')!, '15');
    await settle(COMMIT);
    expect(columnText('age')).toEqual(['15', '18', '40']);
    await userEvent.click([...menu()!.querySelectorAll('button')].find((b) => b.textContent === 'AND')!);
    await settle(COMMIT);
    expect(document.querySelector('.jdt-empty')?.textContent).toContain('No rows match');
  });

  it('applies a condition as you type, and an unfinished second condition does nothing', async () => {
    await renderGrid({ data: ages });
    await openMenu('age');
    const [op1, op2] = menu()!.querySelectorAll('select');
    await userEvent.selectOptions(op1, 'lessThan');
    await userEvent.type(menu()!.querySelector('[aria-label="Condition 1 value"]')!, '17');
    await settle(COMMIT);
    expect(columnText('age')).toEqual(['15', '16']);
    await userEvent.selectOptions(op2, 'between');
    await userEvent.type(menu()!.querySelector('[aria-label="Condition 2 from"]')!, '1');
    await settle(COMMIT);
    expect(columnText('age')).toEqual(['15', '16']);
  });

  it('filters a 2,000-value checklist by search, selects the shown values and blanks (AE3)', async () => {
    const data: Person[] = Array.from({ length: 6000 }, (_, i) => ({
      id: `c${i}`,
      name: `N${i}`,
      church: i % 3000 === 7 ? null : `${i % 2000 < 5 ? 'Kaya' : 'Church'} ${i % 2000}`,
      age: 20,
      gender: 'F',
      joined: '2026-01-01',
    }));
    await renderGrid({ data });
    await openMenu('church');
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Search values');
    await userEvent.type(document.activeElement as HTMLElement, 'kaya');
    await settle();
    const options = [...menu()!.querySelectorAll('[role="option"]')].map((o) => o.textContent);
    expect(options).toEqual(['Kaya 0', 'Kaya 1', 'Kaya 2', 'Kaya 3', 'Kaya 4']);
    await userEvent.click([...menu()!.querySelectorAll('button')].find((b) => b.textContent?.includes('Select all'))!);
    await settle();
    // 5 values × 3 rows each. 6,000 rows can take longer than one settle on a busy machine.
    await vi.waitFor(() => expect(grid().getAttribute('aria-rowcount')).toBe('16'));
    const search = menu()!.querySelector<HTMLInputElement>('input[type="search"]')!;
    await userEvent.clear(search);
    await userEvent.type(search, 'blank');
    await settle();
    await userEvent.click(menu()!.querySelector('[role="option"]')!);
    await vi.waitFor(() => expect(grid().getAttribute('aria-rowcount')).toBe('18'));
  });

  it('combines a checklist with the quick search, and Clear all removes both (AE4)', async () => {
    const data = people(200).map((p, i) => ({ ...p, name: i % 4 === 0 ? `Grace ${i}` : p.name }));
    await renderGrid({ data });
    await openMenu('gender');
    await userEvent.click([...menu()!.querySelectorAll('[role="option"]')].find((o) => o.textContent === 'Male')!);
    await userEvent.keyboard('{Escape}');
    const search = document.querySelector<HTMLInputElement>('.jdt-search')!;
    await userEvent.type(search, 'grace');
    await settle(COMMIT);
    const shown = columnText('gender');
    expect(shown.length).toBeGreaterThan(0);
    expect(new Set(shown)).toEqual(new Set(['Female']));
    // Female rows matching "grace": 50 named Grace, plus 10 more at Grace Baptist.
    expect(grid().getAttribute('aria-rowcount')).toBe(String(60 + 1));
    await userEvent.click([...document.querySelectorAll('button')].find((b) => b.textContent === 'Clear all')!);
    await settle();
    expect(search.value).toBe('');
    expect(grid().getAttribute('aria-rowcount')).toBe('201');
    expect(header('gender').querySelector('[data-filtered]')).toBeNull();
  });

  it('keeps the search cleared when Clear all is clicked before the typed search commits', async () => {
    await renderGrid({
      data: people(200),
      initialColumnFilters: [{ id: 'gender', value: { v: 1, kind: 'set', mode: 'exclude', values: ['Male'] } }],
    });
    const search = document.querySelector<HTMLInputElement>('.jdt-search')!;
    await userEvent.type(search, 'grace');
    // Clicked within the search's commit delay, before "grace" is applied.
    [...document.querySelectorAll('button')].find((b) => b.textContent === 'Clear all')!.click();
    await settle(COMMIT * 2);
    expect(search.value).toBe('');
    expect(grid().getAttribute('aria-rowcount')).toBe('201');
  });

  it('keeps every checklist click made before the filter finishes applying', async () => {
    await renderGrid({ data: ages });
    await openMenu('gender');
    const option = (text: string) =>
      [...menu()!.querySelectorAll<HTMLElement>('[role="option"]')].find((o) => o.textContent === text)!;
    // Both clicks land in the same task, before the deferred filter update commits.
    option('Female').click();
    option('Male').click();
    await settle();
    expect(grid().getAttribute('aria-rowcount')).toBe('1');
  });

  it('marks a filtered header and clears it', async () => {
    await renderGrid({ data: ages });
    await openMenu('gender');
    await userEvent.click([...menu()!.querySelectorAll('[role="option"]')].find((o) => o.textContent === 'Male')!);
    await settle();
    expect(header('gender').querySelector('.jdt-filter-button[data-filtered]')).not.toBeNull();
    await userEvent.click([...menu()!.querySelectorAll('button')].find((b) => b.textContent === 'Clear')!);
    await settle();
    expect(header('gender').querySelector('.jdt-filter-button[data-filtered]')).toBeNull();
  });

  it('is not clipped by the scroll container and follows the dark theme', async () => {
    await renderGrid({ data: ages, colorScheme: 'dark', height: 120 });
    await openMenu('church');
    const m = menu()!;
    expect(m.matches(':popover-open')).toBe(true);
    expect(m.getBoundingClientRect().bottom).toBeGreaterThan(scroller().getBoundingClientRect().bottom);
    expect(getComputedStyle(m).backgroundColor).toBe('rgb(28, 31, 37)');
  });

  it('closes with Escape and returns focus to the header cell', async () => {
    await renderGrid({ data: ages });
    await openMenu('age');
    await userEvent.keyboard('{Escape}');
    await settle();
    expect(menu()).toBeNull();
    expect(document.activeElement).toBe(header('age'));
  });

  it('focuses the first control, keeps Tab inside, and moves through the checklist with the keyboard', async () => {
    await renderGrid({ data: ages });
    await openMenu('gender');
    const first = document.activeElement;
    expect(first?.getAttribute('aria-label')).toBe('Search values');
    for (let i = 0; i < 6; i++) await userEvent.keyboard('{Tab}');
    expect(menu()!.contains(document.activeElement)).toBe(true);
    menu()!.querySelector<HTMLElement>('[role="listbox"]')!.focus();
    await userEvent.keyboard('{ArrowDown}');
    await userEvent.keyboard(' ');
    await settle();
    // Values are Female, Male: Down moves to Male, Space unticks it.
    expect(new Set(columnText('gender'))).toEqual(new Set(['Female']));
  });

  it('stays open while scrolling sideways, and Escape still returns focus', async () => {
    const col = createColumnHelper<Person>();
    const many = [
      col.accessor('name', { header: 'Name', meta: { width: 300 } }),
      ...Array.from({ length: 12 }, (_, i) => col.accessor('age', { id: `x${i}`, header: `X${i}`, meta: { width: 200 } })),
    ];
    await renderGrid({ data: ages, columns: many });
    await openMenu('name');
    scroller().scrollLeft = 2000;
    await settle();
    expect(menu()).not.toBeNull();
    menu()!.querySelector<HTMLElement>('select')!.focus();
    await userEvent.keyboard('{Escape}');
    await settle();
    expect(document.activeElement).toBe(header('name'));
  });

  it('announces the row count after a filter', async () => {
    await renderGrid({ data: ages });
    const search = document.querySelector<HTMLInputElement>('.jdt-search')!;
    await userEvent.type(search, 'P1');
    await settle(COMMIT);
    expect(document.querySelector('[role="status"]')?.textContent).toBe('4 of 5 rows shown');
  });

  it('shows no filter button when filtering is off', async () => {
    const col = createColumnHelper<Person>();
    await renderGrid({ data: ages, columns: [col.accessor('name', { header: 'Name', meta: { filter: false } })] });
    expect(header('name').querySelector('.jdt-filter-button')).toBeNull();
  });
});
