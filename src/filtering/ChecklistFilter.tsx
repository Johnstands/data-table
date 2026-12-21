import { useVirtualizer } from '@tanstack/react-virtual';
import { useMemo, useRef, useState } from 'react';
import { FILTER_STATE_VERSION, isSetFilterValue, type ChecklistValue, type SetFilterValue } from '../engine/filterState';
import { fold } from '../engine/values';
import { CheckIcon } from '../layout/icons';

const OPTION_HEIGHT = 30;

export function checklistLabel(value: ChecklistValue): string {
  if (value === null) return '(Blanks)';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return String(value);
}

interface Props {
  label: string;
  values: readonly ChecklistValue[];
  /** Row counts shown next to values, from the app in server mode. */
  counts?: ReadonlyMap<ChecklistValue, number>;
  value: unknown;
  /** Takes a value, or an updater applied to the latest filter value. */
  onChange: (value: SetFilterValue | undefined | ((previous: unknown) => SetFilterValue | undefined)) => void;
  menuId: string;
}

function filterOf(mode: 'include' | 'exclude', list: Iterable<ChecklistValue>): SetFilterValue | undefined {
  const values = [...list];
  if (mode === 'exclude' && values.length === 0) return undefined;
  return { v: FILTER_STATE_VERSION, kind: 'set', mode, values };
}

function setOf(values: readonly ChecklistValue[]) {
  return new Set<ChecklistValue>(values);
}

/**
 * Excel-style value checklist. The list is virtualized, so a column
 * with thousands of distinct values stays responsive. Its stored mode follows
 * what the user did: unticking from all-selected stores exclude mode,
 * ticking from none-selected or select all over a search stores include mode.
 */
export function ChecklistFilter({ label, values, counts, value, onChange, menuId }: Props) {
  const current = isSetFilterValue(value) ? value : undefined;
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  const foldedLabels = useMemo(() => values.map((v) => fold(checklistLabel(v))), [values]);
  const visible = useMemo(() => {
    const q = fold(query.trim());
    if (!q) return values;
    return values.filter((_, i) => foldedLabels[i].includes(q));
  }, [values, foldedLabels, query]);

  const listed = useMemo(() => (current ? setOf(current.values) : undefined), [current]);
  const isChecked = (v: ChecklistValue) =>
    !current || !listed ? true : current.mode === 'include' ? listed.has(v) : !listed.has(v);

  const emit = (mode: 'include' | 'exclude', list: Iterable<ChecklistValue>) => onChange(filterOf(mode, list));

  // Toggles build on the latest filter value rather than the rendered one, so
  // clicks made while a slow filter is still applying are all kept.
  const toggle = (v: ChecklistValue) =>
    onChange((previous) => {
      const latest = isSetFilterValue(previous) ? previous : undefined;
      if (!latest) return filterOf('exclude', [v]);
      const next = setOf(latest.values);
      if (next.has(v)) next.delete(v);
      else next.add(v);
      return filterOf(latest.mode, next);
    });

  const searching = query.trim() !== '';
  const onlyVisibleSelected = useMemo(
    () =>
      searching &&
      current?.mode === 'include' &&
      current.values.length === visible.length &&
      visible.every((v) => listed!.has(v)),
    [searching, current, visible, listed],
  );
  const allChecked = useMemo(
    () => (searching ? onlyVisibleSelected : visible.length > 0 && visible.every(isChecked)),
    // isChecked only reads current and listed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [searching, onlyVisibleSelected, visible, current, listed],
  );
  const toggleAll = () => {
    if (searching) return onlyVisibleSelected ? emit('include', []) : emit('include', visible);
    return allChecked ? emit('include', []) : onChange(undefined);
  };

  const rows = useVirtualizer({
    count: visible.length,
    getScrollElement: () => listRef.current,
    estimateSize: () => OPTION_HEIGHT,
    overscan: 6,
  });

  const activeIndex = Math.min(active, Math.max(0, visible.length - 1));
  const move = (to: number) => {
    const i = Math.max(0, Math.min(visible.length - 1, to));
    setActive(i);
    rows.scrollToIndex(i);
  };
  const optionId = (i: number) => `${menuId}-opt-${i}`;

  return (
    <>
      <p className="jdt-menu-title">Filter {label}</p>
      <input
        className="jdt-field"
        type="search"
        placeholder="Search values"
        aria-label="Search values"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            listRef.current?.focus();
          }
        }}
      />
      <button type="button" className="jdt-button" data-variant="subtle" onClick={toggleAll} disabled={!visible.length}>
        <span className="jdt-check" data-checked={allChecked || undefined}>
          {allChecked ? <CheckIcon /> : null}
        </span>
        {searching ? 'Select all shown' : 'Select all'}
      </button>
      <div
        ref={listRef}
        className="jdt-list"
        role="listbox"
        aria-label={`${label} values`}
        aria-multiselectable="true"
        tabIndex={0}
        aria-activedescendant={visible.length ? optionId(activeIndex) : undefined}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') move(activeIndex + 1);
          else if (e.key === 'ArrowUp') move(activeIndex - 1);
          else if (e.key === 'Home') move(0);
          else if (e.key === 'End') move(visible.length - 1);
          else if (e.key === 'PageDown') move(activeIndex + 7);
          else if (e.key === 'PageUp') move(activeIndex - 7);
          else if (e.key === ' ' || e.key === 'Enter') {
            if (visible.length) toggle(visible[activeIndex]);
          } else return;
          e.preventDefault();
        }}
      >
        <div style={{ height: rows.getTotalSize(), position: 'relative' }}>
          {rows.getVirtualItems().map((item) => {
            const v = visible[item.index];
            const checked = isChecked(v);
            return (
              <div
                key={item.key}
                id={optionId(item.index)}
                role="option"
                className="jdt-option"
                aria-selected={checked}
                aria-setsize={visible.length}
                aria-posinset={item.index + 1}
                data-active={item.index === activeIndex || undefined}
                style={{ top: item.start, height: OPTION_HEIGHT }}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  setActive(item.index);
                  toggle(v);
                }}
              >
                <span className="jdt-check" data-checked={checked || undefined} aria-hidden="true">
                  {checked ? <CheckIcon /> : null}
                </span>
                <span className={v === null ? 'jdt-option-label jdt-option-blank' : 'jdt-option-label'}>
                  {checklistLabel(v)}
                </span>
                {counts?.has(v) ? <span className="jdt-option-count">{counts.get(v)!.toLocaleString()}</span> : null}
              </div>
            );
          })}
        </div>
      </div>
      <div className="jdt-menu-actions">
        <button type="button" className="jdt-button" data-variant="subtle" onClick={() => onChange(undefined)}>
          Clear
        </button>
        <span className="jdt-filtered-note">{visible.length.toLocaleString()} values</span>
      </div>
    </>
  );
}
