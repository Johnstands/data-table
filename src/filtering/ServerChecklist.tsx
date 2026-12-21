import { useCallback, useEffect, useState } from 'react';
import type { FilterValueOption, FilterValuesSource } from '../engine/columnMeta';
import type { ChecklistValue, SetFilterValue } from '../engine/filterState';
import { ChecklistFilter } from './ChecklistFilter';

type Loaded = { values: ChecklistValue[]; counts: Map<ChecklistValue, number> | undefined };
type State = { kind: 'loading' } | { kind: 'error'; message: string } | ({ kind: 'ready' } & Loaded);

function normalize(options: readonly FilterValueOption[]): Loaded {
  const values: ChecklistValue[] = [];
  let counts: Map<ChecklistValue, number> | undefined;
  for (const option of options) {
    if (option !== null && typeof option === 'object') {
      values.push(option.value);
      if (typeof option.count === 'number') (counts ??= new Map()).set(option.value, option.count);
    } else values.push(option);
  }
  return { values, counts };
}

interface Props {
  label: string;
  source: FilterValuesSource;
  value: unknown;
  onChange: (value: SetFilterValue | undefined | ((previous: unknown) => SetFilterValue | undefined)) => void;
  menuId: string;
}

/** A server-mode checklist: values come from the app, loaded when the menu opens. */
export function ServerChecklist({ label, source, value, onChange, menuId }: Props) {
  const [state, setState] = useState<State>(() =>
    typeof source === 'function' ? { kind: 'loading' } : { kind: 'ready', ...normalize(source) },
  );
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (typeof source !== 'function') {
      setState({ kind: 'ready', ...normalize(source) });
      return;
    }
    let live = true;
    setState({ kind: 'loading' });
    let request: ReturnType<typeof source>;
    try {
      request = Promise.resolve(source());
    } catch (error) {
      request = Promise.reject(error);
    }
    request.then(
      (options) => live && setState({ kind: 'ready', ...normalize(options) }),
      (error: unknown) =>
        live &&
        setState({
          kind: 'error',
          message: error instanceof Error && error.message ? error.message : 'Could not load values',
        }),
    );
    return () => {
      live = false;
    };
  }, [source, attempt]);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  if (state.kind === 'loading') {
    return (
      <>
        <p className="jdt-menu-title">Filter {label}</p>
        <p className="jdt-menu-message" role="status">
          Loading values…
        </p>
      </>
    );
  }
  if (state.kind === 'error') {
    return (
      <>
        <p className="jdt-menu-title">Filter {label}</p>
        <p className="jdt-menu-message" role="alert">
          {state.message}
        </p>
        <button type="button" className="jdt-button" onClick={retry}>
          Retry
        </button>
      </>
    );
  }
  if (!state.values.length) {
    return (
      <>
        <p className="jdt-menu-title">Filter {label}</p>
        <p className="jdt-menu-message">No values</p>
      </>
    );
  }
  return (
    <ChecklistFilter label={label} values={state.values} counts={state.counts} value={value} onChange={onChange} menuId={menuId} />
  );
}
