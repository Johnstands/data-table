import axe from 'axe-core';
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { fakeServer, header, nextFrame, people, renderGrid, wait } from '../../test/helpers';

async function violations() {
  const root = document.querySelector('.jdt-root') as HTMLElement;
  const result = await axe.run(root, { resultTypes: ['violations'] });
  return result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
}

describe('accessibility', () => {
  for (const colorScheme of ['light', 'dark'] as const) {
    it(`has no axe violations in the ${colorScheme} theme, with a filter menu open`, async () => {
      await renderGrid({ colorScheme });
      await nextFrame();
      expect(await violations()).toEqual([]);
      header('age').focus();
      await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}');
      await wait(50);
      expect(await violations()).toEqual([]);
      await userEvent.keyboard('{Escape}');
      header('church').focus();
      await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}');
      await wait(50);
      expect(await violations()).toEqual([]);
    });
  }
});

describe('accessibility without the column menu', () => {
  it('has no axe violations with columnMenu={false}, with a filter menu open', async () => {
    await renderGrid({ columnMenu: false, selectionMode: 'multiple' });
    await nextFrame();
    expect(await violations()).toEqual([]);
    header('church').focus();
    await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}');
    await wait(50);
    expect(await violations()).toEqual([]);
  });
});

describe('accessibility with row details', () => {
  it('has no axe violations with panels open', async () => {
    await renderGrid({
      renderDetail: (r) => <button type="button">Action for {r.name}</button>,
      initialExpanded: { p0: true, p2: true },
      selectionMode: 'multiple',
    });
    await wait(60);
    expect(await violations()).toEqual([]);
  });
});

describe('accessibility in server mode', () => {
  it('has no axe violations while loading, with an error, and with placeholders', async () => {
    const server = fakeServer(people(300), { manual: true });
    await renderGrid({ data: undefined, fetchRows: server.fetchRows, selectionMode: 'multiple' });
    expect(await violations()).toEqual([]);
    server.calls[0]!.resolve();
    await wait(20);
    server.fail('Could not load rows');
    document.querySelector<HTMLButtonElement>('.jdt-pager [aria-label="Next page"]')!.click();
    await wait(10);
    expect(await violations()).toEqual([]);
    server.calls[1]!.resolve();
    await wait(20);
    expect(await violations()).toEqual([]);
  });
});
