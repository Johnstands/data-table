// A zone with daylight saving, so the date column's local day is really tested.
(globalThis as any).process.env.TZ = 'America/New_York';

import { describe, expect, it } from 'vitest';
import { buildCsv, csvCell, type CsvColumn } from './csv';

describe('csvCell', () => {
  it('quotes a value holding a comma, a quote and a line break, doubling the quote', () => {
    expect(csvCell('Cruz, "JC"\nManila', 'text', true)).toBe('"Cruz, ""JC""\nManila"');
    expect(csvCell('a\rb', 'text', true)).toBe('"a\rb"');
    expect(csvCell('plain', 'text', true)).toBe('plain');
  });

  it('writes blank, null and undefined as empty fields, but not 0 or false', () => {
    expect(csvCell('', 'text', true)).toBe('');
    expect(csvCell(null, 'number', true)).toBe('');
    expect(csvCell(undefined, 'date', true)).toBe('');
    expect(csvCell(0, 'number', true)).toBe('0');
    expect(csvCell(false, 'boolean', true)).toBe('false');
    expect(csvCell(true, 'boolean', true)).toBe('true');
  });

  it('writes whitespace-only text as an empty field, as the grid shows it blank', () => {
    expect(csvCell('   ', 'text', true)).toBe('');
    expect(csvCell('\u00a0', 'text', true)).toBe('');
    expect(csvCell(' Ana ', 'text', true)).toBe(' Ana ');
  });

  it('writes numbers plainly, without locale grouping', () => {
    expect(csvCell(1200.5, 'number', true)).toBe('1200.5');
    expect(csvCell(1234567, 'number', true)).toBe('1234567');
    expect(csvCell(Number.NaN, 'number', true)).toBe('');
  });

  it('protects text that starts like a formula, but not real numbers', () => {
    expect(csvCell(-5, 'number', true)).toBe('-5');
    expect(csvCell('-5', 'text', true)).toBe("'-5");
    expect(csvCell('=SUM(A1)', 'text', true)).toBe("'=SUM(A1)");
    expect(csvCell('+1', 'text', true)).toBe("'+1");
    expect(csvCell('@me', 'text', true)).toBe("'@me");
    expect(csvCell('\tx', 'text', true)).toBe("'\tx");
    expect(csvCell('\rx', 'text', true)).toBe("\"'\rx\"");
    expect(csvCell('=HYPERLINK("http://x","click")', 'text', true)).toBe('"\'=HYPERLINK(""http://x"",""click"")"');
  });

  it('writes numeric strings in a number column as numbers, negatives without an apostrophe', () => {
    expect(csvCell('-1250.00', 'number', true)).toBe('-1250.00');
    expect(csvCell(' 42 ', 'number', true)).toBe('42');
    expect(csvCell('-abc', 'number', true)).toBe("'-abc");
  });

  it('leaves formula-like text alone with protection off', () => {
    expect(csvCell('-5', 'text', false)).toBe('-5');
    expect(csvCell('=SUM(A1)', 'text', false)).toBe('=SUM(A1)');
  });

  it('in shown-text mode protects only text columns', () => {
    expect(csvCell('-₱50', 'number', true, true)).toBe('-₱50');
    expect(csvCell('=X', 'text', true, true)).toBe("'=X");
    expect(csvCell('₱1,200', 'number', true, true)).toBe('"₱1,200"');
  });

  it('writes a date column as the local calendar day, even from a timestamp', () => {
    expect(csvCell('2026-12-20T12:00:00Z', 'date', true)).toBe('2026-12-20');
    expect(csvCell(new Date('2026-12-20T12:00:00Z'), 'date', true)).toBe('2026-12-20');
    // 02:00 UTC is still the 19th in New York.
    expect(csvCell('2026-12-20T02:00:00Z', 'date', true)).toBe('2026-12-19');
  });
});

interface Person {
  name: string;
  fee: number | null;
  joined: string;
  paid: boolean;
}

const columns: CsvColumn<Person>[] = [
  { header: 'Name', kind: 'text', value: (r) => r.name },
  { header: 'Fee', kind: 'number', value: (r) => r.fee },
  { header: 'Joined', kind: 'date', value: (r) => r.joined },
  { header: 'Paid', kind: 'boolean', value: (r) => r.paid },
  { header: 'Note, first', kind: 'text', value: () => '' },
];

describe('buildCsv', () => {
  it('writes the header then one CRLF-separated line per row, with no BOM or trailing CRLF', async () => {
    const csv = await buildCsv({
      rows: [
        { name: 'Ana', fee: 1200, joined: '2026-12-20T12:00:00Z', paid: true },
        { name: '=cmd', fee: -50, joined: '2026-01-02', paid: false },
        { name: 'Ben', fee: null, joined: '', paid: false },
      ],
      columns,
    });
    expect(csv).toBe(
      'Name,Fee,Joined,Paid,"Note, first"\r\n' +
        'Ana,1200,2026-12-20,true,\r\n' +
        "'=cmd,-50,2026-01-02,false,\r\n" +
        'Ben,,,false,',
    );
  });

  it('puts each group name over its first column and blanks across the rest', async () => {
    const csv = await buildCsv({
      rows: [],
      columns,
      groupRow: [
        { label: 'Who', span: 2 },
        { label: 'Status', span: 3 },
      ],
    });
    expect(csv.split('\r\n')).toEqual(['Who,,Status,,', 'Name,Fee,Joined,Paid,"Note, first"']);
  });

  it('applies protection to text columns only, and not at all when turned off', async () => {
    const rows = [{ name: '-5', fee: -5, joined: '2026-12-20', paid: true }];
    const on = await buildCsv({ rows, columns: columns.slice(0, 2) });
    const off = await buildCsv({ rows, columns: columns.slice(0, 2), protectFormulas: false });
    expect(on).toBe("Name,Fee\r\n'-5,-5");
    expect(off).toBe('Name,Fee\r\n-5,-5');
  });

  it('builds 50,000 rows to the same text when forced to yield often as in one pass', async () => {
    const rows: Person[] = [];
    for (let i = 0; i < 50_000; i++) {
      rows.push({ name: i % 7 === 0 ? `=n${i}` : `Name, ${i}`, fee: i - 100, joined: '2026-03-08T07:30:00Z', paid: i % 2 === 0 });
    }
    const sliced = await buildCsv({ rows, columns, sliceMs: 0 });
    const whole = await buildCsv({ rows, columns, sliceMs: 1e9 });
    expect(sliced).toBe(whole);
    expect(sliced.split('\r\n')).toHaveLength(50_001);
    expect(sliced.split('\r\n')[1]).toBe("'=n0,-100,2026-03-08,true,");
  });

  it('rejects with the reason when the signal aborts', async () => {
    const controller = new AbortController();
    controller.abort(new Error('stop'));
    await expect(buildCsv({ rows: [], columns, signal: controller.signal })).rejects.toThrow('stop');

    const rows: Person[] = Array.from({ length: 50_000 }, () => ({ name: 'a', fee: 1, joined: '', paid: true }));
    const later = new AbortController();
    const pending = buildCsv({ rows, columns, sliceMs: 0, signal: later.signal });
    later.abort(new Error('later'));
    await expect(pending).rejects.toThrow('later');
  });
});
