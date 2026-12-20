import { useCallback, useRef, useState } from 'react';

type Updater<T> = T | ((previous: T) => T);

/**
 * One state slice that is either owned by the app (`value` given) or by the
 * grid (`value` undefined, starting from `initial`). The app's value always
 * wins: in controlled mode the grid only reports the next value through
 * `onChange` and waits for the app to pass it back.
 */
export function useControllableState<T>(
  value: T | undefined,
  initial: T,
  onChange: ((next: T) => void) | undefined,
): [T, (updater: Updater<T>) => void] {
  const [own, setOwn] = useState<T>(initial);
  const controlled = value !== undefined;
  const current = controlled ? value : own;
  const currentRef = useRef(current);
  currentRef.current = current;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const controlledRef = useRef(controlled);
  controlledRef.current = controlled;

  const set = useCallback((updater: Updater<T>) => {
    const next =
      typeof updater === 'function' ? (updater as (previous: T) => T)(currentRef.current) : updater;
    if (Object.is(next, currentRef.current)) return;
    // Updated in both modes, so a second update in the same tick builds on
    // this one. In controlled mode the next render resets it to the app's value.
    currentRef.current = next;
    if (!controlledRef.current) setOwn(next);
    onChangeRef.current?.(next);
  }, []);

  return [current, set];
}
