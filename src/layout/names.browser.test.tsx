import axe from 'axe-core';
import { describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { DataTable } from '..';
import { nextFrame, people, personColumns, renderGrid, wait, type Person } from '../../test/helpers';

function Nested() {
  return (
    <div style={{ width: 900 }}>
      <DataTable<Person>
        aria-label="Registration Management"
        columns={personColumns}
        data={people(5)}
        getRowId={(r) => r.id}
        height={500}
        exportButton
        initialExpanded={{ p0: true }}
        renderDetail={() => (
          <DataTable<Person>
            aria-label="Delegates"
            columns={personColumns}
            data={people(3)}
            getRowId={(r) => r.id}
            height={200}
            exportButton
          />
        )}
      />
    </div>
  );
}

const names = (role: string) =>
  [...document.querySelectorAll<HTMLElement>(role)].map((el) => el.getAttribute('aria-label') ?? el.textContent?.trim());

describe('control names carry the grid label', () => {
  it('names each search after its grid and points it at that grid (AE36)', async () => {
    await render(<Nested />);
    await nextFrame();
    const outer = page.getByRole('searchbox', { name: 'Search Registration Management' }).element() as HTMLInputElement;
    const inner = page.getByRole('searchbox', { name: 'Search Delegates' }).element() as HTMLInputElement;
    expect(document.getElementById(outer.getAttribute('aria-controls')!)!.getAttribute('aria-label')).toBe('Registration Management');
    expect(document.getElementById(inner.getAttribute('aria-controls')!)!.getAttribute('aria-label')).toBe('Delegates');
  });

  it('gives Columns, Export CSV and Clear all unique names that start with their text', async () => {
    await render(<Nested />);
    await nextFrame();
    expect(page.getByRole('button', { name: 'Columns, Registration Management' }).element()).toBeTruthy();
    expect(page.getByRole('button', { name: 'Columns, Delegates' }).element()).toBeTruthy();
    expect(page.getByRole('button', { name: 'Export CSV, Delegates' }).element().textContent).toBe('Export CSV');
    const searches = [...document.querySelectorAll<HTMLInputElement>('.jdt-search')];
    await userEvent.type(searches[0], 'Person');
    await userEvent.keyboard('{Enter}');
    await userEvent.type(searches[1], 'Person');
    await userEvent.keyboard('{Enter}');
    await wait(50);
    expect(page.getByRole('button', { name: 'Clear all, Registration Management' }).element()).toBeTruthy();
    expect(page.getByRole('button', { name: 'Clear all, Delegates' }).element().textContent).toBe('Clear all');
    const toolbarNames = names('.jdt-toolbar button');
    expect(new Set(toolbarNames).size).toBe(toolbarNames.length);
  });

  it('names the Columns popover after the grid', async () => {
    await render(<Nested />);
    await nextFrame();
    (page.getByRole('button', { name: 'Columns, Delegates' }).element() as HTMLButtonElement).click();
    await wait(50);
    expect(page.getByRole('dialog', { name: 'Columns, Delegates' }).element()).toBeTruthy();
  });

  it('keeps 0.6 names without an aria-label', async () => {
    await renderGrid({ 'aria-label': undefined, exportButton: true });
    expect(document.querySelector('.jdt-search')!.getAttribute('aria-label')).toBe('Search all columns');
    const exportButton = [...document.querySelectorAll('.jdt-toolbar button')].find((b) => b.textContent === 'Export CSV')!;
    expect(exportButton.hasAttribute('aria-label')).toBe(false);
  });

  it('has no axe violations with two grids on the page', async () => {
    await render(<Nested />);
    await nextFrame();
    // The test page has no landmarks; `region` is about the page, not the grids.
    const result = await axe.run(document.body, { resultTypes: ['violations'], rules: { region: { enabled: false } } });
    expect(result.violations.map((v) => v.id)).toEqual([]);
  });
});
