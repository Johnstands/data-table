/** Column id of a row's details panel in the focus model. Not a real column. */
export const PANEL_COLUMN_ID = '__panel';

/** Which part of a row with an open panel to bring into view. */
export type ScrollPart = 'row' | 'panel';

/** Whether `target` belongs to `grid` itself, not to a grid nested in one of its panels. */
export function ownedBy(target: EventTarget | null, grid: Element | null): boolean {
  return !!grid && (target as Element | null)?.closest?.('[role="grid"]') === grid;
}

/** The panel cell of `grid` that holds `target`, or null when `target` isn't in one of its panels. */
export function ownPanelOf(target: EventTarget | null, grid: Element): HTMLElement | null {
  let el = (target as Element | null)?.closest?.<HTMLElement>('[data-jdt-panel]') ?? null;
  while (el && el.closest('[role="grid"]') !== grid) {
    el = el.parentElement?.closest<HTMLElement>('[data-jdt-panel]') ?? null;
  }
  return el;
}
