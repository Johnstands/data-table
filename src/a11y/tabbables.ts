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
export function focusOutside(region: Element, direction: 'next' | 'previous'): void {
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
