import { useCallback, useEffect, useRef, useState } from 'react';

export const COMMIT_DELAY_MS = 150;

/**
 * Local text that shows every keystroke at once and commits after a short
 * pause (KTD11). When the committed value changes from elsewhere (Clear all,
 * the app setting it), the local text follows.
 */
export function useDebouncedCommit(committed: string, commit: (value: string) => void) {
  const [text, setText] = useState(committed);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const pending = useRef<string | null>(null);
  const commitRef = useRef(commit);
  commitRef.current = commit;

  useEffect(() => {
    if (pending.current === null) setText(committed);
  }, [committed]);

  useEffect(() => () => clearTimeout(timer.current), []);

  const change = useCallback((value: string) => {
    setText(value);
    pending.current = value;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      pending.current = null;
      commitRef.current(value);
    }, COMMIT_DELAY_MS);
  }, []);

  const flush = useCallback(() => {
    if (pending.current === null) return;
    clearTimeout(timer.current);
    const value = pending.current;
    pending.current = null;
    commitRef.current(value);
  }, []);

  return [text, change, flush] as const;
}
