import { useCallback, useEffect, useRef, useState } from 'react';

export const COMMIT_DELAY_MS = 150;

/**
 * Local text that shows every keystroke at once and commits after a short
 * pause. When the committed value changes from elsewhere (the app setting
 * it), the local text follows. A change of `resetKey` (Clear all) drops any
 * text still waiting to commit and empties the box, so the pending commit
 * can't bring the search back.
 */
export function useDebouncedCommit(
  committed: string,
  commit: (value: string) => void,
  resetKey?: unknown,
  delay: number = COMMIT_DELAY_MS,
) {
  const [text, setText] = useState(committed);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const pending = useRef<string | null>(null);
  const commitRef = useRef(commit);
  commitRef.current = commit;

  useEffect(() => {
    if (pending.current === null) setText(committed);
  }, [committed]);

  const firstReset = useRef(true);
  useEffect(() => {
    if (firstReset.current) {
      firstReset.current = false;
      return;
    }
    clearTimeout(timer.current);
    pending.current = null;
    setText('');
  }, [resetKey]);

  useEffect(() => () => clearTimeout(timer.current), []);

  const change = useCallback((value: string) => {
    setText(value);
    pending.current = value;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      pending.current = null;
      commitRef.current(value);
    }, delay);
  }, [delay]);

  const flush = useCallback(() => {
    if (pending.current === null) return;
    clearTimeout(timer.current);
    const value = pending.current;
    pending.current = null;
    commitRef.current(value);
  }, []);

  return [text, change, flush] as const;
}
