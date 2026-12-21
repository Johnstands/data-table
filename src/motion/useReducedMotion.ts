import { useSyncExternalStore } from 'react';

const QUERY = '(prefers-reduced-motion: reduce)';

const query = () =>
  typeof window !== 'undefined' && window.matchMedia
    ? window.matchMedia(QUERY)
    : null;
const subscribe = (onChange: () => void) => {
  const list = query();
  list?.addEventListener('change', onChange);
  return () => list?.removeEventListener('change', onChange);
};
const reduced = () => query()?.matches ?? false;
const noSubscribe = () => () => {};
const notReduced = () => false;

/**
 * Whether the OS asks for reduced motion, following changes without a reload.
 * With `watch` false nothing is read or listened to.
 */
export function useReducedMotion(watch: boolean): boolean {
  return useSyncExternalStore(
    watch ? subscribe : noSubscribe,
    watch ? reduced : notReduced,
    notReduced,
  );
}
