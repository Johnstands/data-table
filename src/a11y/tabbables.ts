const TABBABLE = [
  'a[href]',
  'area[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'iframe',
  'audio[controls]',
  'video[controls]',
  '[contenteditable]:not([contenteditable="false"])',
  '[tabindex]',
].join(',');

function isVisible(el: HTMLElement): boolean {
  return el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
}

/** Elements inside `container` that can take keyboard focus, in document order. */
export function focusablesIn(container: Element): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(TABBABLE)).filter(
    (el) => !el.closest('[inert]') && isVisible(el) && el.tabIndex >= -1,
  );
}

/**
 * Moves focus to the next (or previous) Tab stop outside `region`, so the
 * whole grid is one Tab stop no matter what controls its cells contain.
 */
export function focusOutside(start: Element, direction: 'next' | 'previous'): void {
  // A grid nested in a row details panel is part of the grid around it, so
  // leave the outermost one rather than landing in a sibling panel.
  let region = start;
  for (let up = region.parentElement?.closest('[role="grid"]'); up; up = up.parentElement?.closest('[role="grid"]')) region = up;
  const all = Array.from(document.querySelectorAll<HTMLElement>(TABBABLE)).filter(
    (el) => el.tabIndex >= 0 && !region.contains(el) && !el.closest('[inert]') && isVisible(el),
  );
  const target =
    direction === 'next'
      ? all.find((el) => region.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)
      : all.reverse().find((el) => region.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_PRECEDING);
  if (target) target.focus();
  else (document.activeElement as HTMLElement | null)?.blur();
}
