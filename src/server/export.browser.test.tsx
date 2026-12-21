import { createRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import type { DataTableHandle, ServerView } from '..';
import { cell, fakeServer, people, renderGrid, wait, type Person } from '../../test/helpers';

afterEach(() => vi.restoreAllMocks());

/** Captures downloaded files' text. */
function captureDownloads() {
  const files: Blob[] = [];
  vi.spyOn(URL, 'createObjectURL').mockImplementation((b) => {
    files.push(b as Blob);
    return 'blob:test';
  });
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  return {
    files,
    text: async (i = 0) => (await files[i]!.text()).replace(/^﻿/, ''),
  };
}
const exportButton = () =>
  [...document.querySelectorAll<HTMLButtonElement>('.jdt-toolbar button')].find((b) => b.textContent!.includes('Export CSV'))!;
const statusNote = () => document.querySelector<HTMLElement>('.jdt-export-status');
const noteButton = (text: string) => [...(statusNote()?.querySelectorAll('button') ?? [])].find((b) => b.textContent === text)!;
const lines = (csv: string) => csv.split('\r\n');
const hope = [{ id: 'church', value: { v: 1, kind: 'set', mode: 'include', values: ['Hope Chapel'] } }] as any;

describe('server mode: CSV export', () => {
  it('exports every row of a filtered 12,000-row view in sort order, with progress (AE21)', async () => {
    const downloads = captureDownloads();
    const server = fakeServer(people(60_000), { delay: 5 });
    await renderGrid({
      data: undefined,
      fetchRows: server.fetchRows,
      exportButton: true,
      initialColumnFilters: hope,
      initialSorting: [{ id: 'age', desc: true }],
    });
    await expect.poll(() => cell('p2', 'name') ?? cell('p7', 'name') ?? document.querySelector('.jdt-row')).not.toBeNull();
    const seen: string[] = [];
    const observer = new MutationObserver(() => {
      const t = statusNote()?.textContent;
      if (t) seen.push(t);
    });
    observer.observe(document.body, { subtree: true, childList: true, characterData: true });
    exportButton().click();
    await expect.poll(() => downloads.files.length, { timeout: 10_000 }).toBe(1);
    observer.disconnect();
    const all = lines(await downloads.text());
    expect(all).toHaveLength(12_001);
    expect(all.slice(1).every((l) => l.split(',')[1] === 'Hope Chapel')).toBe(true);
    const ages = all.slice(1).map((l) => Number(l.split(',')[2]));
    expect(ages).toEqual([...ages].sort((a, b) => b - a));
    expect(seen.some((t) => /Exporting [\d,]+ of 12,000 rows/.test(t))).toBe(true);
    const exportCalls = server.calls.filter((c) => c.view.pageSize === 500);
    expect(exportCalls).toHaveLength(24);
    expect(statusNote()).toBeNull();
  });

  it('cancels midway: no file, and the remaining requests are aborted', async () => {
    const downloads = captureDownloads();
    const server = fakeServer(people(20_000), { delay: 20 });
    await renderGrid({ data: undefined, fetchRows: server.fetchRows, exportButton: true });
    await expect.poll(() => cell('p0', 'name')).not.toBeNull();
    exportButton().click();
    await expect.poll(() => server.calls.filter((c) => c.view.pageSize === 500).length).toBeGreaterThan(2);
    noteButton('Cancel').click();
    await wait(80);
    const exportCalls = server.calls.filter((c) => c.view.pageSize === 500);
    expect(exportCalls.at(-1)!.signal.aborted).toBe(true);
    expect(exportCalls.length).toBeLessThan(40);
    await wait(200);
    expect(downloads.files).toHaveLength(0);
    expect(statusNote()).toBeNull();
    expect(document.activeElement).toBe(exportButton());
  });

  it('stops at the limit and says how many rows were left out', async () => {
    const downloads = captureDownloads();
    const server = fakeServer(people(2_500));
    await renderGrid({ data: undefined, fetchRows: server.fetchRows, exportButton: true, exportLimit: 1_200 });
    await expect.poll(() => cell('p0', 'name')).not.toBeNull();
    exportButton().click();
    await expect.poll(() => downloads.files.length).toBe(1);
    expect(lines(await downloads.text())).toHaveLength(1_201);
    expect(statusNote()!.textContent).toContain('Exported the first 1,200 of 2,500 rows');
    noteButton('×').click();
    await wait(10);
    expect(statusNote()).toBeNull();
  });

  it('writes selected rows from several pages, and every matching row minus the excluded', async () => {
    const server = fakeServer(people(1_200));
    const ref = createRef<DataTableHandle<Person>>();
    const screen = await renderGrid({
      data: undefined,
      fetchRows: server.fetchRows,
      selectionMode: 'multiple',
      initialRowSelection: { p1: true, p120: true, p1100: true },
      ...({ ref } as object),
    });
    await expect.poll(() => cell('p0', 'name')).not.toBeNull();
    const picked = await ref.current!.getCsv({ rows: 'selected' });
    expect(lines(picked.csv).slice(1).map((l) => l.split(',')[0])).toEqual(['Person 1', 'Person 120', 'Person 1100']);
    await screen.unmount();
    const ref2 = createRef<DataTableHandle<Person>>();
    await renderGrid({
      data: undefined,
      fetchRows: server.fetchRows,
      selectionMode: 'multiple',
      initialColumnFilters: hope,
      initialSelectAllMatching: { view: { columnFilters: hope, globalFilter: '' }, excluded: ['p2', 'p7'] },
      ...({ ref: ref2 } as object),
    });
    await expect.poll(() => cell('p12', 'name')).not.toBeNull();
    const all = await ref2.current!.getCsv({ rows: 'selected' });
    expect(all.rowCount).toBe(238);
    expect(all.csv).not.toContain('Person 2,');
    expect(all.csv).toContain('Person 12,');
  });

  it('shows the app error with Retry when a page fails, and writes no file', async () => {
    const downloads = captureDownloads();
    const rows = people(2_000);
    const base = fakeServer(rows);
    let failAt: number | null = 2;
    const fetchRows = (view: ServerView, ctx: { signal: AbortSignal }) =>
      view.pageSize === 500 && view.pageIndex === failAt ? Promise.reject(new Error('Timeout on page 3')) : base.fetchRows(view, ctx);
    await renderGrid({ data: undefined, fetchRows, exportButton: true });
    await expect.poll(() => cell('p0', 'name')).not.toBeNull();
    exportButton().click();
    await expect.poll(() => statusNote()?.querySelector('[role="alert"]')?.textContent).toBe('Timeout on page 3');
    expect(downloads.files).toHaveLength(0);
    failAt = null;
    noteButton('Retry').click();
    await expect.poll(() => downloads.files.length).toBe(1);
    expect(lines(await downloads.text())).toHaveLength(2_001);
  });

  it('stops with an error when a page comes back short before the total', async () => {
    const downloads = captureDownloads();
    const base = fakeServer(people(2_000));
    const fetchRows = async (view: ServerView, ctx: { signal: AbortSignal }) => {
      const page = await base.fetchRows(view, ctx);
      return view.pageSize === 500 && view.pageIndex === 1 ? { ...page, rows: page.rows.slice(0, 400) } : page;
    };
    await renderGrid({ data: undefined, fetchRows, exportButton: true });
    await expect.poll(() => cell('p0', 'name')).not.toBeNull();
    exportButton().click();
    await expect.poll(() => statusNote()?.textContent ?? '').toContain('fewer rows than expected');
    expect(downloads.files).toHaveLength(0);
  });

  it('shows no Export button for a grid the app fetches for itself', async () => {
    await renderGrid({ data: people(50), rowCount: 500, exportButton: true });
    await wait(20);
    expect(exportButton()).toBeUndefined();
  });

  it('exports the loaded page without fetching for rows: "page"', async () => {
    const server = fakeServer(people(500));
    const ref = createRef<DataTableHandle<Person>>();
    await renderGrid({ data: undefined, fetchRows: server.fetchRows, ...({ ref } as object) });
    await expect.poll(() => cell('p0', 'name')).not.toBeNull();
    const before = server.calls.length;
    const { rowCount, rowsLeftOut } = await ref.current!.getCsv({ rows: 'page' });
    expect(rowCount).toBe(50);
    expect(rowsLeftOut).toBe(0);
    expect(server.calls.length).toBe(before);
    void userEvent;
  });

  it('sends export requests the same typed filters the page requests carry', async () => {
    const server = fakeServer(people(2_000));
    const ref = createRef<DataTableHandle<Person>>();
    await renderGrid({ data: undefined, fetchRows: server.fetchRows, initialColumnFilters: hope, ...({ ref } as object) });
    await expect.poll(() => server.calls.length).toBeGreaterThan(0);
    const pageFilters = server.calls[0]!.view.columnFilters;
    expect((pageFilters[0]!.value as any).type).toBe('text');
    await ref.current!.getCsv();
    const exportCalls = server.calls.filter((c) => c.view.pageSize === 500);
    expect(exportCalls.length).toBeGreaterThan(0);
    for (const c of exportCalls) expect(c.view.columnFilters).toEqual(pageFilters);
  });

  it('exports every row for rows: "all", ignoring filters, search and sort', async () => {
    const server = fakeServer(people(1_200));
    const ref = createRef<DataTableHandle<Person>>();
    await renderGrid({
      data: undefined,
      fetchRows: server.fetchRows,
      initialColumnFilters: hope,
      initialSorting: [{ id: 'age', desc: true }],
      ...({ ref } as object),
    });
    await expect.poll(() => server.calls.length).toBeGreaterThan(0);
    const { rowCount } = await ref.current!.getCsv({ rows: 'all' });
    expect(rowCount).toBe(1_200);
    for (const c of server.calls.filter((call) => call.view.pageSize === 500)) {
      expect(c.view.columnFilters).toEqual([]);
      expect(c.view.globalFilter).toBe('');
      expect(c.view.sorting).toEqual([]);
    }
  });

  it('stops a selected export at the limit when selected rows are outside the view', async () => {
    const server = fakeServer(people(20_000));
    const ref = createRef<DataTableHandle<Person>>();
    await renderGrid({
      data: undefined,
      fetchRows: server.fetchRows,
      selectionMode: 'multiple',
      initialRowSelection: { p0: true, 'no-longer-here': true },
      exportLimit: 1_000,
      ...({ ref } as object),
    });
    await expect.poll(() => server.calls.length).toBeGreaterThan(0);
    const result = await ref.current!.getCsv({ rows: 'selected' });
    expect(result.rowCount).toBe(1);
    expect(server.calls.filter((c) => c.view.pageSize === 500)).toHaveLength(2);
  });
});
