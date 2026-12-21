import axe from 'axe-core';
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { header, nextFrame, renderGrid, wait } from '../../test/helpers';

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
