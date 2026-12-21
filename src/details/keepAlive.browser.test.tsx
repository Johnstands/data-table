import { useEffect, useState } from 'react';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-react';
import { DataTable } from '..';
import { people, personColumns, wait, type Person } from '../../test/helpers';
import '../styles/styles.css';

// Row details keep recently seen panels mounted but hidden (KTD3). This
// checks the hiding technique keeps a nested grid's state: its sort, its
// scroll position and the component itself.
let mounts = 0;
function Nested() {
  useEffect(() => {
    mounts++;
  }, []);
  return (
    <DataTable<Person>
      aria-label="Nested"
      columns={personColumns}
      data={people(500)}
      getRowId={(r) => r.id}
      height={300}
    />
  );
}

function Host() {
  const [hidden, setHidden] = useState(false);
  return (
    <div style={{ width: 900 }}>
      <button type="button" onClick={() => setHidden((h) => !h)}>
        toggle
      </button>
      <div
        data-testid="host"
        style={
          hidden
            ? { contentVisibility: 'hidden', visibility: 'hidden', position: 'absolute', height: 0, overflow: 'hidden' }
            : undefined
        }
      >
        <Nested />
      </div>
    </div>
  );
}

describe('hidden panels', () => {
  it('keep a nested grid sorted, scrolled and mounted', async () => {
    mounts = 0;
    await render(<Host />);
    const scroller = () => document.querySelector<HTMLElement>('[data-testid="host"] .jdt-scroll')!;
    (document.querySelector('[data-col-id="name"][data-header="true"]') as HTMLElement).click();
    await wait(50);
    scroller().scrollTop = 200 * 36;
    await wait(80);
    const before = scroller().scrollTop;
    const sort = document.querySelector('[data-col-id="name"][data-header="true"]')!.getAttribute('aria-sort');
    expect(before).toBeGreaterThan(0);
    expect(sort).not.toBe('none');

    const toggle = document.querySelector('button')!;
    toggle.click();
    await wait(80);
    toggle.click();
    await wait(80);

    expect(mounts).toBe(1);
    expect(scroller().scrollTop).toBe(before);
    expect(document.querySelector('[data-col-id="name"][data-header="true"]')!.getAttribute('aria-sort')).toBe(sort);
  });
});
