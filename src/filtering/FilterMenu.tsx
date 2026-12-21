import { autoUpdate, computePosition, flip, offset, shift, size } from '@floating-ui/dom';
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { focusablesIn } from '../a11y/tabbables';

interface Props {
  id: string;
  /** The popover's accessible name, such as "Filter Age". */
  ariaLabel: string;
  /** The header cell the menu belongs to. */
  getAnchor: () => HTMLElement | null;
  /** Close the menu; `returnFocus` sends focus back to the header cell. */
  onClose: (returnFocus: boolean) => void;
  /** Fading out after closing: shown, but inert and deaf to outside clicks. */
  closing?: boolean;
  children: ReactNode;
}

/**
 * The one popover host for filter menus, column menus and the Columns list:
 * a native popover in the top layer, so the scroll container never clips it,
 * but still inside the grid root, so it keeps the theme. It is a sibling of
 * the grid, so keys typed here never reach the grid's own key handling.
 */
export function FilterMenu({ id, ariaLabel, getAnchor, onClose, closing = false, children }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const closingRef = useRef(closing);
  closingRef.current = closing;

  useLayoutEffect(() => {
    const menu = ref.current;
    const anchor = getAnchor();
    if (!menu || !anchor) return;
    if (typeof menu.showPopover === 'function' && !menu.matches(':popover-open')) menu.showPopover();
    const place = () => {
      const current = getAnchor() ?? anchor;
      void computePosition(current, menu, {
        strategy: 'fixed',
        placement: 'bottom-start',
        middleware: [
          offset(4),
          flip(),
          shift({ padding: 8 }),
          size({
            padding: 8,
            apply({ availableHeight }) {
              menu.style.maxHeight = `${Math.max(160, Math.min(420, availableHeight))}px`;
            },
          }),
        ],
      }).then(({ x, y }) => {
        menu.style.left = `${x}px`;
        menu.style.top = `${y}px`;
      });
    };
    const stop = autoUpdate(anchor, menu, place);
    focusablesIn(menu)[0]?.focus();
    return () => {
      stop();
      if (typeof menu.hidePopover === 'function' && menu.matches(':popover-open')) menu.hidePopover();
    };
  }, [getAnchor]);

  // Opened again while fading out: the same popover stays, so move focus in again.
  const wasClosing = useRef(closing);
  useEffect(() => {
    if (wasClosing.current && !closing) focusablesIn(ref.current!)[0]?.focus();
    wasClosing.current = closing;
  }, [closing]);

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      const menu = ref.current;
      const target = event.target as Node;
      if (!menu || closingRef.current || menu.contains(target)) return;
      // A click on the button that opened this menu toggles it; let its own handler decide.
      const anchor = getAnchor();
      const toggle = (target as Element).closest?.('[data-menu-toggle]');
      if (anchor && toggle && (anchor === toggle || anchor.contains(toggle))) return;
      onCloseRef.current(false);
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    return () => document.removeEventListener('pointerdown', onPointerDown, true);
  }, [getAnchor]);

  return (
    <div
      ref={ref}
      id={id}
      className="jdt-popover"
      popover="manual"
      role="dialog"
      aria-label={ariaLabel}
      data-closing={closing ? '' : undefined}
      inert={closing || undefined}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          onCloseRef.current(true);
        } else if (event.key === 'Tab') {
          const items = focusablesIn(event.currentTarget);
          if (!items.length) return;
          event.preventDefault();
          const at = items.indexOf(document.activeElement as HTMLElement);
          const step = event.shiftKey ? -1 : 1;
          items[(at + step + items.length) % items.length].focus();
        }
      }}
    >
      {children}
    </div>
  );
}
