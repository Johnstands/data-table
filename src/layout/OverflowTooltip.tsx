import { computePosition, flip, offset, shift } from '@floating-ui/dom';
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';

interface Shown {
  text: string;
  anchor: HTMLElement;
}

function cutOffText(target: EventTarget | null): Shown | null {
  const failed = (target as HTMLElement | null)?.closest?.<HTMLElement>('.jdt-cell[data-edit-error]');
  if (failed && !failed.hasAttribute('data-editing')) return { text: failed.dataset.editError ?? '', anchor: failed };
  const cell = (target as HTMLElement | null)?.closest?.<HTMLElement>('.jdt-cell[data-default]');
  const span = cell?.querySelector<HTMLElement>('.jdt-text');
  if (!cell || !span || span.scrollWidth <= span.clientWidth) return null;
  return { text: span.textContent ?? '', anchor: cell };
}

/**
 * Shows the full value of a cut-off default cell on hover and on keyboard
 * focus. It keeps its own state, so showing it never re-renders the grid.
 */
export function OverflowTooltip({ gridRef, scrollRef }: {
  gridRef: RefObject<HTMLElement | null>;
  scrollRef: RefObject<HTMLElement | null>;
}) {
  const [shown, setShown] = useState<Shown | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const grid = gridRef.current;
    const scroller = scrollRef.current;
    if (!grid) return;
    const show = (e: Event) => setShown(cutOffText(e.target));
    const hideIfLeaving = (e: Event) => {
      const next = (e as MouseEvent | FocusEvent).relatedTarget as Node | null;
      setShown((s) => (s && next && s.anchor.contains(next) ? s : null));
    };
    const hide = () => setShown(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') hide();
    };
    grid.addEventListener('mouseover', show);
    grid.addEventListener('mouseout', hideIfLeaving);
    grid.addEventListener('focusin', show);
    grid.addEventListener('focusout', hideIfLeaving);
    grid.addEventListener('keydown', onKey);
    scroller?.addEventListener('scroll', hide, { passive: true });
    return () => {
      grid.removeEventListener('mouseover', show);
      grid.removeEventListener('mouseout', hideIfLeaving);
      grid.removeEventListener('focusin', show);
      grid.removeEventListener('focusout', hideIfLeaving);
      grid.removeEventListener('keydown', onKey);
      scroller?.removeEventListener('scroll', hide);
    };
  }, [gridRef, scrollRef]);

  useLayoutEffect(() => {
    const tip = ref.current;
    if (!tip || !shown) return;
    if (typeof tip.showPopover === 'function' && !tip.matches(':popover-open')) tip.showPopover();
    void computePosition(shown.anchor, tip, {
      strategy: 'fixed',
      placement: 'bottom-start',
      middleware: [offset(4), flip(), shift({ padding: 8 })],
    }).then(({ x, y }) => {
      tip.style.left = `${x}px`;
      tip.style.top = `${y}px`;
    });
  }, [shown]);

  if (!shown) return null;
  return (
    <div ref={ref} className="jdt-tooltip" popover="manual" role="tooltip">
      {shown.text}
    </div>
  );
}
