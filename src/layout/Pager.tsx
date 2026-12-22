interface PagerProps {
  pageIndex: number;
  pageSize: number;
  pageCount: number;
  rowCount: number;
  pageSizeOptions: number[];
  gridId: string;
  /** Inside the footer bar, after the app's footer content. */
  inFooter?: boolean;
  onPage: (index: number) => void;
  onPageSize: (size: number) => void;
}

/** The footer for the `paginated` grid: rows per page, the range shown, and page buttons. */
export function Pager(p: PagerProps) {
  const last = Math.max(0, p.pageCount - 1);
  const from = p.rowCount ? p.pageIndex * p.pageSize + 1 : 0;
  const to = Math.min(p.rowCount, (p.pageIndex + 1) * p.pageSize);
  const button = (label: string, target: number, disabled: boolean, glyph: string) => (
    <button
      type="button"
      className="jdt-button jdt-pager-button"
      data-variant="subtle"
      aria-label={label}
      aria-controls={p.gridId}
      disabled={disabled}
      onClick={() => p.onPage(target)}
    >
      <span aria-hidden="true">{glyph}</span>
    </button>
  );
  return (
    <div className="jdt-pager" role="navigation" aria-label="Pages" data-in-footer={p.inFooter ? '' : undefined}>
      <label className="jdt-pager-size">
        <span>Rows per page</span>
        <select
          className="jdt-select-input"
          value={p.pageSize}
          aria-controls={p.gridId}
          onChange={(e) => p.onPageSize(Number(e.target.value))}
        >
          {p.pageSizeOptions.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </label>
      <span className="jdt-pager-range">
        {from.toLocaleString()}–{to.toLocaleString()} of {p.rowCount.toLocaleString()}
      </span>
      <span className="jdt-pager-buttons">
        {button('First page', 0, p.pageIndex <= 0, '«')}
        {button('Previous page', p.pageIndex - 1, p.pageIndex <= 0, '‹')}
        <span className="jdt-pager-page">
          Page {(p.pageIndex + 1).toLocaleString()} of {Math.max(1, p.pageCount).toLocaleString()}
        </span>
        {button('Next page', p.pageIndex + 1, p.pageIndex >= last, '›')}
        {button('Last page', last, p.pageIndex >= last, '»')}
      </span>
    </div>
  );
}
