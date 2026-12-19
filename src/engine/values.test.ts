// A zone with daylight saving, so the fast local-day path meets its edge cases.
(globalThis as any).process.env.TZ = 'America/New_York';

import { describe, expect, it } from 'vitest';
import { dayNumberOf, dayStringOf, isBlank, naturalCompare, toTime } from './values';

function reference(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

describe('local calendar days', () => {
  it('matches Date for every 7 minutes across two daylight-saving switches', () => {
    const start = Date.UTC(2026, 2, 7);
    const end = Date.UTC(2026, 10, 3);
    for (let ms = start; ms < end; ms += 7 * 60_000) {
      if (dayStringOf(ms) !== reference(ms)) throw new Error(`mismatch at ${new Date(ms).toISOString()}`);
    }
  });

  it('reads a plain YYYY-MM-DD as that local day, not UTC midnight', () => {
    expect(dayStringOf('2026-12-19')).toBe('2026-12-19');
    expect(dayNumberOf('2026-12-19')).toBe(20261219);
    expect(Number.isNaN(toTime('not a date'))).toBe(true);
  });
});

describe('natural order', () => {
  it('compares digit runs as numbers', () => {
    const list = ['item 10', 'item 2', 'item 1', 'item 02b'].sort(naturalCompare);
    expect(list).toEqual(['item 1', 'item 2', 'item 02b', 'item 10']);
  });
});

describe('timestamps', () => {
  it('parses database timestamps exactly as Date.parse does', () => {
    const samples = [
      '2026-12-19T15:30:00Z',
      '2026-12-19T15:30:00.123Z',
      '2026-12-19 15:30:00+00',
      '2026-12-19T15:30:00.5+08:00',
      '2026-03-08T07:05:09.123456+00:00',
      '1999-01-01T00:00-05:30',
      '2026-02-29T00:00:00Z',
    ];
    for (const s of samples) expect([s, toTime(s)]).toEqual([s, Date.parse(s.replace(' ', 'T').replace(/\+00$/, '+00:00'))]);
  });

  it('falls back to Date.parse for timestamps with no zone', () => {
    expect(toTime('2026-12-19T15:30:00')).toBe(new Date(2026, 11, 19, 15, 30).getTime());
  });
});

describe('blank values', () => {
  it('treats only-whitespace strings as blank, including non-ASCII spaces', () => {
    for (const blank of [null, undefined, '', '   ', '\t\n', ' ', '　 ', ' ']) expect(isBlank(blank)).toBe(true);
    for (const filled of ['a', ' a ', ' x', 0, false]) expect(isBlank(filled)).toBe(false);
  });
});
