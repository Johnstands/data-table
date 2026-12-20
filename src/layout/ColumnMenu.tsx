import type { KeyboardEvent } from 'react';

export type ColumnAction =
  | 'sortAsc'
  | 'sortDesc'
  | 'clearSort'
  | 'pinStart'
  | 'pinEnd'
  | 'unpin'
  | 'moveLeft'
  | 'moveRight'
  | 'wider'
  | 'narrower'
  | 'autosize'
  | 'hide'
  | 'reset';

export interface ColumnMenuState {
  canSort: boolean;
  sorted: false | 'asc' | 'desc';
  canPin: boolean;
  pinned: false | 'start' | 'end';
  canMoveLeft: boolean;
  canMoveRight: boolean;
  canResize: boolean;
  canHide: boolean;
}

interface Item {
  action: ColumnAction;
  label: string;
}

/** The actions on offer for a column, grouped; empty groups are left out. */
function groupsFor(s: ColumnMenuState): Item[][] {
  const sort: Item[] = [];
  if (s.canSort) {
    if (s.sorted !== 'asc') sort.push({ action: 'sortAsc', label: 'Sort ascending' });
    if (s.sorted !== 'desc') sort.push({ action: 'sortDesc', label: 'Sort descending' });
    if (s.sorted) sort.push({ action: 'clearSort', label: 'Clear sort' });
  }
  const pin: Item[] = [];
  if (s.canPin) {
    if (s.pinned !== 'start') pin.push({ action: 'pinStart', label: 'Pin to left' });
    if (s.pinned !== 'end') pin.push({ action: 'pinEnd', label: 'Pin to right' });
    if (s.pinned) pin.push({ action: 'unpin', label: 'Unpin' });
  }
  const move: Item[] = [];
  if (s.canMoveLeft) move.push({ action: 'moveLeft', label: 'Move left' });
  if (s.canMoveRight) move.push({ action: 'moveRight', label: 'Move right' });
  const size: Item[] = s.canResize
    ? [
        { action: 'wider', label: 'Wider' },
        { action: 'narrower', label: 'Narrower' },
        { action: 'autosize', label: 'Autosize' },
      ]
    : [];
  const rest: Item[] = [];
  if (s.canHide) rest.push({ action: 'hide', label: 'Hide column' });
  rest.push({ action: 'reset', label: 'Reset columns' });
  return [sort, pin, move, size, rest].filter((g) => g.length);
}

/** Arrow keys, Home and End move between a menu's items. */
export function onMenuKeys(event: KeyboardEvent<HTMLDivElement>) {
  const items = [...event.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]')];
  const at = items.indexOf(document.activeElement as HTMLElement);
  let next = -1;
  if (event.key === 'ArrowDown') next = (at + 1) % items.length;
  else if (event.key === 'ArrowUp') next = (at - 1 + items.length) % items.length;
  else if (event.key === 'Home') next = 0;
  else if (event.key === 'End') next = items.length - 1;
  if (next < 0) return;
  event.preventDefault();
  items[next].focus();
}

/** The ⋮ menu for one column. Each action reports back; the grid applies it. */
export function ColumnMenu({ label, state, onAction }: { label: string; state: ColumnMenuState; onAction: (a: ColumnAction) => void }) {
  const groups = groupsFor(state);
  return (
    <div role="menu" aria-label={`${label} column`} className="jdt-menu" onKeyDown={onMenuKeys}>
      {groups.map((group, g) => (
        <div key={g} role="group" className="jdt-menu-group">
          {group.map((item) => (
            <button
              key={item.action}
              type="button"
              role="menuitem"
              className="jdt-menu-item"
              tabIndex={-1}
              onClick={() => onAction(item.action)}
            >
              {item.label}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}
