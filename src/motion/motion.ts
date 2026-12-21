import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  type RefObject,
} from "react";

/** Menus, popovers, the edit Save bar and feedback. */
export const QUICK_MS = 120;
/** Row details opening and closing. */
export const PANEL_MS = 240;
/** The saved-cell flash's fade. */
export const FLASH_MS = 450;
export const QUICK_EASE = "cubic-bezier(0.2, 0, 0, 1)";
export const PANEL_EASE = "ease-in-out";
/** How long after the user's last scroll new motions wait to start. */
const SCROLL_IDLE_MS = 100;

/** `base` milliseconds times the element's `--jdt-motion-scale` (1 when unset or invalid). */
export function duration(base: number, el: Element | null): number {
  if (!el) return base;
  const scale = parseFloat(
    getComputedStyle(el).getPropertyValue("--jdt-motion-scale"),
  );
  return Number.isFinite(scale) && scale >= 0 ? base * scale : base;
}

export interface Motion {
  /** Motion is turned on by the app and allowed by the OS. */
  on: boolean;
  /** The grid's root, the element durations are read from. */
  root: () => HTMLElement | null;
  /** The user scrolled in the last moment, so a new motion should not start. */
  scrolling: () => boolean;
  /** Call before the grid writes `scrollTop` itself, so that scroll isn't taken for the user's. */
  markOwnScroll: () => void;
  /** Run `fn` on each scroll by the user; returns an unsubscribe. */
  onUserScroll: (fn: () => void) => () => void;
}

const OFF: Motion = {
  on: false,
  root: () => null,
  scrolling: () => false,
  markOwnScroll: () => {},
  onUserScroll: () => () => {},
};

export const MotionContext = createContext<Motion>(OFF);
export const useMotion = () => useContext(MotionContext);

/**
 * The grid's motion state. With motion on, a scroll by the user finishes every
 * running animation in the grid at once, and new motions wait until scrolling
 * has stopped. With motion off nothing is listened to.
 */
export function useMotionController(
  on: boolean,
  rootRef: RefObject<HTMLElement | null>,
  scrollRef: RefObject<HTMLElement | null>,
): Motion {
  const own = useRef(false);
  const lastScroll = useRef(-Infinity);
  const listeners = useRef(new Set<() => void>());

  useEffect(() => {
    const scroller = scrollRef.current;
    if (!on || !scroller) return;
    const onScroll = () => {
      if (own.current) {
        own.current = false;
        return;
      }
      lastScroll.current = performance.now();
      for (const a of rootRef.current?.getAnimations({ subtree: true }) ?? [])
        a.finish();
      listeners.current.forEach((fn) => fn());
    };
    scroller.addEventListener("scroll", onScroll, { passive: true });
    return () => scroller.removeEventListener("scroll", onScroll);
  }, [on, rootRef, scrollRef]);

  return useMemo<Motion>(
    () =>
      on
        ? {
            on,
            root: () => rootRef.current,
            scrolling: () =>
              performance.now() - lastScroll.current < SCROLL_IDLE_MS,
            markOwnScroll: () => {
              own.current = true;
            },
            onUserScroll: (fn) => {
              listeners.current.add(fn);
              return () => listeners.current.delete(fn);
            },
          }
        : OFF,
    [on, rootRef],
  );
}

/** A quick press: the element dips slightly and springs back. Nothing when motion is off. */
export function pulse(motion: Motion, el: Element | null): void {
  if (!motion.on || !el || motion.scrolling()) return;
  el.animate([{ transform: 'scale(0.82)' }, { transform: 'scale(1)' }], {
    duration: duration(QUICK_MS, motion.root()),
    easing: QUICK_EASE,
  });
}

/** A saved value's brief accent wash, fading to the cell's own background. */
export function flash(motion: Motion, el: Element | null): void {
  if (!motion.on || !el || motion.scrolling()) return;
  el.animate([{ backgroundColor: 'color-mix(in srgb, var(--jdt-accent) 35%, transparent)', offset: 0 }], {
    duration: duration(FLASH_MS, motion.root()),
    easing: 'ease-out',
  });
}
