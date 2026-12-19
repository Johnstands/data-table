import type { ConditionsFilterType } from '../engine/columnMeta';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  FILTER_STATE_VERSION,
  isConditionComplete,
  isConditionsFilterValue,
  operatorNeedsValue,
  type ConditionOperator,
  type ConditionsFilterValue,
  type FilterCondition,
} from '../engine/filterState';
import { COMMIT_DELAY_MS } from './useDebouncedCommit';

type Kind = ConditionsFilterType;

const OPERATORS: Record<Kind, Array<[ConditionOperator, string]>> = {
  text: [
    ['contains', 'Contains'],
    ['notContains', 'Does not contain'],
    ['equals', 'Equals'],
    ['notEqual', 'Does not equal'],
    ['startsWith', 'Starts with'],
    ['endsWith', 'Ends with'],
    ['blank', 'Blank'],
    ['notBlank', 'Not blank'],
  ],
  number: [
    ['equals', 'Equals'],
    ['notEqual', 'Does not equal'],
    ['lessThan', 'Less than'],
    ['atMost', 'At most'],
    ['greaterThan', 'Greater than'],
    ['atLeast', 'At least'],
    ['between', 'Between'],
    ['blank', 'Blank'],
    ['notBlank', 'Not blank'],
  ],
  date: [
    ['equals', 'Equals'],
    ['before', 'Before'],
    ['after', 'After'],
    ['between', 'Between'],
    ['blank', 'Blank'],
    ['notBlank', 'Not blank'],
  ],
};

interface Draft {
  op: ConditionOperator;
  value: string;
  valueTo: string;
}

interface DraftState {
  join: 'and' | 'or';
  conditions: [Draft, Draft];
}

function toDraft(c: FilterCondition | undefined, kind: Kind): Draft {
  return {
    op: c?.op ?? OPERATORS[kind][0][0],
    value: c?.value === undefined ? '' : String(c.value),
    valueTo: c?.valueTo === undefined ? '' : String(c.valueTo),
  };
}

function fromDraft(d: Draft, kind: Kind): FilterCondition | undefined {
  const parse = (s: string): string | number | undefined => {
    const t = s.trim();
    if (t === '') return undefined;
    if (kind !== 'number') return kind === 'text' ? s : t;
    const n = Number(t);
    return Number.isNaN(n) ? undefined : n;
  };
  const c: FilterCondition = { op: d.op };
  if (operatorNeedsValue(d.op)) {
    c.value = parse(d.value);
    if (d.op === 'between') c.valueTo = parse(d.valueTo);
  }
  return isConditionComplete(c) ? c : undefined;
}

/** The filter value to commit for a draft, or undefined to clear the filter. */
export function commitValue(draft: DraftState, kind: Kind): ConditionsFilterValue | undefined {
  const conditions = draft.conditions.map((d) => fromDraft(d, kind)).filter((c): c is FilterCondition => !!c);
  if (!conditions.length) return undefined;
  return { v: FILTER_STATE_VERSION, kind: 'conditions', join: draft.join, conditions };
}

interface Props {
  kind: Kind;
  label: string;
  value: unknown;
  onChange: (value: ConditionsFilterValue | undefined) => void;
}

/**
 * Up to two conditions joined by AND or OR. The draft keeps
 * half-typed input; only complete conditions are committed, and they commit
 * live after a short pause.
 */
export function ConditionsFilter({ kind, label, value, onChange }: Props) {
  const [draft, setDraft] = useState<DraftState>(() => {
    const v = isConditionsFilterValue(value) ? value : undefined;
    return { join: v?.join ?? 'and', conditions: [toDraft(v?.conditions[0], kind), toDraft(v?.conditions[1], kind)] };
  });
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const latest = useRef(draft);
  const flush = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = undefined;
    onChangeRef.current(commitValue(latest.current, kind));
  }, [kind]);
  // Commit anything still pending when the menu closes.
  useEffect(() => () => {
    if (timer.current !== undefined) flush();
  }, [flush]);

  const update = (next: DraftState, immediate: boolean) => {
    setDraft(next);
    latest.current = next;
    clearTimeout(timer.current);
    if (immediate) flush();
    else timer.current = setTimeout(flush, COMMIT_DELAY_MS);
  };
  const setCondition = (i: 0 | 1, patch: Partial<Draft>, immediate = false) => {
    const conditions = [...draft.conditions] as [Draft, Draft];
    conditions[i] = { ...conditions[i], ...patch };
    update({ ...draft, conditions }, immediate);
  };
  const inputType = kind === 'date' ? 'date' : kind === 'number' ? 'number' : 'text';

  const row = (i: 0 | 1) => {
    const d = draft.conditions[i];
    const n = i + 1;
    return (
      <>
        <select
          className="jdt-field"
          aria-label={`Condition ${n} operator`}
          value={d.op}
          onChange={(e) => setCondition(i, { op: e.target.value as ConditionOperator }, true)}
        >
          {OPERATORS[kind].map(([op, text]) => (
            <option key={op} value={op}>
              {text}
            </option>
          ))}
        </select>
        {operatorNeedsValue(d.op) ? (
          <div className="jdt-field-row">
            <input
              className="jdt-field"
              type={inputType}
              aria-label={d.op === 'between' ? `Condition ${n} from` : `Condition ${n} value`}
              placeholder={d.op === 'between' ? 'From' : 'Value'}
              value={d.value}
              onChange={(e) => setCondition(i, { value: e.target.value }, kind === 'date')}
            />
            {d.op === 'between' ? (
              <input
                className="jdt-field"
                type={inputType}
                aria-label={`Condition ${n} to`}
                placeholder="To"
                value={d.valueTo}
                onChange={(e) => setCondition(i, { valueTo: e.target.value }, kind === 'date')}
              />
            ) : null}
          </div>
        ) : null}
      </>
    );
  };

  return (
    <>
      <p className="jdt-menu-title">Filter {label}</p>
      {row(0)}
      <div className="jdt-join" role="group" aria-label="Combine conditions">
        {(['and', 'or'] as const).map((j) => (
          <button
            key={j}
            type="button"
            className="jdt-join-option"
            aria-pressed={draft.join === j}
            onClick={() => update({ ...draft, join: j }, true)}
          >
            {j.toUpperCase()}
          </button>
        ))}
      </div>
      {row(1)}
      <div className="jdt-menu-actions">
        <button
          type="button"
          className="jdt-button"
          data-variant="subtle"
          onClick={() => update({ join: 'and', conditions: [toDraft(undefined, kind), toDraft(undefined, kind)] }, true)}
        >
          Clear
        </button>
      </div>
    </>
  );
}
