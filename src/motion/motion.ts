import { createContext, useContext, useEffect, useMemo, useRef, useState, type RefObject } from 'react';

/** Menus, popovers, the edit Save bar and feedback. */
export const QUICK_MS = 120;
/** Row details opening and closing. */
export const PANEL_MS = 240;
/** The saved-cell flash's fade. */
const FLASH_MS = 450;
const QUICK_EASE = 'cubic-bezier(0.2, 0, 0, 1)';
export const PANEL_EASE = 'ease-in-out';
/** How long after the user's last scroll new motions wait to start. */
const SCROLL_IDLE_MS = 100;

/** `base` milliseconds times the element's `--jdt-motion-scale` (1 when unset or invalid). */
export function duration(base: number, el: Element | null): number {
  if (!el) return base;
  const scale = parseFloat(getComputedStyle(el).getPropertyValue('--jdt-motion-scale'));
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
      for (const a of rootRef.current?.getAnimations({ subtree: true }) ?? []) a.finish();
      listeners.current.forEach((fn) => fn());
    };
    scroller.addEventListener('scroll', onScroll, { passive: true });
    return () => scroller.removeEventListener('scroll', onScroll);
  }, [on, rootRef, scrollRef]);

  return useMemo<Motion>(
    () =>
      on
        ? {
            on,
            root: () => rootRef.current,
            scrolling: () => performance.now() - lastScroll.current < SCROLL_IDLE_MS,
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

/**
 * Play a short animation on `el`, at `ms` times the grid's speed. Nothing when
 * motion is off, there is no element, or the user is scrolling.
 */
export function animateQuick(
  motion: Motion,
  el: Element | null | undefined,
  keyframes: Keyframe[],
  { ms = QUICK_MS, easing = QUICK_EASE }: { ms?: number; easing?: string } = {},
): void {
  if (!motion.on || !el || motion.scrolling()) return;
  el.animate(keyframes, { duration: duration(ms, motion.root()), easing });
}

/** A quick press: the element dips slightly and springs back. */
export function pulse(motion: Motion, el: Element | null): void {
  animateQuick(motion, el, [{ transform: 'scale(0.82)' }, { transform: 'scale(1)' }]);
}

/** A saved value's brief accent wash, fading to the cell's own background. */
export function flash(motion: Motion, el: Element | null): void {
  animateQuick(motion, el, [{ backgroundColor: 'color-mix(in srgb, var(--jdt-accent) 35%, transparent)', offset: 0 }], {
    ms: FLASH_MS,
    easing: 'ease-out',
  });
}

/**
 * `value`, kept a moment after it goes away while motion is on, so what shows
 * it can fade out. `closing` is true during that moment. Coming back while
 * closing reuses the same value, so its element stays and reverses.
 */
export function useLingering<T>(
  value: T | null | undefined,
  motion: Motion,
  { cancelOnScroll = false }: { cancelOnScroll?: boolean } = {},
): { shown: T | null; closing: boolean } {
  const [last, setLast] = useState(value);
  const [lingering, setLingering] = useState<T | null>(null);
  if (value !== last) {
    setLast(value);
    setLingering(value == null && last != null && motion.on ? last : null);
  }
  useEffect(() => {
    if (lingering == null) return;
    const timer = setTimeout(() => setLingering(null), duration(QUICK_MS, motion.root()));
    const stop = cancelOnScroll ? motion.onUserScroll(() => setLingering(null)) : undefined;
    return () => {
      clearTimeout(timer);
      stop?.();
    };
  }, [lingering, motion, cancelOnScroll]);
  return { shown: value ?? lingering, closing: value == null && lingering != null };
}
