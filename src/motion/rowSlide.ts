import { PANEL_EASE } from './motion';

/**
 * Row details motion, done FLIP-style: the grid's layout is already final when
 * this runs, and each rendered row and visible panel is translated from where
 * it was on screen back to where it now is. Snapshots are taken of what is
 * painted, running animations included, so toggling again mid-motion carries
 * on from the current positions.
 */

const SELECTOR = ':scope > .jdt-row, :scope > .jdt-detail-row:not([data-hidden])';
/** The closed state of a panel's reveal: clipped from the bottom up. */
const CLOSED = 'inset(0px 0px 100% 0px)';
const OPEN = 'inset(0px 0px 0px 0px)';

function keyOf(el: Element): string | null {
  if (el.classList.contains('jdt-detail-row')) {
    const id = el.querySelector<HTMLElement>('[data-jdt-panel]')?.dataset.rowId;
    return id === undefined ? null : `p:${id}`;
  }
  const id = el.querySelector<HTMLElement>('[data-row-id]')?.dataset.rowId;
  return id === undefined ? null : `r:${id}`;
}

export function panelRowOf(body: HTMLElement, rowId: string): HTMLElement | null {
  return (
    body.querySelector<HTMLElement>(`:scope > .jdt-detail-row > [data-jdt-panel][data-row-id="${CSS.escape(rowId)}"]`)
      ?.parentElement ?? null
  );
}

export interface SlideStart {
  /** Painted top of each rendered row and visible panel, by key. */
  tops: Map<string, number>;
  /** The toggled panel's painted clip, when it was on screen. */
  clip: string | null;
}

/** What is on screen now, before the toggle commits. */
export function snapshot(body: HTMLElement, rowId: string): SlideStart {
  const tops = new Map<string, number>();
  for (const el of body.querySelectorAll(SELECTOR)) {
    const key = keyOf(el);
    if (key) tops.set(key, el.getBoundingClientRect().top);
  }
  const panel = panelRowOf(body, rowId);
  const clip = panel ? getComputedStyle(panel).clipPath : null;
  return { tops, clip: clip && clip !== 'none' ? clip : null };
}

/**
 * Slide everything that moved back from its old place, and reveal or fold the
 * toggled panel. `previous` animations of an earlier slide are cancelled first,
 * so the new layout is read without them.
 */
export function slide(
  body: HTMLElement,
  start: SlideStart,
  rowId: string,
  opening: boolean,
  ms: number,
  previous: readonly Animation[],
): Animation[] {
  for (const a of previous) a.cancel();
  const elements = [...body.querySelectorAll<HTMLElement>(SELECTOR)];
  const panel = panelRowOf(body, rowId);
  const panelTop = panel?.getBoundingClientRect().top ?? -Infinity;
  const now = elements.map((el) => ({ el, key: keyOf(el), top: el.getBoundingClientRect().top }));
  // Elements that were not rendered before (rows coming into view from below
  // as a panel folds) move as much as the first known element below the panel.
  const below = now.find((e) => e.el !== panel && e.top >= panelTop && e.key && start.tops.has(e.key));
  const fallback = below ? start.tops.get(below.key!)! - below.top : 0;

  const timing: KeyframeAnimationOptions = { duration: ms, easing: PANEL_EASE, composite: 'add' };
  const out: Animation[] = [];
  for (const { el, key, top } of now) {
    if (el === panel) continue;
    const from = key && start.tops.has(key) ? start.tops.get(key)! : top >= panelTop ? top + fallback : top;
    const delta = from - top;
    if (Math.abs(delta) < 0.5) continue;
    out.push(el.animate([{ transform: `translateY(${delta}px)` }, { transform: 'translateY(0px)' }], timing));
  }
  if (panel) {
    const from = start.clip ?? (opening ? CLOSED : OPEN);
    out.push(
      panel.animate([{ clipPath: from }, { clipPath: opening ? OPEN : CLOSED }], {
        duration: ms,
        easing: PANEL_EASE,
        fill: opening ? 'none' : 'forwards',
      }),
    );
  }
  return out;
}
