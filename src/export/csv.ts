/**
 * CSV text from rows and columns (KTD1). No React, no TanStack table: the grid
 * picks the rows, columns and values; this module turns them into
 * spreadsheet-safe text, in time slices so a large export doesn't freeze the
 * page (KTD2).
 */
import { dayString, isBlank, localDayOf } from '../engine/values';

export type CsvValueKind = 'text' | 'number' | 'date' | 'boolean';

export interface CsvColumn<R> {
  /** Header cell text. */
  header: string;
  /** How data values are written. */
  kind: CsvValueKind;
  /** The cell's value for this row. */
  value: (row: R) => unknown;
  /** true when `value` already returns shown text (formatted mode); written as-is apart from quoting/protection */
  text?: boolean;
}

export interface BuildCsvOptions<R> {
  rows: readonly R[];
  columns: readonly CsvColumn<R>[];
  /** optional extra first header row: one entry per group, spanning `span` columns (KTD6) */
  groupRow?: readonly { label: string; span: number }[];
  /** Default true. */
  protectFormulas?: boolean;
  /** Stop early; the promise rejects with the signal's reason. */
  signal?: AbortSignal;
  /** Longest stretch of work before yielding, in ms. Default 25, so a frame stays under 50 ms on a slow laptop. */
  sliceMs?: number;
}

const NEEDS_QUOTES = /[",\r\n]/;
const QUOTE = /"/g;

/** RFC 4180: quote only when the field holds a comma, quote, CR or LF (KTD10). */
function quote(s: string): string {
  return NEEDS_QUOTES.test(s) ? '"' + s.replace(QUOTE, '""') + '"' : s;
}

/** `=`, `+`, `-`, `@`, tab, CR: a spreadsheet would treat the text as a formula. */
function startsLikeFormula(s: string): boolean {
  const c = s.charCodeAt(0);
  return c === 61 || c === 43 || c === 45 || c === 64 || c === 9 || c === 13;
}

/**
 * Text written from a text source: protected with a leading apostrophe when it
 * starts like a formula, then quoted.
 */
function textField(s: string, protect: boolean): string {
  // Only text starting with a space or a non-ASCII character can be all
  // whitespace; that blank text is written as an empty field, as the grid shows it.
  const c = s.charCodeAt(0);
  if ((c <= 32 || c >= 127) && isBlank(s)) return '';
  return quote(protect && startsLikeFormula(s) ? "'" + s : s);
}

type Writer = (value: unknown) => string;

/**
 * One column's value-to-field function, resolved once per column so the hot
 * loop does no per-cell dispatch on kind or options.
 *
 * Formula protection follows the underlying value (KTD5): real numbers,
 * booleans and date days are never prefixed. Values that fall back to text
 * (a non-number in a number column, an unparseable date) are protected. In
 * shown-text mode (`isText`) the value is already display text, so only text
 * columns are protected; a number shown as "-₱50" stays as it is.
 */
function writerFor(kind: CsvValueKind, protect: boolean, isText: boolean): Writer {
  if (isText) {
    const p = protect && kind === 'text';
    return (v) => (v === null || v === undefined || v === '' ? '' : textField(String(v), p));
  }
  switch (kind) {
    case 'number':
      return (v) => {
        if (v === null || v === undefined || v === '') return '';
        if (typeof v === 'number') return Number.isFinite(v) ? String(v) : '';
        return textField(String(v), protect);
      };
    case 'date': {
      // Many rows share a day, so each day's text is built once per export.
      const byDay = new Map<number, string>();
      return (v) => {
        if (v === null || v === undefined || v === '') return '';
        const days = localDayOf(v);
        if (Number.isNaN(days)) return textField(String(v), protect);
        let field = byDay.get(days);
        if (field === undefined) byDay.set(days, (field = dayString(days)));
        return field;
      };
    }
    case 'boolean':
      return (v) => {
        if (v === null || v === undefined || v === '') return '';
        if (v === true) return 'true';
        if (v === false) return 'false';
        return textField(String(v), protect);
      };
    default:
      return (v) => {
        if (v === null || v === undefined || v === '') return '';
        if (typeof v === 'number' || typeof v === 'boolean') return quote(String(v));
        return textField(String(v), protect);
      };
  }
}

/** One escaped CSV field for a value of the given kind. */
export function csvCell(value: unknown, kind: CsvValueKind, protectFormulas: boolean, isText = false): string {
  return writerFor(kind, protectFormulas, isText)(value);
}

/** A macrotask yield: MessageChannel when available, else setTimeout(0). Not idle callbacks (KTD2). */
function makeYielder(): { next: () => Promise<void>; close: () => void } {
  if (typeof MessageChannel !== 'undefined') {
    const channel = new MessageChannel();
    let resolve: (() => void) | undefined;
    channel.port1.onmessage = () => {
      const r = resolve;
      resolve = undefined;
      r?.();
    };
    return {
      next: () =>
        new Promise<void>((r) => {
          resolve = r;
          channel.port2.postMessage(null);
        }),
      close: () => {
        channel.port1.close();
        channel.port2.close();
      },
    };
  }
  return { next: () => new Promise<void>((r) => setTimeout(r, 0)), close: () => {} };
}

/** Rows between clock checks. */
const CHECK_EVERY = 64;

/**
 * CSV text for the rows and columns: optional group row, header row, then one
 * line per row, joined with CRLF and no trailing line break. No byte-order
 * mark; the download adds it.
 */
export async function buildCsv<R>(options: BuildCsvOptions<R>): Promise<string> {
  const { rows, columns, groupRow, signal } = options;
  const protect = options.protectFormulas ?? true;
  const sliceMs = options.sliceMs ?? 25;
  signal?.throwIfAborted();

  const n = columns.length;
  // Each slice joins its own lines into one chunk, so the end is a small join
  // of chunks rather than one pass over every line in a single frame.
  const chunks: string[] = [];
  let lines: string[] = [];
  if (groupRow) {
    const fields: string[] = [];
    for (const g of groupRow) {
      fields.push(quote(g.label));
      for (let i = 1; i < g.span; i++) fields.push('');
    }
    while (fields.length < n) fields.push('');
    lines.push(fields.join(','));
  }
  lines.push(columns.map((c) => quote(c.header)).join(','));

  const writers = columns.map((c) => writerFor(c.kind, protect, c.text === true));
  const getters = columns.map((c) => c.value);
  const fields = new Array<string>(n);
  const count = rows.length;

  const yielder = makeYielder();
  try {
    let sliceStart = performance.now();
    for (let r = 0; r < count; r++) {
      const row = rows[r];
      for (let c = 0; c < n; c++) fields[c] = writers[c](getters[c](row));
      lines.push(fields.join(','));
      if ((r & (CHECK_EVERY - 1)) === CHECK_EVERY - 1 && performance.now() - sliceStart >= sliceMs) {
        chunks.push(lines.join('\r\n'));
        lines = [];
        await yielder.next();
        signal?.throwIfAborted();
        sliceStart = performance.now();
      }
    }
  } finally {
    yielder.close();
  }
  if (lines.length) chunks.push(lines.join('\r\n'));
  return chunks.join('\r\n');
}
